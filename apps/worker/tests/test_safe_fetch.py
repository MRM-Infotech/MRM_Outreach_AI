import os
import socket
import httpx
import pytest
from fastapi.testclient import TestClient

os.environ["ENVIRONMENT"] = "test"
os.environ["WORKER_SHARED_SECRET"] = "test-worker-secret-1234567890-abcdef"

from app.core.safe_fetch import (  # noqa: E402
    ResponseTooLargeError,
    RobotsDisallowedError,
    SSRFBlockedError,
    is_restricted_ip,
    resolve_and_validate_url,
    safe_fetch_url,
)
from app.core.logging import redact_text, sanitize_payload  # noqa: E402
from app.main import app  # noqa: E402


def _fake_resolver_factory(mapping: dict[str, list[str]]):
    def _resolve(host: str, port: int, type: int = socket.SOCK_STREAM):
        ips = mapping.get(host)
        if not ips:
            raise socket.gaierror("Name or service not known")
        out = []
        for ip in ips:
            family = socket.AF_INET6 if ":" in ip else socket.AF_INET
            sockaddr = (ip, port, 0, 0) if family == socket.AF_INET6 else (ip, port)
            out.append((family, socket.SOCK_STREAM, 6, "", sockaddr))
        return out

    return _resolve


@pytest.mark.parametrize(
    "blocked_url",
    [
        "http://127.0.0.1/admin",
        "http://10.0.0.1/internal",
        "http://10.255.255.254/",
        "http://192.168.1.1/router",
        "http://172.16.0.1/private",
        "http://169.254.169.254/latest/meta-data/",
        "http://100.64.0.1/cgnat",
        "http://[::1]/loopback",
        "http://[::ffff:127.0.0.1]/mapped",
        "http://[fe80::1]/link-local",
        "http://[fd00:ec2::254]/latest/meta-data/",
        "http://localhost/health",
        "file:///etc/passwd",
        "ftp://example.com/file",
        "http://user:pass@93.184.216.34/",
        "http://93.184.216.34:8080/nonstandard",
    ],
)
def test_ssrf_blocks_restricted_targets(blocked_url: str):
    with pytest.raises(Exception) as exc_info:
        resolve_and_validate_url(blocked_url)
    assert getattr(exc_info.value, "status_code", None) in (400, 403)


def test_dns_resolving_to_private_address_is_blocked():
    resolver = _fake_resolver_factory({"rebind.attacker.example": ["10.1.2.3"]})
    with pytest.raises(SSRFBlockedError):
        resolve_and_validate_url("https://rebind.attacker.example/page", resolver=resolver)


def test_dns_mixed_public_and_private_is_blocked():
    resolver = _fake_resolver_factory({"mixed.example": ["93.184.216.34", "192.168.0.5"]})
    with pytest.raises(SSRFBlockedError):
        resolve_and_validate_url("https://mixed.example/", resolver=resolver)


def test_ipv6_and_ipv4_restricted_ip_helper():
    assert is_restricted_ip("127.0.0.1") is True
    assert is_restricted_ip("10.0.0.5") is True
    assert is_restricted_ip("192.168.1.10") is True
    assert is_restricted_ip("169.254.169.254") is True
    assert is_restricted_ip("::1") is True
    assert is_restricted_ip("::ffff:169.254.169.254") is True
    assert is_restricted_ip("93.184.216.34") is False


@pytest.mark.asyncio
async def test_redirect_to_private_address_is_blocked():
    resolver = _fake_resolver_factory(
        {
            "public.example": ["93.184.216.34"],
            "internal.example": ["10.0.0.9"],
        }
    )

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/robots.txt":
            return httpx.Response(404)
        return httpx.Response(302, headers={"Location": "http://169.254.169.254/latest/meta-data/"})

    transport = httpx.MockTransport(handler)
    with pytest.raises(SSRFBlockedError):
        await safe_fetch_url(
            "http://public.example/start",
            resolver=resolver,
            transport=transport,
        )


@pytest.mark.asyncio
async def test_redirect_to_dns_private_host_is_blocked():
    resolver = _fake_resolver_factory(
        {
            "public.example": ["93.184.216.34"],
            "sneaky-internal.example": ["192.168.10.20"],
        }
    )

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/robots.txt":
            return httpx.Response(404)
        return httpx.Response(302, headers={"Location": "http://sneaky-internal.example/secret"})

    transport = httpx.MockTransport(handler)
    with pytest.raises(SSRFBlockedError):
        await safe_fetch_url(
            "http://public.example/start",
            resolver=resolver,
            transport=transport,
        )


@pytest.mark.asyncio
async def test_oversized_response_is_rejected():
    resolver = _fake_resolver_factory({"big.example": ["93.184.216.34"]})

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/robots.txt":
            return httpx.Response(404)
        return httpx.Response(200, content=b"A" * 5000)

    transport = httpx.MockTransport(handler)
    with pytest.raises(ResponseTooLargeError):
        await safe_fetch_url(
            "http://big.example/huge",
            max_bytes=1024,
            resolver=resolver,
            transport=transport,
        )


@pytest.mark.asyncio
async def test_robots_txt_disallow_blocks_fetch():
    resolver = _fake_resolver_factory({"no-bots.example": ["93.184.216.34"]})
    fetched_paths: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        fetched_paths.append(request.url.path)
        if request.url.path == "/robots.txt":
            return httpx.Response(200, text="User-agent: *\nDisallow: /private/\n")
        return httpx.Response(200, text="<html>secret</html>")

    transport = httpx.MockTransport(handler)
    with pytest.raises(RobotsDisallowedError):
        await safe_fetch_url(
            "http://no-bots.example/private/page",
            resolver=resolver,
            transport=transport,
        )

    assert fetched_paths == ["/robots.txt"]


@pytest.mark.asyncio
async def test_safe_fetch_connects_to_pinned_ip_with_host_and_user_agent():
    resolver = _fake_resolver_factory({"clean.example": ["93.184.216.34"]})
    seen_requests: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen_requests.append(request)
        if request.url.path == "/robots.txt":
            return httpx.Response(200, text="User-agent: *\nAllow: /\n")
        return httpx.Response(200, text="<html><title>OK</title></html>")

    transport = httpx.MockTransport(handler)
    result = await safe_fetch_url(
        "http://clean.example/about",
        resolver=resolver,
        transport=transport,
    )

    assert result.status_code == 200
    assert result.pinned_ip == "93.184.216.34"
    page_req = seen_requests[-1]
    assert page_req.url.host == "93.184.216.34"
    assert page_req.headers["host"] == "clean.example"
    assert "MRMOutreachBot" in page_req.headers["user-agent"]


def test_worker_health_and_secret_and_body_size_limits():
    client = TestClient(app)

    health = client.get("/health")
    assert health.status_code == 200
    assert health.json() == {"status": "ok"}

    # Missing secret -> 401
    unauth = client.post("/jobs/audit", json={"url": "https://example.com"})
    assert unauth.status_code == 401

    # Wrong secret -> 401
    wrong = client.post(
        "/jobs/audit",
        headers={"X-Worker-Secret": "wrong-secret"},
        json={"url": "https://example.com"},
    )
    assert wrong.status_code == 401

    # Oversized request body -> 413
    oversized = client.post(
        "/jobs/audit",
        headers={"X-Worker-Secret": "test-worker-secret-1234567890-abcdef"},
        content="x" * (300 * 1024),
    )
    assert oversized.status_code == 413


def test_worker_log_redaction():
    redacted = redact_text("Bearer secretToken123 for alice@company.example ?token=xyz")
    assert "secretToken123" not in redacted
    assert "alice@company.example" not in redacted
    assert "xyz" not in redacted

    payload = sanitize_payload(
        {"authorization": "Bearer abc", "x-worker-secret": "my-secret", "email": "a@b.com"}
    )
    assert payload["authorization"] == "[REDACTED]"
    assert payload["x-worker-secret"] == "[REDACTED]"
    assert payload["email"] == "[REDACTED]"

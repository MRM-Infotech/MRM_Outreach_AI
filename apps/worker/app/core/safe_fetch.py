"""
SSRF-Safe HTTP Fetcher for MRM Outreach AI Worker.

Security guarantees:
- Allows ONLY http and https schemes (rejects file://, ftp://, embedded creds, local hostnames).
- Resolves DNS ONCE via socket.getaddrinfo and blocks private, loopback, link-local,
  cloud metadata (169.254.169.254 / fd00:ec2::254), CGNAT (100.64.0.0/10), multicast,
  reserved, and unspecified IPv4 & IPv6 (including IPv4-mapped IPv6) ranges.
- Connects directly to the PINNED resolved IP address (setting Host header and TLS
  sni_hostname extension) so DNS rebinding cannot occur between check and connect.
- Re-validates EVERY redirect hop, capping redirects, response byte size, and timeout.
- Sends an identifiable User-Agent and checks robots.txt before fetching a page.
"""

from dataclasses import dataclass
import ipaddress
import socket
from typing import Callable, Optional
from urllib.parse import urljoin, urlparse, urlunparse
from urllib.robotparser import RobotFileParser

import httpx
from fastapi import HTTPException

from app.core.config import settings

CGNAT_NETWORK = ipaddress.ip_network("100.64.0.0/10")
CLOUD_METADATA_V6 = ipaddress.ip_network("fd00:ec2::/32")


class SSRFBlockedError(HTTPException):
    def __init__(self, detail: str = "Target resolves to a restricted network address"):
        super().__init__(status_code=403, detail=detail)


class ResponseTooLargeError(HTTPException):
    def __init__(self, max_bytes: int):
        super().__init__(
            status_code=413,
            detail=f"Remote response exceeded maximum allowed size ({max_bytes} bytes)",
        )


class RobotsDisallowedError(HTTPException):
    def __init__(self, url: str):
        super().__init__(status_code=403, detail="Fetch disallowed by remote robots.txt")
        self.url = url


@dataclass(frozen=True)
class ValidatedTarget:
    original_url: str
    scheme: str
    hostname: str
    port: int
    pinned_ip: str
    path_and_query: str


@dataclass(frozen=True)
class SafeFetchResult:
    final_url: str
    status_code: int
    content_type: str
    body_bytes: bytes
    pinned_ip: str

    @property
    def text(self) -> str:
        return self.body_bytes.decode("utf-8", errors="ignore")


def is_restricted_ip(ip_str: str) -> bool:
    """Returns True if the IP is NOT a globally routable public unicast IP."""
    ip_obj = ipaddress.ip_address(ip_str)

    if isinstance(ip_obj, ipaddress.IPv6Address) and ip_obj.ipv4_mapped is not None:
        return is_restricted_ip(str(ip_obj.ipv4_mapped))

    if (
        ip_obj.is_private
        or ip_obj.is_loopback
        or ip_obj.is_link_local
        or ip_obj.is_multicast
        or ip_obj.is_reserved
        or ip_obj.is_unspecified
        or not ip_obj.is_global
    ):
        return True

    if isinstance(ip_obj, ipaddress.IPv4Address) and ip_obj in CGNAT_NETWORK:
        return True

    if isinstance(ip_obj, ipaddress.IPv6Address) and ip_obj in CLOUD_METADATA_V6:
        return True

    return False


def resolve_and_validate_url(
    raw_url: str,
    resolver: Optional[Callable[..., list]] = None,
) -> ValidatedTarget:
    """
    Validates URL scheme/host, resolves DNS once, checks EVERY returned IP,
    and returns a pinned public IP to connect to directly.
    """
    parsed = urlparse(raw_url.strip())
    if parsed.scheme not in ("http", "https"):
        raise HTTPException(status_code=400, detail="Only http and https URLs are allowed")
    if parsed.username or parsed.password:
        raise HTTPException(status_code=400, detail="Embedded URL credentials are not allowed")
    if not parsed.hostname:
        raise HTTPException(status_code=400, detail="Invalid target hostname")

    hostname = parsed.hostname.lower().rstrip(".")
    if hostname == "localhost" or hostname.endswith((".localhost", ".local", ".internal")):
        raise SSRFBlockedError("Target resolves to a restricted network address")

    port = parsed.port or (443 if parsed.scheme == "https" else 80)
    if port not in (80, 443):
        raise SSRFBlockedError("Only standard HTTP (80) and HTTPS (443) ports are allowed")

    # Fast-path IP literal validation (prevents DNS lookups on raw IP literals)
    try:
        literal_ip = ipaddress.ip_address(hostname)
        if is_restricted_ip(str(literal_ip)):
            raise SSRFBlockedError("Target resolves to a restricted network address")
        pinned_ip = str(literal_ip)
    except ValueError:
        dns_fn = resolver or socket.getaddrinfo
        try:
            addr_info = dns_fn(hostname, port, type=socket.SOCK_STREAM)
        except socket.gaierror as exc:
            raise HTTPException(status_code=400, detail="Unable to resolve target domain") from exc

        if not addr_info:
            raise HTTPException(status_code=400, detail="Unable to resolve target domain")

        pinned_ip = ""
        for entry in addr_info:
            ip_str = entry[4][0]
            if is_restricted_ip(ip_str):
                raise SSRFBlockedError("Target resolves to a restricted network address")
            if not pinned_ip:
                pinned_ip = ip_str

    path = parsed.path or "/"
    path_and_query = f"{path}?{parsed.query}" if parsed.query else path

    return ValidatedTarget(
        original_url=raw_url.strip(),
        scheme=parsed.scheme,
        hostname=hostname,
        port=port,
        pinned_ip=pinned_ip,
        path_and_query=path_and_query,
    )


def _build_pinned_request_url(target: ValidatedTarget) -> str:
    ip_host = f"[{target.pinned_ip}]" if ":" in target.pinned_ip else target.pinned_ip
    default_port = 443 if target.scheme == "https" else 80
    netloc = ip_host if target.port == default_port else f"{ip_host}:{target.port}"
    return urlunparse((target.scheme, netloc, target.path_and_query, "", "", ""))


async def _fetch_single_pinned(
    client: httpx.AsyncClient,
    target: ValidatedTarget,
    user_agent: str,
    max_bytes: int,
) -> tuple[int, dict[str, str], bytes]:
    pinned_url = _build_pinned_request_url(target)
    host_header = (
        target.hostname
        if target.port in (80, 443)
        else f"{target.hostname}:{target.port}"
    )
    headers = {
        "Host": host_header,
        "User-Agent": user_agent,
        "Accept": "text/html,text/plain,application/xhtml+xml;q=0.9,*/*;q=0.8",
    }
    extensions = {"sni_hostname": target.hostname} if target.scheme == "https" else {}

    async with client.stream(
        "GET",
        pinned_url,
        headers=headers,
        extensions=extensions,
    ) as resp:
        # Check Content-Length header upfront before streaming
        content_length_raw = resp.headers.get("content-length")
        if content_length_raw and content_length_raw.isdigit():
            if int(content_length_raw) > max_bytes:
                raise ResponseTooLargeError(max_bytes)

        chunks: list[bytes] = []
        total = 0
        async for chunk in resp.aiter_bytes():
            total += len(chunk)
            if total > max_bytes:
                raise ResponseTooLargeError(max_bytes)
            chunks.append(chunk)

        return resp.status_code, dict(resp.headers), b"".join(chunks)


async def _check_robots_txt(
    client: httpx.AsyncClient,
    target: ValidatedTarget,
    user_agent: str,
    resolver: Optional[Callable[..., list]] = None,
) -> None:
    """
    Fetches /robots.txt via the same SSRF-safe pinned-IP path and enforces Disallow rules.
    If robots.txt returns 404/unreachable, crawling is allowed per RFC 9309 default.
    """
    robots_url = f"{target.scheme}://{target.hostname}/robots.txt"
    try:
        robots_target = resolve_and_validate_url(robots_url, resolver=resolver)
        status, _headers, body = await _fetch_single_pinned(
            client=client,
            target=robots_target,
            user_agent=user_agent,
            max_bytes=min(128 * 1024, settings.MAX_RESPONSE_BYTES),
        )
    except HTTPException:
        raise
    except Exception:
        return

    if status == 200 and body:
        parser = RobotFileParser()
        parser.parse(body.decode("utf-8", errors="ignore").splitlines())
        if not parser.can_fetch(user_agent, target.original_url):
            raise RobotsDisallowedError(target.original_url)


async def safe_fetch_url(
    raw_url: str,
    *,
    check_robots: bool = True,
    max_redirects: Optional[int] = None,
    max_bytes: Optional[int] = None,
    timeout_sec: Optional[float] = None,
    user_agent: Optional[str] = None,
    resolver: Optional[Callable[..., list]] = None,
    transport: Optional[httpx.AsyncBaseTransport] = None,
) -> SafeFetchResult:
    """
    Fetches a public HTTP(S) URL safely with pinned DNS, per-hop redirect SSRF validation,
    size/time caps, identifiable User-Agent, and robots.txt compliance.
    """
    effective_redirects = settings.MAX_REDIRECTS if max_redirects is None else max_redirects
    effective_max_bytes = settings.MAX_RESPONSE_BYTES if max_bytes is None else max_bytes
    effective_timeout = settings.REQUEST_TIMEOUT_SEC if timeout_sec is None else timeout_sec
    effective_ua = user_agent or settings.USER_AGENT

    current_url = raw_url.strip()
    target = resolve_and_validate_url(current_url, resolver=resolver)

    async with httpx.AsyncClient(
        follow_redirects=False,
        timeout=httpx.Timeout(effective_timeout),
        verify=True,
        transport=transport,
    ) as client:
        if check_robots:
            await _check_robots_txt(client, target, effective_ua, resolver=resolver)

        for hop in range(effective_redirects + 1):
            status_code, headers, body_bytes = await _fetch_single_pinned(
                client=client,
                target=target,
                user_agent=effective_ua,
                max_bytes=effective_max_bytes,
            )

            location = headers.get("location") or headers.get("Location")
            if 300 <= status_code < 400 and location:
                if hop >= effective_redirects:
                    raise HTTPException(status_code=502, detail="Too many redirects")
                next_url = urljoin(target.original_url, location)
                target = resolve_and_validate_url(next_url, resolver=resolver)
                if check_robots:
                    await _check_robots_txt(client, target, effective_ua, resolver=resolver)
                continue

            return SafeFetchResult(
                final_url=target.original_url,
                status_code=status_code,
                content_type=headers.get("content-type", ""),
                body_bytes=body_bytes,
                pinned_ip=target.pinned_ip,
            )

    raise HTTPException(status_code=502, detail="Too many redirects")

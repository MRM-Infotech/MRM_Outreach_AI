import hmac
import ipaddress
import os
import socket
from urllib.parse import urlparse

from fastapi import Header, HTTPException
from app.core.config import settings


def verify_internal_caller(x_worker_secret: str = Header(default="")) -> None:
    expected_secret = settings.INTERNAL_WORKER_SECRET or os.getenv("INTERNAL_WORKER_SECRET", "")
    if (
        not expected_secret
        or not x_worker_secret
        or not hmac.compare_digest(x_worker_secret, expected_secret)
    ):
        raise HTTPException(status_code=401, detail="Unauthorized worker call")


def _is_restricted_ip(ip_str: str) -> bool:
    ip_obj = ipaddress.ip_address(ip_str)
    if (
        ip_obj.is_private
        or ip_obj.is_loopback
        or ip_obj.is_link_local
        or ip_obj.is_multicast
        or ip_obj.is_reserved
        or ip_obj.is_unspecified
    ):
        return True
    if isinstance(ip_obj, ipaddress.IPv6Address) and ip_obj.ipv4_mapped is not None:
        mapped = ip_obj.ipv4_mapped
        return (
            mapped.is_private
            or mapped.is_loopback
            or mapped.is_link_local
            or mapped.is_multicast
            or mapped.is_reserved
            or mapped.is_unspecified
        )
    return False


def assert_safe_public_url(raw_url: str) -> str:
    """Blocks SSRF to loopback, private networks, link-local, and cloud metadata IPs."""
    parsed = urlparse(raw_url)
    if parsed.scheme not in ("http", "https"):
        raise HTTPException(status_code=400, detail="Only http and https URLs are allowed")
    if parsed.username or parsed.password:
        raise HTTPException(status_code=400, detail="Embedded URL credentials are not allowed")
    if not parsed.hostname:
        raise HTTPException(status_code=400, detail="Invalid target hostname")

    hostname = parsed.hostname.lower().rstrip(".")
    if hostname == "localhost" or hostname.endswith((".localhost", ".local", ".internal")):
        raise HTTPException(
            status_code=403,
            detail="Target resolves to a restricted network address",
        )

    try:
        addr_info = socket.getaddrinfo(hostname, None)
    except socket.gaierror:
        raise HTTPException(status_code=400, detail="Unable to resolve target domain")

    if not addr_info:
        raise HTTPException(status_code=400, detail="Unable to resolve target domain")

    for entry in addr_info:
        ip_str = entry[4][0]
        if _is_restricted_ip(ip_str):
            raise HTTPException(
                status_code=403,
                detail="Target resolves to a restricted network address",
            )

    return raw_url

import hmac
import os

from fastapi import Header, HTTPException
from app.core.config import settings
from app.core.safe_fetch import is_restricted_ip, resolve_and_validate_url


def verify_internal_caller(x_worker_secret: str = Header(default="")) -> None:
    expected_secret = (
        settings.active_shared_secret
        or os.getenv("WORKER_SHARED_SECRET", "")
        or os.getenv("INTERNAL_WORKER_SECRET", "")
    )
    if (
        not expected_secret
        or not x_worker_secret
        or not hmac.compare_digest(x_worker_secret, expected_secret)
    ):
        raise HTTPException(status_code=401, detail="Unauthorized worker call")


def _is_restricted_ip(ip_str: str) -> bool:
    return is_restricted_ip(ip_str)


def assert_safe_public_url(raw_url: str) -> str:
    """Blocks SSRF to loopback, private networks, link-local, CGNAT, and cloud metadata IPs."""
    target = resolve_and_validate_url(raw_url)
    return target.original_url

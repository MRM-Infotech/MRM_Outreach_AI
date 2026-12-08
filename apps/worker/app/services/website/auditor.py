import time
from typing import Any, Dict, List
from urllib.parse import urljoin

import httpx
from bs4 import BeautifulSoup
from fastapi import HTTPException

from app.core.config import settings
from app.core.security import assert_safe_public_url


async def _fetch_safe_html(client: httpx.AsyncClient, initial_url: str) -> tuple[str, int, str]:
    current_url = assert_safe_public_url(initial_url)
    for _ in range(3):
        async with client.stream("GET", current_url) as resp:
            if 300 <= resp.status_code < 400 and resp.headers.get("location"):
                next_url = urljoin(current_url, resp.headers["location"])
                current_url = assert_safe_public_url(next_url)
                continue

            chunks: List[bytes] = []
            total = 0
            async for chunk in resp.aiter_bytes():
                total += len(chunk)
                if total > settings.MAX_RESPONSE_BYTES:
                    break
                chunks.append(chunk)

            html = b"".join(chunks).decode("utf-8", errors="ignore")
            return current_url, resp.status_code, html

    raise httpx.TooManyRedirects("Too many redirects")


async def audit_website(url: str) -> Dict[str, Any]:
    target = url.strip()
    if not target.startswith(("http://", "https://")):
        target = f"https://{target}"

    safe_target = assert_safe_public_url(target)

    start = time.perf_counter()
    try:
        async with httpx.AsyncClient(
            follow_redirects=False,
            timeout=settings.REQUEST_TIMEOUT_SEC,
            verify=True,
            headers={"User-Agent": "MRMOutreachBot/1.0 (+https://mrminfotech.com)"},
        ) as client:
            final_url, status_code, html = await _fetch_safe_html(client, safe_target)
        load_ms = int((time.perf_counter() - start) * 1000)

        soup = BeautifulSoup(html, "html.parser")
        has_ssl = final_url.startswith("https://")
        title = soup.title.string.strip()[:200] if soup.title and soup.title.string else ""
        meta_desc_tag = soup.find("meta", attrs={"name": "description"})
        meta_desc = meta_desc_tag.get("content", "").strip()[:400] if meta_desc_tag else ""
        viewport_tag = soup.find("meta", attrs={"name": "viewport"})
        mobile_friendly = viewport_tag is not None
        h1_count = len(soup.find_all("h1"))
        lower_html = html.lower()
        has_booking = any(
            k in lower_html for k in ["book now", "appointment", "schedule", "calendly"]
        )
        has_ecommerce = any(
            k in lower_html for k in ["add to cart", "shopify", "woocommerce", "checkout"]
        )

        # Calculate realistic scores
        perf_score = 95 if load_ms < 800 else 80 if load_ms < 1800 else 60 if load_ms < 3500 else 35
        seo_score = 40
        if title:
            seo_score += 20
        if meta_desc:
            seo_score += 20
        if h1_count > 0:
            seo_score += 10
        if has_ssl:
            seo_score += 10

        issues = []
        if not has_ssl:
            issues.append("Missing HTTPS/SSL security")
        if not mobile_friendly:
            issues.append("Not mobile-responsive (missing viewport meta)")
        if load_ms > 2000:
            issues.append(f"Slow page load ({load_ms}ms)")
        if not meta_desc:
            issues.append("Missing SEO meta description")
        if not has_booking:
            issues.append("No online booking/appointment system detected")

        summary = (
            f"Loaded in {load_ms}ms (HTTP {status_code}). "
            f"Issues: {', '.join(issues) if issues else 'Well-optimized baseline site'}."
        )

        return {
            "url": final_url,
            "status": "COMPLETED",
            "performance_score": perf_score,
            "seo_score": min(100, seo_score),
            "mobile_friendly": mobile_friendly,
            "summary": summary,
            "evidence": {
                "httpStatus": status_code,
                "loadTimeMs": load_ms,
                "hasSsl": has_ssl,
                "hasTitle": bool(title),
                "hasMetaDescription": bool(meta_desc),
                "h1Count": h1_count,
                "hasBookingSystem": has_booking,
                "hasEcommerce": has_ecommerce,
                "detectedIssues": issues,
            },
        }
    except HTTPException:
        raise
    except Exception as e:
        return {
            "url": safe_target,
            "status": "FAILED",
            "performance_score": 0,
            "seo_score": 0,
            "mobile_friendly": False,
            "summary": f"Website unreachable or broken ({type(e).__name__}). High opportunity for website rebuild.",
            "evidence": {
                "error": type(e).__name__,
                "detectedIssues": ["Website unreachable or down"],
            },
        }

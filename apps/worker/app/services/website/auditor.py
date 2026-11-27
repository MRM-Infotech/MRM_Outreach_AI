import time
import httpx
from bs4 import BeautifulSoup
from typing import Dict, Any

async def audit_website(url: str) -> Dict[str, Any]:
    target = url.strip()
    if not target.startswith(("http://", "https://")):
        target = f"https://{target}"

    start = time.perf_counter()
    try:
        async with httpx.AsyncClient(follow_redirects=True, timeout=10.0, verify=False) as client:
            resp = await client.get(target, headers={"User-Agent": "MRMOutreachBot/1.0"})
        load_ms = int((time.perf_counter() - start) * 1000)

        soup = BeautifulSoup(resp.text, "html.parser")
        has_ssl = str(resp.url).startswith("https://")
        title = soup.title.string.strip() if soup.title and soup.title.string else ""
        meta_desc_tag = soup.find("meta", attrs={"name": "description"})
        meta_desc = meta_desc_tag.get("content", "").strip() if meta_desc_tag else ""
        viewport_tag = soup.find("meta", attrs={"name": "viewport"})
        mobile_friendly = viewport_tag is not None
        h1_count = len(soup.find_all("h1"))
        has_booking = any(k in resp.text.lower() for k in ["book now", "appointment", "schedule", "calendly"])
        has_ecommerce = any(k in resp.text.lower() for k in ["add to cart", "shopify", "woocommerce", "checkout"])

        # Calculate realistic scores
        perf_score = 95 if load_ms < 800 else 80 if load_ms < 1800 else 60 if load_ms < 3500 else 35
        seo_score = 40
        if title: seo_score += 20
        if meta_desc: seo_score += 20
        if h1_count > 0: seo_score += 10
        if has_ssl: seo_score += 10

        issues = []
        if not has_ssl: issues.append("Missing HTTPS/SSL security")
        if not mobile_friendly: issues.append("Not mobile-responsive (missing viewport meta)")
        if load_ms > 2000: issues.append(f"Slow page load ({load_ms}ms)")
        if not meta_desc: issues.append("Missing SEO meta description")
        if not has_booking: issues.append("No online booking/appointment system detected")

        summary = (
            f"Loaded in {load_ms}ms (HTTP {resp.status_code}). "
            f"Issues: {', '.join(issues) if issues else 'Well-optimized baseline site'}."
        )

        return {
            "url": str(resp.url),
            "status": "COMPLETED",
            "performance_score": perf_score,
            "seo_score": min(100, seo_score),
            "mobile_friendly": mobile_friendly,
            "summary": summary,
            "evidence": {
                "httpStatus": resp.status_code,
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
    except Exception as e:
        return {
            "url": target,
            "status": "FAILED",
            "performance_score": 0,
            "seo_score": 0,
            "mobile_friendly": False,
            "summary": f"Website unreachable or broken ({str(e)[:120]}). High opportunity for website rebuild.",
            "evidence": {"error": str(e)[:200], "detectedIssues": ["Website unreachable or down"]},
        }

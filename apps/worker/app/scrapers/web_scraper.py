import re
from typing import Any, Dict, List

import httpx
from bs4 import BeautifulSoup

from app.core.config import settings
from app.core.security import assert_safe_public_url
from app.schemas.job_schemas import ScrapeRequest

EMAIL_REGEX = re.compile(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}")


async def scrape_targets_batch(payload: ScrapeRequest) -> Dict[str, Any]:
    results: List[Dict[str, Any]] = []

    async with httpx.AsyncClient(
        timeout=settings.REQUEST_TIMEOUT_SEC,
        follow_redirects=False,  # Prevent redirect-based SSRF bypass
        verify=True,
        headers={"User-Agent": "MRMOutreachBot/1.0 (+https://mrminfotech.com)"},
    ) as client:
        for url_obj in payload.target_urls:
            safe_url = assert_safe_public_url(str(url_obj))
            try:
                async with client.stream("GET", safe_url) as resp:
                    if resp.status_code >= 400:
                        results.append({"url": safe_url, "status": "failed", "emails": []})
                        continue

                    chunks: List[bytes] = []
                    total = 0
                    async for chunk in resp.aiter_bytes():
                        total += len(chunk)
                        if total > settings.MAX_RESPONSE_BYTES:
                            break
                        chunks.append(chunk)

                    html = b"".join(chunks).decode("utf-8", errors="ignore")
                    soup = BeautifulSoup(html, "html.parser")
                    title = (
                        soup.title.string.strip()[:200]
                        if soup.title and soup.title.string
                        else ""
                    )
                    text = soup.get_text(" ", strip=True)[:8000]
                    emails = sorted(set(e.lower() for e in EMAIL_REGEX.findall(text)))

                    results.append(
                        {
                            "url": safe_url,
                            "status": "ok",
                            "page_title": title,
                            "emails": emails[:50],
                            "snippet": text[:1500],
                        }
                    )
            except httpx.HTTPError:
                results.append({"url": safe_url, "status": "error", "emails": []})

    return {
        "scrape_job_id": payload.scrape_job_id,
        "processed": len(results),
        "results": results,
    }

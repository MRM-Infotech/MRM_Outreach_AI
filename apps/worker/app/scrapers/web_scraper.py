import re
from typing import Any, Dict, List

import httpx
from bs4 import BeautifulSoup
from fastapi import HTTPException

from app.core.safe_fetch import safe_fetch_url
from app.schemas.job_schemas import ScrapeRequest

EMAIL_REGEX = re.compile(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}")


async def scrape_targets_batch(payload: ScrapeRequest) -> Dict[str, Any]:
    results: List[Dict[str, Any]] = []

    for url_obj in payload.target_urls:
        raw_url = str(url_obj)
        try:
            fetched = await safe_fetch_url(raw_url, check_robots=True)
            if fetched.status_code >= 400:
                results.append({"url": fetched.final_url, "status": "failed", "emails": []})
                continue

            soup = BeautifulSoup(fetched.text, "html.parser")
            title = (
                soup.title.string.strip()[:200]
                if soup.title and soup.title.string
                else ""
            )
            text = soup.get_text(" ", strip=True)[:8000]
            emails = sorted(set(e.lower() for e in EMAIL_REGEX.findall(text)))

            results.append(
                {
                    "url": fetched.final_url,
                    "status": "ok",
                    "page_title": title,
                    "emails": emails[:50],
                    "snippet": text[:1500],
                }
            )
        except HTTPException:
            raise
        except httpx.HTTPError:
            results.append({"url": raw_url, "status": "error", "emails": []})

    return {
        "scrape_job_id": payload.scrape_job_id,
        "processed": len(results),
        "results": results,
    }

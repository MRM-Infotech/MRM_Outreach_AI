"""MRM Outreach AI — Python Worker (FastAPI)"""

from fastapi import FastAPI

app = FastAPI(
    title="MRM Outreach AI Worker",
    description="AI & Scraper micro-service for lead scraping and email personalization",
    version="0.1.0",
)


@app.get("/health")
async def health_check():
    return {"status": "ok", "service": "mrm-worker"}

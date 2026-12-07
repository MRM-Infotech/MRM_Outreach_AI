from fastapi import Depends, FastAPI

from app.core.config import settings
from app.core.security import verify_internal_caller
from app.schemas.job_schemas import (
    WebsiteAuditRequest,
    WebsiteAuditResult,
    AiAnalysisRequest,
    AiAnalysisResult,
    ScrapeRequest,
)
from app.ai.email_generator import (
    EmailGenerationRequest,
    EmailGenerationResponse,
    generate_cold_email,
)
from app.services.website.auditor import audit_website
from app.ai.business_analyzer import analyze_business
from app.scrapers.web_scraper import scrape_targets_batch

app = FastAPI(
    title=settings.APP_NAME,
    description="Python Background Worker for Website Audits, Scraping & AI Analysis",
    version="0.1.0",
    docs_url=None,
    redoc_url=None,
)


@app.get("/health")
@app.get("/healthz")
async def health_check():
    return {
        "status": "healthy",
        "service": "mrm-worker",
        "environment": settings.ENVIRONMENT,
    }


@app.post(
    "/ai/generate-email",
    response_model=EmailGenerationResponse,
    dependencies=[Depends(verify_internal_caller)],
)
async def api_generate_email(payload: EmailGenerationRequest):
    return generate_cold_email(payload, api_key=settings.GEMINI_API_KEY)


@app.post(
    "/jobs/audit",
    response_model=WebsiteAuditResult,
    dependencies=[Depends(verify_internal_caller)],
)
async def process_audit(payload: WebsiteAuditRequest):
    result = await audit_website(payload.url)
    return WebsiteAuditResult(**result)


@app.post(
    "/jobs/analyze",
    response_model=AiAnalysisResult,
    dependencies=[Depends(verify_internal_caller)],
)
async def process_ai_analysis(payload: AiAnalysisRequest):
    return analyze_business(payload, api_key=settings.GEMINI_API_KEY)


@app.post(
    "/internal/scrape",
    dependencies=[Depends(verify_internal_caller)],
)
async def scrape_targets(payload: ScrapeRequest):
    return await scrape_targets_batch(payload)

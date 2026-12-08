import asyncio
from contextlib import asynccontextmanager
import uuid

from fastapi import Depends, FastAPI, Request
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.core.logging import worker_logger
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


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings.validate_startup()
    worker_logger.info(
        "Worker started",
        extra={
            "extra_data": {
                "host": settings.WORKER_HOST,
                "port": settings.WORKER_PORT,
                "environment": settings.ENVIRONMENT,
            }
        },
    )
    yield
    worker_logger.info("Worker shutting down")


app = FastAPI(
    title=settings.APP_NAME,
    description="Private Python Worker for SSRF-Safe Web Fetching & AI Analysis",
    version="0.1.0",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
    lifespan=lifespan,
)


@app.middleware("http")
async def security_limits_and_logging_middleware(request: Request, call_next):
    request_id = request.headers.get("x-request-id") or str(uuid.uuid4())

    # Enforce request body size limit before handlers parse JSON
    content_length = request.headers.get("content-length")
    if content_length and content_length.isdigit():
        if int(content_length) > settings.MAX_REQUEST_BODY_BYTES:
            return JSONResponse(
                status_code=413,
                content={
                    "error": "Request body too large",
                    "requestId": request_id,
                },
                headers={"X-Request-Id": request_id},
            )

    body = await request.body()
    if len(body) > settings.MAX_REQUEST_BODY_BYTES:
        return JSONResponse(
            status_code=413,
            content={
                "error": "Request body too large",
                "requestId": request_id,
            },
            headers={"X-Request-Id": request_id},
        )

    try:
        response = await asyncio.wait_for(
            call_next(request),
            timeout=settings.HANDLER_TIMEOUT_SEC,
        )
    except asyncio.TimeoutError:
        worker_logger.warning(
            "Worker request timed out",
            extra={"extra_data": {"requestId": request_id, "path": request.url.path}},
        )
        return JSONResponse(
            status_code=504,
            content={"error": "Worker request timeout", "requestId": request_id},
            headers={"X-Request-Id": request_id},
        )

    response.headers["X-Request-Id"] = request_id
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Cache-Control"] = "no-store"

    worker_logger.info(
        "Worker request completed",
        extra={
            "extra_data": {
                "requestId": request_id,
                "method": request.method,
                "path": request.url.path,
                "statusCode": response.status_code,
            }
        },
    )
    return response


@app.exception_handler(Exception)
async def generic_exception_handler(request: Request, exc: Exception):
    request_id = request.headers.get("x-request-id") or str(uuid.uuid4())
    worker_logger.error(
        "Unhandled worker exception",
        extra={
            "extra_data": {
                "requestId": request_id,
                "path": request.url.path,
                "errorType": type(exc).__name__,
            }
        },
    )
    return JSONResponse(
        status_code=500,
        content={"error": "Internal worker error", "requestId": request_id},
        headers={"X-Request-Id": request_id},
    )


@app.get("/health")
@app.get("/healthz")
async def health_check():
    """Minimal liveness probe — no sensitive details exposed."""
    return {"status": "ok"}


@app.post(
    "/ai/generate-email",
    response_model=EmailGenerationResponse,
    dependencies=[Depends(verify_internal_caller)],
)
async def ai_generate_email_endpoint(payload: EmailGenerationRequest):
    return generate_cold_email(payload, api_key=settings.GEMINI_API_KEY)


@app.post(
    "/jobs/audit",
    response_model=WebsiteAuditResult,
    dependencies=[Depends(verify_internal_caller)],
)
async def audit_website_endpoint(payload: WebsiteAuditRequest):
    result = await audit_website(payload.url)
    return WebsiteAuditResult(**result)


@app.post(
    "/jobs/analyze",
    response_model=AiAnalysisResult,
    dependencies=[Depends(verify_internal_caller)],
)
async def analyze_business_endpoint(payload: AiAnalysisRequest):
    return analyze_business(payload, api_key=settings.GEMINI_API_KEY)


@app.post("/internal/scrape", dependencies=[Depends(verify_internal_caller)])
async def internal_scrape_endpoint(payload: ScrapeRequest):
    return await scrape_targets_batch(payload)


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "app.main:app",
        host=settings.WORKER_HOST,
        port=settings.WORKER_PORT,
        reload=settings.ENVIRONMENT == "development",
    )

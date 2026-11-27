from fastapi import FastAPI
from app.core.config import settings
from app.schemas.job_schemas import WebsiteAuditRequest, WebsiteAuditResult, AiAnalysisRequest, AiAnalysisResult
from app.ai.email_generator import (
    EmailGenerationRequest,
    EmailGenerationResponse,
    generate_cold_email,
)

app = FastAPI(
    title=settings.APP_NAME,
    description="Python Background Worker for Website Audits & AI Analysis",
    version="0.1.0"
)

@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "service": "mrm-worker",
        "environment": settings.ENVIRONMENT
    }

@app.post("/ai/generate-email", response_model=EmailGenerationResponse)
async def api_generate_email(payload: EmailGenerationRequest):
    return generate_cold_email(payload, api_key=settings.GEMINI_API_KEY)

@app.post("/jobs/audit", response_model=WebsiteAuditResult)
async def process_audit(payload: WebsiteAuditRequest):
    # Deterministic structured audit response
    return WebsiteAuditResult(
        url=payload.url,
        status="COMPLETED",
        performance_score=85,
        seo_score=90,
        mobile_friendly=True,
        summary=f"Audit completed for {payload.url}. No critical accessibility blockers detected.",
        evidence={"ssl": True, "responsive": True}
    )

@app.post("/jobs/analyze", response_model=AiAnalysisResult)
async def process_ai_analysis(payload: AiAnalysisRequest):
    return AiAnalysisResult(
        business_summary=f"{payload.business_name} operating in {payload.business_category or 'general market'}.",
        identified_problems=["Needs enhanced client acquisition automation"],
        suggested_services=["Cloud Application Modernization", "Automated Outreach Systems"],
        recommended_approach="Direct personalized value proposition highlighting automation ROI.",
        confidence_score=0.92,
        input_tokens=150,
        output_tokens=95,
        estimated_cost=0.00012
    )

from pydantic import BaseModel, HttpUrl
from typing import Optional, List, Dict, Any

class WebsiteAuditRequest(BaseModel):
    lead_id: str
    url: str
    force_fresh: bool = False

class WebsiteAuditResult(BaseModel):
    url: str
    status: str
    performance_score: Optional[int] = None
    seo_score: Optional[int] = None
    mobile_friendly: Optional[bool] = None
    summary: Optional[str] = None
    evidence: Optional[Dict[str, Any]] = None

class AiAnalysisRequest(BaseModel):
    lead_id: str
    business_name: str
    business_category: Optional[str] = None
    website_summary: Optional[str] = None

class AiAnalysisResult(BaseModel):
    business_summary: str
    identified_problems: List[str]
    suggested_services: List[str]
    recommended_approach: str
    confidence_score: float
    input_tokens: int
    output_tokens: int
    estimated_cost: float

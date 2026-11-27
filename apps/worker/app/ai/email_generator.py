import os
import json
import logging
from typing import Optional, Dict, Any
from pydantic import BaseModel, Field

logger = logging.getLogger(__name__)

class EmailGenerationRequest(BaseModel):
    businessName: str
    businessCategory: Optional[str] = "Business"
    location: Optional[str] = "your area"
    website: Optional[str] = None
    problem: Optional[str] = None
    senderName: Optional[str] = "Muhibur Mahin"
    senderCompany: Optional[str] = "MRM InfoTech"
    customPromptGuide: Optional[str] = None

class EmailGenerationResponse(BaseModel):
    subject: str
    body: str

def generate_cold_email(req: EmailGenerationRequest, api_key: Optional[str] = None) -> EmailGenerationResponse:
    key = api_key or os.getenv("GEMINI_API_KEY", "")

    # Fallback template if no API key is provided
    fallback_subject = f"Quick question regarding {req.businessName}"
    pain_point_mention = f" I noticed {req.problem}." if req.problem else f" We help companies in {req.location} streamline operations and client engagement."
    fallback_body = (
        f"Hi {req.businessName} Team,\n\n"
        f"I came across {req.businessName} while reviewing leading businesses in {req.location}.{pain_point_mention}\n\n"
        f"At {req.senderCompany}, we specialize in AI-driven outreach and intelligent workflow automation designed to solve exactly these operational bottlenecks.\n\n"
        f"Would you be open to a brief 5-minute conversation this week to explore if we can deliver similar results for {req.businessName}?\n\n"
        f"Best regards,\n"
        f"{req.senderName}\n"
        f"{req.senderCompany}"
    )

    if not key:
        return EmailGenerationResponse(subject=fallback_subject, body=fallback_body)

    try:
        import google.generativeai as genai
        genai.configure(api_key=key)

        prompt = f"""You are an elite B2B cold email copywriter for {req.senderCompany}.
Write a concise, high-converting, personalized B2B cold email for a prospective client.

Target Prospect Details:
- Business Name: {req.businessName}
- Industry/Category: {req.businessCategory}
- Location: {req.location}
- Website: {req.website or 'N/A'}
- Observed Pain Point / Opportunity: {req.problem or 'Operational and lead generation automation'}

Sender Details:
- Name: {req.senderName}
- Company: {req.senderCompany}

Guidance:
{req.customPromptGuide or 'Keep it under 120 words. No robotic pleasantries. Direct value proposition with a low-friction CTA.'}

Return ONLY a valid JSON object matching this schema, with no markdown code fences:
{{
  "subject": "Compelling personalized subject line",
  "body": "Email body text using line breaks"
}}
"""

        model = genai.GenerativeModel("gemini-2.0-flash")
        result = model.generate_content(
            prompt,
            generation_config={"response_mime_type": "application/json"}
        )

        text = result.text.strip()
        if text.startswith("```"):
            text = text.split("```")[1]
            if text.startswith("json"):
                text = text[4:].strip()

        data = json.loads(text)
        return EmailGenerationResponse(
            subject=data.get("subject", fallback_subject),
            body=data.get("body", fallback_body)
        )
    except Exception as e:
        logger.error(f"Gemini API generation failed: {e}. Falling back to deterministic personalized template.")
        return EmailGenerationResponse(subject=fallback_subject, body=fallback_body)

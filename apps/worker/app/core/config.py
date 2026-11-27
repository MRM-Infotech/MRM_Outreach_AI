import os
from pydantic import BaseModel
from dotenv import load_dotenv

load_dotenv()

class Settings(BaseModel):
    APP_NAME: str = "MRM Outreach AI Worker"
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")
    REDIS_URL: str = os.getenv("REDIS_URL", "redis://localhost:6379")
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    API_BASE_URL: str = os.getenv("API_BASE_URL", "http://localhost:3001/api")

settings = Settings()

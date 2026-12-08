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
    INTERNAL_WORKER_SECRET: str = os.getenv("INTERNAL_WORKER_SECRET", "")
    MAX_RESPONSE_BYTES: int = 2 * 1024 * 1024  # 2 MB cap per page
    REQUEST_TIMEOUT_SEC: float = 10.0


settings = Settings()

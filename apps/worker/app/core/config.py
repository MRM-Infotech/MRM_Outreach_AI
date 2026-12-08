from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """
    Fail-fast worker configuration powered by pydantic-settings.
    SECURITY: The worker MUST NEVER hold database URLs or database credentials.
    """

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=True,
    )

    APP_NAME: str = "MRM Outreach AI Worker"
    ENVIRONMENT: str = Field(default="development")
    WORKER_HOST: str = Field(default="127.0.0.1")
    WORKER_PORT: int = Field(default=8001, ge=1, le=65535)
    LOG_LEVEL: str = Field(default="INFO")

    # Shared internal auth secret (supports both WORKER_SHARED_SECRET and legacy INTERNAL_WORKER_SECRET)
    WORKER_SHARED_SECRET: str = Field(default="")
    INTERNAL_WORKER_SECRET: str = Field(default="")

    # Only external AI credential permitted on worker (not used in Step 1 baseline)
    GEMINI_API_KEY: str = Field(default="")

    # Hard safety bounds
    MAX_REQUEST_BODY_BYTES: int = Field(default=256 * 1024, ge=1024, le=2 * 1024 * 1024)
    MAX_RESPONSE_BYTES: int = Field(default=2 * 1024 * 1024, ge=1024, le=10 * 1024 * 1024)
    REQUEST_TIMEOUT_SEC: float = Field(default=10.0, gt=0.5, le=60.0)
    HANDLER_TIMEOUT_SEC: float = Field(default=25.0, gt=1.0, le=120.0)
    MAX_REDIRECTS: int = Field(default=3, ge=0, le=5)
    USER_AGENT: str = Field(
        default="MRMOutreachBot/1.0 (+https://mrminfotech.com)",
        min_length=5,
        max_length=200,
    )

    @field_validator("ENVIRONMENT")
    @classmethod
    def validate_environment(cls, value: str) -> str:
        allowed = {"development", "test", "production"}
        if value not in allowed:
            raise ValueError(f"ENVIRONMENT must be one of {sorted(allowed)}")
        return value

    @property
    def active_shared_secret(self) -> str:
        return (self.WORKER_SHARED_SECRET or self.INTERNAL_WORKER_SECRET or "").strip()

    def validate_startup(self) -> None:
        """Fail fast on startup when shared secret is missing or weak outside test mode."""
        secret = self.active_shared_secret
        if self.ENVIRONMENT != "test" and len(secret) < 32:
            raise ValueError(
                "WORKER_SHARED_SECRET (or INTERNAL_WORKER_SECRET) must be set and at least 32 characters"
            )


settings = Settings()

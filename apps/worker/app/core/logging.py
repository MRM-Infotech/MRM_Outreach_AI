import json
import logging
import re
from datetime import datetime, timezone
from typing import Any

EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
BEARER_RE = re.compile(r"(Bearer\s+)[A-Za-z0-9\-._~+/]+=*", re.IGNORECASE)
QUERY_SECRET_RE = re.compile(
    r"([?&](?:token|secret|key|password|email)=)[^&\s]*", re.IGNORECASE
)

REDACTED_FIELD_NAMES = {
    "authorization",
    "cookie",
    "set-cookie",
    "x-worker-secret",
    "password",
    "token",
    "secret",
    "api_key",
    "apikey",
    "gemini_api_key",
    "worker_shared_secret",
    "internal_worker_secret",
    "email",
}


def redact_text(text: str) -> str:
    text = EMAIL_RE.sub("[REDACTED_EMAIL]", text)
    text = BEARER_RE.sub(r"\1[REDACTED]", text)
    text = QUERY_SECRET_RE.sub(r"\1[REDACTED]", text)
    return text


def sanitize_payload(value: Any, depth: int = 0) -> Any:
    if depth > 6:
        return "[TRUNCATED]"
    if value is None or isinstance(value, (int, float, bool)):
        return value
    if isinstance(value, str):
        return redact_text(value)
    if isinstance(value, (list, tuple)):
        return [sanitize_payload(item, depth + 1) for item in value]
    if isinstance(value, dict):
        sanitized = {}
        for k, v in value.items():
            if str(k).lower() in REDACTED_FIELD_NAMES:
                sanitized[k] = "[REDACTED]"
            else:
                sanitized[k] = sanitize_payload(v, depth + 1)
        return sanitized
    return redact_text(str(value))


class RedactedJsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        payload: dict[str, Any] = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "service": "mrm-outreach-worker",
            "logger": record.name,
            "message": redact_text(record.getMessage()),
        }
        extra_data = getattr(record, "extra_data", None)
        if isinstance(extra_data, dict):
            payload["data"] = sanitize_payload(extra_data)
        return json.dumps(payload, ensure_ascii=True)


def get_worker_logger(name: str = "mrm.worker") -> logging.Logger:
    logger = logging.getLogger(name)
    if not logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(RedactedJsonFormatter())
        logger.addHandler(handler)
        logger.propagate = False
    logger.setLevel(logging.INFO)
    return logger


worker_logger = get_worker_logger()

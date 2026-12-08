import os
import pytest
from fastapi.testclient import TestClient

os.environ["ENVIRONMENT"] = "test"
os.environ["WORKER_SHARED_SECRET"] = "test-worker-secret-1234567890-abcdef"
os.environ["INTERNAL_WORKER_SECRET"] = "test-worker-secret-1234567890-abcdef"

from app.main import app  # noqa: E402
from app.core.security import assert_safe_public_url  # noqa: E402

client = TestClient(app)
HEADERS = {"X-Worker-Secret": "test-worker-secret-1234567890-abcdef"}


def test_worker_rejects_unauthenticated_calls():
    resp = client.post(
        "/internal/scrape",
        json={
            "workspace_id": "workspace-123456",
            "scrape_job_id": "scrapejob-123456",
            "target_urls": ["https://example.com"],
        },
    )
    assert resp.status_code == 401


@pytest.mark.parametrize(
    "blocked_url",
    [
        "http://127.0.0.1/admin",
        "http://localhost:8001/health",
        "http://169.254.169.254/latest/meta-data/",
        "http://10.0.0.1/internal",
        "http://192.168.1.1/",
        "file:///etc/passwd",
    ],
)
def test_ssrf_blocks_restricted_urls(blocked_url: str):
    with pytest.raises(Exception) as exc_info:
        assert_safe_public_url(blocked_url)
    status_code = getattr(exc_info.value, "status_code", None)
    assert status_code in (400, 403)


@pytest.mark.parametrize(
    "blocked_url",
    [
        "http://127.0.0.1/admin",
        "http://localhost:3001/api/health",
        "http://169.254.169.254/latest/meta-data/",
    ],
)
def test_internal_scrape_endpoint_blocks_ssrf(blocked_url: str):
    resp = client.post(
        "/internal/scrape",
        headers=HEADERS,
        json={
            "workspace_id": "workspace-123456",
            "scrape_job_id": "scrapejob-123456",
            "target_urls": [blocked_url],
        },
    )
    assert resp.status_code in (400, 403, 422)


def test_internal_scrape_rejects_file_scheme():
    resp = client.post(
        "/internal/scrape",
        headers=HEADERS,
        json={
            "workspace_id": "workspace-123456",
            "scrape_job_id": "scrapejob-123456",
            "target_urls": ["file:///etc/passwd"],
        },
    )
    assert resp.status_code == 422

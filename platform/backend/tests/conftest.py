from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.main import create_app


@pytest.fixture
def enroll():
    def register(client):
        response = client.post(
            "/api/v1/auth/register",
            json={"username": "student_" + uuid4().hex[:12], "password": "forest field test"},
        )
        assert response.status_code == 201
        return response

    return register


@pytest.fixture
def client(tmp_path, monkeypatch, enroll):
    for name in ("GEOVR_AI_API_KEY", "GEOVR_AI_API_KEY_FILE", "GEOVR_AI_BASE_URL", "GEOVR_AI_MODEL"):
        monkeypatch.delenv(name, raising=False)
    with TestClient(create_app(tmp_path), base_url="https://testserver") as student:
        enroll(student)
        yield student

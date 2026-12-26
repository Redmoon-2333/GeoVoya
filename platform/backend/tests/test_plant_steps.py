import pytest


def row(**updates):
    return dict({
        "run_id": "1" * 32,
        "task_id": "W02",
        "plant_id": "ls",
        "question_id": "W02-2",
        "accessed_hotspots": ["p07"],
        "selected_evidence": ["choice:A", "evidence:B", "evidence:D"],
        "first_attempt_correct": False,
        "attempts": 1,
        "hints_used": 1,
        "final_correct": False,
        "completed": False,
        "duration": 12,
        "achievement_id": [],
    }, **updates)


path = "/api/v1/plant-steps"


def headers(client):
    account = client.get("/api/v1/auth/session").json()["user"]
    return {"X-Learner": account["id"]}


def test_observation_history_is_private_and_idempotent(client, enroll):
    student = headers(client)
    first = client.put(path, json=row(), headers=student)
    assert first.status_code == 200, first.text
    assert client.put(path, json=row(), headers=student).json() == first.json()
    done = row(attempts=2, final_correct=True, completed=True, duration=47,
               selected_evidence=["choice:B", "evidence:B", "evidence:C"],
               achievement_id=["compare"])
    saved = client.put(path, json=done, headers=student).json()
    assert saved["first_attempt_correct"] is False and saved["completed"]
    assert client.put(path, json=row(), headers=student).json() == saved
    assert client.get(path).json() == [saved]
    assert client.get("/api/v1/bootstrap").json()["observations"] == []
    assert client.post("/api/v1/auth/logout", json={}).status_code == 200
    assert client.get(path).status_code == 401
    enroll(client)
    assert client.get(path).json() == []
    assert client.put(path, json=done, headers=student).status_code == 409
    assert client.put(path, json=row(), headers=headers(client)).json()["attempts"] == 1


@pytest.mark.parametrize("change", [
    {"question_id": "W01-2"}, {"plant_id": "任意文本"}, {"completed": True},
    {"attempts": -1}, {"hints_used": 5}, {"first_attempt_correct": True},
    {"selected_evidence": ["photo.jpg"]}, {"filename": "photo.jpg"},
])
def test_invalid_observations(client, change):
    assert client.put(path, json=row(**change), headers=headers(client)).status_code == 422
    assert not client.get(path).json()


def test_field_photos_require_sign_in_and_a_known_number(client, tmp_path, monkeypatch):
    from app import main

    monkeypatch.setattr(main, "PLANT_VIEWS", tmp_path)
    prefix = "/api/v1/plant-views/"
    (tmp_path / "x79.webp").write_bytes(b"fixture")
    (tmp_path / "x10.webp").write_bytes(b"not for the lesson")
    result = client.get(prefix + "x79")
    assert result.content == b"fixture"
    assert result.headers["content-type"] == "image/webp"
    assert result.headers["cache-control"] == "private, no-store"
    assert result.headers["cross-origin-resource-policy"] == "same-origin"
    for number in ("x10", "x79.webp", "x80", "p01"):
        assert client.get(prefix + number).status_code == 404
    client.post("/api/v1/auth/logout", json={})
    assert client.get(prefix + "x79").status_code == 401

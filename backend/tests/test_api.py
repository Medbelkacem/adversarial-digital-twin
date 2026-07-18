"""API smoke tests using FastAPI's TestClient."""
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)
PREFIX = "/api/v1"


def test_health():
    r = client.get(f"{PREFIX}/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_catalogs():
    machines = client.get(f"{PREFIX}/machines").json()["machines"]
    failures = client.get(f"{PREFIX}/failures").json()["failures"]
    assert len(machines) == 5
    assert len(failures) == 11


def test_simulate():
    body = {"machine_type": "motor", "failure_mode": "bearing_defect",
            "severity": 0.7, "sampling_rate": 12000, "duration": 0.3}
    r = client.post(f"{PREFIX}/simulate", json=body)
    assert r.status_code == 200
    data = r.json()
    assert len(data["time"]) == len(data["signal"]) > 0
    assert "bearing_frequencies" in data["meta"]


def test_simulate_invalid_failure():
    r = client.post(f"{PREFIX}/simulate", json={"failure_mode": "nonexistent"})
    assert r.status_code == 422


def test_demo_under_budget_and_predicts():
    r = client.post(f"{PREFIX}/demo", json={"failure_mode": "rotor_imbalance", "severity": 0.8})
    assert r.status_code == 200
    data = r.json()
    assert "prediction" in data and "assistant" in data
    assert data["elapsed_ms"] < 10000  # the <10s jury-demo promise
    assert 0.0 <= data["confidence"] <= 1.0
    assert "estimated_hours" in data["rul"]


def test_infer_raw_signal():
    import numpy as np
    sig = (0.5 * np.sin(2 * np.pi * 25 * np.arange(4096) / 4096 * 10)).tolist()
    r = client.post(f"{PREFIX}/infer", json={"signal": sig, "sampling_rate": 4096, "rpm": 1500})
    assert r.status_code == 200
    assert "prediction" in r.json()


def test_auth_flow():
    reg = client.post(f"{PREFIX}/auth/register", json={
        "email": "tester@adt.io", "password": "secret123", "full_name": "Tester"})
    assert reg.status_code in (200, 409)
    login = client.post(f"{PREFIX}/auth/login",
                        json={"email": "tester@adt.io", "password": "secret123"})
    assert login.status_code == 200
    token = login.json()["access_token"]
    me = client.get(f"{PREFIX}/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["sub"] == "tester@adt.io"

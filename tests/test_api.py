import json

import pandas as pd
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.analysis import nonlinear
from app.datasources.base import validate_monthly
from app.datasources.databricks import DatabricksConfig, DatabricksSource
from app.datasources.factory import create_data_source
from app.main import create_app

STATS = {
    "layers": {"bronze": {"rows": 3}, "silver": {"rows": 2}, "gold": {"rows": 130}},
    "date_min": "2015-01-04", "date_max": "2025-12-26", "quality": {}, "effort_by_year": [],
    "built_at": "2026-01-01T00:00:00+00:00", "data_version": "test",
}


def client_for(env: dict[str, str], directory) -> TestClient:
    app: FastAPI = create_app()
    app.state.service.source = create_data_source(env, directory)
    return TestClient(app)  # 不使用 with，因此不觸發預先計算


@pytest.fixture
def client(tmp_path, monthly) -> TestClient:
    monthly.to_csv(tmp_path / "gold_monthly.csv", index=False)
    (tmp_path / "pipeline_stats.json").write_text(json.dumps(STATS), "utf-8")
    return client_for({"DATA_SOURCE": "local"}, tmp_path)


@pytest.mark.parametrize(
    "path",
    ["health", "overview", "pipeline/stats", "series/monthly?metric=HI&anomaly=true",
     "edm/simplex?deseasonalized=true", "eda?scope=development", "eda?scope=full",
     "datasource/status"],
)
def test_get_endpoints(client, path):
    assert client.get(f"/api/{path}").status_code == 200


def test_model_endpoints_share_the_same_test_months(client, monkeypatch):
    monkeypatch.setattr(nonlinear, "NONLINEARITY_SURROGATES", 5)
    base = client.get("/api/baseline/scores").json()
    comparison = client.get("/api/nonlinear/comparison").json()
    assert base["parameters"]["n_test"] == comparison["parameters"]["n_test"] == 70
    shared = {item["model"]: item["mae_log"] for item in comparison["scores"]}
    assert all(shared[item["model"]] == item["mae_log"] for item in base["scores"])
    assert client.get("/api/nonlinear/test").status_code == 200


def test_previews_are_served(client, tmp_path):
    assert client.get("/api/pipeline/previews").status_code == 503
    (tmp_path / "previews.json").write_text('{"tables": {}}', "utf-8")
    assert client.get("/api/pipeline/previews").json() == {"tables": {}}


def test_ccm_caches_by_parameters(client):
    body = {"variable": "temp", "E": 3, "deseasonalized": True}
    first, second = (client.post("/api/edm/ccm", json=body).json() for _ in "ab")
    assert (first["cached"], second["cached"]) == (False, True)
    assert first["curve"] == second["curve"]
    assert [point["lib_size"] for point in first["curve"]] == [20, 40, 60, 80, 100, 120]


@pytest.mark.parametrize("body", [{"E": 1}, {"E": 6}, {"variable": "wind"}])
def test_ccm_rejects_invalid_parameters(client, body):
    assert client.post("/api/edm/ccm", json=body).status_code == 422


def test_missing_month_is_json_null(client):
    points = client.get("/api/series/monthly").json()["points"]
    assert points[9]["value"] is None


def test_local_source_without_data_gives_actionable_error(tmp_path):
    response = client_for({}, tmp_path).get("/api/overview")
    assert response.status_code == 503 and "make data" in response.json()["detail"]


def test_databricks_stub_never_claims_connection(tmp_path):
    env = {f"DATABRICKS_{k}": "x" for k in ("HOST", "HTTP_PATH", "TOKEN", "CATALOG", "SCHEMA")}
    client = client_for(env | {"DATA_SOURCE": "databricks"}, tmp_path)
    assert client.get("/api/datasource/status").json()["active"]["connected"] is False
    assert client.get("/api/overview").status_code == 503


def test_databricks_token_is_not_in_repr():
    source = DatabricksSource(DatabricksConfig(token="placeholder-value"))
    assert "placeholder-value" not in repr(source.config)


def test_contract_rejects_gap_in_months(monthly):
    with pytest.raises(ValueError, match="連續"):
        validate_monthly(pd.DataFrame(monthly).drop(index=5))

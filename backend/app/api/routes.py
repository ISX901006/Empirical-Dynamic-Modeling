from __future__ import annotations

from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, Field

from ..analysis.edm import DEFAULT_E, E_RANGE
from ..datasources.databricks import DatabricksSource
from ..services.analysis_service import AnalysisService

router = APIRouter(prefix="/api")


def get_service(request: Request) -> AnalysisService:
    return request.app.state.service


Service = Annotated[AnalysisService, Depends(get_service)]


class CCMRequest(BaseModel):
    variable: Literal["precip", "temp", "rh"] = "rh"
    E: int = Field(DEFAULT_E, ge=E_RANGE[0], le=E_RANGE[1])
    deseasonalized: bool = True


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/overview")
def overview(service: Service) -> dict[str, Any]:
    return service.overview()


@router.get("/pipeline/stats")
def pipeline_stats(service: Service) -> dict[str, Any]:
    return service.source.get_pipeline_stats()


@router.get("/pipeline/previews")
def pipeline_previews(service: Service) -> dict[str, Any]:
    return service.source.get_previews()


@router.get("/eda")
def eda_report(
    service: Service, scope: Literal["development", "full"] = "development"
) -> dict[str, Any]:
    return service.eda(scope)


@router.get("/series/monthly")
def monthly_series(
    service: Service, metric: Literal["BI", "HI", "CI"] = "BI", anomaly: bool = False
) -> dict[str, Any]:
    return service.monthly_series(metric, anomaly)


@router.post("/edm/ccm")
def run_ccm(body: CCMRequest, service: Service) -> dict[str, Any]:
    return service.ccm(body.variable, body.E, body.deseasonalized)


@router.get("/edm/simplex")
def simplex(service: Service, deseasonalized: bool = True) -> dict[str, Any]:
    return service.simplex(deseasonalized)


@router.get("/baseline/scores")
def baseline_scores(service: Service) -> dict[str, Any]:
    return service.baseline()


@router.get("/nonlinear/comparison")
def nonlinear_comparison(service: Service) -> dict[str, Any]:
    return service.nonlinear()


@router.get("/nonlinear/test")
def nonlinearity_test(service: Service) -> dict[str, Any]:
    return service.nonlinearity()


@router.get("/datasource/status")
def datasource_status(request: Request, service: Service) -> dict[str, Any]:
    databricks = DatabricksSource(request.app.state.databricks_config)
    return {"active": service.source.get_status(), "databricks": databricks.get_status()}

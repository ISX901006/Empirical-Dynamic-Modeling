from __future__ import annotations

import logging
import os
import threading
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from .api.routes import router
from .datasources.base import DataSourceUnavailable
from .datasources.databricks import DatabricksConfig
from .datasources.factory import create_data_source
from .services.analysis_service import AnalysisService

ROOT = Path(__file__).resolve().parents[2]
logger = logging.getLogger("uvicorn.error")


def warm_up(service: AnalysisService) -> None:
    try:
        service.warm_up()
    except DataSourceUnavailable as error:
        logger.warning("略過預先計算：%s", error)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    threading.Thread(target=warm_up, args=(app.state.service,), daemon=True).start()
    yield


def create_app() -> FastAPI:
    load_dotenv(ROOT / ".env")
    app = FastAPI(title="EDM Pilot API", version="0.1.0", lifespan=lifespan)
    app.state.service = AnalysisService(create_data_source(os.environ, ROOT / "data" / "processed"))
    app.state.databricks_config = DatabricksConfig.from_env(os.environ)
    app.include_router(router)

    @app.exception_handler(DataSourceUnavailable)
    def unavailable(_: Request, error: DataSourceUnavailable) -> JSONResponse:
        return JSONResponse(status_code=503, content={"detail": str(error)})

    return app


app = create_app()

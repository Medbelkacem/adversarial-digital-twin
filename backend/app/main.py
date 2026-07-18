"""
Adversarial Digital Twin — FastAPI application entrypoint.

Wires together configuration, CORS, the versioned API router, database
initialisation and a background warm-training pass so the fast inference model is
ready by the time a jury clicks "Demo".
"""
from __future__ import annotations

import threading
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse

from app.api.router import api_router
from app.config import settings
from app.core.logging import get_logger
from app.ml.inference import quick_model

log = get_logger("adt.main")


def _seed_demo_data() -> None:
    """Create the database schema and a demo tenant + admin user (idempotent)."""
    try:
        from app.db.session import init_db, SessionLocal
        from app.db.models import Factory, User
        from app.core.security import hash_password

        init_db()
        db = SessionLocal()
        try:
            if not db.query(Factory).first():
                f = Factory(name="Demo Plant", location="Batna, DZ")
                db.add(f)
                db.flush()
                db.add(User(
                    email="admin@adt.io", full_name="Demo Admin", role="admin",
                    hashed_password=hash_password("admin123"), factory_id=f.id,
                ))
                db.add(Factory(name="North Refinery", location="Skikda, DZ"))
                db.add(Factory(name="West Wind Farm", location="Adrar, DZ"))
                db.commit()
                log.info("Seeded demo factory + admin user (admin@adt.io / admin123)")
        finally:
            db.close()
    except Exception as exc:  # DB is optional — never block startup
        log.warning("DB seed skipped: %s", exc)


def _warm_train() -> None:
    try:
        quick_model.fit(samples_per_class=settings.demo_samples_per_class)
    except Exception as exc:
        log.warning("warm-train failed (will lazy-train on first request): %s", exc)


@asynccontextmanager
async def lifespan(app: FastAPI):
    log.info("Starting %s v%s", settings.app_name, settings.version)
    # Warm-train off the request path so startup returns immediately.
    threading.Thread(target=_warm_train, daemon=True).start()
    yield
    log.info("Shutting down %s", settings.app_name)


def create_app() -> FastAPI:
    app = FastAPI(
        lifespan=lifespan,
        title=settings.app_name,
        version=settings.version,
        description=(
            "Physics-based digital-twin platform that generates realistic synthetic "
            "failures for rotating machinery and trains predictive-maintenance AI "
            "before real failures ever occur."
        ),
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(api_router, prefix=settings.api_prefix)

    # Create schema + seed synchronously at construction time so the database is
    # ready whether the app is served via uvicorn (lifespan runs) or exercised via
    # TestClient without entering the lifespan context.
    _seed_demo_data()

    @app.get("/", include_in_schema=False)
    def root():
        return RedirectResponse(url="/docs")

    return app


app = create_app()

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from backend.aditi.constraint_auditor import audit_schedule_constraints
from backend.harsh.budget_optimizer import optimize_itinerary_budget
from backend.samriddhi.user_profile import build_user_constraints
from backend.sankalp.geo_clustering import build_clustered_days
from backend.shared.db import init_db, list_states, search_cities
from backend.shared.osm_fetcher import fetch_city_venues, resolve_must_visit_venues
from backend.shared.schemas import UserProfileInput


@asynccontextmanager
async def lifespan(_app: FastAPI):
    try:
        init_db()
    except Exception:
        pass
    yield


app = FastAPI(
    title='TripGenie Autonomous Travel Planning API',
    version='1.0.0',
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=['http://127.0.0.1:5173', 'http://localhost:5173'],
    allow_credentials=True,
    allow_methods=['*'],
    allow_headers=['*'],
)


@app.get('/api/health')
def health_check() -> dict[str, str]:
    return {'status': 'ok'}


@app.get('/api/states')
def get_states() -> dict[str, list[str]]:
    return {'states': list_states()}


@app.get('/api/cities')
def list_cities(
    q: str = Query(default=''),
    state: str = Query(default=''),
    limit: int = Query(default=50, ge=1, le=100),
) -> dict[str, object]:
    return {'cities': search_cities(q, limit, state)}


@app.post('/api/plan')
def generate_trip_plan(payload: UserProfileInput) -> dict[str, object]:
    try:
        venues, source = fetch_city_venues(payload.destination)
        venues, resolved_must_visits = resolve_must_visit_venues(
            venues, payload.destination, payload.mustVisitPlaces
        )
        effective_payload = payload.model_copy(
            update={'mustVisitPlaces': resolved_must_visits}
        )
        constraints = build_user_constraints(effective_payload, venues)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    clustered = build_clustered_days(venues, constraints)
    audited = audit_schedule_constraints(clustered, constraints, venues)
    budgeted = optimize_itinerary_budget(audited.days, venues, constraints)

    return {
        'destination': payload.destination,
        'catalogSource': source,
        'constraints': constraints,
        'audited': audited,
        'budgeted': budgeted,
    }

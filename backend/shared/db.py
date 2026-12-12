from __future__ import annotations

import os
from pathlib import Path
from typing import Any, Dict, List, Optional

import psycopg2
from psycopg2.extras import RealDictCursor

from backend.shared.schemas import VenueCandidate

ENV_PATH = Path(__file__).resolve().parent.parent / '.env'


def _load_database_url() -> str:
    url = os.environ.get('DATABASE_URL', '').strip()
    if url:
        return url

    if ENV_PATH.exists():
        for line in ENV_PATH.read_text(encoding='utf-8').splitlines():
            stripped = line.strip()
            if not stripped or stripped.startswith('#') or '=' not in stripped:
                continue
            key, value = stripped.split('=', 1)
            if key.strip() == 'DATABASE_URL':
                return value.strip().strip('"').strip("'")

    return ''


def get_connection():
    """Open a short-lived Postgres connection (compatible with Supabase Transaction Pooler)."""
    db_url = _load_database_url()
    if not db_url:
        raise RuntimeError('DATABASE_URL is not configured in environment or backend/.env')
    return psycopg2.connect(db_url, connect_timeout=8)


def init_db() -> None:
    """Create only the necessary tables (cities and tourist_places) if they do not exist."""
    ddl = """
    CREATE TABLE IF NOT EXISTS cities (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        state TEXT NOT NULL DEFAULT '',
        country TEXT NOT NULL DEFAULT 'India',
        display_name TEXT NOT NULL UNIQUE,
        lat DOUBLE PRECISION,
        lng DOUBLE PRECISION,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_cities_name_lower
        ON cities (LOWER(name));

    CREATE TABLE IF NOT EXISTS tourist_places (
        id SERIAL PRIMARY KEY,
        city_id INTEGER NOT NULL REFERENCES cities(id) ON DELETE CASCADE,
        slug TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        district TEXT NOT NULL DEFAULT '',
        category TEXT NOT NULL DEFAULT 'attraction',
        lat DOUBLE PRECISION NOT NULL,
        lng DOUBLE PRECISION NOT NULL,
        opening_time TEXT NOT NULL DEFAULT '09:00',
        closing_time TEXT NOT NULL DEFAULT '18:00',
        closed_days TEXT[] NOT NULL DEFAULT '{}',
        avg_duration_mins INTEGER NOT NULL DEFAULT 60,
        entry_fee_per_person INTEGER NOT NULL DEFAULT 0,
        wheelchair_accessible BOOLEAN NOT NULL DEFAULT TRUE,
        dietary_tags TEXT[] NOT NULL DEFAULT ARRAY['any'],
        description TEXT NOT NULL DEFAULT '',
        cheaper_alternative_slug TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_tourist_places_city_id
        ON tourist_places (city_id);
    """
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(ddl)
        conn.commit()


def list_states() -> List[str]:
    """Return distinct states/UTs sorted alphabetically from Supabase cities."""
    try:
        with get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT DISTINCT state
                    FROM cities
                    WHERE state <> ''
                    ORDER BY state ASC;
                    """
                )
                return [row[0] for row in cur.fetchall()]
    except Exception:
        return []


def search_cities(
    query: str = '',
    limit: int = 10,
    state: str = '',
) -> List[Dict[str, Any]]:
    """Return matching cities from Supabase, optionally filtered by state."""
    cleaned = query.strip()
    cleaned_state = state.strip()
    safe_limit = max(1, min(limit, 50))

    try:
        with get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                if cleaned_state and cleaned:
                    pattern = f'%{cleaned}%'
                    prefix = f'{cleaned}%'
                    cur.execute(
                        """
                        SELECT id, name, state, country, display_name, lat, lng
                        FROM cities
                        WHERE LOWER(state) = LOWER(%s) AND name ILIKE %s
                        ORDER BY
                            CASE WHEN name ILIKE %s THEN 0 ELSE 1 END,
                            name ASC
                        LIMIT %s;
                        """,
                        (cleaned_state, pattern, prefix, safe_limit),
                    )
                elif cleaned_state:
                    cur.execute(
                        """
                        SELECT id, name, state, country, display_name, lat, lng
                        FROM cities
                        WHERE LOWER(state) = LOWER(%s)
                        ORDER BY name ASC
                        LIMIT %s;
                        """,
                        (cleaned_state, safe_limit),
                    )
                elif cleaned:
                    pattern = f'%{cleaned}%'
                    prefix = f'{cleaned}%'
                    cur.execute(
                        """
                        SELECT id, name, state, country, display_name, lat, lng
                        FROM cities
                        WHERE name ILIKE %s
                        ORDER BY
                            CASE WHEN name ILIKE %s THEN 0 ELSE 1 END,
                            name ASC
                        LIMIT %s;
                        """,
                        (pattern, prefix, safe_limit),
                    )
                else:
                    cur.execute(
                        """
                        SELECT id, name, state, country, display_name, lat, lng
                        FROM cities
                        ORDER BY name ASC
                        LIMIT %s;
                        """,
                        (safe_limit,),
                    )
                return [dict(row) for row in cur.fetchall()]
    except Exception:
        return []


def fetch_places_for_city(destination: str) -> List[VenueCandidate]:
    """Fetch stored tourist_places for a city from Supabase if present."""
    cleaned = destination.strip()
    if not cleaned:
        return []

    city_token = cleaned.split(',')[0].strip()

    try:
        with get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(
                    """
                    SELECT id, name, display_name
                    FROM cities
                    WHERE LOWER(display_name) = LOWER(%s)
                       OR LOWER(name) = LOWER(%s)
                       OR display_name ILIKE %s
                    ORDER BY
                        CASE WHEN LOWER(display_name) = LOWER(%s) THEN 0
                             WHEN LOWER(name) = LOWER(%s) THEN 1
                             ELSE 2 END
                    LIMIT 1;
                    """,
                    (cleaned, city_token, f'%{city_token}%', cleaned, city_token),
                )
                city_row = cur.fetchone()
                if not city_row:
                    return []

                cur.execute(
                    """
                    SELECT slug, name, district, category, lat, lng,
                           opening_time, closing_time, closed_days,
                           avg_duration_mins, entry_fee_per_person,
                           wheelchair_accessible, dietary_tags,
                           description, cheaper_alternative_slug
                    FROM tourist_places
                    WHERE city_id = %s
                    ORDER BY id ASC;
                    """,
                    (city_row['id'],),
                )
                rows = cur.fetchall()
    except Exception:
        return []

    venues: List[VenueCandidate] = []
    for row in rows:
        venues.append(
            VenueCandidate(
                id=row['slug'],
                name=row['name'],
                district=row['district'] or city_row['name'],
                category=row['category'],
                lat=float(row['lat']),
                lng=float(row['lng']),
                openingTime=row['opening_time'],
                closingTime=row['closing_time'],
                closedDays=list(row['closed_days'] or []),
                avgDurationMins=int(row['avg_duration_mins']),
                entryFeePerPerson=int(row['entry_fee_per_person']),
                wheelchairAccessible=bool(row['wheelchair_accessible']),
                dietaryTags=list(row['dietary_tags'] or ['any']),
                description=row['description'] or f"Popular spot in {city_row['name']}.",
                cheaperAlternativeId=row['cheaper_alternative_slug'],
            )
        )
    return venues


def upsert_city(
    name: str,
    state: str = '',
    country: str = 'India',
    lat: Optional[float] = None,
    lng: Optional[float] = None,
) -> int:
    """Insert or update a city record and return its id."""
    clean_name = name.strip()
    clean_state = state.strip()
    display_name = f'{clean_name}, {clean_state}' if clean_state else clean_name
    with get_connection() as conn:
        with conn.cursor() as cur:
            if not clean_state:
                cur.execute(
                    'SELECT id FROM cities WHERE LOWER(name) = LOWER(%s) LIMIT 1;',
                    (clean_name,),
                )
                existing = cur.fetchone()
                if existing:
                    return int(existing[0])

            cur.execute(
                """
                INSERT INTO cities (name, state, country, display_name, lat, lng)
                VALUES (%s, %s, %s, %s, %s, %s)
                ON CONFLICT (display_name) DO UPDATE SET
                    lat = COALESCE(EXCLUDED.lat, cities.lat),
                    lng = COALESCE(EXCLUDED.lng, cities.lng)
                RETURNING id;
                """,
                (clean_name, clean_state, country.strip(), display_name, lat, lng),
            )
            city_id = cur.fetchone()[0]
        conn.commit()
    return int(city_id)


def save_city_places(
    name: str,
    state: str,
    country: str,
    lat: Optional[float],
    lng: Optional[float],
    venues: List[VenueCandidate],
) -> int:
    """Upsert a city and store its VenueCandidate list into tourist_places."""
    city_id = upsert_city(name=name, state=state, country=country, lat=lat, lng=lng)
    if not venues:
        return city_id

    with get_connection() as conn:
        with conn.cursor() as cur:
            for v in venues:
                cur.execute(
                    """
                    INSERT INTO tourist_places (
                        city_id, slug, name, district, category,
                        lat, lng, opening_time, closing_time, closed_days,
                        avg_duration_mins, entry_fee_per_person,
                        wheelchair_accessible, dietary_tags, description,
                        cheaper_alternative_slug
                    )
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    ON CONFLICT (slug) DO UPDATE SET
                        lat = EXCLUDED.lat,
                        lng = EXCLUDED.lng,
                        cheaper_alternative_slug = COALESCE(
                            EXCLUDED.cheaper_alternative_slug,
                            tourist_places.cheaper_alternative_slug
                        );
                    """,
                    (
                        city_id,
                        v.id,
                        v.name,
                        v.district,
                        v.category,
                        v.lat,
                        v.lng,
                        v.openingTime,
                        v.closingTime,
                        list(v.closedDays),
                        v.avgDurationMins,
                        v.entryFeePerPerson,
                        v.wheelchairAccessible,
                        list(v.dietaryTags),
                        v.description,
                        v.cheaperAlternativeId,
                    ),
                )
        conn.commit()
    return city_id


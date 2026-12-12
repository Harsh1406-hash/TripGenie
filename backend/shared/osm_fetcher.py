from __future__ import annotations

import json
import re
import urllib.error
import urllib.parse
import urllib.request
from typing import Dict, List, Literal, Tuple

from backend.shared.db import fetch_places_for_city, save_city_places
from backend.shared.schemas import DietaryPreference, VenueCandidate, Weekday
from backend.shared.venues_catalog import JAIPUR_VENUES

NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search'
OPEN_METEO_GEOCODE_URL = 'https://geocoding-api.open-meteo.com/v1/search'
OVERPASS_URLS = (
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
)
WIKIPEDIA_API_URL = 'https://en.wikipedia.org/w/api.php'
USER_AGENT = 'TripGenie-Academic/1.0'

OSM_DAY_MAP: Dict[str, Weekday] = {
    'mo': 'Mon',
    'tu': 'Tue',
    'we': 'Wed',
    'th': 'Thu',
    'fr': 'Fri',
    'sa': 'Sat',
    'su': 'Sun',
}

GENERIC_OSM_NAMES = {
    'temple',
    'mosque',
    'church',
    'park',
    'garden',
    'museum',
    'proposed site',
    'monument',
    'memorial',
}

WIKI_NOISE_PATTERNS = (
    'constituency',
    'election',
    'assembly',
    'lok sabha',
    'rajya sabha',
    'department of',
    'diocese',
    'municipal corporation',
    'school',
    'college',
    'institute',
    'academy',
    'laboratory',
    'hydrographic office',
    'metro station',
    'railway station',
    'airport',
    'district',
    'tehsil',
    'history of',
    'united provinces',
)

POI_NOISE_TOKENS = (
    ' road',
    ' rd',
    ' marg',
    ' path',
    ' street',
    ' lane',
    ' chowk',
    ' railway station',
    ' metro station',
    ' bus stand',
    ' bus stop',
    'hotel ',
    ' resort',
    ' guest house',
    ' hostel',
    'shoe ',
    ' store',
    ' emporium',
    ' clinic',
    ' hospital',
)


def _slugify(text: str) -> str:
    slug = re.sub(r'[^a-z0-9]+', '-', text.lower()).strip('-')
    return slug[:40] or 'venue'


def _parse_osm_hours(
    raw_hours: str | None,
    default_open: str,
    default_close: str,
) -> Tuple[str, str, List[Weekday]]:
    """Safely extract valid HH:MM open/close times and closed weekdays from OSM."""
    if not raw_hours:
        return default_open, default_close, []

    if '24/7' in raw_hours:
        return '06:00', '22:00', []

    closed_days: List[Weekday] = []
    for abbr, weekday in OSM_DAY_MAP.items():
        if re.search(rf'\b{abbr}\b\s+off', raw_hours, re.IGNORECASE):
            closed_days.append(weekday)

    match = re.search(r'(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})', raw_hours)
    if match:
        oh, om, ch, cm = (int(g) for g in match.groups())
        if 0 <= oh <= 23 and 0 <= om <= 59 and 0 <= ch <= 23 and 0 <= cm <= 59:
            open_str = f'{oh:02d}:{om:02d}'
            close_str = f'{ch:02d}:{cm:02d}'
            if ch * 60 + cm > oh * 60 + om:
                return open_str, close_str, closed_days

    return default_open, default_close, closed_days


def _infer_entry_fee(tags: Dict[str, str], category: str, name: str = '') -> int:
    if category == 'food':
        return 350 if tags.get('amenity') == 'cafe' else 420

    charge = tags.get('charge', '')
    fee_match = re.search(r'(\d+)', charge)
    if fee_match:
        return max(0, int(fee_match.group(1)))

    if tags.get('fee') == 'no':
        return 0
    lower_name = name.lower()
    if tags.get('tourism') in ('museum', 'zoo', 'theme_park') or 'museum' in lower_name or 'zoo' in lower_name:
        return 250
    if tags.get('historic') in ('palace', 'fort', 'castle') or any(k in lower_name for k in ('fort', 'palace', 'mahal')):
        return 300
    if tags.get('historic') == 'monument' or tags.get('fee') == 'yes':
        return 100
    return 0


def _infer_category(
    tags: Dict[str, str],
) -> Literal['attraction', 'cultural', 'food', 'sunset', 'hotel']:
    if tags.get('amenity') in ('restaurant', 'cafe', 'fast_food'):
        return 'food'
    if tags.get('tourism') == 'viewpoint' or tags.get('leisure') in ('park', 'garden'):
        return 'sunset'
    if (
        tags.get('tourism') in ('museum', 'gallery')
        or tags.get('historic') in ('monument', 'memorial', 'heritage', 'ruins')
        or tags.get('amenity') == 'place_of_worship'
    ):
        return 'cultural'
    return 'attraction'


def _infer_dietary_tags(tags: Dict[str, str], category: str) -> List[DietaryPreference]:
    if category != 'food':
        return ['any']
    diet_tags: List[DietaryPreference] = ['any']
    cuisine = tags.get('cuisine', '').lower()
    if tags.get('diet:vegetarian') in ('yes', 'only') or 'veg' in cuisine:
        diet_tags.append('veg')
    if tags.get('diet:vegan') in ('yes', 'only'):
        diet_tags.append('vegan')
    if tags.get('diet:halal') in ('yes', 'only') or 'halal' in cuisine or 'mughlai' in cuisine:
        diet_tags.append('halal')
    if tags.get('diet:jain') in ('yes', 'only'):
        diet_tags.append('jain')
    if len(diet_tags) == 1:
        diet_tags.append('veg')
    return diet_tags


def _link_cheaper_alternatives(venues: List[VenueCandidate]) -> List[VenueCandidate]:
    sights = [v for v in venues if v.category != 'food']
    free_sights = [s for s in sights if s.entryFeePerPerson == 0]
    if free_sights:
        for idx, sight in enumerate(sights):
            if sight.entryFeePerPerson > 0 and not sight.cheaperAlternativeId:
                sight.cheaperAlternativeId = free_sights[idx % len(free_sights)].id
    return venues


def _geocode_destination(destination: str) -> Tuple[float, float]:
    """Geocode destination via Nominatim, with Open-Meteo keyless fallback."""
    try:
        query = urllib.parse.urlencode({'q': destination, 'format': 'json', 'limit': 1})
        req = urllib.request.Request(
            f'{NOMINATIM_URL}?{query}',
            headers={'User-Agent': USER_AGENT, 'Accept': 'application/json'},
        )
        with urllib.request.urlopen(req, timeout=8) as resp:
            data = json.loads(resp.read().decode('utf-8'))
        if data:
            return float(data[0]['lat']), float(data[0]['lon'])
    except (urllib.error.URLError, TimeoutError, ValueError, json.JSONDecodeError, OSError):
        pass

    city_only = destination.split(',')[0].strip() or destination
    query = urllib.parse.urlencode({'name': city_only, 'count': 1, 'format': 'json'})
    req = urllib.request.Request(
        f'{OPEN_METEO_GEOCODE_URL}?{query}',
        headers={'User-Agent': USER_AGENT, 'Accept': 'application/json'},
    )
    with urllib.request.urlopen(req, timeout=8) as resp:
        data = json.loads(resp.read().decode('utf-8'))
    results = data.get('results') or []
    if not results:
        raise ValueError(f'Could not find coordinates for {destination!r}')
    return float(results[0]['latitude']), float(results[0]['longitude'])


def _overpass_query(lat: float, lng: float, city_label: str) -> List[VenueCandidate]:
    overpass_ql = f"""
[out:json][timeout:6];
(
  node(around:10000,{lat},{lng})["tourism"~"attraction|museum|viewpoint|gallery|zoo|theme_park"]["name"];
  node(around:10000,{lat},{lng})["historic"~"monument|memorial|fort|palace|castle|ruins|heritage"]["name"];
  node(around:10000,{lat},{lng})["leisure"="park"]["name"];
  node(around:10000,{lat},{lng})["amenity"~"restaurant|cafe"]["name"];
);
out 30;
""".strip()
    body = urllib.parse.urlencode({'data': overpass_ql}).encode('utf-8')
    payload = None
    for endpoint in OVERPASS_URLS:
        try:
            req = urllib.request.Request(
                endpoint,
                data=body,
                headers={'User-Agent': USER_AGENT, 'Content-Type': 'application/x-www-form-urlencoded'},
                method='POST',
            )
            with urllib.request.urlopen(req, timeout=7) as resp:
                payload = json.loads(resp.read().decode('utf-8'))
            if payload and payload.get('elements'):
                break
        except (urllib.error.URLError, TimeoutError, ValueError, json.JSONDecodeError, OSError):
            continue

    if not payload:
        return []

    sights: List[VenueCandidate] = []
    foods: List[VenueCandidate] = []
    seen_names: set[str] = set()

    for element in payload.get('elements', []):
        tags = element.get('tags') or {}
        name = (tags.get('name:en') or tags.get('name') or '').strip()
        if not _is_clean_poi_name(name, city_label):
            continue
        norm_name = name.casefold()
        if norm_name in seen_names:
            continue

        el_lat = element.get('lat') or (element.get('center') or {}).get('lat')
        el_lng = element.get('lon') or (element.get('center') or {}).get('lon')
        if el_lat is None or el_lng is None:
            continue

        category = _infer_category(tags)
        if category == 'food' and len(foods) >= 6:
            continue
        if category != 'food' and len(sights) >= 20:
            continue

        seen_names.add(norm_name)
        default_open, default_close = ('10:00', '22:30') if category == 'food' else ('09:00', '18:00')
        open_t, close_t, closed_days = _parse_osm_hours(
            tags.get('opening_hours'),
            default_open,
            default_close,
        )
        district = (
            tags.get('addr:suburb')
            or tags.get('addr:neighbourhood')
            or tags.get('addr:district')
            or city_label
        )
        fee = _infer_entry_fee(tags, category, name)
        wheelchair = tags.get('wheelchair') != 'no'
        desc = (
            tags.get('description')
            or tags.get('wikipedia')
            or f'{category.title()} landmark in {district}.'
        )
        venue = VenueCandidate(
            id=f"v-osm-{_slugify(name)}-{element.get('id', len(seen_names))}",
            name=name,
            district=district,
            category=category,
            lat=round(float(el_lat), 6),
            lng=round(float(el_lng), 6),
            openingTime=open_t,
            closingTime=close_t,
            closedDays=closed_days,
            avgDurationMins=50 if category == 'food' else 60,
            entryFeePerPerson=fee,
            wheelchairAccessible=wheelchair,
            dietaryTags=_infer_dietary_tags(tags, category),
            description=str(desc)[:180],
        )
        if category == 'food':
            foods.append(venue)
        else:
            sights.append(venue)

    return _link_cheaper_alternatives(sights + foods)


def _is_clean_poi_name(name: str, city_label: str) -> bool:
    low = name.strip().casefold()
    if len(low) < 3 or low in GENERIC_OSM_NAMES:
        return False
    if low == city_label.casefold():
        return False
    if re.match(r'^(park|garden|temple)\s*#?\d+$', low):
        return False
    if 'proposed site' in low:
        return False
    if any(tok in low for tok in POI_NOISE_TOKENS):
        return False
    return True


def _nominatim_and_wiki_query(lat: float, lng: float, city_label: str) -> List[VenueCandidate]:
    """Real-time POI lookup via OpenStreetMap Nominatim + Wikipedia GeoSearch (keyless)."""
    viewbox = f'{lng - 0.14},{lat + 0.14},{lng + 0.14},{lat - 0.14}'
    sights: List[VenueCandidate] = []
    foods: List[VenueCandidate] = []
    seen_names: set[str] = set()

    sight_queries = [
        ('museum', 'cultural', 200),
        ('fort', 'attraction', 250),
        ('palace', 'attraction', 250),
        ('monument', 'cultural', 100),
        ('park', 'sunset', 0),
        ('waterfall', 'attraction', 50),
    ]

    for keyword, default_cat, default_fee in sight_queries:
        if len(sights) >= 14:
            break
        try:
            params = urllib.parse.urlencode({
                'q': keyword,
                'format': 'json',
                'limit': 5,
                'viewbox': viewbox,
                'bounded': 1,
            })
            req = urllib.request.Request(
                f'{NOMINATIM_URL}?{params}',
                headers={'User-Agent': USER_AGENT, 'Accept': 'application/json'},
            )
            with urllib.request.urlopen(req, timeout=5) as resp:
                items = json.loads(resp.read().decode('utf-8'))
        except Exception:
            continue

        for item in items:
            if item.get('class') in ('highway', 'railway', 'boundary'):
                continue
            raw_name = (item.get('name') or item.get('display_name', '').split(',')[0]).strip()
            if not _is_clean_poi_name(raw_name, city_label):
                continue
            norm = raw_name.casefold()
            if norm in seen_names:
                continue
            seen_names.add(norm)
            item_lat = float(item['lat'])
            item_lng = float(item['lon'])
            parts = [p.strip() for p in item.get('display_name', '').split(',')]
            district = parts[1] if len(parts) > 2 else city_label
            cat = 'sunset' if item.get('type') in ('park', 'garden', 'lake') else default_cat
            fee = 0 if item.get('type') in ('park', 'garden', 'lake') else default_fee

            sights.append(
                VenueCandidate(
                    id=f"v-nom-{_slugify(raw_name)}-{item.get('osm_id', len(seen_names))}",
                    name=raw_name,
                    district=district,
                    category=cat,
                    lat=round(item_lat, 6),
                    lng=round(item_lng, 6),
                    openingTime='09:00',
                    closingTime='18:00',
                    closedDays=[],
                    avgDurationMins=60,
                    entryFeePerPerson=fee,
                    wheelchairAccessible=True,
                    dietaryTags=['any'],
                    description=f'OpenStreetMap {item.get("type", keyword)} in {district}, {city_label}.',
                )
            )

    if len(sights) < 10:
        try:
            wiki_params = urllib.parse.urlencode({
                'action': 'query',
                'list': 'geosearch',
                'gscoord': f'{lat}|{lng}',
                'gsradius': 12000,
                'gslimit': 25,
                'format': 'json',
            })
            req = urllib.request.Request(
                f'{WIKIPEDIA_API_URL}?{wiki_params}',
                headers={'User-Agent': USER_AGENT},
            )
            with urllib.request.urlopen(req, timeout=6) as resp:
                wiki_data = json.loads(resp.read().decode('utf-8'))
            for entry in wiki_data.get('query', {}).get('geosearch', []):
                if len(sights) >= 16:
                    break
                title = entry.get('title', '').strip()
                low_title = title.casefold()
                if not _is_clean_poi_name(title, city_label):
                    continue
                if any(pat in low_title for pat in WIKI_NOISE_PATTERNS):
                    continue
                if low_title in seen_names:
                    continue
                seen_names.add(low_title)
                cat: Literal['attraction', 'cultural', 'sunset'] = (
                    'cultural'
                    if any(k in low_title for k in ('museum', 'temple', 'church', 'mosque', 'memorial', 'bagh'))
                    else 'sunset'
                    if any(k in low_title for k in ('park', 'lake', 'garden', 'hill', 'ridge', 'ghat'))
                    else 'attraction'
                )
                fee = 150 if any(k in low_title for k in ('museum', 'zoo', 'fort', 'palace')) else 0
                sights.append(
                    VenueCandidate(
                        id=f"v-wiki-{_slugify(title)}-{entry.get('pageid', len(seen_names))}",
                        name=title,
                        district=city_label,
                        category=cat,
                        lat=round(float(entry['lat']), 6),
                        lng=round(float(entry['lon']), 6),
                        openingTime='09:00',
                        closingTime='18:00',
                        closedDays=[],
                        avgDurationMins=60,
                        entryFeePerPerson=fee,
                        wheelchairAccessible=True,
                        dietaryTags=['any'],
                        description=f'Notable landmark near {city_label} ({round(float(entry.get("dist", 0)) / 1000, 1)} km from center).',
                    )
                )
        except Exception:
            pass

    for food_kw, fee, tags in [
        ('veg restaurant', 350, ['any', 'veg', 'jain']),
        ('restaurant', 420, ['any', 'veg', 'halal']),
        ('cafe', 300, ['any', 'veg', 'vegan']),
    ]:
        if len(foods) >= 5:
            break
        try:
            params = urllib.parse.urlencode({
                'q': f'{food_kw} in {city_label}',
                'format': 'json',
                'limit': 5,
                'viewbox': viewbox,
                'bounded': 1,
            })
            req = urllib.request.Request(
                f'{NOMINATIM_URL}?{params}',
                headers={'User-Agent': USER_AGENT, 'Accept': 'application/json'},
            )
            with urllib.request.urlopen(req, timeout=5) as resp:
                items = json.loads(resp.read().decode('utf-8'))
        except Exception:
            continue

        for item in items:
            if item.get('class') in ('highway', 'railway', 'boundary'):
                continue
            raw_name = (item.get('name') or item.get('display_name', '').split(',')[0]).strip()
            if not _is_clean_poi_name(raw_name, city_label):
                continue
            norm = raw_name.casefold()
            if norm in seen_names:
                continue
            seen_names.add(norm)
            foods.append(
                VenueCandidate(
                    id=f"v-food-{_slugify(raw_name)}-{item.get('osm_id', len(seen_names))}",
                    name=raw_name,
                    district=city_label,
                    category='food',
                    lat=round(float(item['lat']), 6),
                    lng=round(float(item['lon']), 6),
                    openingTime='10:00',
                    closingTime='22:30',
                    closedDays=[],
                    avgDurationMins=50,
                    entryFeePerPerson=fee,
                    wheelchairAccessible=True,
                    dietaryTags=list(tags),  # type: ignore[arg-type]
                    description=f'Local dining spot in {city_label}.',
                )
            )

    return _link_cheaper_alternatives(sights + foods)


def fetch_city_venues(destination: str) -> Tuple[List[VenueCandidate], str]:
    """Fetch venues from Supabase DB first, then real-time OpenStreetMap + Wikipedia."""
    normalized = destination.strip()
    if not normalized:
        raise ValueError('destination must be non-empty')

    db_venues = fetch_places_for_city(normalized)
    if sum(1 for v in db_venues if v.category != 'food') >= 1:
        return _link_cheaper_alternatives(db_venues), 'database'

    city_label = normalized.split(',')[0].strip() or normalized
    state_label = (
        normalized.split(',')[1].strip()
        if ',' in normalized and len(normalized.split(',')) > 1
        else ''
    )

    try:
        lat, lng = _geocode_destination(normalized)

        # 1. Try Overpass API mirrors first
        osm_venues = _overpass_query(lat, lng, city_label)
        if sum(1 for v in osm_venues if v.category != 'food') >= 4 and sum(1 for v in osm_venues if v.category == 'food') >= 1:
            try:
                save_city_places(city_label, state_label, 'India', lat, lng, osm_venues)
            except Exception:
                pass
            return osm_venues, 'osm'

        # 2. Live OpenStreetMap Nominatim POIs + Wikipedia GeoSearch
        live_venues = _nominatim_and_wiki_query(lat, lng, city_label)
        if sum(1 for v in live_venues if v.category != 'food') >= 3:
            try:
                save_city_places(city_label, state_label, 'India', lat, lng, live_venues)
            except Exception:
                pass
            return live_venues, 'osm'
    except ValueError:
        raise
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, OSError):
        pass

    if 'jaipur' in normalized.casefold():
        return [v.model_copy(deep=True) for v in JAIPUR_VENUES], 'fallback'

    raise ValueError(
        f"Could not fetch live tourist places for '{destination}'. Please check the city name or internet connection."
    )


def _lookup_specific_place(place: str, destination: str, city_lat: float | None, city_lng: float | None) -> VenueCandidate | None:
    """Resolve an explicit must-visit landmark via Nominatim around the destination."""
    city_label = destination.split(',')[0].strip() or destination
    queries = [f'{place}, {destination}', f'{place}, {city_label}']

    for query_text in queries:
        try:
            params: Dict[str, object] = {
                'q': query_text,
                'format': 'json',
                'limit': 3,
            }
            if city_lat is not None and city_lng is not None:
                params['viewbox'] = f'{city_lng - 0.35},{city_lat + 0.35},{city_lng + 0.35},{city_lat - 0.35}'
            url = f'{NOMINATIM_URL}?{urllib.parse.urlencode(params)}'
            req = urllib.request.Request(
                url,
                headers={'User-Agent': USER_AGENT, 'Accept': 'application/json'},
            )
            with urllib.request.urlopen(req, timeout=6) as resp:
                items = json.loads(resp.read().decode('utf-8'))
        except Exception:
            continue

        for item in items:
            if item.get('class') in ('highway', 'boundary'):
                continue
            lat = float(item['lat'])
            lng = float(item['lon'])
            # Sanity check: if city center is known, skip results > 80 km away
            if city_lat is not None and city_lng is not None:
                if abs(lat - city_lat) > 0.8 or abs(lng - city_lng) > 0.8:
                    continue

            osm_name = (item.get('name') or '').strip()
            clean_place = place.strip()
            if osm_name and osm_name.casefold() != clean_place.casefold():
                title = f'{clean_place} ({osm_name})'
            else:
                title = clean_place

            item_type = (item.get('type') or '').lower()
            item_class = (item.get('class') or '').lower()
            if item_type in ('park', 'garden', 'viewpoint', 'lake'):
                cat: Literal['attraction', 'cultural', 'food', 'sunset', 'hotel'] = 'sunset'
            elif item_class == 'historic' or item_type in ('museum', 'place_of_worship', 'monument', 'memorial', 'temple'):
                cat = 'cultural'
            else:
                cat = 'attraction'

            fee = 200 if item_type in ('museum', 'zoo', 'theme_park') else 100 if item_type in ('fort', 'palace', 'castle') else 0
            return VenueCandidate(
                id=f"v-must-{_slugify(clean_place)}-{item.get('osm_id', 1)}",
                name=title,
                district=city_label,
                category=cat,
                lat=round(lat, 6),
                lng=round(lng, 6),
                openingTime='06:00',
                closingTime='21:00',
                closedDays=[],
                avgDurationMins=60,
                entryFeePerPerson=fee,
                wheelchairAccessible=True,
                dietaryTags=['any'],
                description=f'Must-visit landmark in {city_label}.',
            )

    return None


def resolve_must_visit_venues(
    venues: List[VenueCandidate],
    destination: str,
    must_visit_places: List[str],
) -> Tuple[List[VenueCandidate], List[str]]:
    """Ensure every user must-visit spot exists in venues and resolves cleanly by exact name."""
    if not must_visit_places:
        return venues, []

    updated = list(venues)
    resolved_names: List[str] = []

    sight_lats = [v.lat for v in updated if v.category != 'food']
    sight_lngs = [v.lng for v in updated if v.category != 'food']
    city_lat = sum(sight_lats) / len(sight_lats) if sight_lats else None
    city_lng = sum(sight_lngs) / len(sight_lngs) if sight_lngs else None

    newly_added: List[VenueCandidate] = []

    for raw_place in must_visit_places:
        clean = raw_place.strip()
        if not clean:
            continue
        low = clean.casefold()

        # 1. Exact match by name or id
        exact = next(
            (v for v in updated if v.name.casefold() == low or v.id.casefold() == low),
            None,
        )
        if exact is not None:
            resolved_names.append(exact.name)
            continue

        # 2. Partial/substring match in existing city venues
        partial = next(
            (v for v in updated if low in v.name.casefold() or v.name.casefold() in low),
            None,
        )
        if partial is not None:
            resolved_names.append(partial.name)
            continue

        # 3. Real-time geocoding lookup for the missing must-visit spot
        found = _lookup_specific_place(clean, destination, city_lat, city_lng)
        if found is not None:
            updated.append(found)
            newly_added.append(found)
            resolved_names.append(found.name)
        else:
            resolved_names.append(clean)

    if newly_added:
        city_label = destination.split(',')[0].strip() or destination
        state_label = (
            destination.split(',')[1].strip()
            if ',' in destination and len(destination.split(',')) > 1
            else ''
        )
        try:
            save_city_places(city_label, state_label, 'India', city_lat, city_lng, newly_added)
        except Exception:
            pass

    return _link_cheaper_alternatives(updated), resolved_names


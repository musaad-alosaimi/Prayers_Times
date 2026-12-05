#!/usr/bin/env python3
"""Rebuilds src/data/mosques-sa.json, the mosques of Saudi Arabia saved inside the app.

Data: OpenStreetMap contributors (ODbL), with mosque names added from the places data of the
Overture Maps Foundation (CDLA Permissive 2.0, with parts under Apache 2.0 and CC0).

    pip install duckdb                                 # needed to read the Overture files
    python3 scripts/update-mosques.py                  # download and rebuild
    python3 scripts/update-mosques.py --input raw.json --overture places.json  # from saved downloads

Many mosques have no name in OpenStreetMap, or are called "مسجد" where people call them "جامع".
Overture names fill those gaps. A mosque counts as a Jumu'ah mosque when any of its names says so.
"""

import argparse
import json
import math
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

OUTPUT = Path(__file__).resolve().parent.parent / "src" / "data" / "mosques-sa.json"

QUERY = """
[out:json][timeout:300][maxsize:536870912];
area["ISO3166-1"="SA"][admin_level=2]->.sa;
(
  nwr["amenity"="place_of_worship"]["religion"="muslim"](area.sa);
  nwr["building"="mosque"](area.sa);
);
out tags center qt;
"""

# Public servers. They are often busy, so each is tried a few times.
SERVERS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
]

# Fewer results than this means the server returned a partial answer.
MINIMUM = 10_000
# A point and a building outline closer than this are the same mosque mapped twice.
SAME_PLACE_METRES = 25
GENERIC_NAMES = {"مسجد", "المسجد", "جامع", "الجامع", "mosque", "masjid"}
# Every OpenStreetMap tag that can hold a name the mosque is known by.
NAME_TAGS = ("name", "name:ar", "name:en", "alt_name", "alt_name:ar", "alt_name:en",
             "official_name", "official_name:ar", "loc_name", "int_name")
# The same patterns as isJumuahName in src/lib/mosques.ts.
JUMUAH_ARABIC = re.compile(r"(^|\s)و?(ال)?جامع($|\s|[()،,-])")
JUMUAH_ENGLISH = re.compile(r"\b(jami|jame|jamea|grand mosque|friday mosque|juma['’]?a?h?\s+mosque)\b", re.IGNORECASE)
MARKS = re.compile("[\u064b-\u065f\u0640]")

OVERTURE_CATALOG = "https://stac.overturemaps.org/catalog.json"
OVERTURE_FILES = "s3://overturemaps-us-west-2/release/{release}/theme=places/type=place/*"
SAUDI_BOX = (34.4, 55.8, 16.2, 32.3)  # west, east, south, north
# Only places that are called a mosque. This leaves out shops and charities named after one.
MOSQUE_NAME = re.compile(r"^\s*(ال)?(مسجد|جامع)(\s|$)|^\s*(masjid|jami|jame|jamea)\b|\b(mosque|masjid)\s*$", re.IGNORECASE)
CATEGORIES = ("muslim_place_of_worship", "religious_organization")
MINIMUM_CONFIDENCE = 0.4
# A place Overture alone knows is added only when it is fairly sure of it.
CONFIDENCE_TO_ADD = 0.6
# Overture points are often a building away from the mosque itself.
MATCH_METRES = 60
SAME_BUILDING_METRES = 30
NEW_PLACE_METRES = 120
CLOSED = re.compile(r"unused|disused|abandoned|demolished|مهجور|مغلق", re.IGNORECASE)


def download():
    body = urllib.parse.urlencode({"data": QUERY}).encode()
    for attempt in range(4):
        for server in SERVERS:
            request = urllib.request.Request(server, data=body, headers={"User-Agent": "mosque-data-refresh"})
            try:
                with urllib.request.urlopen(request, timeout=330) as response:
                    result = json.load(response)
                if not result.get("remark") and len(result["elements"]) >= MINIMUM:
                    return result
                print(f"{server}: incomplete answer")
            except (OSError, ValueError, KeyError) as error:
                print(f"{server}: {error}")
        time.sleep(30 * (attempt + 1))
    raise SystemExit("No server returned the data. Try again later.")


def clean(name):
    name = " ".join((name or "").split())
    return "" if name.lower() in GENERIC_NAMES else name


def is_jumuah(*names):
    for name in names:
        plain = MARKS.sub("", name or "")
        if JUMUAH_ARABIC.search(plain) or JUMUAH_ENGLISH.search(plain):
            return True
    return False


def core(name):
    """The name without the word for mosque, to recognise "مسجد التقوى" and "جامع التقوى" as one."""
    plain = MARKS.sub("", name).lower()
    plain = re.sub(r"[أإآ]", "ا", plain).replace("ة", "ه")
    words = [w for w in re.split(r"[\s()،,-]+", plain) if w]
    return " ".join(w for w in words if w not in ("مسجد", "المسجد", "جامع", "الجامع", "mosque", "masjid", "grand"))


def metres(a, b):
    x = math.radians(b["lon"] - a["lon"]) * math.cos(math.radians((a["lat"] + b["lat"]) / 2))
    y = math.radians(b["lat"] - a["lat"])
    return 6_371_000 * math.hypot(x, y)


class Grid:
    def __init__(self):
        self.cells = {}

    def add(self, mosque):
        self.cells.setdefault((int(mosque["lat"] * 500), int(mosque["lon"] * 500)), []).append(mosque)

    def within(self, mosque, distance):
        """Mosques closer than `distance` metres (at most 150), nearest first."""
        row, column = int(mosque["lat"] * 500), int(mosque["lon"] * 500)
        near = (
            (metres(mosque, other), other)
            for dr in (-1, 0, 1)
            for dc in (-1, 0, 1)
            for other in self.cells.get((row + dr, column + dc), [])
        )
        return sorted(((d, o) for d, o in near if d < distance), key=lambda pair: pair[0])


def openstreetmap_mosques(raw):
    found = []
    for element in raw["elements"]:
        tags = element.get("tags", {})
        if tags.get("religion", "muslim") != "muslim":
            continue
        name = tags.get("name:ar") or tags.get("name") or ""
        english = tags.get("name:en") or ""
        if CLOSED.search(f"{name} {english}") or any(key.startswith(("disused:", "abandoned:")) for key in tags):
            continue
        centre = element.get("center", element)
        found.append({
            "lat": round(centre["lat"], 5), "lon": round(centre["lon"], 5),
            "name": clean(name), "english": clean(english),
            "jumuah": is_jumuah(*(tags.get(key, "") for key in NAME_TAGS)),
        })

    # Named entries first, so they win over an unnamed duplicate.
    found.sort(key=lambda m: (not (m["name"] or m["english"]), m["lat"], m["lon"], m["name"]))
    grid, kept = Grid(), []
    for mosque in found:
        same = next(
            (other for _, other in grid.within(mosque, SAME_PLACE_METRES)
             if not mosque["name"] or not other["name"] or core(mosque["name"]) == core(other["name"])),
            None,
        )
        if same:
            same["jumuah"] = same["jumuah"] or mosque["jumuah"]
            continue
        grid.add(mosque)
        kept.append(mosque)
    return kept


def overture_mosques(places):
    found = []
    for place in places:
        name = " ".join((place.get("ar") or place.get("name") or "").split())
        english = " ".join((place.get("en") or "").split())
        if place["category"] not in CATEGORIES or (place["confidence"] or 0) < MINIMUM_CONFIDENCE:
            continue
        if not MOSQUE_NAME.search(MARKS.sub("", name)) or CLOSED.search(name):
            continue
        if not re.search("[\u0600-\u06ff]", name):
            name, english = "", english or name
        found.append({
            "lat": round(place["lat"], 5), "lon": round(place["lon"], 5),
            "name": clean(name), "english": clean(english),
            "jumuah": is_jumuah(name, english), "confidence": place["confidence"],
        })
    return sorted(found, key=lambda m: (-m["confidence"], m["lat"], m["lon"]))


def add_overture(mosques, places):
    """Names unnamed mosques, marks Jumu'ah mosques and adds mosques OpenStreetMap lacks."""
    grid = Grid()
    for mosque in mosques:
        grid.add(mosque)
    counts = {"named": 0, "jumuah": 0, "added": 0}
    for place in overture_mosques(places):
        near = grid.within(place, MATCH_METRES)
        match = next((m for _, m in near if core(m["name"]) and core(m["name"]) == core(place["name"])), None)
        if not match and near:
            distance, closest = near[0]
            # A differently named neighbour is only taken for the same mosque at the same building.
            if not (closest["name"] or closest["english"]) or distance < SAME_BUILDING_METRES:
                match = closest
        if match:
            if not (match["name"] or match["english"]) and (place["name"] or place["english"]):
                match["name"], match["english"] = place["name"], place["english"]
                counts["named"] += 1
            if place["jumuah"] and not match["jumuah"]:
                match["jumuah"] = True
                counts["jumuah"] += 1
        elif place["confidence"] >= CONFIDENCE_TO_ADD and not grid.within(place, NEW_PLACE_METRES):
            grid.add(place)
            mosques.append(place)
            counts["added"] += 1
    print("Overture: {named} mosques named, {jumuah} marked as Jumu'ah, {added} added".format(**counts))
    return mosques


def download_overture():
    try:
        import duckdb
    except ImportError:
        raise SystemExit("Install duckdb first: pip install duckdb")
    request = urllib.request.Request(OVERTURE_CATALOG, headers={"User-Agent": "mosque-data-refresh"})
    with urllib.request.urlopen(request, timeout=60) as response:
        release = json.load(response)["latest"]
    database = duckdb.connect()
    database.execute("INSTALL httpfs; LOAD httpfs; SET s3_region='us-west-2';")
    west, east, south, north = SAUDI_BOX
    result = database.execute(f"""
        SELECT bbox.ymin AS lat, bbox.xmin AS lon, names."primary" AS name,
               names.common['ar'] AS ar, names.common['en'] AS en,
               confidence, taxonomy."primary" AS category
        FROM read_parquet('{OVERTURE_FILES.format(release=release)}', hive_partitioning=1)
        WHERE bbox.xmin BETWEEN {west} AND {east} AND bbox.ymin BETWEEN {south} AND {north}
          AND addresses[1].country = 'SA'
          AND taxonomy."primary" IN {CATEGORIES}
          AND coalesce(operating_status, 'open') <> 'permanently_closed'
    """)
    columns = [column[0] for column in result.description]
    return [dict(zip(columns, row)) for row in result.fetchall()]


def row(mosque):
    """[latitude, longitude, name, English name, 1 if Jumu'ah is not evident from those names]."""
    values = [mosque["lat"], mosque["lon"], mosque["name"], mosque["english"]]
    if mosque["jumuah"] and not is_jumuah(mosque["name"], mosque["english"]):
        return [*values, 1]
    # Trailing empty names are dropped to keep the file small.
    while len(values) > 2 and not values[-1]:
        values.pop()
    return values


def convert(raw, places):
    mosques = add_overture(openstreetmap_mosques(raw), places)
    mosques.sort(key=lambda m: (m["lat"], m["lon"], m["name"]))
    return {"updated": raw["osm3s"]["timestamp_osm_base"][:10], "mosques": [row(m) for m in mosques]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, help="a saved Overpass response")
    parser.add_argument("--overture", type=Path, help="saved Overture places, as a JSON list")
    arguments = parser.parse_args()
    places = json.loads(arguments.overture.read_text()) if arguments.overture else download_overture()
    raw = json.loads(arguments.input.read_text()) if arguments.input else download()
    data = convert(raw, places)
    OUTPUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n")
    named = sum(1 for row in data["mosques"] if len(row) > 2)
    print(f"{len(data['mosques'])} mosques ({named} named), data of {data['updated']} -> {OUTPUT}")


if __name__ == "__main__":
    main()

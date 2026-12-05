#!/usr/bin/env python3
"""Rebuilds assets/data/places.db, the towns and villages saved inside the app.

Data: GeoNames (CC BY 4.0) for the world, and OpenStreetMap contributors (ODbL) for Saudi Arabia.

    python3 scripts/update-places.py                  # download and rebuild
    python3 scripts/update-places.py --cache DIR      # keep the downloads in DIR for the next run

The downloads need about 700 MB of free space.

Every populated place is kept for the Arab countries. Elsewhere the app keeps places with a
known population or administrative role, and then one place for each remaining patch of about
CELL_DEGREES, so that no inhabited area is left without a name nearby.
"""

import argparse
import hashlib
import io
import json
import math
import re
import shutil
import sqlite3
import tempfile
import time
import unicodedata
import urllib.parse
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "assets" / "data" / "places.db"
META = ROOT / "src" / "data" / "places-meta.json"

GEONAMES = "https://download.geonames.org/export/dump/"
FILES = ["allCountries.zip", "alternateNamesV2.zip", "admin1CodesASCII.txt", "countryInfo.txt"]
OVERPASS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
]
QUERY = """
[out:json][timeout:240];
area["ISO3166-1"="SA"][admin_level=2]->.sa;
node["place"~"^(city|town|village|hamlet)$"](area.sa);
out;
"""

ARAB = set("SA AE KW QA BH OM YE IQ JO PS SY LB EG SD SS LY TN DZ MA EH MR SO DJ KM IL".split())
# Parts of towns, and places that no longer exist.
SKIPPED_CODES = {"PPLX", "PPLH", "PPLQ", "PPLW", "PPLCH"}
SEATS = {"PPLC", "PPLA", "PPLA2"}
MINIMUM_POPULATION = 500
CELL_DEGREES = 0.15
ARABIC = re.compile("[\u0600-\u06ff]")
# Arabic letters only, without those added for Persian, Urdu and other languages.
PLAIN_ARABIC = re.compile("^[\u0621-\u065f ()0-9-]+$")
MARKS = re.compile("[\u0300-\u036f\u064b-\u065f]")
APOSTROPHES = re.compile("['`’‘ʼʻʿʾ]")
# Fewer than this means a download was cut short.
MINIMUM_PLACES = 200_000
MINIMUM_SAUDI = 5_000


def fold(text):
    """The same folding as foldName in src/data/cities.ts."""
    text = MARKS.sub("", unicodedata.normalize("NFD", text.lower()))
    text = re.sub("[أإآٱ]", "ا", text)
    text = text.replace("ة", "ه").replace("ى", "ي")
    return APOSTROPHES.sub("", text).replace("-", " ").replace("|", " ").strip()


def clean(name):
    return " ".join((name or "").replace("|", " ").split())


def fetch(url, target, data=None):
    request = urllib.request.Request(url, data=data, headers={"User-Agent": "place-data-refresh"})
    partial = target.with_name(target.name + ".part")
    with urllib.request.urlopen(request, timeout=300) as response, partial.open("wb") as output:
        shutil.copyfileobj(response, output)
    partial.rename(target)


def download(cache):
    for name in FILES:
        if not (cache / name).exists():
            print(f"downloading {name}")
            fetch(GEONAMES + name, cache / name)
    target = cache / "osm_sa.json"
    if target.exists():
        return
    body = urllib.parse.urlencode({"data": QUERY}).encode()
    for attempt in range(4):
        for server in OVERPASS:
            try:
                fetch(server, target, body)
                result = json.loads(target.read_text())
                if not result.get("remark") and len(result["elements"]) >= MINIMUM_SAUDI:
                    return
                print(f"{server}: incomplete answer")
            except (OSError, ValueError, KeyError) as error:
                print(f"{server}: {error}")
            target.unlink(missing_ok=True)
        time.sleep(30 * (attempt + 1))
    raise SystemExit("No OpenStreetMap server returned the data. Try again later.")


def lines(path, member):
    with zipfile.ZipFile(path) as archive:
        yield from io.TextIOWrapper(archive.open(member), encoding="utf-8")


def alternate_names(cache):
    """Arabic names (the preferred one first) and preferred English names, by GeoNames id."""
    arabic, english = {}, {}
    for line in lines(cache / "alternateNamesV2.zip", "alternateNamesV2.txt"):
        fields = line.rstrip("\n").split("\t")
        language = fields[2]
        if language not in ("ar", "en"):
            continue
        flags = fields[4:8] + [""] * 4
        preferred, colloquial, historic = flags[0] == "1", flags[2] == "1", flags[3] == "1"
        name = clean(fields[3])
        if historic or colloquial or not name:
            continue
        if language == "en":
            if preferred:
                english[fields[1]] = name
        elif ARABIC.search(name):
            names = arabic.setdefault(fields[1], [])
            names.insert(0 if preferred else len(names), name)
    return arabic, english


def geonames_places(cache, arabic, english):
    kept, fill, occupied = [], {}, set()
    for line in lines(cache / "allCountries.zip", "allCountries.txt"):
        f = line.rstrip("\n").split("\t")
        if f[6] != "P" or f[7] in SKIPPED_CODES:
            continue
        names = arabic.get(f[0], [])
        if not names and f[8] in ARAB:
            # Some Arabic names are only in the list that does not say which language each one is.
            names = [clean(n) for n in f[3].split(",") if PLAIN_ARABIC.match(n)]
        place = {
            "lat": float(f[4]),
            "lon": float(f[5]),
            "en": english.get(f[0]) or clean(f[1]),
            "ar": names[0] if names else "",
            "other": [f[1], f[2], *names[1:]],
            "cc": f[8],
            "admin": f"{f[8]}.{f[10]}",
            "population": int(f[14] or 0),
            "zone": f[17],
        }
        if not place["zone"]:
            continue
        cell = (int(place["lat"] // CELL_DEGREES), int(place["lon"] // CELL_DEGREES))
        if place["cc"] in ARAB or place["population"] >= MINIMUM_POPULATION or f[7] in SEATS:
            kept.append(place)
            occupied.add(cell)
        else:
            rank = (bool(names), place["population"])
            if cell not in fill or rank > fill[cell][0]:
                fill[cell] = (rank, place)
    kept.extend(place for cell, (_, place) in fill.items() if cell not in occupied)
    return kept


def kilometres(a, b):
    x = math.radians(b["lon"] - a["lon"]) * math.cos(math.radians((a["lat"] + b["lat"]) / 2))
    y = math.radians(b["lat"] - a["lat"])
    return 6371 * math.hypot(x, y)


class Grid:
    def __init__(self, places):
        self.cells = {}
        for place in places:
            self.cells.setdefault(self.key(place), []).append(place)

    @staticmethod
    def key(place):
        return int(place["lat"] * 10), int(place["lon"] * 10)

    def around(self, place, reach=1):
        row, column = self.key(place)
        for dr in range(-reach, reach + 1):
            for dc in range(-reach, reach + 1):
                yield from self.cells.get((row + dr, column + dc), [])


def same_name(a, b):
    def folded(place):
        return {fold(n).removeprefix("ال") for n in (place["en"], place["ar"], *place["other"]) if n} - {""}

    return bool(folded(a) & folded(b))


def with_saudi_openstreetmap(places, raw):
    """OpenStreetMap has more Saudi villages and better Arabic names, so it leads there."""
    geonames = [p for p in places if p["cc"] == "SA"]
    grid = Grid(geonames)
    used, saudi = set(), []
    for element in raw["elements"]:
        tags = element.get("tags", {})
        name = clean(tags.get("name"))
        ar = clean(tags.get("name:ar")) or (name if ARABIC.search(name) else "")
        en = clean(tags.get("name:en")) or ("" if ARABIC.search(name) else name)
        if not ar and not en:
            continue
        digits = re.sub(r"\D", "", tags.get("population", ""))
        place = {
            "lat": element["lat"], "lon": element["lon"], "en": en, "ar": ar,
            "other": [clean(tags.get(k)) for k in ("alt_name", "alt_name:ar", "alt_name:en", "old_name")],
            "cc": "SA", "admin": "", "population": int(digits or 0), "zone": "Asia/Riyadh",
        }
        matches = [g for g in grid.around(place) if kilometres(place, g) < 5 and same_name(place, g)]
        for match in matches:
            used.add(id(match))
            place["en"] = place["en"] or match["en"]
            place["ar"] = place["ar"] or match["ar"]
            place["other"] += [match["en"], match["ar"], *match["other"]]
            place["population"] = place["population"] or match["population"]
            place["admin"] = place["admin"] or match["admin"]
        if not place["admin"]:
            near = min(grid.around(place, 5), key=lambda g: kilometres(place, g), default=None)
            place["admin"] = near["admin"] if near else ""
        saudi.append(place)

    mapped = Grid(saudi)
    extra = [
        g for g in geonames
        if id(g) not in used and not any(kilometres(g, p) < 0.5 for p in mapped.around(g))
    ]
    return [p for p in places if p["cc"] != "SA"] + saudi + extra


def regions_and_countries(cache, arabic):
    def arabic_name(identifier):
        return arabic.get(identifier, [""])[0]

    regions = {}
    for line in (cache / "admin1CodesASCII.txt").read_text(encoding="utf-8").splitlines():
        code, name, _, identifier = line.split("\t")
        regions[code] = (clean(name), arabic_name(identifier))
    countries = []
    for line in (cache / "countryInfo.txt").read_text(encoding="utf-8").splitlines():
        if line.startswith("#"):
            continue
        fields = line.split("\t")
        countries.append((fields[0], clean(fields[4]), arabic_name(fields[16])))
    return regions, countries


def write(places, regions, countries):
    places.sort(key=lambda p: (round(p["lat"], 4), round(p["lon"], 4), p["en"], p["ar"]))
    zones = sorted({p["zone"] for p in places})
    used_regions = sorted({p["admin"] for p in places if p["admin"] in regions})
    zone_ids = {name: i for i, name in enumerate(zones, 1)}
    region_ids = {code: i for i, code in enumerate(used_regions, 1)}

    rows = []
    for number, p in enumerate(places, 1):
        variants = dict.fromkeys(fold(n) for n in (p["en"], p["ar"], *p["other"]) if n)
        variants.pop("", None)
        rows.append((
            number, round(p["lat"] * 10_000), round(p["lon"] * 10_000), p["en"], p["ar"], p["cc"],
            region_ids.get(p["admin"]), zone_ids[p["zone"]], p["population"], f"|{'|'.join(variants)}|",
        ))

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.unlink(missing_ok=True)
    database = sqlite3.connect(OUTPUT)
    database.executescript("""
        CREATE TABLE places(id INTEGER NOT NULL, lat INTEGER NOT NULL, lon INTEGER NOT NULL,
          en TEXT NOT NULL, ar TEXT NOT NULL, cc TEXT NOT NULL, region INTEGER, zone INTEGER NOT NULL,
          population INTEGER NOT NULL, search TEXT NOT NULL,
          PRIMARY KEY (lat, lon, id)) WITHOUT ROWID;
        CREATE TABLE zones(id INTEGER PRIMARY KEY, name TEXT NOT NULL);
        CREATE TABLE regions(id INTEGER PRIMARY KEY, en TEXT NOT NULL, ar TEXT NOT NULL);
        CREATE TABLE countries(code TEXT PRIMARY KEY, en TEXT NOT NULL, ar TEXT NOT NULL);
    """)
    database.executemany("INSERT INTO places VALUES (?,?,?,?,?,?,?,?,?,?)", rows)
    database.executemany("INSERT INTO zones VALUES (?,?)", [(i, n) for n, i in zone_ids.items()])
    database.executemany("INSERT INTO regions VALUES (?,?,?)", [(i, *regions[c]) for c, i in region_ids.items()])
    database.executemany("INSERT INTO countries VALUES (?,?,?)", countries)
    database.commit()
    database.execute("VACUUM")
    database.close()

    # The version names the copy on the phone, so new data replaces the old copy.
    version = hashlib.sha256(OUTPUT.read_bytes()).hexdigest()[:12]
    META.write_text(json.dumps({"version": version, "places": len(rows), "updated": time.strftime("%Y-%m-%d")}) + "\n")
    saudi = sum(p["cc"] == "SA" for p in places)
    print(f"{len(rows)} places ({saudi} in Saudi Arabia), {OUTPUT.stat().st_size / 1e6:.1f} MB -> {OUTPUT}")


def build(cache):
    download(cache)
    arabic, english = alternate_names(cache)
    places = geonames_places(cache, arabic, english)
    raw = json.loads((cache / "osm_sa.json").read_text())
    places = with_saudi_openstreetmap(places, raw)
    saudi = sum(p["cc"] == "SA" for p in places)
    if len(places) < MINIMUM_PLACES or saudi < MINIMUM_SAUDI:
        raise SystemExit(f"Only {len(places)} places ({saudi} Saudi): a download is incomplete.")
    write(places, *regions_and_countries(cache, arabic))


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--cache", type=Path, help="folder for the downloads")
    arguments = parser.parse_args()
    if arguments.cache:
        arguments.cache.mkdir(parents=True, exist_ok=True)
        build(arguments.cache)
    else:
        with tempfile.TemporaryDirectory() as folder:
            build(Path(folder))


if __name__ == "__main__":
    main()

import { foldName, type City } from '@/data/cities';

import { distanceKm } from './mosques';

/** A town or village from the database saved inside the app. */
export type FoundPlace = City & {
  id: number;
  region: { en: string; ar: string };
  country: { en: string; ar: string };
};

/** The part of a database connection used here. */
export type PlacesDb = {
  all: <T>(sql: string, params: (string | number)[]) => Promise<T[]>;
};

type Record_ = {
  id: number;
  lat: number;
  lon: number;
  en: string;
  ar: string;
  cc: string;
  zone: string;
  regionEn: string | null;
  regionAr: string | null;
  countryEn: string | null;
  countryAr: string | null;
};

/** Coordinates are stored as whole numbers, in ten-thousandths of a degree. */
const SCALE = 10_000;
const KM_PER_DEGREE = 111;
const SEARCH_RADII_KM = [10, 40, 150, 300];

const SELECT = `
  SELECT p.id, p.lat, p.lon, p.en, p.ar, p.cc, z.name AS zone,
         r.en AS regionEn, r.ar AS regionAr, c.en AS countryEn, c.ar AS countryAr
  FROM places p
  JOIN zones z ON z.id = p.zone
  LEFT JOIN regions r ON r.id = p.region
  LEFT JOIN countries c ON c.code = p.cc`;

/** Many places have a name in only one of the two languages. */
const either = (first: string | null, second: string | null) => first || second || '';

function toPlace(row: Record_): FoundPlace {
  return {
    id: row.id,
    en: either(row.en, row.ar),
    ar: either(row.ar, row.en),
    countryCode: row.cc,
    latitude: row.lat / SCALE,
    longitude: row.lon / SCALE,
    timeZone: row.zone,
    region: { en: either(row.regionEn, row.regionAr), ar: either(row.regionAr, row.regionEn) },
    country: { en: either(row.countryEn, row.countryAr), ar: either(row.countryAr, row.countryEn) },
  };
}

const longitudeScale = (latitude: number) => Math.max(0.1, Math.cos((latitude * Math.PI) / 180));

/** The definite article, which people often leave out when searching. */
const ARTICLES = ['', 'al ', 'ال'];

/**
 * Places matching the text in either language. Exact names come first, then names that start with it.
 * Within each group the closest to `near` comes first, or the most populous without a location.
 */
export async function searchPlaces(
  db: PlacesDb,
  query: string,
  near: { latitude: number; longitude: number } | null,
  limit = 50,
): Promise<FoundPlace[]> {
  const needle = foldName(query).replace(/[%_|\\]/g, '');
  if (needle.length < 2) return [];
  const order = near
    ? `(p.lat - ?) * (p.lat - ?) + (p.lon - ?) * (p.lon - ?) * ?`
    : `-p.population`;
  const exact = ARTICLES.map((article) => `%|${article}${needle}|%`);
  const starts = ARTICLES.map((article) => `%|${article}${needle}%`);
  const anyArticle = 'p.search LIKE ? OR p.search LIKE ? OR p.search LIKE ?';
  const params: (string | number)[] = [`%${needle}%`, ...exact, ...starts];
  if (near) {
    const lat = Math.round(near.latitude * SCALE);
    const lon = Math.round(near.longitude * SCALE);
    params.push(lat, lat, lon, lon, longitudeScale(near.latitude) ** 2);
  }
  params.push(limit);
  const rows = await db.all<Record_>(
    `${SELECT}
     WHERE p.search LIKE ?
     ORDER BY CASE WHEN ${anyArticle} THEN 0 WHEN ${anyArticle} THEN 1 ELSE 2 END, ${order}
     LIMIT ?`,
    params,
  );
  return rows.map(toPlace);
}

/** The closest town or village, or null when none is within 300 km. */
export async function nearestPlace(
  db: PlacesDb,
  latitude: number,
  longitude: number,
): Promise<{ place: FoundPlace; km: number } | null> {
  const lat = Math.round(latitude * SCALE);
  const lon = Math.round(longitude * SCALE);
  const scale = longitudeScale(latitude);
  // A small box first: most people are within a few kilometres of a listed place.
  for (const radius of SEARCH_RADII_KM) {
    const dy = Math.ceil((radius / KM_PER_DEGREE) * SCALE);
    const dx = Math.ceil(dy / scale);
    const [row] = await db.all<Record_>(
      `${SELECT}
       WHERE p.lat BETWEEN ? AND ? AND p.lon BETWEEN ? AND ?
       ORDER BY (p.lat - ?) * (p.lat - ?) + (p.lon - ?) * (p.lon - ?) * ?
       LIMIT 1`,
      [lat - dy, lat + dy, lon - dx, lon + dx, lat, lat, lon, lon, scale ** 2],
    );
    if (!row) continue;
    const place = toPlace(row);
    const km = distanceKm({ latitude, longitude }, place);
    // A hit in a corner of the box may be farther than one just outside its sides.
    if (km <= radius) return { place, km };
  }
  return null;
}

/** At the same spot, "Sharjah" and "Sharjah city" are one place. */
const SAME_SPOT_KM = 5;

function sameCity(city: City, place: City): boolean {
  if (city.countryCode !== place.countryCode) return false;
  const km = distanceKm(city, place);
  return (['en', 'ar'] as const).some((language) => {
    const [a, b] = [foldName(city[language]), foldName(place[language])];
    return (km < 25 && a === b) || (km < SAME_SPOT_KM && (a.includes(b) || b.includes(a)));
  });
}

/** The short list of major cities first, followed by database results that do not repeat them. */
export function mergeResults(major: City[], found: FoundPlace[]): (City | FoundPlace)[] {
  return [...major, ...found.filter((place) => !major.some((city) => sameCity(city, place)))];
}

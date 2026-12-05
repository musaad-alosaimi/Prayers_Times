export type Mosque = {
  id: number;
  latitude: number;
  longitude: number;
  /** Either name can be empty: many mosques have none in the source data. */
  name: string;
  nameEn: string;
  /** From the names in the source data, or the person's own correction. A mosque without the word may still hold Jumu'ah. */
  jumuah: boolean;
  corrected?: boolean;
};

/** The person's correction for the mosque at one spot. */
export type JumuahFix = { latitude: number; longitude: number; jumuah: boolean };

export type NearbyMosque = Mosque & { km: number };

/** The flag marks a Jumu'ah mosque whose two names shown here do not say so. */
type Row = [number, number, string?, string?, 1?];

/** The whole word only, so that "الجامعة" (university) does not count. */
const JUMUAH_ARABIC = /(^|\s)و?(ال)?جامع($|\s|[()،,-])/;
const JUMUAH_ENGLISH = /\b(jami|jame|jamea|grand mosque|friday mosque|juma['’]?a?h?\s+mosque)\b/i;

/** Vowel marks and the stretching character, which some names are typed with. */
const ARABIC_MARKS = /[\u064b-\u065f\u0640]/g;

export function isJumuahName(name: string, nameEn: string): boolean {
  const plain = name.replace(ARABIC_MARKS, '');
  return JUMUAH_ARABIC.test(plain) || JUMUAH_ENGLISH.test(nameEn) || JUMUAH_ENGLISH.test(plain);
}

/** About 20 metres, so a correction survives small moves when the data is refreshed. */
const FIX_SPAN = 0.0002;

const sameSpot = (a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) =>
  Math.abs(a.latitude - b.latitude) < FIX_SPAN && Math.abs(a.longitude - b.longitude) < FIX_SPAN;

function corrected(mosque: Mosque, fixes: JumuahFix[]): Mosque {
  const fix = fixes.find((entry) => sameSpot(entry, mosque));
  return fix ? { ...mosque, jumuah: fix.jumuah, corrected: true } : mosque;
}

/** Records or, with null, removes the correction for one mosque. */
export function withFix(
  fixes: JumuahFix[],
  mosque: { latitude: number; longitude: number },
  jumuah: boolean | null,
): JumuahFix[] {
  const others = fixes.filter((entry) => !sameSpot(entry, mosque));
  const { latitude, longitude } = mosque;
  return jumuah === null ? others : [...others, { latitude, longitude, jumuah }];
}

let cache: { mosques: Mosque[]; updated: string } | null = null;

/** Loaded on first use, so the file does not slow down app launch. */
export function loadMosques(): { mosques: Mosque[]; updated: string } {
  if (!cache) {
    const data = require('@/data/mosques-sa.json') as { updated: string; mosques: Row[] };
    cache = {
      updated: data.updated,
      mosques: data.mosques.map(([latitude, longitude, name = '', nameEn = '', flag], id) => ({
        id,
        latitude,
        longitude,
        name,
        nameEn,
        jumuah: flag === 1 || isJumuahName(name, nameEn),
      })),
    };
  }
  return cache;
}

export function distanceKm(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.latitude - a.latitude) * rad) / 2) ** 2 +
    Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(((b.longitude - a.longitude) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function nearestMosques(
  from: { latitude: number; longitude: number },
  options: { limit: number; maxKm: number; jumuahOnly?: boolean; mosques?: Mosque[]; fixes?: JumuahFix[] },
): NearbyMosque[] {
  const { limit, maxKm, jumuahOnly = false, mosques = loadMosques().mosques, fixes = [] } = options;
  // A rough box first: it avoids the trigonometry for most of the country.
  const latitudeSpan = maxKm / 110;
  const longitudeSpan = latitudeSpan / Math.max(0.2, Math.cos((from.latitude * Math.PI) / 180));
  const found: NearbyMosque[] = [];
  for (const entry of mosques) {
    if (Math.abs(entry.latitude - from.latitude) > latitudeSpan) continue;
    if (Math.abs(entry.longitude - from.longitude) > longitudeSpan) continue;
    const mosque = fixes.length ? corrected(entry, fixes) : entry;
    if (jumuahOnly && !mosque.jumuah) continue;
    const km = distanceKm(from, mosque);
    if (km <= maxKm) found.push({ ...mosque, km });
  }
  return found.sort((a, b) => a.km - b.km).slice(0, limit);
}

/** A public note on OpenStreetMap, so the map data itself can be put right. */
export function mapNoteUrl(mosque: { latitude: number; longitude: number }): string {
  return `https://www.openstreetmap.org/note/new#map=19/${mosque.latitude}/${mosque.longitude}`;
}

/** Opens in Google Maps when installed, otherwise in the browser. No key needed. */
export function directionsUrl(mosque: { latitude: number; longitude: number }): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${mosque.latitude},${mosque.longitude}`;
}

export function searchUrl(jumuahOnly: boolean): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(jumuahOnly ? 'جامع' : 'مسجد')}`;
}

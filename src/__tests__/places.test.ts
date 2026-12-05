/**
 * @jest-environment node
 */
/// <reference types="node" />
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import meta from '@/data/places-meta.json';
import { foldName, nearestCity, searchCities } from '@/data/cities';
import { methodForCountry } from '@/lib/methods';
import { choosePlaceName } from '@/lib/place-name';
import { mergeResults, nearestPlace, searchPlaces, type PlacesDb } from '@/lib/places';
import { getZonedParts } from '@/lib/civil-date';

const file = join(__dirname, '../../assets/data/places.db');
const { DatabaseSync } = require('node:sqlite') as typeof import('node:sqlite');
const database = new DatabaseSync(file, { readOnly: true });
const db: PlacesDb = {
  all: async <T>(sql: string, params: (string | number)[]) => database.prepare(sql).all(...params) as T[],
};
const rasTanura = { latitude: 26.7074, longitude: 50.0674 };

afterAll(() => database.close());

describe('saved towns and villages', () => {
  test('the database is complete', async () => {
    expect(existsSync(file)).toBe(true);
    const [all] = await db.all<{ n: number }>('SELECT count(*) AS n FROM places', []);
    expect(all.n).toBe(meta.places);
    const [saudi] = await db.all<{ n: number }>("SELECT count(*) AS n FROM places WHERE cc = 'SA'", []);
    expect(saudi.n).toBeGreaterThan(5000);
  });

  test('every time zone is usable', async () => {
    for (const { name } of await db.all<{ name: string }>('SELECT name FROM zones', [])) {
      expect(() => getZonedParts(new Date(), name)).not.toThrow();
    }
  });

  test('names are folded the same way as search text', async () => {
    const rows = await db.all<{ en: string; ar: string; search: string }>(
      'SELECT en, ar, search FROM places WHERE id % 500 = 0',
      [],
    );
    for (const row of rows) {
      for (const name of [row.en, row.ar]) {
        if (foldName(name)) expect(row.search).toContain(`|${foldName(name)}|`);
      }
    }
  });

  test('finds a small town by its Arabic or English name', async () => {
    const [arabic] = await searchPlaces(db, 'الحناة', rasTanura);
    expect(arabic).toMatchObject({ en: 'Al Hinnah', countryCode: 'SA', timeZone: 'Asia/Riyadh' });
    expect(arabic.latitude).toBeCloseTo(26.95, 1);
    expect((await searchPlaces(db, 'al hinnah', rasTanura))[0].ar).toBe('الحناة');
    // Apostrophes and long-vowel marks in the stored spelling do not matter.
    expect((await searchPlaces(db, 'rahimah', rasTanura))[0].countryCode).toBe('SA');
  });

  test('treats a name typed without the article as the whole name', async () => {
    const [first] = await searchPlaces(db, 'hinnah', { latitude: 26.9, longitude: 48.8 });
    expect(first.en).toBe('Al Hinnah');
    expect((await searchPlaces(db, 'حناة', rasTanura))[0].ar).toBe('الحناة');
  });

  test('puts the closest of places sharing a name first', async () => {
    const south = { latitude: 18.2, longitude: 42.5 };
    const [first, second] = await searchPlaces(db, 'الحمراء', south);
    const squared = (place: typeof first) =>
      (place.latitude - south.latitude) ** 2 + (place.longitude - south.longitude) ** 2;
    expect(squared(first)).toBeLessThanOrEqual(squared(second));
  });

  test('works without a location and ignores wildcard characters', async () => {
    expect((await searchPlaces(db, 'London', null))[0].countryCode).toBe('GB');
    expect(await searchPlaces(db, '%%', null)).toEqual([]);
    expect(await searchPlaces(db, 'a', null)).toEqual([]);
  });

  test('does not repeat a major city', async () => {
    const results = mergeResults(searchCities('Ras Tanura'), await searchPlaces(db, 'Ras Tanura', rasTanura));
    const here = results.filter((city) => Math.abs(city.latitude - rasTanura.latitude) < 0.1);
    expect(here.filter((city) => foldName(city.en) === 'ras tanura')).toHaveLength(1);
  });

  test('finds a close place across Saudi Arabia', async () => {
    const points = [
      [26.7, 50.06],
      [18.1, 43.1],
      [28.4, 36.6],
      [21.9, 39.3],
      [30.5, 38.2],
      [17.3, 42.8],
    ];
    for (const [latitude, longitude] of points) {
      const found = await nearestPlace(db, latitude, longitude);
      expect(found?.place.countryCode).toBe('SA');
      expect(found?.km).toBeLessThan(25);
    }
  });

  test('finds a close place elsewhere in the world', async () => {
    const points = [
      [31.2, -7.9],
      [30.4, 71.9],
      [-7.3, 110.5],
      [52.9, -1.2],
      [41.5, -93.9],
    ];
    for (const [latitude, longitude] of points) {
      expect((await nearestPlace(db, latitude, longitude))?.km).toBeLessThan(20);
    }
  });

  test('picks the method of the country a person is in near a border', async () => {
    // Al Khafji, a few kilometres south of the Kuwaiti border.
    const found = await nearestPlace(db, 28.439, 48.491);
    expect(methodForCountry(found?.place.countryCode)).toBe('UmmAlQura');
  });

  test('returns nothing in the middle of an ocean', async () => {
    expect(await nearestPlace(db, -40, -120)).toBeNull();
  });

  test('names a village far from every major city when offline', async () => {
    const closest = await nearestPlace(db, 18.1, 43.1);
    expect(nearestCity(18.1, 43.1).km).toBeGreaterThan(25);
    expect(choosePlaceName(nearestCity(18.1, 43.1), null, closest)).toEqual({
      en: closest?.place.en,
      ar: closest?.place.ar,
    });
  });
});

import { deleteDatabaseAsync, importDatabaseFromAssetAsync, openDatabaseAsync } from 'expo-sqlite';
import Storage from 'expo-sqlite/kv-store';

import meta from '@/data/places-meta.json';

import type { PlacesDb } from './places';

const NAME = `places-${meta.version}.db`;
const SAVED_NAME_KEY = 'places-database';

let opening: Promise<PlacesDb | null> | null = null;

async function open(): Promise<PlacesDb> {
  // Copies the database out of the app the first time, and again after its data is updated.
  await importDatabaseFromAssetAsync(NAME, { assetId: require('../../assets/data/places.db') });
  const database = await openDatabaseAsync(NAME);
  const previous = Storage.getItemSync(SAVED_NAME_KEY);
  if (previous !== NAME) {
    if (previous) await deleteDatabaseAsync(previous).catch(() => {});
    Storage.setItemSync(SAVED_NAME_KEY, NAME);
  }
  return { all: (sql, params) => database.getAllAsync(sql, params) };
}

/** The towns and villages saved inside the app. Null if they cannot be opened. */
export function openPlaces(): Promise<PlacesDb | null> {
  opening ??= open().catch(() => {
    opening = null;
    return null;
  });
  return opening;
}

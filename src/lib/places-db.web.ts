import type { PlacesDb } from './places';

/** The web preview has only the major cities, so it needs no SQLite WebAssembly setup. */
export async function openPlaces(): Promise<PlacesDb | null> {
  return null;
}

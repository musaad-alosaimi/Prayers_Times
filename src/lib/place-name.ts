import { foldName, type City } from '@/data/cities';

/** A listed city this close is taken to be where the person is. */
const HERE_KM = 8;
/** Large cities stretch this far from their centre. */
const SAME_CITY_KM = 40;
/** A saved town or village this close can name the place when there is no address lookup. */
const NEARBY_KM = 25;
/** A town this close, and clearly closer than the major city, is where the person is instead. */
const INSIDE_TOWN_KM = 2;
const CLEARLY_CLOSER_KM = 4;

const matches = (city: City, label: string) => [city.en, city.ar].some((name) => foldName(name) === foldName(label));

/**
 * Names the device position. A major city's name is only borrowed when the person is close to its
 * centre or the system's address lookup agrees, so that a town next to it keeps its own name.
 * `closest` is the nearest town or village saved in the app.
 * Returns null when there is nothing trustworthy to call the place.
 */
export function choosePlaceName(
  major: { city: City; km: number },
  label: string | null,
  closest: { place: City; km: number } | null = null,
): { en: string; ar: string } | null {
  const { city, km } = major;
  const listed = { en: city.en, ar: city.ar };
  const town = closest && closest.km <= NEARBY_KM ? closest : null;
  const insideTown = !!town && town.km <= INSIDE_TOWN_KM && km - town.km > CLEARLY_CLOSER_KM;
  if (km <= HERE_KM && !insideTown) return listed;
  if (!label) return town ? { en: town.place.en, ar: town.place.ar } : null;
  if (km <= SAME_CITY_KM && matches(city, label)) return listed;
  // The saved town has the name in both languages; the address lookup only in the phone's.
  if (town && matches(town.place, label)) return { en: town.place.en, ar: town.place.ar };
  return { en: label, ar: label };
}

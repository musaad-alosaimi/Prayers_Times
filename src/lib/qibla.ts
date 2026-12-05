import { Coordinates, Qibla } from 'adhan';

export const KAABA = { latitude: 21.4225241, longitude: 39.8261818 };

/** Compass bearing to the Kaaba in degrees clockwise from true north. */
export function qiblaBearing(latitude: number, longitude: number): number {
  return Qibla(new Coordinates(latitude, longitude));
}

export function distanceToKaabaKm(latitude: number, longitude: number): number {
  const rad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = rad(KAABA.latitude - latitude);
  const dLon = rad(KAABA.longitude - longitude);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(latitude)) * Math.cos(rad(KAABA.latitude)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Whether the compass can be trusted to say the user is facing the Qibla. Accuracy runs from
 * 0 (none) to 3 (high); 1 and below means the error may exceed 35 degrees on iOS.
 */
export function isCompassReliable(accuracy: number): boolean {
  return accuracy >= 2;
}

export function normalizeDegrees(degrees: number): number {
  return ((degrees % 360) + 360) % 360;
}

/** Signed shortest rotation from `from` to `to`, in the range -180 to 180. */
export function shortestTurn(from: number, to: number): number {
  return normalizeDegrees(to - from + 180) - 180;
}

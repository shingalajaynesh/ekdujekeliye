export interface ParsedCoordinates {
  latitude: number;
  longitude: number;
}

/**
 * Extract latitude & longitude from a Google Maps URL, geo URI, or pasted "lat, lng" pair.
 */
export function parseLocationFromText(input: string): ParsedCoordinates | null {
  const raw = String(input || '').trim();
  if (!raw) return null;

  // Match @lat,lng (Google Maps share/browser URL)
  const atMatch = raw.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (atMatch) {
    return validateCoords(Number(atMatch[1]), Number(atMatch[2]));
  }

  // Match !3dLAT!4dLNG (Google Maps embed / place URL)
  const bangMatch = raw.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (bangMatch) {
    return validateCoords(Number(bangMatch[1]), Number(bangMatch[2]));
  }

  // Match ?q=lat,lng or &query=lat,lng or &ll=lat,lng or &center=lat,lng
  const queryMatch = raw.match(/[?&](?:q|query|ll|center)=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/i);
  if (queryMatch) {
    return validateCoords(Number(queryMatch[1]), Number(queryMatch[2]));
  }

  // Match raw "21.1702, 72.8311"
  const pairMatch = raw.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (pairMatch) {
    return validateCoords(Number(pairMatch[1]), Number(pairMatch[2]));
  }

  return null;
}

function validateCoords(latitude: number, longitude: number): ParsedCoordinates | null {
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return null;
  }
  return { latitude, longitude };
}

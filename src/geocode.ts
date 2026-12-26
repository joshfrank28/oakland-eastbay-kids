export interface GeocodeResult {
  lat: number;
  lng: number;
  label: string;
}

const EAST_BAY_ZIPS: Record<string, GeocodeResult> = {
  '94601': { lat: 37.7756, lng: -122.2185, label: '94601 (Fruitvale)' },
  '94602': { lat: 37.8045, lng: -122.2116, label: '94602 (Glenview / Dimond)' },
  '94603': { lat: 37.7347, lng: -122.1726, label: '94603 (East Oakland / Sobrante Park)' },
  '94605': { lat: 37.7565, lng: -122.1489, label: '94605 (Oakland Hills / Eastmont)' },
  '94606': { lat: 37.7931, lng: -122.2432, label: '94606 (Lake Merritt / Highland)' },
  '94607': { lat: 37.8065, lng: -122.2903, label: '94607 (West Oakland / Jack London)' },
  '94608': { lat: 37.8359, lng: -122.2852, label: '94608 (Emeryville / North Oakland)' },
  '94609': { lat: 37.8342, lng: -122.2633, label: '94609 (Temescal / Bushrod)' },
  '94610': { lat: 37.8105, lng: -122.2435, label: '94610 (Grand Lake / Lakeshore)' },
  '94611': { lat: 37.8266, lng: -122.2266, label: '94611 (Montclair / Piedmont)' },
  '94612': { lat: 37.8087, lng: -122.2708, label: '94612 (Uptown / Downtown)' },
  '94613': { lat: 37.7812, lng: -122.1835, label: '94613 (Mills College / Laurel Hills)' },
  '94618': { lat: 37.8445, lng: -122.2451, label: '94618 (Rockridge)' },
  '94619': { lat: 37.7885, lng: -122.1928, label: '94619 (Laurel / Redwood Heights)' },
  '94621': { lat: 37.7525, lng: -122.1965, label: '94621 (Coliseum / East Oakland)' },
  '94702': { lat: 37.8644, lng: -122.2851, label: '94702 (West Berkeley)' },
  '94703': { lat: 37.8669, lng: -122.2751, label: '94703 (South Berkeley)' },
  '94704': { lat: 37.8651, lng: -122.2571, label: '94704 (Berkeley)' },
  '94705': { lat: 37.8594, lng: -122.2389, label: '94705 (Elmwood / Claremont)' },
  '94706': { lat: 37.8891, lng: -122.2974, label: '94706 (Albany)' },
  '94707': { lat: 37.8981, lng: -122.2762, label: '94707 (North Berkeley / Kensington)' },
  '94708': { lat: 37.8972, lng: -122.2612, label: '94708 (Berkeley Hills)' },
  '94709': { lat: 37.8781, lng: -122.2678, label: '94709 (North Berkeley)' },
  '94710': { lat: 37.8691, lng: -122.2999, label: '94710 (West Berkeley)' },
  '94501': { lat: 37.7689, lng: -122.2591, label: '94501 (Alameda)' },
  '94502': { lat: 37.7376, lng: -122.2448, label: '94502 (Bay Farm / Alameda)' },
  '94577': { lat: 37.7249, lng: -122.1561, label: '94577 (San Leandro)' },
  '94578': { lat: 37.7097, lng: -122.1268, label: '94578 (San Leandro / Ashland)' },
  '94563': { lat: 37.8771, lng: -122.1797, label: '94563 (Orinda)' },
  '94549': { lat: 37.8858, lng: -122.1181, label: '94549 (Lafayette)' },
};

const NEIGHBORHOOD_LOOKUPS: Record<string, GeocodeResult> = {
  glenview: { lat: 37.8045, lng: -122.2216, label: 'Glenview, Oakland' },
  'redwood heights': { lat: 37.7985, lng: -122.1928, label: 'Redwood Heights, Oakland' },
  dimond: { lat: 37.8005, lng: -122.2155, label: 'Dimond, Oakland' },
  laurel: { lat: 37.7932, lng: -122.2012, label: 'Laurel, Oakland' },
  rockridge: { lat: 37.8445, lng: -122.2516, label: 'Rockridge, Oakland' },
  temescal: { lat: 37.8342, lng: -122.2633, label: 'Temescal, Oakland' },
  montclair: { lat: 37.8266, lng: -122.2088, label: 'Montclair, Oakland' },
  'piedmont ave': { lat: 37.8246, lng: -122.2537, label: 'Piedmont Ave, Oakland' },
  'grand lake': { lat: 37.8105, lng: -122.2485, label: 'Grand Lake, Oakland' },
  'lake merritt': { lat: 37.8045, lng: -122.2565, label: 'Lake Merritt, Oakland' },
  lakeshore: { lat: 37.8089, lng: -122.2452, label: 'Lakeshore, Oakland' },
  uptown: { lat: 37.8087, lng: -122.2708, label: 'Uptown, Oakland' },
  downtown: { lat: 37.8044, lng: -122.2712, label: 'Downtown, Oakland' },
  'west oakland': { lat: 37.8124, lng: -122.2952, label: 'West Oakland' },
  fruitvale: { lat: 37.7764, lng: -122.2248, label: 'Fruitvale, Oakland' },
  'east oakland': { lat: 37.7565, lng: -122.1763, label: 'East Oakland' },
  bushrod: { lat: 37.8427, lng: -122.2655, label: 'Bushrod, Oakland' },
  'jack london': { lat: 37.7955, lng: -122.2764, label: 'Jack London, Oakland' },
  piedmont: { lat: 37.8244, lng: -122.2316, label: 'Piedmont, CA' },
  berkeley: { lat: 37.8715, lng: -122.273, label: 'Berkeley, CA' },
  alameda: { lat: 37.7652, lng: -122.2416, label: 'Alameda, CA' },
  emeryville: { lat: 37.8313, lng: -122.2852, label: 'Emeryville, CA' },
  'san leandro': { lat: 37.7249, lng: -122.1561, label: 'San Leandro, CA' },
  'el cerrito': { lat: 37.9161, lng: -122.3108, label: 'El Cerrito, CA' },
  oakland: { lat: 37.8044, lng: -122.2712, label: 'Oakland, CA' },
};

const cache = new Map<string, GeocodeResult | null>();

export function haversineMiles(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 3958.8; // Earth radius in miles
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

async function queryNominatim(q: string): Promise<GeocodeResult | null> {
  const url =
    `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us` +
    `&viewbox=-122.40,37.92,-122.05,37.65&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) return null;
  const data = await res.json();
  if (!Array.isArray(data) || data.length === 0) return null;
  const top = data[0];
  const lat = Number(top.lat);
  const lng = Number(top.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const parts = String(top.display_name || q)
    .split(',')
    .map((s) => s.trim());
  const label = parts.slice(0, 2).join(', ');
  return { lat, lng, label: label || q };
}

export async function geocodeLocation(rawQuery: string): Promise<GeocodeResult | null> {
  const trimmed = rawQuery.trim();
  if (!trimmed) return null;
  const key = trimmed.toLowerCase();

  if (cache.has(key)) return cache.get(key) ?? null;

  // 1. Instant ZIP match
  const zipMatch = trimmed.match(/^\d{5}$/);
  if (zipMatch && EAST_BAY_ZIPS[zipMatch[0]]) {
    const found = EAST_BAY_ZIPS[zipMatch[0]];
    cache.set(key, found);
    return found;
  }

  // 2. Instant neighborhood match
  if (NEIGHBORHOOD_LOOKUPS[key]) {
    const found = NEIGHBORHOOD_LOOKUPS[key];
    cache.set(key, found);
    return found;
  }

  // 3. OpenStreetMap Nominatim (no API key required)
  const hasCityOrZip = /\b(ca|california|oakland|berkeley|alameda|piedmont|emeryville|san leandro|orinda|lafayette|\d{5})\b/i.test(
    trimmed
  );
  let result = await queryNominatim(hasCityOrZip ? trimmed : `${trimmed}, Oakland, CA`);
  if (!result && !hasCityOrZip) {
    result = await queryNominatim(trimmed);
  }
  cache.set(key, result);
  return result;
}

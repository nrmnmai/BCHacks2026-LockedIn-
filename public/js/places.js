// Cities we know coordinates for (no geocoding service needed), plus distance math.
export const CITIES = {
  Vancouver: [49.2827, -123.1207, 'BC'],
  Burnaby: [49.2488, -122.9805, 'BC'],
  Surrey: [49.1913, -122.849, 'BC'],
  Richmond: [49.1666, -123.1336, 'BC'],
  'North Vancouver': [49.32, -123.0724, 'BC'],
  Langley: [49.1044, -122.6604, 'BC'],
  Abbotsford: [49.0504, -122.3045, 'BC'],
  Squamish: [49.7016, -123.1558, 'BC'],
  Whistler: [50.1163, -122.9574, 'BC'],
  Victoria: [48.4284, -123.3656, 'BC'],
  Nanaimo: [49.1659, -123.9401, 'BC'],
  Kelowna: [49.888, -119.496, 'BC'],
  Calgary: [51.0447, -114.0719, 'AB'],
  Edmonton: [53.5461, -113.4938, 'AB'],
  Winnipeg: [49.8951, -97.1384, 'MB'],
  Toronto: [43.6532, -79.3832, 'ON'],
  Ottawa: [45.4215, -75.6972, 'ON'],
  Montreal: [45.5019, -73.5674, 'QC'],
  Halifax: [44.6488, -63.5752, 'NS'],
};

export const CITY_NAMES = Object.keys(CITIES);
export const coords = (city) => CITIES[city] || CITIES.Vancouver;
export const cityLabel = (city) => `${city}, ${coords(city)[2]}`;

/** Great-circle distance in km. */
export function km(cityA, cityB) {
  const [a1, o1] = coords(cityA);
  const [a2, o2] = coords(cityB);
  const r = (d) => (d * Math.PI) / 180;
  const h = Math.sin(r(a2 - a1) / 2) ** 2 + Math.cos(r(a1)) * Math.cos(r(a2)) * Math.sin(r(o2 - o1) / 2) ** 2;
  return Math.round(6371 * 2 * Math.asin(Math.sqrt(h)));
}

/** Can this person work for this business? Remote on either side, or within the person's travel radius. */
export function reachable(person, biz) {
  if (biz.remote && person.remote) return { ok: true, label: '🌐 Remote OK' };
  const d = km(person.city, biz.city);
  if (d <= (person.km || 25)) return { ok: true, label: d < 3 ? '📍 Same city' : `📍 ${d} km away` };
  return { ok: false, label: `📍 ${d} km away` };
}

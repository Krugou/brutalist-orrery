// Pure astronomy. Angles are degrees unless a name says otherwise.
// Sources: JPL "Approximate Positions of the Planets" (Standish, table 1,
// valid 1800-2050) and Meeus, "Astronomical Algorithms", ch. 25, 27, 47, 49.

const RAD = Math.PI / 180;
const DAY_MS = 86_400_000;
const J2000 = 2451545;
/** TT minus UTC. It drifts by about a second every few years. */
const DELTA_T_DAYS = 69.2 / 86400;

const sin = (deg: number) => Math.sin(deg * RAD);
const cos = (deg: number) => Math.cos(deg * RAD);
export const norm360 = (deg: number) => ((deg % 360) + 360) % 360;

export const julianDay = (ms: number) => ms / DAY_MS + 2440587.5;
/** Julian centuries of Terrestrial Time since J2000. */
const centuries = (ms: number) => (julianDay(ms) + DELTA_T_DAYS - J2000) / 36525;
const ttToMs = (jde: number) => (jde - DELTA_T_DAYS - 2440587.5) * DAY_MS;

/** General precession: longitude of date minus J2000 longitude. */
export const precession = (ms: number) => 1.39697 * centuries(ms);

// ---------------------------------------------------------------- planets

export const PLANETS = ['MERCURY', 'VENUS', 'EARTH', 'MARS'] as const;
export type Planet = (typeof PLANETS)[number];

/** Pairs of [value at J2000, rate per century]. */
type Term = readonly [number, number];
interface Elements {
  a: Term; // semi-major axis, AU
  e: Term; // eccentricity
  i: Term; // inclination
  l: Term; // mean longitude
  peri: Term; // longitude of perihelion
  node: Term; // longitude of ascending node
}

const ELEMENTS: Record<Planet, Elements> = {
  MERCURY: {
    a: [0.38709927, 0.00000037],
    e: [0.20563593, 0.00001906],
    i: [7.00497902, -0.00594749],
    l: [252.2503235, 149472.67411175],
    peri: [77.45779628, 0.16047689],
    node: [48.33076593, -0.12534081],
  },
  VENUS: {
    a: [0.72333566, 0.0000039],
    e: [0.00677672, -0.00004107],
    i: [3.39467605, -0.0007889],
    l: [181.9790995, 58517.81538729],
    peri: [131.60246718, 0.00268329],
    node: [76.67984255, -0.27769418],
  },
  // Strictly the Earth-Moon barycentre, which is within 5000 km of Earth.
  EARTH: {
    a: [1.00000261, 0.00000562],
    e: [0.01671123, -0.00004392],
    i: [-0.00001531, -0.01294668],
    l: [100.46457166, 35999.37244981],
    peri: [102.93768193, 0.32327364],
    node: [0, 0],
  },
  MARS: {
    a: [1.52371034, 0.00001847],
    e: [0.0933941, 0.00007882],
    i: [1.84969142, -0.00813131],
    l: [-4.55343205, 19140.30268499],
    peri: [-23.94362959, 0.44441088],
    node: [49.55953891, -0.29257343],
  },
};

export interface Vec {
  x: number;
  y: number;
  z: number;
}

/** Solves Kepler's equation; both anomalies in radians. */
function eccentricAnomaly(mean: number, e: number): number {
  let E = mean + e * Math.sin(mean);
  for (let n = 0; n < 8; n++) E -= (E - e * Math.sin(E) - mean) / (1 - e * Math.cos(E));
  return E;
}

/** Maps an eccentric anomaly on a planet's orbit to J2000 ecliptic coordinates. */
function orbitFrame(planet: Planet, T: number) {
  const el = ELEMENTS[planet];
  const at = ([v, rate]: Term) => v + rate * T;
  const a = at(el.a);
  const e = at(el.e);
  const node = at(el.node);
  const w = at(el.peri) - node;
  const inc = at(el.i);
  const b = a * Math.sqrt(1 - e * e);
  const project = (E: number): Vec => {
    const px = a * (Math.cos(E) - e);
    const py = b * Math.sin(E);
    // Rotate by argument of perihelion, inclination, then node.
    const u = px * cos(w) - py * sin(w);
    const v = px * sin(w) + py * cos(w);
    return {
      x: u * cos(node) - v * cos(inc) * sin(node),
      y: u * sin(node) + v * cos(inc) * cos(node),
      z: v * sin(inc),
    };
  };
  return { e, meanAnomaly: norm360(at(el.l) - at(el.peri)) * RAD, project };
}

/** Heliocentric position in AU, J2000 ecliptic; +z is north. */
export function planetPosition(planet: Planet, ms: number): Vec {
  const { e, meanAnomaly, project } = orbitFrame(planet, centuries(ms));
  return project(eccentricAnomaly(meanAnomaly, e));
}

/** Points around the planet's full osculating ellipse. */
export function orbitPoints(planet: Planet, ms: number, count = 240): Vec[] {
  const { project } = orbitFrame(planet, centuries(ms));
  return Array.from({ length: count }, (_, n) => project((n / count) * 2 * Math.PI));
}

export const longitudeOf = (v: Vec) => norm360(Math.atan2(v.y, v.x) / RAD);

// ------------------------------------------------------------ sun and moon

/** Apparent geocentric longitude of the Sun, equinox of date. */
export function sunLongitude(ms: number): number {
  const T = centuries(ms);
  const L = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
  const C =
    (1.914602 - 0.004817 * T) * sin(M) + (0.019993 - 0.000101 * T) * sin(2 * M) + 0.000289 * sin(3 * M);
  return norm360(L + C - 0.00569 - 0.00478 * sin(125.04 - 1934.136 * T));
}

/** Tilt of Earth's axis. */
export const obliquity = (ms: number) => 23.4392911 - 0.0130042 * centuries(ms);

/** Solar declination: how far the north pole currently leans toward the Sun. */
export const declination = (ms: number) =>
  Math.asin(sin(obliquity(ms)) * sin(sunLongitude(ms))) / RAD;

/** Hours of daylight, using the standard -0.833 degree sunrise altitude. */
export function daylightHours(ms: number, latitude: number): number {
  const dec = declination(ms);
  const c = (sin(-0.833) - sin(latitude) * sin(dec)) / (cos(latitude) * cos(dec));
  return (Math.acos(Math.min(1, Math.max(-1, c))) / RAD) * (2 / 15);
}

export interface Moon {
  /** Geocentric ecliptic longitude, equinox of date. */
  longitude: number;
  /** Longitude east of the Sun: 0 new, 90 first quarter, 180 full. */
  elongation: number;
  /** Lit fraction of the disc, 0-1. */
  illumination: number;
}

export function moon(ms: number): Moon {
  const T = centuries(ms);
  const L = 218.3164477 + 481267.88123421 * T;
  const D = 297.8501921 + 445267.1114034 * T;
  const M = 357.5291092 + 35999.0502909 * T;
  const N = 134.9633964 + 477198.8675055 * T; // Moon's mean anomaly
  const F = 93.272095 + 483202.0175233 * T;
  const longitude = norm360(
    L +
      6.288774 * sin(N) +
      1.274027 * sin(2 * D - N) +
      0.658314 * sin(2 * D) +
      0.213618 * sin(2 * N) -
      0.185116 * sin(M) -
      0.114332 * sin(2 * F) +
      0.058793 * sin(2 * D - 2 * N) +
      0.057066 * sin(2 * D - M - N) +
      0.053322 * sin(2 * D + N) +
      0.045758 * sin(2 * D - M) -
      0.040923 * sin(M - N) -
      0.03472 * sin(D) -
      0.030383 * sin(M + N),
  );
  const latitude =
    5.128122 * sin(F) + 0.280602 * sin(N + F) + 0.277693 * sin(N - F) + 0.173237 * sin(2 * D - F);
  const elongation = norm360(longitude - sunLongitude(ms));
  return { longitude, elongation, illumination: (1 - cos(latitude) * cos(elongation)) / 2 };
}

const PHASES = [
  'NEW MOON',
  'WAXING CRESCENT',
  'FIRST QUARTER',
  'WAXING GIBBOUS',
  'FULL MOON',
  'WANING GIBBOUS',
  'LAST QUARTER',
  'WANING CRESCENT',
] as const;

/** Principal phases cover 6 degrees either side, about half a day. */
export function phaseName(elongation: number): string {
  const quarter = Math.round(elongation / 90);
  if (Math.abs(elongation - quarter * 90) <= 6) return PHASES[(quarter % 4) * 2];
  return PHASES[Math.floor(elongation / 90) * 2 + 1];
}

// ------------------------------------------------------------------ events

const SEASONS = [
  { name: 'MAR EQUINOX', c: [2451623.80984, 365242.37404, 0.05169, -0.00411, -0.00057] },
  { name: 'JUN SOLSTICE', c: [2451716.56767, 365241.62603, 0.00325, 0.00888, -0.0003] },
  { name: 'SEP EQUINOX', c: [2451810.21715, 365242.01767, -0.11575, 0.00337, 0.00078] },
  { name: 'DEC SOLSTICE', c: [2451900.05952, 365242.74049, -0.06223, -0.00823, 0.00032] },
] as const;

/** Rows of amplitude, phase, rate. */
const SEASON_TERMS = [
  [485, 324.96, 1934.136],
  [203, 337.23, 32964.467],
  [199, 342.08, 20.186],
  [182, 27.85, 445267.112],
  [156, 73.14, 45036.886],
  [136, 171.52, 22518.443],
  [77, 222.54, 65928.934],
  [74, 296.72, 3034.906],
  [70, 243.58, 9037.513],
  [58, 119.81, 33718.147],
  [52, 297.17, 150.678],
  [50, 21.02, 2281.226],
  [45, 247.54, 29929.562],
  [44, 325.15, 31555.956],
  [29, 60.93, 4443.417],
  [18, 155.12, 67555.328],
  [17, 288.79, 4562.452],
  [16, 198.04, 62894.029],
  [14, 199.76, 31436.921],
  [12, 95.39, 14577.848],
  [12, 287.11, 31931.756],
  [12, 320.81, 34777.259],
  [9, 227.73, 1222.114],
  [8, 15.45, 16859.074],
] as const;

export interface SkyEvent {
  name: string;
  ms: number;
}

function seasonInstant(index: number, year: number): number {
  const Y = (year - 2000) / 1000;
  const mean = SEASONS[index].c.reduce((sum, c, power) => sum + c * Y ** power, 0);
  const T = (mean - J2000) / 36525;
  const W = 35999.373 * T - 2.47;
  const scale = 1 + 0.0334 * cos(W) + 0.0007 * cos(2 * W);
  const S = SEASON_TERMS.reduce((sum, [a, b, c]) => sum + a * cos(b + c * T), 0);
  return ttToMs(mean + (0.00001 * S) / scale);
}

function nextSeason(ms: number, indices: readonly number[]): SkyEvent {
  const year = new Date(ms).getUTCFullYear();
  return [year, year + 1]
    .flatMap((y) => indices.map((i) => ({ name: SEASONS[i].name, ms: seasonInstant(i, y) })))
    .find((event) => event.ms > ms)!;
}

export const nextEquinox = (ms: number) => nextSeason(ms, [0, 2]);
export const nextSolstice = (ms: number) => nextSeason(ms, [1, 3]);

/** Instant of the full moon in lunation n, counted from January 2000. */
function fullMoonInstant(n: number): number {
  const k = n + 0.5;
  const T = k / 1236.85;
  const E = 1 - 0.002516 * T;
  const M = 2.5534 + 29.1053567 * k;
  const N = 201.5643 + 385.81693528 * k + 0.0107582 * T * T;
  const F = 160.7108 + 390.67050284 * k - 0.0016118 * T * T;
  const node = 124.7746 - 1.56375588 * k;
  return ttToMs(
    2451550.09766 +
      29.530588861 * k +
      0.00015437 * T * T -
      0.40614 * sin(N) +
      0.17302 * E * sin(M) +
      0.01614 * sin(2 * N) +
      0.01043 * sin(2 * F) +
      0.00734 * E * sin(N - M) -
      0.00515 * E * sin(N + M) +
      0.00209 * E * E * sin(2 * M) -
      0.00111 * sin(N - 2 * F) -
      0.00057 * sin(N + 2 * F) +
      0.00056 * E * sin(2 * N + M) -
      0.00042 * sin(3 * N) +
      0.00042 * E * sin(M + 2 * F) +
      0.00038 * E * sin(M - 2 * F) -
      0.00024 * E * sin(2 * N - M) -
      0.00017 * sin(node),
  );
}

export function nextFullMoon(ms: number): SkyEvent {
  let n = Math.floor((julianDay(ms) - 2451550.1) / 29.530588861) - 1;
  while (fullMoonInstant(n) <= ms) n++;
  return { name: 'FULL MOON', ms: fullMoonInstant(n) };
}

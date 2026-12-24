import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as astro from '../src/astro.ts';
import { Clock, LIMIT } from '../src/clock.ts';
import { DEFAULTS, SPEEDS, applyProperty, configFromQuery } from '../src/config.ts';
import { countdown, dateTime, hoursMinutes, utcOffset } from '../src/format.ts';

const near = (actual: number, expected: number, tolerance: number, what = '') =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${what} ${actual} is not within ${tolerance} of ${expected}`);

// JPL Horizons vectors, J2000 ecliptic, AU, 2026-12-24 00:00 TDB.
const EPOCH = Date.UTC(2026, 11, 24) - 69_200;
const HORIZONS = {
  MERCURY: [-0.1096509818, -0.4528174526, -0.0269494197],
  VENUS: [-0.4465612946, 0.5618319834, 0.0334876431],
  EARTH: [-0.030821504, 0.9831130881, -0.0000633683],
  MARS: [-0.9388578289, 1.3455802064, 0.0512187015],
} as const;

for (const planet of astro.PLANETS) {
  test(`${planet} matches JPL Horizons`, () => {
    const p = astro.planetPosition(planet, EPOCH);
    const [x, y, z] = HORIZONS[planet];
    assert.ok(Math.hypot(p.x - x, p.y - y, p.z - z) < 0.0005, JSON.stringify(p));
    near(astro.longitudeOf(p), astro.norm360((Math.atan2(y, x) * 180) / Math.PI), 0.03, 'longitude');
  });

  test(`${planet} lies on its drawn orbit`, () => {
    const p = astro.planetPosition(planet, EPOCH);
    const gaps = astro.orbitPoints(planet, EPOCH, 20_000).map((q) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z));
    assert.ok(Math.min(...gaps) < 0.0005);
  });
}

test('Moon longitude matches JPL Horizons', () => {
  const expected = (Math.atan2(0.002378983, -0.00003746446) * 180) / Math.PI;
  near(astro.moon(EPOCH).longitude - astro.precession(EPOCH), expected, 0.1);
});

test('events match published instants to within two minutes', () => {
  const now = Date.UTC(2026, 11, 24, 12);
  const at = (event: astro.SkyEvent, name: string, expected: number) => {
    assert.equal(event.name, name);
    near(event.ms, expected, 120_000, name);
  };
  at(astro.nextEquinox(now), 'MAR EQUINOX', Date.UTC(2027, 2, 20, 20, 25));
  at(astro.nextSolstice(now), 'JUN SOLSTICE', Date.UTC(2027, 5, 21, 14, 11));
  at(astro.nextFullMoon(now), 'FULL MOON', Date.UTC(2027, 0, 22, 12, 17));
  at(astro.nextFullMoon(Date.UTC(2026, 11, 20)), 'FULL MOON', Date.UTC(2026, 11, 24, 1, 28));
  at(astro.nextSolstice(Date.UTC(2026, 11, 20)), 'DEC SOLSTICE', Date.UTC(2026, 11, 21, 20, 50));
});

test('the independent solar and lunar formulas agree with the event instants', () => {
  for (let year = 2026; year < 2050; year++) {
    const ms = Date.UTC(year, 0, 1);
    const solstice = astro.nextSolstice(ms).ms;
    near(astro.sunLongitude(solstice), 90, 0.02, 'solstice');
    near(astro.norm360(astro.sunLongitude(astro.nextEquinox(ms).ms) + 90), 90, 0.02, 'equinox');
    near(astro.moon(astro.nextFullMoon(ms).ms).elongation, 180, 0.15, 'full moon');
  }
});

test('the next event is always strictly ahead and less than one cycle away', () => {
  for (let ms = Date.UTC(2026, 0, 1); ms < Date.UTC(2050, 0, 1); ms += 5.3 * 86_400_000) {
    const wait = (event: astro.SkyEvent) => (event.ms - ms) / 86_400_000;
    assert.ok(wait(astro.nextFullMoon(ms)) > 0 && wait(astro.nextFullMoon(ms)) < 29.9);
    assert.ok(wait(astro.nextEquinox(ms)) > 0 && wait(astro.nextEquinox(ms)) < 187);
    assert.ok(wait(astro.nextSolstice(ms)) > 0 && wait(astro.nextSolstice(ms)) < 187);
  }
});

test('daylight', () => {
  const june = Date.UTC(2026, 5, 21);
  const december = Date.UTC(2026, 11, 21);
  near(astro.daylightHours(june, 51.4779), 16.63, 0.05);
  near(astro.daylightHours(december, 51.4779), 7.83, 0.05);
  assert.equal(astro.daylightHours(june, 80), 24);
  assert.equal(astro.daylightHours(december, 80), 0);
  assert.equal(astro.daylightHours(june, 90), 24);
  assert.equal(astro.daylightHours(june, -90), 0);
});

test('phase names', () => {
  const names = [0, 45, 90, 135, 180, 225, 270, 315, 359].map(astro.phaseName);
  assert.deepEqual(names, [
    'NEW MOON', 'WAXING CRESCENT', 'FIRST QUARTER', 'WAXING GIBBOUS', 'FULL MOON',
    'WANING GIBBOUS', 'LAST QUARTER', 'WANING CRESCENT', 'NEW MOON',
  ]);
});

test('Julian day and formatting', () => {
  assert.equal(astro.julianDay(Date.UTC(2000, 0, 1, 12)), 2451545);
  assert.equal(dateTime(Date.UTC(2026, 11, 24, 22, 3, 11), 120), '2026-12-25 FRI 00:03:11');
  assert.equal(utcOffset(120), 'UTC+2');
  assert.equal(utcOffset(-210), 'UTC-3:30');
  assert.equal(countdown(86_400_000 * 12 + 3_600_000 * 5 + 60_000 * 7), 'T-012D 05H 07M');
  assert.equal(hoursMinutes(7.9999), '08H 00M');
});

test('LivelyProperties.json agrees with the defaults', () => {
  const file = new URL('../public/LivelyProperties.json', import.meta.url);
  const properties = JSON.parse(readFileSync(file, 'utf8'));
  assert.deepEqual(Object.keys(properties).sort(), Object.keys(DEFAULTS).sort());
  let config = { ...DEFAULTS, accentColor: 'green', orbitOpacity: 1, zoom: 51, timeLapse: 60, showLabels: false, latitude: 0 } as typeof DEFAULTS;
  for (const [name, { value }] of Object.entries<{ value: unknown }>(properties)) config = applyProperty(config, name, value);
  assert.deepEqual(config, DEFAULTS);
  assert.equal(properties.timeLapse.items.length, SPEEDS.length);
  properties.timeLapse.items.forEach((item: string, n: number) => assert.ok(item.startsWith(`${SPEEDS[n]}x`)));
});

test('invalid property values are ignored', () => {
  for (const [name, val] of [['latitude', '91'], ['latitude', ''], ['zoom', 'x'], ['timeLapse', 9], ['accentColor', -1], ['nope', 1]] as const) {
    assert.equal(applyProperty(DEFAULTS, name, val), DEFAULTS);
  }
});

test('URL settings', () => {
  const query = 'accent=amber&orbits=70&labels=0&zoom=130&speed=86400&lat=-33.9';
  assert.deepEqual(configFromQuery(new URLSearchParams(query)), {
    accentColor: 'amber', orbitOpacity: 70, showLabels: false, zoom: 130, timeLapse: 86_400, latitude: -33.9,
  });
  assert.deepEqual(configFromQuery(new URLSearchParams('speed=1&accent=zzz')), DEFAULTS);
});

test('clock runs, freezes while paused, and returns to real time', () => {
  const t = Date.UTC(2026, 0, 1);
  const clock = new Clock(t);
  assert.equal(clock.tick(t + 100, 3600, false), t + 360_000);
  assert.equal(clock.tick(t + 200, 3600, true), t + 360_000);
  assert.equal(clock.tick(t + 9_000_000, 3600, false), t + 360_000 + 250 * 3600);
  assert.equal(clock.tick(t + 9_000_100, 1, false), t + 9_000_100);
  const late = new Clock(LIMIT - 1000);
  assert.equal(late.tick(LIMIT - 900, 604_800, false), LIMIT - 900);
});

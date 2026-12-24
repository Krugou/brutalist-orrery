import {
  daylightHours,
  declination,
  julianDay,
  moon,
  nextEquinox,
  nextFullMoon,
  nextSolstice,
  obliquity,
  phaseName,
} from './astro.ts';
import type { SkyEvent } from './astro.ts';
import type { Config } from './config.ts';
import { countdown, dateTime, hoursMinutes, signed, utcOffset } from './format.ts';

const DAY_MS = 86_400_000;
/** Radius of both corner glyphs in their SVG viewBox. */
const R = 20;

const element = (id: string) => document.getElementById(id)!;

function setText(id: string, text: string): void {
  const el = element(id);
  if (el.textContent !== text) el.textContent = text;
}

/** Outline of the lit part of the Moon, seen from the northern hemisphere. */
export function moonPath(elongation: number): string {
  const waxing = elongation < 180;
  const terminator = R * Math.cos((elongation * Math.PI) / 180);
  const limb = `M0 ${-R}A${R} ${R} 0 0 ${waxing ? 1 : 0} 0 ${R}`;
  // The terminator bulges toward the lit limb for a crescent, away for a gibbous.
  const sweep = waxing === terminator > 0 ? 0 : 1;
  return `${limb}A${Math.abs(terminator).toFixed(2)} ${R} 0 0 ${sweep} 0 ${-R}Z`;
}

/**
 * Side view of Earth with the Sun to the right. The parallel for the configured
 * latitude is solid where it is lit and dashed where it is dark.
 */
function drawGlobe(dec: number, latitude: number): void {
  const rad = Math.PI / 180;
  const tilt = dec * rad;
  const lat = latitude * rad;
  // The north pole leans toward the Sun (+x) by the declination.
  const ax = Math.sin(tilt);
  const ay = -Math.cos(tilt);
  const mid = [ax * R * Math.sin(lat), ay * R * Math.sin(lat)];
  const half = R * Math.cos(lat);
  const point = (t: number) => [mid[0] - ay * half * t, mid[1] + ax * half * t];
  const line = (from: number[], to: number[]) =>
    `M${from.map((n) => n.toFixed(2)).join(' ')}L${to.map((n) => n.toFixed(2)).join(' ')}`;
  // Where the parallel crosses the day/night line x = 0.
  const t0 = Math.min(1, Math.max(-1, half === 0 ? 0 : mid[0] / (ay * half)));
  element('axis').setAttribute('d', line([-ax * R * 1.3, -ay * R * 1.3], [ax * R * 1.3, ay * R * 1.3]));
  element('day').setAttribute('d', line(point(t0), point(1)));
  element('night').setAttribute('d', line(point(-1), point(t0)));
}

export class Telemetry {
  #events: Record<string, SkyEvent> = {};
  #lastMs = Infinity;

  /** Finds the next event once, then again only when it has passed. */
  #event(id: string, ms: number, find: (ms: number) => SkyEvent): void {
    if (!this.#events[id] || this.#events[id].ms <= ms) this.#events[id] = find(ms);
    const event = this.#events[id];
    setText(`${id}-name`, event.name);
    setText(`${id}-date`, dateTime(event.ms).slice(0, 10));
    setText(`${id}-count`, countdown(event.ms - ms));
  }

  update(ms: number, config: Config): void {
    if (ms < this.#lastMs) this.#events = {}; // time jumped back
    this.#lastMs = ms;

    const offset = -new Date(ms).getTimezoneOffset();
    setText('utc', dateTime(ms));
    setText('local', dateTime(ms, offset));
    setText('zone', utcOffset(offset));
    setText('jd', julianDay(ms).toFixed(5));
    setText('speed', `${config.timeLapse}X${config.timeLapse === 1 ? ' REAL TIME' : ' TIME-LAPSE'}`);

    const { elongation, illumination } = moon(ms);
    setText('phase', phaseName(elongation));
    setText('lit', `${(illumination * 100).toFixed(1)}%`);
    setText('elongation', `${elongation.toFixed(1)}°`);
    element('moon').setAttribute('d', moonPath(elongation));

    this.#event('solstice', ms, nextSolstice);
    this.#event('equinox', ms, nextEquinox);
    this.#event('fullmoon', ms, nextFullMoon);

    const dec = declination(ms);
    const { latitude } = config;
    const hours = daylightHours(ms, latitude);
    const change = Math.round((daylightHours(ms + DAY_MS, latitude) - hours) * 3600);
    setText('latitude', `${Math.abs(latitude).toFixed(2)}°${latitude < 0 ? 'S' : 'N'}`);
    setText('daylight', hoursMinutes(hours));
    setText('change', `${signed(change, 0)}S/DAY`);
    setText('declination', `${signed(dec, 2)}°`);
    setText('tilt', `${obliquity(ms).toFixed(2)}°`);
    drawGlobe(dec, latitude);
  }
}

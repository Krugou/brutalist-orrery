export const ACCENTS = ['white', 'green', 'amber'] as const;
export type Accent = (typeof ACCENTS)[number];
/** Simulated seconds per real second. Order matches the Lively dropdown. */
export const SPEEDS = [1, 60, 3600, 86_400, 604_800] as const;
const MAX_SPEED = 604_800;

export interface Config {
  accentColor: Accent;
  /** Percent. */
  orbitOpacity: number;
  showLabels: boolean;
  /** Percent. */
  zoom: number;
  timeLapse: number;
  /** Degrees north. */
  latitude: number;
}

/** Must match the values in public/LivelyProperties.json. */
export const DEFAULTS: Config = {
  accentColor: 'white',
  orbitOpacity: 45,
  showLabels: true,
  zoom: 100,
  timeLapse: 1,
  latitude: 51.4779,
};

/** Reads a number within limits; undefined if it is not a number. */
function parseNumber(val: unknown, min: number, max: number): number | undefined {
  const text = String(val).trim().replace(',', '.');
  const n = text === '' ? NaN : Number(text);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : undefined;
}

function parseLatitude(val: unknown): number | undefined {
  const n = parseNumber(val, -91, 91);
  return n !== undefined && Math.abs(n) <= 90 ? n : undefined;
}

const parseToggle = (val: unknown) => !['false', '0', 'off'].includes(String(val).toLowerCase());

function withValue<K extends keyof Config>(config: Config, key: K, value: Config[K] | undefined): Config {
  return value === undefined ? config : { ...config, [key]: value };
}

/**
 * Applies one Lively property. Returns the same object if the name or value is
 * invalid. Lively sends dropdowns as an item index.
 */
export function applyProperty(config: Config, name: string, val: unknown): Config {
  switch (name) {
    case 'accentColor':
      return withValue(config, name, ACCENTS[Number(val)]);
    case 'timeLapse':
      return withValue(config, name, SPEEDS[Number(val)]);
    case 'orbitOpacity':
      return withValue(config, name, parseNumber(val, 0, 100));
    case 'zoom':
      return withValue(config, name, parseNumber(val, 50, 200));
    case 'showLabels':
      return withValue(config, name, parseToggle(val));
    case 'latitude':
      return withValue(config, name, parseLatitude(val));
    default:
      return config;
  }
}

/** URL form of the settings, where accent is a name and speed a multiplier. */
export function configFromQuery(params: URLSearchParams): Config {
  let config = DEFAULTS;
  for (const [key, val] of params) {
    if (key === 'accent') config = withValue(config, 'accentColor', ACCENTS.find((a) => a === val.toLowerCase()));
    else if (key === 'speed') config = withValue(config, 'timeLapse', parseNumber(val, 1, MAX_SPEED));
    else if (key === 'orbits') config = applyProperty(config, 'orbitOpacity', val);
    else if (key === 'labels') config = applyProperty(config, 'showLabels', val);
    else if (key === 'zoom') config = applyProperty(config, 'zoom', val);
    else if (key === 'lat') config = applyProperty(config, 'latitude', val);
  }
  return config;
}

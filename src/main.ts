import { Clock } from './clock.ts';
import { applyProperty, configFromQuery } from './config.ts';
import { Scene } from './scene.ts';
import type { Layout } from './scene.ts';
import { Telemetry } from './telemetry.ts';
import { COLORS } from './theme.ts';

declare global {
  interface Window {
    livelyPropertyListener(name: string, val: unknown): void;
    livelyWallpaperPlaybackChanged(data: unknown): void;
  }
}

/** Time-lapse is capped at 30 fps; real time draws once per second. */
const FRAME_MS = 1000 / 30;
/** Height reserved for the Windows taskbar. */
const TASKBAR = 48;

const scene = new Scene(document.querySelector('canvas')!);
const telemetry = new Telemetry();
const clock = new Clock(Date.now());
const corners = [...document.querySelectorAll('section')];

let config = configFromQuery(new URLSearchParams(location.search));
let layout: Layout;
let paused = false;
let timer = 0;
let request = 0;
let lastFrame = 0;

/** Centers the orrery and sizes it to clear the four corner blocks. */
function measure(): void {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const usable = height - Math.min(TASKBAR, height * 0.06);
  const cx = width / 2;
  const cy = usable / 2;
  const fontSize = parseFloat(getComputedStyle(document.body).fontSize);
  const margin = fontSize * 2.6; // room for the longitude numbers
  const most = Math.min(width, usable) / 2 - margin;
  let radius = most;
  for (const corner of corners) {
    const box = corner.getBoundingClientRect();
    const dx = Math.max(box.left - cx, cx - box.right, 0);
    const dy = Math.max(box.top - cy, cy - box.bottom, 0);
    radius = Math.min(radius, Math.hypot(dx, dy) - margin);
  }
  layout = { width, height, cx, cy, fontSize, radius: Math.max(radius, most * 0.6, 40) };
}

function render(): void {
  const ms = clock.tick(Date.now(), config.timeLapse, paused);
  scene.draw(ms, config, layout);
  telemetry.update(ms, config);
}

function frame(now: number): void {
  // Half a frame of tolerance keeps 60 Hz displays at a steady 30.
  if (config.timeLapse === 1 || now - lastFrame >= FRAME_MS / 2 + 8) {
    lastFrame = now;
    render();
  }
  schedule();
}

/** The only source of recurring work, so pausing means not rescheduling. */
function schedule(): void {
  clearTimeout(timer);
  cancelAnimationFrame(request);
  if (paused) return;
  const next = () => {
    request = requestAnimationFrame(frame);
  };
  if (config.timeLapse === 1) timer = window.setTimeout(next, 1000 - (Date.now() % 1000));
  else next();
}

/** Redraws once, even while paused, so that setting changes are visible. */
function refresh(): void {
  document.documentElement.style.setProperty('--accent', COLORS[config.accentColor]);
  render();
  schedule();
}

function setPaused(next: boolean): void {
  if (next === paused) return;
  clock.tick(Date.now(), config.timeLapse, paused); // settle time up to the switch
  paused = next;
  if (paused) schedule();
  else refresh();
}

window.livelyPropertyListener = (name, val) => {
  const next = applyProperty(config, name, val);
  if (next === config) return;
  config = next;
  refresh();
};

window.livelyWallpaperPlaybackChanged = (data) => {
  const state = typeof data === 'string' ? JSON.parse(data) : data;
  setPaused(Boolean(state?.IsPaused));
};

// Generic DOM events, for hosts other than Lively.
window.addEventListener('lively-pause', () => setPaused(true));
window.addEventListener('lively-resume', () => setPaused(false));

window.addEventListener('resize', () => {
  measure();
  refresh();
});

refreshLayout();
document.fonts.ready.then(refreshLayout);

function refreshLayout(): void {
  // Fill the corners first: their text decides how much room is left.
  telemetry.update(Date.now(), config);
  measure();
  refresh();
}

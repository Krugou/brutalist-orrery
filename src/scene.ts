import { PLANETS, longitudeOf, moon, orbitPoints, planetPosition, precession } from './astro.ts';
import type { Planet } from './astro.ts';
import type { Config } from './config.ts';
import { BACKGROUND, COLORS } from './theme.ts';

/** Radius of the outer longitude scale in AU; Mars reaches 1.67. */
const SCALE_AU = 1.82;
const YEAR_MS = 31_557_600_000;
const MARKER: Record<Planet, number> = { MERCURY: 2.5, VENUS: 4, EARTH: 4, MARS: 3 };

export interface Layout {
  width: number;
  height: number;
  /** Center of the Sun and radius of the longitude scale, in CSS pixels. */
  cx: number;
  cy: number;
  radius: number;
  /** Base telemetry font size, in CSS pixels. */
  fontSize: number;
}

/** Top-down view from ecliptic north: longitude 0 to the right, counterclockwise. */
export class Scene {
  readonly #canvas: HTMLCanvasElement;
  readonly #ctx: CanvasRenderingContext2D;
  #orbits: Path2D[] = [];
  #orbitKey = '';

  constructor(canvas: HTMLCanvasElement) {
    this.#canvas = canvas;
    this.#ctx = canvas.getContext('2d', { alpha: false })!;
  }

  draw(ms: number, config: Config, layout: Layout): void {
    const { width, height, cx, cy, fontSize } = layout;
    const ctx = this.#ctx;
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(width * dpr);
    const h = Math.round(height * dpr);
    if (this.#canvas.width !== w || this.#canvas.height !== h) {
      this.#canvas.width = w;
      this.#canvas.height = h;
    }

    const R = (layout.radius * config.zoom) / 100;
    const au = R / SCALE_AU;
    const unit = fontSize / 13; // marker sizes follow the text size
    const orbitAlpha = config.orbitOpacity / 100;
    const color = COLORS[config.accentColor];

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = BACKGROUND;
    ctx.fillRect(0, 0, width, height);
    ctx.translate(cx, cy);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1 / dpr; // one physical pixel
    ctx.font = `${fontSize * 0.8}px ${getComputedStyle(document.body).fontFamily}`;
    ctx.textBaseline = 'middle';

    this.#drawScale(R, fontSize, orbitAlpha, config.showLabels, color);

    // Orbits precess slowly enough to be rebuilt once per simulated year.
    const key = `${au}|${Math.floor(ms / YEAR_MS)}`;
    if (key !== this.#orbitKey) {
      this.#orbitKey = key;
      this.#orbits = PLANETS.map((planet) => {
        const path = new Path2D();
        for (const p of orbitPoints(planet, ms)) path.lineTo(p.x * au, -p.y * au);
        path.closePath();
        return path;
      });
    }
    ctx.globalAlpha = orbitAlpha;
    for (const orbit of this.#orbits) ctx.stroke(orbit);

    // Sun
    ctx.globalAlpha = 1;
    this.#disc(0, 0, 6 * unit, color);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, 1.25 * unit, 0, 2 * Math.PI);
    ctx.fill();

    const bodies = PLANETS.map((planet) => {
      const p = planetPosition(planet, ms);
      return { planet, p, x: p.x * au, y: -p.y * au, r: MARKER[planet] * unit };
    });
    const moonRing = 14 * unit;
    const moonRadius = 2.5 * unit;
    // Labels go first so that they can never cover a marker.
    if (config.showLabels) {
      for (const { planet, p, x, y, r } of bodies) {
        const gap = (planet === 'EARTH' ? moonRing + moonRadius : r) + 7 * unit;
        this.#label(planet, longitudeOf(p), Math.hypot(p.x, p.y, p.z), x, y, gap, fontSize, color);
      }
    }
    for (const { planet, x, y, r } of bodies) {
      ctx.globalAlpha = 1;
      this.#disc(x, y, r, color);
      if (planet === 'EARTH') this.#drawMoon(x, y, ms, moonRing, moonRadius, orbitAlpha, color);
    }
  }

  /** Longitude ring: a tick every 5 degrees, numbered every 30. */
  #drawScale(R: number, fontSize: number, alpha: number, labels: boolean, color: string): void {
    const ctx = this.#ctx;
    ctx.globalAlpha = alpha * 0.6;
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, 2 * Math.PI);
    for (let deg = 0; deg < 360; deg += 5) {
      const a = (deg * Math.PI) / 180;
      const inner = R - fontSize * (deg % 30 === 0 ? 0.9 : 0.4);
      ctx.moveTo(Math.cos(a) * inner, -Math.sin(a) * inner);
      ctx.lineTo(Math.cos(a) * R, -Math.sin(a) * R);
    }
    ctx.stroke();
    if (!labels) return;
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    for (let deg = 0; deg < 360; deg += 30) {
      const a = (deg * Math.PI) / 180;
      const at = R + fontSize * 1.3;
      ctx.fillText(String(deg).padStart(3, '0'), Math.cos(a) * at, -Math.sin(a) * at);
    }
  }

  /**
   * The Moon sits at its true ecliptic direction from Earth. Its distance is
   * exaggerated: at this scale the real one is under a pixel.
   */
  #drawMoon(x: number, y: number, ms: number, ring: number, r: number, alpha: number, color: string): void {
    const ctx = this.#ctx;
    const a = ((moon(ms).longitude - precession(ms)) * Math.PI) / 180;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(x, y, ring, 0, 2 * Math.PI);
    ctx.stroke();
    const mx = x + Math.cos(a) * ring;
    const my = y - Math.sin(a) * ring;
    ctx.globalAlpha = 1;
    this.#disc(mx, my, r, color);
    // Fill the hemisphere that faces the Sun at the origin.
    const sunward = Math.atan2(-my, -mx);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(mx, my, r, sunward - Math.PI / 2, sunward + Math.PI / 2);
    ctx.fill();
  }

  #disc(x: number, y: number, r: number, color: string): void {
    const ctx = this.#ctx;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fillStyle = BACKGROUND;
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.stroke();
  }

  /** Two lines beside the marker, on the side facing away from the Sun. */
  #label(
    name: string,
    longitude: number,
    distance: number,
    x: number,
    y: number,
    gap: number,
    fontSize: number,
    color: string,
  ): void {
    const ctx = this.#ctx;
    const side = x < 0 ? -1 : 1;
    const line = fontSize * 0.55;
    const detail = `${longitude.toFixed(1)}° ${distance.toFixed(3)}AU`;
    ctx.fillStyle = color;
    ctx.textAlign = side > 0 ? 'left' : 'right';
    // A thin halo keeps the text legible where it crosses an orbit.
    const hairline = ctx.lineWidth;
    ctx.globalAlpha = 1;
    ctx.strokeStyle = BACKGROUND;
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.strokeText(name, x + side * gap, y - line);
    ctx.strokeText(detail, x + side * gap, y + line);
    ctx.lineWidth = hairline;
    ctx.strokeStyle = color;
    ctx.fillText(name, x + side * gap, y - line);
    ctx.globalAlpha = 0.5;
    ctx.fillText(detail, x + side * gap, y + line);
  }
}

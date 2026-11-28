/**
 * Draws the Trocas logo into the PNGs the app needs: the launcher icon, the Android adaptive-icon
 * layers and the web favicon.
 *
 *   node scripts/generate-icons.mjs        (from apps/app)
 *
 * The shapes are the ones in the approved prototype and in `src/components/ui/Logo.tsx`, with the same
 * coordinates: a dot, a curved stem leaving it and an arrowhead where it lands, drawn once in the brand
 * green and once, turned half a turn about (80, 352), in terracotta. Nothing is traced or approximated
 * from a picture — if the logo ever changes, change it in both places and run this again.
 *
 * It is a small hand-written rasteriser rather than a dependency because the logo is three primitives
 * (a circle and two stroked polylines) and the only thing needed is a PNG writer, which `pngjs` already
 * is. Edges are anti-aliased by taking several samples per pixel.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import pngjs from 'pngjs';

const { PNG } = pngjs;

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets');

// --- The logo, in the prototype's own coordinates -------------------------------------------------

const PAPER = [0xf4, 0xf0, 0xe6];
const GREEN = [0x2f, 0x5d, 0x4a];
const TERRACOTTA = [0xb4, 0x53, 0x2a];

/** The centre the second arrow is turned about, and the middle of the mark. */
const CENTRE = { x: 80, y: 352 };
const STROKE_RADIUS = 2.5;

const DOT = { x: 60, y: 338, r: 8 };

/** The curved stem: a quadratic Bézier, cut into short straight pieces. */
function stem() {
  const [p0, c, p1] = [
    { x: 69, y: 336 },
    { x: 97, y: 332 },
    { x: 100, y: 354 },
  ];
  const points = [];
  const steps = 48;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const u = 1 - t;
    points.push({
      x: u * u * p0.x + 2 * u * t * c.x + t * t * p1.x,
      y: u * u * p0.y + 2 * u * t * c.y + t * t * p1.y,
    });
  }
  return points;
}

const ARROWHEAD = [
  { x: 105.1, y: 347.3 },
  { x: 100, y: 354 },
  { x: 93.3, y: 348.9 },
];

/** Every straight piece of the arrow, as [from, to] pairs. */
const SEGMENTS = [stem(), ARROWHEAD].flatMap((line) =>
  line.slice(1).map((point, i) => [line[i], point]),
);

function distanceToSegment(px, py, [a, b]) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  const t =
    lengthSquared === 0
      ? 0
      : Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / lengthSquared));
  return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
}

/** Is this point (in logo coordinates) on the first arrow? */
function onArrow(x, y) {
  if (Math.hypot(x - DOT.x, y - DOT.y) <= DOT.r) return true;
  return SEGMENTS.some((segment) => distanceToSegment(x, y, segment) <= STROKE_RADIUS);
}

/** Which colour, if any, is at this point: the second arrow is the first turned 180° about the centre. */
function colourAt(x, y, colours) {
  if (onArrow(x, y)) return colours.first;
  if (onArrow(2 * CENTRE.x - x, 2 * CENTRE.y - y)) return colours.second;
  return null;
}

// --- Rendering ------------------------------------------------------------------------------------

const SAMPLES = 4; // 4 x 4 samples per pixel

/**
 * `size`: the square image in pixels. `logoWidth`: how wide the 60-unit mark is drawn. `background`: an
 * [r, g, b] fill, or null for a transparent image. `colours`: the two arrow colours.
 */
function render({ size, logoWidth, background, colours }) {
  const png = new PNG({ width: size, height: size });
  const scale = logoWidth / 60;
  const half = size / 2;

  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      // The logo's bounding box, with a margin: nothing outside it can be covered.
      const lx = CENTRE.x + (px + 0.5 - half) / scale;
      const ly = CENTRE.y + (py + 0.5 - half) / scale;
      const inBox = Math.abs(lx - CENTRE.x) < 32 && Math.abs(ly - CENTRE.y) < 28;

      const total = { r: 0, g: 0, b: 0, covered: 0 };
      if (inBox) {
        for (let sy = 0; sy < SAMPLES; sy += 1) {
          for (let sx = 0; sx < SAMPLES; sx += 1) {
            const x = CENTRE.x + (px + (sx + 0.5) / SAMPLES - half) / scale;
            const y = CENTRE.y + (py + (sy + 0.5) / SAMPLES - half) / scale;
            const colour = colourAt(x, y, colours);
            if (colour !== null) {
              total.r += colour[0];
              total.g += colour[1];
              total.b += colour[2];
              total.covered += 1;
            }
          }
        }
      }

      const coverage = total.covered / (SAMPLES * SAMPLES);
      const base = background ?? [0, 0, 0];
      const baseAlpha = background === null ? 0 : 1;
      // The mark over the background, in straight (non-premultiplied) RGBA.
      const alpha = coverage + baseAlpha * (1 - coverage);
      const mixed = (channel, key) =>
        alpha === 0
          ? 0
          : ((total[key] / Math.max(total.covered, 1)) * coverage +
              base[channel] * baseAlpha * (1 - coverage)) /
            alpha;

      const offset = (py * size + px) * 4;
      png.data[offset] = Math.round(mixed(0, 'r'));
      png.data[offset + 1] = Math.round(mixed(1, 'g'));
      png.data[offset + 2] = Math.round(mixed(2, 'b'));
      png.data[offset + 3] = Math.round(alpha * 255);
    }
  }

  return PNG.sync.write(png);
}

mkdirSync(OUT, { recursive: true });

const BOTH = { first: GREEN, second: TERRACOTTA };
const ONE_COLOUR = { first: [0, 0, 0], second: [0, 0, 0] };

const images = [
  // The launcher icon (and the store listing): the mark on the paper colour, filling the square. The
  // platform rounds the corners itself.
  ['icon.png', { size: 1024, logoWidth: 700, background: PAPER, colours: BOTH }],

  // Android adaptive icon. The platform masks the layers to a circle, a squircle or a teardrop and
  // moves them about for effect, so only the middle two thirds (a circle 676 px across) is guaranteed
  // to be seen. The mark's farthest point is 32.4 logo units from its centre, so at 560 px wide
  // (9.33 px per unit) it reaches 302 px, inside the 338 px safe radius whatever the mask is. The
  // background is a flat colour set in app.json, so this layer is transparent.
  ['adaptive-foreground.png', { size: 1024, logoWidth: 560, background: null, colours: BOTH }],

  // Android 13 "themed icons": the system recolours this one-colour silhouette to match the wallpaper.
  [
    'adaptive-monochrome.png',
    { size: 1024, logoWidth: 560, background: null, colours: ONE_COLOUR },
  ],

  // The browser tab.
  ['favicon.png', { size: 96, logoWidth: 80, background: PAPER, colours: BOTH }],
];

for (const [name, options] of images) {
  const file = join(OUT, name);
  writeFileSync(file, render(options));
  process.stdout.write(`wrote ${file}\n`);
}

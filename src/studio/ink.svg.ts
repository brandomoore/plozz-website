import { readFileSync } from 'node:fs';
import type { APIRoute } from 'astro';
import { inks } from './inks.ts';

const original = readFileSync('public/plozz-wordmark.svg', 'utf8');
const paints = [...original.matchAll(/<linearGradient\b[^>]*\bid="([^"]+)"[^>]*>[\s\S]*?<\/linearGradient>/g)];
if (paints.length !== 3) throw new Error('Expected the Plozz spectrum, glints and pearl wash.');
const [spectrum, glints, wash] = paints;
const outline = original.match(/<path id="([^"]+)"/)?.[1];
if (!outline) throw new Error('Missing Plozz wordmark path.');

// Keep the supplied paths and reflections. Tint the pearl layer rather than inverting white to black.
export const GET: APIRoute = ({ params }) => {
  const ink = inks.find(({ id }) => id === params.ink);
  if (!ink) return new Response('Unknown wordmark', { status: 404 });
  const angle = ('angle' in ink ? ink.angle : 0) * Math.PI / 180;
  // Project the visible lettering (801 × 369 within the padded viewBox) onto the gradient.
  const half = (801 * Math.abs(Math.cos(angle)) + 369 * Math.abs(Math.sin(angle))) / 2;
  const dx = half * Math.cos(angle);
  const dy = half * Math.sin(angle);
  const stops = ink.colors.map((color, i) => `<stop offset="${i / (ink.colors.length - 1)}" stop-color="${color}"/>`);
  const id = ink.id === 'pearl' ? 'rim' : spectrum[1];
  const fill = `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${512 - dx}" y1="${526 - dy}" x2="${512 + dx}" y2="${526 + dy}">${stops.join('')}</linearGradient>`;
  const svg = ink.id === 'pearl'
    ? original.replace('<defs>', `<use xlink:href="#${outline}" fill="url(#rim)" fill-opacity=".18" stroke="url(#rim)" stroke-width="10"/><defs>${fill}`)
    : original
      .replace(spectrum[0], fill)
      .replace(`fill="url(#${glints[1]})"`, `fill="url(#${glints[1]})" opacity="${ink.shine}"`)
      .replace(wash[0], wash[0].replaceAll('stop-color="white"', `stop-color="${ink.wash}"`))
      .replace(`fill="url(#${wash[1]})"`, `fill="url(#${wash[1]})" opacity=".62"`);
  return new Response(svg, { headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-cache' } });
};

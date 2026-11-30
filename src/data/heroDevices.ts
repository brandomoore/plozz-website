import { readFileSync } from 'node:fs';
import small from '../assets/hero/studio-480.webp';
import medium from '../assets/hero/studio-960.webp';
import large from '../assets/hero/studio-1800.webp';

// The first gradient is the wordmark's spectrum; the others are white highlights.
const wordmark = readFileSync('public/plozz-wordmark.svg', 'utf8');
const paints = [...wordmark.matchAll(/<linearGradient\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/linearGradient>/g)];
export const spectrum = [...(paints[0]?.[2] ?? '').matchAll(/<stop (?:offset="([\d.]+)" )?stop-color="(#[\da-fA-F]{6})"/g)]
  .map(([, offset, color]) => [Number(offset ?? 0), color] as const);
if (spectrum.length < 2) throw new Error('Missing wordmark gradient for the homepage');

// Unclip the same paint layers onto a ribbon. A mirrored second tile makes
// both the pastel bands and their pearly highlights continuous at the seam.
const ribbon = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 1652 568">
  <defs>${paints.map(([gradient]) => gradient).join('')}</defs>
  <g id="tile">${paints.map(([, id]) => `<rect width="826" height="568" fill="url(#${id})"/>`).join('')}</g>
  <use xlink:href="#tile" transform="translate(1652 0) scale(-1 1)"/>
</svg>`;
export const wordmarkRibbon = `data:image/svg+xml,${encodeURIComponent(ribbon)}`;

export const poster = {
  src: medium.src,
  srcset: [small, medium, large].map(image => `${image.src} ${image.width}w`).join(', '),
  sizes: '(max-width: 700px) 100vw, (max-width: 1048px) calc(100vw - 48px), 1000px',
  width: large.width,
  height: large.height,
};

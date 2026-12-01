import { readFileSync } from 'node:fs';
import small from '../assets/hero/studio-480.webp';
import medium from '../assets/hero/studio-960.webp';
import large from '../assets/hero/studio-1800.webp';

// The first gradient is the wordmark's spectrum; the others are white highlights.
const wordmark = readFileSync('public/plozz-wordmark.svg', 'utf8');
const paints = [...wordmark.matchAll(/<linearGradient\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/linearGradient>/g)];
export const spectrum = [...(paints[0]?.[2] ?? '').matchAll(/<stop (?:offset="([\d.]+)" )?stop-color="(#[\da-fA-F]{6})"/g)]
  .map(([, offset, color]) => [Number(offset ?? 0), color] as const);
if (spectrum.length < 2 || paints.length !== 3) throw new Error('Expected the homepage wordmark palette and two highlight gradients');

// Expand the wordmark viewBox about its center to match the 125% x 150% animated background.
const [pastels, glints, wash] = paints.map(([, id]) => `url(#${id})`);
const layer = (fill: string, opacity = 1) =>
  `<rect x="-48" y="178" width="1120" height="696" fill="${fill}" opacity="${opacity}"/>`;
const paint = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-48 178 1120 696">
  <defs>${paints.map(([gradient]) => gradient).join('')}</defs>
  ${layer(pastels)}${layer('white', .26)}${layer(glints)}${layer(wash, .58)}
</svg>`;
export const wordmarkPaint = `data:image/svg+xml,${encodeURIComponent(paint)}`;

export const poster = {
  src: medium.src,
  srcset: [small, medium, large].map(image => `${image.src} ${image.width}w`).join(', '),
  sizes: '(max-width: 700px) 100vw, (max-width: 1048px) calc(100vw - 48px), 1000px',
  width: large.width,
  height: large.height,
};

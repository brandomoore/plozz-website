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

// Extend the original paints beyond all four edges. At 125% x 150%, their
// centered crop keeps the original 826 x 568 artwork's scale.
const [pastels, glints, wash] = paints.map(([, id]) => `url(#${id})`);
const layer = (fill: string, opacity = 1) =>
  `<rect x="-103.25" y="-142" width="1032.5" height="852" fill="${fill}" opacity="${opacity}"/>`;
const paint = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-103.25 -142 1032.5 852">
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

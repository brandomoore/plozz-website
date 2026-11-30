import { readFileSync } from 'node:fs';
import small from '../assets/hero/studio-480.webp';
import medium from '../assets/hero/studio-960.webp';
import large from '../assets/hero/studio-1800.webp';

// The first gradient is the wordmark's spectrum; the others are white highlights.
const wordmark = readFileSync('public/plozz-wordmark.svg', 'utf8');
const gradient = wordmark.match(/<linearGradient\b[^>]*>([\s\S]*?)<\/linearGradient>/)?.[1];
export const spectrum = [...(gradient ?? '').matchAll(/<stop (?:offset="([\d.]+)" )?stop-color="(#[\da-fA-F]{6})"/g)]
  .map(([, offset, color]) => [Number(offset ?? 0), color] as const);
if (spectrum.length < 2) throw new Error('Missing wordmark gradient for the homepage');

export const poster = {
  src: medium.src,
  srcset: [small, medium, large].map(image => `${image.src} ${image.width}w`).join(', '),
  sizes: '(max-width: 700px) 100vw, (max-width: 1048px) calc(100vw - 48px), 1000px',
  width: large.width,
  height: large.height,
};

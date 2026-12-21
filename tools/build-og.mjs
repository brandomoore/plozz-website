#!/usr/bin/env node
/**
 * Builds public/og-image.svg and public/og-image.png — the card every link
 * unfurl shows in Slack, iMessage, X, LinkedIn and Discord.
 *
 * The wordmark, Manrope font and iPad screenshot are embedded for offline export.
 *
 * Usage:  node tools/build-og.mjs [--check]
 *
 * --check re-renders into a temp file and fails if it differs from what is
 * committed, which is how CI can catch a logo change that skipped this script.
 */

import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = join(ROOT, 'public');

const tagline = ['A free, open-source', 'media player for Apple TV,', 'Mac, iPhone and iPad.'];

const escapeXml = (text) => text
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;');

const WIDTH = 1280;
const HEIGHT = 640;

/**
 * Pulls the drawing out of a source SVG so it can be nested inside the card
 * without its own width, height or xmlns fighting the parent document. The
 * viewBox comes back too, because the transform that places it has to know
 * what coordinate space the paths were drawn in.
 */
function extractArtwork(file) {
  const svg = readFileSync(join(PUBLIC, file), 'utf8');
  const viewBox = svg.match(/viewBox="([^"]+)"/)?.[1];
  if (!viewBox) throw new Error(`${file} has no viewBox — cannot place it on the card.`);

  const body = svg
    .replace(/^[\s\S]*?<svg[^>]*>/, '')
    .replace(/<\/svg>\s*$/, '')
    .replace(/<title>[\s\S]*?<\/title>/g, '')
    .trim();

  return { body, viewBox };
}

const wordmark = extractArtwork('plozz-wordmark.svg');
const font = readFileSync(join(PUBLIC, 'fonts/manrope-v20-latin.woff2')).toString('base64');
const ipad = readFileSync(join(ROOT, 'src/assets/hero/ipad-home.webp')).toString('base64');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img">
  <title>Plozz — ${escapeXml(tagline.join(' '))}</title>
  <style>
    @font-face {
      font-family: Manrope;
      font-style: normal;
      font-weight: 200 800;
      src: url(data:font/woff2;base64,${font}) format('woff2');
    }
    text { font-family: Manrope, sans-serif; }
  </style>
  <defs>
    <linearGradient id="slate" x1="0" x2=".28" y1="0" y2="1">
      <stop stop-color="#0c0d0f"/><stop offset=".48" stop-color="#101115"/><stop offset="1" stop-color="#292a30"/>
    </linearGradient>
    <radialGradient id="light" gradientUnits="userSpaceOnUse" cx="1050" cy="410" r="655">
      <stop stop-color="#a8bdc4" stop-opacity=".47"/><stop offset=".49" stop-color="#99adb6" stop-opacity=".26"/><stop offset="1" stop-color="#6b788d" stop-opacity="0"/>
    </radialGradient>
    <filter id="shadow" filterUnits="userSpaceOnUse" x="606" y="-20" width="820" height="900">
      <feGaussianBlur stdDeviation="25"/>
    </filter>
  </defs>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#slate)"/>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#light)"/>
  <rect x="757" y="106" width="667" height="875" rx="40" fill="#06070a" opacity=".62" filter="url(#shadow)"/>
  <image x="770" y="88" width="666" height="868.76" href="data:image/webp;base64,${ipad}"/>
  <svg x="83.5" y="133.5" width="230" height="119.11" viewBox="${wordmark.viewBox}" fill="none">${wordmark.body}</svg>
  <g font-size="44" font-weight="530" letter-spacing="-1.35" fill="#f3f2f4">
    ${tagline.map((line, i) => `<text x="95" y="${434 + i * 53}">${escapeXml(line)}</text>`).join('\n    ')}
  </g>
</svg>
`;

const CHROME = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
].find((path) => {
  try {
    readFileSync(path);
    return true;
  } catch {
    return false;
  }
});

/**
 * Rendered through a browser rather than a standalone rasteriser because the
 * card uses the site's embedded variable WOFF2 font. Browser rendering keeps
 * the typography consistent with the live website.
 */
async function rasterise(svgMarkup, outPng) {
  if (!CHROME) throw new Error('No Chrome, Chromium or Edge found to rasterise the card.');

  const work = mkdtempSync(join(tmpdir(), 'plozz-og-'));
  const profile = join(work, 'profile');
  let browser;
  let exited;
  let launchError;
  let cancelled = false;
  const cancel = () => { cancelled = true; };
  process.once('SIGINT', cancel);
  process.once('SIGTERM', cancel);
  try {
    const page = join(work, 'card.html');
    const image = join(work, 'card.png');
    writeFileSync(
      page,
      `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:#09090b}</style>${svgMarkup}`,
    );
    console.log(`Rendering with an isolated browser profile: ${profile}`);
    browser = spawn(CHROME, [
      '--headless',
      '--disable-gpu',
      '--hide-scrollbars',
      '--mute-audio',
      '--no-first-run',
      '--no-default-browser-check',
      `--user-data-dir=${profile}`,
      '--force-device-scale-factor=1',
      '--virtual-time-budget=2000',
      `--window-size=${WIDTH},${HEIGHT}`,
      `--screenshot=${image}`,
      `file://${page}`,
    ], { stdio: 'ignore' });
    console.log(`Render browser PID ${browser.pid}`);
    exited = new Promise((resolve) => {
      browser.once('exit', resolve);
      browser.once('error', (error) => {
        launchError = error;
        resolve();
      });
    });
    const deadline = Date.now() + 60_000;
    while (Date.now() < deadline) {
      if (cancelled) throw new Error('Card rendering cancelled.');
      if (launchError) throw launchError;
      if (existsSync(image)) {
        const png = readFileSync(image);
        // Chrome can linger after capturing. Wait for a complete PNG, then
        // close only our browser instead of relying on its automatic exit.
        if (png.length > 32 && png.subarray(-8, -4).toString() === 'IEND') {
          if (png.readUInt32BE(16) !== WIDTH || png.readUInt32BE(20) !== HEIGHT) {
            throw new Error('Card rendering produced the wrong dimensions.');
          }
          writeFileSync(outPng, png);
          return;
        }
      }
      if (browser.exitCode !== null || browser.signalCode !== null) {
        throw new Error(`Browser exited before rendering (${browser.exitCode ?? browser.signalCode}).`);
      }
      await delay(100);
    }
    throw new Error('Card rendering timed out after 60 seconds.');
  } finally {
    if (browser?.pid && browser.exitCode === null && browser.signalCode === null) {
      browser.kill('SIGTERM');
      await Promise.race([exited, delay(5_000)]);
      if (browser.exitCode === null && browser.signalCode === null) {
        browser.kill('SIGKILL');
        await exited;
      }
    }
    if (browser?.pid) console.log(`Closed render browser PID ${browser.pid}.`);
    rmSync(work, { recursive: true, force: true });
    process.removeListener('SIGINT', cancel);
    process.removeListener('SIGTERM', cancel);
  }
}

const check = process.argv.includes('--check');

if (check) {
  const work = mkdtempSync(join(tmpdir(), 'plozz-og-check-'));
  try {
    const candidate = join(work, 'og-image.png');
    await rasterise(svg, candidate);
    const svgMatches = readFileSync(join(PUBLIC, 'og-image.svg'), 'utf8') === svg;
    const pngMatches = readFileSync(candidate).equals(readFileSync(join(PUBLIC, 'og-image.png')));
    if (svgMatches && pngMatches) {
      console.log('og-image is up to date.');
    } else {
      console.error('og-image is stale — run `npm run og`.');
      process.exitCode = 1;
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
} else {
  writeFileSync(join(PUBLIC, 'og-image.svg'), svg);
  await rasterise(svg, join(PUBLIC, 'og-image.png'));
  console.log(`Wrote public/og-image.svg and public/og-image.png (${WIDTH}x${HEIGHT}).`);
}

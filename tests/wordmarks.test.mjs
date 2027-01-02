import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { GET } from '../src/studio/ink.svg.ts';
import { inks } from '../src/studio/inks.ts';

test('light exports keep the original lettering on a transparent background with self-contained paints', async () => {
  const original = readFileSync(new URL('../public/plozz-wordmark.svg', import.meta.url), 'utf8');
  const drawings = new Set();
  for (const { id } of inks) {
    const response = await GET({ params: { ink: id } });
    assert.equal(response.headers.get('content-type'), 'image/svg+xml');
    const svg = await response.text();
    assert.equal(svg.match(/<path\b[^>]+>/)?.[0], original.match(/<path\b[^>]+>/)[0], id);
    assert.equal(svg.match(/viewBox="[^"]+"/)?.[0], original.match(/viewBox="[^"]+"/)[0], id);
    assert.doesNotMatch(svg, /<(?:image|rect|script)\b/);
    for (const [, ref] of svg.matchAll(/(?:url\(#|href="#)([\w-]+)/g)) {
      assert(svg.includes(`id="${ref}"`), `${id}: missing ${ref}`);
    }
    assert.notEqual(svg, original);
    drawings.add(svg);
  }
  assert.equal(drawings.size, inks.length);
});

test('an unknown fill is not served as a default or interpolated into the artwork', async () => {
  const response = await GET({ params: { ink: 'missing' } });
  assert.equal(response.status, 404);
});

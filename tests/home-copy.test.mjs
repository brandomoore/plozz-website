import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { homeCopyPlugin } from '../tools/home-copy-plugin.mjs';

test('homepage editor saves local plain text without accepting stale, unknown or cross-origin edits', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'plozz-copy-'));
  t.after(() => rm(dir, { recursive: true }));
  const file = pathToFileURL(join(dir, 'copy.json'));
  await writeFile(file, JSON.stringify({ title: 'Before', body: 'Original' }));
  let handler;
  homeCopyPlugin(file).configureServer({ middlewares: { use: (_, fn) => { handler = fn; } } });
  const server = createServer(handler);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const edit = (body, from = origin) => fetch(`${origin}/__home-copy`, {
    method: 'POST', headers: { origin: from, 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  const change = { key: 'title', before: 'Before', value: 'Films & shows' };
  assert.equal((await edit([change], 'https://example.org')).status, 403);
  assert.equal((await edit([change])).status, 200);
  assert.equal((await edit([change])).status, 200, 'a retried autosave is idempotent');
  const other = { key: 'body', before: 'Original', value: 'Changed' };
  assert.equal((await edit([other, { ...change, value: 'Stale' }])).status, 409);
  assert.equal((await edit([other, { ...change, key: 'notAField' }])).status, 400);
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), { title: 'Films & shows', body: 'Original' });
  assert.equal((await edit([{ key: 'title', before: change.value, value: change.before }])).status, 200);
  assert.equal(JSON.parse(await readFile(file, 'utf8')).title, 'Before', 'undo can save the previous wording');
});

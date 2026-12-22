import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { saveCopy } from '../tools/local-copy-save.mjs';
import { optionalCopyFields, renderSiteCopy, siteDefaults } from '../tools/site-copy.mjs';

test('homepage editor saves local plain text without accepting stale, unknown or cross-origin edits', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'plozz-copy-'));
  t.after(() => rm(dir, { recursive: true }));
  const file = pathToFileURL(join(dir, 'copy.json'));
  await writeFile(file, JSON.stringify({ title: 'Before', body: 'Original' }));
  const origin = 'http://localhost:4321';
  const edit = (body, from = origin, ip = '127.0.0.1') => saveCopy(new Request(`${origin}/__home-copy`, {
    method: 'POST', headers: { origin: from, 'content-type': 'application/json' }, body: JSON.stringify(body),
  }), ip, file);
  const change = { key: 'title', before: 'Before', value: 'Films & shows' };
  assert.equal((await edit([change], 'https://example.org')).status, 403);
  assert.equal((await edit([change], origin, '192.0.2.1')).status, 403);
  assert.equal((await edit([change])).status, 200);
  assert.equal((await edit([change])).status, 200, 'a retried autosave is idempotent');
  const other = { key: 'body', before: 'Original', value: 'Changed' };
  assert.equal((await edit([other, { ...change, value: 'Stale' }])).status, 409);
  assert.equal((await edit([other, { ...change, key: 'notAField' }])).status, 400);
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), { title: 'Films & shows', body: 'Original' });
  assert.equal((await edit([{ key: 'title', before: change.value, value: change.before }])).status, 200);
  assert.equal(JSON.parse(await readFile(file, 'utf8')).title, 'Before', 'undo can save the previous wording');
});

test('a shared menu label saves once and renders in header and footer, not unrelated page text or URLs', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'plozz-site-copy-'));
  t.after(() => rm(dir, { recursive: true }));
  const file = pathToFileURL(join(dir, 'site-copy.json'));
  await writeFile(file, '{}');
  const header = '<header class="site-header"><nav><a href="/features">Features</a></nav></header>';
  const footer = '<footer class="site-footer"><a href="/features">Features</a></footer>';
  const body = '<main><h1>Features</h1></main>';
  const editor = renderSiteCopy(header, '/', {}, true);
  const key = decodeURIComponent(editor.match(/<!--plozz-copy:(.*?)-->/)[1]);
  const save = (before, value, field = key) => saveCopy(new Request('http://localhost/__site-copy', {
    method: 'POST', headers: { origin: 'http://localhost', 'content-type': 'application/json' },
    body: JSON.stringify([{ key: field, before, value }]),
  }), '::1', file, siteDefaults);
  assert.equal((await save('Features', 'Watch & <play>')).status, 200);
  assert.equal((await save('Features', 'Overwritten')).status, 409);
  assert.equal((await save('Features', 'Unknown', 'site:not-rendered')).status, 400);
  const overrides = JSON.parse(await readFile(file, 'utf8'));
  assert.equal(renderSiteCopy(header + body + footer, '/plex/', overrides),
    header.replace('>Features<', '>Watch &amp; &lt;play&gt;<') + body + footer.replace('>Features<', '>Watch &amp; &lt;play&gt;<'));
  assert.equal((await save('Watch & <play>', 'Features')).status, 200);
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), {});
});

test('FAQ edits match the public schema without interpreting markup or changing another page', () => {
  const script = '<script type="application/ld+json">{"@type":"FAQPage","mainEntity":[{"name":"Question","acceptedAnswer":{"text":"Answer"}}]}</script>';
  const html = '<main><div class="faq-list"><details><summary>Question</summary><p>Answer</p></details></div></main>' + script;
  const editor = renderSiteCopy(html, '/formats/', {}, true);
  const key = decodeURIComponent(editor.match(/<p><!--plozz-copy:(.*?)-->/)[1]);
  const value = 'A literal </script> & text';
  const published = renderSiteCopy(html, '/formats', { [key]: value });
  assert.match(published, /<p>A literal &lt;\/script&gt; &amp; text<\/p>/);
  assert.equal(JSON.parse(published.match(/<script[^>]*>(.*?)<\/script>/)[1]).mainEntity[0].acceptedAnswer.text, value);
  assert.equal(renderSiteCopy(html, '/live-tv', { [key]: value }), html);
  assert.doesNotMatch(published, /plozz-copy/);
});

test('the copy editor leaves timed captions and preview controls intact', () => {
  const film = '<div class="film-preview dialogue"><button>Play</button><div class="captions"><span lang="en">Hello</span></div></div>';
  const music = '<div class="music-preview"><span data-time="12">First line</span><button>Play with sound</button></div>';
  const editor = renderSiteCopy(`<main><h1>Dual subtitles</h1>${film}${music}</main>`, '/features/', {}, true);
  assert.match(editor, /<!--plozz-copy:.*?-->Dual subtitles/);
  assert(editor.includes(film));
  assert(editor.includes(music));
});

test('clearing an optional homepage field saves an empty value and can be undone without overwriting newer copy', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'plozz-optional-copy-'));
  t.after(() => rm(dir, { recursive: true }));
  const file = pathToFileURL(join(dir, 'copy.json'));
  await writeFile(file, JSON.stringify({ nightTitle: 'Circadian mode', nightFeatureTitle: 'A quieter screen' }));
  renderSiteCopy('<main><span data-home-copy="nightTitle" data-copy-optional>Circadian mode</span></main>', '/', {}, true);
  const save = (key, before, value) => saveCopy(new Request('http://localhost/__home-copy', {
    method: 'POST', headers: { origin: 'http://localhost', 'content-type': 'application/json' },
    body: JSON.stringify([{ key, before, value }]),
  }), '::1', file, undefined, optionalCopyFields);
  assert.equal((await save('nightTitle', 'Circadian mode', '  ')).status, 200);
  assert.equal((await save('nightTitle', 'Circadian mode', '')).status, 200, 'retrying a removal is idempotent');
  assert.equal((await save('nightFeatureTitle', 'A quieter screen', '')).status, 400);
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), { nightTitle: '', nightFeatureTitle: 'A quieter screen' });
  assert.equal((await save('nightTitle', '', 'Evening mode')).status, 200);
  assert.equal((await save('nightTitle', '', 'Stale label')).status, 409);
});

test('removed page labels have no production wrapper and start hidden in local markup', () => {
  const label = '<p class="page-hero-eyebrow">Apple &amp; TV</p>';
  const html = `<main>${label}<h1>Library</h1></main>`;
  const view = renderSiteCopy(html, '/features', {}, true);
  const key = view.match(/data-home-copy="([^"]+)"/)[1];
  assert(optionalCopyFields.has(key));
  assert.equal(renderSiteCopy(html, '/features', { [key]: '' }), '<main><h1>Library</h1></main>');
  assert.match(renderSiteCopy(html, '/features', { [key]: '' }, true), /data-copy-optional="Apple &amp; TV" hidden><\/p>/);
  assert.equal(renderSiteCopy(html, '/features', { [key]: 'TV & film' }), html.replace('Apple &amp; TV', 'TV &amp; film'));
});

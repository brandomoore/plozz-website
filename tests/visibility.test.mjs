import assert from 'node:assert/strict';
import { test } from 'node:test';
import robotsParser from 'robots-parser';
import { aiSheet, aiVisibility, compare, githubSearch, inspect, observations, searchConsole, searchConsoleAPI, sheet, summarize } from '../tools/visibility.mjs';

const query = 'free open source jellyfin client for apple tv';
const header = sheet().split('\n')[0];
const capture = (engine, order, evidence, citations = '') =>
  `${engine},${query},2026-10-10,US-en,${order},"${evidence}",${citations}`;

test('blank worksheet covers the full neutral query matrix without implying any rank', () => {
  const lines = sheet().split('\n').slice(1);
  assert.equal(new Set(lines).size, 64);
  assert.equal(new Set(lines.map(line => line.split(',')[1])).size, 16);
  assert.equal(lines.filter(line => line.includes(' client for mac,')).length, 16);
  assert.doesNotMatch(sheet(), /plozz/i);
  assert.deepEqual(observations(sheet()), []);
  assert(summarize([]).every(s => s.samples === 0 && s.first === null));
});

test('GitHub discovery uses neutral device names and counts only the exact app repository', () => {
  const results = githubSearch(query => {
    assert.doesNotMatch(query, /plozz/i);
    const repositories = ['another/Plozz', 'brandomoore/plozz-website'];
    if (query.startsWith('jellyfin "apple tv" ')) repositories.push('brandomoore/Plozz');
    return { incomplete_results: false, total_count: repositories.length, repositories };
  });
  assert.equal(new Set(results.map(row => row.query)).size, 16);
  assert(results.some(row => row.query.startsWith('silo mac ') && row.device === 'Mac'));
  assert.deepEqual(results.filter(row => row.rank).map(row => row.rank), [3]);
  assert(results.some(row => row.query.startsWith('plex iphone ') && row.rank === null && row.depth === 2));
  assert.throws(() => githubSearch(() => ({ incomplete_results: true, total_count: 0, repositories: [] })), /Incomplete/);
});

test('rank, unordered mention, citation and observed absence are independent', () => {
  const samples = observations([
    header,
    capture('ChatGPT', 'Other|Plozz Player', 'First Other, then Plozz Player.'),
    capture('Gemini', 'unranked', 'Plozz and Other are options.'),
    capture('Claude', 'none', 'See https://plozz.app/', 'https://plozz.app/'),
    capture('ChatGPT', 'Other', 'Other.').replace('US-en', 'UK-en'),
    capture('Gemini', 'Plozz', 'Try Plozz.').replace('US-en', 'UK-en'),
  ].join('\n'));
  assert.deepEqual(samples.map(s => [s.rank, s.mentioned, s.cited]), [
    [2, true, false], [null, true, false], [null, false, true], [null, false, false], [1, true, false],
  ]);
  assert.equal(summarize(samples).find(s => s.engine === 'Gemini').first, 1);
  assert.equal(summarize(samples).find(s => s.engine === 'ChatGPT').top3, 1);
});

test('AI pilot repeats neutral prompts without counting blanks or mixing contexts and ranks', () => {
  assert.doesNotMatch(aiSheet(), /plozz/i);
  assert.deepEqual(observations(aiSheet()), []);
  const [columns, ...lines] = aiSheet().split('\n');
  const trials = lines.filter(s => s.startsWith('Gemini,') && s.includes('remuxes'));
  const answers = ['unranked:Plozz|Other,Plozz and Other both fit,', 'none,Plozz is not a fit,https://plozz.app/',
    'unranked,Plozz appears in the text,'];
  const recorded = trials.map((s, i) => s.replace(',,,,,,', `,2026-12-16,US-en,${answers[i]},`));
  const input = [columns, ...recorded, recorded[0].replace('US-en', 'UK-en')].join('\n');
  const samples = observations(input);
  assert(samples.every(s => s.first === null && s.rank === null));
  assert.deepEqual(aiVisibility(samples).map(s => [s.samples, s.scored, s.recommendationRate, s.mentions, s.citations]),
    [[3, 2, 0.5, 3, 1], [1, 1, 1, 1, 0]]);
  assert.equal(aiVisibility([samples[2]])[0].recommendationRate, null);
  const diff = compare({ pages: [], observations: samples }, { pages: [],
    observations: observations(input.replaceAll('12-16', '12-17')) });
  assert.deepEqual(diff.observations.map(s => s.beforeRecommended), [true, false, null, true]);
  assert.throws(() => observations(input.replace('unranked:Plozz|Other', 'unranked:')), /Invalid ordered/);
  assert.throws(() => observations(input.replace('Plozz and Other both fit', 'Only Other fits')), /evidence/);
  assert.throws(() => observations(input + '\n' + recorded[1]), /Duplicate/);
});

test('Google matches exact app identities and separates the site from other listings', () => {
  const urls = ['https://plozz.app.example.org', 'https://github.com/brandomoore/plozz-website',
    'https://apps.apple.com/us/app/plozz-player/id6782668147?l=en', 'https://plozz.app/jellyfin/'];
  const [sample] = observations(`${header}\n${capture('Google', urls.join('|'), 'Organic results screenshot')}`);
  assert.equal(sample.rank, 3);
  assert.equal(sample.siteRank, 4);
  assert.equal(sample.depth, 4);
});

test('incomplete or contradictory observations fail rather than fabricating a result', () => {
  const good = capture('Gemini', 'Plozz', 'Try Plozz.');
  for (const row of [good.replace('10-10', '02-30'), good.replace('Try Plozz.', 'Other'),
    good.replace('Try Plozz.', ''), good.replace('Plozz,', 'Other||Plozz,'), `${good}\n${good}`,
    capture('Google', 'none', 'No capture')]) {
    assert.throws(() => observations(`${header}\n${row}`));
  }
});

test('Search Console weights positions by impressions, keeps adjacent terms and excludes brand searches', () => {
  const rows = searchConsole(`\uFEFFTop queries,Clicks,Impressions,CTR,Position
${query},4,"1,000",0.4%,2
${query.replace('open source', 'open-source')},6,500,1.2%,8
"plex player, ipad",1,10,10%,11
plozz for jellyfin,5,20,25%,1
complex,1,10,10%,6`);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0], { query, exact: true, clicks: 10, impressions: 1500, ctr: 10 / 1500, avgPosition: 4 });
  assert.equal(rows[1].exact, false);
  assert.throws(() => searchConsole(`Top queries,Clicks,Impressions,Position\n${query},1,0,4`));
  assert.throws(() => searchConsole('Pages,Clicks,Impressions,Position'));
});

test('Search Console API requests web queries for the specified period without exposing unrelated rows', async t => {
  const old = process.env.GSC_ACCESS_TOKEN;
  process.env.GSC_ACCESS_TOKEN = 'test-only';
  t.after(() => {
    if (old === undefined) delete process.env.GSC_ACCESS_TOKEN;
    else process.env.GSC_ACCESS_TOKEN = old;
  });
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(new URL(url).origin, 'https://www.googleapis.com');
    const body = JSON.parse(options.body);
    assert.equal(body.type, 'web');
    assert.equal(body.endDate, '2026-10-10');
    assert.deepEqual(body.dimensions, ['query']);
    return Response.json({ rows: [{ keys: [query], impressions: 2, clicks: 1, position: 3.5 },
      { keys: ['unrelated'], impressions: 3, clicks: 2, position: 1 }] });
  });
  await assert.rejects(searchConsoleAPI('2026-10-11:2026-10-10'));
  const rows = await searchConsoleAPI('2026-10-01:2026-10-10');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].avgPosition, 3.5);
});

test('only earlier observations from the same context and depth are comparable', () => {
  const baseline = { pages: [], observations: observations(`${header}\n${capture('ChatGPT', 'Other', 'Other')}`) };
  const sample = baseline.observations[0];
  const now = { ...sample, date: '2026-10-11', rank: 1 };
  const diff = compare(baseline, { pages: [], observations: [sample, now, { ...now, context: 'UK' }, { ...now, depth: 8 }] });
  assert.deepEqual(diff.observations.map(row => [row.before, row.after]), [[null, 1]]);
  assert.deepEqual(diff.positions, []);
});

test('closing copy and hidden text cannot answer the intro; report crawler and response restrictions', () => {
  const identity = 'Plozz is a free, open-source Jellyfin client for Apple TV, iPhone and iPad';
  const page = inspect({ server: 'Jellyfin', sitemap: new Set(), homepageLinks: [],
    robots: robotsParser('https://plozz.app/robots.txt', 'User-agent: OAI-SearchBot\nUser-agent: Claude-User\nUser-agent: Google-Extended\nDisallow: /jellyfin/'),
    html: `<main><section class="page-hero"><h1>Jellyfin</h1><span hidden>${identity}</span>
      <script>${identity}</script></section><section>${identity}</section></main>`, headers: 'noindex' });
  assert(page.missing.some(gap => gap.startsWith('introduction:')));
  assert(page.missing.includes('OAI-SearchBot robots.txt access'));
  assert(page.missing.includes('Claude-User robots.txt access'));
  assert.equal(page.googleExtended, false);
  assert(!page.missing.some(gap => gap.startsWith('Google')));
  assert(page.missing.some(gap => gap.includes('noindex')));
  assert.deepEqual(page.deviceGaps, ['Apple TV', 'iPhone', 'iPad', 'Mac']);
});

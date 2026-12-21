import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { model, parseRun, prompts, survey, weekOf } from '../tools/visibility/survey.mjs';
import { baselineRows, dashboard, summary } from '../tools/visibility/dashboard.mjs';
import { downloadTotals } from '../tools/visibility/signals.mjs';

const url = 'https://plozz.app/mac/';
function capture(answer, recommended, citations = [url]) {
  const content = JSON.stringify({ search_result_groups: [{ items: [{ url, title: 'A & B' }] }] });
  return [
    { type: 'tool.execution_start', data: { toolName: 'web_search', toolCallId: 'a' } },
    { type: 'tool.execution_complete', data: { success: true, result: { content }, toolCallId: 'a' } },
    { type: 'assistant.message', data: { model, content: JSON.stringify({ answer, recommended, citations }) } },
    { type: 'result', exitCode: 0 },
  ].map(row => JSON.stringify(row)).join('\n');
}

test('web survey checks search provenance and separates mentions, citations and recommendations', () => {
  const sample = parseRun(capture('Plozz is not a fit. Use VLC.', ['VLC'], [url, 'https://invented.invalid/']));
  assert.equal(sample.rank, null);
  assert(sample.mentioned && sample.cited);
  assert.deepEqual(sample.sources.map(s => s.url), [url]);
  assert.throws(() => parseRun(capture('Use VLC.', ['Plozz'])), /missing from answer/);
  assert.throws(() => parseRun(capture('Use VLC.', ['VLC'], ['https://invented.invalid/'])), /matching web citations/);
  assert.throws(() => parseRun(capture('Use VLC.', ['VLC']).replace('web_search', 'other')), /No web search/);
});

test('weekly metrics exclude failures and research, match trials and escape third-party text', () => {
  const win = { ...prompts[0], trial: 1, ...parseRun(capture('Try Plozz. <script>bad()</script>', ['Plozz Player'])) };
  const miss = { ...prompts[0], trial: 1, ...parseRun(capture('VLC.', ['VLC media player', 'VLC'])) };
  const report = { week: '2026-12-21', context: 'a', samples: [win, { ...miss, trial: 2 },
    { ...prompts[2], error: 'Unavailable' }, { ...win, research: true }] };
  const before = { week: '2026-12-14', context: 'a', samples: [miss] };
  const s = summary(report, before);
  assert.deepEqual([s.recommended, s.scored, s.failed, s.cited], [1, 2, 1, 2]);
  assert.equal(s.competitors.find(c => c.name === 'VLC').total, 1);
  assert.equal(s.matched.before.recommended, 0);
  assert.equal(s.matched.after.scored, 1);
  assert.equal(summary(report, { ...before, context: 'b' }).matched, null);
  const html = dashboard(report.week, s, [report], null, []);
  assert(!html.includes('<script>'));
  assert(html.includes('&lt;script&gt;'));
  assert.throws(() => dashboard(report.week, s, [report], null, [], [{ source: 'javascript:alert(1)' }]));
});

test('weekly retries reuse successes without mixing the discovery searches into the panel', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'weekly-test-'));
  t.after(() => rm(dir, { recursive: true }));
  const week = weekOf('2026-12-27T23:59:00Z');
  assert.equal(week, '2026-12-21');
  const sample = parseRun(capture('Try VLC.', ['VLC']));
  const first = await survey(dir, week, 1, async query => {
    if (query === prompts[3].query) throw new Error('temporary');
    return sample;
  });
  assert.equal(summary(first).scored, prompts.length - 1);
  const calls = [];
  const retry = await survey(dir, week, 1, async q => { calls.push(q); return sample; });
  assert.deepEqual(calls, [prompts[3].query]);
  assert.equal(summary(retry).scored, prompts.length);
  assert(!prompts.some(p => /plozz/i.test(p.query)));
});

test('Supereo missing answer is not a negative or part of the denominator', () => {
  const csv = ['ID,Prompt,ChatGPT,Gemini,Google AI Mode,AI Overviews,Recommendations,Answers,Month', ...prompts.slice(0, 20).map(p =>
    `${p.id},"${p.query}",No,Yes,No,${p.id === 12 ? 'No answer' : 'No'},1,4,2026-12`)].join('\n');
  assert.equal(baselineRows(csv)[3].scored, 19);
  assert.throws(() => baselineRows(csv.replace(prompts[0].query, 'other')));
});

test('Apple aggregates only first-time downloads across segments for this app', () => {
  const header = 'Date\tApp Apple Identifier\tDownload Type\tCounts\tSource Type\tCampaign\n';
  const row = '2026-12-07\t6782668147\tFirst-time Download\t6\tWeb Referrer\tnas';
  const a = downloadTotals([header + row, header + row + '\n' + row.replace('First-time Download', 'Redownload')]);
  assert.deepEqual(a, [{ date: '2026-12-07', first: 12, sources: { 'Web Referrer': 12 }, campaigns: { nas: 12 } }]);
  assert.throws(() => downloadTotals([header + row.replace('6782668147', '123')]));
});

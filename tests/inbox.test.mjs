import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bugItem, conversation, copilotLink, isBug, issuePrompt, message, move, priorities, ranked } from '../shared/bug-queue.mjs';
import { discussion, feedbackPage } from '../worker/feedback.js';

const at = '2026-12-01T00:00:00Z';
const bot = { login: 'github-actions', __typename: 'Bot' };
const user = { login: 'reporter', __typename: 'User' };
const issue = {
  number: 42, state: 'OPEN', title: '[Bug]: Navigation', author: user, createdAt: at, updatedAt: at,
  body: '### What went wrong?\n\nA tab is missing', labels: { nodes: [] }, comments: { nodes: [] },
};
const reply = {
  author: bot, databaseId: 90, updatedAt: '2026-12-02T01:10:00Z',
  body: `<!-- plozz-discord {"kind":"reply","message":"1577491995033600000","thread":"1556500000000000001"} -->
<!-- plozz-discord-content:start -->
[Discord reply](https://discord.com/channels/123/456/789):

Still missing
<!-- plozz-discord-content:end -->`,
};
const record = {
  issue_number: 42, schema_version: 3, checked_at: at, checked_sha: 'a'.repeat(40),
  next_action: 'Trace the tab', proposed_change: 'Keep the destination', regression_check: 'Revisit More',
};
const assessment = data => ({
  author: bot, databaseId: 91, updatedAt: '2026-12-02T01:12:00Z',
  body: `Structured data:\n\n\`\`\`json\n${JSON.stringify(data)}\n\`\`\`\n<!-- gh-aw-workflow-call-id: brandomoore/Plozz/issue-triage -->`,
});

test('trusted mirrors count as feedback, human copies stay GitHub, automation never bumps a thread', () => {
  const item = conversation({ ...issue, state: 'CLOSED', comments: { nodes: [reply, assessment(record)] } });
  assert.equal(item.latest.text, 'Still missing');
  assert.match(item.latest.url, /\/1527028230106906704\/1556500000000000001\/1577491995033600000$/);
  assert.equal(message({ ...reply, author: user }, 42).source, 'GitHub');
  assert.equal(message({ ...reply, body: reply.body.replace('reply', 'votes') }, 42), null);
  assert.equal(item.bug, false);
  assert.equal(priorities([item], {}, Date.parse(item.latest.at))[0].reason, 'New feedback');
  assert.deepEqual(priorities([item], { 42: item.latest.at }, Date.parse(item.latest.at)), []);
  assert.equal(conversation(issue).latest.text, 'A tab is missing');
});

test('bulk mirror edits and feedback predating closure do not reopen the attention queue', () => {
  const later = '2026-12-16T00:00:00Z';
  const item = conversation({ ...issue, state: 'CLOSED', closedAt: '2026-12-03T00:00:00Z',
    comments: { nodes: [{ ...reply, updatedAt: later }] } });
  assert.equal(item.latest.at, reply.updatedAt);
  assert.deepEqual(priorities([item], {}, Date.parse(later)), []);
  assert.deepEqual(priorities([item], {}, Date.parse(item.closedAt)), []);
  assert.equal(priorities([{ ...item, closedAt: at }], {}, Date.parse(item.closedAt))[0].reason, 'New feedback');
});

test('the full reader distinguishes the assessment from reports and validates provenance and issue identity', async () => {
  const read = (...nodes) => discussion(async () => ({ issue: { ...issue, comments: { nodes, pageInfo: {} } } }), 42);
  const result = await read(assessment(record), reply);
  assert.equal(result.brief.change, record.proposed_change);
  assert.equal(result.brief.check, record.regression_check);
  assert.deepEqual(result.messages.map(m => m.source), ['Discord', 'GitHub']);
  for (const fake of [{ ...assessment(record), author: user }, assessment({ ...record, issue_number: 43 }),
    assessment({ ...record, checked_sha: 'main' }), { ...assessment(record), body: reply.body + assessment(record).body }]) {
    assert.equal((await read(fake)).brief, null);
  }
  assert.equal((await read(assessment(record), assessment(record))).brief, null);
});

test('waiting issues resurface for evidence received after the assessment, not the original report', async () => {
  const read = async nodes => {
    const result = await feedbackPage(async () => ({ issues: { nodes: [{ ...issue,
      labels: { nodes: [{ name: 'triage: verify' }, { name: 'severity: blocking' }] },
      comments: { nodes, pageInfo: {} },
    }], pageInfo: {} } }), null, false);
    return priorities(result.items, {}, Date.parse(reply.updatedAt))[0].reason;
  };
  assert.equal(await read([assessment(record)]), 'Verify');
  assert.equal(await read([assessment(record), reply]), 'New feedback');
});

test('automated chatter does not bury feedback beyond the issue page preview', async () => {
  const page = await feedbackPage(async (_, variables) => {
    if (variables.count) return { issues: { nodes: [{ ...issue, comments: {
      nodes: [assessment(record)], pageInfo: { hasNextPage: true },
    } }], pageInfo: { hasNextPage: true, endCursor: 'cursor' } } };
    return { issue: { ...issue, comments: variables.after
      ? { nodes: [assessment(record)], pageInfo: {} }
      : { nodes: [reply], pageInfo: { hasNextPage: true, endCursor: 'next' } } } };
  }, null, true);
  assert.equal(page.cursor, 'cursor');
  assert.equal(page.items[0].latest.source, 'Discord');
  await assert.rejects(discussion(async () => ({ issue: null }), 42));
});

test('title fallback respects explicit classifications and conflicting labels are not guessed', () => {
  const base = { ...issue, labels: [], state: 'open' };
  assert.ok(isBug(base));
  for (const other of [{ type: { name: 'Feature' } }, { pull_request: {} }, { state: 'closed' },
    ...['enhancement', 'duplicate', 'invalid'].map(name => ({ labels: [{ name }] }))]) {
    assert.equal(isBug({ ...base, ...other }), false);
  }
  assert.ok(bugItem({ ...base, labels: [{ name: 'severity: major' }, { name: 'severity: normal' }] }).conflict);
});

test('rank changes preserve automatic severity, overrides restore it, waiting work stays separate', () => {
  const bug = (number, severity, triage = '') => ({
    number, severity, automatic: severity, severity_override: null, bug: true, triage,
  });
  const bugs = ranked([bug(1, 'major'), bug(2, 'major'), bug(3, 'blocking', 'verify'), bug(4, 'unassessed')], [1, 2]);
  const moved = move(bugs, 2, null, 1);
  assert.deepEqual(moved.map(b => b.number), [3, 2, 1, 4]);
  assert.equal(moved[1].severity_override, null);
  const promoted = move(moved, 2, 'blocking', 3);
  assert.equal(promoted[0].automatic, 'major');
  assert.deepEqual(move(promoted, 2, null, 1), moved);
  assert.deepEqual(priorities(moved, {}, Date.now()).map(b => b.number), [2, 1, 4, 3]);
});

test('copy prompt uses only the selected issue reference and quoted subject', () => {
  const item = conversation({ ...issue, title: '[Bug]: Missing "More"\n\u202Etab', comments: { nodes: [reply] } });
  assert.equal(issuePrompt(item),
    'Investigate brandomoore/Plozz#42: "Missing \\"More\\" tab". Read the thread, then fix and verify if actionable.');
  assert.throws(() => issuePrompt({ ...item, number: '42 and 43' }));
});

test('Copilot opens directly with an interactive, issue-only handoff and no web redirect', () => {
  const target = new URL(copilotLink(42));
  assert.equal(target.protocol + '//' + target.host + target.pathname, 'ghapp://session/new');
  assert.equal(target.searchParams.get('repo'), 'brandomoore/Plozz');
  assert.equal(target.searchParams.get('mode'), 'interactive');
  assert.match(target.searchParams.get('prompt'), /Plozz\/issues\/42 .*Automation details/);
  assert.throws(() => copilotLink('42&prompt=anything'));
});

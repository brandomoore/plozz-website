import { conversation, message } from '../shared/bug-queue.mjs';
import { REPOSITORY } from '../shared/roadmap.mjs';

const fields = `body createdAt updatedAt author { login __typename }`;
const list = `query Feedback($after: String, $count: Int!) {
  repository(owner:"brandomoore", name:"Plozz") {
    issues(first:$count, after:$after, orderBy:{field:UPDATED_AT,direction:DESC}) {
      pageInfo { hasNextPage endCursor }
      nodes {
        number title state closedAt lastEditedAt ${fields}
        issueType { name } labels(first:100) { nodes { name } }
        comments(first:20, orderBy:{field:UPDATED_AT,direction:DESC}) {
          pageInfo { hasNextPage }
          nodes { databaseId ${fields} }
        }
      }
    }
  }
}`;
const thread = `query Conversation($number: Int!, $after: String) {
  repository(owner:"brandomoore", name:"Plozz") {
    issue(number:$number) {
      number lastEditedAt ${fields}
      comments(first:100, after:$after) {
        pageInfo { hasNextPage endCursor }
        nodes { databaseId ${fields} }
      }
    }
  }
}`;

export async function feedbackPage(query, after, incremental) {
  const result = await query(list, { after, count: incremental ? 20 : 100 });
  const { nodes, pageInfo } = result.issues;
  if (pageInfo.hasNextPage && !pageInfo.endCursor) throw new Error('Missing issue cursor');
  for (const issue of nodes) {
    // Imported messages can predate their GitHub mirrors. An unseen comment
    // could still be newer than the best source timestamp on this page.
    if (issue.comments.pageInfo.hasNextPage &&
        !issue.comments.nodes.some(entry => message(entry, issue.number)?.at >= issue.comments.nodes.at(-1).updatedAt)) {
      issue.comments.nodes = (await comments(query, issue.number)).slice(1);
    }
  }
  return {
    items: nodes.map(issue => {
      const item = conversation(issue);
      if (item && ['verify', 'needs evidence'].includes(item.triage)) {
        item.checkedAt = briefFor(issue.comments.nodes, issue.number)?.at;
      }
      return item;
    }).filter(Boolean),
    cursor: pageInfo.hasNextPage ? pageInfo.endCursor : null,
    newest: nodes[0]?.updatedAt,
    oldest: nodes.at(-1)?.updatedAt,
  };
}

async function comments(query, number) {
  const entries = [];
  let after = null;
  for (let page = 0; page < 20; page++) {
    const { issue } = await query(thread, { number, after });
    if (!issue || issue.number !== number) throw new Error('Issue unavailable');
    if (!page) entries.push(issue);
    entries.push(...issue.comments.nodes);
    if (!issue.comments.pageInfo.hasNextPage) return entries;
    after = issue.comments.pageInfo.endCursor;
    if (!after) throw new Error('Missing comment cursor');
  }
  throw new Error('Conversation exceeds the page budget');
}

function assessment(entry, number) {
  if (!entry.databaseId || entry.author?.__typename !== 'Bot' || entry.author.login !== 'github-actions' ||
      entry.body.startsWith('<!-- plozz-discord ') ||
      !entry.body.includes(`<!-- gh-aw-workflow-call-id: ${REPOSITORY}/issue-triage -->`)) return null;
  const records = [...entry.body.matchAll(/^Structured data:\s*\n```json\n([\s\S]*?)\n```/gm)];
  if (records.length !== 1) return null;
  let data;
  try { data = JSON.parse(records[0][1]); }
  catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
  if (data?.issue_number !== number || ![1, 2, 3].includes(data.schema_version) ||
      !/^[a-f0-9]{40}$/.test(data.checked_sha) || !Number.isFinite(Date.parse(data.checked_at)) ||
      typeof data.next_action !== 'string' || !data.next_action.trim()) return null;
  const text = value => typeof value === 'string' ? value.trim().slice(0, 600) : '';
  return {
    at: data.checked_at, sha: data.checked_sha,
    url: `https://github.com/${REPOSITORY}/issues/${number}#issuecomment-${entry.databaseId}`,
    hypothesis: text(data.hypothesis), change: text(data.proposed_change),
    check: text(data.regression_check), next: text(data.next_action), impact: text(data.severity_reason),
  };
}

function briefFor(entries, number) {
  const records = entries.map(entry => assessment(entry, number)).filter(Boolean);
  return records.length === 1 ? records[0] : null;
}

export async function discussion(query, number) {
  const entries = await comments(query, number);
  const messages = entries.map(entry => message(entry, number)).filter(Boolean)
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  return { messages, brief: briefFor(entries, number) };
}

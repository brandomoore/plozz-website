import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { parse as csv } from 'csv-parse/sync';
import { parse } from 'parse5';
import robotsParser from 'robots-parser';

const site = 'https://plozz.app';
const servers = ['Jellyfin', 'Plex', 'Emby', 'Silo'];
const devices = ['Apple TV', 'iPhone', 'iPad', 'Mac'];
const engines = ['Google', 'ChatGPT', 'Gemini', 'Claude'];
const bots = ['Googlebot', 'Bingbot', 'OAI-SearchBot', 'Claude-SearchBot'];
export const aiPrompts = [
  'free open source jellyfin client for apple tv',
  'What free Jellyfin player would you use for 4K MKV remuxes on Apple TV?',
  'What iPhone app lets me download movies from my Plex server to watch offline on a flight?',
  'Which Apple TV app can browse my Emby movies and shows by folder?',
  'What iPad player works with Silo without Jellyfin compatibility mode?',
  'Which Apple TV app combines Plex and Jellyfin libraries with SMB shares and IPTV?',
];
const normalize = s => s.toLowerCase().replace(/[\s-]+/g, ' ').trim();
const queries = servers.flatMap(server => devices.map(device => ({
  server, device, query: normalize(`free open source ${server} client for ${device}`),
})));

const attr = (node, name) => node?.attrs?.find(a => a.name === name)?.value;
function hidden(node) {
  return !node || ['script', 'style', 'template', 'svg', 'noscript'].includes(node.tagName) ||
    attr(node, 'hidden') !== undefined || attr(node, 'aria-hidden') === 'true' ||
    attr(node, 'class')?.split(/\s+/).includes('sr-only');
}

function elements(node, tag) {
  if (hidden(node)) return [];
  return [...(node.tagName === tag ? [node] : []), ...(node.childNodes ?? []).flatMap(n => elements(n, tag))];
}

function visibleText(node) {
  if (hidden(node)) return '';
  return node.value ?? (node.childNodes ?? []).map(visibleText).join(' ').replace(/\s+/g, ' ').trim();
}

function links(root) {
  return elements(root, 'a').filter(a => attr(a, 'href') &&
    (visibleText(a) || elements(a, 'img').some(img => attr(img, 'alt')?.trim())))
    .map(a => new URL(attr(a, 'href'), site).href);
}

export function inspect({ server, html, headers = '', robots, sitemap, homepageLinks }) {
  const url = `${site}/${server.toLowerCase()}/`;
  const page = parse(html);
  const main = elements(page, 'main')[0];
  const title = visibleText(elements(page, 'title')[0]);
  const meta = elements(page, 'meta');
  const description = attr(meta.find(n => attr(n, 'name') === 'description'), 'content') ?? '';
  const directives = meta.filter(n => ['robots', ...bots.map(b => b.toLowerCase())].includes(attr(n, 'name')?.toLowerCase()))
    .map(n => attr(n, 'content')).concat(headers).join(', ');
  const hero = elements(main, 'section').find(n => attr(n, 'class')?.split(/\s+/).includes('page-hero'));
  const intro = visibleText(hero);
  const bodyLinks = links(main);
  const missing = [];
  if (!sitemap.has(url)) missing.push('sitemap entry');
  if (!homepageLinks.includes(url)) missing.push('direct homepage link to canonical URL');
  for (const bot of [...bots, 'Claude-User']) if (!robots.isAllowed(url, bot)) missing.push(`${bot} robots.txt access`);
  // Google-Extended controls non-Search grounding and training together, not Google Search ranking.
  const googleExtended = robots.isAllowed(url, 'Google-Extended');
  if (/\b(noindex|none|nosnippet)\b|max-snippet:\s*0\b/i.test(directives)) missing.push(`index/snippet access (${directives})`);
  const canonical = elements(page, 'link').filter(n => attr(n, 'rel') === 'canonical');
  if (canonical.length !== 1 || attr(canonical[0], 'href') !== url) missing.push('self-canonical URL');
  if (!title.includes(`${server} client`)) missing.push('server client title');
  if (!elements(main, 'h1').some(n => visibleText(n).includes(server))) missing.push('server heading');
  if (!links(page).includes('https://github.com/brandomoore/Plozz')) missing.push('source link');
  if (!bodyLinks.some(h => h.startsWith('https://apps.apple.com/') && h.endsWith('/id6782668147'))) missing.push('install link');
  if (!bodyLinks.some(h => h.startsWith('https://docs.plozz.app/servers/'))) missing.push('setup guide');
  const identity = ['Plozz', 'free', 'open source', `${server} client`];
  for (const [label, text] of [['description', description], ['introduction', intro]]) {
    const absent = identity.filter(word => !new RegExp(`\\b${word}\\b`, 'i').test(normalize(text)));
    if (absent.length) missing.push(`${label}: ${absent.join(', ')}`);
  }
  const deviceGaps = devices.filter(device => !intro.includes(device) || !title.includes(device));
  return { url, title, description, intro, missing, deviceGaps, googleExtended };
}

export async function request(url, options = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, { ...options, signal: AbortSignal.timeout(20000), redirect: 'error' });
      if (response.ok) return response;
      const error = new Error(`${new URL(url).hostname}: HTTP ${response.status}`);
      error.status = response.status;
      throw error;
    } catch (error) {
      if (attempt >= 2 || (error.status && error.status < 500)) throw error;
      await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
    }
  }
}

export async function audit(live) {
  async function load(path) {
    if (!live) return { html: await readFile(`dist${path}${path.endsWith('/') ? 'index.html' : ''}`, 'utf8') };
    const response = await request(site + path);
    return { html: await response.text(), headers: response.headers.get('x-robots-tag') ?? '' };
  }
  const [policy, index, map, home] = await Promise.all(
    ['/robots.txt', '/sitemap-index.xml', '/sitemap-0.xml', '/'].map(load));
  const robots = robotsParser(`${site}/robots.txt`, policy.html);
  const locations = xml => new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].trim()));
  const discoverable = robots.getSitemaps().includes(`${site}/sitemap-index.xml`) &&
    locations(index.html).has(`${site}/sitemap-0.xml`);
  const sitemap = discoverable ? locations(map.html) : new Set();
  const homepageLinks = links(elements(parse(home.html), 'main')[0]);
  return Promise.all(servers.map(async server => inspect({
    server, ...await load(`/${server.toLowerCase()}/`), robots, sitemap, homepageLinks,
  })));
}

function rows(text, required) {
  const [header, ...records] = csv(text, { bom: true, skip_empty_lines: true, trim: true });
  if (!header || required.some(key => !header.includes(key))) throw new Error(`Expected columns: ${required.join(', ')}`);
  return records.map(values => Object.fromEntries(header.map((key, i) => [key, values[i]])));
}

function metrics(records) {
  const groups = new Map();
  for (const { query: term, clicks, impressions, position } of records) {
    const query = normalize(term);
    if (/\bplozz\b/.test(query) || !servers.some(s => new RegExp(`\\b${s}\\b`, 'i').test(query))) continue;
    if (!Number.isInteger(clicks) || !Number.isInteger(impressions) || clicks < 0 ||
        impressions < 1 || clicks > impressions || !Number.isFinite(position) || position < 1)
      throw new Error(`Invalid Search Console metrics for ${query}`);
    const group = groups.get(query) ?? { query, exact: queries.some(q => q.query === query),
      clicks: 0, impressions: 0, weighted: 0 };
    group.clicks += clicks;
    group.impressions += impressions;
    group.weighted += position * impressions;
    groups.set(query, group);
  }
  return [...groups.values()].map(({ weighted, ...group }) => ({
    ...group, ctr: group.clicks / group.impressions, avgPosition: weighted / group.impressions,
  })).sort((a, b) => b.impressions - a.impressions);
}

export function searchConsole(text) {
  const count = value => /^(?:\d+|\d{1,3}(,\d{3})+)$/.test(value) ? Number(value.replaceAll(',', '')) : NaN;
  return metrics(rows(text, ['Top queries', 'Clicks', 'Impressions', 'Position']).map(row => ({
    query: row['Top queries'], clicks: count(row.Clicks), impressions: count(row.Impressions),
    position: Number(row.Position),
  })));
}

function isDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value;
}

export async function searchConsoleAPI(range) {
  const [startDate, endDate, ...extra] = range.split(':');
  if (extra.length || !isDate(startDate) || !isDate(endDate) || endDate < startDate)
    throw new Error('Expected --gsc-api YYYY-MM-DD:YYYY-MM-DD (inclusive, Pacific time)');
  if (!process.env.GSC_ACCESS_TOKEN) throw new Error('Set GSC_ACCESS_TOKEN locally or use --gsc Queries.csv');
  const property = process.env.GSC_PROPERTY ?? 'sc-domain:plozz.app';
  const url = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(property)}/searchAnalytics/query`;
  const response = await request(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.GSC_ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ startDate, endDate, dimensions: ['query'], type: 'web', rowLimit: 25000,
      dimensionFilterGroups: [{ filters: [{ dimension: 'query', operator: 'includingRegex',
        expression: servers.join('|').toLowerCase() }] }] }),
  });
  const data = await response.json();
  return metrics((data.rows ?? []).map(row => ({ ...row, query: row.keys[0] })));
}

const fields = ['engine', 'query', 'date', 'context', 'ordered_results', 'evidence', 'citations'];
export function sheet() {
  return [fields.join(','), ...queries.flatMap(({ query }) =>
    engines.map(engine => `${engine},${query},,,,,`))].join('\n');
}

export function aiSheet() {
  const lines = [[...fields, 'trial'].join(',')];
  for (let trial = 1; trial <= 3; trial++) {
    for (const prompt of aiPrompts) {
      for (const engine of engines.filter(name => name !== 'Google')) {
        lines.push(`${engine},"${prompt.replaceAll('"', '""')}",,,,,,${trial}`);
      }
    }
  }
  return lines.join('\n');
}

export function ownedURL(value) {
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Expected an HTTP(S) result or citation');
  if (['plozz.app', 'www.plozz.app', 'docs.plozz.app'].includes(url.hostname)) return 'site';
  if (url.hostname === 'github.com' && /^\/brandomoore\/plozz(?:\/|$)/i.test(url.pathname)) return 'repo';
  if (url.hostname === 'apps.apple.com' && /\/id6782668147\/?$/.test(url.pathname)) return 'store';
  return null;
}

const split = value => value.split('|').map(s => s.trim());
export function observations(text) {
  const results = [];
  for (const row of rows(text, fields)) {
    const { engine, date, context, ordered_results: order, evidence, citations } = row;
    const query = normalize(row.query);
    const google = engine === 'Google';
    const trial = row.trial ?? '1';
    if (!engines.includes(engine) || (!queries.some(q => q.query === query) &&
        (google || !aiPrompts.some(prompt => normalize(prompt) === query))))
      throw new Error(`Unknown engine or query: ${engine} / ${query}`);
    if (!order && !evidence && !citations && !date && !context) continue;
    if (!order || !context.trim() || !evidence.trim() || !isDate(date) || !/^[1-9]\d*$/.test(trial))
      throw new Error(`Incomplete observation: ${engine} / ${query}`);
    if (results.some(s => s.engine === engine && s.query === query && s.context === context && s.date === date && s.trial === trial))
      throw new Error(`Duplicate observation: ${engine} / ${query} / ${context} / ${date}`);
    const unordered = !google && order.startsWith('unranked:');
    const list = ['none', 'unranked'].includes(order) ? [] : split(unordered ? order.slice('unranked:'.length) : order);
    if (list.includes('') || (google && !list.length)) throw new Error(`Invalid ordered results: ${order}`);
    const matches = google ? list.map(ownedURL) : list.map(name => /^plozz(?: player)?$/i.test(name));
    const rank = unordered ? null : matches.findIndex(Boolean) + 1 || null;
    const mentioned = /\bplozz\b/i.test(evidence.replace(/https?:\/\/\S+/gi, ''));
    if (!google && matches.some(Boolean) && !mentioned) throw new Error('Recommendation not found in answer evidence');
    const sources = citations ? split(citations) : [];
    results.push({ engine, query, date, context, trial, first: unordered ? null : list[0] ?? null, rank,
      ...(google ? { siteRank: matches.indexOf('site') + 1 || null, depth: list.length } :
        { mentioned, cited: sources.map(ownedURL).some(Boolean), sources,
          recommended: order === 'unranked' && mentioned ? null : matches.some(Boolean),
          order: unordered ? 'unranked' : list.length ? 'ranked' : order }) });
  }
  return results;
}

export function aiVisibility(samples) {
  const groups = Map.groupBy(samples.filter(s => s.engine !== 'Google'),
    s => JSON.stringify([s.engine, s.query, s.context]));
  return Array.from(groups.values(), group => {
    const { engine, query, context } = group[0];
    const scored = group.filter(s => s.recommended != null);
    const recommendations = scored.filter(s => s.recommended).length;
    return { engine, query, context, samples: group.length, scored: scored.length, recommendations,
      recommendationRate: scored.length ? recommendations / scored.length : null,
      first: group.filter(s => s.rank === 1).length, mentions: group.filter(s => s.mentioned).length,
      citations: group.filter(s => s.cited).length };
  });
}

export function summarize(samples) {
  return engines.map(engine => {
    const data = samples.filter(s => s.engine === engine);
    if (!data.length) return { engine, samples: 0, queries: 0, first: null, top3: null };
    return { engine, samples: data.length, queries: new Set(data.map(s => s.query)).size,
      first: data.filter(s => s.rank === 1).length, top3: data.filter(s => s.rank && s.rank <= 3).length,
      ...(engine === 'Google' ? { siteFirst: data.filter(s => s.siteRank === 1).length } :
        { mentions: data.filter(s => s.mentioned).length, citations: data.filter(s => s.cited).length }) };
  });
}

export function compare(previous, current) {
  const gaps = page => [...page.missing, ...page.deviceGaps];
  const pages = current.pages.map(page => {
    const before = gaps(previous.pages.find(p => p.url === page.url));
    const after = gaps(page);
    return { url: page.url, resolved: before.filter(g => !after.includes(g)), added: after.filter(g => !before.includes(g)) };
  });
  const observations = current.observations.flatMap(sample => {
    const { engine, query, context, date } = sample;
    const earlier = previous.observations.filter(s => s.engine === engine && s.query === query && (s.trial ?? '1') === sample.trial &&
      s.context === context && s.date < date && s.depth === sample.depth);
    if (!earlier.length) return [];
    const latest = earlier.sort((a, b) => b.date.localeCompare(a.date))[0];
    return [{ engine, query, context, trial: sample.trial, from: latest.date, to: date, before: latest.rank, after: sample.rank,
      ...(engine === 'Google' ? {} : { beforeRecommended: latest.recommended ?? null, afterRecommended: sample.recommended }) }];
  });
  const prior = new Map(previous.googleSearchConsole?.map(row => [row.query, row.avgPosition]));
  const positions = current.googleSearchConsole?.filter(row => prior.has(row.query))
    .map(row => ({ query: row.query, before: prior.get(row.query), after: row.avgPosition })) ?? [];
  return { pages, observations, positions };
}

async function appleSearch() {
  const results = [];
  for (const server of servers) {
    const url = `https://itunes.apple.com/search?term=${server.toLowerCase()}&country=us&entity=software&limit=100`;
    const { results: apps } = await (await request(url)).json();
    results.push({ server, url, depth: apps.length, rank: apps.findIndex(a => a.trackId === 6782668147) + 1 || null,
      leaders: apps.slice(0, 3).map(a => a.trackName) });
  }
  return results;
}

function searchRepositories(query) {
  return JSON.parse(execFileSync('gh', ['api', '-X', 'GET', 'search/repositories',
    '-f', `q=${query}`, '-F', 'per_page=30', '--jq',
    '{incomplete_results, total_count, repositories: [.items[].full_name]}'],
  { encoding: 'utf8', timeout: 30000 }));
}

export function githubSearch(search = searchRepositories) {
  return queries.map(({ server, device }) => {
    const term = device.includes(' ') ? `"${device}"` : device;
    const query = `${server.toLowerCase()} ${term.toLowerCase()} in:name,description,topics archived:false`;
    const { incomplete_results, total_count, repositories } = search(query);
    if (incomplete_results !== false || !Number.isInteger(total_count) ||
        !Array.isArray(repositories) || repositories.length !== Math.min(30, total_count))
      throw new Error(`Incomplete GitHub search: ${query}`);
    const rank = repositories.findIndex(name => name.toLowerCase() === 'brandomoore/plozz') + 1 || null;
    return { server, device, query, rank, depth: repositories.length, total: total_count,
      leaders: repositories.slice(0, 3), repositories };
  });
}

async function run() {
  const { values: args } = parseArgs({ options: {
    live: { type: 'boolean' }, sheet: { type: 'boolean' }, 'ai-sheet': { type: 'boolean' }, apple: { type: 'boolean' }, github: { type: 'boolean' },
    gsc: { type: 'string' }, 'gsc-api': { type: 'string' }, baseline: { type: 'string' },
    observations: { type: 'string' }, json: { type: 'boolean' },
  } });
  if (args.sheet && args['ai-sheet']) throw new Error('Choose either --sheet or --ai-sheet');
  if (args.sheet || args['ai-sheet']) return console.log(args.sheet ? sheet() : aiSheet());
  if (args.gsc && args['gsc-api']) throw new Error('Choose either --gsc or --gsc-api');
  const report = { timestamp: new Date().toISOString(), target: args.live ? site : 'dist',
    pages: await audit(args.live), queries: queries.map(q => q.query),
    searchPeriod: args['gsc-api'] ?? null,
    googleSearchConsole: args.gsc ? searchConsole(await readFile(args.gsc, 'utf8')) :
      args['gsc-api'] ? await searchConsoleAPI(args['gsc-api']) : null,
    observations: args.observations ? observations(await readFile(args.observations, 'utf8')) : [],
    appleUS: args.apple ? await appleSearch() : null,
    github: args.github ? githubSearch() : null };
  report.summary = summarize(report.observations);
  report.aiVisibility = aiVisibility(report.observations);
  if (args.baseline) report.comparison = compare(JSON.parse(await readFile(args.baseline, 'utf8')), report);
  if (args.json) return console.log(JSON.stringify(report, null, 2));
  console.log(`${report.target} — page checks, not rankings`);
  for (const { url, missing, deviceGaps, googleExtended } of report.pages)
    console.log(url, [...missing, ...deviceGaps].join('; ') || 'no gaps detected',
      `| Google-Extended (non-Search grounding and training): ${googleExtended ? 'allowed' : 'restricted'}`);
  console.log('Search Console (non-brand queries, average position):');
  if (report.googleSearchConsole) console.table(report.googleSearchConsole.slice(0, 25));
  else console.log('Not measured. Supply --gsc Queries.csv');
  console.log('Observed results (counts; zero samples means unknown, not absent):');
  console.table(report.summary);
  if (report.aiVisibility.length) {
    console.log('AI recommendations by prompt and context (rate = recommendations / scored answers):');
    console.table(report.aiVisibility);
  }
  if (report.observations.length) console.table(report.observations);
  if (report.comparison) {
    console.log('Page changes, matched observations and matched Search Console average positions:');
    for (const data of Object.values(report.comparison)) console.table(data);
  }
  if (report.appleUS) {
    console.log('US Apple Search API, server names only (not web rankings; null = not found within depth):');
    console.table(report.appleUS.map(({ url, ...row }) => row));
  }
  if (report.github) {
    console.log('GitHub repository search by server and device (not web or AI rankings; null = not found within depth):');
    console.table(report.github.map(({ server, device, rank, depth, leaders }) => ({ server, device, rank, depth, leaders })));
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await run();

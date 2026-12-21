import { sign } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { parse } from 'csv-parse/sync';
import { audit, request, searchConsoleAPI } from '../visibility.mjs';
import { load, store } from './survey.mjs';

const app = '6782668147';
const day = 86400000;
const iso = date => new Date(date).toISOString();

export function downloadTotals(parts) {
  const dates = new Map();
  for (const part of parts) {
    const [header, ...rows] = parse(part, { delimiter: '\t', bom: true, skip_empty_lines: true });
    const indices = ['Date', 'App Apple Identifier', 'Download Type', 'Counts', 'Source Type', 'Campaign']
      .map(field => header.indexOf(field));
    if (indices.includes(-1)) throw new Error('Unexpected Apple downloads columns');
    for (const row of rows) {
      const [date, id, type, count, source, campaign] = indices.map(i => row[i]);
      if (id !== app || !/^\d+$/.test(count) || !/^\d{4}-\d\d-\d\d$/.test(date))
        throw new Error('Invalid Apple downloads row');
      const total = dates.get(date) ?? { date, first: 0, sources: new Map(), campaigns: new Map() };
      dates.set(date, total);
      if (type !== 'First-time Download') continue;
      total.first += Number(count);
      for (const [key, map] of [[source, total.sources], [campaign, total.campaigns]]) {
        if (key) map.set(key, (map.get(key) ?? 0) + Number(count));
      }
    }
  }
  return Array.from(dates.values(), ({ date, first, sources, campaigns }) => ({
    date, first, sources: Object.fromEntries(sources), campaigns: Object.fromEntries(campaigns),
  }));
}

async function downloads() {
  const config = await load(`${store}/apple.json`);
  if (!config) return { status: 'Not connected' };
  const now = Math.floor(Date.now() / 1000);
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const input = [encode({ alg: 'ES256', kid: config.keyId, typ: 'JWT' }),
    encode({ iss: config.issuer, aud: 'appstoreconnect-v1', iat: now, exp: now + 300 })].join('.');
  const signature = sign('sha256', Buffer.from(input), {
    key: await readFile(config.keyPath), dsaEncoding: 'ieee-p1363',
  }).toString('base64url');
  async function list(path) {
    const data = [];
    let url = new URL(path, 'https://api.appstoreconnect.apple.com/v1/');
    while (url) {
      if (url.origin !== 'https://api.appstoreconnect.apple.com') throw new Error('Unexpected Apple API host');
      const page = await (await request(url, { headers: { Authorization: `Bearer ${input}.${signature}` } })).json();
      data.push(...page.data);
      url = page.links?.next ? new URL(page.links.next) : null;
    }
    return data;
  }
  const active = (await list(`apps/${app}/analyticsReportRequests`))
    .find(x => x.attributes.accessType === 'ONGOING' && !x.attributes.stoppedDueToInactivity);
  if (!active) return { status: 'No active reporting request' };
  const reports = await list(`analyticsReportRequests/${active.id}/reports?limit=200`);
  const report = reports.find(x => /^App (?:Store )?Downloads(?: -)? Detailed$/i.test(x.attributes.name));
  const pending = { status: 'Reporting enabled · awaiting Apple’s weekly data' };
  if (!report) return pending;
  const instances = await list(`analyticsReports/${report.id}/instances?filter[granularity]=WEEKLY&limit=200`);
  const dates = new Map();
  // Corrections replace a whole event week, not individual rows or segments.
  for (const instance of instances.sort((a, b) => a.attributes.processingDate.localeCompare(b.attributes.processingDate)).slice(-5)) {
    const segments = await list(`analyticsReportInstances/${instance.id}/segments`);
    const parts = [];
    for (const { attributes } of segments) {
      const url = new URL(attributes.url);
      if (url.protocol !== 'https:') throw new Error('Unexpected report URL');
      const bytes = await (await request(url)).arrayBuffer();
      parts.push(gunzipSync(bytes, { maxOutputLength: 64 * 1024 * 1024 }).toString('utf8'));
    }
    for (const total of downloadTotals(parts)) dates.set(total.date, total);
  }
  return dates.size ? { weeks: [...dates.values()].sort((a, b) => b.date.localeCompare(a.date)) } : pending;
}

async function elmo(week) {
  const { ELMO_URL, ELMO_BRAND_ID, ELMO_API_KEY } = process.env;
  if (!ELMO_URL && !ELMO_BRAND_ID && !ELMO_API_KEY) return { status: 'Not connected' };
  if (!ELMO_API_KEY || !ELMO_URL || !/^[\w-]+$/.test(ELMO_BRAND_ID ?? '')) throw new Error('Incomplete Elmo configuration');
  const base = new URL(ELMO_URL);
  if (base.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(base.hostname)) throw new Error('Elmo requires HTTPS or loopback');
  const range = new URLSearchParams({ start: iso(Date.parse(week) - 7 * day), end: iso(week) });
  async function get(path) {
    const url = new URL(`/api/v1/brands/${ELMO_BRAND_ID}/${path}?${range}`, base);
    const payload = await (await request(url, { headers: { Authorization: `Bearer ${ELMO_API_KEY}` } })).json();
    if (payload.brandId !== ELMO_BRAND_ID) throw new Error('Unexpected Elmo brand');
    return payload;
  }
  const [analytics, citations] = await Promise.all([get('analytics'), get('citations/domains')]);
  return { models: analytics.models.map(({ label, runs, brandMentions }) => ({ label, runs, brandMentions })),
    domains: citations.data.slice(0, 10).map(({ domain, count }) => ({ domain, count })) };
}

const listings = [
  ['jellyfin/jellyfin.org', 2108], ['awesome-jellyfin/awesome-jellyfin', 805],
  ['mikeroyal/Self-Hosting-Guide', 397], ['Kern-bit/Awesome-Emby-Clients', 1],
];
const github = async path => (await request(`https://api.github.com/repos/${path}`)).json();
const text = async url => (await (await request(url)).text()).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');

export async function collect(week) {
  const end = Date.parse(week) - 3 * day;
  const period = `${iso(end - 6 * day).slice(0, 10)}:${iso(end).slice(0, 10)}`;
  const jobs = {
    pages: () => audit(true),
    apple: downloads,
    elmo: () => elmo(week),
    search: async () => process.env.GSC_ACCESS_TOKEN
      ? { period, queries: (await searchConsoleAPI(period)).slice(0, 15) } : { status: 'Not connected' },
    release: async () => {
      const releases = await github('brandomoore/Plozz/releases?per_page=30');
      return { tag: releases[0].tag_name, packages: releases.flatMap(r => r.assets)
        .filter(a => /\.dmg$/i.test(a.name)).map(a => a.browser_download_url) };
    },
    repository: async () => {
      const repo = await github('brandomoore/Plozz');
      const readme = await (await request('https://raw.githubusercontent.com/brandomoore/Plozz/main/README.md')).text();
      const heading = readme.match(/^# (.+)$/m)?.[1];
      if (!heading) throw new Error('README heading unavailable');
      return { stars: repo.stargazers_count, heading, mac: /\bMac(?:OS)?\b/i.test(heading) };
    },
    press: async () => {
      const url = 'https://mcthingyface.com/apple-tv-media-apps-compared/';
      const copy = await text(url);
      if (!/Plozz/i.test(copy)) throw new Error('No Plozz entry found');
      return { url, stale: /Plozz is[^.]{0,120}TestFlight[^.]{0,60}rather than on the App Store/i.test(copy) };
    },
    listing: async () => {
      const url = `https://apps.apple.com/us/app/plozz-player/id${app}`;
      const copy = await text(url);
      const intro = copy.match(/Plozz is a free.{0,155}?\./i)?.[0];
      if (!intro) throw new Error('Store description not found');
      return { url, intro, mac: /\bMac(?:OS)?\b/i.test(intro) };
    },
    ...Object.fromEntries(listings.map(([repo, id]) => [repo, async () => {
      const pr = await github(`${repo}/pulls/${id}`);
      return { url: pr.html_url, state: pr.merged ? 'merged' : pr.state, updated: pr.updated_at.slice(0, 10) };
    }])),
  };
  return Object.fromEntries(await Promise.all(Object.entries(jobs).map(async ([key, run]) => {
    try {
      return [key, await run()];
    } catch (error) {
      const message = key === 'apple' || key === 'elmo' || key === 'search'
        ? error.message.match(/HTTP \d{3}/)?.[0] ?? 'Check provider access or report format' : error.message;
      console.error(`${key}: ${message}`);
      return [key, { error: message }];
    }
  })));
}

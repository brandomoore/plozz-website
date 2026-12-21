import { parse } from 'csv-parse/sync';
import { ownedURL } from '../visibility.mjs';
import { prompts, topics } from './survey.mjs';

export function baselineRows(csv) {
  if (!csv) return [];
  const [header, ...rows] = parse(csv, { bom: true, skip_empty_lines: true });
  const engines = ['ChatGPT', 'Gemini', 'Google AI Mode', 'AI Overviews'];
  if (rows.length !== 20 || engines.some((name, i) => !header[i + 2]?.startsWith(name)) ||
    rows.some(([id, q, ...rest], i) =>
    +id !== i + 1 || prompts[i].query !== q || rest.length !== 7 ||
    rest.slice(0, 4).some(s => !['Yes', 'No', 'No answer'].includes(s))))
    throw new Error('Expected December Supereo CSV with the original 20 questions');
  return engines.map((engine, index) => {
    const answers = rows.map(r => r[index + 2]);
    return { engine, recommended: answers.filter(s => s === 'Yes').length,
      scored: answers.filter(s => s !== 'No answer').length, answers };
  });
}

const brands = [
  ['Plozz', /\bPlozz\b/i], ['Infuse', /\bInfuse\b/i], ['VLC', /\bVLC\b/i],
  ['Swiftfin', /\bSwiftfin\b/i], ['Plezy', /\bPlezy\b/i], ['Native Player', /\bNative Player\b/i],
  ['Streamyfin', /\bStreamyfin\b/i], ['VidHub', /\bVidHub\b/i], ['Plex', /^Plex\b/i], ['Jellyfin', /^Jellyfin\b/i],
];
const label = name => brands.find(([, pattern]) => pattern.test(name))?.[0] ?? name.trim();
const valid = report => (report?.samples ?? []).filter(s => !s.research && !s.error);
const count = (rows, condition) => rows.filter(condition).length;
const stats = rows => ({
  scored: rows.length, recommended: count(rows, s => s.rank), first: count(rows, s => s.rank === 1),
  mentions: count(rows, s => s.mentioned), cited: count(rows, s => s.cited),
});
const key = s => JSON.stringify([s.query, s.trial]);

export function summary(report, previous) {
  const rows = valid(report);
  const previousRows = new Map(valid(previous).map(s => [key(s), s]));
  const shared = previous && previous.context === report?.context ? rows.filter(s => previousRows.has(key(s))) : [];
  const competitors = new Map(brands.map(([name]) => [name, { name, total: 0, first: 0 }]));
  const domains = new Map();
  const pages = new Map();
  for (const s of rows) {
    const names = [...new Set(s.recommended.map(label))];
    for (const name of names) {
      const item = competitors.get(name) ?? { name, total: 0, first: 0 };
      item.total++;
      if (name === names[0]) item.first++;
      competitors.set(name, item);
    }
    for (const host of new Set(s.sources.map(x => new URL(x.url).hostname.replace(/^www\./, ''))))
      domains.set(host, (domains.get(host) ?? 0) + 1);
    for (const { url, title } of s.sources) {
      if (ownedURL(url)) continue;
      const page = pages.get(url) ?? { url, title, answers: 0, misses: 0 };
      page.answers++;
      if (!s.rank) page.misses++;
      pages.set(url, page);
    }
  }
  const opportunities = Array.from(Map.groupBy(rows, s => s.topic), ([topic, group]) => {
    const missed = group.filter(s => !s.rank);
    const [path, idea] = topics[topic];
    return { topic, path, idea, missed: missed.length, ...stats(group),
      questions: [...new Set(missed.map(s => s.query))],
      sources: [...new Set(missed.flatMap(s => s.sources.map(x => x.url)).filter(url => !ownedURL(url)))] };
  }).filter(item => item.missed).sort((a, b) => b.missed - a.missed);
  return { ...stats(rows), original: stats(rows.filter(s => s.id <= 20)), extended: stats(rows.filter(s => s.id > 20)),
    failed: count(report?.samples ?? [], s => s.error),
    matched: shared.length ? { from: previous.week, before: stats(shared.map(s => previousRows.get(key(s)))), after: stats(shared) } : null,
    competitors: [...competitors.values()].sort((a, b) => b.total - a.total),
    domains: [...domains].sort((a, b) => b[1] - a[1]), opportunities,
    external: [...pages.values()].sort((a, b) => b.misses - a.misses || b.answers - a.answers),
    research: report?.samples.filter(s => s.research) ?? [] };
}

const h = text => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
function link(url, text) {
  const target = new URL(url);
  if (target.protocol !== 'https:' || target.username || target.password) throw new Error('Unsafe report link');
  return `<a href="${h(target.href)}" target="_blank" rel="noreferrer">${h(text ?? target.hostname)}</a>`;
}
const ratio = (value, n) => n ? `${value}/${n}` : '—';
const rate = (value, n) => n ? `${(100 * value / n).toFixed(1)}%` : '—';
const table = (headers, rows) => `<div class="scroll"><table><thead><tr>${headers.map(x => `<th>${h(x)}</th>`).join('')}</tr></thead>
  <tbody>${rows.map(row => `<tr>${row.map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const counts = obj => Object.entries(obj).map(([name, n]) => `${h(name)}: ${n}`).join(' · ') || '—';

function connections(data) {
  if (!data) return '<p>No live checks this week.</p>';
  const { pages, repository, release, listing, press, apple, search, elmo } = data;
  return [
    ...Object.entries(data).filter(([, item]) => item.error).map(([k, v]) => `<p class="warn">${h(k)} · ${h(v.error)}</p>`),
    ...(Array.isArray(pages) ? pages.map(p => `<p>${link(p.url, new URL(p.url).pathname)} · ${h([...p.missing, ...p.deviceGaps].join(', ') || 'No technical gaps detected')}</p>`) : []),
    repository?.heading && `<p>${link('https://github.com/brandomoore/Plozz', `GitHub · ${repository.stars} stars`)} · ${repository.mac ? 'Mac listed' : 'README heading omits Mac'}: ${h(repository.heading)}</p>`,
    release?.tag && `<p>GitHub · ${h(release.tag)} · ${release.packages.length ? release.packages.map(u => link(u, 'Check DMG')).join(' ') : 'No DMG found in recent releases'}</p>`,
    listing?.url && `<p>${link(listing.url, 'US App Store')} · ${listing.mac ? 'Mac listed' : 'Intro omits Mac'}: ${h(listing.intro)}</p>`,
    press?.url && `<p>${link(press.url, 'Watchy comparison')} · ${press.stale ? '<strong>Still describes Plozz as TestFlight only</strong>' : 'Previous wording not found; verify manually'}</p>`,
    ...Object.entries(data).filter(([, x]) => x.state).map(([repo, x]) =>
      `<p>${link(x.url, repo)} · ${h(x.state)} · updated ${h(x.updated)}</p>`),
    '<h3>First-time App Store downloads</h3><p>Apple’s weekly detailed report · privacy thresholds apply. Not necessarily driven by AI.</p>',
    apple?.weeks ? table(['Week of', 'First-time', 'Sources', 'Campaigns'], apple.weeks.map(w => [h(w.date), w.first, counts(w.sources), counts(w.campaigns)])) : h(apple?.status ?? 'Unavailable'),
    '<h3>Google Search Console · non-brand server searches</h3>',
    search?.queries ? `${h(search.period)}${table(['Query', 'Clicks', 'Impressions'], search.queries.map(s => [h(s.query), s.clicks, s.impressions]))}` : h(search?.status ?? 'Unavailable'),
    `<p>${link('https://search.google.com/search-console/performance/search-analytics/ai', 'Google AI impressions')} · ${link('https://aka.ms/BWTAIpref','Bing and Copilot citations')} · External reports, not counted as recommendations.</p>`,
    '<h3>Elmo · prior week · mentions only</h3>',
    elmo?.models ? table(['Model', 'Mentions', 'Runs'], elmo.models.map(m => [h(m.label), h(m.brandMentions), h(m.runs)])) +
      elmo.domains.map(d => `${h(d.domain)}: ${h(d.count)}`).join(' · ') : h(elmo?.status ?? 'Not connected'),
  ].filter(Boolean).join('');
}

export function dashboard(week, s, reports, signals, baseline, drafts = []) {
  const latest = reports[0];
  const delta = s.matched;
  const metric = (name, value) => `<div><span>${name}</span><b>${ratio(value, s.scored)}</b></div>`;
  const answers = (latest?.samples ?? []).filter(x => !x.research).map(x => `<details>
    <summary><small>${h(x.topic)} · ${x.id} / ${x.trial}</small>${h(x.query)} <strong>${x.error ? 'Missing' : x.rank ? `#${x.rank}` : '—'}</strong></summary>
    ${x.error ? `<p class="warn">${h(x.error)}</p>` : `<p>${h(x.answer)}</p><p>${h(x.recommended.join(' → ') || 'No picks')}</p>
    ${x.sources.map(z => link(z.url, z.title || z.url)).join('<br>')}${x.unmatched ? `<p>${x.unmatched} unverified or duplicate links omitted.</p>` : ''}`}</details>`).join('');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
  <title>Plozz · Visibility</title><style>
  *{box-sizing:border-box}body{background:#101114;color:#f6f6fa;font:16px/1.55 system-ui;margin:0}
  main{width:min(1100px,92%);margin:36px auto 80px}header,nav,.metrics,.pair{display:flex;gap:18px;flex-wrap:wrap}
  header{justify-content:space-between;border-bottom:1px solid #38393f;padding-bottom:20px}nav{gap:14px}
  h1,h2,h3,b{font-weight:550;letter-spacing:-.035em;line-height:1.14}h1{font-size:clamp(34px,6vw,66px);margin:48px 0 0}
  h2{font-size:30px;margin:0 0 18px}h3{font-size:20px;margin:28px 0 8px}a,strong{color:#9de8db}
  a{text-underline-offset:4px}p,small,span,th{color:#bbbdc8}small{display:block;font-size:13px}header b{font-size:22px}
  section{border-top:1px solid #38393f;padding:32px 0;margin-top:22px}
  .metrics>div,.pair>div{flex:1;min-width:0}.metrics b{display:block;font-size:clamp(24px,4vw,44px);margin:8px 0}
  .metrics{margin:34px 0}.scroll{overflow:auto}table{width:100%;border-collapse:collapse;text-align:left;font-size:15px}
  th,td,details{border-bottom:1px solid #303238;padding:11px 10px 11px 0}th{font-weight:500}
  summary{cursor:pointer}summary strong{float:right}.warn{color:#ffbf86}article{padding:0 0 12px;overflow-wrap:anywhere}
  details,p,td{overflow-wrap:anywhere}.draft{white-space:pre-line;max-width:72ch}summary:hover,a:hover{color:white}summary:focus-visible,a:focus-visible{outline:2px solid white}
  @media(max-width:720px){.pair{display:block}.metrics>div{flex-basis:42%}nav{font-size:14px}td:first-child{min-width:100px}}
  </style><main><header><b>Plozz / Visibility</b><nav><a href="#actions">Next steps</a><a href="#answers">Answers</a><a href="#sources">Signals</a><a href="#baseline">Baseline</a></nav></header>
  <h1>${s.scored ? `${rate(s.recommended, s.scored)} recommended Plozz` : 'Waiting for scored answers'}</h1>
  <p>${h(latest?.context ?? 'Not yet sampled')} · Week of ${h(latest?.week ?? week)} UTC<br>Independent samples, not consumer ChatGPT or Google rankings.</p>
  ${latest?.week !== week || s.failed || latest?.pending ? `<p class="warn">Partial or previous survey · ${s.failed} failed · ${latest?.pending ?? 'unknown'} pending. Missing results excluded.</p>` : ''}
  <div class="metrics">${metric('Recommended', s.recommended)}${metric('First pick', s.first)}${metric('Named', s.mentions)}${metric('Cited a Plozz source', s.cited)}</div>
  <p>Original questions: ${ratio(s.original.recommended, s.original.scored)} · Additional questions: ${ratio(s.extended.recommended, s.extended.scored)}<br>
  ${delta ? `Matched questions vs ${h(delta.from)}: ${delta.before.recommended} → ${delta.after.recommended} recommendations in ${delta.before.scored} matched trials.` : 'No earlier matching survey yet.'}</p>
  <section id="actions"><h2>Review queue</h2>
  ${drafts.length ? drafts.map(d=>`<details><summary>${h(d.title)}</summary><p class="draft">${h(d.body)}</p>${link(d.source,'Source')}</details>`).join('') : '<p>No drafts yet this week.</p>'}
  <h3>Most cited external pages in missed answers</h3>
  ${table(['Page','Missed','Cited'],s.external.filter(p=>p.misses).slice(0,8).map(p=>[link(p.url,p.title || p.url),p.misses,p.answers]))}
  </section><section><h2>Where to focus</h2><p>Most missed answers first. Ideas for review, not proof of causation.</p>
  ${s.opportunities.map(o => `<article><h3>${h(o.topic)} · ${o.missed}/${o.scored} missed</h3>${h(o.idea)} ${link('https://plozz.app'+o.path,'Page to review')}
  <details><summary>Questions and sources</summary>${o.questions.map(q=>`<p>${h(q)}</p>`).join('')}${o.sources.map(u => link(u,u)).join('<br>')}</details></article>`).join('')}
  <h2>Community and editorial leads</h2>${s.research.map(r=>`<article><h3>${h(r.query)}</h3><p>${h(r.error ?? r.answer)}</p>${r.sources?.map(z=>link(z.url,z.title || z.url)).join('<br>') ?? ''}</article>`).join('')}</section>
  <section class="pair"><div><h2>Recommended apps</h2>${table(['App','Answers','First'],s.competitors.map(b=>[h(b.name),b.total,b.first]))}</div>
  <div><h2>Cited domains</h2>${table(['Source','Answers'],s.domains.map(([name,n])=>[h(name),n]))}</div></section>
  <section><h2>Weekly history</h2>${table(['Week','Recommended','First','Mentioned','Cited'],reports.map(r=>{
    const a=stats(valid(r));return [h(r.week), ...[a.recommended,a.first,a.mentions,a.cited].map(n=>ratio(n,a.scored))];
  }))}</section>
  <section id="answers"><h2>Question by question</h2>${answers}</section>
  <section id="sources"><h2>Discovery and downloads</h2>${connections(signals)}</section>
  <section id="baseline"><h2>Supereo · December 2026</h2><p>Separate consumer snapshot. No answer is not a rejection.</p>
  ${baseline.length ? table(['Original prompt', ...baseline.map(b=>`${b.engine} · ${b.recommended}/${b.scored}`)],
    prompts.slice(0,20).map((p,i)=>[h(p.query), ...baseline.map(b=>b.answers[i])])) : 'Not imported'}</section></main></html>`;
}

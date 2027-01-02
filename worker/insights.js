import {groups} from "../shared/insights.js";
import {settingNames} from "../shared/insight-settings.js";

const week = 604800000;
const epoch = Date.UTC(1970, 0, 5);
const platforms = Object.keys(groups.Platforms);
const sources = Object.keys(groups.Sources);
const protocols = Object.keys(groups.Protocols);
const features = Object.keys(groups.Features);
const legacy = new Set([...sources, ...features, ...protocols]);
const weeklyNames = new Set(["open", ...legacy]);
const monthlyNames = new Set([...weeklyNames, ...settingNames]);
// One row holds every total for a platform and period, so a report writes one row per period.
const addReport = `INSERT INTO device_totals VALUES (?, ?, ?, ?)
  ON CONFLICT(period, start, platform) DO UPDATE SET devices = json_patch(devices, (
    SELECT json_group_object(key, value + ifnull(json_extract(device_totals.devices, '$."' || key || '"'), 0))
    FROM json_each(excluded.devices)))`;
// D1 rejects these before running anything, so the app can safely send the report again.
const notRecorded = /daily row (read|write) limit|requests queued/i;
const round = n => Math.round(n / 5) * 5;

export const monthNumber = time => {
  const date = new Date(time);
  return date.getUTCFullYear() * 12 + date.getUTCMonth();
};

const names = list => Array.isArray(list) && new Set(list).size === list.length &&
  list.every(name => typeof name === "string");
const recent = (value, current) => value === current || value === current - 1;

// Returns the counters to raise by one, skipping names this site doesn't know yet.
// Older apps also send use counts, which are discarded.
export function validate(body, week, month) {
  if (!body || typeof body !== "object" || Array.isArray(body) || !platforms.includes(body.platform)) return null;
  const counter = (period, start, list, known) => ({period, start, metrics: list.filter(name => known.has(name))});

  const shape = Object.keys(body).sort().join();
  if (shape === "month,monthly,platform,week,weekly") {
    const {weekly, monthly} = body;
    if (!names(weekly) || !names(monthly) || !(weekly.length + monthly.length)) return null;
    if (weekly.length && !recent(body.week, week) || monthly.length && !recent(body.month, month)) return null;
    return [counter("week", body.week, weekly, weeklyNames), counter("month", body.month, monthly, monthlyNames)];
  }

  const isDelta = shape === "adopted,counts,first,platform,week";
  if (!isDelta && shape !== "counts,platform,week") return null;
  if (!body.counts || typeof body.counts !== "object") return null;
  const used = Object.keys(body.counts);
  if (!used.length || !used.every(key => legacy.has(key))) return null;
  if (!isDelta) return body.week === week - 1 ? [counter("week", body.week, ["open", ...used], weeklyNames)] : null;
  if (!recent(body.week, week) || typeof body.first !== "boolean" ||
      !names(body.adopted) || !body.adopted.every(key => used.includes(key))) return null;
  return [counter("week", body.week, [...(body.first ? ["open"] : []), ...body.adopted], weeklyNames)];
}

export function publish(rows, current) {
  const reports = [];
  for (let w = current - 12; w <= current; w++) {
    const cells = new Map();
    const add = (key, devices) => cells.set(key, (cells.get(key) ?? 0) + devices);
    for (const {platform, metric, devices} of rows.filter(r => r.start === w)) {
      add(metric, devices);
      if (metric === "open") add(platform, devices);
    }
    const total = cells.get("open") ?? 0;
    const date = new Date(epoch + w * week).toISOString().slice(0, 10);
    const visible = key => {
      const n = cells.get(key) ?? 0;
      return total >= 100 && n >= 20 && total - n >= 20;
    };
    const metrics = {};
    for (const key of [...(platforms.every(visible) ? platforms : []), ...sources, ...features,
      ...(visible("mediaShare") ? protocols : [])]) {
      if (visible(key)) metrics[key] = round(100 * cells.get(key) / total);
    }
    reports.push({ date, metrics });
  }
  return reports;
}

function svg(reports) {
  const { date, metrics } = reports.findLast(r => Object.keys(r.metrics).length > 0) ?? reports.at(-1);
  const lines = [`Plozz Community Insights · Week of ${date}`];
  for (const [title, labels] of Object.entries(groups)) {
    const values = Object.keys(labels).filter(k => metrics[k]).map(k => `${labels[k]} ${metrics[k]}%`);
    if (!values.length) continue;
    lines.push(title);
    for (let i = 0; i < values.length; i += 3) lines.push(values.slice(i,i+3).join("   ·   "));
  }
  if (lines.length === 1) lines.push("Not enough reports to publish this week.");
  const height = lines.length * 26 + 90;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="680" height="${height}" viewBox="0 0 680 ${height}">
  <style>text{fill:#252736;font:16px system-ui} @media(prefers-color-scheme:dark){text{fill:#eee}}</style>
  ${lines.map((line,i) => `<text x="16" y="${26+i*26}">${line}</text>`).join("")}
  <text x="16" y="${lines.length*26+32}">90 days · video adoption</text>
  ${reports.map(({metrics:m,date},i) => m.video ? `<rect x="${250+i*31}" y="${lines.length*26+48-m.video/2}" width="21" height="${m.video/2}" fill="#8874cf"><title>${date}: ${m.video}%</title></rect>` : "").join("")}</svg>`;
}

export async function insights(request, env, path, {now = Date.now(), ctx, cache = globalThis.caches?.default} = {}) {
  const current = Math.floor((now - epoch) / week);
  const status = code => new Response(null, {status: code});
  if (new URL(request.url).search) return status(400);
  if (path === "/stats/submit") {
    if (request.method !== "POST") return status(405);
    if (!env.INSIGHTS || env.INSIGHTS_ENABLED !== "yes") return status(503);
    if (request.headers.get("content-type") !== "application/json" ||
        !/^[1-9]\d{0,3}$/.test(request.headers.get("content-length") ?? "")) return status(400);
    const body = await request.json().catch(() => null);
    const counters = validate(body, current, monthNumber(now));
    if (!counters) return status(400);
    const filled = counters.filter(counter => counter.metrics.length);
    try {
      if (filled.length) await env.INSIGHTS.batch(filled.map(({period, start, metrics}) =>
        env.INSIGHTS.prepare(addReport).bind(period, start, body.platform,
          JSON.stringify(Object.fromEntries(metrics.map(name => [name, 1]))))));
    } catch (error) {
      if (notRecorded.test(error.message)) return status(503);
      throw error;
    }
    return status(204);
  }
  if (request.method !== "GET") return status(405);
  const saved = `https://plozz.app${path}`;
  const store = env.INSIGHTS && cache;
  const hit = await store?.match(saved);
  if (hit) return hit;
  const rows = env.INSIGHTS ? (await env.INSIGHTS.prepare(
    "SELECT start, platform, devices FROM device_totals WHERE period = 'week' AND start BETWEEN ? AND ?"
  ).bind(current - 12, current).all()).results.flatMap(({start, platform, devices}) =>
    Object.entries(JSON.parse(devices)).map(([metric, n]) => ({start, platform, metric, devices: n}))) : [];
  const reports = publish(rows, current);
  const headers = {"Cache-Control": "public, max-age=3600"};
  const response = path.endsWith(".svg")
    ? new Response(svg(reports), {headers: {...headers, "Content-Type": "image/svg+xml"}})
    : Response.json(reports, {headers});
  if (store) ctx.waitUntil(store.put(saved, response.clone()));
  return response;
}

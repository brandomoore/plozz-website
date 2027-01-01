import {groups} from "../shared/insights.js";

const week = 604800000;
const epoch = Date.UTC(1970, 0, 5);
const platforms = Object.keys(groups.Platforms);
const sources = Object.keys(groups.Sources);
const protocols = Object.keys(groups.Protocols);
const features = Object.keys(groups.Features);
const allowed = new Set([...sources, ...features, ...protocols]);
const round = n => Math.round(n / 5) * 5;

export const monthNumber = time => {
  const date = new Date(time);
  return date.getUTCFullYear() * 12 + date.getUTCMonth();
};

export function validate(body, current) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const keys = Object.keys(body).sort().join();
  const countsMonth = keys === "adopted,counts,first,newMonth,platform,week";
  const isDelta = countsMonth || keys === "adopted,counts,first,platform,week";
  const isLegacy = keys === "counts,platform,week";
  if (!isDelta && !isLegacy) return null;
  if (!platforms.includes(body.platform) ||
      !body.counts || Array.isArray(body.counts) || typeof body.counts !== "object") return null;
  const validWeek = isDelta
    ? (body.week === current || body.week === current - 1)
    : (body.week === current - 1);
  if (!validWeek) return null;
  const entries = Object.entries(body.counts);
  if (countsMonth && typeof body.newMonth !== "boolean") return null;
  const openOnly = countsMonth && (body.first || body.newMonth);
  if ((!entries.length && !openOnly) || entries.some(([key, n]) =>
    !allowed.has(key) || !Number.isInteger(n) || n < 1 || n > 20)) return null;

  if (isLegacy) {
    if (protocols.some(key => body.counts[key] > (body.counts.mediaShare ?? 0))) return null;
    return {
      week: body.week,
      updates: [["total", 1, 1], [body.platform, 1, 1], ...entries.map(([key, n]) => [key, 1, n])],
    };
  }

  if (typeof body.first !== "boolean" || !Array.isArray(body.adopted)) return null;
  const adopted = new Set(body.adopted);
  if (adopted.size !== body.adopted.length) return null;
  if (body.adopted.some(key => typeof key !== "string" || !Object.hasOwn(body.counts, key))) return null;
  if (body.first) {
    if (adopted.size !== entries.length) return null;
    if (protocols.some(key => body.counts[key] > (body.counts.mediaShare ?? 0))) return null;
  }
  return {
    week: body.week,
    platform: body.platform,
    newMonth: body.newMonth === true,
    updates: [
      ...(body.first ? [["total", 1, 1], [body.platform, 1, 1]] : []),
      ...entries.map(([key, n]) => [key, adopted.has(key) ? 1 : 0, n]),
    ],
  };
}

export function publish(rows, current) {
  const reports = [];
  for (let w = current - 12; w <= current; w++) {
    const cells = new Map(rows.filter(r => r.week === w).map(r => [r.metric, r]));
    const total = cells.get("total")?.adoption ?? 0;
    const date = new Date(epoch + w * week).toISOString().slice(0, 10);
    const visible = key => {
      const n = cells.get(key)?.adoption ?? 0;
      return total >= 100 && n >= 20 && total - n >= 20;
    };
    const metrics = {};
    for (const key of [...(platforms.every(visible) ? platforms : []), ...sources, ...features,
      ...(visible("mediaShare") ? protocols : [])]) {
      if (!visible(key)) continue;
      const cell = cells.get(key);
      metrics[key] = [
        Math.min(100, round(100 * cell.adoption / total)),
        Math.min(100, round(100 * cell.uses / (20 * cell.adoption))),
      ];
    }
    reports.push({ date, metrics });
  }
  return reports;
}

function svg(reports) {
  const { date, metrics } = reports.findLast(r => Object.keys(r.metrics).length > 0) ?? reports.at(-1);
  const lines = [`Plozz Community Insights · Week of ${date}`];
  for (const [title, labels] of Object.entries(groups)) {
    const values = Object.keys(labels).filter(k => metrics[k]).map(k => `${labels[k]} ${metrics[k][0]}%`);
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
  ${reports.map(({metrics:m,date},i) => m.video ? `<rect x="${250+i*31}" y="${lines.length*26+48-m.video[0]/2}" width="21" height="${m.video[0]/2}" fill="#8874cf"><title>${date}: ${m.video[0]}%</title></rect>` : "").join("")}</svg>`;
}

export async function insights(request, env, path, now = Date.now()) {
  const current = Math.floor((now - epoch) / week);
  const status = code => new Response(null, {status: code});
  if (new URL(request.url).search) return status(400);
  if (path === "/stats/submit") {
    if (request.method !== "POST") return status(405);
    if (!env.INSIGHTS || env.INSIGHTS_ENABLED !== "yes") return status(503);
    if (request.headers.get("content-type") !== "application/json" ||
        !/^[1-9]\d{0,2}$/.test(request.headers.get("content-length") ?? "")) return status(400);
    const parsed = validate(await request.json().catch(() => null), current);
    if (!parsed) return status(400);
    const writes = parsed.updates.map(([key, adoption, uses]) => adoption > 0
      ? env.INSIGHTS.prepare(
        `INSERT INTO weekly VALUES (?, ?, ?, ?)
         ON CONFLICT(week,metric) DO UPDATE SET adoption=adoption+excluded.adoption, uses=MIN(uses+excluded.uses, 20*(adoption+excluded.adoption))`
      ).bind(parsed.week, key, adoption, uses)
      : env.INSIGHTS.prepare(
        `UPDATE weekly SET uses = MIN(uses + ?, 20 * adoption) WHERE week = ? AND metric = ?`
      ).bind(uses, parsed.week, key));
    if (parsed.newMonth) writes.push(env.INSIGHTS.prepare(
      `INSERT INTO monthly VALUES (?, ?, 1)
       ON CONFLICT(month,platform) DO UPDATE SET devices=devices+1`
    ).bind(monthNumber(now), parsed.platform));
    await env.INSIGHTS.batch(writes);
    return status(204);
  }
  if (request.method !== "GET") return status(405);
  const rows = env.INSIGHTS ? (await env.INSIGHTS.prepare(
    "SELECT * FROM weekly WHERE week BETWEEN ? AND ?"
  ).bind(current - 12, current).all()).results : [];
  const reports = publish(rows, current);
  const headers = {"Cache-Control": "public, max-age=3600"};
  return path.endsWith(".svg")
    ? new Response(svg(reports), {headers: {...headers, "Content-Type": "image/svg+xml"}})
    : Response.json(reports, {headers});
}

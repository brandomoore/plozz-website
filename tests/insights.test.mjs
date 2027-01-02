import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {validate, publish, insights, monthNumber} from "../worker/insights.js";
import worker from "../worker/index.js";
import {groups} from "../shared/insights.js";
import {settings, settingNames} from "../shared/insight-settings.js";
import {settingsReport} from "../tools/active-devices.mjs";

const epoch = Date.UTC(1970,0,5);
const now = Date.UTC(2027,0,27,12);
const week = Math.floor((now - epoch) / 604800000);
const month = monthNumber(now);

function service() {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../worker/insights.sql", import.meta.url), "utf8"));
  const env = {INSIGHTS_ENABLED:"yes", INSIGHTS:{
    prepare: sql => ({bind:(...params) => ({
      run: () => db.prepare(sql).run(...params),
      all: () => ({results: db.prepare(sql).all(...params)}),
    })}),
    batch: statements => {
      if (!statements.length) throw new Error("D1 rejects empty batches");
      statements.forEach(s => s.run());
    },
  }};
  const send = async (payload, at = now) => {
    const body = JSON.stringify(payload);
    return (await insights(new Request("https://plozz.app/stats/submit", {method:"POST",body,
      headers:{"Content-Type":"application/json","Content-Length":String(body.length)}}),env,"/stats/submit",{now:at})).status;
  };
  const rows = () => db.prepare(`SELECT period, start, platform, key, value FROM device_totals, json_each(devices)
    ORDER BY period, start, platform, key`).all().map(Object.values);
  return {db, env, send, rows};
}

test("counts active devices per platform, week and month, keeping no submission", async () => {
  const {send, rows} = service();
  assert.equal(await send({platform:"tv",week,weekly:["open"],month,monthly:["open","settings","theme=dark"]}), 204);
  assert.equal(await send({platform:"tv",week,weekly:["open","video"],month,monthly:["open","video"]}), 204);
  assert.equal(await send({platform:"mac",week,weekly:["video"],month,monthly:["theme=dark"]}), 204);
  assert.equal(await send({platform:"tv",week,weekly:[],month:month+1,monthly:["open"]}, Date.UTC(2027,1,1)), 204);
  assert.deepEqual(rows(), [
    ["month",month,"mac","theme=dark",1],["month",month,"tv","open",2],["month",month,"tv","settings",1],
    ["month",month,"tv","theme=dark",1],["month",month,"tv","video",1],["month",month+1,"tv","open",1],
    ["week",week,"mac","video",1],["week",week,"tv","open",2],["week",week,"tv","video",1],
  ]);
});

test("names from a newer app are skipped without losing the rest of its report", async () => {
  const {send, rows} = service();
  assert.equal(await send({platform:"tv",week,weekly:["open","theme=dark","hologram"],month,monthly:["theme=neon"]}), 204);
  assert.equal(await send({platform:"tv",week,weekly:["hologram"],month,monthly:[]}), 204);
  assert.deepEqual(rows(), [["week",week,"tv","open",1]]);
});

test("reports from released apps still count devices and drop use counts", async () => {
  const {send, rows} = service();
  const delta = {platform:"ipad",week,first:true,adopted:["plex","video"],counts:{plex:1,video:9}};
  assert.equal(await send(delta), 204);
  assert.equal(await send({...delta,first:false,adopted:["music"],counts:{music:1,video:20}}), 204);
  assert.equal(await send({...delta,first:false,adopted:[],counts:{video:4}}), 204);
  assert.equal(await send({platform:"ipad",week:week-1,counts:{video:3}}), 204);
  assert.deepEqual(rows(), [
    ["week",week-1,"ipad","open",1],["week",week-1,"ipad","video",1],
    ["week",week,"ipad","music",1],["week",week,"ipad","open",1],["week",week,"ipad","plex",1],["week",week,"ipad","video",1],
  ]);
});

test("a full report fits the size limit", async () => {
  const {Platforms, ...used} = groups;
  const all = ["open", ...Object.values(used).flatMap(Object.keys)];
  assert.equal(await service().send({platform:"iphone",week,weekly:all,month,monthly:[...all,...settingNames]}), 204);
});

test("each report writes one row per period", async () => {
  const {db, send} = service();
  const report = {platform:"tv",week,weekly:["open","video"],month,monthly:["open",...settingNames]};
  for (const _ of [1, 2, 3]) assert.equal(await send(report), 204);
  assert.equal(db.prepare("SELECT total_changes() AS n").get().n, 6);
  const {devices} = db.prepare("SELECT devices FROM device_totals WHERE period = 'month'").get();
  assert.deepEqual(new Set(Object.values(JSON.parse(devices))), new Set([3]));
  assert.equal(Object.keys(JSON.parse(devices)).length, settingNames.length + 1);
});

test("asks the app to retry only when D1 certainly recorded nothing", async () => {
  const {env, send} = service();
  const report = {platform:"tv",week,weekly:["open"],month,monthly:[]};
  const failing = message => { env.INSIGHTS.batch = async () => { throw new Error(message); }; };
  for (const message of [
    "D1_ERROR: Your account has exceeded D1's free tier daily row write limit. Upgrade to a paid plan",
    "D1_ERROR: Your account has exceeded D1's free tier daily row read limit. Upgrade to a paid plan",
    "D1_ERROR: D1 DB is overloaded. Requests queued for too long.",
    "D1_ERROR: D1 DB is overloaded. Too many requests queued.",
  ]) {
    failing(message);
    assert.equal(await send(report), 503, message);
  }
  failing("D1_ERROR: Network connection lost.");
  await assert.rejects(send(report));
});

test("public statistics read the database once while cached", async () => {
  const {env} = service();
  let reads = 0;
  const {prepare} = env.INSIGHTS;
  env.INSIGHTS.prepare = sql => { reads++; return prepare(sql); };
  const saved = new Map(), pending = [];
  const cache = {match: async key => saved.get(key)?.clone(), put: async (key, response) => { saved.set(key, response); }};
  const get = path => insights(new Request(`https://www.plozz.app${path}`), env, path, {now, cache, ctx: {waitUntil: p => pending.push(p)}});
  const first = await (await get("/stats/weekly.json")).json();
  await Promise.all(pending);
  assert.deepEqual(await (await get("/stats/weekly.json")).json(), first);
  assert.equal(reads, 1);
  assert.match((await get("/stats/overview.svg")).headers.get("content-type"), /svg/);
  assert.equal(reads, 2);
});

test("rejects unknown, duplicated, stale or extra data", () => {
  const report = {platform:"mac",week,weekly:["open"],month,monthly:["open"]};
  assert.ok(validate(report, week, month));
  assert.ok(validate({...report, week:week-1, month:month-1}, week, month));
  for (const change of [
    {account:"x"},{platform:"other"},{platform:"toString"},{week:week-2},{week:week+1},{month:month-2},{month:month+1},
    {weekly:[1]},{weekly:["open","open"]},{weekly:"open"},{weekly:[],monthly:[]},
  ]) assert.equal(validate({...report,...change}, week, month), null, JSON.stringify(change));

  const delta = {platform:"mac",week,first:true,adopted:["video"],counts:{video:1}};
  for (const change of [
    {week:week-2},{first:"yes"},{adopted:["music"]},{adopted:["toString"]},{adopted:["video","video"]},{counts:{}},{counts:{query:1}},
  ]) assert.equal(validate({...delta,...change}, week, month), null, JSON.stringify(change));
  assert.equal(validate({platform:"mac",week,counts:{video:1}}, week, month), null);
});

test("expires weeks after 15 and months after 13", async () => {
  const {db, env, rows} = service();
  const add = db.prepare(`INSERT INTO device_totals VALUES (?,?,'tv','{"open":1}')`);
  for (const age of [14, 15]) add.run("week", week - age);
  for (const age of [12, 13]) add.run("month", month - age);
  await worker.scheduled({scheduledTime: now}, env);
  assert.deepEqual(rows().map(r => r.slice(0, 2)), [["month",month-12],["week",week-14]]);
});

const published = ({total, mac = 0, ...cells}) => [
  {start:week,platform:"tv",metric:"open",devices:total - mac}, {start:week,platform:"mac",metric:"open",devices:mac},
  ...Object.entries(cells).flatMap(([metric,devices]) => [
    {start:week,platform:"tv",metric,devices:devices - 1}, {start:week,platform:"mac",metric,devices:1}]),
];

test("publishes rounded shares only when groups are large enough on both sides", () => {
  const cells = {total:100,video:42,dual:19,mac:70,music:81,"theme=dark":50};
  assert.deepEqual(publish(published(cells), week).at(-1).metrics, {video:40});
  assert.deepEqual(publish(published({...cells,total:99}), week).at(-1).metrics, {});
  assert.deepEqual(publish(published({total:200,mediaShare:60,smb:30,webDAV:19}), week).at(-1).metrics, {mediaShare:30,smb:15});
  assert.deepEqual(publish(published({total:200,smb:30}), week).at(-1).metrics, {});
});

test("the overview falls back to the last published week and never reads monthly rows", async () => {
  const {db, env} = service();
  const add = db.prepare("INSERT INTO device_totals VALUES (?,?,'tv',?)");
  add.run("week", week - 1, JSON.stringify({open:100,video:42}));
  add.run("month", week, JSON.stringify({open:900,video:800}));
  const res = await insights(new Request("https://plozz.app/stats/overview.svg"), env, "/stats/overview.svg", {now});
  assert.match(await res.text(), /Video 40%/);
});

test("the settings report leaves out platforms with too few devices to be anonymous", () => {
  const row = (platform, metric, devices) => ({period:"month",start:month,platform,metric,devices});
  const {shown, sections, unchanged, unchosen} = settingsReport([
    row("tv","settings",10), row("tv","theme=dark",7), row("tv","theme=system",3), row("tv","spoilers",2),
    row("mac","settings",4), row("mac","theme=dark",4), row("mac","spoilers",4), row("mac","identify-songs",1),
    row("iphone","settings",5), row("iphone","theme=dark",1),
  ], month);
  assert.deepEqual(shown, ["iphone","tv"]);
  const rows = Object.values(sections).flat();
  assert.deepEqual(rows.find(r => r.Setting === "Theme: dark"), {Setting:"Theme: dark",Devices:8,Share:"53%",iPhone:1,"Apple TV":7});
  assert.deepEqual(rows.filter(r => r.Setting.endsWith(": changed")).map(r => r.Devices), [2]);
  const songs = settings.find(s => s.id === "identify-songs");
  assert.ok(unchanged.includes(`${songs.group} › ${songs.title}`));
  assert.ok(unchosen.includes("Appearance › Theme: light, oled"));
  assert.ok(!("Live TV" in sections));
});

test("unconfigured service presents empty state and refuses collection", async () => {
  const request = new Request("https://plozz.app/stats/submit",{method:"POST"});
  assert.equal((await insights(request,{},"/stats/submit")).status,503);
  assert.match(await (await insights(new Request("https://plozz.app/stats/overview.svg"),{},"/stats/overview.svg")).text(),/Not enough/);
});

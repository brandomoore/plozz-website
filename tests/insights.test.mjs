import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {validate, publish, insights, monthNumber} from "../worker/insights.js";
import worker from "../worker/index.js";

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
      headers:{"Content-Type":"application/json","Content-Length":String(body.length)}}),env,"/stats/submit",at)).status;
  };
  const rows = () => db.prepare("SELECT * FROM active ORDER BY period, start, metric").all().map(Object.values);
  return {db, env, send, rows};
}

test("counts active devices per week and month, keeping no submission", async () => {
  const {send, rows} = service();
  assert.equal(await send({platform:"tv",week,weekly:["navTopBar","open"],month,monthly:["navTopBar","open"]}), 204);
  assert.equal(await send({platform:"mac",week,weekly:["open","video"],month,monthly:["open","video"]}), 204);
  assert.equal(await send({platform:"tv",week,weekly:["video"],month,monthly:["video"]}), 204);
  assert.equal(await send({platform:"tv",week,weekly:[],month:month+1,monthly:["open"]}, Date.UTC(2027,1,1)), 204);
  assert.deepEqual(rows(), [
    ["month",month,"mac",1],["month",month,"navTopBar",1],["month",month,"total",2],["month",month,"tv",1],["month",month,"video",2],
    ["month",month+1,"total",1],["month",month+1,"tv",1],
    ["week",week,"mac",1],["week",week,"navTopBar",1],["week",week,"total",2],["week",week,"tv",1],["week",week,"video",2],
  ]);
});

test("reports from released apps still count devices and drop use counts", async () => {
  const {send, rows} = service();
  const delta = {platform:"ipad",week,first:true,adopted:["plex","video"],counts:{plex:1,video:9}};
  assert.equal(await send(delta), 204);
  assert.equal(await send({...delta,first:false,adopted:["music"],counts:{music:1,video:20}}), 204);
  assert.equal(await send({...delta,first:false,adopted:[],counts:{video:4}}), 204);
  assert.equal(await send({platform:"ipad",week:week-1,counts:{video:3}}), 204);
  assert.deepEqual(rows(), [
    ["week",week-1,"ipad",1],["week",week-1,"total",1],["week",week-1,"video",1],
    ["week",week,"ipad",1],["week",week,"music",1],["week",week,"plex",1],["week",week,"total",1],["week",week,"video",1],
  ]);
});

test("a full report fits the size limit", async () => {
  const {groups, settings} = await import("../shared/insights.js");
  const {Platforms, ...rest} = groups;
  const all = ["open", ...Object.values({...rest, ...settings}).flatMap(Object.keys)];
  assert.equal(await service().send({platform:"iphone",week,weekly:all,month,monthly:all}), 204);
});

test("rejects unknown, duplicated, stale or extra data", () => {
  const report = {platform:"mac",week,weekly:["open"],month,monthly:["open"]};
  assert.ok(validate(report, week, month));
  assert.ok(validate({...report, week:week-1, month:month-1}, week, month));
  for (const change of [
    {account:"x"},{platform:"other"},{platform:"toString"},{week:week-2},{week:week+1},{month:month-2},{month:month+1},
    {weekly:["total"]},{weekly:["tv"]},{weekly:["toString"]},{weekly:["open","open"]},{weekly:"open"},{weekly:[],monthly:[]},
  ]) assert.equal(validate({...report,...change}, week, month), null, JSON.stringify(change));

  const delta = {platform:"mac",week,first:true,adopted:["video"],counts:{video:1}};
  for (const change of [
    {week:week-2},{first:"yes"},{adopted:["music"]},{adopted:["toString"]},{adopted:["video","video"]},{counts:{}},{counts:{query:1}},
  ]) assert.equal(validate({...delta,...change}, week, month), null, JSON.stringify(change));
  assert.equal(validate({platform:"mac",week,counts:{video:1}}, week, month), null);
});

test("expires weeks after 15 and months after 13", async () => {
  const {db, env, rows} = service();
  const add = db.prepare("INSERT INTO active VALUES (?,?,'total',1)");
  for (const age of [14, 15]) add.run("week", week - age);
  for (const age of [12, 13]) add.run("month", month - age);
  await worker.scheduled({scheduledTime: now}, env);
  assert.deepEqual(rows().map(r => r.slice(0, 2)), [["month",month-12],["week",week-14]]);
});

const published = cells => Object.entries(cells).map(([metric,devices]) => ({period:"week",start:week,metric,devices}));

test("publishes rounded shares only when groups are large enough on both sides", () => {
  const cells = {total:100,video:42,dual:19,mac:70,music:81,navPinned:50};
  assert.deepEqual(publish(published(cells), week).at(-1).metrics, {video:40});
  assert.deepEqual(publish(published({...cells,total:99}), week).at(-1).metrics, {});
  assert.deepEqual(publish(published({total:200,mediaShare:60,smb:30,webDAV:19}), week).at(-1).metrics, {mediaShare:30,smb:15});
  assert.deepEqual(publish(published({total:200,smb:30}), week).at(-1).metrics, {});
});

test("the overview falls back to the last published week and never reads monthly rows", async () => {
  const {db, env} = service();
  const add = db.prepare("INSERT INTO active VALUES (?,?,?,?)");
  for (const [metric, n] of [["total",100],["video",42]]) add.run("week", week - 1, metric, n);
  for (const [metric, n] of [["total",900],["video",800]]) add.run("month", week, metric, n);
  const res = await insights(new Request("https://plozz.app/stats/overview.svg"), env, "/stats/overview.svg", now);
  assert.match(await res.text(), /Video 40%/);
});

test("unconfigured service presents empty state and refuses collection", async () => {
  const request = new Request("https://plozz.app/stats/submit",{method:"POST"});
  assert.equal((await insights(request,{},"/stats/submit")).status,503);
  assert.match(await (await insights(new Request("https://plozz.app/stats/overview.svg"),{},"/stats/overview.svg")).text(),/Not enough/);
});

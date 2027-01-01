import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {validate, publish, insights, monthNumber} from "../worker/insights.js";
import worker from "../worker/index.js";

test("two legacy batches increment only marginal totals, never storing a submission", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../worker/insights.sql", import.meta.url), "utf8"));
  const env = {INSIGHTS_ENABLED:"yes", INSIGHTS:{
    prepare: sql => ({bind:(...params) => () => db.prepare(sql).run(...params)}),
    batch: statements => statements.forEach(run => run())
  }};
  for (const video of [1, 3]) {
    const body = JSON.stringify({platform:"ipad",week:9,counts:{video}});
    const request = new Request("https://plozz.app/stats/submit", {method:"POST",body,
      headers:{"Content-Type":"application/json","Content-Length":String(body.length)}});
    assert.equal((await insights(request,env,"/stats/submit",Date.UTC(1970,0,5)+10*604800000)).status,204);
  }
  assert.deepEqual(db.prepare("SELECT * FROM weekly ORDER BY metric").all().map(Object.values),
    [[9,"ipad",2,2],[9,"total",2,2],[9,"video",2,4]]);
  db.close();
});

test("same-week deltas increment total and adoption once while accumulating uses", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../worker/insights.sql", import.meta.url), "utf8"));
  const env = {INSIGHTS_ENABLED:"yes", INSIGHTS:{
    prepare: sql => ({bind:(...params) => () => db.prepare(sql).run(...params)}),
    batch: statements => statements.forEach(run => run())
  }};
  const now = Date.UTC(1970,0,5) + 10 * 604800000 + 3600000;
  for (const payload of [
    {platform:"iphone",week:10,first:true,adopted:["plex","video"],counts:{plex:1,video:2}},
    {platform:"iphone",week:10,first:false,adopted:["music"],counts:{music:1,video:1}},
    {platform:"iphone",week:10,first:false,adopted:[],counts:{video:20}},
    {platform:"iphone",week:10,first:false,adopted:[],counts:{live:5}},
  ]) {
    const body = JSON.stringify(payload);
    const request = new Request("https://plozz.app/stats/submit", {method:"POST",body,
      headers:{"Content-Type":"application/json","Content-Length":String(body.length)}});
    assert.equal((await insights(request,env,"/stats/submit",now)).status,204);
  }
  assert.deepEqual(db.prepare("SELECT * FROM weekly ORDER BY metric").all().map(Object.values),
    [[10,"iphone",1,1],[10,"music",1,1],[10,"plex",1,1],[10,"total",1,1],[10,"video",1,20]]);
  db.close();
});

test("opening counts one device per week and month, and expires monthly totals after a year", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../worker/insights.sql", import.meta.url), "utf8"));
  const env = {INSIGHTS_ENABLED:"yes", INSIGHTS:{
    prepare: sql => ({bind:(...params) => () => db.prepare(sql).run(...params)}),
    batch: statements => statements.forEach(run => run())
  }};
  const now = Date.UTC(2027,0,31,23);
  const week = Math.floor((now - Date.UTC(1970,0,5)) / 604800000);
  const send = async (change, at = now) => {
    const body = JSON.stringify({platform:"tv",week,first:true,adopted:[],counts:{},newMonth:true,...change});
    return (await insights(new Request("https://plozz.app/stats/submit", {method:"POST",body,
      headers:{"Content-Type":"application/json","Content-Length":String(body.length)}}),env,"/stats/submit",at)).status;
  };
  assert.equal(await send({}), 204);
  assert.equal(await send({platform:"mac",adopted:["video"],counts:{video:2}}), 204);
  assert.equal(await send({first:false}, now + 7200000), 204);
  assert.equal(await send({first:false,newMonth:false}), 400);
  assert.equal(await send({newMonth:"yes"}), 400);
  const month = monthNumber(now);
  assert.deepEqual(db.prepare("SELECT * FROM monthly").all().map(Object.values),
    [[month,"mac",1],[month,"tv",1],[month+1,"tv",1]]);
  assert.deepEqual(db.prepare("SELECT metric,adoption FROM weekly ORDER BY metric").all().map(Object.values),
    [["mac",1],["total",2],["tv",1],["video",1]]);
  await worker.scheduled({scheduledTime:Date.UTC(2028,1,7)}, env);
  assert.deepEqual(db.prepare("SELECT month FROM monthly").all().map(r => r.month), [month+1]);
  db.close();
});

test("rejects extra data, stale weeks, prototype keys, invalid deltas, uncapped or unknown counters", () => {
  const legacy = {platform:"mac",week:9,counts:{video:1}};
  assert.equal(validate(legacy,10).updates.length,3);
  for (const change of [{account:"x"},{week:8},{week:10},{counts:{video:21}},{counts:{query:1}},{platform:"other"}]) {
    assert.equal(validate({...legacy,...change},10),null);
  }
  const delta = {platform:"mac",week:10,first:true,adopted:["video"],counts:{video:1}};
  assert.equal(validate(delta,10).updates.length,3);
  for (const change of [
    {week:8},{week:11},{first:"yes"},{adopted:[]},{adopted:["music"]},
    {adopted:["toString"]},{adopted:["__proto__"]},{adopted:["video","video"]},
  ]) {
    assert.equal(validate({...delta,...change},10),null);
  }
  assert.ok(validate({platform:"mac",week:10,first:false,adopted:[],counts:{webDAV:1}},10));
  assert.equal(validate({platform:"mac",week:10,first:false,adopted:["toString"],counts:{video:1}},10),null);
});
test("share protocols are optional, bounded by share usage and independently suppressed", () => {
  const body = {platform:"mac",week:9,counts:{mediaShare:3}};
  assert.ok(validate(body,10));
  assert.ok(validate({...body, counts:{mediaShare:3,smb:2,webDAV:1}},10));
  assert.equal(validate({...body, counts:{mediaShare:1,nfs:2}},10),null);
  assert.equal(validate({...body, counts:{smb:1}},10),null);
  const rows = [["total",200],["mediaShare",60],["smb",30],["webDAV",19]]
    .map(([metric,adoption])=>({week:10,metric,adoption,uses:adoption*2}));
  assert.deepEqual(publish(rows,10).at(-1).metrics,{mediaShare:[30,10],smb:[15,10]});
});
test("publishes current week once thresholds are met, clamps frequency and falls back in overview.svg", async () => {
  const rows = [["total",100],["video",42],["dual",19],["mac",70],["music",81]]
    .map(([metric,adoption])=>({week:10,metric,adoption,uses:adoption*25}));
  assert.deepEqual(publish(rows,10).at(-1).metrics,{video:[40,100]});
  const small = rows.map(r => r.metric === "total" ? {...r, adoption: 99} : r);
  assert.deepEqual(publish(small,10).at(-1).metrics,{});

  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../worker/insights.sql", import.meta.url), "utf8"));
  for (const r of rows) db.prepare("INSERT INTO weekly VALUES (?,?,?,?)").run(9, r.metric, r.adoption, r.adoption * 2);
  const env = {INSIGHTS:{prepare: sql => ({bind:(...params) => ({all:()=>({results:db.prepare(sql).all(...params)})})})}};
  const res = await insights(new Request("https://plozz.app/stats/overview.svg"), env, "/stats/overview.svg", Date.UTC(1970,0,5)+10*604800000);
  assert.match(await res.text(), /Video 40%/);
  db.close();
});
test("unconfigured service presents empty state and refuses collection",async()=>{
  const request = new Request("https://plozz.app/stats/submit",{method:"POST"});
  assert.equal((await insights(request,{},"/stats/submit")).status,503);
  assert.match(await (await insights(new Request("https://plozz.app/stats/overview.svg"),{},"/stats/overview.svg")).text(),/Not enough/);
});

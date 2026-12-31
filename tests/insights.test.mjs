import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {validate, publish, insights} from "../worker/insights.js";

test("two batches increment only marginal totals, never storing a submission", async () => {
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

test("rejects extra data, stale weeks, uncapped or unknown counters", () => {
  const body = {platform:"mac",week:9,counts:{video:1}};
  assert.equal(validate(body,10).length,3);
  for (const change of [{account:"x"},{week:8},{counts:{video:21}},{counts:{query:1}},{platform:"other"}]) {
    assert.equal(validate({...body,...change},10),null);
  }
});
test("share protocols are optional, bounded by share usage and independently suppressed", () => {
  const body = {platform:"mac",week:9,counts:{mediaShare:3}};
  assert.ok(validate(body,10));
  assert.ok(validate({...body, counts:{mediaShare:3,smb:2,webDAV:1}},10));
  assert.equal(validate({...body, counts:{mediaShare:1,nfs:2}},10),null);
  assert.equal(validate({...body, counts:{smb:1}},10),null);
  const rows = [["total",200],["mediaShare",60],["smb",30],["webDAV",19]]
    .map(([metric,adoption])=>({week:8,metric,adoption,uses:adoption*2}));
  assert.deepEqual(publish(rows,10).at(-1).metrics,{mediaShare:[30,10],smb:[15,10]});
});
test("does not expose partial weeks, rare cells or complementary platform shares", () => {
  const rows = [["total",100],["video",42],["dual",19],["mac",70],["music",81]]
    .map(([metric,adoption])=>({week:8,metric,adoption,uses:adoption*2}));
  assert.deepEqual(publish(rows,9).at(-1).metrics,{});
  assert.deepEqual(publish(rows,10).at(-1).metrics,{video:[40,10]});
});
test("unconfigured service presents empty state and refuses collection",async()=>{
  const request = new Request("https://plozz.app/stats/submit",{method:"POST"});
  assert.equal((await insights(request,{},"/stats/submit")).status,503);
  assert.match(await (await insights(new Request("https://plozz.app/stats/overview.svg"),{},"/stats/overview.svg")).text(),/Not enough/);
});

// Prints exact opted-in active devices for the maintainer. Pass --local to read a local D1.
import {execFileSync} from "node:child_process";
import {groups, settings} from "../shared/insights.js";

const sql = "SELECT period, start, metric, devices FROM active ORDER BY start DESC";
const output = execFileSync("npx", ["wrangler", "d1", "execute", "plozz-community-insights",
  process.argv.includes("--local") ? "--local" : "--remote",
  "--config", "wrangler.worker.toml", "--json", "--command", sql],
{encoding: "utf8", stdio: ["ignore", "pipe", "inherit"]});
const rows = JSON.parse(output)[0].results;
const label = {
  week: start => new Date((start * 7 + 4) * 86400000).toISOString().slice(0, 10),
  month: start => new Date(Date.UTC(Math.floor(start / 12), start % 12)).toISOString().slice(0, 7),
};

console.log("Devices that opted in and opened Plozz. The newest week and month are still filling up.");
for (const period of ["week", "month"]) {
  const inPeriod = rows.filter(r => r.period === period);
  const starts = [...new Set(inPeriod.map(r => r.start))].slice(0, 6);
  const table = labels => Object.fromEntries(Object.entries(labels)
    .map(([metric, name]) => [name, starts.map(start =>
      inPeriod.find(r => r.start === start && r.metric === metric)?.devices ?? 0)])
    .filter(([, counts]) => counts.some(Boolean))
    .map(([name, counts]) => [name, Object.fromEntries(counts.map((n, i) => [label[period](starts[i]), n]))]));
  console.log(`\nActive by ${period}`);
  console.table(table({total: "All devices", ...groups.Platforms}));
  for (const [title, labels] of Object.entries({...groups, ...settings})) {
    const values = table(labels);
    if (title === "Platforms" || !Object.keys(values).length) continue;
    console.log(title);
    console.table(values);
  }
}

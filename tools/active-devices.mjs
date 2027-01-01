// Prints exact opted-in active installations. Pass --local to read a local D1.
import {execFileSync} from "node:child_process";

const platforms = ["tv", "iphone", "ipad", "mac"];
const sum = (column, where) => `COALESCE(SUM(${column}) FILTER (WHERE ${where}), 0)`;
const weekly = `SELECT date((week * 7 + 4) * 86400, 'unixepoch') AS week,
  ${sum("adoption", "metric = 'total'")} AS total,
  ${platforms.map(p => `${sum("adoption", `metric = '${p}'`)} AS ${p}`).join()}
  FROM weekly GROUP BY weekly.week ORDER BY weekly.week DESC`;
const monthly = `SELECT printf('%d-%02d', month / 12, month % 12 + 1) AS month,
  SUM(devices) AS total,
  ${platforms.map(p => `${sum("devices", `platform = '${p}'`)} AS ${p}`).join()}
  FROM monthly GROUP BY monthly.month ORDER BY monthly.month DESC`;

const output = execFileSync("npx", ["wrangler", "d1", "execute", "plozz-community-insights",
  process.argv.includes("--local") ? "--local" : "--remote",
  "--config", "wrangler.worker.toml", "--json", "--command", `${weekly}; ${monthly}`],
{encoding: "utf8", stdio: ["ignore", "pipe", "inherit"]});
const [weeks, months] = JSON.parse(output).map(r => r.results);
console.log("Opted-in active installations. The newest week and month are still filling up.");
console.table(weeks);
console.table(months);

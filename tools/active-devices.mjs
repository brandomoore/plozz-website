// Prints exact opted-in active devices for the maintainer. Pass --local to read a local D1.
import {execFileSync} from "node:child_process";
import {pathToFileURL} from "node:url";
import {groups} from "../shared/insights.js";
import {settings} from "../shared/insight-settings.js";

const smallest = 5;
const sum = values => values.reduce((total, n) => total + n, 0);
const label = {
  week: start => new Date((start * 7 + 4) * 86400000).toISOString().slice(0, 10),
  month: start => new Date(Date.UTC(Math.floor(start / 12), start % 12)).toISOString().slice(0, 7),
};

// Reports one month of settings. Platforms with few devices are left out entirely, including from
// totals, because their counts would describe individual setups.
export function settingsReport(rows, month) {
  const count = (platform, metric) =>
    rows.find(r => r.period === "month" && r.start === month && r.platform === platform && r.metric === metric)?.devices ?? 0;
  const shown = Object.keys(groups.Platforms).filter(platform => count(platform, "settings") >= smallest);
  const sections = {};
  const unchanged = [];
  const unchosen = [];
  for (const {id, title, group, devices, choices} of settings) {
    const base = group === "Live TV" ? "live" : "settings";
    const on = shown.filter(platform => devices.includes(platform) && count(platform, base) >= smallest);
    if (!on.length) continue;
    const asked = sum(on.map(platform => count(platform, base)));
    const row = (name, metric) => {
      const total = sum(on.map(platform => count(platform, metric)));
      return {total, cells: {Setting: name, Devices: total, Share: `${Math.round(100 * total / asked)}%`,
        ...Object.fromEntries(shown.map(p => [groups.Platforms[p], on.includes(p) ? count(p, metric) : "–"]))}};
    };
    if (choices) {
      const picked = choices.map(choice => row(`${title}: ${choice}`, `${id}=${choice}`));
      const used = picked.filter(r => r.total).sort((a, b) => b.total - a.total);
      if (used.length) (sections[group] ??= []).push(...used.map(r => r.cells));
      const unused = choices.filter((_, i) => !picked[i].total);
      if (unused.length) unchosen.push(`${group} › ${title}: ${unused.join(", ")}`);
    } else {
      const changed = row(`${title}: changed`, id);
      if (changed.total) (sections[group] ??= []).push(changed.cells);
      else unchanged.push(`${group} › ${title}`);
    }
  }
  return {shown, sections, unchanged, unchosen};
}

function main() {
  const output = execFileSync("npx", ["wrangler", "d1", "execute", "plozz-community-insights",
    process.argv.includes("--local") ? "--local" : "--remote",
    "--config", "wrangler.worker.toml", "--json", "--command", "SELECT period, start, platform, key AS metric, value AS devices FROM device_totals, json_each(devices) ORDER BY start DESC"],
  {encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], maxBuffer: 1 << 28});
  const rows = JSON.parse(output)[0].results;

  console.log("Devices that opted in and opened Plozz. The newest week and month are still filling up.");
  for (const period of ["week", "month"]) {
    const inPeriod = rows.filter(r => r.period === period);
    const starts = [...new Set(inPeriod.map(r => r.start))].slice(0, 6);
    const table = (names, matches) => {
      const lines = Object.entries(names).map(([key, name]) => [name, Object.fromEntries(starts.map(start =>
        [label[period](start), sum(inPeriod.filter(r => r.start === start && matches(r, key)).map(r => r.devices))]))]);
      return Object.fromEntries(lines.filter(([, counts]) => sum(Object.values(counts))));
    };
    console.log(`\nActive by ${period}`);
    console.table({...table({open: "All devices"}, (r, key) => r.metric === key),
      ...table(groups.Platforms, (r, key) => r.metric === "open" && r.platform === key)});
    for (const [title, names] of Object.entries(groups)) {
      const values = table(names, (r, key) => r.metric === key);
      if (title === "Platforms" || !Object.keys(values).length) continue;
      console.log(title);
      console.table(values);
    }
  }

  const months = [...new Set(rows.filter(r => r.metric === "settings").map(r => r.start))].slice(0, 2);
  for (const month of months) {
    const {shown, sections, unchanged, unchosen} = settingsReport(rows, month);
    const hidden = Object.keys(groups.Platforms).filter(platform => !shown.includes(platform));
    console.log(`\nSettings in ${label.month(month)}`);
    if (hidden.length) console.log(`Left out (fewer than ${smallest} devices): ${hidden.map(p => groups.Platforms[p]).join(", ")}`);
    for (const [title, lines] of Object.entries(sections)) {
      console.log(title);
      console.table(lines);
    }
    if (unchanged.length) console.log(`Nobody changed:\n  ${unchanged.join("\n  ")}`);
    if (unchosen.length) console.log(`Nobody chose:\n  ${unchosen.join("\n  ")}`);
  }
  if (!months.length) console.log("\nNo settings reported yet.");
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();

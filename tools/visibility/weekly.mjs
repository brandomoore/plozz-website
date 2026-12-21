import { mkdir, readFile, readdir, rmdir } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { dashboard, baselineRows, summary } from './dashboard.mjs';
import { collect } from './signals.mjs';
import { load, prompts, save, store, survey, weekOf } from './survey.mjs';

const { values } = parseArgs({ options: {
  trials: { type: 'string', default: '1' }, render: { type: 'boolean' },
  signals: { type: 'boolean' }, prompts: { type: 'boolean' },
} });
if (values.prompts) {
  console.log(prompts.map(p => p.query).join('\n'));
  process.exit(0);
}
if (!['1', '2', '3'].includes(values.trials) || values.render && values.signals)
  throw new Error('Choose one to three trials and at most one of --render or --signals.');
const week = weekOf(new Date());
const dir = `${store}/weeks`;
await mkdir(dir, { recursive: true, mode: 0o700 });
const lock = `${store}/run.lock`;
await mkdir(lock, { mode: 0o700 });
try {
  if (!values.render) {
    const signals = await collect(week);
    await save(`${store}/${week}-signals.json`, JSON.stringify(signals, null, 2));
    if (!values.signals) {
      const round = await survey(dir, week, Number(values.trials));
      const failed = round.samples.filter(s => s.error);
      if (!round.pending && failed.length && failed.length <= 3) {
        console.log(`Retrying ${failed.length} missing results once`);
        await survey(dir, week, Number(values.trials));
      }
    }
  }
  const weeks = (await readdir(dir)).filter(name => /^\d{4}-\d\d-\d\d\.json$/.test(name)).sort().reverse();
  const reports = await Promise.all(weeks.map(name => load(`${dir}/${name}`)));
  const signals = await load(`${store}/${week}-signals.json`);
  const baseline = await readFile(`${store}/baseline.csv`, 'utf8').catch(error => {
    if (error.code === 'ENOENT') return '';
    throw error;
  });
  const recent = reports[0];
  const results = summary(recent, reports[1]);
  const drafts = await load(`${store}/${week}-drafts.json`) ?? [];
  await save(`${store}/index.html`, dashboard(week, results, reports, signals, baselineRows(baseline), drafts));
  await save(`${store}/brief.json`, JSON.stringify({ week, surveyWeek: recent?.week, ...results, signals }, null, 2));
  console.log(`${store}/index.html · ${results.scored} scored · ${results.recommended} recommended · ${results.failed} failed`);
  if (Object.values(signals ?? {}).some(item => item.error) ||
      !values.signals && !values.render && (recent?.week !== week || results.failed || recent.pending)) {
    console.error('Partial report: check data sources and missing responses in the dashboard.');
    process.exitCode = 1;
  }
} finally {
  await rmdir(lock);
}

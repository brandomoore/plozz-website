import { groups } from '../../shared/insights.js';

type Week = { date: string; metrics: Record<string, [number, number]> };
const get = (id: string) => document.getElementById(id)!;
const all = (selector: string) => Array.from(document.querySelectorAll<HTMLElement>(selector));
const select = document.querySelector<HTMLSelectElement>('#week')!;
const preview = get('preview');
const plot = get('plot');
const series = all('[data-series]');
const measures = all('#measure button');
const date = (week: Week) => new Date(`${week.date}T00:00:00Z`).toLocaleDateString('en-US', {
  month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
});
let reports: Week[] = [];
let weeks: Week[] = [];
let frequency = false;
let sample = false;

function example(): Week[] {
  const video = [60, 65, 65, 70, 60, 65, 70, 75, 70, 75, 80, 75, 80];
  const music = [30, 35, 25, 25, 30, 30, 35, 30, 40, 35, 40, 40, 45];
  const live = [25, 20, 25, 25, 30, 20, 20, 25, 30, 25, 30, 35, 30];
  return reports.map(({date}, i) => ({
    date, metrics: {
      video: [video[i], 55], music: [music[i], 40], live: [live[i], 60],
      downloads: [20, 15], trackers: [30, 70], dual: [10, 25],
      direct: [65, 50], transcode: [20, 35], hevc: [45, 50], h264: [40, 35],
      iphone: [30, 5], ipad: [20, 5], mac: [10, 5], tv: [40, 5],
      plex: [55, 55], jellyfin: [40, 50], emby: [20, 45], silo: [15, 25], mediaShare: [25, 40],
      smb: [20, 30], webDAV: [15, 15], nfs: [10, 10], sftp: [5, 10], ftp: [5, 5],
    },
  }));
}

function showWeek(index: number) {
  select.selectedIndex = index;
  const week = weeks[index];
  const {metrics} = week;
  get('cursor').style.left = `${index / (weeks.length - 1) * 100}%`;
  for (const item of series) {
    const value = metrics[item.dataset.series!]?.[0];
    item.querySelector('b')!.textContent = value == null ? '—' : `${value}%`;
  }
  const empty = !Object.keys(metrics).length;
  get('period').textContent = `Week of ${date(week)}`;
  get('measure').hidden = empty || Object.keys(metrics).every(key => key in groups.Platforms);
  get('definition').textContent = empty ? 'No published figures for this week.'
    : get('measure').hidden ? 'Share of weekly reports by device.'
    : frequency ? 'Average weekly uses among participants who used each feature, as a share of 20 uses.'
    : 'Share of weekly reports that included each item.';
  for (const row of all('[data-metric]')) {
    const value = metrics[row.dataset.metric!]?.[frequency ? 1 : 0];
    row.hidden = value == null;
    if (row.hidden) continue;
    row.style.order = String(100 - value);
    row.querySelector('i')!.style.width = `${value}%`;
    row.querySelector('b')!.textContent = `${value}%`;
  }
  for (const panel of all('[data-panel]')) {
    panel.hidden = !panel.querySelector('[data-metric]:not([hidden])');
  }
  const devices = all('[data-device]');
  get('platforms').hidden = !devices.every(el => metrics[el.dataset.device!]);
  get('band').replaceChildren();
  if (!get('platforms').hidden) {
    for (const item of devices) {
      const value = metrics[item.dataset.device!][0];
      item.querySelector('b')!.textContent = `${value}%`;
      const segment = document.createElement('i');
      segment.style.flex = String(value);
      segment.style.background = getComputedStyle(item).getPropertyValue('--ink');
      get('band').append(segment);
    }
  }
}

function drawTrend() {
  const svg = plot.querySelector('svg')!;
  svg.replaceChildren();
  for (const item of series) {
    const values = weeks.map(w => w.metrics[item.dataset.series!]?.[0]);
    item.hidden = !values.some(value => value != null);
    if (item.hidden) continue;
    const path = document.createElementNS(svg.namespaceURI!, 'path');
    const commands = values.map((value, i) => {
      if (value == null) return '';
      const x = i * 600 / (weeks.length - 1);
      const y = 120 - value * 1.2;
      return `${values[i-1] == null ? 'M' : 'L'}${x},${y}h0`;
    });
    path.setAttribute('d', commands.join(' '));
    path.setAttribute('stroke', getComputedStyle(item).getPropertyValue('--ink'));
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    path.setAttribute('stroke-width', '3');
    path.setAttribute('vector-effect', 'non-scaling-stroke');
    svg.append(path);
  }
  plot.hidden = get('legend').hidden = get('axis').hidden = !svg.childElementCount;
  get('axis').replaceChildren(...[0, weeks.length - 1].map(i =>
    Object.assign(document.createElement('span'), {textContent: date(weeks[i])})));
}

function render() {
  weeks = sample ? example() : reports;
  const latest = weeks.findLastIndex(w => Object.keys(w.metrics).length > 0);
  const empty = latest === -1;
  get('notice').dataset.state = sample ? 'sample' : empty ? 'empty' : 'live';
  get('status').textContent = sample ? 'Example data · Not real usage'
    : empty ? 'Waiting for the first results' : `Latest results · ${date(weeks[latest])}`;
  get('message').textContent = empty ? 'Once enough people participate, you’ll see the most popular features, devices and media sources here.' : '';
  preview.hidden = !empty && !sample;
  preview.textContent = sample ? 'Exit preview' : 'Preview dashboard';
  get('dashboard').hidden = empty;
  if (empty) return;
  select.replaceChildren(...weeks.map(w => new Option(date(w))));
  drawTrend();
  showWeek(latest);
}

preview.onclick = () => { sample = !sample; render(); };
select.onchange = () => showWeek(select.selectedIndex);
function selectPoint(event: PointerEvent) {
  const bounds = plot.getBoundingClientRect();
  const fraction = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
  const index = Math.round(fraction * (weeks.length - 1));
  if (select.selectedIndex !== index) showWeek(index);
}
plot.onpointermove = selectPoint;
plot.onpointerdown = selectPoint;
measures.forEach((button, i) => {
  button.onclick = () => {
    frequency = i === 1;
    measures.forEach(other => other.setAttribute('aria-pressed', String(button === other)));
    showWeek(select.selectedIndex);
  };
});

async function load() {
  const response = await fetch('/stats/weekly.json');
  if (!response.ok) throw new Error(`Weekly results: ${response.status}`);
  reports = await response.json();
  if (!Array.isArray(reports) || reports.length !== 13 || reports.some(w =>
    !Number.isFinite(Date.parse(w.date)) || !w.metrics || Array.isArray(w.metrics) ||
    typeof w.metrics !== 'object' || Object.values(w.metrics).some(pair =>
      !Array.isArray(pair) || pair.length !== 2 ||
      pair.some(n => !Number.isInteger(n) || n < 0 || n > 100 || n % 5 !== 0))
  )) throw new Error('Invalid weekly report');
  render();
}
load().catch(() => {
  get('dashboard').hidden = preview.hidden = true;
  get('status').textContent = 'Weekly reports are unavailable';
  get('message').textContent = 'Please try again later.';
});

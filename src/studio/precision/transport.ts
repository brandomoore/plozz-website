const player = document.querySelector<HTMLElement>('#player')!;
const controls = player.querySelector<HTMLElement>('.console')!;
const tools = [...player.querySelectorAll<HTMLButtonElement>('[data-tool]')];
const menus = player.querySelectorAll<HTMLElement>('.menu');
const tabs = player.querySelectorAll<HTMLButtonElement>('.tab');
const close = player.querySelector<HTMLButtonElement>('.close')!;
const play = player.querySelector<HTMLButtonElement>('.play')!;
const seeker = player.querySelector<HTMLElement>('.seeker')!;
const timeline = seeker.querySelector('input')!;
const inspection = seeker.querySelector<HTMLElement>('.inspection')!;
const remaining = seeker.querySelector<HTMLElement>('.left')!;
const elapsed = seeker.querySelector<HTMLElement>('.elapsed')!;
const chapters = [...player.querySelectorAll<HTMLButtonElement>('.chapter')];
const cards = player.querySelectorAll<HTMLButtonElement>('[data-card]');
const announcement = player.querySelector<HTMLElement>('[role=status]')!;
const delay = player.querySelector<HTMLInputElement>('#sync-position')!;
const dual = player.querySelector<HTMLButtonElement>('.dual')!;
const frames = [...player.querySelectorAll<HTMLImageElement>('.still')].map(image => ({
  image,
  id: image.dataset.id!,
  title: image.dataset.title!,
  duration: Number(image.dataset.duration),
  time: Number(image.dataset.time),
}));

let current = frames[0];
let running: number | undefined;
let menu = '';
let activeTab: HTMLButtonElement | undefined;
const selected = (group: string) => player.querySelector<HTMLButtonElement>(`#${group} [aria-pressed=true]`)!.dataset.value!;

function timestamp(value: number) {
  const hours = Math.floor(value / 3600);
  const minutes = String(Math.floor(value / 60) % 60);
  return `${hours ? `${hours}:${minutes.padStart(2, '0')}` : minutes}:${String(value % 60).padStart(2, '0')}`;
}

function run(on: boolean) {
  window.clearInterval(running);
  running = undefined;
  if (on) {
    if (current.time === current.duration) seek(0);
    running = window.setInterval(() => seek(current.time + 1), 1000 / Number(selected('speed')));
  }
  play.classList.toggle('running', on);
  play.title = on ? 'Pause demo timeline' : 'Play demo timeline';
  play.setAttribute('aria-label', play.title);
}

function seek(value: number) {
  const { id, duration } = current;
  current.time = value;
  timeline.valueAsNumber = value;
  timeline.setAttribute('aria-valuetext', `${timestamp(value)} of ${timestamp(duration)}`);
  seeker.style.setProperty('--progress', String(value / duration));
  elapsed.textContent = timestamp(value);
  remaining.textContent = `−${timestamp(duration - value)}`;
  remaining.hidden = (1 - value / duration) * seeker.clientWidth < 103;
  const chapterIndex = chapters.findLastIndex(button => Number(button.value) <= value);
  chapters.forEach((button, i) => button.setAttribute('aria-current', String(i === chapterIndex)));
  document.querySelectorAll<HTMLElement>(`[data-progress="${id}"]`).forEach(bar => {
    bar.style.transform = `scaleX(${value / duration})`;
  });
  document.querySelectorAll<HTMLElement>(`[data-remaining="${id}"]`).forEach(label => {
    label.textContent = `${Math.ceil((duration - value) / 60)}m`;
  });
  if (value === duration) run(false);
}

function load(id: string) {
  current = frames.find(frame => frame.id === id)!;
  const { image, title, duration, time } = current;
  if (image.getAttribute('src') !== image.dataset.full) image.src = image.dataset.full!;
  for (const frame of frames) frame.image.dataset.selected = String(current === frame);
  player.querySelector<HTMLImageElement>('.spill')!.src = image.dataset.thumb!;
  const logo = player.querySelector<HTMLImageElement>('.title-logo')!;
  logo.src = image.dataset.logo!;
  logo.alt = title;
  player.querySelector('#info strong')!.textContent = title;
  player.querySelector('.metadata')!.textContent = image.dataset.description!;
  for (const card of cards) card.hidden = card.dataset.card === id;
  timeline.max = String(duration);
  chapters.forEach((button, i) => {
    const start = Math.floor(i * duration / chapters.length);
    button.value = String(start);
    button.querySelector('span')!.textContent = timestamp(start);
  });
  seek(time);
}

function openMenu(id = '', focus = false) {
  menu = id;
  const root = id === 'delay' ? 'audio' : id === 'secondary' ? 'subtitles' : id;
  for (const button of tools) button.setAttribute('aria-expanded', String(button.dataset.tool === root));
  for (const panel of menus) {
    panel.hidden = panel.id !== id;
    if (focus && !panel.hidden) panel.querySelector<HTMLElement>('[aria-pressed=true], input')!.focus({ preventScroll: true });
  }
}

function selectTab(tab?: HTMLButtonElement) {
  openMenu();
  activeTab = tab;
  controls.classList.toggle('drawer-open', Boolean(tab));
  close.hidden = !tab;
  for (const trigger of tabs) {
    trigger.setAttribute('aria-expanded', String(trigger === tab));
    document.getElementById(trigger.getAttribute('aria-controls')!)!.hidden = trigger !== tab;
  }
  const captions = selected('subtitles') + (selected('secondary') === 'Off' ? '' : ` + ${selected('secondary')}`);
  player.querySelector('.track-info')!.textContent = `${selected('audio')}   ·   Subtitles: ${captions}`;
}

function dismiss() {
  const trigger = activeTab ?? tools.find(button => button.getAttribute('aria-expanded') === 'true');
  selectTab();
  trigger?.focus({ preventScroll: true });
}

function setDelay(value: number) {
  const label = `${value > 0 ? '+' : ''}${value} ms`;
  delay.valueAsNumber = value;
  delay.setAttribute('aria-valuetext', label);
  player.querySelector('output')!.textContent = label;
  player.querySelector('.sync-label')!.textContent = value ? label : '';
}

for (const button of tools) {
  button.addEventListener('click', event => {
    openMenu(button.getAttribute('aria-expanded') === 'true' ? '' : button.dataset.tool, event.detail === 0);
  });
}
for (const button of player.querySelectorAll<HTMLButtonElement>('[data-open]')) {
  button.addEventListener('click', () => openMenu(button.dataset.open, true));
}
for (const panel of menus) {
  const choices = panel.querySelectorAll<HTMLButtonElement>('.choice');
  for (const button of choices) {
    button.addEventListener('click', () => {
      for (const row of choices) row.setAttribute('aria-pressed', String(row === button));
      if (panel.id === 'speed' && running !== undefined) run(true);
      if (panel.id === 'subtitles') {
        const primary = selected('subtitles');
        const reset = primary === 'Off' || primary === selected('secondary');
        dual.disabled = primary === 'Off';
        for (const row of player.querySelectorAll<HTMLButtonElement>('#secondary .choice')) {
          row.hidden = row.dataset.value === primary && primary !== 'Off';
          if (reset) row.setAttribute('aria-pressed', String(row.dataset.value === 'Off'));
        }
      }
      dual.querySelector('span')!.textContent = selected('secondary');
      if (panel.id === 'secondary') openMenu('subtitles', true);
    });
  }
}
delay.addEventListener('input', () => setDelay(delay.valueAsNumber));
player.querySelector('.reset')!.addEventListener('click', () => setDelay(0));
for (const tab of tabs) tab.addEventListener('click', () => selectTab(tab === activeTab ? undefined : tab));
close.addEventListener('click', dismiss);
player.querySelector('.restart')!.addEventListener('click', () => {
  dismiss();
  seek(0);
});
for (const [index, chapter] of chapters.entries()) {
  chapter.addEventListener('click', () => {
    dismiss();
    seek(Number(chapter.value));
    announcement.textContent = `Chapter ${index + 1}, ${elapsed.textContent}`;
  });
}
for (const card of cards) {
  card.addEventListener('click', () => {
    dismiss();
    load(card.dataset.card!);
    announcement.textContent = `${current.title}, ${elapsed.textContent}`;
  });
}
const dialog = document.querySelector<HTMLDialogElement>('#player-dialog')!;
const inline = player.parentElement!;
dialog.addEventListener('close', () => {
  run(false);
  selectTab();
  dialog.before(player);
  inline.style.removeProperty('min-height');
});
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-watch]')) {
  button.addEventListener('click', () => {
    selectTab();
    inline.style.minHeight = `${inline.offsetHeight}px`;
    dialog.append(player);
    dialog.showModal();
    load(button.dataset.watch!);
    run(true);
    player.focus({ preventScroll: true });
    announcement.textContent = `Resumed ${current.title} at ${elapsed.textContent}`;
  });
}
play.addEventListener('click', () => run(running === undefined));
timeline.addEventListener('input', () => seek(timeline.valueAsNumber));
timeline.addEventListener('pointermove', event => {
  const bounds = timeline.getBoundingClientRect();
  const x = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
  const target = Math.floor(current.duration * x);
  const number = chapters.findLastIndex(button => Number(button.value) <= target) + 1;
  inspection.textContent = `Ch. ${number} · ${timestamp(target)}`;
  seeker.style.setProperty('--inspect', `${x * 100}%`);
  inspection.hidden = false;
});
timeline.addEventListener('pointerleave', () => { inspection.hidden = true; });
timeline.addEventListener('pointerup', () => { inspection.hidden = true; });
player.addEventListener('keydown', event => {
  if (event.key === 'Escape' && (menu || activeTab)) {
    event.preventDefault();
    dismiss();
  }
});
function outside(event: Event) {
  if (!(event.target instanceof Element)) return;
  if (menu && !event.target.closest('#player .tools')) openMenu();
  if (activeTab && !event.target.closest('#player :is(.tabbar, .drawers)')) selectTab();
}
document.addEventListener('pointerdown', outside);
document.addEventListener('focusin', outside);
document.addEventListener('visibilitychange', () => { if (document.hidden) run(false); });
new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) run(false); }).observe(player);
new ResizeObserver(() => seek(current.time)).observe(seeker);

load(current.id);
openMenu(player.clientWidth >= 620 ? 'audio' : '');
player.querySelector('.screen')!.removeAttribute('data-initial');

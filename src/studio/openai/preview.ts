export {};

const app = document.querySelector<HTMLElement>('#player')!;
const find = <T extends HTMLElement = HTMLElement>(selector: string) => app.querySelector<T>(selector)!;
const tabs = [...app.querySelectorAll<HTMLButtonElement>('[data-tab]')];
const tiles = [...app.querySelectorAll<HTMLButtonElement>('[data-pick]')];
const providers = [...app.querySelectorAll<HTMLButtonElement>('[data-provider]')];
const frames = [...app.querySelectorAll<HTMLImageElement>('.backdrop')];
const profile = find<HTMLDetailsElement>('.profile');
const search = find<HTMLInputElement>('.search input');
const results = find('.results');
const back = find<HTMLButtonElement>('.back');
const save = find<HTMLButtonElement>('.save');
const resume = find<HTMLButtonElement>('.resume');
const seek = find<HTMLInputElement>('.seek');
const toggle = find<HTMLButtonElement>('.toggle-play');
const tour = document.querySelector<HTMLButtonElement>('#tour')!;
const tourLabel = tour.querySelector('span')!;
const tourStart = tourLabel.textContent;
const suggestion = document.querySelector<HTMLButtonElement>('[data-save]')!;
const covers = document.querySelector<HTMLElement>('#watch-covers')!;
const saved = [...covers.querySelectorAll('img')].map(img => img.dataset.id!);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

// Read the local catalogue from the result buttons, including both copies of a match.
const catalog = [...results.querySelectorAll<HTMLButtonElement>('.result')].map(button => {
  const data = button.dataset;
  const minutes = Number(data.minutes);
  const sources = data.sources!.split(',');
  return {
    button, id: data.id!, title: data.name!, year: data.year!, genres: data.genres!,
    kind: data.kind!, rating: data.rating!, logo: data.logo!, art: data.art!, sources,
    source: sources[0], duration: minutes * 60,
    elapsed: 60 * (minutes - Math.round(minutes * (1 - Number(data.progress) / 100))),
  };
});
type Item = (typeof catalog)[number];
const item = (id: string) => catalog.find(record => record.id === id)!;
const home = item(tour.dataset.example!);
let featured = home;
let selected = home;
let origin = 'home';
let previousFocus: HTMLElement = find('.info');
let lastScroll = 0;
let playingFrom = 'home';
let clock: number | undefined;

function duration(seconds: number) {
  const minutes = Math.ceil(seconds / 60);
  return `${minutes >= 60 ? `${Math.floor(minutes / 60)}h ` : ''}${minutes % 60}m`;
}

function paintProgress(control: HTMLElement, record: Item) {
  const bar = control.querySelector<HTMLElement>('.meter')!;
  bar.style.setProperty('--played', `${record.elapsed / record.duration * 100}%`);
  bar.hidden = !record.elapsed;
  control.querySelector('.time')!.textContent = record.elapsed ? duration(record.duration - record.elapsed) : 'Play';
}

function paintSave() {
  const inList = saved.includes(selected.id);
  save.setAttribute('aria-pressed', String(inList));
  save.title = inList ? 'Remove from Watchlist' : 'Add to Watchlist';
  save.setAttribute('aria-label', `Watchlist: ${selected.title}`);
  const added = saved.includes(suggestion.dataset.save!);
  suggestion.setAttribute('aria-pressed', String(added));
  suggestion.title = added ? 'Remove from Watchlist' : 'Add to Watchlist';
}

function toggleSaved(id: string) {
  const position = saved.indexOf(id);
  if (position < 0) saved.unshift(id);
  else saved.splice(position, 1);
  covers.replaceChildren(...saved.slice(0, 6).map(key => {
    const record = item(key);
    const poster = new Image();
    poster.alt = record.title;
    poster.src = record.button.querySelector('img')!.src;
    return poster;
  }));
  covers.classList.toggle('updated', position < 0);
  document.querySelector<HTMLElement>('#watch-empty')!.hidden = saved.length > 0;
  find('.sr').textContent = `${item(id).title} ${position < 0 ? 'added to' : 'removed from'} Watchlist.`;
  paintSave();
  if (app.dataset.screen === 'watchlist') filter();
}

function chooseSource(name: string) {
  selected.source = name;
  for (const button of providers) {
    const provider = button.dataset.provider!;
    button.hidden = !selected.sources.includes(provider);
    button.setAttribute('aria-pressed', String(provider === name));
    button.disabled = selected.sources.length === 1;
  }
  resume.setAttribute('aria-label', `Preview playback controls for ${selected.title} on ${name}`);
}

function showTitle(record: Item) {
  selected = record;
  const current = frames.find(frame => frame.classList.contains('current'))!;
  if (current.dataset.art !== record.id) {
    const next = frames.find(frame => frame !== current)!;
    next.onload = () => {
      if (selected !== record) return;
      next.dataset.art = record.id;
      next.classList.add('current');
      current.classList.remove('current');
    };
    next.src = record.art;
  }
  const logo = find<HTMLImageElement>('.title img');
  logo.src = record.logo;
  logo.alt = record.title;
  app.toggleAttribute('data-text', record.id === '5');
  find('.title span').textContent = record.title;
  find('.facts').textContent = `${record.year}  ·  ${record.genres}`;
  find('.runtime').textContent = duration(record.duration);
  find('.rating').textContent = record.rating;
  chooseSource(record.source);
  paintProgress(resume, record);
  paintSave();
  const panel = find('.spotlight');
  panel.classList.add('changing');
  panel.onanimationend = () => panel.classList.remove('changing');
}

function screen(name: string) {
  app.dataset.screen = name;
  const isHome = name === 'home';
  const detail = name === 'detail';
  const playback = name === 'playback';
  profile.open = false;
  profile.hidden = !isHome;
  find('nav').hidden = playback;
  back.hidden = !detail && !playback;
  find('.spotlight').hidden = !isHome && !detail;
  find('.info').hidden = detail;
  find('.queue').hidden = !isHome;
  find('.details').hidden = !detail;
  find('.playback').hidden = !playback;
  find('.catalog').hidden = isHome || detail || playback;
  for (const tab of tabs) {
    if (tab.dataset.tab === origin) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
}

function filter() {
  const term = origin === 'search' ? search.value.trim().toLocaleLowerCase() : '';
  let matches = 0;
  for (const record of catalog) {
    const shown = origin === 'movies' ? record.kind === 'Movie'
      : origin === 'series' ? record.kind === 'Series'
      : origin === 'watchlist' ? saved.includes(record.id)
      : `${record.title} ${record.year} ${record.genres}`.toLocaleLowerCase().includes(term);
    record.button.hidden = !shown;
    if (shown) matches++;
  }
  if (origin === 'watchlist') results.prepend(...saved.map(id => item(id).button));
  const active = tabs.find(tab => tab.dataset.tab === origin)!;
  find('.catalog h3').textContent = origin === 'search' ? (term ? 'Top Results' : 'Discover') : active.ariaLabel;
  find('.empty').hidden = matches > 0;
  find('.empty').textContent = origin === 'watchlist' ? 'Your Watchlist is empty.' : 'No matches in this sample library.';
  results.scrollTop = 0;
}

function browse(page: string, returnToList = false, focus = true) {
  if (origin === 'watchlist' && page !== origin) results.replaceChildren(...catalog.map(record => record.button));
  origin = page;
  screen(page);
  if (page === 'home') {
    if (!returnToList) featured = home;
    showTitle(featured);
  } else {
    find('.search').hidden = page !== 'search';
    filter();
    if (returnToList) results.scrollTop = lastScroll;
    else if (page === 'search' && focus) search.focus({ preventScroll: true });
  }
  if (returnToList) {
    const target = previousFocus.hidden ? tabs.find(tab => tab.dataset.tab === page)! : previousFocus;
    target.focus({ preventScroll: true });
  }
}

function openDetails(record: Item, trigger: HTMLElement, focus = true) {
  previousFocus = trigger;
  lastScroll = results.scrollTop;
  screen('detail');
  showTitle(record);
  if (focus) back.focus({ preventScroll: true });
}

for (const tab of tabs) tab.addEventListener('click', () => browse(tab.dataset.tab!));
search.addEventListener('input', filter);
search.addEventListener('keydown', event => {
  if (event.key === 'Enter') {
    const match = catalog.find(record => !record.button.hidden);
    if (match) openDetails(match, match.button);
  }
});
for (const record of catalog) record.button.addEventListener('click', () => openDetails(record, record.button));
for (const provider of providers) provider.addEventListener('click', () => chooseSource(provider.dataset.provider!));
for (const tile of tiles) {
  const record = item(tile.dataset.pick!);
  const preview = () => {
    if (app.dataset.screen !== 'home' || featured === record) return;
    featured = record;
    showTitle(record);
  };
  let hover: number;
  tile.addEventListener('pointerenter', e => {
    if (e.pointerType === 'mouse') hover = window.setTimeout(preview, 140);
  });
  tile.addEventListener('pointerleave', () => clearTimeout(hover));
  tile.addEventListener('focus', () => { if (tile.matches(':focus-visible')) preview(); });
  tile.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const next = tiles[tiles.indexOf(tile) + (event.key === 'ArrowRight' ? 1 : -1)];
    if (next) {
      event.preventDefault();
      next.focus();
    }
  });
  tile.addEventListener('click', () => openDetails(record, tile));
}
find('.info').addEventListener('click', () => openDetails(selected, find('.info')));
save.addEventListener('click', () => toggleSaved(selected.id));
suggestion.addEventListener('click', () => toggleSaved(suggestion.dataset.save!));
document.addEventListener('pointerdown', event => {
  if (event.target instanceof Node && !profile.contains(event.target)) profile.open = false;
});

// Only the controls advance; this preview never requests a video or plays sound.
const timestamp = (seconds: number) => new Date(seconds * 1000).toISOString().slice(11, 19);
function paintTime() {
  seek.value = String(selected.elapsed);
  seek.setAttribute('aria-valuetext', timestamp(selected.elapsed));
  find('.elapsed').textContent = timestamp(selected.elapsed);
  if (selected.elapsed === selected.duration) pause();
}
function pause() {
  clearInterval(clock);
  clock = undefined;
  toggle.toggleAttribute('data-paused', true);
  toggle.setAttribute('aria-label', 'Play preview');
}
function play() {
  if (selected.elapsed === selected.duration) selected.elapsed = 0;
  paintTime();
  toggle.removeAttribute('data-paused');
  toggle.setAttribute('aria-label', 'Pause preview');
  clock = window.setInterval(() => {
    selected.elapsed++;
    paintTime();
  }, 1000);
}
resume.addEventListener('click', () => {
  playingFrom = app.dataset.screen!;
  screen('playback');
  find('.transport strong').textContent = selected.title;
  find('.transport p span').textContent = `${selected.source}  ·  Playback preview`;
  seek.max = String(selected.duration);
  find('.total').textContent = timestamp(selected.duration);
  play();
  toggle.focus({ preventScroll: true });
});
toggle.addEventListener('click', () => clock === undefined ? play() : pause());
seek.addEventListener('input', () => {
  selected.elapsed = seek.valueAsNumber;
  paintTime();
});
for (const skip of app.querySelectorAll<HTMLButtonElement>('[data-skip]')) {
  skip.addEventListener('click', () => {
    selected.elapsed = Math.min(selected.duration, Math.max(0, selected.elapsed + Number(skip.dataset.skip)));
    paintTime();
  });
}
function leavePlayer() {
  pause();
  if (selected.elapsed === selected.duration) selected.elapsed = 0;
  paintProgress(resume, selected);
  const tile = tiles.find(button => button.dataset.pick === selected.id);
  if (tile) paintProgress(tile, selected);
  screen(playingFrom);
  resume.focus({ preventScroll: true });
}
back.addEventListener('click', () => {
  if (app.dataset.screen === 'playback') leavePlayer();
  else browse(origin, true);
});
app.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  if (profile.open) {
    profile.open = false;
    find('summary').focus();
  } else if (!back.hidden) back.click();
  else if (!find('.catalog').hidden && !(event.target === search && search.value)) {
    browse('home');
    find('[data-tab="home"]').focus();
  }
});

// A user-started, interruptible path through the same search and detail controls.
const example = search.dataset.example!;
const steps: [number, () => void][] = [
  [400, () => { search.value = ''; browse('search', false, false); }],
  ...Array.from(example, (_, index): [number, () => void] => [index === 0 ? 500 : 155, () => {
    search.value = example.slice(0, index + 1);
    filter();
  }]),
  [620, () => home.button.classList.add('highlight')],
  [950, () => openDetails(home, home.button, false)],
  [1100, () => chooseSource(home.sources[1])],
];
let step = 0;
let timer: number | undefined;
function stopTour(reset: boolean) {
  clearTimeout(timer);
  timer = undefined;
  tour.removeAttribute('data-running');
  if (reset) {
    step = 0;
    home.button.classList.remove('highlight');
  }
  tourLabel.textContent = step ? 'Resume search demo' : tourStart;
}
function advance() {
  const [delay, action] = steps[step];
  timer = window.setTimeout(() => {
    action();
    if (++step === steps.length) stopTour(true);
    else advance();
  }, delay);
}
tour.addEventListener('click', () => {
  if (timer !== undefined) return stopTour(false);
  if (app.dataset.screen === 'playback') leavePlayer();
  if (reduced.matches) {
    search.value = example;
    browse('search');
    return;
  }
  if (!step) home.source = home.sources[0];
  tour.setAttribute('data-running', '');
  tourLabel.textContent = 'Pause search demo';
  advance();
});
function takeOver() {
  if (timer !== undefined || step) stopTour(true);
}
app.addEventListener('pointerdown', takeOver);
app.addEventListener('keydown', takeOver);
app.addEventListener('focusin', takeOver);
function suspend() {
  if (timer !== undefined) stopTour(false);
  if (clock !== undefined) pause();
}
new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) suspend();
}).observe(app);
document.addEventListener('visibilitychange', () => { if (document.hidden) suspend(); });

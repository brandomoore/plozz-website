const one = <T extends HTMLElement = HTMLElement>(selector: string, parent: ParentNode = document) =>
  parent.querySelector<T>(selector)!;
const all = <T extends HTMLElement = HTMLElement>(selector: string, parent: ParentNode = document) =>
  Array.from(parent.querySelectorAll<T>(selector));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const tv = one('[data-tv]');
const phone = one('[data-phone]');
const home = one('[data-home]');
const viewer = one<HTMLDialogElement>('[data-viewer]');
const browser = one('[data-browser]');
const search = one<HTMLInputElement>('input', browser);
const preferences = one('[data-prefs]');
const details = one('[data-info]');
const player = one('[data-player]');
const strip = one('[data-strip]');
const watchButton = one<HTMLButtonElement>('[data-watch]', strip);
const notice = one('[data-notice]');
const films = all<HTMLButtonElement>('[data-film]').map(card => {
  const { film, name, length, kind, played, year, rating, genre, artUrl, logoUrl, thumbnail } = card.dataset;
  return {
    id: film!, card, name: name!, year, rating, genre: genre!, kind,
    art: artUrl!, logo: logoUrl!, thumbnail: thumbnail!,
    duration: Number(length) * 60,
    time: Math.round(Number(length) * 60 * Number(played) / 100),
    picker: one<HTMLButtonElement>(`[data-pick="${film}"]`, browser),
  };
});
type Film = typeof films[number];
const byId = (id: string | undefined) => films.find(film => film.id === id)!;
const initial = byId(one('[data-controls]', tv).dataset.controls);
const saved = new Set(all('[data-watch]', strip).map(item => byId(item.dataset.watch)));
let selection = initial;
let pocket = byId(watchButton.dataset.watch);

function image(picture: HTMLImageElement, url: string) {
  if (picture.getAttribute('src') === url) return;
  picture.onload = () => {
    if (!reduced.matches) picture.animate([{ opacity: .65 }, { opacity: 1 }], { duration: 240 });
  };
  picture.src = url;
}

function refresh(film: Film) {
  const percent = `${100 * film.time / film.duration}%`;
  const left = `${Math.ceil((film.duration - film.time) / 60)}m`;
  const minutes = film.card.querySelector('[data-minutes]');
  if (minutes) {
    minutes.textContent = left;
    one('.progress i', film.card).style.width = percent;
  }
  for (const controls of all(`[data-controls="${film.id}"]`)) {
    const hasProgress = film.time > 0 && film.time < film.duration;
    const bookmark = one('[data-bookmark]', controls);
    const added = saved.has(film);
    bookmark.setAttribute('aria-pressed', String(added));
    bookmark.setAttribute('aria-label', `${added ? 'Remove from' : 'Add to'} Watchlist: ${film.name}`);
    controls.style.setProperty('--played', percent);
    one('.track', controls).hidden = !hasProgress;
    one('[data-remaining]', controls).textContent = hasProgress ? left : 'Play';
    one('[data-play]', controls).setAttribute('aria-label', `Preview playback controls for ${film.name}`);
    controls.querySelector('[data-details]')?.setAttribute('aria-label', `Details for ${film.name}`);
  }
}

function focusArt(film: Film, surface: HTMLElement) {
  const logo = one<HTMLImageElement>('[data-logo]', surface);
  image(logo, film.logo);
  logo.alt = film.name;
  one('[data-facts]', surface).textContent = surface === phone ? film.genre : `${film.year}  ·  ${film.genre}`;
  one('[data-controls]', surface).dataset.controls = film.id;
  refresh(film);
}

function center(item: HTMLElement) {
  const parent = item.parentElement!;
  const rect = item.getBoundingClientRect();
  const box = parent.getBoundingClientRect();
  if (rect.left < box.left || rect.right > box.right) {
    parent.scrollBy({ left: rect.left - box.left + (rect.width - box.width) / 2, behavior: reduced.matches ? 'instant' : 'smooth' });
  }
}

function select(film: Film) {
  selection.card.setAttribute('aria-pressed', 'false');
  selection = film;
  selection.card.setAttribute('aria-pressed', 'true');
  image(one('[data-tv-art]'), film.art);
  focusArt(film, tv);
  center(film.card);
}

function selectSaved(film: Film) {
  pocket = film;
  phone.hidden = false;
  one('[data-empty]').hidden = true;
  image(one('[data-wall-art]'), film.art);
  image(one('[data-phone-art]'), film.thumbnail);
  focusArt(film, phone);
  for (const item of all('[data-watch]', strip)) {
    item.setAttribute('aria-pressed', String(item.dataset.watch === film.id));
    if (item.dataset.watch === film.id) center(item);
  }
}

let notification: number;
function bookmark(film: Film) {
  const remove = saved.has(film);
  if (remove) {
    saved.delete(film);
    one(`[data-watch="${film.id}"]`, strip).remove();
    if (!saved.size) {
      phone.hidden = true;
      one('[data-empty]').hidden = false;
    } else if (pocket === film) selectSaved(byId(one('[data-watch]', strip).dataset.watch));
  } else {
    saved.add(film);
    const item = watchButton.cloneNode(true) as HTMLButtonElement;
    item.dataset.watch = film.id;
    item.setAttribute('aria-label', film.name);
    one<HTMLImageElement>('img', item).src = one<HTMLImageElement>('img', film.picker).src;
    strip.prepend(item);
    selectSaved(film);
  }
  refresh(film);
  clearTimeout(notification);
  notice.textContent = remove ? 'Removed from Watchlist' : 'Added to Watchlist';
  notification = window.setTimeout(() => { notice.textContent = ''; }, 1900);
}

strip.addEventListener('click', e => {
  const item = e.target instanceof Element && e.target.closest<HTMLElement>('[data-watch]');
  if (item) selectSaved(byId(item.dataset.watch));
});

const slider = one<HTMLInputElement>('input', player);
const pause = one('[data-pause]', player);
let playing = initial;
let timer: number | undefined;
const timestamp = (seconds: number) => [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
  .map((part, i) => i ? String(part).padStart(2, '0') : part).join(':');

function pausePreview() {
  clearInterval(timer);
  timer = undefined;
  pause.setAttribute('aria-label', 'Play');
  pause.setAttribute('aria-pressed', 'true');
}

function seek(time: number) {
  playing.time = Math.max(0, Math.min(playing.duration, time));
  slider.value = String(playing.time);
  const current = timestamp(playing.time);
  one('[data-position]', player).textContent = current;
  slider.setAttribute('aria-valuetext', current);
  if (playing.time === playing.duration) pausePreview();
  refresh(playing);
}

function startPreview() {
  if (playing.time === playing.duration) seek(0);
  pause.setAttribute('aria-label', 'Pause');
  pause.setAttribute('aria-pressed', 'false');
  timer = window.setInterval(() => seek(playing.time + 1), 1000);
}
pause.addEventListener('click', () => timer ? pausePreview() : startPreview());
slider.addEventListener('input', () => seek(slider.valueAsNumber));
for (const skip of all('[data-skip]')) skip.addEventListener('click', () => seek(playing.time + Number(skip.dataset.skip)));
document.addEventListener('visibilitychange', () => { if (document.hidden) pausePreview(); });

function show(section: HTMLElement, label: string) {
  for (const pane of [browser, player, details, preferences]) pane.hidden = pane !== section;
  one('#dialog-heading').textContent = label;
  if (!viewer.open) viewer.showModal();
  else one('[data-dismiss]').focus();
}

function describe(film: Film) {
  image(one('[data-art]', details), film.art);
  one('h3', details).textContent = film.name;
  one('[data-description]', details).textContent = film.genre;
  const minutes = film.duration / 60;
  const duration = `${Math.floor(minutes / 60) ? `${Math.floor(minutes / 60)}h ` : ''}${minutes % 60}m`;
  one('[data-formats]', details).textContent = [film.year, film.rating, film.kind, film.kind === 'Movie' && duration].filter(Boolean).join('  ·  ');
  one('[data-controls]', details).dataset.controls = film.id;
  refresh(film);
  show(details, 'Details');
}

function play(film: Film) {
  playing = film;
  image(one('[data-art]', player), film.art);
  one('h3', player).textContent = film.name;
  slider.max = String(film.duration);
  one('[data-duration]', player).textContent = timestamp(film.duration);
  seek(film.time);
  show(player, 'Playback preview');
  startPreview();
}

for (const controls of all('[data-controls]')) {
  const item = () => byId(controls.dataset.controls);
  one('[data-play]', controls).addEventListener('click', () => play(item()));
  one('[data-bookmark]', controls).addEventListener('click', () => bookmark(item()));
  controls.querySelector('[data-details]')?.addEventListener('click', () => describe(item()));
}

viewer.addEventListener('close', pausePreview);
one('[data-dismiss]', viewer).addEventListener('click', () => viewer.close());
viewer.addEventListener('click', event => { if (event.target === viewer) viewer.close(); });

let mode: string;
function filter() {
  const match = search.value.toLowerCase().trim();
  let count = 0;
  for (const film of films) {
    const included = mode === 'saved' ? saved.has(film) : mode !== 'add' || !saved.has(film);
    film.picker.hidden = !included || !film.name.toLowerCase().includes(match);
    if (!film.picker.hidden) count++;
  }
  const empty = one('[data-no-results]');
  empty.hidden = count > 0;
  empty.textContent = match ? 'No matching titles.' : mode === 'saved' ? 'Your Watchlist is empty.' : 'Every title is on your Watchlist.';
}
search.addEventListener('input', filter);
for (const button of all('[data-view]')) {
  button.addEventListener('click', () => {
    mode = button.dataset.view!;
    if (mode === 'home') return select(initial);
    if (mode === 'settings') return show(preferences, 'Appearance');
    const order = mode === 'saved' ? all('[data-watch]', strip).map(item => byId(item.dataset.watch)) : films;
    for (const film of order) one('.results', browser).append(film.picker);
    search.value = '';
    filter();
    show(browser, mode === 'saved' ? 'Watchlist' : mode === 'add' ? 'Add to Watchlist' : 'Search');
    one('.results', browser).scrollTop = 0;
    search.focus();
  });
}
for (const input of all<HTMLInputElement>('[data-pref]')) {
  input.addEventListener('change', () => home.classList.toggle(input.dataset.pref!, input.checked !== input.defaultChecked));
}

for (const film of films) {
  film.picker.addEventListener('click', () => {
    viewer.close();
    if (mode === 'add') bookmark(film);
    else {
      select(film);
      film.card.focus({ preventScroll: true });
    }
  });
  film.card.addEventListener('click', () => selection === film ? describe(film) : select(film));
  film.card.addEventListener('focus', () => { if (film.card.matches(':focus-visible')) select(film); });
  film.card.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(event.key)) return;
    const row = film.card.parentElement!;
    const index = Array.from(row.children).indexOf(film.card);
    const item = event.key === 'ArrowLeft' ? film.card.previousElementSibling
      : event.key === 'ArrowRight' ? film.card.nextElementSibling
      : all('.titles', home)[event.key === 'ArrowDown' ? 1 : 0].children.item(Math.min(index, 4));
    if (item instanceof HTMLElement) {
      event.preventDefault();
      item.focus({ preventScroll: true });
    }
  });
  document.querySelector(`[data-open="${film.id}"]`)?.addEventListener('click', () => {
    select(film);
    describe(film);
  });
}

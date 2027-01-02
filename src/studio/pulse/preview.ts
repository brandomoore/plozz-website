const one = <T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = document) =>
  root.querySelector<T>(selector)!;
const all = <T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = document) =>
  Array.from(root.querySelectorAll<T>(selector));

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const page = one('.pulse');
document.addEventListener('keydown', () => page.toggleAttribute('data-keyboard', true), true);
document.addEventListener('pointerdown', () => page.removeAttribute('data-keyboard'), true);
const keyboard = () => page.hasAttribute('data-keyboard');
const animate = () => !reduce.matches && !keyboard();

const menu = one<HTMLDetailsElement>('[data-menu]');
const dismissMenu = (event: Event) => {
  if (menu.open && event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
};
document.addEventListener('click', dismissMenu);
document.addEventListener('focusin', dismissMenu);
menu.addEventListener('click', event => {
  if (event.target instanceof Element && event.target.closest('a')) menu.open = false;
});
menu.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.open) {
    menu.open = false;
    one('summary', menu).focus();
  }
});

const phone = one('[data-phone]');
const deck = one('[data-deck]');
const home = one('[data-home]');
const finder = one('[data-finder]');
const search = one<HTMLInputElement>('input', finder);
const queue = one('[data-queue]');
const tv = one('[data-tv]');
const shelf = one('[data-shelf]');
const covers = all<HTMLButtonElement>('[data-cover]');
const miniatures = all<HTMLImageElement>('[data-library] img');
const catalog = all<HTMLButtonElement>('[data-catalog] [data-pick]').map(button => ({
  id: button.dataset.pick!,
  title: one<HTMLImageElement>('img', button).alt,
  artwork: button.dataset.backdrop!,
  logo: button.dataset.logoUrl!,
  reverse: button.hasAttribute('data-reverse'),
  meta: button.dataset.metaText!,
  kind: button.dataset.kind!,
  duration: Number(button.dataset.duration),
  elapsed: Number(button.dataset.elapsed),
  button,
}));
type Movie = typeof catalog[number];
const lookup = (id: string) => catalog.find(item => item.id === id)!;
const current = (root: HTMLElement) => lookup(one('[data-feature]', root).dataset.id!);
const saved = all('[data-pick]:not([hidden])', shelf).map(button => lookup(button.dataset.pick!));
let filter = 'all';

function updateTime(container: HTMLElement, movie: Movie) {
  const progress = one('.track', container);
  progress.hidden = !movie.elapsed;
  one('i', progress).style.transform = `scaleX(${movie.elapsed / movie.duration})`;
  one('[data-time]', container).textContent = movie.elapsed ? `${Math.ceil((movie.duration - movie.elapsed) / 60)}m` : 'Play';
}

function showFeature(root: HTMLElement, movie: Movie) {
  const panel = one('[data-feature]', root);
  if (panel.dataset.id !== movie.id) {
    panel.dataset.id = movie.id;
    const image = one<HTMLImageElement>('[data-art]', panel);
    const logo = one<HTMLImageElement>('[data-logo]', panel);
    const info = one('.info', panel);
    one('.art', panel).querySelector('.outgoing')?.remove();
    info.getAnimations().forEach(animation => animation.cancel());
    if (animate()) {
      const previous = image.cloneNode(false) as HTMLImageElement;
      previous.removeAttribute('data-art');
      previous.className = 'outgoing';
      image.after(previous);
      previous.animate({ opacity: [1, 0] }, { duration: 250, easing: 'ease' }).onfinish = () => previous.remove();
      info.animate({ opacity: [0.3, 1] }, { duration: 200, easing: 'ease' });
    }
    image.src = movie.artwork;
    logo.src = movie.logo;
    logo.alt = movie.title;
    logo.classList.toggle('reverse', movie.reverse);
    one('[data-meta]', panel).textContent = movie.meta;
  }
  const bookmark = one('[data-save]', panel);
  bookmark.setAttribute('aria-pressed', String(saved.includes(movie)));
  bookmark.setAttribute('aria-label', `Save ${movie.title} to Watchlist`);
  bookmark.title = saved.includes(movie) ? 'Remove from Watchlist' : 'Add to Watchlist';
  one('[data-play]', panel).setAttribute('aria-label', `Preview ${movie.title} in the player`);
  updateTime(panel, movie);
}

function findTitles() {
  const searching = !search.parentElement!.hidden;
  const query = search.value.trim().toLocaleLowerCase();
  const results = searching ? catalog.filter(movie => movie.title.toLocaleLowerCase().includes(query)) : saved;
  const grid = one('[data-catalog]');
  for (const item of catalog) item.button.hidden = !results.includes(item);
  grid.append(...results.map(movie => movie.button));
  const empty = one('p', finder);
  empty.hidden = results.length > 0;
  empty.textContent = searching ? 'No matching titles' : 'No saved titles';
  grid.scrollTop = 0;
}

function openView(view: string) {
  home.hidden = view !== 'home';
  finder.hidden = !home.hidden;
  for (const button of all('[data-view]')) {
    button.setAttribute('aria-pressed', String(button.dataset.view === view));
  }
  if (finder.hidden) return;
  one('h3', finder).textContent = view === 'search' ? 'Search' : 'Watchlist';
  search.parentElement!.hidden = view !== 'search';
  search.value = '';
  findTitles();
  if (view === 'search') search.focus({ preventScroll: true });
}

function choosePhone(movie: Movie) {
  openView('home');
  one('.spread', deck).classList.add('used');
  const active = catalog.indexOf(movie);
  covers.forEach((cover, index) => {
    let place = (index - active + catalog.length) % catalog.length;
    if (place > catalog.length / 2) place -= catalog.length;
    cover.dataset.place = String(place);
    cover.disabled = !place || Math.abs(place) > 2;
    if (Math.abs(place) <= 1) miniatures[place + 1].src = one<HTMLImageElement>('img', cover).src;
  });
  showFeature(phone, movie);
}

const stepPhone = (step: number) => choosePhone(catalog[(catalog.indexOf(current(phone)) + step + catalog.length) % catalog.length]);
for (const button of all('[data-view]')) button.onclick = () => openView(button.dataset.view!);
for (const button of all('[data-step]', deck)) button.onclick = () => stepPhone(Number(button.dataset.step));
for (const card of all('[data-cover], [data-pick]', deck)) {
  card.onclick = () => {
    choosePhone(lookup(card.dataset.cover ?? card.dataset.pick!));
    if (keyboard()) one('[data-play]', phone).focus({ preventScroll: true });
  };
}
search.oninput = findTitles;
deck.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !finder.hidden) {
    openView('home');
    one('[data-view=home]').focus();
  } else if (!home.hidden && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
    event.preventDefault();
    stepPhone(event.key === 'ArrowLeft' ? -1 : 1);
  }
});

const feature = one('[data-feature]', phone);
let origin = 0;
feature.onpointerdown = event => {
  if (!event.isPrimary || event.button || (event.target as Element).closest('button')) return;
  origin = event.clientX;
  feature.setPointerCapture(event.pointerId);
};
feature.onpointermove = event => {
  if (!feature.hasPointerCapture(event.pointerId) || reduce.matches) return;
  const dx = Math.max(-120, Math.min(120, event.clientX - origin));
  phone.classList.add('dragging');
  phone.style.transform = `translateX(${dx * .28}px) rotate(${dx * .035}deg)`;
};
feature.onpointerup = event => {
  if (!feature.hasPointerCapture(event.pointerId)) return;
  const dx = event.clientX - origin;
  if (Math.abs(dx) > 38) stepPhone(dx < 0 ? 1 : -1);
};
feature.onlostpointercapture = () => {
  phone.classList.remove('dragging');
  phone.style.transform = '';
};

const filtered = () => saved.filter(movie => filter === 'all' || filter === movie.kind);
function chooseSaved(preferred: Movie | undefined) {
  const matches = filtered();
  const selected = preferred && matches.includes(preferred) ? preferred : matches[0];
  one('.empty', tv).hidden = !!selected;
  one('.tray', tv).hidden = !selected;
  one('[data-feature]', tv).hidden = !selected;
  one('[data-layout]', tv).hidden = !selected;
  for (const button of all<HTMLButtonElement>('[data-step]', tv)) button.disabled = matches.length < 2;
  for (const card of all('[data-pick]', shelf)) {
    const item = lookup(card.dataset.pick!);
    card.hidden = !matches.includes(item);
    card.setAttribute('aria-pressed', String(item === selected));
  }
  if (!selected) return;
  showFeature(tv, selected);
  const card = one('[aria-pressed=true]', shelf);
  shelf.scrollTo({
    left: card.offsetLeft - (shelf.clientWidth - card.offsetWidth) / 2,
    behavior: animate() ? 'smooth' : 'instant',
  });
}
function stepSaved(step: number) {
  const matches = filtered();
  chooseSaved(matches[(matches.indexOf(current(tv)) + step + matches.length) % matches.length]);
}
for (const button of all('[data-step]', tv)) button.onclick = () => stepSaved(Number(button.dataset.step));
for (const card of all('[data-pick]', shelf)) card.onclick = () => chooseSaved(lookup(card.dataset.pick!));
shelf.onkeydown = event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    stepSaved(event.key === 'ArrowLeft' ? -1 : 1);
    one('[aria-pressed=true]', shelf).focus({ preventScroll: true });
  }
};
for (const button of all('[data-filter]')) {
  button.onclick = () => {
    filter = button.dataset.filter!;
    for (const option of all('[data-filter]')) option.setAttribute('aria-pressed', String(button === option));
    chooseSaved(current(tv));
  };
}
const layout = one('[data-layout]');
layout.onclick = () => {
  const wide = shelf.classList.toggle('wide');
  layout.title = wide ? 'Show posters' : 'Show landscape cards';
  layout.setAttribute('aria-pressed', String(wide));
  chooseSaved(current(tv));
};

const toast = one('[data-toast]');
let dismiss: number;
for (const root of [phone, tv]) {
  one('[data-save]', root).onclick = () => {
    const movie = current(root);
    const index = saved.indexOf(movie);
    const position = filtered().indexOf(movie);
    if (index === -1) {
      saved.unshift(movie);
      shelf.prepend(one(`[data-pick="${movie.id}"]`, shelf));
    } else {
      saved.splice(index, 1);
    }
    const next = filtered();
    chooseSaved(index === -1 ? movie : current(tv) === movie ? next[Math.min(position, next.length - 1)] : current(tv));
    showFeature(phone, current(phone));
    if (!finder.hidden) findTitles();
    if (root === phone) {
      toast.textContent = index === -1 ? 'Added to Watchlist' : 'Removed from Watchlist';
      toast.classList.add('show');
      clearTimeout(dismiss);
      dismiss = window.setTimeout(() => toast.classList.remove('show'), 1600);
    } else if (!next.length) {
      one('[data-filter][aria-pressed=true]').focus({ preventScroll: true });
    }
  };
}

const night = one('[data-night]');
const enabled = one<HTMLInputElement>('[type=checkbox]', night);
const warmth = one<HTMLInputElement>('[name=warmth]', night);
const dimming = one<HTMLInputElement>('[name=dimming]', night);
function updatePicture() {
  warmth.disabled = dimming.disabled = !enabled.checked;
  page.style.setProperty('--warmth', String(enabled.checked ? warmth.valueAsNumber * .0075 : 0));
  page.style.setProperty('--brightness', String(enabled.checked ? 1 - dimming.valueAsNumber * .005 : 1));
}
night.oninput = updatePicture;
updatePicture();

// The local preview advances the controls over still artwork. It never requests video.
const player = one<HTMLDialogElement>('[data-player]');
const toggle = one('[data-pause]', player);
const timeline = one<HTMLInputElement>('input', player);
const clock = (seconds: number) => new Date(seconds * 1000).toISOString().slice(11, 19);
let playing: Movie;
let timer: number | undefined;

function seek(seconds: number) {
  playing.elapsed = Math.max(0, Math.min(seconds, playing.duration));
  timeline.valueAsNumber = playing.elapsed;
  timeline.setAttribute('aria-valuetext', clock(playing.elapsed));
  one('.time span', player).textContent = clock(playing.elapsed);
  one('.time span:last-child', player).textContent = `-${clock(playing.duration - playing.elapsed)}`;
  if (playing.elapsed === playing.duration) pause(true);
}
function pause(paused: boolean) {
  window.clearInterval(timer);
  timer = undefined;
  if (!paused) {
    if (playing.elapsed === playing.duration) seek(0);
    timer = window.setInterval(() => seek(playing.elapsed + 1), 1000);
  }
  toggle.classList.toggle('paused', paused);
  toggle.setAttribute('aria-label', paused ? 'Play preview' : 'Pause preview');
}
for (const button of all('[data-play]')) {
  button.onclick = () => {
    playing = lookup(button.closest<HTMLElement>('[data-id]')!.dataset.id!);
    one<HTMLImageElement>('.picture', player).src = playing.artwork;
    one('h3', player).textContent = playing.title;
    timeline.max = String(playing.duration);
    seek(playing.elapsed);
    player.showModal();
    pause(false);
  };
}
toggle.onclick = () => pause(timer !== undefined);
timeline.oninput = () => seek(timeline.valueAsNumber);
for (const jump of all('[data-jump]', player)) jump.onclick = () => seek(playing.elapsed + Number(jump.dataset.jump));
one('[data-close]', player).onclick = () => player.close();
player.onclick = event => { if (event.target === player) player.close(); };
document.addEventListener('visibilitychange', () => { if (document.hidden && player.open) pause(true); });
player.onclose = () => {
  pause(true);
  if (playing.elapsed === playing.duration) playing.elapsed = 0;
  const card = one(`[data-pick="${playing.id}"]`, queue);
  card.hidden = !playing.elapsed;
  updateTime(card, playing);
  queue.prepend(card);
  queue.scrollLeft = 0;
  queue.parentElement!.hidden = !catalog.some(item => item.elapsed);
  for (const root of [phone, tv]) {
    if (current(root) === playing) updateTime(one('[data-feature]', root), playing);
  }
};

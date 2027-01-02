export {};

function one<T extends HTMLElement = HTMLElement>(selector: string, parent: ParentNode = document) {
  return parent.querySelector<T>(selector)!;
}

function buttons(selector: string, parent: ParentNode = document) {
  return Array.from(parent.querySelectorAll<HTMLButtonElement>(selector));
}

function label(button: HTMLButtonElement, value: string) {
  button.title = value;
  button.setAttribute('aria-label', value);
}

function pressed(button: HTMLButtonElement, value: boolean) {
  button.setAttribute('aria-pressed', String(value));
}

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const screen = one('#plozz-preview');
const feature = one('.spotlight', screen);
const gallery = one('.catalog', screen);
const covers = one('.covers', gallery);
const search = one<HTMLInputElement>('.search-box input', gallery);
const people = one('.people', screen);
const profileIcon = one('.profile span', screen);
const accounts = buttons('[data-person]', people);
const destinations = buttons('[data-go]', screen);
const providers = buttons('[data-source]');
const player = one('.player', screen);
const start = one<HTMLButtonElement>('.resume', screen);
const play = one<HTMLButtonElement>('.play', player);
const seek = one<HTMLInputElement>('input[type=range]', player);
const save = one<HTMLButtonElement>('.save', screen);
const info = one<HTMLButtonElement>('.info', screen);
const announcement = one('.announcement', screen);
const picture = one<HTMLImageElement>('.backdrop', screen);
const logo = one<HTMLImageElement>('.title-art', screen);
const queue = buttons('[data-continue]', screen);
const programs = buttons('[data-program]', screen);
const films = new Map(buttons('[data-id]', gallery).map(card => {
  const data = card.dataset;
  return [data.id!, {
    card, title: one<HTMLImageElement>('img', card).alt,
    logo: data.logo!, art: data.art!, thumb: data.thumb!, source: data.provider!,
    intro: data.intro!, overview: data.synopsis!, meta: data.meta!, rating: data.rating!, seconds: Number(data.duration) * 60,
  }];
}));
const picks = buttons('[data-pick]');
const saved = buttons('[data-item]');
const phoneCards = new Map(saved.map(card => [card.dataset.item!, card]));
const kinds = buttons('[data-kind]');
const phoneList = one('.saved');
const mix = buttons('[data-channel]');
const solo = one<HTMLButtonElement>('.solo');
const quad = one('.quad');
const dimmer = one<HTMLButtonElement>('.dimmer');

function makeProfile(selected: string, initial: string[]) {
  const positions = new Map(queue.map(tile => {
    const id = tile.dataset.continue!;
    return [id, Math.round(films.get(id)!.seconds * Number(tile.dataset.progress) / 100)];
  }));
  return { selected, watchlist: new Set(initial), positions };
}

const profiles = {
  me: makeProfile(queue[0].dataset.continue!, saved.filter(b => !b.hidden).map(b => b.dataset.item!)),
  family: makeProfile('10', ['16', '10', '4', '7', '27', '30']),
};
let profile = profiles.me;
let kind = 'All';
let station = programs[0];
let interval: number | undefined;
let transfer: Animation | undefined;
let previous = 'home';
let detailParent = 'home';

function changePicture(src: string) {
  if (!reducedMotion.matches && picture.complete) {
    const old = picture.cloneNode();
    picture.nextElementSibling?.remove();
    picture.after(old);
  }
  picture.src = src;
}

picture.addEventListener('load', () => {
  const old = picture.nextElementSibling;
  if (!old) return;
  const fade = old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 280, easing: 'ease-out' });
  fade.onfinish = fade.oncancel = () => old.remove();
});
picture.addEventListener('error', () => {
  picture.nextElementSibling?.remove();
  announcement.textContent = 'Preview artwork unavailable';
});

function showArt(id: string, live: boolean) {
  const item = films.get(id)!;
  if (picture.getAttribute('src') !== item.art) {
    changePicture(item.art);
    one<HTMLImageElement>('.reflected').src = item.thumb;
    logo.src = item.logo;
    logo.alt = item.title;
    logo.classList.toggle('dark-logo', id === '5');
  }
  one('.meta', feature).textContent = live ? `Live TV · ${station.dataset.station}` : item.meta;
  one('.overview', feature).textContent = screen.dataset.view === 'detail' ? item.overview : item.intro;
  one('.origin', feature).textContent = `${item.source} · ${item.rating}`;
  one('.context').textContent = live ? 'IPTV' : item.source;
  announcement.textContent = `${item.title} · ${live ? 'IPTV' : item.source}`;
}

function position() {
  return profile.positions.get(profile.selected) ?? 0;
}

function clock(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = String(Math.floor(seconds / 60) % 60).padStart(2, '0');
  return `${hours ? `${hours}:` : ''}${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}

function updateTime() {
  const total = films.get(profile.selected)!.seconds;
  const elapsed = position();
  const minutes = Math.ceil((total - elapsed) / 60);
  const percent = `${elapsed * 100 / total}%`;
  const progress = elapsed > 0 && elapsed < total;
  const tile = queue.find(tile => tile.dataset.continue === profile.selected);
  if (tile) one('.meter span', tile).style.width = percent;
  one('.meter', start).hidden = !progress;
  one('.meter span', start).style.width = percent;
  one('.remaining', start).textContent = progress
    ? `${minutes >= 60 ? `${Math.floor(minutes / 60)}h ` : ''}${minutes % 60}m` : 'Play';
  one('.elapsed', player).textContent = clock(elapsed);
  one('.duration', player).textContent = clock(total);
  seek.max = String(total);
  seek.value = String(elapsed);
}

function pausePlayer() {
  clearInterval(interval);
  interval = undefined;
  label(play, 'Play');
}

function seekTo(seconds: number) {
  const total = films.get(profile.selected)!.seconds;
  if (seconds >= total) pausePlayer();
  profile.positions.set(profile.selected, Math.max(0, Math.min(seconds, total)));
  updateTime();
}

function playPreview() {
  if (position() >= films.get(profile.selected)!.seconds) seekTo(0);
  label(play, 'Pause');
  interval = window.setInterval(() => seekTo(position() + 1), 1000);
}

function filterGallery() {
  const query = screen.dataset.view === 'search' ? search.value.toLocaleLowerCase().trim() : '';
  const list = screen.dataset.view === 'watchlist';
  if (list) covers.append(...Array.from(profile.watchlist, id => films.get(id)!.card));
  let matches = 0;
  for (const [id, item] of films) {
    item.card.hidden = list ? !profile.watchlist.has(id)
      : !`${item.title} ${item.source} ${item.meta}`.toLocaleLowerCase().includes(query);
    if (!item.card.hidden) matches++;
  }
  const empty = one('.empty', gallery);
  empty.textContent = list ? 'Your Watchlist is empty' : 'No matching titles';
  empty.hidden = matches !== 0;
}

function show(view: string) {
  const live = view === 'live';
  const detail = view === 'detail';
  const grid = ['library', 'watchlist', 'search'].includes(view);
  if (view !== 'player') pausePlayer();
  screen.dataset.view = view;
  feature.hidden = grid || view === 'profiles' || view === 'player';
  player.hidden = view !== 'player';
  people.hidden = view !== 'profiles';
  gallery.hidden = !grid;
  for (const button of destinations) {
    if (button.dataset.go === (detail ? detailParent : view)) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  if (grid) {
    const searching = view === 'search';
    const name = searching ? 'Search' : view === 'library' ? 'Libraries' : 'Watchlist';
    one('h3', gallery).textContent = name;
    one('.context').textContent = name;
    one('.search-box', gallery).hidden = !searching;
    if (view !== 'watchlist') covers.append(...Array.from(films.values(), item => item.card));
    filterGallery();
    if (searching) search.focus({ preventScroll: true });
  }
  if (view === 'profiles') one('.context').textContent = 'Profiles';
  if (!feature.hidden) {
    one('h3', feature).textContent = live ? 'Live TV' : 'Continue Watching';
    queue[0].parentElement!.hidden = live;
    programs[0].parentElement!.hidden = !live;
    for (const tile of queue) pressed(tile, tile.dataset.continue === profile.selected);
    for (const tile of programs) pressed(tile, tile === station);
    showArt(live ? station.dataset.program! : profile.selected, live);
    const highlighted = live ? station : queue.find(b => b.dataset.continue === profile.selected);
    if (!detail && highlighted) reveal(highlighted);
    info.setAttribute('aria-expanded', String(detail));
    label(info, detail ? 'Close details' : 'Show details');
    updateBookmark();
    updateTime();
  }
  const provider = live ? 'IPTV' : films.get(profile.selected)!.source;
  for (const button of providers) pressed(button, !feature.hidden && button.dataset.name === provider);
}

function goBack() {
  const view = screen.dataset.view;
  if (view === 'player') show(previous);
  else if (view === 'detail') show(detailParent);
  else show('home');
}

function select(id: string, detail = false) {
  profile.selected = id;
  detailParent = detail ? screen.dataset.view! : 'home';
  show(detail ? 'detail' : 'home');
  if (detail) info.focus({ preventScroll: true });
}

function reveal(tile: HTMLButtonElement) {
  const row = tile.parentElement!;
  const start = tile.offsetLeft;
  const end = start + tile.offsetWidth;
  const clipped = start < row.scrollLeft || end > row.scrollLeft + row.clientWidth;
  // Cancel an earlier trip even when the newest selection is still in view.
  row.scrollTo({
    left: clipped ? start - one('button', row).offsetLeft : row.scrollLeft,
    behavior: clipped && !reducedMotion.matches ? 'smooth' : 'instant',
  });
}

destinations.forEach(button => button.addEventListener('click', () => show(button.dataset.go!)));
search.addEventListener('input', filterGallery);
for (const [id, item] of films) item.card.addEventListener('click', () => select(id, true));
accounts.forEach(account => account.addEventListener('click', () => {
  profile = account.dataset.person === 'family' ? profiles.family : profiles.me;
  profileIcon.textContent = one('span', account).textContent;
  for (const button of accounts) pressed(button, button === account);
  for (const tile of queue) {
    const id = tile.dataset.continue!;
    one('.meter span', tile).style.width = `${profile.positions.get(id)! * 100 / films.get(id)!.seconds}%`;
  }
  search.value = '';
  kind = 'All';
  renderPhone();
  select(profile.selected);
  one<HTMLButtonElement>('.profile', screen).focus({ preventScroll: true });
}));
info.addEventListener('click', () => {
  if (screen.dataset.view === 'detail') {
    goBack();
    if (detailParent !== 'home') {
      const card = films.get(profile.selected)!.card;
      (card.hidden ? one('[aria-current]', screen) : card).focus({ preventScroll: true });
    }
  } else {
    detailParent = 'home';
    show('detail');
  }
});
screen.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || screen.dataset.view === 'home') return;
  event.preventDefault();
  goBack();
});
screen.addEventListener('keydown', event => {
  if (!(event.target instanceof HTMLButtonElement) || !['ArrowRight', 'ArrowLeft'].includes(event.key)) return;
  const row = screen.dataset.view === 'live' ? programs : queue;
  const index = row.indexOf(event.target);
  if (index < 0) return;
  event.preventDefault();
  const next = row[(index + (event.key === 'ArrowRight' ? 1 : -1) + row.length) % row.length];
  next.focus({ preventScroll: true });
  next.click();
});
queue.forEach(tile => tile.addEventListener('click', () => select(tile.dataset.continue!)));
programs.forEach(tile => tile.addEventListener('click', () => {
  tune(tile.dataset.program!);
  show('live');
}));
providers.forEach(source => source.addEventListener('click', () => {
  if (source.dataset.source === 'iptv') show('live');
  else select(source.dataset.cover!);
}));

start.addEventListener('click', () => {
  previous = screen.dataset.view!;
  one('h3', player).textContent = films.get(profile.selected)!.title;
  show('player');
  playPreview();
  play.focus({ preventScroll: true });
});
one('.player-head button', player).addEventListener('click', () => {
  goBack();
  start.focus({ preventScroll: true });
});
play.addEventListener('click', () => interval === undefined ? playPreview() : pausePlayer());
buttons('[data-seek]', player).forEach(button => button.addEventListener('click', () => seekTo(position() + Number(button.dataset.seek))));
seek.addEventListener('input', () => seekTo(seek.valueAsNumber));
document.addEventListener('visibilitychange', () => { if (document.hidden) pausePlayer(); });
new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) pausePlayer(); }).observe(screen);

function updateBookmark() {
  const stored = profile.watchlist.has(profile.selected);
  pressed(save, stored);
  label(save, stored ? 'Remove from Watchlist' : 'Add to Watchlist');
}

function renderPhone() {
  transfer?.cancel();
  for (const filter of kinds) pressed(filter, filter.dataset.kind === kind);
  for (const pick of picks) {
    const id = pick.dataset.pick!;
    const stored = profile.watchlist.has(id);
    const title = films.get(id)!.title;
    pressed(pick, stored);
    label(pick, stored ? `Remove ${title} from Watchlist` : `Save ${title} to Watchlist`);
  }
  phoneList.append(...Array.from(profile.watchlist, id => phoneCards.get(id)!));
  for (const card of saved) {
    card.hidden = !profile.watchlist.has(card.dataset.item!) || (kind !== 'All' && card.dataset.type !== kind);
  }
  one('p', phoneList).hidden = saved.some(b => !b.hidden);
  phoneList.scrollTop = 0;
}

function toggleSave(id: string, trigger: HTMLButtonElement) {
  const removed = profile.watchlist.delete(id);
  if (!removed) {
    profile.watchlist = new Set([id, ...profile.watchlist]);
    kind = 'All';
  }
  const message = `${films.get(id)!.title} ${removed ? 'removed from' : 'added to'} Watchlist`;
  (trigger === save ? announcement : one('.feedback')).textContent = message;
  renderPhone();
  updateBookmark();
  if (screen.dataset.view === 'watchlist') filterGallery();
  const destination = phoneCards.get(id)!;
  if (trigger === destination) {
    const next = phoneList.querySelector<HTMLButtonElement>('button:not([hidden])');
    (next ?? kinds[0]).focus({ preventScroll: true });
  }
  if (removed || reducedMotion.matches || trigger === save) return;
  const from = trigger.getBoundingClientRect();
  const to = destination.getBoundingClientRect();
  if (to.top < 0 || to.bottom > innerHeight) return;
  const cover = one<HTMLImageElement>('img', trigger);
  const flight = new Image();
  flight.src = cover.src;
  flight.alt = '';
  Object.assign(flight.style, {
    position: 'fixed', pointerEvents: 'none', left: `${from.x}px`, top: `${from.y}px`,
    width: `${from.width}px`, height: `${from.height}px`, borderRadius: '7% / 4.66%',
    transformOrigin: 'top left', zIndex: '5',
  });
  document.body.append(flight);
  transfer = flight.animate([
    { opacity: 1, transform: 'none' },
    { opacity: .85, offset: .73 },
    { opacity: 0, transform: `translate(${to.x - from.x}px, ${to.y - from.y}px) scale(${to.width / from.width}) rotate(5deg)` },
  ], { duration: 430, easing: 'cubic-bezier(.25,.8,.25,1)' });
  transfer.onfinish = transfer.oncancel = () => flight.remove();
}

save.addEventListener('click', () => toggleSave(profile.selected, save));
for (const pick of picks) pick.addEventListener('click', () => toggleSave(pick.dataset.pick!, pick));
for (const card of saved) card.addEventListener('click', () => toggleSave(card.dataset.item!, card));
for (const filter of kinds) filter.addEventListener('click', () => {
  kind = filter.dataset.kind!;
  renderPhone();
});

function tune(id: string) {
  station = programs.find(tile => tile.dataset.program === id)!;
  for (const pane of mix) pressed(pane, pane.dataset.channel === id);
  one('.tuner span').textContent = films.get(id)!.title;
}

function setSolo(full: boolean) {
  quad.classList.toggle('full', full);
  pressed(solo, full);
  label(solo, full ? 'Return to Multiview' : 'Show selected channel only');
}

mix.forEach(pane => pane.addEventListener('click', () => {
  const id = pane.dataset.channel!;
  if (id === station.dataset.program) setSolo(!quad.classList.contains('full'));
  else tune(id);
  if (screen.dataset.view === 'live') show('live');
}));
solo.addEventListener('click', () => setSolo(!quad.classList.contains('full')));
one('.multiview', screen).addEventListener('click', () => {
  setSolo(false);
  const dialog = screen.closest('dialog');
  if (dialog?.open) dialog.close();
});
dimmer.addEventListener('click', () => {
  dimmer.setAttribute('aria-checked', String(dimmer.getAttribute('aria-checked') !== 'true'));
});

show('home');
renderPhone();

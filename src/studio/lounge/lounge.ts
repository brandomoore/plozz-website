import { clock, remaining, viewers } from './library';

const one = <T extends HTMLElement = HTMLElement>(selector: string, parent: ParentNode = document) =>
  parent.querySelector<T>(selector)!;
const all = <T extends HTMLElement = HTMLElement>(selector: string, parent: ParentNode = document) =>
  Array.from(parent.querySelectorAll<T>(selector));
const modal = (id: string) => one<HTMLDialogElement>(`#${id}`);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const compact = matchMedia('(max-width: 760px)');
const mouse = matchMedia('(hover:hover) and (pointer:fine)');
const catalog = all<HTMLButtonElement>('.grid [data-details]').map(button => ({
  button,
  id: Number(button.dataset.details),
  title: one('.name', button).innerText,
  year: one('small', button).innerText,
  kind: button.dataset.media!,
  duration: Number(button.dataset.runtime) * 60,
  rating: button.dataset.rating!,
  genres: button.dataset.genres!.split(' · '),
  score: Number(button.dataset.score).toFixed(1),
  poster: one<HTMLImageElement>('img', button).src,
  thumb: button.dataset.thumb!,
  logo: button.dataset.emblem!,
  backdrop: button.dataset.backdrop!,
}));
type Film = (typeof catalog)[number];
const profiles = viewers.map(viewer => ({
  ...viewer,
  times: new Map(viewer.watching.map((id, i) => [id, Math.round(catalog[id].duration * viewer.progress[i] / 100)])),
  playback: new Map<number, {speed: string; primary: string; secondary: string}>(),
  options: { night: false, progress: true, logos: true },
  current: viewer.watching[0],
}));
let profile = profiles[0];
const elapsed = (film: Film) => profile.times.get(film.id) ?? 0;
const percent = (film: Film) => `${elapsed(film) / film.duration * 100}%`;
const groupButtons = (root: HTMLElement, selector: string, active: HTMLElement) => {
  for (const button of all(selector, root)) button.setAttribute('aria-pressed', String(button === active));
};
const image = (root: ParentNode, selector: string, src: string, alt = '') => {
  const img = one<HTMLImageElement>(selector, root);
  img.src = src;
  img.alt = alt;
  return img;
};
const copy = <T extends HTMLElement>(node: T) => node.cloneNode(true) as T;
const move = (index: number, direction: number, list: HTMLElement[]) =>
  list[index + direction]?.focus();

const home = one('#home');
const commands = one('.commands');
const shelf = one('.shelf');
const tileTemplate = one<HTMLButtonElement>('[data-tile]');
const steppers = all<HTMLButtonElement>('[data-step]');
const panorama = one('.panorama');
const browse = modal('browse');
const details = modal('details');
const viewer = modal('viewer');
const preferences = modal('preferences');
const channels = modal('channels');
const phone = one('.phone');
const phoneList = one('.phone-list');
const phoneCard = one<HTMLButtonElement>('button', phoneList);
const notice = one('.notification');
let messageTimer = 0;

function announce(message: string) {
  clearTimeout(messageTimer);
  notice.textContent = message;
  notice.classList.add('visible');
  messageTimer = window.setTimeout(() => notice.classList.remove('visible'), 1500);
}

function showSave(button: HTMLElement, id: number) {
  const saved = profile.saved.includes(id);
  button.dataset.save = String(id);
  button.setAttribute('aria-pressed', String(saved));
  button.setAttribute('aria-label', saved ? `Remove ${catalog[id].title} from Watchlist` : `Add ${catalog[id].title} to Watchlist`);
  if (details.contains(button)) one('span', button).textContent = saved ? 'Saved' : 'Watchlist';
}

function showPhone(added?: number) {
  const kind = one('[data-kind][aria-pressed="true"]', phone).dataset.kind;
  const cards = profile.saved.filter(id => !kind || catalog[id].kind === kind).map(id => {
    const film = catalog[id];
    const card = copy(phoneCard);
    card.dataset.details = String(id);
    card.setAttribute('aria-label', film.title);
    image(card, 'img', film.poster);
    one('span', card).textContent = film.title;
    one('small', card).textContent = film.year;
    return card;
  });
  phoneList.replaceChildren(...cards);
  phoneList.scrollTop = 0;
  one('.empty', phone).hidden = cards.length > 0;
  if (added !== undefined && !reduced.matches && Number(cards[0]?.dataset.details) === added) {
    cards[0].animate([{ opacity: .2, transform: 'scale(.88)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' });
  }
}

function toggleSave(id: number) {
  const added = !profile.saved.includes(id);
  profile.saved = added ? [id, ...profile.saved] : profile.saved.filter(saved => saved !== id);
  for (const button of all(`[data-save="${id}"]`)) showSave(button, id);
  if (added) groupButtons(phone, '[data-kind]', one('[data-kind]', phone));
  showPhone(added ? id : undefined);
  if (browse.open) showResults();
  if (!details.open) announce(added ? 'Added to Watchlist' : 'Removed from Watchlist');
}

function swapBackdrop(film: Film) {
  const current = one<HTMLImageElement>('img:last-child', panorama);
  if (current.src === film.backdrop) return;
  const next = copy(current);
  next.onload = () => {
    if (profile.current !== film.id) return;
    panorama.dataset.art = String(film.id);
    panorama.replaceChildren(current, next);
    if (reduced.matches) current.remove();
    else {
      const fade = next.animate([{opacity: 0}, {opacity: 1}], {duration: 360, easing: 'ease-out'});
      fade.onfinish = () => current.remove();
    }
  };
  next.onerror = () => announce('Artwork unavailable');
  next.src = film.backdrop;
}

function setPosition(button: HTMLElement, film: Film) {
  const left = remaining(film.duration - elapsed(film));
  one('[data-time]', button).textContent = left;
  one('.meter', button).style.setProperty('--played', percent(film));
  button.setAttribute('aria-label', button.hasAttribute('data-play')
    ? `${elapsed(film) ? 'Resume' : 'Play'} ${film.title} in the player preview`
    : `${film.title}, ${left} left`);
}

let manualScroll = false;
function selectTitle(index: number, align = false, focus = false) {
  const id = profile.watching[index];
  const film = catalog[id];
  if (!film) return;
  const changed = profile.current !== id;
  profile.current = id;
  swapBackdrop(film);
  image(home, '[data-logo]', film.logo, film.title).dataset.item = String(id);
  one('[data-meta]', home).textContent = [film.year, ...film.genres.slice(0, 3)].join('  ·  ');
  if (changed && !reduced.matches) {
    one('.feature').animate([{opacity: .3, transform: 'translateY(6px)'}, {opacity: 1, transform: 'translateY(0)'}], { duration: 240, easing: 'ease-out' });
  }
  const play = one('[data-play]', commands);
  play.dataset.play = String(id);
  setPosition(play, film);
  showSave(one('[data-save]', commands), id);
  const info = one('[data-details]', commands);
  info.dataset.details = String(id);
  info.setAttribute('aria-label', `About ${film.title}`);
  const tiles = all('[data-tile]', shelf);
  tiles.forEach((tile, i) => {
    tile.tabIndex = i === index ? 0 : -1;
    tile.setAttribute('aria-current', String(i === index));
  });
  steppers[0].disabled = index === 0;
  steppers[1].disabled = index === tiles.length - 1;
  const active = tiles[index];
  if (focus) active.focus({preventScroll: true});
  if (!align) return;
  manualScroll = false;
  const rect = active.getBoundingClientRect();
  const edge = parseFloat(getComputedStyle(shelf).paddingLeft);
  if (compact.matches || rect.left < edge - 14 || rect.right > shelf.clientWidth - 15) {
    const left = active.offsetLeft - tiles[0].offsetLeft;
    shelf.scrollTo({left, behavior: reduced.matches ? 'instant' : 'smooth'});
  }
}

const currentIndex = () => profile.watching.indexOf(profile.current);
function drawQueue() {
  shelf.replaceChildren(...profile.watching.map((id, position) => {
    const film = catalog[id];
    const card = copy(tileTemplate);
    card.dataset.tile = String(id);
    for (const img of all<HTMLImageElement>('img', card)) img.loading = position < 4 ? 'eager' : 'lazy';
    image(card, '.landscape', film.thumb);
    image(card, '.emblem', film.logo);
    setPosition(card, film);
    return card;
  }));
  shelf.scrollLeft = 0;
  selectTitle(currentIndex(), true);
}

let hoverTimer = 0;
let hovering: HTMLElement | null = null;
let pointer = '';
shelf.addEventListener('pointerdown', e => {
  manualScroll = true;
  pointer = e.pointerType;
});
shelf.addEventListener('pointermove', e => {
  if (!mouse.matches || e.pointerType !== 'mouse' || !(e.target instanceof Element)) return;
  const button = e.target.closest<HTMLElement>('[data-tile]');
  if (hovering === button) return;
  hovering = button;
  clearTimeout(hoverTimer);
  if (button) hoverTimer = window.setTimeout(() => {
    const index = profile.watching.indexOf(Number(button.dataset.tile));
    selectTitle(index);
  }, 90);
});
shelf.addEventListener('pointerleave', () => {
  clearTimeout(hoverTimer);
  hovering = null;
});
shelf.addEventListener('wheel', () => { manualScroll = true }, {passive:true});
let scrollTimer = 0;
shelf.addEventListener('scroll', () => {
  clearTimeout(scrollTimer);
  if (!manualScroll) return;
  scrollTimer = window.setTimeout(() => {
    if (!manualScroll) return;
    const [first, second] = all('[data-tile]', shelf);
    const nearest = Math.round(shelf.scrollLeft / (second.offsetLeft - first.offsetLeft));
    selectTitle(Math.min(profile.watching.length - 1, Math.max(0, nearest)));
  }, 105);
}, {passive:true});
shelf.addEventListener('click', e => {
  if (!(e.target instanceof Element)) return;
  const button = e.target.closest<HTMLElement>('[data-tile]');
  if (!button) return;
  clearTimeout(hoverTimer);
  const id = Number(button.dataset.tile);
  const preview = id !== profile.current && e.detail !== 0 && pointer === 'touch';
  selectTitle(profile.watching.indexOf(id), true);
  if (!preview) openDetails(id);
});
for (const stepper of steppers) {
  stepper.onclick = () => selectTitle(currentIndex() + Number(stepper.dataset.step), true);
}

home.addEventListener('keydown', e => {
  const target = e.target;
  if (!(target instanceof HTMLElement) || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'Escape') { target.blur(); return }
  const tile = target === home || target.hasAttribute('data-tile');
  if (target === home && e.key === 'Enter') { openDetails(profile.current); return }
  if (tile && (e.key === 'MediaPlayPause' || e.key === ' ')) {
    e.preventDefault();
    openPlayer(profile.current, true);
    return;
  }
  if (!e.key.startsWith('Arrow')) return;
  const horizontal = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
  const vertical = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
  const focusQueue = () => selectTitle(currentIndex(), true, true);
  const menu = () => one('[data-page="home"]', home).focus({preventScroll:true});
  if (tile || target.hasAttribute('data-step')) {
    if (vertical > 0) return;
    if (vertical < 0) one('[data-play]', home).focus();
    else if (horizontal < 0 && currentIndex() === 0) menu();
    else selectTitle(currentIndex() + horizontal, true, true);
  } else if (commands.contains(target)) {
    const buttons = all('button', commands);
    if (vertical < 0) return;
    if (vertical > 0) focusQueue();
    else if (horizontal < 0 && target === buttons[0]) menu();
    else move(buttons.indexOf(target), horizontal, buttons);
  } else if (target.hasAttribute('data-page')) {
    const items = all('[data-page]', home).filter(el => el.offsetWidth);
    if ((horizontal > 0 && !compact.matches) || (vertical < 0 && compact.matches)) focusQueue();
    else move(items.indexOf(target), compact.matches ? horizontal : vertical, items);
  } else return;
  e.preventDefault();
});

const search = one<HTMLInputElement>('input[type=search]', browse);
const sort = one<HTMLSelectElement>('select', browse);
const grid = one('.grid', browse);
let section = 'library';

function posterTime(film: Film) {
  const bar = one('.poster-time', film.button);
  bar.hidden = !elapsed(film);
  bar.style.setProperty('--played', percent(film));
}

function showResults() {
  const kind = one('[data-kind][aria-pressed=true]', browse).dataset.kind;
  const normalize = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const query = normalize(search.value.trim());
  const source = section === 'saved' ? profile.saved.map(id => catalog[id]) : catalog;
  const films = source.filter(film => (!kind || kind === film.kind) &&
    normalize(`${film.title} ${film.year} ${film.genres.join(' ')}`).includes(query));
  if (sort.value === 'name') films.sort((a, b) => a.title.localeCompare(b.title));
  if (sort.value === 'year') films.sort((a, b) => Number(b.year) - Number(a.year));
  films.forEach(posterTime);
  grid.replaceChildren(...films.map(film => film.button));
  const empty = one('.empty', browse);
  empty.hidden = films.length > 0;
  empty.textContent = section === 'saved' && !source.length ? 'Nothing saved yet' : 'No matching titles';
}

function openLibrary(page: string) {
  section = page;
  search.value = '';
  sort.value = 'original';
  one('.query', browse).hidden = page !== 'search';
  one('h2', browse).textContent = page === 'saved' ? 'Watchlist' : page === 'search' ? 'Discover' : 'Library';
  groupButtons(browse, '[data-kind]', one('[data-kind]', browse));
  showResults();
  browse.showModal();
  browse.scrollTop = 0;
  if (page === 'search') search.focus();
}
search.oninput = () => {
  one('h2', browse).textContent = search.value.trim() ? 'Results' : 'Discover';
  showResults();
  browse.scrollTop = 0;
};
sort.onchange = () => { showResults(); browse.scrollTop = 0 };
for (const button of all('[data-kind]')) {
  const parent = button.closest<HTMLElement>('[role="group"]')!;
  button.onclick = () => {
    groupButtons(parent, '[data-kind]', button);
    if (browse.contains(button)) { showResults(); browse.scrollTop = 0 }
    else showPhone();
  };
}

const stack: number[] = [];
function updateDetailActions(film: Film) {
  const play = one('[data-play]', details);
  play.dataset.play = String(film.id);
  one('span', play).textContent = elapsed(film) ? `Resume · ${remaining(film.duration - elapsed(film))} left` : 'Play';
  const restart = one('[data-restart]', details);
  restart.dataset.restart = String(film.id);
  restart.hidden = !elapsed(film);
  showSave(one('[data-save]', details), film.id);
}

function openDetails(id: number) {
  const film = catalog[id];
  stack.push(id);
  const still = one('.still', details);
  still.dataset.art = String(id);
  image(still, 'img', film.backdrop);
  image(details, '[data-logo]', film.logo, film.title).dataset.item = String(id);
  one('.genres', details).textContent = film.genres.join('  ·  ');
  const duration = remaining(film.duration);
  one('.facts span', details).textContent = [film.year, film.kind === 'Series' ? `${duration} episodes` : duration, film.rating].filter(Boolean).join('  ·  ');
  one('.facts span:last-child', details).textContent = `${film.score}/10`;
  updateDetailActions(film);
  const shared = (f: Film) => f.genres.filter(g => film.genres.includes(g)).length;
  const similar = catalog.filter(f => f !== film).sort((a, b) => shared(b) - shared(a));
  all('.related button', details).forEach((button, i) => {
    button.dataset.details = String(similar[i].id);
    image(button, 'img', similar[i].poster, similar[i].title);
  });
  if (!details.open) details.showModal();
  details.scrollTop = 0;
  one('.related', details).scrollLeft = 0;
  one('[data-play]', details).focus({preventScroll:true});
}
function back() {
  if (stack.length < 2) { details.close(); return }
  stack.pop();
  openDetails(stack.pop()!);
}
details.oncancel = e => { e.preventDefault(); back() };
details.onclose = () => { stack.length = 0 };

function applyOptions() {
  document.documentElement.classList.toggle('warm', profile.options.night);
  document.documentElement.classList.toggle('hide-progress', !profile.options.progress);
  document.documentElement.classList.toggle('hide-logos', !profile.options.logos);
  for (const button of all('[data-night]')) button.setAttribute('aria-pressed', String(profile.options.night));
  for (const [name, value] of Object.entries(profile.options)) {
    const input = one<HTMLInputElement>(`[data-option="${name}"]`, preferences);
    input.checked = value;
  }
}
preferences.addEventListener('change', e => {
  const input = e.target;
  if (!(input instanceof HTMLInputElement)) return;
  const option = input.dataset.option;
  if (option === 'night' || option === 'progress' || option === 'logos') {
    profile.options[option] = input.checked;
    applyOptions();
  }
});

const stations = one('.stations', channels);
const expandChannel = one('[data-channel-view]', channels);
function channelView(single: boolean) {
  stations.classList.toggle('single', single);
  expandChannel.setAttribute('aria-pressed', String(single));
  expandChannel.setAttribute('aria-label', single ? 'Back to Multiview' : 'Expand selected channel');
  one('p', channels).textContent = single ? 'Library channel preview' : 'Multiview preview · Select a channel for audio';
}
expandChannel.onclick = () => channelView(!stations.classList.contains('single'));
for (const station of all('[data-channel]', channels)) {
  station.onclick = () => {
    if (station.getAttribute('aria-pressed') === 'true') channelView(!stations.classList.contains('single'));
    else groupButtons(stations, '[data-channel]', station);
  };
}
channels.oncancel = e => {
  if (!stations.classList.contains('single')) return;
  e.preventDefault();
  channelView(false);
};

// Only the clock and controls run in this preview. The picture is local artwork.
function createPlayer(root: HTMLElement) {
  let film = catalog[Number(root.dataset.player)];
  const range = one<HTMLInputElement>('input[type=range]', root);
  const toggle = one('button[data-toggle]', root);
  const speed = one<HTMLSelectElement>('.controls-top select', root);
  const subtitleButton = one('[data-subtitles]', root);
  const tracks = one('.tracks', root);
  const [first, second] = all<HTMLSelectElement>('select', tracks);
  let timer = 0;
  let now = elapsed(film);
  let previous = 0;

  function update(seconds: number) {
    now = Math.max(0, Math.min(film.duration, seconds));
    range.value = String(Math.floor(now));
    range.style.setProperty('--played', `${now / film.duration * 100}%`);
    range.setAttribute('aria-valuetext', `${clock(now)} of ${clock(film.duration)}`);
    one('[data-elapsed]', root).textContent = clock(now);
    one('[data-left]', root).textContent = `−${clock(film.duration - Math.floor(now))}`;
    if (now >= film.duration) pause();
  }
  function commit() {
    profile.times.set(film.id, now === film.duration ? 0 : Math.floor(now));
    if (!profile.watching.includes(film.id) && now >= 5 && now < film.duration) {
      profile.watching.unshift(film.id);
      drawQueue();
    }
    if (film.id === profile.current) setPosition(one('[data-play]', home), film);
    if (browse.open) posterTime(film);
    const card = one(`[data-tile="${film.id}"]`, shelf);
    if (card) setPosition(card, film);
    if (details.open && stack.at(-1) === film.id) updateDetailActions(film);
  }
  function pause() {
    clearInterval(timer);
    timer = 0;
    toggle.setAttribute('aria-pressed', 'false');
    toggle.setAttribute('aria-label', 'Play preview');
    commit();
  }
  function play() {
    if (timer) return;
    if (now === film.duration) update(0);
    previous = performance.now();
    toggle.setAttribute('aria-pressed', 'true');
    toggle.setAttribute('aria-label', 'Pause preview');
    timer = window.setInterval(() => {
      const time = performance.now();
      const delta = (time - previous) / 1000 * Number(speed.value);
      previous = time;
      update(now + delta);
    }, 250);
  }
  function showTracks(show: boolean) {
    tracks.hidden = !show;
    subtitleButton.setAttribute('aria-expanded', String(show));
    if (show) first.focus();
  }
  function selectTracks() {
    second.disabled = !first.value;
    if (!first.value || second.value === first.value) second.value = '';
    for (const option of second.options) option.disabled = Boolean(first.value && option.value === first.value);
    one('[data-tracks]', root).textContent = [first.value, second.value].filter(Boolean).join(' + ');
  }
  function saveOptions() {
    selectTracks();
    profile.playback.set(film.id, {speed: speed.value, primary: first.value, secondary: second.value});
  }
  speed.onchange = saveOptions;
  first.onchange = saveOptions;
  second.onchange = saveOptions;
  subtitleButton.onclick = () => showTracks(tracks.hidden);
  one('[data-hide-tracks]', root).onclick = () => { showTracks(false); subtitleButton.focus() };
  one('[data-night]', root).onclick = () => { profile.options.night = !profile.options.night; applyOptions() };
  toggle.onclick = () => timer ? pause() : play();
  for (const button of all('[data-jump]', root)) {
    button.onclick = () => { update(now + Number(button.dataset.jump)); commit() };
  }
  range.oninput = () => update(range.valueAsNumber);
  range.onchange = commit;
  root.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !tracks.hidden) {
      e.preventDefault();
      showTracks(false);
      subtitleButton.focus();
    }
    if (e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      update(now + (e.key === 'ArrowLeft' ? -10 : 10));
      commit();
    } else if (e.key === 'MediaPlayPause') toggle.click();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && timer) pause() });
  selectTracks();
  return {
    play, pause, toggle, playing: () => Boolean(timer),
    load(id: number, restart = false) {
      if (timer) pause();
      film = catalog[id];
      const settings = profile.playback.get(id);
      speed.value = settings?.speed ?? '1';
      first.value = settings?.primary ?? '';
      second.value = settings?.secondary ?? '';
      selectTracks();
      root.dataset.player = String(id);
      image(root, '.picture', film.backdrop);
      one('.controls-top strong', root).textContent = film.title;
      range.max = String(film.duration);
      update(restart ? 0 : elapsed(film));
      showTracks(false);
    },
  };
}

const inline = one('[data-player]', one('#playback'));
const player = createPlayer(inline);
const expanded = createPlayer(one('[data-player]', viewer));
const inlineId = Number(inline.dataset.player);
function openPlayer(id: number, playing: boolean, restart = false) {
  if (player.playing()) player.pause();
  expanded.load(id, restart);
  viewer.showModal();
  expanded.toggle.focus({preventScroll:true});
  if (playing) expanded.play();
}
viewer.onclose = () => {
  expanded.pause();
  player.load(inlineId);
};
one('[data-expand]', inline).onclick = () => openPlayer(inlineId, player.playing());
new IntersectionObserver(entries => {
  if (!entries[0].isIntersecting && player.playing()) player.pause();
}).observe(inline);

for (const button of all('[data-profile]', preferences)) {
  button.onclick = () => {
    const next = profiles[Number(button.dataset.profile)];
    if (profile !== next) {
      if (player.playing()) player.pause();
      profile = next;
      one('[data-avatar]').textContent = profile.avatar;
      groupButtons(preferences, '[data-profile]', button);
      applyOptions();
      drawQueue();
      for (const save of all('[data-save]')) showSave(save, Number(save.dataset.save));
      groupButtons(phone, '[data-kind]', one('[data-kind]', phone));
      showPhone();
      player.load(inlineId);
    }
    preferences.close();
  };
}
for (const button of all('[data-page]')) {
  button.onclick = () => {
    const page = button.dataset.page!;
    if (page === 'home') { selectTitle(currentIndex(), true, true); return }
    if (player.playing()) player.pause();
    if (page === 'profile' || page === 'appearance') {
      preferences.showModal();
      one(page === 'appearance' ? 'input' : '[data-profile][aria-pressed=true]', preferences).focus();
    } else if (page === 'live') {
      channelView(false);
      channels.showModal();
    } else openLibrary(page);
  };
}
document.addEventListener('click', e => {
  if (!(e.target instanceof Element)) return;
  const button = e.target.closest('button');
  if (!button) return;
  const data = button.dataset;
  if ('details' in data) openDetails(Number(data.details));
  else if ('save' in data) toggleSave(Number(data.save));
  else if ('play' in data || 'restart' in data) openPlayer(Number(data.play ?? data.restart), true, 'restart' in data);
  else if ('back' in data) {
    const dialog = button.closest('dialog')!;
    if (dialog === details) back();
    else if (dialog === channels && stations.classList.contains('single')) channelView(false);
    else dialog.close();
  }
});

for (const row of [grid, stations, one('.related'), one('.actions', details), one('.filters', browse), one('.profiles')]) {
  row.addEventListener('keydown', e => {
    if (!(e.target instanceof HTMLButtonElement) || !e.key.startsWith('Arrow')) return;
    const buttons = all('button', row).filter(btn => btn.offsetWidth);
    const index = buttons.indexOf(e.target);
    const style = getComputedStyle(row);
    const columns = style.display === 'grid' ? style.gridTemplateColumns.split(' ').length : buttons.length;
    e.preventDefault();
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') move(index, e.key === 'ArrowLeft' ? -1 : 1, buttons);
    else if (e.key === 'ArrowUp') {
      if (index >= columns) move(index, -columns, buttons);
      else if (row === grid) one('.filters [aria-pressed=true]', browse).focus();
      else if (row.classList.contains('related')) one('[data-play]', details).focus();
      else if (row.classList.contains('filters') && section === 'search') search.focus();
    } else if (row.classList.contains('filters')) one('button', grid)?.focus();
    else if (row.classList.contains('actions')) one('button', one('.related')).focus();
    else move(index, columns, buttons);
  });
}
search.onkeydown = e => {
  if (e.key === 'ArrowDown' || e.key === 'Enter') {
    e.preventDefault();
    one('button', grid)?.focus();
  }
};

if (!reduced.matches) {
  const entrance = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entrance.unobserve(entry.target);
      if (!reduced.matches) entry.target.animate(
        [{opacity: .76, translate: '0 14px'}, {opacity: 1, translate: '0 0'}],
        {duration: 580, easing: 'cubic-bezier(.22,.72,.24,1)'}
      );
    }
  }, {threshold: .12});
  for (const section of all('.sources nav, .intro, .selection, .phone, .lounge-download h2')) entrance.observe(section);
}

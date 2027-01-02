export {};

const find = <T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = document) =>
  root.querySelector<T>(selector)!;
const all = <T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = document) =>
  Array.from(root.querySelectorAll<T>(selector));

const phone = find('#pocket-phone');
const dialog = find<HTMLDialogElement>('#expanded');
const base = find('.base', phone);
const home = find('.home', base);
const detail = find('.detail', phone);
const player = find('.player', phone);
const search = find('[data-panel="search"]', base);
const watchlist = find('[data-panel="watchlist"]', base);
const downloads = find('[data-panel="downloads"]', base);
const input = find<HTMLInputElement>('input', search);
const slides = all('.feature', home);
const features = find('.features', home);
const dots = all('.pages i', home);
const slider = find<HTMLInputElement>('input', player);
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const behavior = (): ScrollBehavior => reduce.matches ? 'instant' : 'smooth';

// The server-rendered search results are the catalog. Only the demo state lives here.
const titles = all<HTMLButtonElement>('.tile', search).map(tile => {
  const data = tile.dataset;
  const duration = Number(data.runtime) * 60;
  return {
    tile, id: data.title!, name: tile.getAttribute('aria-label')!,
    logo: data.logo!, thumb: data.thumb!, backdrop: data.backdrop!, genres: data.genres!, facts: data.facts!,
    kind: data.kind!, duration, elapsed: Math.round(Number(data.progress) * duration / 100),
  };
});
type Item = (typeof titles)[number];
const saved = titles.filter(item => item.tile.hasAttribute('data-saved'));
const copies = titles.filter(item => item.tile.hasAttribute('data-downloaded'));
const trail: Item[] = [];
let at = 0;
let activePanel = 'home';
let filter = 'all';
let origin: HTMLElement;
let playing: Item | undefined;
let clock: number | undefined;
let message: number | undefined;

function announce(text: string) {
  const notice = find('.notice', phone);
  clearTimeout(message);
  notice.textContent = text;
  message = window.setTimeout(() => notice.textContent = '', 1550);
}

function progress(element: HTMLElement, item: Item) {
  const started = item.elapsed > 0 && item.elapsed < item.duration;
  find('.progress', element).hidden = !started;
  find('.progress i', element).style.width = `${item.elapsed / item.duration * 100}%`;
  find('.time', element).textContent = started ? `${Math.ceil((item.duration - item.elapsed) / 60)}m` : 'Play';
}

function updateCommands(container: HTMLElement, item: Item) {
  const bookmark = find('[data-save]', container);
  const kept = saved.includes(item);
  bookmark.setAttribute('aria-pressed', String(kept));
  bookmark.setAttribute('aria-label', kept ? 'Remove from Watchlist' : 'Add to Watchlist');
  const play = find('[data-play]', container);
  play.setAttribute('aria-label', `Preview playback of ${item.name}`);
  progress(play, item);
  if (container === home) {
    find('[data-info]', home).setAttribute('aria-label', `Details for ${item.name}`);
  } else {
    const copy = find('[data-copy]', container);
    const downloaded = copies.includes(item);
    copy.setAttribute('aria-pressed', String(downloaded));
    copy.setAttribute('aria-label', downloaded ? 'Remove from demo Downloads' : 'Add to demo Downloads');
  }
}

function renderTiles(parent: HTMLElement, items: Item[]) {
  const list = parent === detail ? find('.related', detail) : find('.grid, .copies', parent);
  list.replaceChildren(...items.map(item => {
    const tile = item.tile.cloneNode(true) as HTMLButtonElement;
    tile.hidden = false;
    if (parent === downloads) {
      find<HTMLImageElement>('img', tile).src = item.thumb;
      find('small', tile).textContent = item.facts;
    }
    return tile;
  }));
  if (parent !== detail) find('p', parent).hidden = items.length > 0;
}

function refreshList() {
  if (activePanel === 'watchlist') {
    renderTiles(watchlist, saved.filter(item => filter === 'all' || item.kind === filter));
  }
  if (activePanel === 'downloads') renderTiles(downloads, copies);
}

function showPanel(id: string) {
  activePanel = id;
  all('[data-panel]', base).forEach(panel => panel.hidden = panel.dataset.panel !== id);
  for (const button of all('[data-tab]', base)) {
    if (button.dataset.tab === id) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  refreshList();
  if (id === 'search') input.focus({ preventScroll: true });
  if (id === 'home') features.scrollLeft = at * features.clientWidth;
}

input.addEventListener('input', () => {
  const term = input.value.trim().toLowerCase();
  let count = 0;
  for (const item of titles) {
    item.tile.hidden = !item.name.toLowerCase().includes(term);
    if (!item.tile.hidden) count++;
  }
  find('.scroller', search).scrollTop = 0;
  find('p', search).hidden = count > 0;
  find('h4', search).textContent = term ? 'Top Results' : 'Discover';
});

function featured() {
  return titles[Number(slides[at].dataset.title)];
}

function current() {
  return trail.at(-1) ?? featured();
}

function layers() {
  const hasDetail = trail.length > 0;
  detail.classList.toggle('active', hasDetail);
  player.classList.toggle('active', Boolean(playing));
  detail.inert = !hasDetail || Boolean(playing);
  player.inert = !playing;
  base.inert = hasDetail || Boolean(playing);
  phone.toggleAttribute('data-layer', base.inert);
}

function setLogo(image: HTMLImageElement, item: Item) {
  image.src = item.logo;
  image.style.filter = item.id === '5' ? 'invert(1)' : '';
}

function showDetail(item: Item) {
  detail.setAttribute('aria-label', item.name);
  find<HTMLImageElement>('.art', detail).src = item.backdrop;
  const logo = find<HTMLImageElement>('.mark', detail);
  setLogo(logo, item);
  logo.alt = item.name;
  find('.genres', detail).textContent = item.genres;
  find('.facts', detail).textContent = item.facts;
  updateCommands(detail, item);
  const genres = item.genres.split('  ·  ');
  const overlap = (other: Item) => genres.filter(genre => other.genres.includes(genre)).length;
  const related = titles.filter(other => other !== item && overlap(other))
    .sort((a, b) => overlap(b) - overlap(a));
  find('h3', detail).textContent = related.length ? 'More like this' : 'From your library';
  if (!related.length) related.push(...titles.filter(other => other !== item));
  renderTiles(detail, related.slice(0, 8));
  find('.related', detail).scrollLeft = 0;
  layers();
  find('[data-back]', detail).focus({ preventScroll: true });
}

function openDetail(item: Item, from: HTMLElement) {
  if (!trail.length) origin = from;
  trail.push(item);
  showDetail(item);
}

function toggle(item: Item, list: Item[]) {
  const wasSaved = list.includes(item);
  if (wasSaved) list.splice(list.indexOf(item), 1);
  else list.unshift(item);
  announce(`${wasSaved ? 'Removed from' : 'Added to'} ${list === saved ? 'Watchlist' : 'demo Downloads'}`);
  updateCommands(home, featured());
  if (trail.length) updateCommands(detail, item);
}

function time(seconds: number) {
  const two = (n: number) => String(n).padStart(2, '0');
  const hours = Math.floor(seconds / 3600);
  return `${hours ? `${hours}:` : ''}${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
}

function seek(seconds: number) {
  if (!playing) return;
  playing.elapsed = Math.min(Math.max(0, seconds), playing.duration);
  slider.value = String(playing.elapsed);
  slider.setAttribute('aria-valuetext', time(playing.elapsed));
  find('.timestamps :first-child', player).textContent = time(playing.elapsed);
  find('.timestamps :last-child', player).textContent = `−${time(playing.duration - playing.elapsed)}`;
  if (playing.elapsed === playing.duration) pause(true);
}

function pause(paused: boolean) {
  clearInterval(clock);
  clock = undefined;
  if (!paused && playing) {
    if (playing.elapsed === playing.duration) seek(0);
    clock = window.setInterval(() => { if (playing) seek(playing.elapsed + 1); }, 1000);
  }
  const button = find('[data-pause]', player);
  button.setAttribute('aria-label', paused ? 'Play preview' : 'Pause preview');
  button.setAttribute('aria-pressed', String(paused));
}

function start(item: Item) {
  playing = item;
  for (const image of all<HTMLImageElement>('img', player)) image.src = item.thumb;
  find('strong', player).textContent = item.name;
  slider.max = String(item.duration);
  seek(item.elapsed);
  pause(false);
  layers();
  find('[data-back]', player).focus({ preventScroll: true });
}

const queue = find('.queue', home);
const queueTemplate = find('button', queue).cloneNode(true) as HTMLButtonElement;
function updateQueue(item: Item) {
  queue.querySelector(`[data-title="${item.id}"]`)?.remove();
  if (item.elapsed > 0 && item.elapsed < item.duration) {
    const tile = queueTemplate.cloneNode(true) as HTMLButtonElement;
    tile.dataset.title = item.id;
    tile.setAttribute('aria-label', `Details for ${item.name}`);
    find<HTMLImageElement>('img', tile).src = item.thumb;
    setLogo(find<HTMLImageElement>('.short-logo', tile), item);
    progress(tile, item);
    queue.prepend(tile);
    queue.scrollLeft = 0;
  }
  find('h3', home).hidden = !queue.childElementCount;
}

function stop() {
  if (!playing) return;
  pause(true);
  updateQueue(playing);
  playing = undefined;
  updateCommands(home, featured());
  if (trail.length) updateCommands(detail, current());
}

slider.addEventListener('input', () => seek(Number(slider.value)));
document.addEventListener('visibilitychange', () => { if (document.hidden && playing) pause(true); });
new IntersectionObserver(([entry]) => {
  if (playing && !entry.isIntersecting) pause(true);
}).observe(phone);

function back() {
  if (playing) {
    stop();
    layers();
    find('[data-play]', trail.length ? detail : home).focus({ preventScroll: true });
  } else if (trail.length) {
    trail.pop();
    if (trail.length) return showDetail(current());
    layers();
    refreshList();
    const target = origin.isConnected ? origin : base.querySelector<HTMLElement>(
      `[data-panel="${activePanel}"] [data-title="${origin.dataset.title}"]`,
    ) ?? find('[aria-current]', base);
    target.focus({ preventScroll: true });
  }
}

function expand(mode: 'current' | 'detail' | 'downloads', item?: Item) {
  if (mode !== 'current') {
    stop();
    trail.length = 0;
    layers();
    showPanel(mode === 'detail' ? 'home' : 'downloads');
  }
  find('.mount', dialog).append(phone);
  dialog.showModal();
  if (item) openDetail(item, find('[aria-current]', base));
}

function collapse() {
  dialog.close();
  stop();
  layers();
  find('#preview').append(phone);
}

find('.dismiss', dialog).addEventListener('click', collapse);
dialog.addEventListener('click', event => { if (event.target === dialog) collapse(); });
dialog.addEventListener('cancel', event => {
  event.preventDefault();
  if (trail.length || playing) back();
  else collapse();
});
find('[data-expand]').addEventListener('click', () => expand('current'));
find('[data-downloads]').addEventListener('click', () => expand('downloads'));
for (const button of all('[data-open]')) {
  button.addEventListener('click', () => expand('detail', titles[Number(button.dataset.open)]));
}

phone.addEventListener('click', event => {
  const button = event.target instanceof Element && event.target.closest('button');
  if (!button) return;
  const data = button.dataset;
  if (data.tab) showPanel(data.tab);
  else if (data.title) openDetail(titles[Number(data.title)], button);
  else if (data.info !== undefined) openDetail(featured(), button);
  else if (data.back !== undefined) back();
  else if (data.play !== undefined) start(current());
  else if (data.save !== undefined) toggle(current(), saved);
  else if (data.copy !== undefined) toggle(current(), copies);
  else if (data.pause !== undefined) pause(clock !== undefined);
  else if (data.skip && playing) seek(playing.elapsed + Number(data.skip));
  else if (data.kind) {
    filter = data.kind;
    for (const option of all('.filters button', base)) option.setAttribute('aria-pressed', String(option === button));
    refreshList();
  }
});

function goTo(index: number) {
  features.scrollTo({ left: ((index + slides.length) % slides.length) * features.clientWidth, behavior: behavior() });
}
find('.pages', home).addEventListener('click', () => goTo(at + 1));
features.addEventListener('scroll', () => {
  if (!features.clientWidth) return;
  const index = Math.round(features.scrollLeft / features.clientWidth);
  if (index === at || !slides[index]) return;
  const focused = slides[at] === document.activeElement;
  at = index;
  slides.forEach((slide, i) => {
    slide.inert = i !== at;
    dots[i].classList.toggle('selected', i === at);
  });
  updateCommands(home, featured());
  find<HTMLImageElement>('.art', slides[at]).src = featured().backdrop;
  if (focused) slides[at].focus({ preventScroll: true });
});
new ResizeObserver(() => {
  if (features.clientWidth) features.scrollLeft = at * features.clientWidth;
}).observe(features);

phone.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !dialog.open) return back();
  if (!(event.target instanceof Node) || !home.contains(event.target) || queue.contains(event.target)) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    goTo(at + (event.key === 'ArrowLeft' ? -1 : 1));
  }
});

// The first detail page slides over Home, so a rightward drag can reveal it again.
const cover = find('.hero-art', detail);
cover.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0 || trail.length !== 1 || playing) return;
  const width = detail.clientWidth;
  const start = new DOMMatrixReadOnly(getComputedStyle(detail).transform).m41;
  let last = event.clientX;
  let time = event.timeStamp;
  let speed = 0;
  let distance = 0;
  cover.setPointerCapture(event.pointerId);
  const move = (e: PointerEvent) => {
    if (e.pointerId !== event.pointerId) return;
    distance = Math.max(0, start + e.clientX - event.clientX);
    speed = (e.clientX - last) / Math.max(8, e.timeStamp - time);
    last = e.clientX;
    time = e.timeStamp;
    const fraction = Math.min(1, distance / width);
    phone.setAttribute('data-returning', '');
    detail.style.transform = `translateX(${distance}px)`;
    base.style.transform = `translateX(${(fraction - 1) * 14}%)`;
    base.style.opacity = String(.42 + .58 * fraction);
  };
  const end = (e: PointerEvent) => {
    if (e.pointerId !== event.pointerId) return;
    cover.removeEventListener('pointermove', move);
    cover.removeEventListener('pointerup', end);
    cover.removeEventListener('pointercancel', end);
    cover.removeEventListener('lostpointercapture', end);
    phone.removeAttribute('data-returning');
    detail.style.transform = base.style.transform = base.style.opacity = '';
    if (e.timeStamp - time > 50) speed = 0;
    if (e.type === 'pointerup' && speed > -.2 && (distance > width * .4 || speed > .55)) back();
  };
  cover.addEventListener('pointermove', move);
  cover.addEventListener('pointerup', end);
  cover.addEventListener('pointercancel', end);
  cover.addEventListener('lostpointercapture', end);
});

const shelf = find('#shelf');
const [prev, next] = all<HTMLButtonElement>('[data-move]');
function edges() {
  prev.disabled = shelf.scrollLeft < 2;
  next.disabled = shelf.scrollWidth - shelf.clientWidth - shelf.scrollLeft < 2;
}
shelf.addEventListener('scroll', edges);
new ResizeObserver(edges).observe(shelf);
for (const button of [prev, next]) {
  button.addEventListener('click', () => {
    shelf.scrollBy({ left: Number(button.dataset.move) * shelf.clientWidth * .72, behavior: behavior() });
  });
}

// Native momentum and snap handle touch and trackpads. Add direct dragging for a mouse.
for (const strip of all('[data-strip]')) {
  if (strip !== features) strip.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const target = event.target;
    if (!(target instanceof HTMLButtonElement)) return;
    const neighbor = event.key === 'ArrowLeft' ? target.previousElementSibling : target.nextElementSibling;
    if (!(neighbor instanceof HTMLButtonElement)) return;
    event.preventDefault();
    neighbor.focus({ preventScroll: true });
    neighbor.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: behavior() });
  });
  let suppress = false;
  strip.addEventListener('click', event => {
    if (suppress) event.stopImmediatePropagation();
  }, true);
  strip.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button !== 0 || strip.childElementCount < 2 || strip.scrollWidth <= strip.clientWidth) return;
    const start = strip.scrollLeft;
    const x = event.clientX;
    const [one, two] = all(':scope > button', strip);
    const step = two.offsetLeft - one.offsetLeft;
    let last = x;
    let time = event.timeStamp;
    let velocity = 0;
    const move = (e: PointerEvent) => {
      if (!suppress) {
        if (Math.abs(e.clientX - x) < 5) return;
        strip.setPointerCapture(e.pointerId);
        strip.setAttribute('data-moving', '');
        suppress = true;
      }
      velocity = (last - e.clientX) / Math.max(8, e.timeStamp - time);
      last = e.clientX;
      time = e.timeStamp;
      strip.scrollLeft = start + x - last;
    };
    const end = (e: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      if (!suppress) return;
      const fling = reduce.matches || e.timeStamp - time > 50 ? 0 : Math.max(-step, Math.min(step, velocity * 150));
      const target = e.type === 'pointercancel' ? start : Math.round((strip.scrollLeft + fling) / step) * step;
      strip.removeAttribute('data-moving');
      strip.scrollTo({ left: target, behavior: behavior() });
      window.setTimeout(() => suppress = false, 0);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  });
}

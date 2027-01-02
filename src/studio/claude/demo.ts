import { collection, profiles, progress, remaining } from './household';

type Page = 'home' | 'library' | 'watchlist' | 'search';
const headings = { home: 'Continue Watching', library: 'All Libraries', watchlist: 'Watchlist', search: 'Search' };

// The two screens share a household, but keep their own navigation and focus.
const household = profiles.map(profile => ({
  ...profile,
  saved: [...profile.saved],
  positions: new Map(profile.watching.map(id => [id, progress(id)] as const)),
  row: 'watching',
  layout: 'landscape',
}));
let viewer = household[0];

function createScreen(root: HTMLElement) {
  const find = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const buttons = (selector: string) => root.querySelectorAll<HTMLButtonElement>(selector);
  const workspace = find('.workspace');
  const tiles = find('.tiles');
  const cards = new Map(Array.from(buttons('[data-id]'), card => [Number(card.dataset.id), card] as const));
  const library = [...collection].sort((a, b) => cards.get(a)!.dataset.name!.localeCompare(cards.get(b)!.dataset.name!));
  const logo = find<HTMLImageElement>('.wordmark');
  const bookmark = find<HTMLButtonElement>('.bookmark');
  const play = find<HTMLButtonElement>('.play');
  const search = find<HTMLInputElement>('input[type="search"]');
  const previous = find<HTMLButtonElement>('.previous');
  const next = find<HTMLButtonElement>('.next');
  const sheet = find('.sheet');
  const player = find('[data-player]');
  const position = find<HTMLInputElement>('[data-player] input');
  const firstPage = root.dataset.page as Page;
  let page = firstPage;
  let selected = viewer.watching[0];
  let kind = 'all';
  let visible: number[] = [];
  let origin: HTMLElement;
  let noticeTimer: number;

  function updateActions() {
    const saved = viewer.saved.includes(selected);
    const label = saved ? 'Remove from Watchlist' : 'Add to Watchlist';
    bookmark.title = label;
    bookmark.setAttribute('aria-label', label);
    bookmark.setAttribute('aria-pressed', String(saved));
    const watched = viewer.positions.get(selected) ?? 0;
    const minutes = Number(cards.get(selected)!.dataset.minutes);
    const bar = find('.play .progress');
    bar.hidden = !watched;
    bar.style.setProperty('--progress', `${watched * 100}%`);
    find('.left').textContent = watched ? remaining(Math.ceil(minutes * (1 - watched))) : 'Play';
  }

  function preview(id: number) {
    const card = cards.get(id)!;
    const item = card.dataset;
    selected = id;
    const art = find<HTMLImageElement>('.art img');
    if (art.getAttribute('src') !== item.art) {
      const replacement = art.cloneNode() as HTMLImageElement;
      replacement.src = item.art!;
      art.replaceWith(replacement);
    }
    logo.src = card.querySelector<HTMLImageElement>('.caption img')!.src;
    logo.alt = item.name!;
    find('.facts').textContent = item.facts!;
    find('.extra').textContent = item.extra!;
    play.setAttribute('aria-label', `Preview playback controls for ${item.name}`);
    for (const [key, tile] of cards) {
      if (key === id && page === 'home') tile.setAttribute('aria-current', 'true');
      else tile.removeAttribute('aria-current');
    }
    updateActions();
  }

  function arrows() {
    previous.disabled = tiles.scrollLeft < 2;
    next.disabled = tiles.scrollLeft + tiles.clientWidth >= tiles.scrollWidth - 2;
  }

  function render() {
    const home = page === 'home';
    const watchlist = page === 'watchlist' || (home && viewer.row === 'saved');
    const posters = !home || viewer.layout === 'posters';
    root.dataset.page = page;
    root.toggleAttribute('data-posters', posters);
    find('.row-heading h3').textContent = watchlist ? headings.watchlist : headings[page];
    for (const button of buttons('[data-destination]')) {
      if (button.dataset.destination === page) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
    for (const button of buttons('[data-kind]')) {
      button.setAttribute('aria-pressed', String(button.dataset.kind === kind));
    }
    const source = watchlist ? viewer.saved : home ? [...viewer.positions.keys()] : library;
    const query = search.value.trim().toLowerCase();
    const ordered = source.filter(id => {
      const { name, type } = cards.get(id)!.dataset;
      return (kind === 'all' || type === kind) && name!.toLowerCase().includes(query);
    });
    if (ordered.join() !== visible.join()) {
      visible = ordered;
      tiles.replaceChildren(...visible.map(id => cards.get(id)!));
    }
    for (const id of visible) {
      const tile = cards.get(id)!;
      tile.hidden = false;
      const cover = tile.querySelector<HTMLImageElement>('.cover')!;
      const src = posters ? tile.dataset.poster! : tile.dataset.thumb!;
      if (cover.getAttribute('src') !== src) cover.src = src;
      const progressBar = tile.querySelector<HTMLElement>('.progress')!;
      const watched = viewer.positions.get(id);
      progressBar.hidden = !watched;
      progressBar.style.setProperty('--progress', `${(watched ?? 0) * 100}%`);
      if (!home) tile.removeAttribute('aria-current');
    }
    const empty = find('.empty');
    empty.hidden = visible.length !== 0;
    empty.textContent = watchlist && kind === 'all' ? 'Your Watchlist is empty.' :
      home ? 'Nothing in progress.' : 'No matches.';
    if (root.hasAttribute('data-info') || !player.hidden) updateActions();
    else if (home) preview(visible.includes(selected) ? selected : (visible[0] ?? viewer.watching[0]));
    requestAnimationFrame(arrows);
  }

  function navigate(to: Page) {
    page = to;
    kind = 'all';
    search.value = '';
    root.removeAttribute('data-info');
    render();
    tiles.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    if (page === 'search') search.focus({ preventScroll: true });
  }

  function details(id: number, trigger: HTMLElement) {
    origin = trigger;
    preview(id);
    root.setAttribute('data-info', '');
    find('.back').focus({ preventScroll: true });
  }

  function back() {
    root.removeAttribute('data-info');
    render();
    if (origin.isConnected) origin.focus({ preventScroll: true });
    else find('[aria-current="page"]').focus({ preventScroll: true });
  }

  function highlight(id: number) {
    if (page !== 'home' || selected === id) return;
    preview(id);
    const frame = tiles.getBoundingClientRect();
    const card = cards.get(id)!.getBoundingClientRect();
    if (card.right > frame.right) tiles.scrollBy({ left: card.right - frame.right + 8 });
    else if (card.left < frame.left) tiles.scrollBy({ left: card.left - frame.left - 8 });
  }

  for (const [id, tile] of cards) {
    let hoverTimer: number;
    tile.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse' || page !== 'home') return;
      hoverTimer = window.setTimeout(() => {
        if (page === 'home' && selected !== id && tile.matches(':hover')) preview(id);
      }, 160);
    });
    tile.addEventListener('pointerleave', () => window.clearTimeout(hoverTimer));
    tile.addEventListener('focus', () => {
      if (tile.matches(':focus-visible')) highlight(id);
    });
    tile.addEventListener('click', () => {
      if (page !== 'home' || selected === id) details(id, tile);
      else highlight(id);
    });
    tile.addEventListener('keydown', event => {
      if (page !== 'home' || !['ArrowRight', 'ArrowLeft'].includes(event.key)) return;
      event.preventDefault();
      const target = visible[visible.indexOf(id) + (event.key === 'ArrowLeft' ? -1 : 1)];
      if (target === undefined) return;
      highlight(target);
      cards.get(target)!.focus({ preventScroll: true });
    });
  }
  for (const button of buttons('[data-destination]')) {
    button.addEventListener('click', () => navigate(button.dataset.destination as Page));
  }
  for (const button of buttons('[data-kind]')) {
    button.addEventListener('click', () => {
      kind = button.dataset.kind!;
      tiles.scrollTop = 0;
      render();
    });
  }
  search.addEventListener('input', render);
  tiles.addEventListener('scroll', arrows, { passive: true });
  new ResizeObserver(arrows).observe(tiles);
  previous.addEventListener('click', () => tiles.scrollBy({ left: -tiles.clientWidth * .8 }));
  next.addEventListener('click', () => tiles.scrollBy({ left: tiles.clientWidth * .8 }));
  const info = find('.info');
  info.addEventListener('click', () => details(selected, info));
  find('.back').addEventListener('click', back);
  bookmark.addEventListener('click', () => {
    const index = viewer.saved.indexOf(selected);
    if (index === -1) viewer.saved.unshift(selected);
    else viewer.saved.splice(index, 1);
    refresh();
    const status = find('.notice');
    status.textContent = index === -1 ? 'Added to Watchlist' : 'Removed from Watchlist';
    window.clearTimeout(noticeTimer);
    noticeTimer = window.setTimeout(() => { status.textContent = ''; }, 1700);
  });

  function settings() {
    for (const button of buttons('[data-row], [data-layout]')) {
      const { row, layout } = button.dataset;
      button.setAttribute('aria-pressed', String(row === viewer.row || layout === viewer.layout));
    }
  }
  function openSheet(edit: boolean) {
    find('.notice').textContent = '';
    workspace.hidden = true;
    sheet.hidden = false;
    find('.switcher').hidden = edit;
    find('.settings').hidden = !edit;
    settings();
    find('.sheet > div:not([hidden]) [aria-pressed="true"]').focus({ preventScroll: true });
  }
  function closeSheet() {
    const editing = !find('.settings').hidden;
    sheet.hidden = true;
    workspace.hidden = false;
    if (editing) {
      navigate('home');
      refresh();
    }
    find(editing ? '.edit' : '.person').focus({ preventScroll: true });
  }
  find('.person').addEventListener('click', () => openSheet(false));
  find('.edit').addEventListener('click', () => openSheet(true));
  find('.done').addEventListener('click', closeSheet);
  for (const button of buttons('[data-row], [data-layout]')) {
    button.addEventListener('click', () => {
      if (button.dataset.row) viewer.row = button.dataset.row;
      if (button.dataset.layout) viewer.layout = button.dataset.layout;
      settings();
    });
  }

  function closePlayer() {
    player.dispatchEvent(new Event('pause'));
    player.hidden = true;
    workspace.hidden = false;
    const watched = position.valueAsNumber / Number(position.max);
    if (watched === 0 || watched === 1) viewer.positions.delete(selected);
    else viewer.positions.set(selected, watched);
    refresh();
    play.focus({ preventScroll: true });
  }
  play.addEventListener('click', () => {
    const item = cards.get(selected)!.dataset;
    const seconds = Number(item.minutes) * 60;
    find('.notice').textContent = '';
    find<HTMLImageElement>('[data-player] img').src = item.art!;
    find('[data-player] p').textContent = item.name!;
    position.max = String(seconds);
    position.valueAsNumber = Math.round((viewer.positions.get(selected) ?? 0) * seconds);
    workspace.hidden = true;
    player.hidden = false;
    player.dispatchEvent(new Event('play'));
    find('[data-player] .toggle').focus({ preventScroll: true });
  });
  find('[data-close]').addEventListener('click', closePlayer);
  root.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (!player.hidden) closePlayer();
    else if (!sheet.hidden) closeSheet();
    else if (root.hasAttribute('data-info')) back();
  });

  function reset() {
    const switching = !sheet.hidden;
    player.dispatchEvent(new Event('pause'));
    player.hidden = true;
    sheet.hidden = true;
    workspace.hidden = false;
    selected = viewer.watching[0];
    find('.notice').textContent = '';
    find('[data-avatar]').textContent = viewer.avatar;
    find('.person').setAttribute('aria-label', `Switch profile, currently ${viewer.name}`);
    navigate(firstPage);
    if (switching) find('.person').focus({ preventScroll: true });
  }
  reset();
  return { render, reset, cards };
}

const screens = Array.from(document.querySelectorAll<HTMLElement>('[data-app]'), createScreen);
const viewers = document.querySelectorAll<HTMLButtonElement>('[data-viewer]');

function refresh(changeProfile = false) {
  for (const screen of screens) changeProfile ? screen.reset() : screen.render();
  document.querySelectorAll<HTMLImageElement>('[data-print]').forEach((image, i) => {
    const id = viewer.saved[i];
    image.hidden = id === undefined;
    if (!image.hidden) image.src = screens[0].cards.get(id)!.dataset.printSrc!;
  });
}
for (const button of viewers) {
  button.addEventListener('click', () => {
    viewer = household[Number(button.dataset.viewer)];
    for (const choice of viewers) {
      choice.setAttribute('aria-pressed', String(choice.dataset.viewer === button.dataset.viewer));
    }
    refresh(true);
  });
}

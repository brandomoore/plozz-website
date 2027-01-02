const spread = document.querySelector<HTMLElement>('#library')!;
const tv = spread.querySelector<HTMLElement>('.tv')!;
const phone = document.querySelector<HTMLElement>('#watchlist .phone')!;
const catalog = tv.querySelector<HTMLElement>('.catalog')!;
const strip = tv.querySelector<HTMLElement>('.strip')!;
const scene = tv.querySelector<HTMLElement>('.spotlight')!;
const views = tv.querySelector<HTMLElement>('.views')!;
const back = tv.querySelector<HTMLButtonElement>('.back')!;
const order = tv.querySelector<HTMLButtonElement>('.order')!;
const dialog = spread.querySelector('dialog')!;
const mobileGrid = phone.querySelector<HTMLElement>('.mobile-grid')!;
const mobileDetail = phone.querySelector<HTMLElement>('.mobile-detail')!;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

const posters = [...catalog.querySelectorAll<HTMLButtonElement>('[data-open]')];
const titles = new Map(posters.map(item => [item.dataset.open!, item.dataset]));
const saved = new Set([...strip.querySelectorAll<HTMLButtonElement>('[data-open]:not([hidden])')].map(item => item.dataset.open!));
const shelf = spread.dataset.shelf!.split(' ');
let position = Number(spread.dataset.opening);
let filter = 'All';
let mobileSelection: HTMLButtonElement | undefined;

function reveal(element: Element, direction = 0) {
  if (!reduced.matches) {
    element.animate([
      { opacity: .45, transform: `translate(${direction * 9}px, ${direction ? 0 : 4}px)` },
      { opacity: 1, transform: 'translate(0, 0)' },
    ], { duration: 340, easing: 'cubic-bezier(.2,.7,.2,1)' });
  }
}

function describe(surface: HTMLElement, id: string) {
  const film = titles.get(id)!;
  const logo = surface.querySelector<HTMLImageElement>('.logotype')!;
  logo.src = film.logo!;
  logo.alt = film.title!;
  logo.classList.toggle('reverse', id === '5');
  surface.querySelector<HTMLImageElement>('.art img, .scene')!.src = surface === mobileDetail ? film.thumb! : film.scene!;
  surface.querySelector<HTMLElement>('.facts')!.textContent = film.facts!;
  const about = surface.querySelector<HTMLElement>('.about')!;
  about.textContent = film.overview!;
  about.scrollTop = 0;
}

function syncPin(button: HTMLButtonElement) {
  const id = button.dataset.pin!;
  const added = saved.has(id);
  const title = titles.get(id)!.title;
  const action = added ? 'Remove from Watchlist' : 'Add to Watchlist';
  button.setAttribute('aria-pressed', String(added));
  button.setAttribute('aria-label', `${action}: ${title}`);
  if (button.classList.contains('save')) {
    button.title = action;
    button.querySelector('span')!.textContent = action;
  }
}

function filterPhone() {
  let visible = 0;
  for (const item of mobileGrid.querySelectorAll<HTMLButtonElement>('[data-phone]')) {
    item.hidden = !saved.has(item.dataset.phone!) || (filter !== 'All' && item.dataset.kind !== filter);
    if (!item.hidden) visible++;
  }
  const empty = mobileGrid.querySelector<HTMLElement>('.empty')!;
  empty.hidden = visible > 0;
  empty.textContent = filter === 'All' ? 'Your Watchlist is empty.' : filter === 'Movie' ? 'No movies saved.' : 'No TV shows saved.';
  mobileGrid.scrollTop = 0;
}

function closePhoneDetail() {
  const restoreFocus = mobileDetail.contains(document.activeElement);
  mobileDetail.hidden = true;
  phone.querySelector<HTMLElement>('.mobile-browse')!.hidden = false;
  const next = mobileSelection?.hidden ? phone.querySelector<HTMLButtonElement>('[aria-pressed="true"]') : mobileSelection;
  if (restoreFocus) next?.focus({ preventScroll: true });
  mobileSelection = undefined;
}

function toggleSaved(id: string) {
  const still = strip.querySelector<HTMLButtonElement>(`[data-open="${id}"]`)!;
  const card = mobileGrid.querySelector<HTMLButtonElement>(`[data-phone="${id}"]`)!;
  if (saved.has(id)) {
    saved.delete(id);
  } else {
    saved.add(id);
    strip.prepend(still);
    mobileGrid.prepend(card);
  }
  still.hidden = !saved.has(id);
  strip.scrollLeft = 0;
  strip.querySelector<HTMLElement>('.empty')!.hidden = saved.size > 0;
  for (const button of document.querySelectorAll<HTMLButtonElement>(`[data-pin="${id}"]`)) syncPin(button);
  filterPhone();
  if (active === 'Watchlist') renderGrid();
  if (mobileSelection === card) closePhoneDetail();
  if (!card.hidden) {
    reveal(card);
    reveal(still);
  }
  const title = titles.get(id)!.title;
  spread.querySelector<HTMLElement>('[role="status"]')!.textContent = saved.has(id)
    ? `${title} added to Watchlist.` : `${title} removed from Watchlist.`;
}

type Panel = 'Recommended' | 'Browse' | 'Collections' | 'Collection' | 'Watchlist' | 'Details';
let active: Panel = 'Recommended';
let collection: string[] = [];
let collectionName = '';
const path: { panel: Panel; trigger: HTMLButtonElement; scroll: number }[] = [];

function renderGrid() {
  let cards = posters;
  if (active === 'Collection') cards = posters.filter(card => collection.includes(card.dataset.open!));
  if (active === 'Watchlist') cards = posters.filter(card => saved.has(card.dataset.open!));
  const empty = catalog.querySelector<HTMLElement>('.empty')!;
  empty.hidden = cards.length > 0;
  order.hidden = cards.length < 2;
  catalog.replaceChildren(...(order.classList.contains('desc') ? [...cards].reverse() : cards), empty);
  catalog.scrollTop = 0;
}

function show(panel: Panel, id = shelf[position]) {
  active = panel;
  tv.dataset.screen = panel;
  const details = panel === 'Details';
  const parent = path.at(-1);
  back.hidden = !parent;
  views.hidden = !!parent;
  if (parent) {
    const label = parent.panel === 'Collection' ? collectionName : parent.panel;
    back.querySelector('span')!.textContent = panel === 'Collection' ? collectionName : panel === 'Watchlist' ? panel : label;
    back.setAttribute('aria-label', `Back to ${label}`);
  }
  for (const tab of views.querySelectorAll<HTMLButtonElement>('[data-view]')) {
    tab.setAttribute('aria-pressed', String(tab.dataset.view === panel));
  }
  const collections = tv.querySelector<HTMLElement>('.collections')!;
  collections.hidden = panel !== 'Collections';
  tv.querySelector<HTMLElement>('.rail')!.hidden = panel !== 'Recommended';
  scene.hidden = panel !== 'Recommended' && !details;
  catalog.hidden = !scene.hidden || !collections.hidden;
  order.hidden = catalog.hidden;
  if (!catalog.hidden) {
    renderGrid();
    reveal(catalog);
  } else if (!scene.hidden) {
    describe(scene, id);
    scene.querySelector<HTMLElement>('.about')!.hidden = !details;
    const more = scene.querySelector<HTMLButtonElement>('.more')!;
    const pin = scene.querySelector<HTMLButtonElement>('.save')!;
    more.hidden = details;
    more.dataset.open = pin.dataset.pin = id;
    pin.querySelector('span')!.hidden = !details;
    syncPin(pin);
    reveal(scene.querySelector('.art')!);
    reveal(scene.querySelector('.story')!);
  } else {
    reveal(collections);
  }
}

function enter(panel: Panel, trigger: HTMLButtonElement) {
  path.push({ panel: active, trigger, scroll: catalog.scrollTop });
  show(panel, trigger.dataset.open);
  back.focus({ preventScroll: true });
}

function goBack() {
  const last = path.pop()!;
  show(last.panel);
  catalog.scrollTop = last.scroll;
  const fallback = last.panel === 'Recommended' ? tv.querySelector<HTMLButtonElement>('.rail-title')! : catalog.querySelector('button') ?? back;
  const target = last.trigger.isConnected && !last.trigger.hidden ? last.trigger : fallback;
  target.focus({ preventScroll: true });
}

for (const cover of spread.querySelectorAll<HTMLButtonElement>('[data-step]')) {
  cover.addEventListener('click', () => {
    const direction = Number(cover.dataset.step);
    const wrap = (offset: number) => (position + offset + shelf.length) % shelf.length;
    position = wrap(direction);
    for (const wing of spread.querySelectorAll<HTMLButtonElement>('[data-step]')) {
      const film = titles.get(shelf[wrap(Number(wing.dataset.step))])!;
      const image = wing.querySelector('img')!;
      wing.querySelector('source')!.srcset = film.small!;
      image.src = film.poster!;
      wing.querySelector<HTMLElement>('.name')!.textContent = film.title!;
      wing.querySelector<HTMLElement>('.year')!.textContent = film.year!;
      wing.setAttribute('aria-label', `Preview ${film.title} in Plozz`);
      reveal(image, direction);
    }
    path.length = 0;
    show('Recommended');
    spread.querySelector<HTMLElement>('[role="status"]')!.textContent = `Previewing ${titles.get(shelf[position])!.title}.`;
  });
}

tv.addEventListener('click', event => {
  const button = event.target instanceof Element && event.target.closest('button');
  if (!button) return;
  const { view, group, open, pin } = button.dataset;
  if (button === back) goBack();
  else if (button === order) {
    const desc = order.classList.toggle('desc');
    order.setAttribute('aria-label', desc ? 'Sort oldest first' : 'Sort newest first');
    renderGrid();
  } else if (pin) toggleSaved(pin);
  else if (open) enter('Details', button);
  else if (group) {
    collection = group.split(' ');
    collectionName = button.textContent!.trim();
    enter('Collection', button);
  } else if (view === 'Watchlist') enter(view, button);
  else if (view === 'Recommended' || view === 'Browse' || view === 'Collections') show(view);
});

tv.addEventListener('keydown', event => {
  if (event.key === 'Escape' && path.length && !dialog.open) goBack();
  const button = event.target;
  if (!(button instanceof HTMLButtonElement) || !button.matches('.still, .catalog button, .collections button, .views button')) return;
  const siblings = [...button.parentElement!.querySelectorAll<HTMLButtonElement>('button:not([hidden])')];
  const index = siblings.indexOf(button);
  const horizontal = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
  if (horizontal) {
    event.preventDefault();
    siblings.at((index + horizontal) % siblings.length)?.focus();
  } else if (button.parentElement === catalog && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
    const columns = getComputedStyle(catalog).gridTemplateColumns.split(' ').length;
    const next = siblings[index + (event.key === 'ArrowUp' ? -columns : columns)];
    if (next) {
      event.preventDefault();
      next.focus();
    }
  }
});

spread.querySelector('.expand')!.addEventListener('click', () => {
  dialog.append(tv);
  dialog.showModal();
  reveal(tv);
});
dialog.addEventListener('close', () => spread.querySelector('.mount')!.append(tv));
dialog.addEventListener('click', event => {
  if (event.target === dialog) dialog.close();
});

for (const button of document.querySelectorAll<HTMLButtonElement>('.index [data-pin]')) {
  syncPin(button);
  button.addEventListener('click', () => toggleSaved(button.dataset.pin!));
}
for (const button of phone.querySelectorAll<HTMLButtonElement>('[data-filter]')) {
  button.addEventListener('click', () => {
    filter = button.dataset.filter!;
    for (const option of phone.querySelectorAll('[data-filter]')) option.setAttribute('aria-pressed', String(option === button));
    filterPhone();
    reveal(mobileGrid);
  });
}
for (const card of mobileGrid.querySelectorAll<HTMLButtonElement>('[data-phone]')) {
  card.addEventListener('click', () => {
    mobileSelection = card;
    describe(mobileDetail, card.dataset.phone!);
    phone.querySelector<HTMLElement>('.mobile-browse')!.hidden = true;
    mobileDetail.hidden = false;
    mobileDetail.querySelector<HTMLButtonElement>('.return')!.focus({ preventScroll: true });
    reveal(mobileDetail);
  });
}
mobileDetail.querySelector('.return')!.addEventListener('click', closePhoneDetail);
mobileDetail.querySelector('.unsave')!.addEventListener('click', () => toggleSaved(mobileSelection!.dataset.phone!));
mobileDetail.addEventListener('keydown', event => {
  if (event.key === 'Escape') closePhoneDetail();
});

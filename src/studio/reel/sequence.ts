const opening = document.querySelector<HTMLElement>('.opening')!;
const first = opening.querySelector<HTMLElement>('.first')!;
const coverActions = first.querySelector<HTMLElement>('.hero-actions')!;
const library = opening.querySelector<HTMLElement>('[data-library]')!;
const anchor = document.getElementById('library')!;
const shelf = library.querySelector<HTMLElement>('.watching .titles')!;
const spread = document.getElementById('watchlist')!;
const still = matchMedia('(prefers-reduced-motion: reduce), (max-height: 590px)');
const narrow = matchMedia('(max-width: 700px), (max-aspect-ratio: 4/5)');
const leaves = Array.from(opening.querySelectorAll<HTMLElement>('[data-slot]'), slot => ({
  slot,
  leaf: slot.querySelector<HTMLElement>('.leaf')!,
  card: shelf.querySelector<HTMLElement>(`[data-film="${slot.dataset.slot}"]`)!,
}));

const clamp = (x: number) => Math.min(1, Math.max(0, x));
function ease(start: number, end: number, t: number) {
  const x = clamp((t - start) / (end - start));
  return x * x * (3 - 2 * x);
}

// Project adjacent prints onto shared vertical hinges, then flatten each onto its real Home card.
function measure() {
  const heights = narrow.matches ? [1, .81, 1, 1, .81, 1] : [.91, 1.08, .95, 1.035, .91, 1.08];
  return leaves.map(({ slot, leaf, card }, i) => {
    const source = slot.getBoundingClientRect();
    const end = card.getBoundingClientRect();
    const dx = end.left - source.left;
    const dy = end.top + end.height / 2 - source.top - source.height / 2;
    return (fold: number, land: number) => {
      if (!source.width) return;
      const left = 1 + (heights[i] - 1) * fold;
      const right = 1 + (heights[i + 1] - 1) * fold;
      const depth = left / right;
      const sx = 1 + (end.width / source.width - 1) * land;
      const sy = 1 + (end.height / source.height - 1) * land;
      const projection = `matrix3d(${sx * depth},0,0,${(depth - 1) / source.width},0,${sy * left},0,0,0,0,1,0,0,0,0,1)`;
      leaf.style.transform = `translate3d(${dx * land}px,${dy * land}px,0) ${projection}`;
    };
  });
}

let poses: ReturnType<typeof measure>;
let travel = 0;
let previous = -1;
let pending = false;

function paint() {
  pending = false;
  if (still.matches) return;
  const t = clamp(-opening.getBoundingClientRect().top / travel);
  const panel = spread.getBoundingClientRect();
  if (panel.bottom > 0 && panel.top < innerHeight) {
    const position = (innerHeight - panel.top) / (innerHeight + panel.height) - .5;
    spread.style.setProperty('--drift', `${position * 10}%`);
    spread.style.setProperty('--lift', `${-position * 52}px`);
  }
  if (previous === t) return;
  if (previous === 1) poses = measure();
  previous = t;
  const set = (name: string, value: string | number) => opening.style.setProperty(`--${name}`, `${value}`);
  const fold = 1 - ease(.04, .69, t);
  const land = ease(.04, .91, t);
  first.inert = t > .27;
  coverActions.inert = t > .15;
  library.inert = t < .78;
  set('title-in', 1 - ease(.2, .315, t));
  set('depart', `${-100 * ease(0, .395, t)}%`);
  set('controls-in', 1 - ease(.045, .175, t));
  set('jacket-edge', `${120 * (1 - ease(.14, .35, t))}%`);
  set('lift-print', `${10 * (1 - ease(.17, .44, t))}%`);
  set('crease', fold);
  set('corner', `${2 + 8 * land}px`);
  set('image-in', ease(.1, .3, t));
  set('curtain', `${48 * (1 - ease(.13, .41, t))}%`);
  set('camera', 1 + .12 * (1 - ease(.16, .98, t)));
  set('ui-in', ease(.33, .62, t));
  set('rise', `${(1 - ease(.35, .63, t)) * 16}px`);
  set('row-in', ease(.67, .88, t));
  set('book-in', 1 - ease(.88, .995, t));
  set('cards-in', ease(.82, .97, t));
  poses.forEach(draw => draw(fold, land));
}

function layout() {
  if (!still.matches && shelf.scrollWidth > shelf.clientWidth && previous <= 0) {
    const center = leaves[2].card.getBoundingClientRect();
    shelf.scrollLeft += center.left + center.width / 2 - shelf.getBoundingClientRect().left - shelf.clientWidth / 2;
  }
  poses = measure();
  travel = Math.max(1, anchor.offsetTop);
  previous = -1;
  if (still.matches) poses.forEach(draw => draw(1, 0));
  else paint();
}

function configure() {
  opening.classList.toggle('moving', !still.matches);
  if (still.matches) {
    library.before(anchor);
    first.inert = coverActions.inert = library.inert = false;
    opening.removeAttribute('style');
    spread.removeAttribute('style');
  } else {
    opening.prepend(anchor);
  }
  layout();
}

function schedule() {
  if (pending || still.matches) return;
  pending = true;
  requestAnimationFrame(paint);
}

configure();
const observer = new ResizeObserver(layout);
observer.observe(first);
observer.observe(library);
window.addEventListener('scroll', schedule, { passive: true });
still.addEventListener('change', configure);

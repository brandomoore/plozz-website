import { media } from '../media';

const progress = new Map([[5, 0.46], [0, 0.21], [1, 0.69], [3, 0.41], [15, 0.37], [6, 0.74]]);
const saved = [2, 1, 3, 0, 4, 17, 7, 5, 8, 10];

export const library = [15, 5, 0, 3, 1, 2, 4, 7, 10, 17, 16, 28, 27, 6, 8].map(id => {
  const item = media[id];
  return {
    ...item,
    elapsed: Math.round((progress.get(id) ?? 0) * item.minutes) * 60,
    saved: saved.includes(id),
    meta: [item.year, ...item.genres.slice(0, 2)].join('  ·  '),
    lightLogo: id === 5,
  };
});

export type Pick = typeof library[number];

function ordered(ids: number[]) {
  const rank = (id: number) => ids.includes(id) ? ids.indexOf(id) : ids.length;
  return [...library].sort((a, b) => rank(a.id) - rank(b.id));
}

export const watchlist = ordered(saved);
export const watching = ordered([...progress.keys()]);

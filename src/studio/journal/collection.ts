import { media, type Title } from '../media';

const pick = (...ids: number[]) => ids.map(id => media[id]);

export const shelf = pick(25, 43, 10, 7, 1, 2, 33, 14, 19, 0);
export const opening = shelf.indexOf(media[33]);
export const groups = [
  { name: 'Studio Ghibli', films: pick(10, 16, 7, 2, 4, 27), cover: media[4] },
  { name: media[1].title.split(':')[0], films: pick(1, 9, 13), cover: media[1] },
  { name: media[12].title, films: pick(12, 0), cover: media[0] },
];
export const watchlist = pick(0, 1, 5, 3);
export const library = [...new Set([...shelf, ...watchlist, ...groups.flatMap(group => group.films)])]
  .sort((a, b) => a.year - b.year);
export const byDateAdded = [...watchlist, ...library.filter(film => !watchlist.includes(film))];

export function facts({ year, genres, minutes, kind, rating }: Title) {
  const duration = kind === 'Movie' && minutes ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : '';
  return [year, rating, duration, ...genres.slice(0, 2)].filter(Boolean).join(' · ');
}

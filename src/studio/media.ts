import { existsSync, readFileSync } from 'node:fs';

export interface Title {
  id: number;
  title: string;
  kind: 'Movie' | 'Series';
  year: number;
  rating: string;
  score: number;
  minutes: number;
  genres: string[];
  overview: string;
  poster: string;
  posterSmall: string;
  backdrop: string;
  thumb: string;
  logo: string;
}

// Only the studio server reads the local catalog. Keep paths relative to this origin.
export function isStudioArtwork(url: string) {
  return /^\/\.build\/studio\/[\w.-]+\.webp$/.test(url) && existsSync(`.${url}`);
}

const file = '.build/studio/catalog.json';
if (!existsSync(file)) throw new Error('Missing local design assets. See “Design studio” in README.md.');
export const media: readonly Title[] = JSON.parse(readFileSync(file, 'utf8'));
if (!Array.isArray(media) || media.length < 48 || media.some((item, index) => item.id !== index ||
  ![item.poster, item.posterSmall, item.backdrop, item.thumb, item.logo].every(isStudioArtwork))) {
  throw new Error('The studio needs the complete local review catalog and its artwork. See README.md.');
}

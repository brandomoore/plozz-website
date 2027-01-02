import { readFileSync } from 'node:fs';
import { isStudioArtwork } from '../media';

interface Still {
  name: string;
  time: number;
  image: string;
}

interface RecordInfo {
  title: string;
  artist: string;
  year: number;
  songs: { name: string; artist: string; duration: number }[];
  art: string;
}

export const frames: Record<number, Still[]> = JSON.parse(readFileSync('.build/studio/frames.json', 'utf8'));
export const records: RecordInfo[] = JSON.parse(readFileSync('.build/studio/records.json', 'utf8'));
export const resume = [0, 3, 2, 1, 6, 16, 11, 8];
export const saved = [10, 19, 4, 5, 15, 18];
export const progress = [48, 36, 79, 22, 56, 72, 27, 38];
export const queue = [0, 1, 2, 3, 5, 6];
if (Object.values(frames).some(stills => stills.some(still => !isStudioArtwork(still.image))) ||
  queue.some(id => !records[id]?.songs[0] || !isStudioArtwork(records[id].art))) {
  throw new Error('The library tour needs local chapter stills and album artwork. See “Design studio” in README.md.');
}

export const nowPlaying = { ...records[2].songs[0], art: records[2].art };

export function clock(seconds: number) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${seconds >= 3600 ? `${Math.floor(seconds / 3600)}:` : ''}${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`;
}

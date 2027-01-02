import { media } from '../media';

interface Source {
  id: string;
  name: string;
  mark?: string;
  glyph?: string;
  cover: number;
  behind?: number;
  titles: number[];
}

export const sources: Source[] = [
  { id: 'plex', name: 'Plex', mark: '/providers/plex.svg', cover: 0, titles: [0, 3, 14, 28, 11] },
  { id: 'silo', name: 'Silo', mark: '/providers/silo.svg', cover: 5, behind: 26, titles: [5, 17, 19, 23] },
  { id: 'shares', name: 'Network shares', glyph: 'ph:hard-drives', cover: 6, titles: [6, 8, 15, 18] },
  { id: 'jellyfin', name: 'Jellyfin', mark: '/providers/jellyfin.svg', cover: 10, titles: [2, 4, 7, 10, 16, 27] },
  { id: 'emby', name: 'Emby', mark: '/providers/emby.png', cover: 1, behind: 9, titles: [1, 9, 13, 22, 30] },
  { id: 'iptv', name: 'IPTV', glyph: 'ph:broadcast', cover: 3, titles: [] },
];

export const collection = sources.flatMap(({ name, titles }) =>
  titles.map(id => ({
    ...media[id], source: name, intro: media[id].overview.split(/(?<=[.!?])\s+/, 1)[0],
  }))
);

export const continuing = [2, 0, 1, 3, 6, 4, 5, 10].map((id, i) => ({
  ...collection.find(item => item.id === id)!, progress: [37, 24, 72, 48, 19, 65, 33, 58][i],
}));

export const channels = [3, 16, 11, 17].map((id, i) => ({
  ...media[id], channel: ['Drama', 'Animation', 'Comedy', 'Sci-Fi'][i],
}));

export const watchlist = [4, 23, 14, 9, 7, 0, 28, 11, 13];

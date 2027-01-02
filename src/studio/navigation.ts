import type { designs } from './designs';

export type Design = typeof designs[number]['id'] | 'precision';
export const topics = {
  features: 'Features',
  library: 'Library',
  playback: 'Playback',
  player: 'Playback controls',
  sources: 'Sources',
  devices: 'Devices',
  profiles: 'Profiles',
  watchlist: 'Watchlist',
  'live-tv': 'Live TV',
  music: 'Music',
  episodes: 'Episodes',
  offline: 'Offline',
  'network-shares': 'Network shares',
  plex: 'Plex',
  jellyfin: 'Jellyfin',
  emby: 'Emby',
  silo: 'Silo',
  formats: 'Formats',
  download: 'Get Plozz',
};
export type Topic = keyof typeof topics;
const menus = {
  stage: ['features', 'sources', 'devices', 'formats'],
  current: ['sources', 'library', 'live-tv', 'music'],
  focus: ['devices', 'library', 'playback', 'offline'],
  grok: ['features', 'library', 'playback', 'sources', 'devices'],
  openai: ['features', 'network-shares', 'live-tv', 'formats'],
  claude: ['profiles', 'playback', 'live-tv', 'features'],
  pulse: ['sources', 'watchlist', 'playback', 'live-tv'],
  handoff: ['library', 'offline', 'live-tv', 'formats'],
  lounge: ['features', 'live-tv'],
  reel: ['library', 'sources', 'live-tv'],
  journal: ['library', 'sources', 'watchlist', 'live-tv'],
  orbit: ['watchlist', 'playback', 'live-tv'],
  pocket: ['library', 'offline', 'live-tv'],
  precision: ['playback', 'formats', 'library', 'live-tv'],
} satisfies Record<Design, Topic[]>;

export const isLight = (design: Design) => ['openai', 'claude', 'journal', 'pocket', 'handoff', 'current', 'focus'].includes(design);

export function isDesign(value?: string): value is Design {
  return value !== undefined && Object.hasOwn(menus, value);
}

export function isTopic(value?: string): value is Topic {
  return value !== undefined && Object.hasOwn(topics, value);
}

export function navigation(design: Design) {
  return menus[design].map(id => ({ id, label: topics[id], href: `/studio/${design}/${id}/` }));
}

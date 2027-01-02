import type { designs } from './designs';

export type Design = typeof designs[number]['id'] | 'precision';
export const topics = {
  features: 'Features',
  library: 'Library',
  playback: 'Playback',
  sources: 'Sources',
  devices: 'Devices',
  profiles: 'Profiles',
  watchlist: 'Watchlist',
  'live-tv': 'Live TV',
  music: 'Music',
  episodes: 'Episodes',
  offline: 'Offline',
  download: 'Get Plozz',
};
export type Topic = keyof typeof topics;
const guides = { 'network-shares': 'Network shares', formats: 'Formats' };
const menus = {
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
} satisfies Record<Design, (Topic | keyof typeof guides)[]>;

export function isDesign(value?: string): value is Design {
  return value !== undefined && Object.hasOwn(menus, value);
}

export function isTopic(value?: string): value is Topic {
  return value !== undefined && Object.hasOwn(topics, value);
}

export function navigation(design: Design) {
  return menus[design].map(id => isTopic(id)
    ? { id, label: topics[id], href: `/studio/${design}/${id}/` }
    : { id, label: guides[id], href: `/${id}/` });
}

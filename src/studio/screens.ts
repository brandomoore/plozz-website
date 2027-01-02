export const screens = [
  { kind: 'tv', name: 'Apple TV', feature: 'Multiview', page: 'live-tv', benefit: 'Choose which of four channels to hear.' },
  { kind: 'mac', name: 'Mac', feature: 'Home', page: 'library', benefit: 'Browse movies and shows from all your sources.' },
  { kind: 'ipad', name: 'iPad', feature: 'Watchlist', page: 'watchlist', benefit: 'Keep saved titles in sync with iCloud.' },
  { kind: 'iphone', name: 'iPhone', feature: 'Music', page: 'music', benefit: 'Reorder your queue without changing the playlist.' },
] as const;

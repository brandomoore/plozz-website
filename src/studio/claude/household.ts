export const profiles = [
  {
    name: 'Mia', avatar: '🍊',
    watching: [10, 0, 2, 1, 3, 16, 6, 14],
    saved: [4, 0, 2, 1, 3, 16, 27, 26, 6, 7, 14, 17],
  },
  {
    name: 'Theo', avatar: '🪐',
    watching: [1, 3, 6, 9, 17, 28, 12],
    saved: [9, 3, 12, 17, 28, 39, 13, 18, 6, 0, 44],
  },
  {
    name: 'Jo', avatar: '🌱',
    watching: [4, 16, 27, 7, 40, 2, 41],
    saved: [16, 7, 41, 4, 10, 44, 30, 27, 40, 2],
  },
];

export const collection = [...new Set(profiles.flatMap(p => [...p.watching, ...p.saved]))];

export function progress(id: number) {
  return .18 + (id * 17 % 53) / 100;
}

export function remaining(minutes: number) {
  const hours = Math.floor(minutes / 60);
  return [hours && `${hours}h`, minutes % 60 && `${minutes % 60}m`].filter(Boolean).join(' ');
}

export function clock(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return [hours || null, minutes, seconds % 60]
    .filter(n => n !== null)
    .map((n, i) => String(n).padStart(i ? 2 : 1, '0'))
    .join(':');
}

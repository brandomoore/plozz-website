export const viewers = [
  {
    name: 'Me',
    avatar: '😎',
    watching: [0, 1, 7, 3, 4, 16, 6, 17, 8, 26],
    progress: [48, 26, 72, 42, 28, 62, 20, 84, 18, 34],
    saved: [2, 15, 14, 28, 6, 10, 23, 12, 40],
  },
  {
    name: 'Guest',
    avatar: '🍿',
    watching: [4, 16, 10, 2, 7, 40, 30, 27, 41],
    progress: [35, 72, 61, 42, 19, 30, 85, 67, 54],
    saved: [10, 2, 7, 16, 27, 30, 40, 4, 41],
  },
];

export function remaining(seconds: number) {
  const minutes = Math.ceil(Math.max(0, seconds) / 60);
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours}h${minutes % 60 ? ` ${minutes % 60}m` : ''}` : `${minutes}m`;
}

export function clock(seconds: number) {
  const two = (n: number) => String(Math.floor(n)).padStart(2, '0');
  return `${Math.floor(seconds / 3600)}:${two(seconds / 60 % 60)}:${two(seconds % 60)}`;
}

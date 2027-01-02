import { media } from '../media';

function cue(id: number, elapsed: number) {
  const item = media[id];
  return { item, elapsed, duration: item.minutes * 60 };
}

export const queue = [
  cue(3, 1384),
  cue(9, 7721),
  cue(2, 3118),
  cue(0, 2154),
  cue(6, 6607),
  cue(7, 1653),
];

export function runtime(minutes: number) {
  return [minutes >= 60 && `${Math.floor(minutes / 60)}h`, minutes % 60 && `${minutes % 60}m`]
    .filter(Boolean).join(' ');
}

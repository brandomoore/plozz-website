import { readdirSync } from 'node:fs';
import lyricsPoster from '../assets/music/iphone-lyrics.webp';

const files = readdirSync('public/videos');
function video(name: string) {
  const matches = files.filter(file => file.startsWith(`${name}.`) && file.endsWith('.mp4'));
  if (matches.length !== 1) throw new Error(`Expected one fingerprinted video for ${name}`);
  return `/videos/${matches[0]}`;
}

function clip(name: string, label: string, poster: string) {
  return { label, poster, src: video(name), small: video(`${name}-small`) };
}

export const clips = {
  lyrics: clip('iphone-lyrics', 'Plozz on iPhone scrolls through synced lyrics for If I Was Alone by Lorenzo’s Music', lyricsPoster.src),
  cinema: clip('cinema', 'Ambient Mode preview: a drive to the coast', '/films/interior.webp'),
  dialogue: clip('dialogue', 'Movie dialogue with customizable English captions', '/films/dialogue.webp'),
  narration: clip('narration', 'Aurora over North America, with a reading of Walt Whitman’s When I Heard the Learn’d Astronomer', '/aurora.webp'),
  charge: clip('charge', 'Charge', '/films/charge.webp'),
  sintel: clip('sintel', 'Sintel', '/films/sintel.webp'),
  nocturne: clip('nocturne', 'Nocturne', '/films/nocturne.webp'),
  artemis: clip('artemis', 'Artemis I', '/multiview/artemis.jpg'),
  aurora: clip('aurora', 'Aurora', '/multiview/aurora.jpg'),
  helheim: clip('helheim', 'Helheim', '/multiview/helheim.jpg'),
  poralia: clip('poralia', 'Deep Sea', '/multiview/poralia.jpg'),
};
export type Clip = ReturnType<typeof clip>;

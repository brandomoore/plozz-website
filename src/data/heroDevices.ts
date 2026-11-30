import small from '../assets/hero/studio-480.webp';
import medium from '../assets/hero/studio-960.webp';
import large from '../assets/hero/studio-1800.webp';

export const poster = {
  src: medium.src,
  srcset: [small, medium, large].map(image => `${image.src} ${image.width}w`).join(', '),
  sizes: '(max-width: 700px) 100vw, (max-width: 1048px) calc(100vw - 48px), 1000px',
  width: large.width,
  height: large.height,
};

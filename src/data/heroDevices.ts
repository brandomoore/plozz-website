import tv from '../assets/hero/tv-home.webp';
import ipad from '../assets/hero/ipad-home.webp';
import iphone from '../assets/hero/iphone-home.webp';

export const television = {
  src: tv, widths: [360, 540, 720, 960, 1440, 1920],
  sizes: '(max-width: 359px) 100vw, (max-width: 751px) calc(100vw - 32px), (max-width: 1040px) 720px, (max-width: 1200px) calc(100vw - 482px), 718px',
  alt: 'The Plozz home screen on Apple TV',
};

export const handhelds = [
  { src: ipad, widths: [300, 450, 600, 900], sizes: '300px', alt: 'The Plozz home screen on iPad' },
  { src: iphone, widths: [104, 208, 312, 480], sizes: '104px', alt: 'The Plozz home screen on iPhone' },
];

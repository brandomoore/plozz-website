import tv from '../assets/hero/tv-home.webp';
import ipad from '../assets/hero/ipad-home.webp';
import iphone from '../assets/hero/iphone-home.webp';

export const television = {
  src: tv, widths: [360, 540, 800, 1080, 1516],
  sizes: '(max-width: 600px) calc(86vw - 21px), (max-width: 1048px) calc(79vw - 39px), 788px',
  alt: 'The Plozz home screen on Apple TV',
};

export const handhelds = [
  { src: ipad, position: 'tablet', widths: [150, 265, 530, 795], sizes: '(max-width: 600px) calc(33vw - 7px), (max-width: 1048px) calc(26.5vw - 12px), 265px', alt: 'The Plozz home screen on iPad' },
  { src: iphone, position: 'phone', widths: [92, 184, 276], sizes: '(max-width: 600px) calc(11.5vw - 2px), (max-width: 1048px) calc(9.2vw - 4px), 92px', alt: 'The Plozz home screen on iPhone' },
];

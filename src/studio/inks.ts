export const inks = [
  { id: 'opal', name: 'Opal ink', colors: ['#554369', '#4a557a', '#3e707e', '#4b736a', '#8b7051', '#834d68', '#554e77'], shine: .17, wash: '#373646' },
  { id: 'graphite', name: 'Graphite', colors: ['#38393f', '#626369', '#48484e', '#35363c'], shine: .12, wash: '#303135' },
  { id: 'iris', name: 'Iris', colors: ['#443d71', '#726ba6', '#5c6f98', '#9e6e91'], shine: .14, wash: '#423860', angle: -24 },
  { id: 'tide', name: 'Tidepool', colors: ['#30425a', '#477c84', '#4b8480', '#315568'], shine: .14, wash: '#323e54', angle: 18 },
  { id: 'satin', name: 'Satin silver', colors: ['#454955', '#666c79', '#bbc3d3', '#565864', '#333740', '#838995'], shine: .07, wash: '#52525c', angle: 90 },
  { id: 'rose', name: 'Rosewood', colors: ['#583d54', '#916375', '#a2715d', '#76495a', '#514458'], shine: .11, wash: '#573f47', angle: 8 },
  { id: 'mineral', name: 'Mineral', colors: ['#505a6f', '#647c7c', '#8b8368', '#687860', '#435957'], shine: .1, wash: '#3c4541', angle: -12 },
  { id: 'dusk', name: 'Dusk', colors: ['#3c3a56', '#525379', '#7e648b', '#ad7881'], shine: .09, wash: '#353750', angle: 34 },
  { id: 'prism', name: 'Cut crystal', colors: ['#8b5a97', '#5d6eaf', '#338397', '#4b8878', '#a86f32', '#aa5578', '#6962a0'], shine: .12, wash: '#514e71' },
  { id: 'pearl', name: 'Pearl edge', colors: ['#5c466d', '#3c6177', '#52675e', '#79505f', '#464368'], angle: -12 },
] as const;

export const defaultInk = 'prism' satisfies (typeof inks)[number]['id'];
export const inkPath = (id: string) => `/studio/wordmarks/${id}.svg`;

/** Ready-made video starting points. Text is placeholder wording the customer replaces: no business facts are invented. */

export type SlideSpec = {
  length: number;
  bg1: string;
  bg2: string;
  texts: { text: string; y: number; size: number; color: string; font: 'sans' | 'serif'; anim: 'fade' | 'slideUp' | 'zoom' | 'type' | 'none'; style: 'bold' | 'outline' | 'box'; delay?: number }[];
};

export type VideoTemplate = { id: string; name: string; blurb: string; swatch: [string, string]; slides: SlideSpec[] };

const dark = '#1e2024';
const ivory = '#fbfaf8';

export const VIDEO_TEMPLATES: VideoTemplate[] = [
  {
    id: 'wedding-ivory',
    name: 'Wedding invitation',
    blurb: 'Elegant ivory and gold, four slides',
    swatch: ['#fbfaf8', '#e9d3b4'],
    slides: [
      { length: 4, bg1: '#fbfaf8', bg2: '#ecd9bf', texts: [{ text: 'Together with their families', y: 0.45, size: 6, color: '#7a5c2e', font: 'serif', anim: 'fade', style: 'bold' }] },
      { length: 5, bg1: '#f3e3d3', bg2: '#e0bd8f', texts: [{ text: 'Bride', y: 0.38, size: 12, color: dark, font: 'serif', anim: 'slideUp', style: 'bold' }, { text: '&', y: 0.5, size: 9, color: '#a8742a', font: 'serif', anim: 'zoom', style: 'bold', delay: 0.4 }, { text: 'Groom', y: 0.62, size: 12, color: dark, font: 'serif', anim: 'slideUp', style: 'bold', delay: 0.8 }] },
      { length: 4, bg1: '#fbfaf8', bg2: '#ecd9bf', texts: [{ text: 'invite you to celebrate\ntheir wedding', y: 0.5, size: 7, color: '#7a5c2e', font: 'serif', anim: 'type', style: 'bold' }] },
      { length: 5, bg1: '#2a2118', bg2: '#5a4328', texts: [{ text: 'DATE · TIME', y: 0.42, size: 8, color: '#f5d9a8', font: 'serif', anim: 'slideUp', style: 'bold' }, { text: 'Venue · City', y: 0.54, size: 6, color: '#ffffff', font: 'sans', anim: 'fade', style: 'bold', delay: 0.6 }] },
    ],
  },
  {
    id: 'wedding-rose',
    name: 'Save the date',
    blurb: 'Coral and peach, two slides',
    swatch: ['#e42b52', '#ffaf70'],
    slides: [
      { length: 4, bg1: '#e42b52', bg2: '#ffaf70', texts: [{ text: 'SAVE THE DATE', y: 0.46, size: 9, color: '#ffffff', font: 'sans', anim: 'zoom', style: 'bold' }] },
      { length: 5, bg1: '#ffaf70', bg2: '#e42b52', texts: [{ text: 'Names here', y: 0.42, size: 11, color: '#ffffff', font: 'serif', anim: 'slideUp', style: 'bold' }, { text: 'DD · MM · YYYY', y: 0.56, size: 7, color: '#1e2024', font: 'sans', anim: 'fade', style: 'bold', delay: 0.5 }] },
    ],
  },
  {
    id: 'birthday',
    name: 'Birthday invitation',
    blurb: 'Bright and playful, three slides',
    swatch: ['#ffaf70', '#e42b52'],
    slides: [
      { length: 4, bg1: '#ffaf70', bg2: '#ff7a90', texts: [{ text: "You're invited!", y: 0.46, size: 11, color: '#ffffff', font: 'sans', anim: 'zoom', style: 'outline' }] },
      { length: 4, bg1: '#1e2024', bg2: '#4a3a52', texts: [{ text: "Name's\nBirthday Party", y: 0.46, size: 9, color: '#ffaf70', font: 'sans', anim: 'slideUp', style: 'bold' }] },
      { length: 4, bg1: '#e42b52', bg2: '#ffaf70', texts: [{ text: 'DATE · TIME\nPlace', y: 0.5, size: 7, color: '#ffffff', font: 'sans', anim: 'fade', style: 'bold' }] },
    ],
  },
  {
    id: 'business-promo',
    name: 'Business promo',
    blurb: 'Bold offer reel, three slides',
    swatch: ['#1e2024', '#e42b52'],
    slides: [
      { length: 3, bg1: '#1e2024', bg2: '#3a3d45', texts: [{ text: 'NEW', y: 0.45, size: 16, color: '#ffaf70', font: 'sans', anim: 'zoom', style: 'bold' }] },
      { length: 4, bg1: '#e42b52', bg2: '#1e2024', texts: [{ text: 'Your offer\nin one line', y: 0.46, size: 9, color: '#ffffff', font: 'sans', anim: 'slideUp', style: 'bold' }] },
      { length: 4, bg1: '#1e2024', bg2: '#e42b52', texts: [{ text: 'Call or WhatsApp us', y: 0.45, size: 7, color: '#ffffff', font: 'sans', anim: 'fade', style: 'bold' }, { text: 'Your phone number', y: 0.57, size: 7, color: '#ffaf70', font: 'sans', anim: 'type', style: 'bold', delay: 0.5 }] },
    ],
  },
  {
    id: 'festival',
    name: 'Festival greeting',
    blurb: 'Warm greeting card, two slides',
    swatch: ['#ffcf8a', '#e42b52'],
    slides: [
      { length: 4, bg1: '#ffcf8a', bg2: '#e42b52', texts: [{ text: 'Happy Festival', y: 0.45, size: 10, color: '#ffffff', font: 'serif', anim: 'zoom', style: 'outline' }] },
      { length: 4, bg1: ivory, bg2: '#ffe3c4', texts: [{ text: 'Warm wishes from\nYour name & family', y: 0.48, size: 7, color: dark, font: 'serif', anim: 'fade', style: 'bold' }] },
    ],
  },
];

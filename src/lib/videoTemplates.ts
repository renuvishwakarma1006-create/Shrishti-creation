/** Ready-made video starting points. Text is placeholder wording the customer replaces: no business facts are invented. */

export type Decor = 'none' | 'frame' | 'circles' | 'confetti' | 'rays' | 'stripes' | 'sparkles' | 'arch' | 'mandala' | 'paisley';
export type Category = 'Wedding' | 'Birthday' | 'Business' | 'Festival' | 'Social' | 'Offer';
export const CATEGORIES: Category[] = ['Wedding', 'Birthday', 'Business', 'Festival', 'Social', 'Offer'];

type Anim = 'fade' | 'slideUp' | 'zoom' | 'type' | 'none';
type Line = { text: string; y: number; size: number; color: string; font: 'sans' | 'serif'; anim: Anim; style: 'bold' | 'outline' | 'box'; delay?: number };

export type SlideSpec = { length: number; bg1: string; bg2: string; decor?: Decor; accent?: string; texts: Line[] };

export type VideoTemplate = {
  id: string;
  name: string;
  blurb: string;
  category: Category;
  aspect?: '9:16' | '1:1' | '16:9';
  swatch: [string, string];
  slides: SlideSpec[];
};

const dark = '#1e2024';
const gold = '#e6c27a';

const L = (text: string, y: number, size: number, color: string, font: Line['font'] = 'sans', anim: Anim = 'fade', delay = 0, style: Line['style'] = 'bold'): Line => ({ text, y, size, color, font, anim, style, delay });

export const VIDEO_TEMPLATES: VideoTemplate[] = [
  {
    id: 'wedding-ivory', name: 'Ivory & gold invitation', blurb: 'Elegant classic, four slides', category: 'Wedding', swatch: ['#fbfaf8', '#e0bd8f'],
    slides: [
      { length: 4, bg1: '#fbfaf8', bg2: '#ecd9bf', decor: 'frame', accent: '#b98a3e', texts: [L('Together with their families', 0.45, 6, '#7a5c2e', 'serif')] },
      { length: 5, bg1: '#f3e3d3', bg2: '#e0bd8f', decor: 'sparkles', accent: '#ffffff', texts: [L('Bride', 0.38, 12, dark, 'serif', 'slideUp'), L('&', 0.5, 9, '#a8742a', 'serif', 'zoom', 0.4), L('Groom', 0.62, 12, dark, 'serif', 'slideUp', 0.8)] },
      { length: 4, bg1: '#fbfaf8', bg2: '#ecd9bf', decor: 'frame', accent: '#b98a3e', texts: [L('invite you to celebrate\ntheir wedding', 0.5, 7, '#7a5c2e', 'serif', 'type')] },
      { length: 5, bg1: '#2a2118', bg2: '#5a4328', decor: 'sparkles', accent: gold, texts: [L('DATE · TIME', 0.42, 8, '#f5d9a8', 'serif', 'slideUp'), L('Venue · City', 0.54, 6, '#ffffff', 'sans', 'fade', 0.6)] },
    ],
  },
  {
    id: 'wedding-royal', name: 'Royal maroon wedding', blurb: 'Rich maroon and gold, four slides', category: 'Wedding', swatch: ['#5a0f24', '#a8742a'],
    slides: [
      { length: 4, bg1: '#4a0b1e', bg2: '#7a1c36', decor: 'frame', accent: gold, texts: [L('॥ Shubh Vivah ॥', 0.45, 8, gold, 'serif', 'zoom')] },
      { length: 5, bg1: '#7a1c36', bg2: '#3d0818', decor: 'circles', accent: 'rgba(230,194,122,0.5)', texts: [L('Bride', 0.4, 11, '#fff5e0', 'serif', 'slideUp'), L('weds', 0.5, 6, gold, 'serif', 'fade', 0.4), L('Groom', 0.6, 11, '#fff5e0', 'serif', 'slideUp', 0.7)] },
      { length: 5, bg1: '#3d0818', bg2: '#7a1c36', decor: 'sparkles', accent: gold, texts: [L('request the pleasure\nof your company', 0.46, 7, '#fff5e0', 'serif', 'type'), L('DATE · VENUE', 0.64, 6, gold, 'sans', 'fade', 1)] },
    ],
  },
  {
    id: 'wedding-blush', name: 'Blush floral save the date', blurb: 'Soft pink circles, two slides', category: 'Wedding', swatch: ['#ffe4ea', '#f7b6c4'],
    slides: [
      { length: 4, bg1: '#ffe9ee', bg2: '#f7b6c4', decor: 'circles', accent: 'rgba(255,255,255,0.55)', texts: [L('SAVE THE DATE', 0.45, 8, '#8a2a45', 'sans', 'zoom')] },
      { length: 5, bg1: '#f7b6c4', bg2: '#ffe9ee', decor: 'circles', accent: 'rgba(255,255,255,0.5)', texts: [L('Names here', 0.42, 11, '#6e1d36', 'serif', 'slideUp'), L('DD · MM · YYYY', 0.56, 7, '#6e1d36', 'sans', 'fade', 0.5)] },
    ],
  },
  {
    id: 'wedding-wide', name: 'Wide wedding teaser', blurb: '16:9 for YouTube and TV', category: 'Wedding', aspect: '16:9', swatch: ['#1e2024', '#e6c27a'],
    slides: [
      { length: 4, bg1: '#14110d', bg2: '#3a2c18', decor: 'sparkles', accent: gold, texts: [L('A beautiful beginning', 0.5, 6, gold, 'serif', 'fade')] },
      { length: 5, bg1: '#3a2c18', bg2: '#14110d', decor: 'frame', accent: gold, texts: [L('Bride & Groom', 0.45, 8, '#ffffff', 'serif', 'slideUp'), L('DATE · CITY', 0.62, 4, gold, 'sans', 'fade', 0.7)] },
    ],
  },
  {
    id: 'engagement', name: 'Engagement invitation', blurb: 'Navy and gold, three slides', category: 'Wedding', swatch: ['#16243f', '#e6c27a'],
    slides: [
      { length: 4, bg1: '#101a30', bg2: '#243a66', decor: 'sparkles', accent: gold, texts: [L("We're engaged!", 0.45, 9, gold, 'serif', 'zoom')] },
      { length: 5, bg1: '#243a66', bg2: '#101a30', decor: 'frame', accent: gold, texts: [L('Join us for the\nring ceremony', 0.44, 7, '#ffffff', 'serif', 'slideUp'), L('DATE · TIME', 0.64, 6, gold, 'sans', 'fade', 0.7)] },
      { length: 4, bg1: '#101a30', bg2: '#243a66', decor: 'sparkles', accent: gold, texts: [L('Venue · City', 0.5, 7, '#ffffff', 'sans', 'type')] },
    ],
  },
  {
    id: 'baby', name: 'Baby shower / welcome', blurb: 'Soft pastel, three slides', category: 'Birthday', swatch: ['#cfe8ff', '#ffd9e6'],
    slides: [
      { length: 4, bg1: '#d8ecff', bg2: '#ffe0ec', decor: 'circles', accent: 'rgba(255,255,255,0.6)', texts: [L('Welcome little one', 0.46, 8, '#4a5a8a', 'serif', 'zoom')] },
      { length: 5, bg1: '#ffe0ec', bg2: '#d8ecff', decor: 'sparkles', accent: '#ffffff', texts: [L("Baby's name", 0.42, 11, '#7a3a58', 'serif', 'slideUp'), L('Join the celebration', 0.58, 6, '#4a5a8a', 'sans', 'fade', 0.6)] },
      { length: 4, bg1: '#d8ecff', bg2: '#ffe0ec', decor: 'circles', accent: 'rgba(255,255,255,0.6)', texts: [L('DATE · TIME\nVenue', 0.5, 7, '#4a5a8a', 'sans', 'fade')] },
    ],
  },
  {
    id: 'birthday-party', name: 'Birthday party', blurb: 'Confetti fun, three slides', category: 'Birthday', swatch: ['#ffaf70', '#e42b52'],
    slides: [
      { length: 4, bg1: '#ffaf70', bg2: '#ff7a90', decor: 'confetti', texts: [L("You're invited!", 0.46, 11, '#ffffff', 'sans', 'zoom', 0, 'outline')] },
      { length: 4, bg1: '#1e2024', bg2: '#4a3a52', decor: 'confetti', texts: [L("Name's\nBirthday Party", 0.46, 9, '#ffaf70', 'sans', 'slideUp')] },
      { length: 4, bg1: '#e42b52', bg2: '#ffaf70', decor: 'confetti', texts: [L('DATE · TIME\nPlace', 0.5, 7, '#ffffff', 'sans', 'fade')] },
    ],
  },
  {
    id: 'birthday-kids', name: 'Kids birthday burst', blurb: 'Bright rays, two slides', category: 'Birthday', swatch: ['#ffd23f', '#3bb2f6'],
    slides: [
      { length: 4, bg1: '#ffd23f', bg2: '#ff8a3d', decor: 'rays', accent: 'rgba(255,255,255,0.25)', texts: [L('Party time!', 0.45, 13, '#ffffff', 'sans', 'zoom', 0, 'outline')] },
      { length: 5, bg1: '#3bb2f6', bg2: '#7c5cff', decor: 'confetti', texts: [L("Name turns 5!", 0.42, 10, '#ffffff', 'sans', 'slideUp', 0, 'outline'), L('DATE · TIME · PLACE', 0.58, 5, '#ffffff', 'sans', 'fade', 0.7)] },
    ],
  },
  {
    id: 'milestone', name: 'Golden milestone', blurb: 'Black and gold, three slides', category: 'Birthday', swatch: ['#111111', '#e6c27a'],
    slides: [
      { length: 4, bg1: '#0d0d0d', bg2: '#2b2412', decor: 'sparkles', accent: gold, texts: [L('A golden milestone', 0.46, 8, gold, 'serif', 'fade')] },
      { length: 5, bg1: '#2b2412', bg2: '#0d0d0d', decor: 'frame', accent: gold, texts: [L('50', 0.42, 28, gold, 'serif', 'zoom'), L("Name's celebration", 0.62, 6, '#ffffff', 'sans', 'fade', 0.6)] },
      { length: 4, bg1: '#0d0d0d', bg2: '#2b2412', decor: 'sparkles', accent: gold, texts: [L('DATE · TIME · VENUE', 0.5, 6, '#ffffff', 'sans', 'type')] },
    ],
  },
  {
    id: 'business-promo', name: 'Business promo', blurb: 'Bold offer reel, three slides', category: 'Business', swatch: ['#1e2024', '#e42b52'],
    slides: [
      { length: 3, bg1: '#1e2024', bg2: '#3a3d45', decor: 'stripes', accent: 'rgba(228,43,82,0.35)', texts: [L('NEW', 0.45, 16, '#ffaf70', 'sans', 'zoom')] },
      { length: 4, bg1: '#e42b52', bg2: '#1e2024', decor: 'stripes', accent: 'rgba(255,255,255,0.12)', texts: [L('Your offer\nin one line', 0.46, 9, '#ffffff', 'sans', 'slideUp')] },
      { length: 4, bg1: '#1e2024', bg2: '#e42b52', decor: 'stripes', accent: 'rgba(255,255,255,0.1)', texts: [L('Call or WhatsApp us', 0.45, 7, '#ffffff', 'sans', 'fade'), L('Your phone number', 0.57, 7, '#ffaf70', 'sans', 'type', 0.5)] },
    ],
  },
  {
    id: 'grand-opening', name: 'Grand opening', blurb: 'Spotlight rays, three slides', category: 'Business', swatch: ['#7c3aed', '#ffaf70'],
    slides: [
      { length: 4, bg1: '#2a1466', bg2: '#7c3aed', decor: 'rays', accent: 'rgba(255,255,255,0.14)', texts: [L('GRAND\nOPENING', 0.46, 13, '#ffffff', 'sans', 'zoom')] },
      { length: 4, bg1: '#7c3aed', bg2: '#2a1466', decor: 'sparkles', accent: '#ffd9a0', texts: [L('Shop name', 0.42, 10, '#ffd9a0', 'serif', 'slideUp'), L('Come celebrate with us', 0.56, 5, '#ffffff', 'sans', 'fade', 0.6)] },
      { length: 4, bg1: '#2a1466', bg2: '#7c3aed', decor: 'rays', accent: 'rgba(255,255,255,0.14)', texts: [L('DATE · TIME\nAddress', 0.5, 7, '#ffffff', 'sans', 'fade')] },
    ],
  },
  {
    id: 'sale', name: 'Sale offer', blurb: 'Loud discount banner, two slides', category: 'Business', swatch: ['#ff3b30', '#ffcc00'],
    slides: [
      { length: 3, bg1: '#ff3b30', bg2: '#ff8a00', decor: 'stripes', accent: 'rgba(255,255,255,0.14)', texts: [L('BIG SALE', 0.44, 16, '#ffffff', 'sans', 'zoom', 0, 'outline')] },
      { length: 4, bg1: '#ffcc00', bg2: '#ff8a00', decor: 'stripes', accent: 'rgba(255,255,255,0.2)', texts: [L('UP TO __% OFF', 0.44, 11, '#1e2024', 'sans', 'slideUp'), L('Offer ends DATE', 0.58, 5, '#1e2024', 'sans', 'fade', 0.6)] },
    ],
  },
  {
    id: 'launch', name: 'Product launch', blurb: '16:9 clean showcase', category: 'Business', aspect: '16:9', swatch: ['#0f1b2d', '#2fb8ff'],
    slides: [
      { length: 4, bg1: '#0b1424', bg2: '#16345c', decor: 'circles', accent: 'rgba(47,184,255,0.2)', texts: [L('Introducing', 0.4, 5, '#2fb8ff', 'sans', 'fade'), L('Product name', 0.54, 9, '#ffffff', 'sans', 'slideUp', 0.4)] },
      { length: 4, bg1: '#16345c', bg2: '#0b1424', decor: 'circles', accent: 'rgba(47,184,255,0.2)', texts: [L('One line about why it matters', 0.5, 5, '#ffffff', 'sans', 'type')] },
    ],
  },
  {
    id: 'diwali', name: 'Festival of lights', blurb: 'Indigo and gold glow, two slides', category: 'Festival', swatch: ['#1b1546', '#ffb703'],
    slides: [
      { length: 4, bg1: '#140f38', bg2: '#2d2270', decor: 'sparkles', accent: '#ffb703', texts: [L('Happy Festival of Lights', 0.45, 8, '#ffb703', 'serif', 'zoom')] },
      { length: 5, bg1: '#2d2270', bg2: '#140f38', decor: 'circles', accent: 'rgba(255,183,3,0.25)', texts: [L('Warm wishes from', 0.42, 6, '#ffffff', 'sans', 'fade'), L('Your name & family', 0.54, 9, '#ffb703', 'serif', 'slideUp', 0.5)] },
    ],
  },
  {
    id: 'festival', name: 'Festival greeting', blurb: 'Warm and bright, two slides', category: 'Festival', swatch: ['#ffcf8a', '#e42b52'],
    slides: [
      { length: 4, bg1: '#ffcf8a', bg2: '#e42b52', decor: 'confetti', texts: [L('Happy Festival', 0.45, 10, '#ffffff', 'serif', 'zoom', 0, 'outline')] },
      { length: 4, bg1: '#fbfaf8', bg2: '#ffe3c4', decor: 'frame', accent: '#e42b52', texts: [L('Warm wishes from\nYour name & family', 0.48, 7, dark, 'serif', 'fade')] },
    ],
  },
  {
    id: 'newyear', name: 'New year countdown', blurb: 'Midnight blue sparkle, two slides', category: 'Festival', swatch: ['#0a0f24', '#9ad1ff'],
    slides: [
      { length: 4, bg1: '#060a1a', bg2: '#1b2a5a', decor: 'sparkles', accent: '#9ad1ff', texts: [L('Welcome', 0.42, 7, '#9ad1ff', 'sans', 'fade'), L('2027', 0.56, 20, '#ffffff', 'serif', 'zoom', 0.4)] },
      { length: 4, bg1: '#1b2a5a', bg2: '#060a1a', decor: 'confetti', texts: [L('Happy New Year\nfrom Your name', 0.5, 8, '#ffffff', 'serif', 'slideUp')] },
    ],
  },
  {
    id: 'reel-title', name: 'Reel opener', blurb: 'Punchy title card, one slide', category: 'Social', swatch: ['#ff0080', '#7928ca'],
    slides: [{ length: 3, bg1: '#ff0080', bg2: '#7928ca', decor: 'rays', accent: 'rgba(255,255,255,0.14)', texts: [L('WATCH THIS', 0.45, 14, '#ffffff', 'sans', 'zoom')] }],
  },
  {
    id: 'quote', name: 'Quote of the day', blurb: 'Calm quote card, one slide', category: 'Social', aspect: '1:1', swatch: ['#f3efe8', '#e8d9c3'],
    slides: [{ length: 6, bg1: '#f7f3ec', bg2: '#e8d9c3', decor: 'frame', accent: '#a8742a', texts: [L('“Your quote goes\nright here.”', 0.47, 8, dark, 'serif', 'type'), L('— Name', 0.7, 5, '#a8742a', 'sans', 'fade', 1.2)] }],
  },
  {
    id: 'thanks', name: 'Thank you', blurb: 'Gratitude close, one slide', category: 'Social', swatch: ['#e42b52', '#ffaf70'],
    slides: [{ length: 4, bg1: '#e42b52', bg2: '#ffaf70', decor: 'circles', accent: 'rgba(255,255,255,0.22)', texts: [L('Thank you', 0.45, 13, '#ffffff', 'serif', 'zoom'), L('Follow us for more', 0.6, 5, '#ffffff', 'sans', 'fade', 0.6)] }],
  },
  {
    id: 'anniversary', name: 'Anniversary celebration', blurb: 'Rose gold, three slides', category: 'Wedding', swatch: ['#f6d6d0', '#b76e79'],
    slides: [
      { length: 4, bg1: '#fbe9e4', bg2: '#f0c4c0', decor: 'sparkles', accent: '#b76e79', texts: [L('Happy Anniversary', 0.45, 9, '#7a2e3a', 'serif', 'zoom')] },
      { length: 5, bg1: '#b76e79', bg2: '#7a2e3a', decor: 'circles', accent: 'rgba(255,255,255,0.2)', texts: [L('Name & Name', 0.42, 10, '#ffffff', 'serif', 'slideUp'), L('25 years of love', 0.56, 6, '#ffe3de', 'sans', 'fade', 0.6)] },
      { length: 4, bg1: '#fbe9e4', bg2: '#f0c4c0', decor: 'frame', accent: '#b76e79', texts: [L('Join us for dinner\nDATE · VENUE', 0.5, 6.5, '#7a2e3a', 'serif', 'type')] },
    ],
  },
  {
    id: 'haldi', name: 'Haldi & mehndi invite', blurb: 'Sunny yellow and green, three slides', category: 'Wedding', swatch: ['#ffd23f', '#2e9e5b'],
    slides: [
      { length: 4, bg1: '#ffd23f', bg2: '#ff9f1c', decor: 'confetti', texts: [L('Haldi Ceremony', 0.45, 11, '#3d2a00', 'serif', 'zoom')] },
      { length: 4, bg1: '#2e9e5b', bg2: '#0f5c33', decor: 'circles', accent: 'rgba(255,255,255,0.18)', texts: [L('Mehndi Night', 0.45, 11, '#ffffff', 'serif', 'zoom')] },
      { length: 5, bg1: '#fff4cc', bg2: '#ffd23f', decor: 'frame', accent: '#2e9e5b', texts: [L('DATE · TIME', 0.42, 8, '#3d2a00', 'sans', 'slideUp'), L('Venue, City', 0.56, 6.5, '#3d2a00', 'serif', 'fade', 0.5)] },
    ],
  },
  {
    id: 'housewarming', name: 'Housewarming invite', blurb: 'Warm welcome, three slides', category: 'Festival', swatch: ['#fff1d6', '#e08a3c'],
    slides: [
      { length: 4, bg1: '#fff1d6', bg2: '#ffd9a0', decor: 'frame', accent: '#c46a1a', texts: [L('Griha Pravesh', 0.45, 10, '#7a3a08', 'serif', 'zoom')] },
      { length: 5, bg1: '#e08a3c', bg2: '#a64b0a', decor: 'rays', accent: 'rgba(255,255,255,0.14)', texts: [L('Join us at our\nnew home', 0.46, 8, '#ffffff', 'serif', 'slideUp')] },
      { length: 4, bg1: '#fff1d6', bg2: '#ffd9a0', decor: 'sparkles', accent: '#c46a1a', texts: [L('DATE · TIME\nAddress, City', 0.5, 7, '#7a3a08', 'sans', 'fade')] },
    ],
  },
  {
    id: 'birthday-gold', name: 'Golden birthday', blurb: 'Black and gold, three slides', category: 'Birthday', swatch: ['#0d0d0d', '#e6c27a'],
    slides: [
      { length: 4, bg1: '#0d0d0d', bg2: '#2b2412', decor: 'sparkles', accent: gold, texts: [L("It's party time", 0.45, 8, gold, 'serif', 'fade')] },
      { length: 5, bg1: '#2b2412', bg2: '#0d0d0d', decor: 'rays', accent: 'rgba(230,194,122,0.15)', texts: [L('30', 0.42, 34, gold, 'serif', 'zoom'), L("Name's Birthday", 0.64, 8, '#ffffff', 'serif', 'slideUp', 0.5)] },
      { length: 4, bg1: '#0d0d0d', bg2: '#2b2412', decor: 'frame', accent: gold, texts: [L('DATE · TIME · VENUE', 0.5, 6, gold, 'sans', 'fade')] },
    ],
  },
  {
    id: 'salon-offer', name: 'Salon & beauty offer', blurb: 'Soft pink promo, three slides', category: 'Offer', swatch: ['#ffe0e8', '#8a2a45'],
    slides: [
      { length: 3, bg1: '#ffe9ee', bg2: '#f9c6d2', decor: 'circles', accent: 'rgba(255,255,255,0.55)', texts: [L('Salon name', 0.45, 9, '#8a2a45', 'serif', 'zoom')] },
      { length: 4, bg1: '#8a2a45', bg2: '#5a1228', decor: 'sparkles', accent: '#ffd0dc', texts: [L('30% OFF', 0.42, 20, '#ffffff', 'sans', 'zoom'), L('on all services', 0.6, 7, '#ffd0dc', 'serif', 'fade', 0.5)] },
      { length: 4, bg1: '#ffe9ee', bg2: '#f9c6d2', decor: 'frame', accent: '#8a2a45', texts: [L('Book now\nPhone number', 0.5, 8, '#6e1d36', 'serif', 'slideUp')] },
    ],
  },
  {
    id: 'restaurant', name: 'Restaurant special', blurb: 'Dark and appetising, three slides', category: 'Offer', swatch: ['#1e2024', '#e42b52'],
    slides: [
      { length: 3, bg1: '#1e2024', bg2: '#3a1020', decor: 'circles', accent: 'rgba(228,43,82,0.35)', texts: [L("TODAY'S SPECIAL", 0.45, 7, '#ffaf70', 'sans', 'fade')] },
      { length: 4, bg1: '#e42b52', bg2: '#8a0f2c', decor: 'rays', accent: 'rgba(255,255,255,0.14)', texts: [L('Dish name', 0.42, 13, '#ffffff', 'serif', 'zoom'), L('₹ 000', 0.6, 12, '#ffd23f', 'sans', 'slideUp', 0.5)] },
      { length: 4, bg1: '#1e2024', bg2: '#3a1020', decor: 'stripes', accent: 'rgba(255,255,255,0.05)', texts: [L('Order now\nPhone number', 0.5, 8, '#ffffff', 'sans', 'fade')] },
    ],
  },
  {
    id: 'coaching', name: 'Admissions open', blurb: 'Navy and gold, three slides', category: 'Business', swatch: ['#16243f', '#e6c27a'],
    slides: [
      { length: 4, bg1: '#16243f', bg2: '#243a66', decor: 'sparkles', accent: gold, texts: [L('ADMISSIONS', 0.4, 12, '#ffffff', 'sans', 'slideUp'), L('OPEN', 0.54, 14, gold, 'sans', 'zoom', 0.4)] },
      { length: 5, bg1: '#f6f1e7', bg2: '#ebe2cf', decor: 'frame', accent: '#16243f', texts: [L('Session 2026–27\nLimited seats', 0.46, 8, '#16243f', 'serif', 'type')] },
      { length: 4, bg1: '#16243f', bg2: '#243a66', decor: 'stripes', accent: 'rgba(255,255,255,0.06)', texts: [L('Call: Phone number\nInstitute name', 0.5, 7, '#ffffff', 'sans', 'fade')] },
    ],
  },
  {
    id: 'hiring', name: "We're hiring", blurb: 'Bold recruitment post, two slides', category: 'Business', swatch: ['#7928ca', '#ff0080'],
    slides: [
      { length: 3, bg1: '#7928ca', bg2: '#ff0080', decor: 'rays', accent: 'rgba(255,255,255,0.14)', texts: [L("WE'RE\nHIRING", 0.45, 18, '#ffffff', 'sans', 'zoom')] },
      { length: 4, bg1: '#1e2024', bg2: '#3a2a52', decor: 'circles', accent: 'rgba(255,0,128,0.25)', texts: [L('Role name · City', 0.42, 8, '#ffffff', 'serif', 'slideUp'), L('Send your CV: email', 0.58, 6, '#ffaf70', 'sans', 'fade', 0.5)] },
    ],
  },
  {
    id: 'event-announce', name: 'Event announcement', blurb: 'Coral and charcoal, three slides', category: 'Business', swatch: ['#e42b52', '#1e2024'],
    slides: [
      { length: 3, bg1: '#1e2024', bg2: '#2c2f36', decor: 'circles', accent: 'rgba(228,43,82,0.4)', texts: [L('YOU ARE INVITED', 0.45, 8, '#ffaf70', 'sans', 'fade')] },
      { length: 4, bg1: '#e42b52', bg2: '#ffaf70', decor: 'confetti', texts: [L('Event name', 0.45, 13, '#ffffff', 'serif', 'zoom')] },
      { length: 4, bg1: '#1e2024', bg2: '#2c2f36', decor: 'stripes', accent: 'rgba(255,255,255,0.05)', texts: [L('DATE · TIME', 0.42, 8, '#ffffff', 'sans', 'slideUp'), L('Venue, City', 0.56, 6, '#ffaf70', 'serif', 'fade', 0.5)] },
    ],
  },
  {
    id: 'festive-sale', name: 'Festive sale', blurb: 'Loud and bright, two slides', category: 'Offer', swatch: ['#ff3b30', '#ffcc00'],
    slides: [
      { length: 3, bg1: '#ff3b30', bg2: '#ff8a00', decor: 'rays', accent: 'rgba(255,255,255,0.18)', texts: [L('FESTIVE\nSALE', 0.45, 18, '#ffffff', 'sans', 'zoom')] },
      { length: 4, bg1: '#ffcc00', bg2: '#ff8a00', decor: 'confetti', texts: [L('UP TO 50% OFF', 0.42, 11, '#1e2024', 'sans', 'slideUp'), L('Shop name · Address', 0.6, 5.5, '#1e2024', 'serif', 'fade', 0.5)] },
    ],
  },
  {
    id: 'exam-wishes', name: 'Best of luck', blurb: 'Encouraging card, two slides', category: 'Social', swatch: ['#2fb8ff', '#16243f'],
    slides: [
      { length: 3, bg1: '#16243f', bg2: '#2fb8ff', decor: 'sparkles', accent: '#ffffff', texts: [L('Best of luck!', 0.45, 12, '#ffffff', 'serif', 'zoom')] },
      { length: 4, bg1: '#2fb8ff', bg2: '#16243f', decor: 'circles', accent: 'rgba(255,255,255,0.2)', texts: [L('Believe in yourself.\nYou’ve got this.', 0.48, 8, '#ffffff', 'serif', 'type')] },
    ],
  },
  {
    id: 'travel-recap', name: 'Travel recap', blurb: 'Postcard style, three slides', category: 'Social', swatch: ['#2fb8ff', '#ffd23f'],
    slides: [
      { length: 3, bg1: '#2fb8ff', bg2: '#1b6fd1', decor: 'rays', accent: 'rgba(255,255,255,0.16)', texts: [L('TRAVEL\nDIARY', 0.45, 16, '#ffffff', 'sans', 'zoom')] },
      { length: 4, bg1: '#ffd23f', bg2: '#ff9f1c', decor: 'confetti', texts: [L('Place name', 0.42, 11, '#1e2024', 'serif', 'slideUp'), L('Add your photos from Media', 0.58, 5, '#1e2024', 'sans', 'fade', 0.5)] },
      { length: 3, bg1: '#16243f', bg2: '#2fb8ff', decor: 'sparkles', accent: '#ffffff', texts: [L('Until next time', 0.5, 9, '#ffffff', 'serif', 'fade')] },
    ],
  },
  {
    id: 'vlog-intro', name: 'Vlog intro', blurb: 'Channel opener, two slides', category: 'Social', swatch: ['#1e2024', '#ffd23f'],
    slides: [
      { length: 3, bg1: '#111111', bg2: '#2b2412', decor: 'stripes', accent: 'rgba(255,210,63,0.12)', texts: [L('EPISODE 01', 0.4, 6, '#ffd23f', 'sans', 'fade'), L('MY VLOG', 0.54, 18, '#ffffff', 'sans', 'zoom', 0.3)] },
      { length: 3, bg1: '#ffd23f', bg2: '#ff9f1c', decor: 'circles', accent: 'rgba(255,255,255,0.3)', texts: [L('Welcome to\nthe channel', 0.5, 10, '#1e2024', 'serif', 'slideUp')] },
    ],
  },
  {
    id: 'subscribe', name: 'Subscribe reminder', blurb: 'Red call to action, one slide', category: 'Social', swatch: ['#b00020', '#ff3b3b'],
    slides: [{ length: 4, bg1: '#b00020', bg2: '#ff3b3b', decor: 'rays', accent: 'rgba(255,255,255,0.14)', texts: [L('LIKE · SHARE', 0.4, 9, '#ffffff', 'sans', 'fade'), L('SUBSCRIBE', 0.54, 16, '#ffffff', 'sans', 'zoom', 0.4)] }],
  },
  {
    id: 'memories', name: 'Memories slideshow', blurb: 'Soft pastel, three slides', category: 'Birthday', swatch: ['#ffe9ee', '#f3b8c8'],
    slides: [
      { length: 4, bg1: '#ffe9ee', bg2: '#f9c6d2', decor: 'circles', accent: 'rgba(255,255,255,0.6)', texts: [L('Our memories', 0.45, 11, '#8a2a45', 'serif', 'zoom')] },
      { length: 5, bg1: '#f9c6d2', bg2: '#ffe9ee', decor: 'sparkles', accent: '#ffffff', texts: [L('Add your photos\nfrom Media', 0.46, 8, '#6e1d36', 'serif', 'fade')] },
      { length: 4, bg1: '#ffe9ee', bg2: '#f9c6d2', decor: 'frame', accent: '#8a2a45', texts: [L('With love,\nYour name', 0.5, 9, '#8a2a45', 'serif', 'slideUp')] },
    ],
  },
  {
    id: 'real-estate', name: 'Property showcase', blurb: 'Clean luxury, three slides', category: 'Business', swatch: ['#1e2024', '#e6c27a'],
    slides: [
      { length: 4, bg1: '#14110d', bg2: '#3a2c18', decor: 'frame', accent: gold, texts: [L('JUST LISTED', 0.42, 7, gold, 'sans', 'fade'), L('Dream Home', 0.55, 12, '#ffffff', 'serif', 'slideUp', 0.4)] },
      { length: 4, bg1: '#f6f1e7', bg2: '#e8dcc6', decor: 'stripes', accent: 'rgba(0,0,0,0.04)', texts: [L('3 BHK · 1,450 sq ft\nLocation, City', 0.5, 7, dark, 'serif', 'type')] },
      { length: 4, bg1: '#14110d', bg2: '#3a2c18', decor: 'sparkles', accent: gold, texts: [L('Book a visit\nPhone number', 0.5, 8, '#ffffff', 'sans', 'fade')] },
    ],
  },
  {
    id: 'product-promo', name: 'Product promotion', blurb: 'Bold product ad, three slides', category: 'Offer', swatch: ['#7928ca', '#ff0080'],
    slides: [
      { length: 3, bg1: '#7928ca', bg2: '#ff0080', decor: 'rays', accent: 'rgba(255,255,255,0.14)', texts: [L('NEW\nARRIVAL', 0.45, 18, '#ffffff', 'sans', 'zoom')] },
      { length: 4, bg1: '#ffffff', bg2: '#f3e8ff', decor: 'circles', accent: 'rgba(121,40,202,0.12)', texts: [L('Product name', 0.42, 11, dark, 'serif', 'slideUp'), L('Add your product photo from Media', 0.58, 5, '#7928ca', 'sans', 'fade', 0.5)] },
      { length: 3, bg1: '#ff0080', bg2: '#7928ca', decor: 'confetti', texts: [L('Order today\nPhone number', 0.5, 9, '#ffffff', 'sans', 'slideUp')] },
    ],
  },
  {
    id: 'education', name: 'Lesson intro', blurb: 'Teacher-style explainer, three slides', category: 'Business', swatch: ['#16243f', '#2fb8ff'],
    slides: [
      { length: 3, bg1: '#16243f', bg2: '#2c4a85', decor: 'circles', accent: 'rgba(47,184,255,0.2)', texts: [L('TODAY’S LESSON', 0.42, 7, '#2fb8ff', 'sans', 'fade'), L('Topic name', 0.55, 12, '#ffffff', 'serif', 'zoom', 0.4)] },
      { length: 5, bg1: '#f6f1e7', bg2: '#ebe2cf', decor: 'frame', accent: '#16243f', texts: [L('1. Point one\n2. Point two\n3. Point three', 0.5, 7, '#16243f', 'serif', 'type')] },
      { length: 3, bg1: '#16243f', bg2: '#2c4a85', decor: 'sparkles', accent: '#2fb8ff', texts: [L('Questions?\nSee you next class', 0.5, 8, '#ffffff', 'sans', 'fade')] },
    ],
  },
  {
    id: 'business-intro', name: 'Business introduction', blurb: 'Who we are, three slides', category: 'Business', swatch: ['#e42b52', '#1e2024'],
    slides: [
      { length: 3, bg1: '#1e2024', bg2: '#2c2f36', decor: 'circles', accent: 'rgba(228,43,82,0.4)', texts: [L('Business name', 0.45, 11, '#ffffff', 'serif', 'zoom')] },
      { length: 5, bg1: '#e42b52', bg2: '#ffaf70', decor: 'rays', accent: 'rgba(255,255,255,0.14)', texts: [L('What we do', 0.38, 8, '#ffffff', 'sans', 'fade'), L('One line about\nyour services', 0.54, 7, '#ffffff', 'serif', 'type', 0.5)] },
      { length: 3, bg1: '#1e2024', bg2: '#2c2f36', decor: 'stripes', accent: 'rgba(255,255,255,0.05)', texts: [L('Call · WhatsApp\nPhone number', 0.5, 8, '#ffaf70', 'sans', 'slideUp')] },
    ],
  },
  {
    id: 'congrats', name: 'Congratulations', blurb: 'Celebration card, two slides', category: 'Social', swatch: ['#ffd23f', '#e42b52'],
    slides: [
      { length: 3, bg1: '#ffd23f', bg2: '#ff9f1c', decor: 'confetti', texts: [L('CONGRATS!', 0.45, 15, '#1e2024', 'sans', 'zoom')] },
      { length: 4, bg1: '#e42b52', bg2: '#ffaf70', decor: 'sparkles', accent: '#ffffff', texts: [L('Name, we are proud\nof you', 0.5, 9, '#ffffff', 'serif', 'slideUp')] },
    ],
  },
  {
    id: 'wedding-mehrab', name: 'Mehrab arch invitation', blurb: 'Golden arch frame, three slides', category: 'Wedding', swatch: ['#5a0f24', '#e6c27a'],
    slides: [
      { length: 4, bg1: '#4a0b1e', bg2: '#7a1c36', decor: 'arch', accent: gold, texts: [L('॥ Shubh Vivah ॥', 0.4, 7, '#5a0f24', 'serif', 'zoom'), L('Bride & Groom', 0.52, 9, '#5a0f24', 'serif', 'slideUp', 0.5)] },
      { length: 4, bg1: '#4a0b1e', bg2: '#7a1c36', decor: 'arch', accent: gold, texts: [L('request your presence', 0.42, 6, '#5a0f24', 'serif', 'type'), L('DD · MM · YYYY', 0.55, 7, '#a8742a', 'serif', 'fade', 0.6)] },
      { length: 4, bg1: '#2a0610', bg2: '#5a0f24', decor: 'sparkles', accent: gold, texts: [L('Venue · City', 0.5, 8, gold, 'serif', 'slideUp')] },
    ],
  },
  {
    id: 'festival-mandala', name: 'Mandala festival greeting', blurb: 'Rotating mandala, three slides', category: 'Festival', swatch: ['#ff7a00', '#7a1c36'],
    slides: [
      { length: 4, bg1: '#ff8c1a', bg2: '#c8400a', decor: 'mandala', accent: 'rgba(255,230,160,0.55)', texts: [L('Happy Festival', 0.5, 12, '#ffffff', 'serif', 'zoom')] },
      { length: 4, bg1: '#7a1c36', bg2: '#3d0b1c', decor: 'mandala', accent: 'rgba(230,194,122,0.5)', texts: [L('Wishing you light,\njoy & prosperity', 0.5, 8, gold, 'serif', 'slideUp')] },
      { length: 3, bg1: '#ff8c1a', bg2: '#c8400a', decor: 'sparkles', accent: '#ffffff', texts: [L('From our family to yours', 0.5, 6, '#ffffff', 'sans', 'fade')] },
    ],
  },
  {
    id: 'wedding-paisley', name: 'Paisley save the date', blurb: 'Drifting paisley, two slides', category: 'Wedding', swatch: ['#0f4c5c', '#e6c27a'],
    slides: [
      { length: 4, bg1: '#0f4c5c', bg2: '#0a2f3a', decor: 'paisley', accent: 'rgba(230,194,122,0.5)', texts: [L('Save the date', 0.45, 10, gold, 'serif', 'zoom')] },
      { length: 4, bg1: '#0a2f3a', bg2: '#0f4c5c', decor: 'paisley', accent: 'rgba(230,194,122,0.5)', texts: [L('Name & Name', 0.45, 10, '#ffffff', 'serif', 'slideUp'), L('DD · MM · YYYY', 0.58, 6, gold, 'serif', 'fade', 0.6)] },
    ],
  },
];

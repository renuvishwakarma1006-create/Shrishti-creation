import { BLANK_SPECS, type BlankSpec } from '@/data/blankTemplates';
import type { DesignTemplate, TemplateElement } from '@/lib/types';

/**
 * Built-in design library: ready-made layouts for every canvas size, drawn from shapes, text and
 * the built-in graphics, so customers never need to upload anything to start. All wording is
 * placeholder text to be replaced.
 */

export type LibraryCategory = 'Wedding' | 'Birthday' | 'Business' | 'Festival' | 'Social' | 'Offer';
export const LIBRARY_CATEGORIES: LibraryCategory[] = ['Wedding', 'Birthday', 'Business', 'Festival', 'Social', 'Offer'];
export type LibraryTemplate = DesignTemplate & { category: LibraryCategory };

const SANS = 'DM Sans';
const SERIF = 'DM Serif Display';
const INK = '#1e2024';
const CORAL = '#e42b52';
const PEACH = '#ffaf70';
const GOLD = '#b98a3e';
const CREAM = '#fbf4ec';

let counter = 0;
const uid = (p: string) => `${p}-${++counter}`;

const rect = (left: number, top: number, width: number, height: number, fill: string, o: Partial<TemplateElement> = {}): TemplateElement => ({ id: uid('r'), kind: 'shape', label: 'Background shape', editable: false, left, top, width, height, fill, ...o });
const circle = (left: number, top: number, radius: number, fill: string, o: Partial<TemplateElement> = {}): TemplateElement => ({ id: uid('c'), kind: 'shape', label: 'Decor circle', editable: false, left, top, radius, fill, ...o });
const art = (graphic: string, left: number, top: number, size: number, fill: string, o: Partial<TemplateElement> = {}): TemplateElement => ({ id: uid('g'), kind: 'shape', label: 'Graphic', editable: true, left, top, width: size, height: size, graphic, fill, ...o });
const text = (label: string, value: string, left: number, top: number, width: number, size: number, fill: string, o: Partial<TemplateElement> = {}): TemplateElement => ({ id: uid('t'), kind: 'text', label, editable: true, left, top, width, text: value, fontSize: size, fontFamily: SANS, fill, textAlign: 'center', ...o });

type Build = (w: number, h: number) => TemplateElement[];

function make(id: string, name: string, category: LibraryCategory, specId: string, bg: string, build: Build): LibraryTemplate {
  const spec = BLANK_SPECS.find((s) => s.id === specId) as BlankSpec;
  return {
    id, name, category, productId: '', categoryId: '', previewImage: '', style: 'Built-in design',
    canvasWidth: spec.canvasWidth, canvasHeight: spec.canvasHeight, printWidthMm: spec.printWidthMm, printHeightMm: spec.printHeightMm, bleedMm: spec.bleedMm,
    fonts: [SANS, SERIF, 'Georgia', 'Arial', 'Courier New'], backgroundColor: bg, status: 'active',
    elements: build(spec.canvasWidth, spec.canvasHeight),
  };
}

const m = 40;

export const DESIGN_LIBRARY: LibraryTemplate[] = [
  /* ------------------------------------------------------------ invitations 500x700 */
  make('lib-wedding-ivory', 'Ivory & gold wedding', 'Wedding', 'blank-invitation', CREAM, (w, h) => [
    rect(0, 0, w, h, CREAM, { fillTo: '#f1dfc6' }),
    art('corner', 16, 16, 120, GOLD, { editable: false, label: 'Corner' }),
    art('corner', w - 136, 16, 120, GOLD, { editable: false, label: 'Corner', angle: 90, left: w - 16 }),
    art('corner', 16, h - 136, 120, GOLD, { editable: false, label: 'Corner', angle: 270, top: h - 16 }),
    art('corner', w - 136, h - 136, 120, GOLD, { editable: false, label: 'Corner', angle: 180, left: w - 16, top: h - 16 }),
    art('rosette', w / 2 - 36, 84, 72, GOLD),
    text('Intro', 'TOGETHER WITH THEIR FAMILIES', m, 176, w - m * 2, 12, '#7a5c2e', { charSpacing: 220 }),
    text('Names', 'Bride\n& Groom', m, 214, w - m * 2, 58, INK, { fontFamily: SERIF, lineHeight: 1.05 }),
    art('divider', w / 2 - 70, 312, 140, GOLD),
    text('Invite line', 'request the pleasure of your company\nat the celebration of their marriage', m, 420, w - m * 2, 17, '#5a4a30', { fontFamily: 'Georgia', fontStyle: 'italic', lineHeight: 1.5 }),
    text('Date', 'SATURDAY · 12 DECEMBER 2026', m, 512, w - m * 2, 15, INK, { fontWeight: 'bold', charSpacing: 160 }),
    text('Venue', 'Venue name · City', m, 546, w - m * 2, 15, '#7a5c2e'),
  ]),
  make('lib-wedding-royal', 'Royal maroon wedding', 'Wedding', 'blank-invitation', '#4a0b1e', (w, h) => [
    rect(0, 0, w, h, '#4a0b1e', { fillTo: '#7a1c36' }),
    rect(22, 22, w - 44, h - 44, 'rgba(0,0,0,0)', { stroke: '#e6c27a', strokeWidth: 2 }),
    rect(32, 32, w - 64, h - 64, 'rgba(0,0,0,0)', { stroke: '#e6c27a', strokeWidth: 1 }),
    art('mandala', w / 2 - 55, 70, 110, '#e6c27a'),
    text('Blessing', '॥ शुभ विवाह ॥', m, 196, w - m * 2, 22, '#e6c27a', { fontFamily: SERIF }),
    text('Names', 'Bride\nweds\nGroom', m, 250, w - m * 2, 46, '#fff5e0', { fontFamily: SERIF, lineHeight: 1.1 }),
    art('divider', w / 2 - 70, 372, 140, '#e6c27a'),
    text('Date', '12 · 12 · 2026', m, 480, w - m * 2, 22, '#e6c27a', { fontWeight: 'bold', charSpacing: 120 }),
    text('Venue', 'Venue name, City\nMuhurat: 7:00 pm', m, 520, w - m * 2, 15, '#fff5e0', { lineHeight: 1.5 }),
  ]),
  make('lib-wedding-blush', 'Blush floral invite', 'Wedding', 'blank-invitation', '#ffe9ee', (w, h) => [
    rect(0, 0, w, h, '#ffe9ee', { fillTo: '#f9c6d2' }),
    circle(-90, -90, 190, 'rgba(255,255,255,0.55)'),
    circle(w - 150, h - 150, 190, 'rgba(255,255,255,0.45)'),
    art('rosette', -20, 10, 130, '#f3a0b4', { editable: false }),
    art('rosette', w - 110, h - 140, 130, '#f3a0b4', { editable: false }),
    art('branch', w - 150, 18, 120, '#8a2a45', { editable: false }),
    text('Lead', 'SAVE THE DATE', m, 210, w - m * 2, 15, '#8a2a45', { charSpacing: 320, fontWeight: 'bold' }),
    text('Names', 'Names\nHere', m, 250, w - m * 2, 64, '#6e1d36', { fontFamily: SERIF, lineHeight: 1 }),
    text('Date', 'DD · MM · YYYY', m, 420, w - m * 2, 20, '#6e1d36', { fontWeight: 'bold', charSpacing: 220 }),
    text('Note', 'Formal invitation to follow', m, 458, w - m * 2, 14, '#8a2a45', { fontFamily: 'Georgia', fontStyle: 'italic' }),
  ]),
  make('lib-engagement', 'Navy engagement', 'Wedding', 'blank-invitation', '#101a30', (w, h) => [
    rect(0, 0, w, h, '#101a30', { fillTo: '#243a66' }),
    art('sparkles', 40, 50, 90, '#e6c27a', { editable: false }),
    art('sparkles', w - 130, h - 140, 90, '#e6c27a', { editable: false }),
    art('rings', w / 2 - 55, 120, 110, '#e6c27a'),
    text('Lead', "WE'RE ENGAGED", m, 262, w - m * 2, 14, '#e6c27a', { charSpacing: 340, fontWeight: 'bold' }),
    text('Names', 'Name & Name', m, 300, w - m * 2, 50, '#ffffff', { fontFamily: SERIF }),
    text('Line', 'Join us for the ring ceremony', m, 388, w - m * 2, 16, '#cdd6ee', { fontFamily: 'Georgia', fontStyle: 'italic' }),
    text('Details', 'DATE · TIME\nVenue, City', m, 448, w - m * 2, 16, '#ffffff', { lineHeight: 1.6, fontWeight: 'bold', charSpacing: 80 }),
  ]),
  make('lib-baby', 'Baby shower pastel', 'Birthday', 'blank-invitation', '#e3f1ff', (w, h) => [
    rect(0, 0, w, h, '#e3f1ff', { fillTo: '#ffe3ee' }),
    circle(-70, 420, 170, 'rgba(255,255,255,0.7)'),
    circle(w - 130, -60, 160, 'rgba(255,255,255,0.6)'),
    art('balloons', w / 2 - 70, 60, 140, '#7aa7e0'),
    text('Lead', "IT'S A BABY SHOWER", m, 220, w - m * 2, 14, '#4a5a8a', { charSpacing: 260, fontWeight: 'bold' }),
    text('Name', 'Honouring\nMama Name', m, 262, w - m * 2, 44, '#7a3a58', { fontFamily: SERIF, lineHeight: 1.05 }),
    art('sparkles', w / 2 - 45, 380, 90, '#f0a8c0'),
    text('Details', 'Saturday · 4:00 pm\nVenue, City', m, 480, w - m * 2, 16, '#4a5a8a', { lineHeight: 1.6 }),
  ]),
  make('lib-birthday-gold', 'Golden birthday', 'Birthday', 'blank-invitation', '#0d0d0d', (w, h) => [
    rect(0, 0, w, h, '#0d0d0d', { fillTo: '#2b2412' }),
    art('burst', w / 2 - 110, 70, 220, '#e6c27a', { editable: false, opacity: 0.18 }),
    art('crown', w / 2 - 44, 70, 88, '#e6c27a'),
    text('Lead', 'YOU ARE INVITED TO CELEBRATE', m, 200, w - m * 2, 12, '#e6c27a', { charSpacing: 260, fontWeight: 'bold' }),
    text('Number', '30', m, 232, w - m * 2, 150, '#e6c27a', { fontFamily: SERIF }),
    text('Name', "Name's Birthday Party", m, 420, w - m * 2, 28, '#ffffff', { fontFamily: SERIF }),
    text('Details', 'DATE · TIME · VENUE', m, 482, w - m * 2, 14, '#e6c27a', { charSpacing: 200, fontWeight: 'bold' }),
  ]),
  make('lib-kids-party', 'Kids party burst', 'Birthday', 'blank-invitation', '#ffd23f', (w, h) => [
    rect(0, 0, w, h, '#ffd23f', { fillTo: '#ff8a3d' }),
    circle(w - 140, h - 160, 200, 'rgba(255,255,255,0.22)'),
    art('burst', 40, 54, 150, '#ffffff', { editable: false, opacity: 0.35 }),
    art('balloons', w - 170, 40, 130, '#e42b52'),
    art('cake', w / 2 - 55, 430, 110, '#ffffff'),
    text('Lead', "LET'S PARTY!", m, 190, w - m * 2, 46, '#ffffff', { fontWeight: '800' }),
    text('Name', 'Name is turning 5', m, 262, w - m * 2, 30, '#1e2024', { fontFamily: SERIF }),
    text('Details', 'Sat · 4 PM · Venue name', m, 330, w - m * 2, 16, '#1e2024', { fontWeight: 'bold' }),
  ]),
  make('lib-diwali-card', 'Festival of lights', 'Festival', 'blank-invitation', '#140f38', (w, h) => [
    rect(0, 0, w, h, '#140f38', { fillTo: '#2d2270' }),
    art('sparkles', 30, 40, 100, '#ffb703', { editable: false }),
    art('sparkles', w - 130, 200, 90, '#ffb703', { editable: false }),
    art('diya', w / 2 - 80, 110, 160, '#ffb703'),
    text('Lead', 'WISHING YOU A', m, 300, w - m * 2, 14, '#cdd6ee', { charSpacing: 320 }),
    text('Title', 'Happy\nFestival', m, 336, w - m * 2, 58, '#ffb703', { fontFamily: SERIF, lineHeight: 1 }),
    text('From', 'With love from\nYour name & family', m, 500, w - m * 2, 16, '#ffffff', { lineHeight: 1.6 }),
  ]),
  /* ------------------------------------------------------------ posters / flyers 500x707 */
  make('lib-poster-sale', 'Big sale poster', 'Offer', 'blank-poster', '#ff3b30', (w, h) => [
    rect(0, 0, w, h, '#ff3b30', { fillTo: '#ff8a00' }),
    art('burst', w / 2 - 230, 100, 460, '#ffffff', { editable: false, opacity: 0.14 }),
    text('Lead', 'MEGA', m, 90, w - m * 2, 40, '#ffffff', { fontWeight: '800', charSpacing: 400 }),
    text('Title', 'SALE', m, 150, w - m * 2, 150, '#ffffff', { fontWeight: '800' }),
    rect(m + 30, 372, w - m * 2 - 60, 110, '#ffcc00', { editable: false, rx: 18 }),
    text('Offer', 'UP TO 50% OFF', m + 30, 394, w - m * 2 - 60, 40, '#1e2024', { fontWeight: '800' }),
    text('Dates', 'DATE – DATE', m + 30, 442, w - m * 2 - 60, 18, '#1e2024', { fontWeight: 'bold', charSpacing: 120 }),
    art('pin', m + 8, h - 120, 40, '#ffffff'),
    text('Where', 'Shop name · Address, City', m + 56, h - 108, w - m * 2 - 56, 16, '#ffffff', { textAlign: 'left', fontWeight: 'bold' }),
    art('phone', m + 8, h - 70, 36, '#ffffff'),
    text('Call', 'Phone number', m + 56, h - 62, w - m * 2 - 56, 16, '#ffffff', { textAlign: 'left', fontWeight: 'bold' }),
  ]),
  make('lib-poster-event', 'Event announcement', 'Business', 'blank-poster', '#1e2024', (w, h) => [
    rect(0, 0, w, h, '#1e2024'),
    circle(w - 260, -120, 300, CORAL),
    circle(-120, h - 220, 260, PEACH, { opacity: 0.9 }),
    text('Lead', 'YOU ARE INVITED', m, 120, w - m * 2, 14, PEACH, { textAlign: 'left', charSpacing: 360, fontWeight: 'bold' }),
    text('Title', 'Event\nName Here', m, 160, w - m * 2, 76, '#ffffff', { textAlign: 'left', fontFamily: SERIF, lineHeight: 1 }),
    text('Blurb', 'One short line about what the event is and why people should come.', m, 340, 330, 17, '#d9d6d0', { textAlign: 'left', lineHeight: 1.5 }),
    rect(m, 470, 150, 56, CORAL, { editable: false, rx: 28 }),
    text('Button', 'JOIN US', m, 487, 150, 18, '#ffffff', { fontWeight: '800', charSpacing: 160 }),
    text('When', 'DATE · TIME', m, h - 120, w - m * 2, 16, '#ffffff', { textAlign: 'left', fontWeight: 'bold', charSpacing: 120 }),
    text('Where', 'Venue name, City', m, h - 92, w - m * 2, 16, '#d9d6d0', { textAlign: 'left' }),
  ]),
  make('lib-poster-admission', 'Admissions open', 'Business', 'blank-poster', '#f6f1e7', (w, h) => [
    rect(0, 0, w, h, '#f6f1e7'),
    rect(0, 0, w, 260, '#16243f'),
    art('cap', w - 150, 40, 110, '#e6c27a'),
    text('School', 'Institute name', m, 52, 300, 22, '#e6c27a', { textAlign: 'left', fontFamily: SERIF }),
    text('Title', 'ADMISSIONS\nOPEN', m, 104, 340, 52, '#ffffff', { textAlign: 'left', fontWeight: '800', lineHeight: 1.02 }),
    text('Session', 'Session 2026–27', m, 300, w - m * 2, 24, '#16243f', { textAlign: 'left', fontFamily: SERIF }),
    text('List', '• Classes / courses offered\n• Experienced teachers\n• Limited seats available', m, 350, w - m * 2, 18, '#4a4d55', { textAlign: 'left', lineHeight: 1.8 }),
    rect(m, h - 150, w - m * 2, 92, '#16243f', { editable: false, rx: 16 }),
    text('Contact', 'Call: Phone number\nAddress, City', m + 20, h - 134, w - m * 2 - 40, 17, '#ffffff', { textAlign: 'left', lineHeight: 1.6 }),
  ]),
  make('lib-flyer-salon', 'Salon offer flyer', 'Offer', 'blank-flyer', '#fff0f3', (w, h) => [
    rect(0, 0, w, h, '#fff0f3', { fillTo: '#ffd9e2' }),
    art('rosette', w - 200, -40, 260, '#f6a5b9', { editable: false, opacity: 0.6 }),
    art('leaf', -30, h - 190, 200, '#e88aa3', { editable: false, opacity: 0.55 }),
    text('Brand', 'Salon name', m, 60, 300, 26, '#8a2a45', { textAlign: 'left', fontFamily: SERIF }),
    text('Title', 'Glow up\nthis season', m, 130, 380, 54, '#6e1d36', { textAlign: 'left', fontFamily: SERIF, lineHeight: 1.02 }),
    rect(m, 330, 240, 90, '#8a2a45', { editable: false, rx: 16 }),
    text('Offer', '30% OFF\non all services', m + 14, 344, 212, 22, '#ffffff', { fontWeight: '800', lineHeight: 1.2 }),
    text('Valid', 'Valid till DATE', m, 440, 300, 15, '#8a2a45', { textAlign: 'left' }),
    text('Book', 'Book now: Phone number\nAddress, City', m, h - 110, w - m * 2, 17, '#6e1d36', { textAlign: 'left', fontWeight: 'bold', lineHeight: 1.6 }),
  ]),
  make('lib-flyer-restaurant', 'Restaurant special', 'Offer', 'blank-flyer', '#1e2024', (w, h) => [
    rect(0, 0, w, h, '#1e2024'),
    circle(w / 2 - 190, 90, 190, '#e42b52'),
    art('burst', w / 2 - 150, 130, 300, PEACH, { editable: false, opacity: 0.35 }),
    text('Top', "TODAY'S SPECIAL", m, 60, w - m * 2, 14, PEACH, { charSpacing: 360, fontWeight: 'bold' }),
    text('Dish', 'Dish\nName', m, 160, w - m * 2, 60, '#ffffff', { fontFamily: SERIF, lineHeight: 1 }),
    text('Price', '₹ 000', m, 400, w - m * 2, 44, PEACH, { fontWeight: '800' }),
    text('Line', 'A short, tasty description of the dish goes here.', m + 30, 470, w - m * 2 - 60, 16, '#d9d6d0', { lineHeight: 1.5 }),
    text('Order', 'ORDER: Phone number', m, h - 90, w - m * 2, 17, '#ffffff', { fontWeight: 'bold', charSpacing: 120 }),
  ]),
  /* ------------------------------------------------------------ visiting cards 540x300 */
  make('lib-card-classic', 'Classic dark card', 'Business', 'blank-visiting-card', '#1e2024', (w, h) => [
    rect(0, 0, w, h, '#1e2024'),
    rect(0, 0, 14, h, CORAL, { editable: false }),
    text('Name', 'Your Name', 44, 52, 300, 34, '#ffffff', { textAlign: 'left', fontFamily: SERIF }),
    text('Role', 'DESIGNATION', 44, 100, 300, 12, PEACH, { textAlign: 'left', charSpacing: 300, fontWeight: 'bold' }),
    art('phone', 44, 170, 18, PEACH), text('Phone', 'Phone number', 72, 170, 260, 14, '#e8e4dc', { textAlign: 'left' }),
    art('mail', 44, 198, 18, PEACH), text('Email', 'you@email.com', 72, 198, 260, 14, '#e8e4dc', { textAlign: 'left' }),
    art('pin', 44, 226, 18, PEACH), text('Address', 'Address, City', 72, 226, 260, 14, '#e8e4dc', { textAlign: 'left' }),
    art('rosette', w - 140, 60, 90, CORAL, { opacity: 0.9 }),
    text('Brand', 'BRAND', w - 190, 196, 140, 14, '#ffffff', { charSpacing: 300, fontWeight: 'bold' }),
  ]),
  make('lib-card-light', 'Clean light card', 'Business', 'blank-visiting-card', '#ffffff', (w, h) => [
    rect(0, 0, w, h, '#ffffff'),
    rect(0, h - 70, w, 70, '#f5f1eb', { editable: false }),
    art('blob', w - 150, -40, 220, '#ffe0e8', { editable: false }),
    text('Name', 'Your Name', 40, 44, 340, 36, INK, { textAlign: 'left', fontFamily: SERIF }),
    text('Role', 'Profession · Business name', 40, 92, 340, 14, CORAL, { textAlign: 'left', fontWeight: 'bold' }),
    text('Info', 'Phone number\nyou@email.com\nAddress, City', 40, 150, 300, 15, '#4a4d55', { textAlign: 'left', lineHeight: 1.65 }),
    text('Web', 'www.yourwebsite.com', 40, h - 46, 300, 13, '#62646b', { textAlign: 'left' }),
    art('globe', w - 70, h - 54, 36, CORAL),
  ]),
  make('lib-card-gold', 'Gold luxury card', 'Business', 'blank-visiting-card', '#14110d', (w, h) => [
    rect(0, 0, w, h, '#14110d', { fillTo: '#3a2c18' }),
    rect(14, 14, w - 28, h - 28, 'rgba(0,0,0,0)', { stroke: '#e6c27a', strokeWidth: 1.5 }),
    art('mandala', w / 2 - 38, 28, 76, '#e6c27a'),
    text('Name', 'Your Name', 40, 126, w - 80, 32, '#e6c27a', { fontFamily: SERIF }),
    text('Role', 'TITLE · COMPANY', 40, 170, w - 80, 11, '#ffffff', { charSpacing: 340 }),
    text('Info', 'Phone number  ·  you@email.com', 40, 218, w - 80, 13, '#e8e4dc'),
    text('Address', 'Address, City', 40, 242, w - 80, 13, '#e8e4dc'),
  ]),
  make('lib-card-coral', 'Coral creative card', 'Business', 'blank-visiting-card', CORAL, (w, h) => [
    rect(0, 0, w, h, CORAL, { fillTo: PEACH }),
    circle(w - 150, -70, 150, 'rgba(255,255,255,0.25)'),
    circle(-60, h - 90, 120, 'rgba(255,255,255,0.18)'),
    text('Name', 'Your Name', 40, 60, 340, 38, '#ffffff', { textAlign: 'left', fontWeight: '800' }),
    text('Role', 'Designer · Maker · Dreamer', 40, 110, 340, 15, '#ffffff', { textAlign: 'left' }),
    rect(40, 160, 54, 4, '#ffffff', { editable: false }),
    text('Info', 'Phone number\nyou@email.com', 40, 184, 300, 15, '#ffffff', { textAlign: 'left', lineHeight: 1.7, fontWeight: 'bold' }),
    art('sparkles', w - 110, h - 110, 80, '#ffffff', { opacity: 0.9 }),
  ]),
  /* ------------------------------------------------------------ social 540x540 */
  make('lib-ig-quote', 'Quote card', 'Social', 'blank-instagram-post', '#f7f3ec', (w, h) => [
    rect(0, 0, w, h, '#f7f3ec', { fillTo: '#e8d9c3' }),
    art('sparkle', w - 120, 40, 70, GOLD, { editable: false, opacity: 0.8 }),
    art('chat', 56, 56, 60, CORAL),
    text('Quote', '“Your inspiring quote goes right here.”', 56, 170, w - 112, 38, INK, { textAlign: 'left', fontFamily: SERIF, lineHeight: 1.2 }),
    rect(56, h - 120, 50, 4, CORAL, { editable: false }),
    text('Author', '— Name', 56, h - 96, 300, 16, '#62646b', { textAlign: 'left', fontWeight: 'bold' }),
  ]),
  make('lib-ig-offer', 'Offer post', 'Offer', 'blank-instagram-post', '#1e2024', (w, h) => [
    rect(0, 0, w, h, '#1e2024'),
    circle(w - 220, -90, 260, CORAL),
    circle(-90, h - 170, 220, PEACH),
    text('Lead', 'LIMITED OFFER', 44, 70, 300, 14, PEACH, { textAlign: 'left', charSpacing: 340, fontWeight: 'bold' }),
    text('Title', 'Flat 30%\nOFF', 44, 112, 440, 88, '#ffffff', { textAlign: 'left', fontWeight: '800', lineHeight: 0.98 }),
    text('Line', 'On all products this week only.', 44, 330, 400, 18, '#d9d6d0', { textAlign: 'left' }),
    rect(44, h - 110, 190, 52, CORAL, { editable: false, rx: 26 }),
    text('CTA', 'ORDER NOW', 44, h - 98, 190, 16, '#ffffff', { fontWeight: '800', charSpacing: 140 }),
  ]),
  make('lib-ig-hello', 'New arrival', 'Social', 'blank-instagram-post', '#ffe9ee', (w, h) => [
    rect(0, 0, w, h, '#ffe9ee', { fillTo: '#f9c6d2' }),
    art('blob', 150, 80, 340, '#ffffff', { editable: false, opacity: 0.55 }),
    art('burst', 40, 40, 130, CORAL),
    text('Badge', 'NEW', 40, 78, 130, 36, '#ffffff', { fontWeight: '800', charSpacing: 120 }),
    text('Title', 'Introducing\nSomething New', 70, 220, w - 140, 44, '#6e1d36', { fontFamily: SERIF, lineHeight: 1.05 }),
    text('Line', 'A short line about it. Available now.', 70, 340, w - 140, 16, '#8a2a45'),
    text('Handle', '@yourbrand', 70, h - 70, w - 140, 15, '#6e1d36', { fontWeight: 'bold' }),
  ]),
  make('lib-ig-birthday', 'Birthday wish', 'Birthday', 'blank-instagram-post', '#ffaf70', (w, h) => [
    rect(0, 0, w, h, '#ffaf70', { fillTo: '#ff7a90' }),
    art('balloons', 40, 40, 150, '#ffffff', { opacity: 0.95 }),
    art('gift', w - 190, h - 190, 150, '#ffffff'),
    art('sparkles', w - 150, 30, 100, '#ffffff', { editable: false }),
    text('Title', 'Happy\nBirthday!', 40, 190, w - 80, 72, '#ffffff', { textAlign: 'left', fontFamily: SERIF, lineHeight: 1 }),
    text('Name', 'Name', 40, 360, 300, 30, '#1e2024', { textAlign: 'left', fontWeight: '800' }),
  ]),
  /* ------------------------------------------------------------ story 360x640 */
  make('lib-story-sale', 'Story sale', 'Offer', 'blank-story', '#e42b52', (w, h) => [
    rect(0, 0, w, h, CORAL, { fillTo: PEACH }),
    circle(w - 150, -70, 200, 'rgba(255,255,255,0.22)'),
    circle(-90, h - 200, 220, 'rgba(255,255,255,0.18)'),
    text('Lead', 'WEEKEND', 30, 120, w - 60, 20, '#ffffff', { charSpacing: 400, fontWeight: 'bold' }),
    text('Title', 'SALE', 30, 160, w - 60, 96, '#ffffff', { fontWeight: '800' }),
    text('Offer', 'Up to 50% off', 30, 310, w - 60, 28, '#1e2024', { fontFamily: SERIF }),
    rect(70, 420, w - 140, 54, '#1e2024', { editable: false, rx: 27 }),
    text('CTA', 'SHOP NOW', 70, 434, w - 140, 16, '#ffffff', { fontWeight: '800', charSpacing: 160 }),
    text('Handle', '@yourbrand', 30, h - 70, w - 60, 14, '#ffffff', { fontWeight: 'bold' }),
  ]),
  make('lib-story-save', 'Save the date story', 'Wedding', 'blank-story', '#fbf4ec', (w, h) => [
    rect(0, 0, w, h, '#fbf4ec', { fillTo: '#ecd9bf' }),
    rect(18, 18, w - 36, h - 36, 'rgba(0,0,0,0)', { stroke: GOLD, strokeWidth: 1.5 }),
    art('rosette', w / 2 - 36, 80, 72, GOLD),
    text('Lead', 'SAVE THE DATE', 30, 200, w - 60, 13, '#7a5c2e', { charSpacing: 340, fontWeight: 'bold' }),
    text('Names', 'Bride\n&\nGroom', 30, 240, w - 60, 52, INK, { fontFamily: SERIF, lineHeight: 1.1 }),
    art('divider', w / 2 - 60, 388, 120, GOLD),
    text('Date', '12 DECEMBER 2026', 30, 480, w - 60, 16, '#7a5c2e', { fontWeight: 'bold', charSpacing: 200 }),
  ]),
  make('lib-story-quote', 'Story quote', 'Social', 'blank-story', '#16243f', (w, h) => [
    rect(0, 0, w, h, '#16243f', { fillTo: '#2fb8ff' }),
    art('sparkles', w - 150, 70, 100, '#ffffff', { editable: false, opacity: 0.8 }),
    text('Quote', 'Make it simple,\nbut significant.', 30, 230, w - 60, 34, '#ffffff', { fontFamily: SERIF, lineHeight: 1.2 }),
    rect(w / 2 - 25, 400, 50, 4, '#ffffff', { editable: false }),
    text('Author', '@yourbrand', 30, 430, w - 60, 15, '#d9ecff', { fontWeight: 'bold' }),
  ]),
  /* ------------------------------------------------------------ youtube 640x360 */
  make('lib-yt-bold', 'Bold thumbnail', 'Social', 'blank-youtube', '#7928ca', (w, h) => [
    rect(0, 0, w, h, '#7928ca', { fillTo: '#ff0080' }),
    art('burst', w - 280, 20, 300, '#ffffff', { editable: false, opacity: 0.15 }),
    text('Title', 'YOUR BIG\nVIDEO TITLE', 36, 50, 420, 54, '#ffffff', { textAlign: 'left', fontWeight: '800', lineHeight: 0.98 }),
    rect(36, h - 90, 190, 46, '#ffd23f', { editable: false, rx: 10 }),
    text('Tag', 'WATCH NOW', 36, h - 80, 190, 18, '#1e2024', { fontWeight: '800' }),
    art('arrow', w - 170, h - 170, 120, '#ffffff'),
  ]),
  make('lib-yt-clean', 'Clean thumbnail', 'Social', 'blank-youtube', '#f6f1e7', (w, h) => [
    rect(0, 0, w, h, '#f6f1e7'),
    rect(0, 0, 18, h, CORAL, { editable: false }),
    circle(w - 190, -60, 220, '#ffe0e8'),
    text('Kicker', 'EPISODE 01', 52, 60, 300, 14, CORAL, { textAlign: 'left', charSpacing: 300, fontWeight: 'bold' }),
    text('Title', 'A simple,\nclear title', 52, 96, 420, 62, INK, { textAlign: 'left', fontFamily: SERIF, lineHeight: 1.02 }),
    text('Channel', 'Your channel name', 52, h - 60, 300, 16, '#62646b', { textAlign: 'left', fontWeight: 'bold' }),
  ]),
  /* ------------------------------------------------------------ banners 900x300 */
  make('lib-banner-opening', 'Grand opening banner', 'Business', 'blank-banner', '#2a1466', (w, h) => [
    rect(0, 0, w, h, '#2a1466', { fillTo: '#7c3aed' }),
    art('burst', 20, -10, 320, '#ffffff', { editable: false, opacity: 0.12 }),
    art('sparkles', w - 130, 20, 100, '#ffd9a0', { editable: false }),
    text('Title', 'GRAND OPENING', 80, 70, w - 160, 66, '#ffffff', { fontWeight: '800', charSpacing: 80 }),
    text('Shop', 'Shop name', 80, 168, w - 160, 30, '#ffd9a0', { fontFamily: SERIF }),
    text('Where', 'Date · Time · Address, City · Phone number', 80, 232, w - 160, 18, '#ffffff', { fontWeight: 'bold' }),
  ]),
  make('lib-banner-festival', 'Festival greeting banner', 'Festival', 'blank-banner', '#ffcf8a', (w, h) => [
    rect(0, 0, w, h, '#ffcf8a', { fillTo: '#e42b52' }),
    art('marigold', -20, 30, 220, '#ffffff', { editable: false, opacity: 0.35 }),
    art('marigold', w - 200, 30, 220, '#ffffff', { editable: false, opacity: 0.35 }),
    art('diya', w / 2 - 36, 36, 72, '#ffffff'),
    text('Title', 'Happy Festival', 80, 120, w - 160, 70, '#ffffff', { fontFamily: SERIF }),
    text('From', 'Warm wishes from Your name & family', 80, 220, w - 160, 20, '#ffffff', { fontWeight: 'bold' }),
  ]),
];

export const libraryTemplateById = (id: string): LibraryTemplate | undefined => DESIGN_LIBRARY.find((t) => t.id === id);

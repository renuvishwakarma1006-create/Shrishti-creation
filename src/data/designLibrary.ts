import { BLANK_SPECS, type BlankSpec } from '@/data/blankTemplates';
import type { DesignTemplate, TemplateElement } from '@/lib/types';

/**
 * Built-in design library: ready-made layouts for every canvas size, drawn from shapes, text and
 * the built-in graphics, so customers never need to upload anything to start. All wording is
 * placeholder text to be replaced.
 */

export type LibraryCategory = 'Wedding' | 'Birthday' | 'Business' | 'Festival' | 'Social' | 'Offer' | 'Certificate' | 'Photo' | 'Resume';
export const LIBRARY_CATEGORIES: LibraryCategory[] = ['Wedding', 'Birthday', 'Business', 'Festival', 'Social', 'Offer', 'Certificate', 'Photo', 'Resume'];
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

const photo = (label: string, left: number, top: number, width: number, height: number, tint = '#e8e1d6', o: Partial<TemplateElement> = {}): TemplateElement => ({ id: uid('p'), kind: 'image', label, editable: true, left, top, width, height, role: 'photo', fill: tint, rx: 6, ...o });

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
  /* ------------------------------------------------------------ certificates 700x495 */
  make('lib-cert-appreciation', 'Certificate of appreciation', 'Certificate', 'blank-certificate', '#fffdf7', (w, h) => [
    rect(0, 0, w, h, '#fffdf7'),
    rect(18, 18, w - 36, h - 36, 'rgba(0,0,0,0)', { stroke: '#16243f', strokeWidth: 6 }),
    rect(32, 32, w - 64, h - 64, 'rgba(0,0,0,0)', { stroke: GOLD, strokeWidth: 1.5 }),
    art('corner', 40, 40, 90, GOLD, { editable: false }), art('corner', w - 40, 40, 90, GOLD, { editable: false, angle: 90 }),
    art('corner', 40, h - 40 - 90 + 90, 90, GOLD, { editable: false, angle: 270, top: h - 40 }), art('corner', w - 40, h - 40, 90, GOLD, { editable: false, angle: 180 }),
    text('Title', 'CERTIFICATE', 60, 78, w - 120, 44, '#16243f', { fontFamily: SERIF, charSpacing: 120 }),
    text('Sub', 'OF APPRECIATION', 60, 130, w - 120, 16, GOLD, { charSpacing: 400, fontWeight: 'bold' }),
    text('Lead', 'This certificate is proudly presented to', 60, 186, w - 120, 15, '#4a4d55'),
    text('Name', 'Recipient Name', 60, 216, w - 120, 46, '#16243f', { fontFamily: SERIF, fontStyle: 'italic' }),
    rect(w / 2 - 150, 274, 300, 1.5, GOLD, { editable: false }),
    text('Reason', 'in recognition of outstanding effort, dedication and\ncontribution. Replace this wording with your own.', 90, 292, w - 180, 14, '#4a4d55', { lineHeight: 1.6 }),
    art('burst', w / 2 - 34, h - 138, 68, GOLD), art('star', w / 2 - 14, h - 118, 28, '#ffffff', { editable: false }),
    rect(80, h - 86, 170, 1, '#16243f', { editable: false }), text('Sign 1', 'Signature · Name', 80, h - 78, 170, 11, '#4a4d55'),
    rect(w - 250, h - 86, 170, 1, '#16243f', { editable: false }), text('Date', 'Date', w - 250, h - 78, 170, 11, '#4a4d55'),
  ]),
  make('lib-cert-achievement', 'Certificate of achievement', 'Certificate', 'blank-certificate', '#ffffff', (w, h) => [
    rect(0, 0, w, h, '#ffffff'),
    rect(0, 0, 150, h, '#16243f', { fillTo: '#2c4a85' }),
    rect(150, 0, 8, h, GOLD, { editable: false }),
    art('crown', 36, 60, 78, '#e6c27a'),
    text('Org', 'Institute\nName', 12, 170, 126, 16, '#ffffff', { fontFamily: SERIF, lineHeight: 1.3 }),
    text('Title', 'CERTIFICATE', 190, 58, w - 230, 40, '#16243f', { textAlign: 'left', fontWeight: '800', charSpacing: 80 }),
    text('Sub', 'OF ACHIEVEMENT', 190, 106, w - 230, 15, GOLD, { textAlign: 'left', charSpacing: 380, fontWeight: 'bold' }),
    text('Lead', 'Awarded to', 190, 168, w - 230, 14, '#62646b', { textAlign: 'left' }),
    text('Name', 'Recipient Name', 190, 192, w - 230, 44, '#16243f', { textAlign: 'left', fontFamily: SERIF, fontStyle: 'italic' }),
    text('Reason', 'for successfully completing the programme with distinction.\nReplace with your own wording.', 190, 262, w - 230, 14, '#4a4d55', { textAlign: 'left', lineHeight: 1.6 }),
    rect(190, h - 90, 160, 1, '#16243f', { editable: false }), text('Sign', 'Signature · Name', 190, h - 82, 160, 11, '#4a4d55', { textAlign: 'left' }),
    rect(w - 230, h - 90, 160, 1, '#16243f', { editable: false }), text('Date', 'Date', w - 230, h - 82, 160, 11, '#4a4d55', { textAlign: 'left' }),
  ]),
  make('lib-cert-modern', 'Modern completion certificate', 'Certificate', 'blank-certificate', '#f6f1e7', (w, h) => [
    rect(0, 0, w, h, '#f6f1e7'),
    rect(0, 0, w, 14, CORAL, { editable: false }), rect(0, h - 14, w, 14, CORAL, { editable: false }),
    circle(w - 150, -90, 170, '#ffe0e8', { editable: false }),
    art('sparkles', 50, 50, 80, CORAL, { editable: false }),
    text('Title', 'Certificate of Completion', 60, 98, w - 120, 38, INK, { fontFamily: SERIF }),
    text('Lead', 'This is to certify that', 60, 170, w - 120, 15, '#62646b'),
    text('Name', 'Recipient Name', 60, 200, w - 120, 44, CORAL, { fontFamily: SERIF }),
    text('Reason', 'has completed the course successfully. Replace this text.', 60, 268, w - 120, 15, INK),
    text('Sign', 'Authorised signature · Date', 60, h - 70, w - 120, 12, '#62646b'),
  ]),
  /* ------------------------------------------------------------ photo templates */
  make('lib-photo-birthday', 'Birthday photo card', 'Photo', 'blank-instagram-post', '#fde6ef', (w, h) => [
    rect(0, 0, w, h, '#fde6ef', { fillTo: '#ffd0dc' }),
    circle(w - 190, h - 190, 230, 'rgba(255,255,255,0.55)', { editable: false }),
    photo('Birthday photo', w - 270, 60, 210, 270, '#f3b8c8', { rx: 105 }),
    art('balloons', 300, 300, 150, '#e0457b'),
    text('Title', 'HAPPY\nBirthday', 40, 80, 270, 54, '#8a2a45', { textAlign: 'left', fontFamily: SERIF, lineHeight: 0.95 }),
    text('Name', 'My best friend, Name', 40, 230, 250, 18, '#6e1d36', { textAlign: 'left', fontWeight: 'bold' }),
    text('Wish', 'May this day bring you happiness,\nsuccess and all that you desire.', 40, 290, 270, 14, '#8a2a45', { textAlign: 'left', lineHeight: 1.55 }),
    art('gift', 40, h - 130, 80, '#e0457b'),
  ]),
  make('lib-photo-wedding-story', 'Wedding photo story', 'Photo', 'blank-story', '#4a0b1e', (w, h) => [
    rect(0, 0, w, h, '#4a0b1e', { fillTo: '#7a1c36' }),
    rect(14, 14, w - 28, h - 28, 'rgba(0,0,0,0)', { stroke: '#e6c27a', strokeWidth: 1.5 }),
    photo('Couple photo', 60, 70, w - 120, 270, '#9a4a5e', { rx: 140 }),
    art('sparkles', 34, 34, 60, '#e6c27a', { editable: false }),
    text('Lead', 'WEDDING INVITATION', 30, 375, w - 60, 12, '#e6c27a', { charSpacing: 300, fontWeight: 'bold' }),
    text('Names', 'Bride & Groom', 30, 400, w - 60, 38, '#fff5e0', { fontFamily: SERIF }),
    text('Date', 'DD · MM · YYYY\nVenue, City', 30, 470, w - 60, 15, '#e6c27a', { lineHeight: 1.6, fontWeight: 'bold' }),
  ]),
  make('lib-photo-invite', 'Photo invitation', 'Photo', 'blank-invitation', '#fbf4ec', (w, h) => [
    rect(0, 0, w, h, '#fbf4ec'),
    photo('Main photo', 30, 30, w - 60, 330, '#e6d7c3', { rx: 150 }),
    art('divider', w / 2 - 60, 362, 120, GOLD),
    text('Lead', 'WE ARE GETTING MARRIED', 40, 450, w - 80, 12, '#7a5c2e', { charSpacing: 300, fontWeight: 'bold' }),
    text('Names', 'Name & Name', 40, 480, w - 80, 44, INK, { fontFamily: SERIF }),
    text('Details', 'DD MONTH YYYY  ·  Venue, City', 40, 560, w - 80, 14, '#7a5c2e', { fontWeight: 'bold', charSpacing: 120 }),
  ]),
  make('lib-collage-polaroid', 'Polaroid collage', 'Photo', 'blank-instagram-post', '#efe6d8', (w, h) => [
    rect(0, 0, w, h, '#efe6d8'),
    rect(40, 70, 200, 240, '#ffffff', { editable: false, angle: -6, stroke: '#ddd', strokeWidth: 1 }), photo('Photo 1', 52, 84, 176, 176, '#d8c9b5', { angle: -6 }),
    rect(300, 60, 200, 240, '#ffffff', { editable: false, angle: 5, stroke: '#ddd', strokeWidth: 1 }), photo('Photo 2', 290, 82, 176, 176, '#c9d6c8', { angle: 5 }),
    rect(170, 270, 200, 240, '#ffffff', { editable: false, angle: -2, stroke: '#ddd', strokeWidth: 1 }), photo('Photo 3', 172, 286, 176, 176, '#d9c3c3', { angle: -2 }),
    text('Caption', 'best of friends', 180, 474, 190, 22, '#6e1d36', { fontFamily: SERIF, fontStyle: 'italic' }),
    art('heart', 450, 440, 50, '#e0457b'),
  ]),
  make('lib-collage-moodboard', 'Moodboard collage', 'Photo', 'blank-story', '#f3eee6', (w, h) => [
    rect(0, 0, w, h, '#f3eee6'),
    photo('Photo 1', 20, 20, 150, 200, '#d9cdbd'), photo('Photo 2', 186, 20, 154, 120, '#c8d3c9'),
    photo('Photo 3', 186, 150, 154, 150, '#d8c5c5'), photo('Photo 4', 20, 230, 150, 150, '#cfd6e0'),
    photo('Photo 5', 20, 390, 320, 130, '#e2d5c0'),
    text('Title', 'MY MOODBOARD', 20, 540, w - 40, 22, INK, { fontFamily: SERIF, charSpacing: 200 }),
    text('Handle', '@yourname', 20, 580, w - 40, 12, '#62646b'),
  ]),
  make('lib-photo-thanks', 'Thank-you photo card', 'Photo', 'blank-instagram-post', '#ffe9ee', (w, h) => [
    rect(0, 0, w, h, '#ffe9ee', { fillTo: '#ffd0dc' }),
    art('blob', 20, 90, 440, '#ffffff', { editable: false, opacity: 0.6 }),
    photo('Photo', 330, 40, 170, 170, '#f3b8c8', { rx: 85 }),
    art('heart', 60, 50, 60, '#e0457b'),
    text('Title', 'Thank You', 40, 190, w - 80, 70, '#8a2a45', { fontFamily: SERIF, fontStyle: 'italic' }),
    text('Line', 'For watching, supporting and being part\nof the journey.', 60, 330, w - 120, 16, '#6e1d36', { lineHeight: 1.5 }),
    art('gift', w / 2 - 35, 400, 70, '#e0457b'),
  ]),
  make('lib-recipe', 'Food recipe post', 'Photo', 'blank-instagram-post', '#7a3a18', (w, h) => [
    rect(0, 0, w, h, '#7a3a18', { fillTo: '#4a2008' }),
    photo('Food photo', 40, 40, 460, 270, '#c9854a', { rx: 14 }),
    text('Title', 'DELICIOUS\nRECIPE', 40, 330, 300, 46, '#fff1d6', { textAlign: 'left', fontWeight: '800', lineHeight: 0.98 }),
    rect(40, 450, 170, 44, '#e42b52', { editable: false, rx: 22 }), text('Tag', 'TRY IT NOW', 40, 462, 170, 15, '#ffffff', { fontWeight: '800', charSpacing: 120 }),
    art('leaf', w - 130, 340, 90, '#7bbf6a', { editable: false }),
  ]),
  make('lib-fashion', 'Fashion lookbook story', 'Photo', 'blank-story', '#f4f0ea', (w, h) => [
    rect(0, 0, w, h, '#f4f0ea'),
    photo('Look photo', 30, 30, w - 60, 400, '#d6cbbd', { rx: 4 }),
    text('Title', 'THE FASHION\nEDIT', 30, 448, w - 60, 34, INK, { textAlign: 'left', fontFamily: SERIF, lineHeight: 1 }),
    rect(30, 530, 40, 3, CORAL, { editable: false }),
    text('Line', 'New season · Limited stock', 30, 546, w - 60, 13, '#62646b', { textAlign: 'left' }),
    text('Handle', '@yourbrand', 30, 590, w - 60, 12, INK, { textAlign: 'left', fontWeight: 'bold', charSpacing: 120 }),
  ]),
  make('lib-logo-jewel', 'Monogram logo', 'Business', 'blank-instagram-post', '#4a0b1e', (w, h) => [
    rect(0, 0, w, h, '#4a0b1e', { fillTo: '#6e1830' }),
    rect(24, 24, w - 48, h - 48, 'rgba(0,0,0,0)', { stroke: '#e6c27a', strokeWidth: 1 }),
    art('crown', w / 2 - 28, 90, 56, '#e6c27a'),
    text('Mono', 'AS', 40, 160, w - 80, 120, '#e6c27a', { fontFamily: SERIF }),
    text('Brand', 'ANIKA SHAH', 40, 320, w - 80, 26, '#fff5e0', { charSpacing: 400, fontFamily: SERIF }),
    text('Tag', 'JEWELLERY', 40, 362, w - 80, 13, '#e6c27a', { charSpacing: 600, fontWeight: 'bold' }),
  ]),
  /* ------------------------------------------------------------ resume / deck / misc */
  make('lib-resume-clean', 'Clean resume', 'Resume', 'blank-poster', '#ffffff', (w, h) => [
    rect(0, 0, w, h, '#ffffff'),
    rect(0, 0, 170, h, '#f1ebe1', { editable: false }),
    photo('Profile photo', 30, 36, 110, 110, '#d8cbb8', { rx: 55 }),
    text('Contact', 'CONTACT\nPhone number\nyou@email.com\nCity, State', 16, 176, 140, 11, '#4a4d55', { textAlign: 'left', lineHeight: 1.7 }),
    text('Skills', 'SKILLS\nSkill one\nSkill two\nSkill three', 16, 300, 140, 11, '#4a4d55', { textAlign: 'left', lineHeight: 1.7 }),
    text('Name', 'YOUR NAME', 200, 40, 270, 34, INK, { textAlign: 'left', fontFamily: SERIF, charSpacing: 60 }),
    text('Role', 'PROFESSION', 200, 86, 270, 12, CORAL, { textAlign: 'left', charSpacing: 300, fontWeight: 'bold' }),
    text('Profile', 'PROFILE\nWrite two or three lines about yourself, your strengths and what you are looking for.', 200, 140, 270, 11, '#4a4d55', { textAlign: 'left', lineHeight: 1.65 }),
    text('Experience', 'EXPERIENCE\nJob title · Company · Years\nOne line about what you did.\n\nJob title · Company · Years\nOne line about what you did.', 200, 270, 270, 11, '#4a4d55', { textAlign: 'left', lineHeight: 1.65 }),
    text('Education', 'EDUCATION\nCourse · Institute · Year', 200, 500, 270, 11, '#4a4d55', { textAlign: 'left', lineHeight: 1.65 }),
  ]),
  make('lib-resume-modern', 'Modern resume', 'Resume', 'blank-poster', '#ffffff', (w, h) => [
    rect(0, 0, w, h, '#ffffff'),
    rect(0, 0, w, 150, '#16243f', { fillTo: '#2c4a85' }),
    photo('Profile photo', w - 150, 24, 100, 100, '#6f86b5', { rx: 50 }),
    text('Name', 'YOUR NAME', 40, 36, 300, 36, '#ffffff', { textAlign: 'left', fontWeight: '800', charSpacing: 60 }),
    text('Role', 'Profession · City', 40, 92, 300, 14, '#e6c27a', { textAlign: 'left' }),
    text('About', 'ABOUT ME\nA short introduction in two or three lines.', 40, 190, 420, 12, '#4a4d55', { textAlign: 'left', lineHeight: 1.65 }),
    text('Work', 'WORK EXPERIENCE\nJob title · Company · Years\nWhat you achieved.\n\nJob title · Company · Years\nWhat you achieved.', 40, 300, 420, 12, '#4a4d55', { textAlign: 'left', lineHeight: 1.65 }),
    text('Edu', 'EDUCATION & SKILLS\nCourse · Institute · Year\nSkill · Skill · Skill', 40, 520, 420, 12, '#4a4d55', { textAlign: 'left', lineHeight: 1.65 }),
  ]),
  make('lib-pitch-title', 'Presentation title slide', 'Business', 'blank-youtube', '#f4f1ec', (w, h) => [
    rect(0, 0, w, h, '#f4f1ec'),
    circle(w - 230, -100, 240, '#dfe7ff', { editable: false }), circle(-80, h - 120, 170, '#ffe0e8', { editable: false }),
    text('Kicker', 'COMPANY NAME', 50, 54, 300, 13, CORAL, { textAlign: 'left', charSpacing: 300, fontWeight: 'bold' }),
    text('Title', 'Pitch\nDeck', 50, 100, 420, 90, INK, { textAlign: 'left', fontWeight: '800', lineHeight: 0.95 }),
    text('Sub', 'Presented by Your Name · Year', 50, h - 70, 400, 15, '#62646b', { textAlign: 'left' }),
  ]),
  make('lib-subscribe', 'Subscribe banner', 'Social', 'blank-youtube', '#b00020', (w, h) => [
    rect(0, 0, w, h, '#b00020', { fillTo: '#ff3b3b' }),
    art('burst', w - 300, -20, 320, '#ffffff', { editable: false, opacity: 0.12 }),
    photo('Channel photo', 60, 110, 130, 130, '#ff8a8a', { rx: 65 }),
    rect(210, 130, 250, 90, '#ffffff', { editable: false, rx: 45 }),
    text('CTA', 'SUBSCRIBE', 210, 158, 250, 30, '#b00020', { fontWeight: '800', charSpacing: 60 }),
    art('check', 470, 138, 70, '#ffffff'),
    text('Line', 'New videos every week', 60, 280, 500, 18, '#ffffff', { textAlign: 'left', fontWeight: 'bold' }),
  ]),
  make('lib-menu', 'Restaurant menu', 'Offer', 'blank-poster', '#1e2024', (w, h) => [
    rect(0, 0, w, h, '#1e2024'),
    rect(20, 20, w - 40, h - 40, 'rgba(0,0,0,0)', { stroke: PEACH, strokeWidth: 1.5 }),
    text('Brand', 'RESTAURANT NAME', 40, 56, w - 80, 14, PEACH, { charSpacing: 400, fontWeight: 'bold' }),
    text('Title', 'Menu', 40, 84, w - 80, 64, '#ffffff', { fontFamily: SERIF }),
    art('divider', w / 2 - 70, 170, 140, PEACH),
    text('Starters', 'STARTERS\nDish name ........ ₹ 000\nDish name ........ ₹ 000\nDish name ........ ₹ 000', 60, 240, w - 120, 14, '#ffffff', { textAlign: 'left', lineHeight: 1.8 }),
    text('Mains', 'MAIN COURSE\nDish name ........ ₹ 000\nDish name ........ ₹ 000\nDish name ........ ₹ 000', 60, 390, w - 120, 14, '#ffffff', { textAlign: 'left', lineHeight: 1.8 }),
    text('Desserts', 'DESSERTS\nDish name ........ ₹ 000\nDish name ........ ₹ 000', 60, 540, w - 120, 14, '#ffffff', { textAlign: 'left', lineHeight: 1.8 }),
    text('Contact', 'Phone number · Address, City', 40, h - 70, w - 80, 12, PEACH),
  ]),
  make('lib-portfolio', 'Portfolio cover', 'Business', 'blank-poster', '#e9e4da', (w, h) => [
    rect(0, 0, w, h, '#e9e4da'),
    text('Title', 'Portfolio.', 40, 120, w - 80, 96, INK, { textAlign: 'left', fontWeight: '800' }),
    text('Name', 'Your Name', 44, 250, w - 88, 22, '#4a4d55', { textAlign: 'left', fontWeight: 'bold' }),
    photo('Cover photo', 40, 330, w - 80, 270, '#cfc6b8', { rx: 8 }),
    text('Web', 'www.yourwebsite.com', 44, h - 70, w - 88, 13, '#62646b', { textAlign: 'left' }),
  ]),
];

export const libraryTemplateById = (id: string): LibraryTemplate | undefined => DESIGN_LIBRARY.find((t) => t.id === id);

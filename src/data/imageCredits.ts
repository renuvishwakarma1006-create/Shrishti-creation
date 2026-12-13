/**
 * Third-party photographs used on the site. Both are licensed CC BY-SA 4.0, which requires visible credit
 * (author, licence, link to the source) and that adapted copies stay under the same licence. The files in
 * /public/photos are resized copies (960 px wide) of the originals; no other changes were made.
 * They are ILLUSTRATIVE: they do not show the Shrishti Creation Point studio. Replace them with the
 * studio's own photographs when available.
 */
export type ImageCredit = {
  src: string;
  alt: string;
  caption: string;
  author: string;
  licence: string;
  licenceUrl: string;
  sourceUrl: string;
};

const CC_BY_SA_4 = 'https://creativecommons.org/licenses/by-sa/4.0/';

export const imageCredits: ImageCredit[] = [
  {
    src: '/photos/offset-press.jpg',
    alt: 'A four-colour offset printing press',
    caption: 'Offset printing: one colour per unit, built up to a full-colour print.',
    author: 'Romain Salomon',
    licence: 'CC BY-SA 4.0',
    licenceUrl: CC_BY_SA_4,
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Offset_press.jpg',
  },
  {
    src: '/photos/screen-printing.jpg',
    alt: 'Two people pulling ink across a screen to print by hand',
    caption: 'Screen printing: ink is pulled through a stencil, ideal for T-shirts and merchandise.',
    author: 'North Tyneside Art Studio',
    licence: 'CC BY-SA 4.0',
    licenceUrl: CC_BY_SA_4,
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Screen_printing_at_NTAS.jpg',
  },
];

/**
 * The studio's own work (public/designs): wedding cards from its catalogue and sample designs from past jobs.
 * Every illustration on the site is picked from these, so no stock or generated placeholder pictures are shown.
 * A picture is chosen by matching words in the description to a topic, then picked steadily from that topic.
 */
const s = (ids: number[]) => ids.map((n) => `/designs/samples/sd-${String(n).padStart(3, '0')}.jpg`);
const CARDS = [1, 3, 7, 8, 9, 10, 11, 12, 13, 17, 22, 24, 25, 26, 29, 30, 31, 34, 35, 36, 37, 38, 41, 42, 43, 46, 47, 60, 61, 62, 66, 67, 68, 69, 70, 71, 72, 74, 75]
  .map((n) => `/designs/cards/wc-${String(n).padStart(2, '0')}.jpg`);

const TOPICS: [RegExp, string[]][] = [
  [/wedding|invitation|invite|shaadi|marriage|haldi|mehndi|reception|engagement|biodata|jewel|ring ceremony|naming|housewarming|griha/, CARDS],
  [/restaurant|cafe|menu|food|tea|hotel|catering|dhaba/, s([64, 80, 81, 93, 94, 98, 103])],
  [/sweet|bakery|cake|mithai|hamper/, s([101, 102, 98])],
  [/cloth|boutique|fashion|saree|garment|menswear/, s([10, 23, 63])],
  [/salon|parlou?r|beauty|hair|spa/, s([9, 18, 59, 60])],
  [/clinic|hospital|medical|doctor|pharma|health|patient/, s([6, 52, 53, 66])],
  [/school|coaching|admission|result|certificate|student|institute|education|exam|tuition/, s([21, 24, 25, 26, 27, 82, 84, 92, 72])],
  [/gym|fitness|workout/, s([7, 65])],
  [/garage|auto|transport|vehicle|bike|motor|workshop|tyre/, s([13, 15, 19, 85])],
  [/mobile|electronic|emi|phone|laptop/, s([70, 15])],
  [/real estate|builder|property|plot|flat|architect|construction|furniture|decor|interior|house/, s([54, 58, 71])],
  [/festival|diwali|holi|navratri|ganesh|eid|christmas|rakhi|religious|puja|temple|yatra|greeting|festive/, s([2, 16, 17, 20, 69])],
  [/kirana|grocery|feed|dairy|kisan|agri/, s([0, 1, 42, 43])],
  [/label|packag|bottle|bag|box|pouch|sticker/, s([42, 43, 44, 45, 95, 96, 97, 99])],
  [/book|notebook|cover|copy|workbook|diary|calendar|magazine/, s([4, 29, 32, 33, 34, 36, 37, 40])],
  [/photo|album|studio|gallery|heritage/, s([30, 31])],
  [/social|instagram|post|youtube|whatsapp|facebook|status|story|reel|video|presentation|slide/, s([75, 76, 77, 78, 51, 50])],
  [/logo|brand|identity|stationery|visiting|business card|letterhead|bill|brochure|pamphlet|leaflet|flyer|print/, s([1, 66, 72, 99, 96])],
  [/banner|flex|hoarding|board|poster|standee|signage|shop|offer|gate|arch|welcome/, s([10, 18, 24, 64, 70, 0, 12, 56, 57])],
];
const ALL = [...CARDS.slice(0, 12), ...s([0, 10, 24, 64, 93, 96, 2, 16, 75, 76, 52, 13, 71, 7])];

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** A real studio picture for this description (and optional title/category words). */
export function realDesignFor(...parts: (string | undefined)[]): string {
  const text = parts.filter(Boolean).join(' ').toLowerCase();
  const list = TOPICS.find(([re]) => re.test(text))?.[1] ?? ALL;
  return list[hash(text) % list.length];
}

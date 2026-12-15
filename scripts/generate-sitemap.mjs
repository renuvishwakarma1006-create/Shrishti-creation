// Regenerates public/sitemap.xml from the built-in service catalogue. Run: node --experimental-strip-types scripts/generate-sitemap.mjs
import { writeFileSync } from 'node:fs';
import { SERVICES, SERVICE_CATEGORIES } from '../src/data/services.ts';
import { BUSINESS_TYPES } from '../src/data/businesses.ts';

const ORIGIN = 'https://shrishti-creation.vercel.app';
const entry = (path, freq, priority) => `  <url>\n    <loc>${ORIGIN}${path}</loc>\n    <changefreq>${freq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`;
const urls = [
  entry('/', 'weekly', '1.0'), entry('/services', 'weekly', '0.9'), entry('/portfolio', 'weekly', '0.8'), entry('/business', 'weekly', '0.9'), entry('/reviews', 'weekly', '0.6'), entry('/pricing', 'monthly', '0.8'),
  entry('/about', 'monthly', '0.6'), entry('/contact', 'monthly', '0.7'), entry('/quote', 'monthly', '0.7'), entry('/faq', 'monthly', '0.5'),
  entry('/products', 'weekly', '0.7'), entry('/categories', 'weekly', '0.6'), entry('/privacy', 'yearly', '0.2'), entry('/terms', 'yearly', '0.2'), entry('/refund-policy', 'yearly', '0.3'), entry('/delivery-policy', 'yearly', '0.3'), entry('/designs', 'weekly', '0.7'), entry('/customize', 'weekly', '0.7'), entry('/orders', 'monthly', '0.3'),
  ...BUSINESS_TYPES.map((b) => entry(`/business/${b.id}`, 'monthly', '0.7')),
  ...SERVICE_CATEGORIES.map((c) => entry(`/services/${c.id}`, 'weekly', '0.8')),
  ...SERVICES.map((s) => entry(`/services/${s.categoryId}/${s.id}`, 'monthly', '0.6')),
];
writeFileSync(new URL('../public/sitemap.xml', import.meta.url), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
console.log(`sitemap: ${urls.length} URLs`);

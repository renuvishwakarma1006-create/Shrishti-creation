import { useEffect } from 'react';

/**
 * Per-page search metadata. The site is a single-page app, so each route sets its own title,
 * description, canonical URL, social tags and optional JSON-LD at runtime. Crawlers that render
 * JavaScript (Googlebot) read these; the static defaults in `index.html` cover everything else.
 */

export const SITE_URL: string = (import.meta.env.VITE_SITE_URL as string | undefined)?.replace(/\/+$/, '') || 'https://shrishti-creation.vercel.app';
/**
 * LOCAL SEO SWITCH. When false, no search metadata (descriptions, structured data) mentions the town,
 * address or phone. DISABLED again on the owner's instruction until the business address and service areas
 * are confirmed separately. The address below is a draft, not yet approved for publishing.
 */
export const PUBLISH_LOCAL_SEO = false;

/** DRAFT address for structured data; used only when PUBLISH_LOCAL_SEO is true. */
export const BUSINESS_ADDRESS = {
  streetAddress: 'Shri Nagar Colony',
  addressLocality: 'Shujalpur Mandi',
  addressRegion: 'Madhya Pradesh',
  postalCode: '465333',
  addressCountry: 'IN',
} as const;
const SITE_NAME = 'Shrishti Creation Point';
const DEFAULT_IMAGE = '/logo.png';

export type SeoInput = {
  title: string;
  description: string;
  /** Path such as `/products/abc`; defaults to the current path. */
  path?: string;
  image?: string;
  /** Keep the page out of search results (404s, private links, studio screens). */
  noindex?: boolean;
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
};

function setMeta(attr: 'name' | 'property', key: string, content: string): void {
  let node = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!node) {
    node = document.createElement('meta');
    node.setAttribute(attr, key);
    document.head.appendChild(node);
  }
  node.setAttribute('content', content);
}

function setCanonical(href: string): void {
  let node = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!node) {
    node = document.createElement('link');
    node.rel = 'canonical';
    document.head.appendChild(node);
  }
  node.href = href;
}

function absolute(url: string): string {
  return /^https?:/i.test(url) ? url : `${SITE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}

export function useSeo(input: SeoInput): void {
  const { title, description, path, image, noindex, jsonLd } = input;
  const ld = jsonLd ? JSON.stringify(jsonLd) : '';
  useEffect(() => {
    const url = `${SITE_URL}${(path ?? window.location.pathname) === '/' ? '' : (path ?? window.location.pathname)}` || SITE_URL;
    const fullTitle = title.includes(SITE_NAME) ? title : `${title} | ${SITE_NAME}`;
    const img = image && !image.startsWith('data:') ? absolute(image) : absolute(DEFAULT_IMAGE);
    document.title = fullTitle;
    setMeta('name', 'description', description);
    setMeta('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow');
    setCanonical(url || `${SITE_URL}/`);
    setMeta('property', 'og:type', 'website');
    setMeta('property', 'og:site_name', SITE_NAME);
    setMeta('property', 'og:title', fullTitle);
    setMeta('property', 'og:description', description);
    setMeta('property', 'og:url', url || `${SITE_URL}/`);
    setMeta('property', 'og:image', img);
    setMeta('name', 'twitter:card', 'summary_large_image');
    setMeta('name', 'twitter:title', fullTitle);
    setMeta('name', 'twitter:description', description);
    setMeta('name', 'twitter:image', img);

    const id = 'seo-jsonld';
    document.getElementById(id)?.remove();
    if (ld) {
      const script = document.createElement('script');
      script.id = id;
      script.type = 'application/ld+json';
      script.text = ld;
      document.head.appendChild(script);
    }
  }, [title, description, path, image, noindex, ld]);
}

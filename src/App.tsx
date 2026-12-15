import { Suspense, lazy } from 'react';
import { CatalogProvider, findCategory, findProduct, useCatalog } from '@/lib/store';
import { useServices } from '@/lib/services';
import { BUSINESS_ADDRESS, PUBLISH_LOCAL_SEO, SITE_URL, useSeo, type SeoInput } from '@/lib/seo';
import { RouterProvider, useRouter } from '@/lib/router';
import { AuthProvider } from '@/lib/auth';
import { LangProvider } from '@/lib/i18n';
import { findBusiness } from '@/data/businesses';
import { findGame } from '@/games/catalog';
import { faqs } from '@/data/site';
import { Layout } from '@/components/layout';
import { Container, Spinner } from '@/components/ui';

/**
 * Route-level code splitting. The marketing pages load on demand and the Fabric.js editor and
 * studio dashboard are split into their own chunks so the first paint stays light.
 */
const HomePage = lazy(() => import('@/pages/HomePage'));
const AllProductsPage = lazy(() => import('@/pages/CataloguePages').then((m) => ({ default: m.AllProductsPage })));
const CategoriesPage = lazy(() => import('@/pages/CataloguePages').then((m) => ({ default: m.CategoriesPage })));
const ProductDetailPage = lazy(() => import('@/pages/CataloguePages').then((m) => ({ default: m.ProductDetailPage })));
const ServicesPage = lazy(() => import('@/pages/ServicePages').then((m) => ({ default: m.ServicesPage })));
const ServiceCategoryPage = lazy(() => import('@/pages/ServicePages').then((m) => ({ default: m.ServiceCategoryPage })));
const ServiceDetailPage = lazy(() => import('@/pages/ServicePages').then((m) => ({ default: m.ServiceDetailPage })));
const PricingPage = lazy(() => import('@/pages/ServicePages').then((m) => ({ default: m.PricingPage })));
const QuotePage = lazy(() => import('@/pages/ServicePages').then((m) => ({ default: m.QuotePage })));
const BusinessIndexPage = lazy(() => import('@/pages/BusinessPages').then((m) => ({ default: m.BusinessIndexPage })));
const BusinessDetailPage = lazy(() => import('@/pages/BusinessPages').then((m) => ({ default: m.BusinessDetailPage })));
const DesignGalleryPage = lazy(() => import('@/pages/DesignGallery'));
const ReviewsPage = lazy(() => import('@/pages/ReviewsPage'));
const PortfolioPage = lazy(() => import('@/pages/InfoPages').then((m) => ({ default: m.PortfolioPage })));
const AboutPage = lazy(() => import('@/pages/InfoPages').then((m) => ({ default: m.AboutPage })));
const ContactPage = lazy(() => import('@/pages/InfoPages').then((m) => ({ default: m.ContactPage })));
const FaqPage = lazy(() => import('@/pages/InfoPages').then((m) => ({ default: m.FaqPage })));
const PrivacyPage = lazy(() => import('@/pages/InfoPages').then((m) => ({ default: m.PrivacyPage })));
const CustomizePage = lazy(() => import('@/pages/CustomizePage'));
const CartPage = lazy(() => import('@/pages/CartPage'));
const PayPage = lazy(() => import('@/pages/PayPage'));
const OrdersPage = lazy(() => import('@/pages/OrdersPage'));
const RefundPolicyPage = lazy(() => import('@/pages/InfoPages').then((m) => ({ default: m.RefundPolicyPage })));
const DeliveryPolicyPage = lazy(() => import('@/pages/InfoPages').then((m) => ({ default: m.DeliveryPolicyPage })));
const TermsPage = lazy(() => import('@/pages/InfoPages').then((m) => ({ default: m.TermsPage })));
const EnquiryPage = lazy(() => import('@/pages/EnquiryPage'));
const PreviewPage = lazy(() => import('@/pages/PreviewPage'));
const AdminPage = lazy(() => import('@/pages/AdminPage'));
const GameZonePage = lazy(() => import('@/pages/GameZonePage'));
const GamePlayPage = lazy(() => import('@/pages/GamePlayPage'));
const ForgotPasswordPage = lazy(() => import('@/pages/AuthPages').then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import('@/pages/AuthPages').then((m) => ({ default: m.ResetPasswordPage })));

/**
 * Route table. Every marketing page renders inside the shared `<Layout>`; the design editor,
 * the enquiry flow, the read-only preview and the studio dashboard render full-screen so they
 * own the whole viewport.
 */
function Routes() {
  const { segments } = useRouter();
  const [root, child] = segments;

  /* ---------------------------------------------------- full-screen routes */
  if (root === 'admin') {
    return (
      <Suspense fallback={<RouteFallback />}>
        <AdminPage />
      </Suspense>
    );
  }
  if (root === 'games' && child) {
    return (
      <Suspense fallback={<RouteFallback />}>
        <GamePlayPage gameId={child} />
      </Suspense>
    );
  }
  if (root === 'preview') {
    return (
      <Suspense fallback={<RouteFallback />}>
        <PreviewPage token={child ?? ''} />
      </Suspense>
    );
  }

  /* --------------------------------------------- marketing pages in layout */
  return (
    <Layout>
      <Suspense fallback={<RouteFallback />}>{renderPage(root, child, segments[2])}</Suspense>
    </Layout>
  );
}

function renderPage(root: string | undefined, child: string | undefined, third?: string) {
  switch (root) {
    case undefined:
      return <HomePage />;
    case 'products':
      return child ? <ProductDetailPage /> : <AllProductsPage />;
    case 'categories':
      return <CategoriesPage />;
    case 'services':
      return !child ? <ServicesPage /> : third ? <ServiceDetailPage categoryId={child} serviceId={third} /> : <ServiceCategoryPage categoryId={child} />;
    case 'business':
      return child ? <BusinessDetailPage id={child} /> : <BusinessIndexPage />;
    case 'designs':
      return <DesignGalleryPage />;
    case 'reviews':
      return <ReviewsPage />;
    case 'quote':
      return <QuotePage />;
    case 'pricing':
      return <PricingPage />;
    // The built-in editors were discontinued; old links land on the services list instead of a dead end.
    case 'editor':
    case 'video-studio':
    case 'template-library':
    case 'templates':
      return <ServicesPage />;
    case 'enquiry':
      return child ? <EnquiryPage token={child} /> : <NotFound />;
    case 'games':
      return <GameZonePage />;
    case 'portfolio':
      return <PortfolioPage />;
    case 'about':
      return <AboutPage />;
    case 'contact':
      return <ContactPage />;
    case 'faq':
      return <FaqPage />;
    case 'privacy':
      return <PrivacyPage />;
    case 'customize':
      return <CustomizePage />;
    case 'orders':
      return <OrdersPage />;
    case 'cart':
      return <CartPage />;
    case 'pay':
      return child ? <PayPage token={child} /> : <OrdersPage />;
    case 'terms':
      return <TermsPage />;
    case 'refund-policy':
      return <RefundPolicyPage />;
    case 'delivery-policy':
      return <DeliveryPolicyPage />;
    case 'forgot-password':
      return <ForgotPasswordPage />;
    case 'reset-password':
      return <ResetPasswordPage />;
    default:
      return <NotFound />;
  }
}


const STATIC_SEO: Record<string, { title: string; description: string }> = {
  products: { title: 'Printing & Design Products', description: 'Browse wedding cards, visiting cards, posters, flex banners, brochures, packaging and more — designed and printed at Shrishti Creation Point.' },
  categories: { title: 'Product Categories', description: 'Explore every design and printing category: invitations, business stationery, marketing material, packaging, books and custom work.' },
  services: { title: 'Design & Printing Services', description: 'Wedding and festival designs, business printing, flex advertising, social media, branding and video design from Shrishti Creation Point. Request a quotation.' },
  business: { title: 'Business Solutions: Graphics for Every Business', description: 'Restaurant, clothing, jewellery, salon, clinic, school, real estate and more: see every graphic your kind of business needs and order it from Shrishti Creation Point.' },
  designs: { title: 'Design Gallery', description: 'Browse designs made in Canva by Shrishti Creation Point, pick one and send an enquiry with it, or share it on WhatsApp.' },
  reviews: { title: 'Customer Reviews & Ratings', description: 'Read and write reviews of Shrishti Creation Point, a graphic design and printing studio in Shujalpur Mandi.' },
  pricing: { title: 'Pricing & Quotations', description: 'How pricing works at Shrishti Creation Point: send an enquiry, receive a written quotation, approve it, then your order is confirmed.' },
  quote: { title: 'Enquiry & Quotation Request', description: 'Tell us what you need and receive a personal quotation for design and printing work.' },
  games: { title: 'Game Zone: Free 3D Driving Games', description: 'Play free 3D games in your browser: Car Racing, Tractor Driving, JCB Simulator and Bike Racing. Earn points and top the leaderboard.' },
  portfolio: { title: 'Portfolio', description: 'Selected design and printing projects by Shrishti Creation Point.' },
  about: { title: 'About the Studio', description: 'Shrishti Creation Point is a graphic design and printing studio run by Manoj Vishwakarma.' },
  contact: { title: 'Contact', description: 'Call, WhatsApp or visit Shrishti Creation Point for design and printing enquiries.' },
  faq: { title: 'Frequently Asked Questions', description: 'Answers about designing online, proofs, printing, quotations and delivery.' },
  privacy: { title: 'Privacy Policy', description: 'How Shrishti Creation Point handles the information you share through this website.' },
  'refund-policy': { title: 'Refund & Cancellation Policy', description: 'How cancellations, revisions and refunds work for design and printing orders at Shrishti Creation Point.' },
  'delivery-policy': { title: 'Delivery Policy', description: 'How digital designs and printed products are delivered by Shrishti Creation Point.' },
  customize: { title: 'Customize with Canva', description: 'Design your own invitation, card or poster in Canva at the right size, then send it to Shrishti Creation Point for a quotation and printing.' },
  cart: { title: 'Your Cart', description: 'Review the fixed-price items in your cart and continue to payment.' },
  orders: { title: 'My Orders', description: 'Track your design and printing order with Shrishti Creation Point.' },
  terms: { title: 'Terms & Conditions', description: 'Terms for using the Shrishti Creation Point website and ordering design and printing work.' },
};

const HOME_SEO: SeoInput = {
  title: 'Graphic Design & Printing Studio',
  description: 'Creative design and printing services: wedding invitations, visiting cards, posters, banners, brochures, logos and video invitations from Shrishti Creation Point.',
  path: '/',
};

/** Sets title, description, canonical, social tags and structured data for the current route. */
function RouteSeo() {
  const { segments, path } = useRouter();
  const { database } = useCatalog();
  const { categories: svcCategories, services: svcList } = useServices();
  const [root, child] = segments;
  const settings = database.settings;
  let seo: SeoInput;

  if (!root) {
    seo = {
      ...HOME_SEO,
      jsonLd: PUBLISH_LOCAL_SEO
        ? {
            '@context': 'https://schema.org',
            '@type': 'LocalBusiness',
            name: settings.studioName,
            url: SITE_URL,
            telephone: settings.phone,
            email: settings.email,
            image: `${SITE_URL}/logo.png`,
            address: { '@type': 'PostalAddress', ...BUSINESS_ADDRESS },
            openingHours: 'Mo-Sa 10:00-19:00',
            sameAs: settings.instagramUrl ? [settings.instagramUrl] : [],
          }
        : {
            // No address or phone until the owner confirms the business location (see PUBLISH_LOCAL_SEO).
            '@context': 'https://schema.org',
            '@type': 'Organization',
            name: settings.studioName,
            url: SITE_URL,
            logo: `${SITE_URL}/logo.png`,
            sameAs: settings.instagramUrl ? [settings.instagramUrl] : [],
          },
    };
  } else if (root === 'products' && child) {
    const product = findProduct(database, child);
    const category = product ? findCategory(database, product.categoryId) : undefined;
    // Names can repeat across categories ("Logo Design" in two places); keep every title unique.
    const sameName = product ? database.products.filter((item) => item.name === product.name).length > 1 : false;
    seo = product
      ? {
          title: sameName && category ? `${product.name} (${category.name})` : product.name,
          description: `${product.description} ${category?.name ?? ''}`.trim().slice(0, 160),
          path,
          image: product.image,
          jsonLd: [
            {
              '@context': 'https://schema.org',
              '@type': 'Product',
              name: product.name,
              description: product.description,
              category: category?.name,
              brand: { '@type': 'Brand', name: settings.studioName },
            },
            {
              '@context': 'https://schema.org',
              '@type': 'BreadcrumbList',
              itemListElement: [
                { name: 'Home', url: `${SITE_URL}/` },
                { name: 'Products', url: `${SITE_URL}/products` },
                ...(category ? [{ name: category.name, url: `${SITE_URL}/products?category=${category.id}` }] : []),
                { name: product.name, url: `${SITE_URL}${path}` },
              ].map((item, index) => ({ '@type': 'ListItem', position: index + 1, name: item.name, item: item.url })),
            },
          ],
        }
      : { title: 'Product not found', description: 'This product is not available.', noindex: true };
  } else if (root === 'services' && child) {
    const category = svcCategories.find((c) => c.id === child);
    const service = segments[2] ? svcList.find((x) => x.id === segments[2] && x.categoryId === child) : undefined;
    if (service && category) {
      seo = {
        title: `${service.title} | ${category.name}`,
        description: `${service.description} ${service.deliveryNote}`.trim().slice(0, 160),
        path,
        jsonLd: [
          { '@context': 'https://schema.org', '@type': 'Service', name: service.title, description: service.description, serviceType: category.name, provider: { '@type': 'Organization', name: settings.studioName, url: SITE_URL } },
          { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ name: 'Home', url: `${SITE_URL}/` }, { name: 'Services', url: `${SITE_URL}/services` }, { name: category.name, url: `${SITE_URL}/services/${category.id}` }, { name: service.title, url: `${SITE_URL}${path}` }].map((item, index) => ({ '@type': 'ListItem', position: index + 1, name: item.name, item: item.url })) },
        ],
      };
    } else if (category && !segments[2]) {
      seo = { title: `${category.name} Services`, description: `${category.description} Request a quotation from Shrishti Creation Point.`.slice(0, 160), path };
    } else {
      seo = { title: 'Service not found', description: 'This service is not available.', noindex: true };
    }
  } else if (root === 'business' && child) {
    const biz = findBusiness(child);
    seo = biz
      ? {
          title: `${biz.name} Graphics and Design`,
          description: `${biz.description} ${biz.graphics.slice(0, 5).map((x) => x.title).join(', ')}.`.slice(0, 160),
          path,
          jsonLd: [
            { '@context': 'https://schema.org', '@type': 'ItemList', name: `Graphics for ${biz.name}`, itemListElement: biz.graphics.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.title, url: `${SITE_URL}/services` })) },
            { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ name: 'Home', url: `${SITE_URL}/` }, { name: 'Business Solutions', url: `${SITE_URL}/business` }, { name: biz.name, url: `${SITE_URL}${path}` }].map((item, index) => ({ '@type': 'ListItem', position: index + 1, name: item.name, item: item.url })) },
          ],
        }
      : { title: 'Business type not found', description: 'This business page is not available.', noindex: true };
  } else if (root === 'games' && child) {
    const game = findGame(child);
    seo = game ? { title: `${game.title} – Game Zone`, description: `${game.tagline} Play free in your browser at the Shrishti Creation Point Game Zone.`, path } : { title: 'Page not found', description: 'We could not find that page.', noindex: true };
  } else if (root === 'forgot-password' || root === 'reset-password') {
    seo = { title: 'Reset password', description: 'Studio owner password reset.', noindex: true };
  } else if (root === 'preview' || root === 'enquiry' || root === 'admin') {
    seo = { title: root === 'admin' ? 'Studio' : 'Your design', description: 'Private design page.', noindex: true };
  } else if (root === 'pay' || root === 'cart') {
    seo = { title: root === 'pay' ? 'Your quotation and payment' : 'Your cart', description: 'Private page for your Shrishti Creation Point order.', path: root === 'pay' ? '/pay' : path, noindex: true };
  } else if (root && STATIC_SEO[root] && !child) {
    seo = { ...STATIC_SEO[root], path, ...(root === 'faq' ? { jsonLd: { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })) } } : {}) };
  } else {
    seo = { title: 'Page not found', description: 'We could not find that page.', noindex: true };
  }
  useSeo(seo);
  return null;
}

function RouteFallback() {
  return (
    <Container className="min-h-[60vh]">
      <Spinner label="Opening…" />
    </Container>
  );
}

function NotFound() {
  return (
    <Container className="py-24 text-center sm:py-32">
      <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#e42b52]">Page not found</p>
      <h1 className="mt-4 font-display text-4xl font-semibold tracking-[-0.03em] text-[#1e2024] sm:text-5xl">
        We could not find that page.
      </h1>
      <p className="mx-auto mt-5 max-w-md text-sm leading-6 text-[#777981]">
        The link may be out of date. Head back to the studio home or browse the catalogue to keep exploring.
      </p>
      <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <a href="/" className="button-coral">Back to home</a>
        <a href="/products" className="button-outline">Browse the catalogue</a>
      </div>
    </Container>
  );
}

function App() {
  return (
    <RouterProvider>
      <LangProvider>
        <AuthProvider>
          <CatalogProvider>
            <RouteSeo />
            <Routes />
          </CatalogProvider>
        </AuthProvider>
      </LangProvider>
    </RouterProvider>
  );
}

export default App;

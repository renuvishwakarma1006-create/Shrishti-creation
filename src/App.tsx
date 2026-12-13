import { TemplateLibraryPage } from '@/pages/TemplateLibraryPage';
import { Suspense, lazy } from 'react';
import { CatalogProvider, findCategory, findProduct, findTemplate, useCatalog } from '@/lib/store';
import { BUSINESS_ADDRESS, PUBLISH_LOCAL_SEO, SITE_URL, useSeo, type SeoInput } from '@/lib/seo';
import { RouterProvider, useRouter } from '@/lib/router';
import { AuthProvider } from '@/lib/auth';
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
const TemplatesPage = lazy(() => import('@/pages/TemplatePages').then((m) => ({ default: m.TemplatesPage })));
const TemplateDetailPage = lazy(() => import('@/pages/TemplatePages').then((m) => ({ default: m.TemplateDetailPage })));
const PortfolioPage = lazy(() => import('@/pages/InfoPages').then((m) => ({ default: m.PortfolioPage })));
const AboutPage = lazy(() => import('@/pages/InfoPages').then((m) => ({ default: m.AboutPage })));
const ContactPage = lazy(() => import('@/pages/InfoPages').then((m) => ({ default: m.ContactPage })));
const FaqPage = lazy(() => import('@/pages/InfoPages').then((m) => ({ default: m.FaqPage })));
const PrivacyPage = lazy(() => import('@/pages/InfoPages').then((m) => ({ default: m.PrivacyPage })));
const TermsPage = lazy(() => import('@/pages/InfoPages').then((m) => ({ default: m.TermsPage })));
const EditorPage = lazy(() => import('@/pages/EditorPage'));
const EnquiryPage = lazy(() => import('@/pages/EnquiryPage'));
const PreviewPage = lazy(() => import('@/pages/PreviewPage'));
const VideoStudioPage = lazy(() => import('@/pages/VideoStudioPage'));
const AdminPage = lazy(() => import('@/pages/AdminPage'));
const LoginPage = lazy(() => import('@/pages/AuthPages').then((m) => ({ default: m.LoginPage })));
const SignupPage = lazy(() => import('@/pages/AuthPages').then((m) => ({ default: m.SignupPage })));
const ForgotPasswordPage = lazy(() => import('@/pages/AuthPages').then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import('@/pages/AuthPages').then((m) => ({ default: m.ResetPasswordPage })));
const AccountPage = lazy(() => import('@/pages/AuthPages').then((m) => ({ default: m.AccountPage })));

/**
 * Route table. Every marketing page renders inside the shared `<Layout>`; the design editor,
 * the enquiry flow, the read-only preview and the studio dashboard render full-screen so they
 * own the whole viewport.
 */
function Routes() {
  const { segments } = useRouter();
  const [root, child] = segments;

  /* ---------------------------------------------------- full-screen routes */
  if (root === 'editor') {
    return (
      <Suspense fallback={<RouteFallback />}>
        <EditorPage templateId={child ?? ''} />
      </Suspense>
    );
  }
  if (root === 'video-studio') {
    return (
      <Suspense fallback={<RouteFallback />}>
        <VideoStudioPage />
      </Suspense>
    );
  }
  if (root === 'admin') {
    return (
      <Suspense fallback={<RouteFallback />}>
        <AdminPage />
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
      <Suspense fallback={<RouteFallback />}>{renderPage(root, child)}</Suspense>
    </Layout>
  );
}

function renderPage(root: string | undefined, child: string | undefined) {
  switch (root) {
    case undefined:
      return <HomePage />;
    case 'products':
      return child ? <ProductDetailPage /> : <AllProductsPage />;
    case 'categories':
      return <CategoriesPage />;
    case 'template-library':
      return <TemplateLibraryPage />;
    case 'templates':
      return child ? <TemplateDetailPage /> : <TemplatesPage />;
    case 'enquiry':
      return child ? <EnquiryPage token={child} /> : <NotFound />;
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
    case 'terms':
      return <TermsPage />;
    case 'login':
      return <LoginPage />;
    case 'signup':
      return <SignupPage />;
    case 'forgot-password':
      return <ForgotPasswordPage />;
    case 'reset-password':
      return <ResetPasswordPage />;
    case 'account':
      return <AccountPage />;
    default:
      return <NotFound />;
  }
}


const STATIC_SEO: Record<string, { title: string; description: string }> = {
  products: { title: 'Printing & Design Products', description: 'Browse wedding cards, visiting cards, posters, flex banners, brochures, packaging and more — designed and printed at Shrishti Creation Point.' },
  categories: { title: 'Product Categories', description: 'Explore every design and printing category: invitations, business stationery, marketing material, packaging, books and custom work.' },
  templates: { title: 'Design Templates', description: 'Pick a ready-made template and customise names, dates, text, logo and photos in our online design editor.' },
  portfolio: { title: 'Portfolio', description: 'Selected design and printing projects by Shrishti Creation Point.' },
  about: { title: 'About the Studio', description: 'Shrishti Creation Point is a graphic design and printing studio run by Manoj Vishwakarma.' },
  contact: { title: 'Contact', description: 'Call, WhatsApp or visit Shrishti Creation Point for design and printing enquiries.' },
  faq: { title: 'Frequently Asked Questions', description: 'Answers about designing online, proofs, printing, quotations and delivery.' },
  privacy: { title: 'Privacy Policy', description: 'How Shrishti Creation Point handles the information you share through this website.' },
  terms: { title: 'Terms & Conditions', description: 'Terms for using the Shrishti Creation Point website and ordering design and printing work.' },
};

const HOME_SEO: SeoInput = {
  title: 'Graphic Design & Printing Studio',
  description: 'Create, customise and print: wedding invitations, visiting cards, posters, banners, brochures and packaging from Shrishti Creation Point.',
  path: '/',
};

/** Sets title, description, canonical, social tags and structured data for the current route. */
function RouteSeo() {
  const { segments, path } = useRouter();
  const { database } = useCatalog();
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
  } else if (root === 'template-library') {
    seo = { title: 'Template library', description: 'Free design and video templates: invitations, posters, cards, reels and more, editable online.', path };
  } else if (root === 'templates' && child) {
    const template = findTemplate(database, child);
    seo = template
      ? { title: `${template.name} template`, description: `Customise the ${template.name} template online and send it to Shrishti Creation Point for printing.`, path, image: template.previewImage }
      : { title: 'Template not found', description: 'This template is not available.', noindex: true };
  } else if (root === 'login' || root === 'signup' || root === 'forgot-password' || root === 'reset-password' || root === 'account') {
    seo = { title: root === 'login' ? 'Log in' : root === 'signup' ? 'Create an account' : 'Your account', description: 'Customer account for Shrishti Creation Point.', noindex: true };
  } else if (root === 'preview' || root === 'enquiry' || root === 'editor' || root === 'admin' || root === 'video-studio') {
    seo = { title: root === 'admin' ? 'Studio' : root === 'video-studio' ? 'Video studio' : 'Your design', description: 'Private design page.', noindex: true };
  } else if (root && STATIC_SEO[root] && !child) {
    seo = { ...STATIC_SEO[root], path };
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
      <AuthProvider>
        <CatalogProvider>
          <RouteSeo />
          <Routes />
        </CatalogProvider>
      </AuthProvider>
    </RouterProvider>
  );
}

export default App;

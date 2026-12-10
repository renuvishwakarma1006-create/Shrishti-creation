import { Suspense, lazy } from 'react';
import { CatalogProvider } from '@/lib/store';
import { RouterProvider, useRouter } from '@/lib/router';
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
const AdminPage = lazy(() => import('@/pages/AdminPage'));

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
    default:
      return <NotFound />;
  }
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
      <h1 className="mt-4 font-display text-4xl font-semibold tracking-[-0.05em] text-[#1e2024] sm:text-5xl">
        We could not find that page.
      </h1>
      <p className="mx-auto mt-5 max-w-md text-sm leading-6 text-[#777981]">
        The link may be out of date. Head back to the studio home or browse the catalogue to keep exploring.
      </p>
      <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <a href="#/" className="button-coral">Back to home</a>
        <a href="#/products" className="button-outline">Browse the catalogue</a>
      </div>
    </Container>
  );
}

function App() {
  return (
    <RouterProvider>
      <CatalogProvider>
        <Routes />
      </CatalogProvider>
    </RouterProvider>
  );
}

export default App;

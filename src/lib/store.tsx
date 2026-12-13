import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { blankTemplateById } from '@/data/blankTemplates';
import { libraryTemplateById } from '@/data/designLibrary';
import { catalogService } from '@/lib/catalogService';
import type { EnquiryAck, ProjectFields, SaveDesignInput, SaveDesignResult } from '@/lib/catalogService';
import type {
  Category,
  Database,
  DataSource,
  DesignProject,
  DesignTemplate,
  Enquiry,
  PortfolioItem,
  Product,
  WebsiteSettings,
} from '@/lib/types';

/**
 * React binding for `catalogService`. One provider sits at the top of the app; every page reads
 * the catalogue from here and writes through the mutation helpers, so the sample-data / Supabase
 * switch stays in a single place.
 */

type CatalogContextValue = {
  database: Database;
  loading: boolean;
  error: string | null;
  source: DataSource;
  notice: string;
  refresh: () => Promise<void>;
  loadAdminData: () => Promise<void>;
  /** Adds a design fetched by share token to memory (never replaces a copy already held). */
  rememberProject: (project: DesignProject) => void;
  saveCategory: (category: Category) => Promise<void>;
  deleteCategory: (categoryId: string) => Promise<void>;
  saveProduct: (product: Product) => Promise<void>;
  deleteProduct: (productId: string) => Promise<void>;
  saveTemplate: (template: DesignTemplate) => Promise<void>;
  deleteTemplate: (templateId: string) => Promise<void>;
  savePortfolioItem: (item: PortfolioItem) => Promise<void>;
  deletePortfolioItem: (itemId: string) => Promise<void>;
  saveSettings: (settings: WebsiteSettings) => Promise<void>;
  saveProject: (project: DesignProject) => Promise<void>;
  /** Saves only the given fields of a design (the stored document and preview are never resent). */
  updateProjectFields: (project: DesignProject, fields: ProjectFields) => Promise<void>;
  saveCustomerDesign: (input: SaveDesignInput) => Promise<SaveDesignResult>;
  saveEnquiry: (enquiry: Enquiry) => Promise<void>;
  submitEnquiry: (enquiry: Enquiry, honeypot?: string) => Promise<EnquiryAck>;
  resetSampleData: () => Promise<void>;
};

const CatalogContext = createContext<CatalogContextValue | null>(null);

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [database, setDatabase] = useState<Database | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await catalogService.loadDatabase();
      // `loadDatabase` reads only the public catalogue. Keep any private rows
      // (design_projects, enquiries) the admin area already loaded in memory, so a public
      // refresh never blanks them and never triggers a permission error.
      setDatabase((current) =>
        current ? { ...next, projects: current.projects, enquiries: current.enquiries } : next,
      );
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'The catalogue could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Loads the private tables (`design_projects`, `enquiries`) on top of the catalogue. Exposed
   * separately from `refresh` so only the authenticated admin area calls it — public pages keep
   * using `refresh`, which never touches those RLS-protected tables.
   */
  const loadAdminData = useCallback(async () => {
    try {
      setDatabase(await catalogService.loadAdminDatabase());
    } catch (adminError) {
      setError(adminError instanceof Error ? adminError.message : 'The studio data could not be loaded.');
    }
  }, []);

  const rememberProject = useCallback((project: DesignProject) => {
    setDatabase((current) =>
      current && !current.projects.some((item) => item.id === project.id)
        ? { ...current, projects: [...current.projects, project] }
        : current,
    );
  }, []);

  // Load the catalogue once. React StrictMode mounts effects twice in development,
  // which would otherwise fire two identical Supabase reads and log every failure
  // twice; the ref (kept across the remount) collapses that into a single load.
  const didInitialLoad = useRef(false);
  useEffect(() => {
    if (didInitialLoad.current) return;
    didInitialLoad.current = true;
    void refresh();
  }, [refresh]);

  /** Wraps a mutation so failures surface in the UI instead of failing silently. */
  const run = useCallback(
    async (operation: () => Promise<Database>) => {
      try {
        setDatabase(await operation());
      } catch (mutationError) {
        setError(mutationError instanceof Error ? mutationError.message : 'The change could not be saved.');
      }
    },
    [],
  );

  const value = useMemo<CatalogContextValue | null>(() => {
    if (!database) return null;
    return {
      database,
      loading,
      error,
      source: catalogService.dataSource,
      notice: catalogService.notice,
      refresh,
      loadAdminData,
      rememberProject,
      saveCategory: (category) => run(() => catalogService.saveCategory(database, category)),
      deleteCategory: (categoryId) => run(() => catalogService.deleteCategory(database, categoryId)),
      saveProduct: (product) => run(() => catalogService.saveProduct(database, product)),
      deleteProduct: (productId) => run(() => catalogService.deleteProduct(database, productId)),
      saveTemplate: (template) => run(() => catalogService.saveTemplate(database, template)),
      deleteTemplate: (templateId) => run(() => catalogService.deleteTemplate(database, templateId)),
      savePortfolioItem: (item) => run(() => catalogService.savePortfolioItem(database, item)),
      deletePortfolioItem: (itemId) => run(() => catalogService.deletePortfolioItem(database, itemId)),
      saveSettings: (settings) => run(() => catalogService.saveSettings(database, settings)),
      saveProject: (project) => run(() => catalogService.saveProject(database, project)),
      // Deliberately NOT wrapped in `run`: the enquiry form must see a real rejection (for example a
      // token mismatch) instead of silently continuing with an unsaved enquiry.
      updateProjectFields: async (project, fields) => {
        const next = await catalogService.updateProjectFields(database, project, fields);
        setDatabase(next);
      },
      // Deliberately NOT wrapped in `run`: the customer editor must see a real rejection to show
      // the exact save error and keep its own loading state honest.
      saveCustomerDesign: async (input) => {
        const result = await catalogService.saveCustomerDesign(database, input);
        setDatabase(result.database);
        return result;
      },
      saveEnquiry: (enquiry) => run(async () => (await catalogService.saveEnquiry(database, enquiry)).database),
      // Deliberately NOT wrapped in `run`: the enquiry form must see a real rejection so it can
      // show the exact Supabase error and keep its own loading state honest.
      submitEnquiry: async (enquiry, honeypot) => {
        const { database: next, ack } = await catalogService.saveEnquiry(database, enquiry, honeypot);
        setDatabase(next);
        return ack;
      },
      resetSampleData: () => run(() => catalogService.resetSampleData()),
    };
  }, [database, loading, error, refresh, loadAdminData, rememberProject, run]);

  if (!value) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#fbfaf8] px-6 text-center">
        {error ? (
          <>
            <p className="text-sm font-bold text-[#e42b52]">The catalogue could not be loaded.</p>
            <p className="max-w-md text-xs leading-6 text-[#777981]">{error}</p>
            <button type="button" onClick={() => void refresh()} className="button-dark mt-2">
              Try again
            </button>
          </>
        ) : (
          <>
            <span className="h-8 w-8 animate-spin rounded-full border-2 border-[#e42b52] border-t-transparent" />
            <p className="text-xs font-semibold tracking-wide text-[#777981]">Opening the studio catalogue…</p>
          </>
        )}
      </div>
    );
  }

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalog(): CatalogContextValue {
  const value = useContext(CatalogContext);
  if (!value) throw new Error('useCatalog must be used inside <CatalogProvider>');
  return value;
}

/* ------------------------------------------------------------------ selectors */

export function activeCategories(database: Database): Category[] {
  return [...database.categories].filter((c) => c.status === 'active').sort((a, b) => a.sortOrder - b.sortOrder);
}

export function activeProducts(database: Database): Product[] {
  return database.products.filter((product) => product.status === 'active');
}

export function featuredProducts(database: Database): Product[] {
  return activeProducts(database).filter((product) => product.featured);
}

export function findProduct(database: Database, productId: string): Product | undefined {
  return database.products.find((product) => product.id === productId);
}

export function findCategory(database: Database, categoryId: string): Category | undefined {
  return database.categories.find((category) => category.id === categoryId);
}

export function findTemplate(database: Database, templateId: string): DesignTemplate | undefined {
  return database.templates.find((template) => template.id === templateId) ?? blankTemplateById(templateId) ?? libraryTemplateById(templateId);
}

export function templatesForProduct(database: Database, productId: string): DesignTemplate[] {
  return database.templates.filter((template) => template.productId === productId && template.status === 'active');
}

export function templatesForCategory(database: Database, categoryId: string): DesignTemplate[] {
  return database.templates.filter((template) => template.categoryId === categoryId && template.status === 'active');
}

export function activeTemplates(database: Database): DesignTemplate[] {
  return database.templates.filter((template) => template.status === 'active');
}

export function findProjectByToken(database: Database, token: string): DesignProject | undefined {
  return database.projects.find((project) => project.shareToken === token);
}

export function categoryName(database: Database, categoryId: string): string {
  return findCategory(database, categoryId)?.name ?? 'Design & print';
}

/**
 * Unique id for records created in the browser. Shaped like a UUID so it is valid for the
 * `uuid` primary keys used by `design_projects` and `enquiries` in Supabase.
 */
export function randomId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const value = (Math.random() * 16) | 0;
    const hex = char === 'x' ? value : (value & 0x3) | 0x8;
    return hex.toString(16);
  });
}

/** Short, URL-safe token for shareable customer preview links. */
export function createShareToken(): string {
  // 128 bits from the browser's cryptographic RNG, base64url encoded (22 URL-safe characters). The
  // token is the only secret protecting a shared design, so it must not be guessable.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

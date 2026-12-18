import { createSeedDatabase, SAMPLE_DATA_NOTICE } from '@/data/seed';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type {
  Category,
  Database,
  DataSource,
  DesignProject,
  DesignTemplate,
  Enquiry,
  PortfolioItem,
  PrintOptionGroup,
  Product,
  WebsiteSettings,
} from '@/lib/types';

/**
 * The single data-access layer for the whole app.
 *
 * - When Supabase environment variables are present, everything is read from and written to the
 *   live tables described in `supabase/schema.sql`.
 * - Otherwise the studio's sample catalogue is used and admin edits are persisted to this browser's
 *   localStorage, so the dashboard is fully usable before credentials arrive.
 *
 * Presentational components never talk to Supabase directly — they only use this service.
 */

const STORAGE_KEY = 'shrishti-studio-db-v1';
const SCHEMA_VERSION = 1;

/**
 * The design-template table's REAL name in Supabase is `templates` (there is no
 * `product_templates` table in the live project). Kept as one constant so the read and the
 * writes can never point at two different tables again.
 */
const TEMPLATE_TABLE = 'templates';

/**
 * The enquiry table's REAL name in Supabase is `enquiries` (there is no `inquiries` table in
 * the live project). Kept as one constant so the read and the write can never point at two
 * different tables again.
 */
const ENQUIRY_TABLE = 'enquiries';

export const dataSource: DataSource = isSupabaseConfigured ? 'supabase' : 'sample';

export const dataSourceNotice = isSupabaseConfigured
  ? 'Connected to Supabase. Live studio data is being used.'
  : SAMPLE_DATA_NOTICE;

/** Reason the most recent Supabase read fell back to the sample catalogue, surfaced in the UI. */
let lastLoadWarning: string | null = null;

/**
 * A single table that could not be read. Kept structured (not just a string) so the UI and the
 * console can name the exact table, the PostgREST/Postgres code and the fix — instead of one
 * generic "read failed" message that hides which table is actually broken.
 */
export type ReadFailure = {
  table: string;
  code: string;
  message: string;
  kind: 'missing-table' | 'permission-denied' | 'column-missing' | 'unknown';
  hint: string;
};

/** Failures from the most recent Supabase read; empty when the read succeeded. */
let lastReadFailures: ReadFailure[] = [];

/**
 * Maps a PostgREST/Postgres error to a precise, actionable description. The two codes that matter
 * here behave very differently:
 *   • 42501        → the table exists but `anon`/`authenticated` have no table-level GRANT
 *                    (RLS is evaluated only after the grant, so this fails first).
 *   • 42P01/PGRST205 → the table does not exist, or PostgREST's schema cache is stale.
 */
function classifyFailure(table: string, code: string, message: string): ReadFailure {
  if (code === '42501' || /permission denied/i.test(message)) {
    return {
      table,
      code,
      message,
      kind: 'permission-denied',
      hint: `Missing table GRANT — run supabase/migration.sql (it grants select on public.${table} to anon/authenticated), then reload the schema cache.`,
    };
  }
  if (code === '42P01' || code === 'PGRST205' || /could not find the table|does not exist/i.test(message)) {
    return {
      table,
      code,
      message,
      kind: 'missing-table',
      hint: `Table public.${table} is missing (or the PostgREST cache is stale). Run supabase/migration.sql, which creates it and runs: notify pgrst, 'reload schema';`,
    };
  }
  if (code === 'PGRST204' || /column .* does not exist|could not find the .* column/i.test(message)) {
    return {
      table,
      code,
      message,
      kind: 'column-missing',
      hint: `Column mismatch on public.${table} — the table exists but is missing a column the app selects. Compare it against supabase/migration.sql.`,
    };
  }
  return {
    table,
    code,
    message,
    kind: 'unknown',
    hint: `Unexpected error reading public.${table}. Check the Supabase project logs.`,
  };
}

/** Compact one-line-per-table summary used for the thrown error / UI notice. */
function formatReadFailures(failures: ReadFailure[]): string {
  return failures.map((failure) => `${failure.table} [${failure.code || 'error'}] ${failure.message}`).join(' | ');
}

type StoredPayload = { version: number; savedAt: string; db: Database };

/** Counts returned by a catalogue sync so the admin can confirm what was written. */
export type SeedSummary = {
  categories: number;
  products: number;
  templates: number;
  portfolio: number;
};

function readLocalDatabase(): Database | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredPayload;
    if (parsed.version !== SCHEMA_VERSION || !parsed.db) return null;
    return parsed.db;
  } catch {
    return null;
  }
}

function writeLocalDatabase(db: Database): void {
  try {
    const payload: StoredPayload = { version: SCHEMA_VERSION, savedAt: new Date().toISOString(), db };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Storage can be full or blocked (private mode). The in-memory state still works for this session.
  }
}

/* ------------------------------------------------------------------ row mappers */

type Row = Record<string, unknown>;

function rowToCategory(row: Row): Category {
  return {
    id: String(row.id),
    name: String(row.name),
    shortName: String(row.short_name ?? row.name),
    description: String(row.description ?? ''),
    accent: String(row.accent ?? 'coral'),
    status: (row.status as Category['status']) ?? 'active',
    sortOrder: Number(row.sort_order ?? 0),
  };
}

function categoryToRow(category: Category): Row {
  return {
    id: category.id,
    name: category.name,
    short_name: category.shortName,
    description: category.description,
    accent: category.accent,
    status: category.status,
    sort_order: category.sortOrder,
  };
}

function rowToPrintOption(row: Row): { productId: string; option: PrintOptionGroup } {
  return {
    productId: String(row.product_id),
    option: {
      id: String(row.option_key),
      label: String(row.label),
      kind: (row.kind as PrintOptionGroup['kind']) ?? 'choice',
      required: Boolean(row.required),
      choices: (row.choices as string[] | null) ?? undefined,
      placeholder: (row.placeholder as string | null) ?? undefined,
      defaultValue: (row.default_value as string | null) ?? undefined,
      unit: (row.unit as string | null) ?? undefined,
    },
  };
}

function printOptionToRow(productId: string, option: PrintOptionGroup, index: number): Row {
  return {
    product_id: productId,
    option_key: option.id,
    label: option.label,
    kind: option.kind,
    required: option.required,
    choices: option.choices ?? null,
    placeholder: option.placeholder ?? null,
    default_value: option.defaultValue ?? null,
    unit: option.unit ?? null,
    sort_order: index,
  };
}

function rowToProduct(row: Row, printOptions: PrintOptionGroup[]): Product {
  return {
    id: String(row.id),
    name: String(row.name),
    categoryId: String(row.category_id),
    description: String(row.description ?? ''),
    image: String(row.image ?? ''),
    tags: (row.tags as string[] | null) ?? [],
    sizes: (row.sizes as string[] | null) ?? [],
    paperTypes: (row.paper_types as string[] | null) ?? [],
    finishes: (row.finishes as string[] | null) ?? [],
    minQuantity: row.min_quantity === null || row.min_quantity === undefined ? undefined : Number(row.min_quantity),
    featured: Boolean(row.featured),
    status: (row.status as Product['status']) ?? 'active',
    printOptions,
  };
}

function productToRow(product: Product): Row {
  return {
    id: product.id,
    name: product.name,
    category_id: product.categoryId,
    description: product.description,
    image: product.image,
    tags: product.tags,
    sizes: product.sizes,
    paper_types: product.paperTypes,
    finishes: product.finishes,
    min_quantity: product.minQuantity ?? null,
    featured: product.featured,
    status: product.status,
    updated_at: new Date().toISOString(),
  };
}

function rowToTemplate(row: Row): DesignTemplate {
  return {
    id: String(row.id),
    name: String(row.name),
    productId: String(row.product_id),
    categoryId: String(row.category_id),
    previewImage: String(row.preview_image ?? ''),
    style: String(row.style ?? ''),
    canvasWidth: Number(row.canvas_width ?? 600),
    canvasHeight: Number(row.canvas_height ?? 600),
    printWidthMm: Number(row.print_width_mm ?? 210),
    printHeightMm: Number(row.print_height_mm ?? 297),
    bleedMm: Number(row.bleed_mm ?? 0),
    fonts: (row.fonts as string[] | null) ?? [],
    backgroundColor: String(row.background_color ?? '#ffffff'),
    elements: (row.elements as DesignTemplate['elements'] | null) ?? [],
    status: (row.status as DesignTemplate['status']) ?? 'active',
  };
}

function templateToRow(template: DesignTemplate): Row {
  return {
    id: template.id,
    name: template.name,
    product_id: template.productId,
    category_id: template.categoryId,
    preview_image: template.previewImage,
    style: template.style,
    canvas_width: template.canvasWidth,
    canvas_height: template.canvasHeight,
    print_width_mm: template.printWidthMm,
    print_height_mm: template.printHeightMm,
    bleed_mm: template.bleedMm,
    fonts: template.fonts,
    background_color: template.backgroundColor,
    elements: template.elements,
    status: template.status,
    updated_at: new Date().toISOString(),
  };
}

function rowToProject(row: Row): DesignProject {
  return {
    id: String(row.id),
    shareToken: String(row.share_token),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    customerName: String(row.customer_name ?? ''),
    productId: String(row.product_id),
    templateId: String(row.template_id),
    previewDataUrl: String(row.preview_data_url ?? ''),
    document: row.document,
    printSelection: (row.print_selection as DesignProject['printSelection'] | null) ?? {},
    notes: String(row.notes ?? ''),
    status: (row.status as DesignProject['status']) ?? 'draft',
  };
}

function rowToEnquiry(row: Row): Enquiry {
  return {
    id: String(row.id),
    createdAt: String(row.created_at),
    projectId: (row.project_id as string | null) ?? null,
    shareToken: (row.share_token as string | null) ?? null,
    customerName: String(row.customer_name ?? ''),
    customerPhone: String(row.customer_phone ?? ''),
    productId: String(row.product_id),
    productName: String(row.product_name ?? ''),
    templateName: String(row.template_name ?? ''),
    quantity: String(row.quantity ?? ''),
    printOptions: (row.print_options as Enquiry['printOptions'] | null) ?? [],
    notes: String(row.notes ?? ''),
    previewUrl: String(row.preview_url ?? ''),
    productImage: String(row.product_image ?? ''),
    productDetails: String(row.product_details ?? ''),
    designFile: String(row.design_file ?? ''),
    channel: 'whatsapp',
    status: (row.status as Enquiry['status']) ?? 'new',
  };
}

function enquiryToRow(enquiry: Enquiry): Row {
  return {
    id: enquiry.id,
    created_at: enquiry.createdAt,
    project_id: enquiry.projectId,
    share_token: enquiry.shareToken,
    customer_name: enquiry.customerName,
    customer_phone: enquiry.customerPhone,
    product_id: enquiry.productId,
    product_name: enquiry.productName,
    template_name: enquiry.templateName,
    quantity: enquiry.quantity,
    print_options: enquiry.printOptions,
    notes: enquiry.notes,
    preview_url: enquiry.previewUrl,
    product_image: enquiry.productImage ?? '',
    product_details: enquiry.productDetails ?? '',
    // Only sent when there is a picture, so saving works the same before the design_file column exists.
    ...(enquiry.designFile ? { design_file: enquiry.designFile } : {}),
    channel: enquiry.channel,
    status: enquiry.status,
  };
}

function rowToPortfolioItem(row: Row): PortfolioItem {
  return {
    id: String(row.id),
    title: String(row.title),
    type: String(row.type ?? ''),
    image: String(row.image ?? ''),
    status: (row.status as PortfolioItem['status']) ?? 'active',
    sortOrder: Number(row.sort_order ?? 0),
  };
}

function portfolioToRow(item: PortfolioItem): Row {
  return {
    id: item.id,
    title: item.title,
    type: item.type,
    image: item.image,
    status: item.status,
    sort_order: item.sortOrder,
  };
}

/**
 * `website_settings` is the one table whose row shape does not match its TypeScript type — the
 * columns are snake_case (`studio_name`, `whatsapp_number`, …) while `WebsiteSettings` is
 * camelCase. These two mappers bridge that gap. When a stored value is blank we keep the sample
 * default so a half-filled settings row never blanks the site.
 */
function rowToSettings(row: Row, fallback: WebsiteSettings): WebsiteSettings {
  const text = (value: unknown, fb: string) => {
    const parsed = value === null || value === undefined ? '' : String(value).trim();
    return parsed === '' ? fb : parsed;
  };
  const fonts = (row.available_fonts as string[] | null) ?? [];
  return {
    studioName: text(row.studio_name, fallback.studioName),
    tagline: text(row.tagline, fallback.tagline),
    whatsappNumber: text(row.whatsapp_number, fallback.whatsappNumber),
    phone: text(row.phone, fallback.phone),
    email: text(row.email, fallback.email),
    addressLine1: text(row.address_line1, fallback.addressLine1),
    addressLine2: text(row.address_line2, fallback.addressLine2),
    openingHours: text(row.opening_hours, fallback.openingHours),
    instagramHandle: text(row.instagram_handle, fallback.instagramHandle),
    instagramUrl: text(row.instagram_url, fallback.instagramUrl),
    availableFonts: fonts.length > 0 ? fonts : fallback.availableFonts,
  };
}

function settingsToRow(settings: WebsiteSettings): Row {
  return {
    id: 'default',
    studio_name: settings.studioName,
    tagline: settings.tagline,
    whatsapp_number: settings.whatsappNumber,
    phone: settings.phone,
    email: settings.email,
    address_line1: settings.addressLine1,
    address_line2: settings.addressLine2,
    opening_hours: settings.openingHours,
    instagram_handle: settings.instagramHandle,
    instagram_url: settings.instagramUrl,
    available_fonts: settings.availableFonts,
    updated_at: new Date().toISOString(),
  };
}

/* ------------------------------------------------------------------ supabase IO */

async function selectAll(table: string, failures: ReadFailure[]): Promise<Row[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from(table).select('*');
  if (error) {
    // Record and continue: one unreachable table (a missing GRANT, a name mismatch)
    // must not hide the state of the others. The caller aborts once with the full
    // list, so the exact failing table is never masked by a single, first-failure message.
    failures.push(classifyFailure(table, error.code ?? '', error.message));
    return [];
  }
  return (data ?? []) as Row[];
}

/**
 * Saved customer designs carry large preview pictures (a few MB each), so reading all of them can run out of time.
 * That must never hide the studio's enquiries and orders: only the newest few are read, and if even that fails the
 * designs list is left empty (with a console note) while everything else still loads.
 */
async function selectRecentProjects(): Promise<Row[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from('design_projects').select('*').order('created_at', { ascending: false }).limit(8);
  if (error) {
    console.error(`[catalogService] public.design_projects could not be read (${error.message}); the rest of the studio data still loads.`);
    return [];
  }
  return (data ?? []) as Row[];
}

async function fetchFromSupabase(seed: Database, includePrivate: boolean): Promise<Database> {
  const failures: ReadFailure[] = [];
  // The public catalogue: readable by anonymous visitors (RLS policies allow it).
  const [categoryRows, productRows, optionRows, templateRows, portfolioRows, settingsRows] = await Promise.all([
    selectAll('categories', failures),
    selectAll('products', failures),
    selectAll('product_print_options', failures),
    selectAll(TEMPLATE_TABLE, failures),
    selectAll('portfolio_items', failures),
    selectAll('website_settings', failures),
  ]);

  // `design_projects` and `enquiries` are private (RLS restricts them to signed-in studio users).
  // They are ONLY requested when `includePrivate` is set — which only the admin loader does, after
  // the caller has verified the user is an authenticated admin. Anonymous pages never touch them,
  // so they never trigger a permission-denied error.
  const [projectRows, enquiryRows]: [Row[], Row[]] = includePrivate
    ? await Promise.all([selectRecentProjects(), selectAll(ENQUIRY_TABLE, failures)])
    : [[], []];

  lastReadFailures = failures;
  if (failures.length > 0) {
    // Log each failing table separately, with its own code and fix, so the browser console
    // names the exact table instead of a single vague "Supabase read failed" line.
    for (const failure of failures) {
      console.error(
        `[catalogService] public.${failure.table}: ${failure.kind} (code ${failure.code || 'n/a'}) — ${failure.message}\n  Fix: ${failure.hint}`,
      );
    }
    throw new Error(formatReadFailures(failures));
  }

  const optionMap = new Map<string, PrintOptionGroup[]>();
  optionRows
    .map(rowToPrintOption)
    .sort((a, b) => a.option.id.localeCompare(b.option.id))
    .forEach(({ productId, option }) => {
      optionMap.set(productId, [...(optionMap.get(productId) ?? []), option]);
    });

  const settings = settingsRows[0] ? rowToSettings(settingsRows[0], seed.settings) : seed.settings;

  return {
    categories: categoryRows.map(rowToCategory),
    products: productRows.map((row) => rowToProduct(row, optionMap.get(String(row.id)) ?? [])),
    templates: templateRows.map(rowToTemplate),
    projects: projectRows.map(rowToProject),
    enquiries: enquiryRows.map(rowToEnquiry),
    portfolio: portfolioRows.map(rowToPortfolioItem),
    testimonials: seed.testimonials,
    settings,
  };
}

/**
 * Thrown when a write fails, carrying the raw PostgREST message and code (e.g. 42501) plus the
 * exact fix — so the admin form shows an actionable error instead of a bare "permission denied".
 * A write is blocked at the GRANT level (42501 — the role may not touch the table at all) before
 * RLS is even evaluated, which is the one failure that has a single, well-known remedy.
 */
function writeFailure(table: string, error: { message: string; code?: string | null }): Error {
  const code = error.code ?? '';
  const base = `${table}: ${error.message}${code ? ` (code ${code})` : ''}`;
  // RLS and GRANT failures both surface as 42501, so they must be told apart: this one means the
  // role MAY write to the table but the row was rejected by a policy (usually a write that took
  // the upsert / ON CONFLICT path and re-checked the UPDATE policy).
  if (/row-level security policy/i.test(error.message)) {
    return new Error(
      `${base} — Fix: public.${table} rejected the write at the RLS policy level (not a missing GRANT). A customer write must be a plain insert with no ON CONFLICT, so the statement never checks the UPDATE policy that only the studio user satisfies.`,
    );
  }
  if (code === '42501' || /permission denied/i.test(error.message)) {
    return new Error(
      `${base} — Fix: public.${table} exists but this role may not write to it. Run supabase/migration.sql (it runs: grant insert, update, delete on public.${table} to authenticated), then run: notify pgrst, 'reload schema';`,
    );
  }
  return new Error(base);
}

async function upsertRow(table: string, row: Row, onConflict?: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from(table).upsert(row, onConflict ? { onConflict } : undefined);
  if (error) throw writeFailure(table, error);
}

async function deleteRow(table: string, id: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from(table).delete().eq('id', id);
  if (error) throw writeFailure(table, error);
}

export type EnquiryAck = 'sent' | 'manual';

/** Shown when the enquiry service cannot be reached. Nothing was saved, so retrying is safe. */
export const ENQUIRY_RETRY_MESSAGE =
  'We could not send your enquiry right now. Nothing has been lost: please check your connection and try again in a minute, or message us directly on WhatsApp.';

/**
 * Sends a NEW customer enquiry through the `submit-enquiry` Edge Function, which validates it,
 * throttles abuse and stores it with the server-side key.
 *
 * There is deliberately NO fallback to a direct table insert: if the function is unavailable the customer
 * sees a clear retry message instead. A direct insert would skip the server-side validation and rate
 * limiting, and the database no longer accepts anonymous inserts once migration 002 is applied.
 * A clear refusal from the function (invalid input, too many requests) is shown as written by the server.
 */
async function submitEnquiryViaFunction(row: Row, website: string): Promise<{ ack: EnquiryAck; id: string | null }> {
  if (!supabase) return { ack: 'manual', id: null };
  const body = {
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    productId: row.product_id,
    productName: row.product_name,
    templateName: row.template_name,
    quantity: row.quantity,
    printOptions: row.print_options,
    notes: row.notes,
    previewUrl: row.preview_url,
    productImage: row.product_image,
    productDetails: row.product_details,
    designFile: row.design_file ?? '',
    projectId: row.project_id,
    shareToken: row.share_token,
    website,
  };
  const { data, error } = await supabase.functions.invoke('submit-enquiry', { body });
  if (!error) {
    const reply = data as { ack?: string; id?: string } | null;
    // The server decides the enquiry id; keep it so this browser's copy matches the studio database.
    return { ack: reply?.ack === 'sent' ? 'sent' : 'manual', id: typeof reply?.id === 'string' ? reply.id : null };
  }

  const response = (error as { context?: unknown }).context;
  const status = response instanceof Response ? response.status : 0;
  if (status === 0 || status === 404 || status >= 500) {
    console.error('[catalogService] submit-enquiry is not reachable.');
    throw new Error(ENQUIRY_RETRY_MESSAGE);
  }
  let message = ENQUIRY_RETRY_MESSAGE;
  if (response instanceof Response) {
    try {
      const detail = (await response.json()) as { error?: string };
      if (detail?.error) message = detail.error;
    } catch {
      /* keep the generic message */
    }
  }
  throw new Error(message);
}

/* ------------------------------------------------------------------ public API */

function localOrSeed(): Database {
  return readLocalDatabase() ?? createSeedDatabase();
}

/**
 * Shared Supabase loader. `includePrivate` decides whether the RLS-protected tables
 * (`design_projects`, `enquiries`) are read: public visitors load the catalogue alone, while the
 * admin area requests the full set once the user's admin access has been verified.
 */
async function load(includePrivate: boolean): Promise<Database> {
  const seed = createSeedDatabase();
  if (supabase) {
    try {
      const remote = await fetchFromSupabase(seed, includePrivate);
      const hasContent = remote.categories.length > 0 && remote.products.length > 0;
      if (hasContent) {
        lastReadFailures = [];
        lastLoadWarning = null;
        return remote;
      }
      // The tables are reachable but empty: this is NOT an error, it just means no
      // catalogue rows exist yet. Say so explicitly rather than hiding it.
      lastReadFailures = [];
      lastLoadWarning =
        'the tables are reachable but hold no published categories or products yet — add rows (or use the admin "Sync catalogue" action) to go live';
      console.warn('[catalogService] Supabase is reachable but the catalogue is empty — showing sample data until rows are added.');
    } catch (error) {
      // `fetchFromSupabase` already recorded and logged each failing table above.
      lastLoadWarning = error instanceof Error ? error.message : 'the request failed';
      console.error('[catalogService] Supabase read failed — showing sample data. See the per-table errors above.');
    }
  }
  return localOrSeed();
}

/* ------------------------------------------------------------------ shared design lookup */

/**
 * Share tokens are generated by the editor as `<base36 time>-<random>`. Anything outside this
 * shape is a truncated or mistyped link, so it is rejected before any network request is made.
 */
const SHARE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{6,80}$/;

export function isValidShareToken(token: string): boolean {
  return SHARE_TOKEN_PATTERN.test(token);
}

/**
 * Finds ONE saved customer design by its share token, so preview and enquiry links keep working
 * after a page refresh and on a different device (the public catalogue load never reads
 * `design_projects`). Read-only: nothing is written or changed.
 *
 * - Supabase connected: calls the `get_design_project_by_token` function. If Supabase has no row
 *   (e.g. the save to Supabase failed earlier on this device) or the read fails, the copy this
 *   browser keeps in localStorage is used when one exists.
 * - Sample mode: reads this browser's localStorage copy.
 *
 * Returns null when no design matches; throws only when Supabase failed AND no local copy exists.
 */
async function fetchProjectByToken(token: string): Promise<DesignProject | null> {
  if (!isValidShareToken(token)) return null;
  const local = readLocalDatabase()?.projects.find((project) => project.shareToken === token) ?? null;
  if (!supabase) return local;

  // `get_design_project_by_token` is the only way a visitor can read a design: it checks the token
  // inside the database and returns an explicit, light column list (never the large `document`).
  const { data, error } = await supabase.rpc('get_design_project_by_token', { p_token: token });

  if (error) {
    const failure = classifyFailure('design_projects', error.code ?? '', error.message);
    console.error(
      `[catalogService] get_design_project_by_token failed: ${failure.kind} (code ${failure.code || 'n/a'}) — ${failure.message}\n  Fix: ${failure.hint}`,
    );
    if (local) return local;
    throw new Error(`design lookup: ${error.message}${error.code ? ` (code ${error.code})` : ''}`);
  }
  const row = (Array.isArray(data) ? data[0] : data) as Row | undefined | null;
  if (!row) return local;
  const project = rowToProject(row);
  // The lookup never returns the design document; keep the one this browser already has, if any.
  return local
    ? {
        ...project,
        document: local.document,
        // This browser's own inline image is already here, so there is nothing to fetch.
        previewDataUrl: local.previewDataUrl.startsWith('data:') ? local.previewDataUrl : project.previewDataUrl,
      }
    : project;
}

/* ------------------------------------------------------------------ customer design saving */

export type SaveDesignInput = {
  /** The project built in the editor: id, share token, Fabric JSON document and the inline PNG. */
  project: DesignProject;
  /** Human label stored on the matching `design_assets` row. */
  assetLabel: string;
};

export type SaveDesignResult = {
  database: Database;
  /** The persisted project, with `previewDataUrl` replaced by the uploaded image URL when possible. */
  project: DesignProject;
  uploaded: boolean;
  /** Set when the project saved but the Storage upload or asset record did not (non-fatal). */
  warning?: string;
};

/**
 * Sends the generated preview image to the `design-preview` Edge Function, which checks the share
 * token against the project, stores the file in the (studio-only) `design-previews` bucket with the
 * service role, and points the project at it. The browser never writes to Storage directly.
 * Returns false when Supabase is not configured (the inline data URL is kept, sample mode).
 */
async function uploadPreviewViaFunction(project: DesignProject): Promise<boolean> {
  if (!supabase || !project.previewDataUrl.startsWith('data:')) return false;
  const { error } = await supabase.functions.invoke('design-preview', {
    body: { token: project.shareToken, projectId: project.id, dataUrl: project.previewDataUrl },
  });
  if (error) throw new Error(`Preview upload failed: ${error.message}`);
  return true;
}

/**
 * Turns the stored preview reference into something an <img> can show. Inline `data:` images are
 * used as they are; a `storage:` reference (or an old signed URL that may have expired) is exchanged
 * for a fresh, short-lived signed URL by the `design-preview` function. Falls back to the stored
 * value if the function is unreachable.
 */
/** What `get_design_project_by_token` returns instead of a large inline `data:` preview. */
const INLINE_PREVIEW_MARKER = 'inline:';

async function resolvePreviewUrl(shareToken: string, stored: string): Promise<string> {
  if (!supabase || !stored || stored.startsWith('data:') || !isValidShareToken(shareToken)) return stored;
  try {
    // Legacy design whose preview is stored inline: the lookup only reports the marker, and the
    // image itself is fetched on demand (it can be ~2 MB, so it is never part of the lookup).
    if (stored === INLINE_PREVIEW_MARKER) {
      const { data, error } = await supabase.rpc('get_design_preview_by_token', { p_token: shareToken });
      return !error && typeof data === 'string' && data.startsWith('data:') ? data : '';
    }
    const { data, error } = await supabase.functions.invoke('design-preview', { body: { action: 'url', token: shareToken } });
    const url = (data as { url?: string } | null)?.url;
    if (!error && url) return url;
  } catch {
    // fall through to the stored value
  }
  return stored.startsWith('storage:') ? '' : stored;
}

/** Calls the token-checked `save_design_project` function. `null` fields keep the stored value. */
async function saveProjectViaRpc(project: DesignProject, fields: ProjectFields): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.rpc('save_design_project', {
    p_id: project.id,
    p_token: project.shareToken,
    p_customer_name: fields.customerName ?? null,
    p_product_id: fields.productId ?? null,
    p_template_id: fields.templateId ?? null,
    p_document: fields.document ?? null,
    p_print_selection: fields.printSelection ?? null,
    p_notes: fields.notes ?? null,
    p_status: fields.status ?? null,
  });
  if (error) throw writeFailure('design_projects', error);
}

/** The fields a customer may change on a saved design. Omitted (undefined) = leave as stored. */
export type ProjectFields = Partial<
  Pick<DesignProject, 'customerName' | 'productId' | 'templateId' | 'document' | 'printSelection' | 'notes' | 'status'>
>;

function allProjectFields(project: DesignProject): ProjectFields {
  return {
    customerName: project.customerName,
    productId: project.productId,
    templateId: project.templateId,
    document: project.document,
    printSelection: project.printSelection,
    notes: project.notes,
    status: project.status,
  };
}

export const catalogService = {
  dataSource,

  /** Human-readable status for the active data source, including any fallback reason. */
  get notice(): string {
    if (!isSupabaseConfigured) return SAMPLE_DATA_NOTICE;
    if (lastReadFailures.length > 0) {
      const detail = lastReadFailures
        .map((failure) => {
          const label =
            failure.kind === 'permission-denied'
              ? 'permission denied'
              : failure.kind === 'missing-table'
                ? 'table not found in schema cache'
                : failure.kind === 'column-missing'
                  ? 'column mismatch'
                  : 'read error';
          return `${failure.table} — ${label} (${failure.code || 'n/a'}): ${failure.message}`;
        })
        .join('; ');
      return `Showing sample data. The live catalogue could not be read from Supabase. Failing tables: ${detail}. Run supabase/migration.sql to create or grant the missing table, then reload.`;
    }
    if (lastLoadWarning) {
      return `Showing sample data — ${lastLoadWarning}.`;
    }
    return dataSourceNotice;
  },

  /** Structured list of the tables that failed on the most recent read (empty when healthy). */
  get failures(): ReadFailure[] {
    return lastReadFailures;
  },

  async loadDatabase(): Promise<Database> {
    return load(false);
  },

  /**
   * Loads the full catalogue PLUS the private tables (`design_projects`, `enquiries`).
   * Call this only from the authenticated admin area, after the signed-in user has been verified
   * against `admin_profiles` — those tables are RLS-protected and are never read by public pages.
   */
  async loadAdminDatabase(): Promise<Database> {
    return load(true);
  },

  /** Looks up a single saved customer design by its share token (see `fetchProjectByToken`). */
  fetchProjectByToken,

  /** Persists an admin edit. Writes locally always; also pushes to Supabase when connected. */
  async saveCategory(database: Database, category: Category): Promise<Database> {
    const categories = database.categories.some((item) => item.id === category.id)
      ? database.categories.map((item) => (item.id === category.id ? category : item))
      : [...database.categories, category];
    const next = { ...database, categories };
    await upsertRow('categories', categoryToRow(category));
    writeLocalDatabase(next);
    return next;
  },

  async deleteCategory(database: Database, categoryId: string): Promise<Database> {
    const next = {
      ...database,
      categories: database.categories.filter((item) => item.id !== categoryId),
      products: database.products.filter((item) => item.categoryId !== categoryId),
    };
    await deleteRow('categories', categoryId);
    writeLocalDatabase(next);
    return next;
  },

  async saveProduct(database: Database, product: Product): Promise<Database> {
    const products = database.products.some((item) => item.id === product.id)
      ? database.products.map((item) => (item.id === product.id ? product : item))
      : [...database.products, product];
    const next = { ...database, products };
    await upsertRow('products', productToRow(product));
    if (supabase) {
      const { error } = await supabase.from('product_print_options').delete().eq('product_id', product.id);
      if (error) throw new Error(`product_print_options: ${error.message}`);
      const rows = product.printOptions.map((option, index) => printOptionToRow(product.id, option, index));
      if (rows.length > 0) await upsertRow('product_print_options', rows as unknown as Row);
    }
    writeLocalDatabase(next);
    return next;
  },

  /**
   * One-way, idempotent sync of the studio catalogue into Supabase: categories, products (with
   * their printing questions), templates, portfolio and website settings. Every write is an upsert
   * keyed on the frontend id, so running it again updates existing rows instead of duplicating them.
   */
  async pushCatalogue(database: Database): Promise<SeedSummary> {
    if (!supabase) {
      throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.');
    }
    if (database.categories.length === 0 || database.products.length === 0) {
      throw new Error('Nothing to sync: the catalogue has no categories or products to push.');
    }
    for (const category of database.categories) await upsertRow('categories', categoryToRow(category));
    for (const product of database.products) {
      await upsertRow('products', productToRow(product));
      const rows = product.printOptions.map((option, index) => printOptionToRow(product.id, option, index));
      // Conflicting on (product_id, option_key) makes re-seeding idempotent rather than inserting
      // duplicate option rows (the table's primary key is a generated uuid, so it can't be used).
      if (rows.length > 0) await upsertRow('product_print_options', rows as unknown as Row, 'product_id,option_key');
    }
    for (const template of database.templates) await upsertRow(TEMPLATE_TABLE, templateToRow(template));
    for (const item of database.portfolio) await upsertRow('portfolio_items', portfolioToRow(item));
    await upsertRow('website_settings', settingsToRow(database.settings));
    return {
      categories: database.categories.length,
      products: database.products.length,
      templates: database.templates.length,
      portfolio: database.portfolio.length,
    };
  },

  async deleteProduct(database: Database, productId: string): Promise<Database> {
    const next = {
      ...database,
      products: database.products.filter((item) => item.id !== productId),
    };
    await deleteRow('products', productId);
    writeLocalDatabase(next);
    return next;
  },

  async saveTemplate(database: Database, template: DesignTemplate): Promise<Database> {
    const templates = database.templates.some((item) => item.id === template.id)
      ? database.templates.map((item) => (item.id === template.id ? template : item))
      : [...database.templates, template];
    const next = { ...database, templates };
    await upsertRow(TEMPLATE_TABLE, templateToRow(template));
    writeLocalDatabase(next);
    return next;
  },

  async deleteTemplate(database: Database, templateId: string): Promise<Database> {
    const next = { ...database, templates: database.templates.filter((item) => item.id !== templateId) };
    await deleteRow(TEMPLATE_TABLE, templateId);
    writeLocalDatabase(next);
    return next;
  },

  async savePortfolioItem(database: Database, item: PortfolioItem): Promise<Database> {
    const portfolio = database.portfolio.some((entry) => entry.id === item.id)
      ? database.portfolio.map((entry) => (entry.id === item.id ? item : entry))
      : [...database.portfolio, item];
    const next = { ...database, portfolio };
    await upsertRow('portfolio_items', portfolioToRow(item));
    writeLocalDatabase(next);
    return next;
  },

  async deletePortfolioItem(database: Database, itemId: string): Promise<Database> {
    const next = { ...database, portfolio: database.portfolio.filter((entry) => entry.id !== itemId) };
    await deleteRow('portfolio_items', itemId);
    writeLocalDatabase(next);
    return next;
  },

  async saveSettings(database: Database, settings: WebsiteSettings): Promise<Database> {
    const next = { ...database, settings };
    await upsertRow('website_settings', settingsToRow(settings));
    writeLocalDatabase(next);
    return next;
  },

  async saveProject(database: Database, project: DesignProject): Promise<Database> {
    const projects = database.projects.some((item) => item.id === project.id)
      ? database.projects.map((item) => (item.id === project.id ? project : item))
      : [...database.projects, project];
    const next = { ...database, projects };
    await saveProjectViaRpc(project, allProjectFields(project));
    writeLocalDatabase(next);
    return next;
  },

  /**
   * Updates only the given fields of a saved design (e.g. the enquiry page's name, notes and print
   * choices), so the stored document and preview can never be overwritten by a stale copy.
   */
  async updateProjectFields(database: Database, project: DesignProject, fields: ProjectFields): Promise<Database> {
    const updated: DesignProject = { ...project, ...fields, updatedAt: new Date().toISOString() };
    const projects = database.projects.some((item) => item.id === project.id)
      ? database.projects.map((item) => (item.id === project.id ? { ...item, ...fields, updatedAt: updated.updatedAt } : item))
      : [...database.projects, updated];
    const next = { ...database, projects };
    await saveProjectViaRpc(project, fields);
    writeLocalDatabase(next);
    return next;
  },

  resolvePreviewUrl,

  /**
   * Persists a customer's design as their OWN copy: exports the PNG to Storage, writes the project
   * row (full Fabric JSON + the resolved image URL) and records a `design_assets` entry. The
   * studio's master template is never touched, and every design gets its own project row.
   *
   * Throws on a blocking failure (so the editor can show the exact error); a failure to upload the
   * image is non-fatal and returned as `warning` — the project still saves with the inline image.
   */
  async saveCustomerDesign(database: Database, input: SaveDesignInput): Promise<SaveDesignResult> {
    const { project } = input;
    let warning: string | undefined;

    const projects = database.projects.some((item) => item.id === project.id)
      ? database.projects.map((item) => (item.id === project.id ? project : item))
      : [...database.projects, project];
    const next = { ...database, projects };

    // 1. The project row, through the token-checked function (blocking: errors reach the editor).
    await saveProjectViaRpc(project, allProjectFields(project));

    // 2. The preview image, through the Edge Function (non-fatal: the design itself is saved).
    let uploaded = false;
    try {
      uploaded = await uploadPreviewViaFunction(project);
    } catch (error) {
      warning = `Design saved, but the preview image could not be uploaded: ${error instanceof Error ? error.message : 'unknown error'}.`;
    }

    writeLocalDatabase(next);
    return { database: next, project, uploaded, warning };
  },

  async saveEnquiry(database: Database, enquiry: Enquiry, honeypot = ''): Promise<{ database: Database; ack: EnquiryAck }> {
    const exists = database.enquiries.some((item) => item.id === enquiry.id);
    let stored = enquiry;
    const row = enquiryToRow(enquiry);
    let ack: EnquiryAck = 'manual';
    if (!exists) {
      // New customer enquiry: always through the server-side function (validation + rate limiting).
      const sent = await submitEnquiryViaFunction(row, honeypot);
      ack = sent.ack;
      if (sent.id) stored = { ...enquiry, id: sent.id };
    }
    const enquiries = exists
      ? database.enquiries.map((item) => (item.id === enquiry.id ? enquiry : item))
      : [stored, ...database.enquiries];
    const next = { ...database, enquiries };
    if (exists) {
      // Admin status update — the authenticated studio user holds the UPDATE grant, so a real
      // upsert is fine here.
      await upsertRow(ENQUIRY_TABLE, row, 'id');
    }
    writeLocalDatabase(next);
    return { database: next, ack };
  },

  async resetSampleData(): Promise<Database> {
    const fresh = createSeedDatabase();
    writeLocalDatabase(fresh);
    return fresh;
  },
};

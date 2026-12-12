import { usePreviewSrc } from '@/lib/usePreviewSrc';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  BarChart3,
  Check,
  Database,
  Eye,
  FileText,
  ImagePlus,
  Layers,
  LayoutDashboard,
  LogIn,
  LogOut,
  MessageCircle,
  Package,
  PanelTop,
  PenTool,
  Plus,
  RefreshCw,
  Save,
  Settings2,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Link } from '@/lib/router';
import {
  activeProducts,
  categoryName,
  findProduct,
  findTemplate,
  randomId,
  useCatalog,
} from '@/lib/store';
import { defaultPrintOptionsFor, slugify } from '@/data/catalog';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { catalogService } from '@/lib/catalogService';
import {
  Badge,
  Button,
  Field,
  Modal,
  Select,
  StateMessage,
  TextArea,
  TextInput,
} from '@/components/ui';
import type {
  Category,
  DesignProject,
  DesignTemplate,
  Enquiry,
  PortfolioItem,
  PrintOptionGroup,
  PrintOptionKind,
  Product,
  Status,
  TemplateElement,
  WebsiteSettings,
} from '@/lib/types';

/**
 * Protected studio dashboard.
 *
 * When Supabase is connected this is guarded by Supabase Auth (email + password) and every write is
 * additionally protected by Row Level Security in `supabase/schema.sql`. Until credentials are
 * added, the dashboard runs in a clearly-labelled local preview so the studio can try the tools.
 */

/* ------------------------------------------------------------------ helpers */

function parseList(value: string): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function joinList(list: string[] | undefined): string {
  return (list ?? []).join(', ');
}

function uniqueProductId(database: { products: Product[] }, categoryId: string, name: string, ignoreId?: string): string {
  const base = `${categoryId}-${slugify(name) || 'product'}`;
  let candidate = base;
  let index = 2;
  while (database.products.some((product) => product.id === candidate && product.id !== ignoreId)) {
    candidate = `${base}-${index}`;
    index += 1;
  }
  return candidate;
}

const PREVIEW_SESSION_KEY = 'shrishti-admin-preview';

/** The admin_profiles row that authorises a signed-in Auth user to manage the studio. */
type AdminProfile = { id: string; email: string; displayName: string; role: 'owner' | 'designer' };
type AuthStatus = 'loading' | 'anonymous' | 'unauthorized' | 'authorized';

/* ------------------------------------------------------------------ page */

export default function AdminPage() {
  const [preview, setPreview] = useState(() => sessionStorage.getItem(PREVIEW_SESSION_KEY) === '1');
  const [status, setStatus] = useState<AuthStatus>(isSupabaseConfigured ? 'loading' : 'anonymous');
  const [profile, setProfile] = useState<AdminProfile | null>(null);
  const [authMessage, setAuthMessage] = useState('');

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    let active = true;

    // A signed-in Auth user only counts as an admin when `admin_profiles` lists them.
    const resolve = async (userId: string | null) => {
      if (!active) return;
      if (!userId) {
        setProfile(null);
        setStatus('anonymous');
        return;
      }
      const { data, error } = await client
        .from('admin_profiles')
        .select('id, email, display_name, role')
        .eq('id', userId)
        .maybeSingle();
      if (!active) return;
      if (error) {
        setProfile(null);
        const denied = error.code === '42501' || /permission denied/i.test(error.message);
        setAuthMessage(
          error.code === '42P01' || error.code === 'PGRST205'
            ? 'The admin_profiles table was not found. Run supabase/schema.sql in your Supabase project first.'
            : denied
              ? 'The database blocked reading admin_profiles (a missing table grant, not an RLS rule). Run supabase/migration.sql — it grants SELECT on admin_profiles to the authenticated role; RLS stays enabled.'
              : `Could not verify your studio access: ${error.message}`,
        );
        setStatus('unauthorized');
        return;
      }
      if (!data) {
        setProfile(null);
        setAuthMessage('This account is signed in but is not listed as a studio admin. Ask the owner to add your email to admin_profiles.');
        setStatus('unauthorized');
        return;
      }
      setProfile({
        id: String(data.id),
        email: String(data.email ?? ''),
        displayName: String(data.display_name ?? ''),
        role: data.role === 'owner' ? 'owner' : 'designer',
      });
      setStatus('authorized');
    };

    // getUser() validates the stored session against the Auth server before we trust it.
    void client.auth.getUser().then(({ data }) => resolve(data.user?.id ?? null));
    const { data: listener } = client.auth.onAuthStateChange((_event, session) => {
      void resolve(session?.user?.id ?? null);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    if (supabase) await supabase.auth.signOut();
    sessionStorage.removeItem(PREVIEW_SESSION_KEY);
    setPreview(false);
    setProfile(null);
    setAuthMessage('');
    setStatus('anonymous');
  };

  const authed = isSupabaseConfigured ? status === 'authorized' : preview;

  if (isSupabaseConfigured && status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#fbfaf8]">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-[#e42b52] border-t-transparent" />
      </div>
    );
  }

  if (!authed) {
    return (
      <AdminGate
        configured={isSupabaseConfigured}
        unauthorized={isSupabaseConfigured && status === 'unauthorized'}
        message={authMessage}
        onPreview={() => {
          sessionStorage.setItem(PREVIEW_SESSION_KEY, '1');
          setPreview(true);
        }}
        onSignOut={() => void signOut()}
      />
    );
  }

  return <AdminDashboard profile={profile} onSignOut={signOut} />;
}

/* ------------------------------------------------------------------ gate */

function AdminGate({
  configured,
  unauthorized,
  message,
  onPreview,
  onSignOut,
}: {
  configured: boolean;
  unauthorized: boolean;
  message: string;
  onPreview: () => void;
  onSignOut: () => void;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const signIn = async () => {
    if (!supabase) return;
    setBusy(true);
    setError('');
    const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (signInError) setError(signInError.message);
    setBusy(false);
  };

  // Signed in, but no matching row in admin_profiles — show a clear denial instead of the tools.
  if (unauthorized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f1eb] px-5 py-16">
        <div className="w-full max-w-md rounded-[1.5rem] border border-[#ebe5de] bg-white p-7 shadow-[0_24px_70px_rgba(42,31,24,0.1)] sm:p-9">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#1e2024] text-[#ffaf70]">
            <ShieldCheck size={20} />
          </div>
          <h1 className="mt-5 font-display text-3xl font-semibold tracking-[-0.03em]">Studio access required</h1>
          <p className="mt-2 text-sm leading-6 text-[#777981]">
            {message || 'This account is signed in but is not authorised to manage the studio.'}
          </p>
          <div className="mt-7 space-y-3">
            <Button variant="dark" className="w-full justify-center" onClick={onSignOut}>
              <LogOut size={16} /> Sign out
            </Button>
            <Link to="/" className="block text-center text-xs font-bold text-[#62646b] transition hover:text-[#e42b52]">
              Back to the website
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f5f1eb] px-5 py-16">
      <div className="w-full max-w-md rounded-[1.5rem] border border-[#ebe5de] bg-white p-7 shadow-[0_24px_70px_rgba(42,31,24,0.1)] sm:p-9">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#1e2024] text-[#ffaf70]">
          <ShieldCheck size={20} />
        </div>
        <h1 className="mt-5 font-display text-3xl font-semibold tracking-[-0.03em]">Studio workspace</h1>
        <p className="mt-2 text-sm leading-6 text-[#777981]">
          Sign in to manage the catalogue, templates, portfolio, enquiries and studio settings.
        </p>

        {configured ? (
          <div className="mt-7 space-y-5">
            <Field label="Email">
              <TextInput type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="studio@example.com" autoComplete="username" />
            </Field>
            <Field label="Password">
              <TextInput type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="••••••••" autoComplete="current-password" onKeyDown={(event) => { if (event.key === 'Enter') void signIn(); }} />
            </Field>
            {error ? <StateMessage tone="error">{error}</StateMessage> : null}
            <Button variant="dark" className="w-full justify-center" onClick={() => void signIn()} disabled={busy}>
              {busy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <LogIn size={16} />}
              Sign in
            </Button>
          </div>
        ) : (
          <div className="mt-7 space-y-5">
            <StateMessage tone="info">
              Supabase is not connected yet, so this screen opens a local preview dashboard. Add
              <strong> VITE_SUPABASE_URL</strong> and <strong>VITE_SUPABASE_PUBLISHABLE_KEY</strong> to turn this into a real,
              protected email &amp; password sign-in.
            </StateMessage>
            <Button variant="dark" className="w-full justify-center" onClick={onPreview}>
              <LayoutDashboard size={16} /> Enter preview dashboard
            </Button>
            <Link to="/" className="block text-center text-xs font-bold text-[#62646b] transition hover:text-[#e42b52]">
              Back to the website
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ dashboard */

type SectionId = 'overview' | 'products' | 'categories' | 'templates' | 'portfolio' | 'enquiries' | 'designs' | 'settings';

const sections: { id: SectionId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'categories', label: 'Categories', icon: Layers },
  { id: 'templates', label: 'Templates', icon: PanelTop },
  { id: 'portfolio', label: 'Portfolio', icon: ImagePlus },
  { id: 'enquiries', label: 'Enquiries', icon: MessageCircle },
  { id: 'designs', label: 'Designs', icon: PenTool },
  { id: 'settings', label: 'Settings', icon: Settings2 },
];

function AdminDashboard({ profile, onSignOut }: { profile: AdminProfile | null; onSignOut: () => void | Promise<void> }) {
  const { database, source, notice, loadAdminData } = useCatalog();
  const [section, setSection] = useState<SectionId>('overview');
  const [navOpen, setNavOpen] = useState(false);

  // This dashboard only renders after the signed-in user has been verified against
  // `admin_profiles`, so it is the one place allowed to read the private tables
  // (design_projects, enquiries). Public pages never call this.
  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const counts = {
    products: database.products.length,
    active: activeProducts(database).length,
    categories: database.categories.length,
    templates: database.templates.length,
    portfolio: database.portfolio.length,
    enquiries: database.enquiries.filter((enquiry) => enquiry.status !== 'closed').length,
    designs: database.projects.length,
  };

  // Live counts shown as badges beside the matching sidebar links.
  const navCounts: Partial<Record<SectionId, number>> = {
    products: counts.active,
    categories: counts.categories,
    templates: counts.templates,
    portfolio: counts.portfolio,
    enquiries: counts.enquiries,
    designs: counts.designs,
  };

  return (
    <div className="min-h-screen bg-[#f5f1eb] text-[#1e2024]">
      <header className="sticky top-0 z-30 border-b border-[#e6e0d8] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setNavOpen((value) => !value)}
              className="rounded-xl border border-[#e8e1d9] p-2 lg:hidden"
              aria-label="Toggle dashboard menu"
            >
              <LayoutDashboard size={18} />
            </button>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1e2024] text-[#ffaf70]">
              <ShieldCheck size={17} />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#e42b52]">Studio workspace</p>
              <p className="font-display text-lg font-semibold tracking-[-0.03em]">{database.settings.studioName}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            {profile ? (
              <span className="hidden text-[11px] font-semibold text-[#8a8b90] md:inline">
                {profile.email} · {profile.role}
              </span>
            ) : null}
            <Badge tone={source === 'supabase' ? 'green' : 'coral'}>{source === 'supabase' ? 'Supabase live' : 'Sample data'}</Badge>
            <Link to="/" className="hidden text-xs font-bold text-[#5d616a] transition hover:text-[#e42b52] sm:block">
              View website
            </Link>
            <Button variant="outline" onClick={() => void onSignOut()} className="!px-4 !py-2.5">
              <LogOut size={15} /> <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1400px] gap-6 px-5 py-6 sm:px-8">
        <aside className={`${navOpen ? 'block' : 'hidden'} w-full shrink-0 lg:block lg:w-64`}>
          <nav className="sticky top-24 rounded-2xl border border-[#e6e0d8] bg-white p-2">
            <p className="px-3 pb-2 pt-3 text-[10px] font-bold uppercase tracking-[0.2em] text-[#a5a6ab]">Workspace</p>
            <div className="space-y-1">
              {sections.map((item) => {
                const badge = navCounts[item.id];
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setNavOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-bold transition ${active ? 'bg-[#1e2024] text-white shadow-[0_10px_24px_rgba(30,32,36,0.18)]' : 'text-[#62646b] hover:bg-[#f5f1eb]'}`}
                  >
                    <item.icon size={15} className={active ? 'text-[#ffaf70]' : ''} />
                    <span className="flex-1">{item.label}</span>
                    {typeof badge === 'number' ? (
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${active ? 'bg-white/15 text-white' : 'bg-[#f5f1eb] text-[#8a8b90]'}`}>
                        {badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </nav>
        </aside>

        <main className="min-w-0 flex-1 space-y-6">
          {source === 'sample' ? (
            <StateMessage tone="info">{notice}</StateMessage>
          ) : null}

          {section === 'overview' ? <OverviewSection counts={counts} /> : null}
          {section === 'products' ? <ProductsSection /> : null}
          {section === 'categories' ? <CategoriesSection /> : null}
          {section === 'templates' ? <TemplatesSection /> : null}
          {section === 'portfolio' ? <PortfolioSection /> : null}
          {section === 'enquiries' ? <EnquiriesSection /> : null}
          {section === 'designs' ? <DesignsSection /> : null}
          {section === 'settings' ? <SettingsSection /> : null}
        </main>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ shared bits */

function Panel({ title, subtitle, action, children }: { title: string; subtitle?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-[#e6e0d8] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold tracking-[-0.03em]">{title}</h2>
          {subtitle ? <p className="mt-1 text-xs leading-5 text-[#8a8b90]">{subtitle}</p> : null}
        </div>
        {action}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Toggle({ active }: { active: boolean }) {
  return <Badge tone={active ? 'green' : 'muted'}>{active ? 'Active' : 'Inactive'}</Badge>;
}

function ImageField({ label, value, onChange, hint }: { label: string; value: string; onChange: (value: string) => void; hint?: string }) {
  const [error, setError] = useState('');

  const onFile = (file: File | undefined) => {
    setError('');
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Choose a PNG, JPG or WEBP image.');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setError('Keep images under 3 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => onChange(String(reader.result));
    reader.onerror = () => setError('That file could not be read.');
    reader.readAsDataURL(file);
  };

  return (
    <div>
      <span className="detail-label mb-2 block">{label}</span>
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#e4ddd4] bg-[#f5f1eb]">
          {value ? <img src={value} alt="" className="h-full w-full object-cover" /> : <ImagePlus size={20} className="text-[#b9b4ad]" />}
        </div>
        <div className="flex-1 space-y-2">
          <TextInput value={value} onChange={(event) => onChange(event.target.value)} placeholder="Paste an image URL, or upload a file" />
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#e4ddd4] px-4 py-2 text-xs font-bold text-[#3c3e43] transition hover:border-[#e42b52] hover:text-[#e42b52]">
            <Upload size={14} /> Upload image
            <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(event) => onFile(event.target.files?.[0])} />
          </label>
          {hint ? <p className="text-[11px] leading-5 text-[#99999e]">{hint}</p> : null}
          {error ? <p className="text-[11px] font-semibold text-[#b81f43]">{error}</p> : null}
        </div>
      </div>
    </div>
  );
}

function StringListField({ label, value, onChange, hint }: { label: string; value: string[]; onChange: (value: string[]) => void; hint?: string }) {
  return (
    <Field label={label} hint={hint}>
      <TextInput value={joinList(value)} onChange={(event) => onChange(parseList(event.target.value))} placeholder="Comma separated" />
    </Field>
  );
}

/* ------------------------------------------------------------------ overview */

function OverviewSection({ counts }: { counts: Record<string, number> }) {
  const { database } = useCatalog();
  const recent = database.enquiries.slice(0, 6);

  const cards = [
    { label: 'Active products', value: counts.active, hint: `${counts.products} total`, icon: Package },
    { label: 'Categories', value: counts.categories, hint: 'Organised catalogue', icon: Layers },
    { label: 'Templates', value: counts.templates, hint: 'Editable directions', icon: PanelTop },
    { label: 'Open enquiries', value: counts.enquiries, hint: 'Awaiting reply', icon: MessageCircle },
    { label: 'Saved designs', value: counts.designs, hint: 'Customer copies', icon: PenTool },
    { label: 'Portfolio items', value: counts.portfolio, hint: 'Shown on site', icon: ImagePlus },
  ];

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <div key={card.label} className="rounded-2xl border border-[#e6e0d8] bg-white p-5">
            <card.icon size={18} className="text-[#e42b52]" />
            <p className="mt-5 font-display text-3xl font-semibold tracking-[-0.03em]">{card.value}</p>
            <p className="mt-1 text-sm font-bold">{card.label}</p>
            <p className="mt-0.5 text-[11px] text-[#8a8b90]">{card.hint}</p>
          </div>
        ))}
      </div>

      <Panel title="Recent enquiries" subtitle="The latest customer conversations." action={<Badge tone="coral">{recent.length}</Badge>}>
        {recent.length === 0 ? (
          <p className="text-sm text-[#8a8b90]">No enquiries yet. They appear here as soon as a customer continues on WhatsApp.</p>
        ) : (
          <div className="space-y-3">
            {recent.map((enquiry) => (
              <div key={enquiry.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#faf8f5] px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">{enquiry.productName}</p>
                  <p className="mt-0.5 text-[11px] text-[#8a8b90]">
                    {enquiry.customerName || 'Unnamed customer'} · {new Date(enquiry.createdAt).toLocaleString()}
                  </p>
                </div>
                <Badge tone="peach">{enquiry.status}</Badge>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </>
  );
}

/* ------------------------------------------------------------------ products */

function ProductsSection() {
  const { database, saveProduct, deleteProduct } = useCatalog();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [editing, setEditing] = useState<Product | null>(null);

  const products = useMemo(() => {
    const term = search.trim().toLowerCase();
    return database.products
      .filter((product) => categoryFilter === 'all' || product.categoryId === categoryFilter)
      .filter((product) => !term || product.name.toLowerCase().includes(term))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [database.products, search, categoryFilter]);

  return (
    <>
      <Panel
        title="Products & services"
        subtitle="Add, edit, activate or deactivate anything in the catalogue."
        action={
          <Button variant="dark" onClick={() => setEditing(blankProduct(database.categories[0]?.id ?? ''))}>
            <Plus size={15} /> Add product
          </Button>
        }
      >
        <div className="flex flex-col gap-3 sm:flex-row">
          <TextInput value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search products…" />
          <Select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} className="sm:w-64">
            <option value="all">All categories</option>
            {database.categories.map((category) => (
              <option key={category.id} value={category.id}>{category.name}</option>
            ))}
          </Select>
        </div>

        <div className="mt-4 divide-y divide-[#f0ece6]">
          {products.length === 0 ? <p className="py-6 text-sm text-[#8a8b90]">No products match.</p> : null}
          {products.map((product) => (
            <div key={product.id} className="flex flex-wrap items-center gap-4 py-3">
              <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-[#f5f1eb]">
                {product.image ? <img src={product.image} alt="" className="h-full w-full object-cover" /> : null}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{product.name}</p>
                <p className="text-[11px] text-[#8a8b90]">{categoryName(database, product.categoryId)}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {product.featured ? <Badge tone="peach">Popular</Badge> : null}
                <Toggle active={product.status === 'active'} />
                <Button variant="ghost" onClick={() => void saveProduct({ ...product, status: product.status === 'active' ? 'inactive' : 'active' })}>
                  {product.status === 'active' ? 'Deactivate' : 'Activate'}
                </Button>
                <Button variant="outline" onClick={() => setEditing(product)} className="!px-4 !py-2">Edit</Button>
                <Button variant="ghost" onClick={() => void deleteProduct(product.id)}>
                  <Trash2 size={15} />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </Panel>

      {editing ? (
        <ProductEditor
          initial={editing}
          categories={database.categories}
          isNew={!database.products.some((product) => product.id === editing.id)}
          onClose={() => setEditing(null)}
          onSave={async (product) => {
            await saveProduct(product);
            setEditing(null);
          }}
          makeId={(name, categoryId) => uniqueProductId(database, categoryId, name, editing.id)}
        />
      ) : null}
    </>
  );
}

function blankProduct(categoryId: string): Product {
  return {
    id: `new-${randomId().slice(0, 8)}`,
    name: '',
    categoryId,
    description: '',
    image: '',
    tags: [],
    sizes: [],
    paperTypes: [],
    finishes: [],
    minQuantity: undefined,
    featured: false,
    status: 'active',
    printOptions: [],
  };
}

function ProductEditor({
  initial,
  categories,
  isNew,
  onClose,
  onSave,
  makeId,
}: {
  initial: Product;
  categories: Category[];
  isNew: boolean;
  onClose: () => void;
  onSave: (product: Product) => void | Promise<void>;
  makeId: (name: string, categoryId: string) => string;
}) {
  const [draft, setDraft] = useState<Product>(initial);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const update = <K extends keyof Product>(key: K, value: Product[K]) => setDraft((current) => ({ ...current, [key]: value }));

  const save = async () => {
    if (!draft.name.trim()) {
      setError('Give the product a name.');
      return;
    }
    if (!draft.categoryId) {
      setError('Choose a category.');
      return;
    }
    setBusy(true);
    const id = isNew ? makeId(draft.name, draft.categoryId) : draft.id;
    await onSave({ ...draft, id, name: draft.name.trim() });
    setBusy(false);
  };

  return (
    <Modal open onClose={onClose} maxWidth="max-w-3xl">
      <div className="p-6 sm:p-8">
        <h2 className="font-display text-2xl font-semibold tracking-[-0.02em]">{isNew ? 'Add product' : 'Edit product'}</h2>
        <p className="mt-1 text-xs text-[#8a8b90]">Everything here feeds the public catalogue immediately.</p>

        <div className="mt-6 space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Product name">
              <TextInput value={draft.name} onChange={(event) => update('name', event.target.value)} placeholder="e.g. Wedding Invitation Cards" />
            </Field>
            <Field label="Category">
              <Select value={draft.categoryId} onChange={(event) => update('categoryId', event.target.value)}>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>{category.name}</option>
                ))}
              </Select>
            </Field>
          </div>

          <Field label="Description">
            <TextArea rows={3} value={draft.description} onChange={(event) => update('description', event.target.value)} />
          </Field>

          <ImageField label="Cover image" value={draft.image} onChange={(value) => update('image', value)} />

          <div className="grid gap-5 sm:grid-cols-2">
            <StringListField label="Tags" value={draft.tags} onChange={(value) => update('tags', value)} hint="Comma separated, e.g. Wedding, Customisable" />
            <StringListField label="Available sizes" value={draft.sizes} onChange={(value) => update('sizes', value)} />
            <StringListField label="Paper types" value={draft.paperTypes} onChange={(value) => update('paperTypes', value)} />
            <StringListField label="Finishes" value={draft.finishes} onChange={(value) => update('finishes', value)} />
          </div>

          <div className="grid gap-5 sm:grid-cols-3">
            <Field label="Minimum quantity" hint="Leave blank if none.">
              <TextInput
                value={draft.minQuantity ?? ''}
                inputMode="numeric"
                onChange={(event) => update('minQuantity', event.target.value.trim() === '' ? undefined : Number(event.target.value.replace(/[^\d]/g, '')))}
              />
            </Field>
            <Field label="Featured">
              <Select value={draft.featured ? 'yes' : 'no'} onChange={(event) => update('featured', event.target.value === 'yes')}>
                <option value="no">No</option>
                <option value="yes">Yes — show as popular</option>
              </Select>
            </Field>
            <Field label="Status">
              <Select value={draft.status} onChange={(event) => update('status', event.target.value as Status)}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </Select>
            </Field>
          </div>

          <div className="rounded-2xl border border-[#e6e0d8] bg-[#faf8f5] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="detail-label">Printing questions</p>
                <p className="mt-1 text-[11px] text-[#8a8b90]">The options a customer answers before the WhatsApp enquiry.</p>
              </div>
              <Button
                variant="outline"
                className="!px-4 !py-2"
                onClick={() => setDraft((current) => ({ ...current, printOptions: defaultPrintOptionsFor(current) }))}
              >
                <RefreshCw size={14} /> Use defaults
              </Button>
            </div>
            <div className="mt-4">
              <PrintOptionsEditor value={draft.printOptions} onChange={(value) => update('printOptions', value)} />
            </div>
          </div>

          {error ? <StateMessage tone="error">{error}</StateMessage> : null}

          <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={onClose} className="justify-center">Cancel</Button>
            <Button variant="dark" onClick={() => void save()} disabled={busy} className="justify-center">
              <Save size={15} /> {busy ? 'Saving…' : 'Save product'}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function PrintOptionsEditor({ value, onChange }: { value: PrintOptionGroup[]; onChange: (value: PrintOptionGroup[]) => void }) {
  const updateOption = (index: number, patch: Partial<PrintOptionGroup>) =>
    onChange(value.map((option, position) => (position === index ? { ...option, ...patch } : option)));

  return (
    <div className="space-y-3">
      {value.map((option, index) => (
        <div key={option.id} className="rounded-xl border border-[#e6e0d8] bg-white p-3">
          <div className="flex flex-wrap items-center gap-2">
            <TextInput value={option.label} onChange={(event) => updateOption(index, { label: event.target.value })} placeholder="Question label" className="flex-1" />
            <Select value={option.kind} onChange={(event) => updateOption(index, { kind: event.target.value as PrintOptionKind })} className="w-36">
              <option value="quantity">Quantity</option>
              <option value="choice">Choice</option>
              <option value="text">Free text</option>
            </Select>
            <label className="flex items-center gap-2 text-[11px] font-bold text-[#62646b]">
              <input type="checkbox" checked={option.required} onChange={(event) => updateOption(index, { required: event.target.checked })} /> Required
            </label>
            <Button variant="ghost" onClick={() => onChange(value.filter((_, position) => position !== index))}>
              <X size={15} />
            </Button>
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {option.kind === 'choice' ? (
              <TextInput value={joinList(option.choices)} onChange={(event) => updateOption(index, { choices: parseList(event.target.value) })} placeholder="Choices, comma separated" className="sm:col-span-2" />
            ) : null}
            {option.kind !== 'choice' ? (
              <TextInput value={option.placeholder ?? ''} onChange={(event) => updateOption(index, { placeholder: event.target.value })} placeholder={option.kind === 'quantity' ? 'e.g. 100' : 'Placeholder'} />
            ) : null}
            {option.kind === 'quantity' ? (
              <TextInput value={option.unit ?? ''} onChange={(event) => updateOption(index, { unit: event.target.value })} placeholder="Unit, e.g. pieces" />
            ) : null}
            <TextInput value={option.defaultValue ?? ''} onChange={(event) => updateOption(index, { defaultValue: event.target.value })} placeholder="Default value" />
          </div>
        </div>
      ))}
      <Button
        variant="outline"
        className="!px-4 !py-2"
        onClick={() => onChange([...value, { id: `option-${randomId().slice(0, 6)}`, label: 'New question', kind: 'choice', required: false, choices: [] }])}
      >
        <Plus size={14} /> Add question
      </Button>
    </div>
  );
}

/* ------------------------------------------------------------------ categories */

function CategoriesSection() {
  const { database, saveCategory, deleteCategory } = useCatalog();
  const [draft, setDraft] = useState<Category | null>(null);

  const blank = (): Category => ({
    id: `cat-${randomId().slice(0, 6)}`,
    name: '',
    shortName: '',
    description: '',
    accent: 'coral',
    status: 'active',
    sortOrder: database.categories.length + 1,
  });

  return (
    <>
      <Panel
        title="Categories"
        subtitle="The groupings customers browse by."
        action={<Button variant="dark" onClick={() => setDraft(blank())}><Plus size={15} /> Add category</Button>}
      >
        <div className="divide-y divide-[#f0ece6]">
          {database.categories.map((category) => (
            <div key={category.id} className="flex flex-wrap items-center gap-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold">{category.name}</p>
                <p className="text-[11px] text-[#8a8b90]">{category.shortName} · order {category.sortOrder}</p>
              </div>
              <Toggle active={category.status === 'active'} />
              <Button variant="ghost" onClick={() => void saveCategory({ ...category, status: category.status === 'active' ? 'inactive' : 'active' })}>
                {category.status === 'active' ? 'Deactivate' : 'Activate'}
              </Button>
              <Button variant="outline" onClick={() => setDraft(category)} className="!px-4 !py-2">Edit</Button>
              <Button variant="ghost" onClick={() => void deleteCategory(category.id)}><Trash2 size={15} /></Button>
            </div>
          ))}
        </div>
      </Panel>

      {draft ? (
        <Modal open onClose={() => setDraft(null)} maxWidth="max-w-xl">
          <div className="p-6 sm:p-8">
            <h2 className="font-display text-2xl font-semibold tracking-[-0.02em]">Category</h2>
            <div className="mt-6 space-y-5">
              <Field label="Name"><TextInput value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></Field>
              <Field label="Short name"><TextInput value={draft.shortName} onChange={(event) => setDraft({ ...draft, shortName: event.target.value })} /></Field>
              <Field label="Description"><TextArea rows={3} value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} /></Field>
              <div className="grid gap-5 sm:grid-cols-3">
                <Field label="Accent"><TextInput value={draft.accent} onChange={(event) => setDraft({ ...draft, accent: event.target.value })} /></Field>
                <Field label="Sort order"><TextInput value={draft.sortOrder} inputMode="numeric" onChange={(event) => setDraft({ ...draft, sortOrder: Number(event.target.value.replace(/[^\d]/g, '')) })} /></Field>
                <Field label="Status">
                  <Select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value as Status })}>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </Select>
                </Field>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
                <Button variant="outline" onClick={() => setDraft(null)} className="justify-center">Cancel</Button>
                <Button
                  variant="dark"
                  className="justify-center"
                  disabled={!draft.name.trim()}
                  onClick={() => { void saveCategory({ ...draft, name: draft.name.trim() }); setDraft(null); }}
                >
                  <Save size={15} /> Save category
                </Button>
              </div>
            </div>
          </div>
        </Modal>
      ) : null}
    </>
  );
}

/* ------------------------------------------------------------------ templates */

function TemplatesSection() {
  const { database, saveTemplate, deleteTemplate, refresh } = useCatalog();
  const [draft, setDraft] = useState<DesignTemplate | null>(null);

  const blank = (): DesignTemplate => ({
    id: `template-${randomId().slice(0, 6)}`,
    name: '',
    productId: database.products[0]?.id ?? '',
    categoryId: database.products[0]?.categoryId ?? database.categories[0]?.id ?? '',
    previewImage: '',
    style: '',
    canvasWidth: 600,
    canvasHeight: 600,
    printWidthMm: 210,
    printHeightMm: 297,
    bleedMm: 3,
    fonts: database.settings.availableFonts,
    backgroundColor: '#ffffff',
    elements: [],
    status: 'active',
  });

  return (
    <>
      <Panel
        title="Templates"
        subtitle="Master artwork customers can personalise. Their edits are stored as their own copy."
        action={<Button variant="dark" onClick={() => setDraft(blank())}><Plus size={15} /> Add template</Button>}
      >
        <div className="divide-y divide-[#f0ece6]">
          {database.templates.map((template) => (
            <div key={template.id} className="flex flex-wrap items-center gap-4 py-3">
              <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-[#f5f1eb]">
                {template.previewImage ? <img src={template.previewImage} alt="" className="h-full w-full object-cover" /> : null}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{template.name}</p>
                <p className="text-[11px] text-[#8a8b90]">
                  {template.canvasWidth}×{template.canvasHeight}px · {template.elements.length} elements
                </p>
              </div>
              <Toggle active={template.status === 'active'} />
              <Button variant="ghost" onClick={() => void saveTemplate({ ...template, status: template.status === 'active' ? 'inactive' : 'active' })}>
                {template.status === 'active' ? 'Deactivate' : 'Activate'}
              </Button>
              <Button variant="outline" onClick={() => setDraft(template)} className="!px-4 !py-2">Edit</Button>
              <Button variant="ghost" onClick={() => void deleteTemplate(template.id)}><Trash2 size={15} /></Button>
            </div>
          ))}
        </div>
      </Panel>

      {draft ? (
        <TemplateEditor
          initial={draft}
          products={database.products}
          categories={database.categories}
          fonts={database.settings.availableFonts}
          onClose={() => setDraft(null)}
          onSave={async (template) => {
            // Write straight to `public.templates` so a real Supabase error is thrown (never
            // swallowed by the shared mutation wrapper) and the editor can display it. The modal
            // closes — setDraft(null) — only after Supabase confirms the insert/update; a failure
            // keeps the form open with the exact message.
            await catalogService.saveTemplate(database, template);
            await refresh();
            setDraft(null);
          }}
        />
      ) : null}
    </>
  );
}

function TemplateEditor({
  initial,
  products,
  categories,
  fonts,
  onClose,
  onSave,
}: {
  initial: DesignTemplate;
  products: Product[];
  categories: Category[];
  fonts: string[];
  onClose: () => void;
  onSave: (template: DesignTemplate) => void | Promise<void>;
}) {
  const [draft, setDraft] = useState<DesignTemplate>(initial);
  const [elementsText, setElementsText] = useState(() => JSON.stringify(initial.elements, null, 2));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const update = <K extends keyof DesignTemplate>(key: K, value: DesignTemplate[K]) => setDraft((current) => ({ ...current, [key]: value }));

  const changeProduct = (productId: string) => {
    const product = products.find((item) => item.id === productId);
    setDraft((current) => ({ ...current, productId, categoryId: product?.categoryId ?? current.categoryId }));
  };

  const save = async () => {
    if (!draft.name.trim()) {
      setError('Give the template a name.');
      return;
    }
    let elements: TemplateElement[];
    try {
      const parsed = JSON.parse(elementsText) as TemplateElement[];
      if (!Array.isArray(parsed)) throw new Error('not an array');
      elements = parsed;
    } catch {
      setError('The elements field must be a valid JSON array.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      await onSave({ ...draft, name: draft.name.trim(), elements });
    } catch (saveError) {
      // Show the exact Supabase error (table + code + message) and keep the form open.
      setError(saveError instanceof Error ? saveError.message : 'The template could not be saved.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} maxWidth="max-w-3xl">
      <div className="p-6 sm:p-8">
        <h2 className="font-display text-2xl font-semibold tracking-[-0.02em]">Template</h2>
        <p className="mt-1 text-xs text-[#8a8b90]">Master artwork. Locked elements stay locked for the customer.</p>

        <div className="mt-6 space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Template name"><TextInput value={draft.name} onChange={(event) => update('name', event.target.value)} /></Field>
            <Field label="Style label"><TextInput value={draft.style} onChange={(event) => update('style', event.target.value)} placeholder="e.g. Warm editorial invitation" /></Field>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Product">
              <Select value={draft.productId} onChange={(event) => changeProduct(event.target.value)}>
                {products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
              </Select>
            </Field>
            <Field label="Category">
              <Select value={draft.categoryId} onChange={(event) => update('categoryId', event.target.value)}>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </Select>
            </Field>
          </div>

          <ImageField label="Preview image" value={draft.previewImage} onChange={(value) => update('previewImage', value)} />

          <div className="grid gap-5 sm:grid-cols-4">
            <Field label="Canvas width (px)"><TextInput value={draft.canvasWidth} inputMode="numeric" onChange={(event) => update('canvasWidth', Number(event.target.value.replace(/[^\d]/g, '')))} /></Field>
            <Field label="Canvas height (px)"><TextInput value={draft.canvasHeight} inputMode="numeric" onChange={(event) => update('canvasHeight', Number(event.target.value.replace(/[^\d]/g, '')))} /></Field>
            <Field label="Print width (mm)"><TextInput value={draft.printWidthMm} inputMode="numeric" onChange={(event) => update('printWidthMm', Number(event.target.value.replace(/[^\d.]/g, '')))} /></Field>
            <Field label="Print height (mm)"><TextInput value={draft.printHeightMm} inputMode="numeric" onChange={(event) => update('printHeightMm', Number(event.target.value.replace(/[^\d.]/g, '')))} /></Field>
          </div>

          <div className="grid gap-5 sm:grid-cols-3">
            <Field label="Bleed (mm)"><TextInput value={draft.bleedMm} inputMode="numeric" onChange={(event) => update('bleedMm', Number(event.target.value.replace(/[^\d.]/g, '')))} /></Field>
            <Field label="Background colour"><TextInput value={draft.backgroundColor} onChange={(event) => update('backgroundColor', event.target.value)} /></Field>
            <Field label="Status">
              <Select value={draft.status} onChange={(event) => update('status', event.target.value as Status)}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </Select>
            </Field>
          </div>

          <StringListField label="Available fonts" value={draft.fonts} onChange={(value) => update('fonts', value)} hint={`Site fonts: ${fonts.join(', ')}`} />

          <Field label="Editable elements (JSON)" hint="Each element follows the TemplateElement shape — kind, left, top, editable, and so on.">
            <TextArea rows={10} value={elementsText} onChange={(event) => setElementsText(event.target.value)} className="font-mono text-[11px]" />
          </Field>

          {error ? <StateMessage tone="error">{error}</StateMessage> : null}

          <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={onClose} className="justify-center">Cancel</Button>
            <Button variant="dark" onClick={() => void save()} disabled={busy} className="justify-center"><Save size={15} /> {busy ? 'Saving…' : 'Save template'}</Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ portfolio */

function PortfolioSection() {
  const { database, savePortfolioItem, deletePortfolioItem } = useCatalog();
  const [draft, setDraft] = useState<PortfolioItem | null>(null);

  const blank = (): PortfolioItem => ({
    id: `portfolio-${randomId().slice(0, 6)}`,
    title: '',
    type: '',
    image: '',
    status: 'active',
    sortOrder: database.portfolio.length + 1,
  });

  return (
    <>
      <Panel
        title="Portfolio"
        subtitle="The work shown on the public portfolio page."
        action={<Button variant="dark" onClick={() => setDraft(blank())}><Plus size={15} /> Add item</Button>}
      >
        <div className="divide-y divide-[#f0ece6]">
          {database.portfolio
            .slice()
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map((item) => (
              <div key={item.id} className="flex flex-wrap items-center gap-4 py-3">
                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-[#f5f1eb]">
                  {item.image ? <img src={item.image} alt="" className="h-full w-full object-cover" /> : null}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{item.title}</p>
                  <p className="text-[11px] text-[#8a8b90]">{item.type} · order {item.sortOrder}</p>
                </div>
                <Toggle active={item.status === 'active'} />
                <Button variant="outline" onClick={() => setDraft(item)} className="!px-4 !py-2">Edit</Button>
                <Button variant="ghost" onClick={() => void deletePortfolioItem(item.id)}><Trash2 size={15} /></Button>
              </div>
            ))}
        </div>
      </Panel>

      {draft ? (
        <Modal open onClose={() => setDraft(null)} maxWidth="max-w-xl">
          <div className="p-6 sm:p-8">
            <h2 className="font-display text-2xl font-semibold tracking-[-0.02em]">Portfolio item</h2>
            <div className="mt-6 space-y-5">
              <Field label="Title"><TextInput value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></Field>
              <Field label="Type"><TextInput value={draft.type} onChange={(event) => setDraft({ ...draft, type: event.target.value })} placeholder="e.g. Invitation suite" /></Field>
              <ImageField label="Image" value={draft.image} onChange={(value) => setDraft({ ...draft, image: value })} />
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Sort order"><TextInput value={draft.sortOrder} inputMode="numeric" onChange={(event) => setDraft({ ...draft, sortOrder: Number(event.target.value.replace(/[^\d]/g, '')) })} /></Field>
                <Field label="Status">
                  <Select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value as Status })}>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </Select>
                </Field>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
                <Button variant="outline" onClick={() => setDraft(null)} className="justify-center">Cancel</Button>
                <Button
                  variant="dark"
                  className="justify-center"
                  disabled={!draft.title.trim()}
                  onClick={() => { void savePortfolioItem({ ...draft, title: draft.title.trim() }); setDraft(null); }}
                >
                  <Save size={15} /> Save item
                </Button>
              </div>
            </div>
          </div>
        </Modal>
      ) : null}
    </>
  );
}

/* ------------------------------------------------------------------ enquiries */

const enquiryStatuses: Enquiry['status'][] = ['new', 'review', 'quoted', 'closed'];

function EnquiriesSection() {
  const { database, saveEnquiry } = useCatalog();
  const [filter, setFilter] = useState<'all' | Enquiry['status']>('all');

  const enquiries = database.enquiries.filter((enquiry) => filter === 'all' || enquiry.status === filter);

  return (
    <Panel
      title="Customer enquiries"
      subtitle="Every enquiry captured from the WhatsApp flow, with its design preview link."
      action={
        <Select value={filter} onChange={(event) => setFilter(event.target.value as 'all' | Enquiry['status'])} className="!w-auto">
          <option value="all">All statuses</option>
          {enquiryStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
        </Select>
      }
    >
      {enquiries.length === 0 ? (
        <p className="text-sm text-[#8a8b90]">No enquiries here yet.</p>
      ) : (
        <div className="space-y-4">
          {enquiries.map((enquiry) => (
            <div key={enquiry.id} className="rounded-2xl border border-[#e6e0d8] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold">{enquiry.productName}</p>
                  <p className="mt-0.5 text-[11px] text-[#8a8b90]">
                    {new Date(enquiry.createdAt).toLocaleString()} · {enquiry.templateName}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Select
                    value={enquiry.status}
                    onChange={(event) => void saveEnquiry({ ...enquiry, status: event.target.value as Enquiry['status'] })}
                    className="!w-auto !px-3 !py-2 text-xs"
                  >
                    {enquiryStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
                  </Select>
                </div>
              </div>

              <div className="mt-3 grid gap-2 text-xs text-[#4b4d53] sm:grid-cols-2">
                <p><span className="text-[#8a8b90]">Customer:</span> {enquiry.customerName || '—'}</p>
                <p><span className="text-[#8a8b90]">Phone:</span> {enquiry.customerPhone || '—'}</p>
                <p><span className="text-[#8a8b90]">Quantity:</span> {enquiry.quantity || '—'}</p>
                <p className="sm:col-span-2">
                  <span className="text-[#8a8b90]">Options:</span>{' '}
                  {enquiry.printOptions.length ? enquiry.printOptions.map((option) => `${option.label}: ${option.value}`).join(' · ') : '—'}
                </p>
                {enquiry.notes ? <p className="sm:col-span-2"><span className="text-[#8a8b90]">Notes:</span> {enquiry.notes}</p> : null}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-3">
                {enquiry.shareToken ? (
                  <Link to={`/preview/${enquiry.shareToken}`} className="inline-flex items-center gap-1.5 text-xs font-bold text-[#e42b52]">
                    <Eye size={14} /> Preview link
                  </Link>
                ) : null}
                {enquiry.customerPhone ? (
                  <a href={`https://wa.me/${enquiry.customerPhone.replace(/[^\d]/g, '')}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1f8a52]">
                    <MessageCircle size={14} /> Message customer
                  </a>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

/* ------------------------------------------------------------------ designs */

function DesignsSection() {
  const { database, error, loadAdminData } = useCatalog();
  const [refreshing, setRefreshing] = useState(false);

  // Re-read the private tables whenever the Designs page is opened. `loadAdminData` is stable, so
  // this runs once per visit — without it the page kept showing the designs that were loaded when
  // the dashboard first mounted, so a design saved afterwards never appeared here.
  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const designs = useMemo(
    () => [...database.projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [database.projects],
  );

  const reload = async () => {
    setRefreshing(true);
    await loadAdminData();
    setRefreshing(false);
  };

  return (
    <Panel
      title="Customer designs"
      subtitle="Saved copies customers created from your templates. The master templates are untouched."
      action={
        <div className="flex items-center gap-2">
          <Badge tone="coral">{designs.length}</Badge>
          <Button variant="outline" onClick={() => void reload()} disabled={refreshing} className="!px-3 !py-2">
            <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} /> Refresh
          </Button>
        </div>
      }
    >
      {error ? (
        <StateMessage tone="error">Saved designs could not be loaded: {error}</StateMessage>
      ) : null}

      {designs.length === 0 ? (
        <p className="mt-4 text-sm text-[#8a8b90]">
          {error
            ? 'Saved designs could not be loaded — use Refresh to try again.'
            : 'No saved designs yet. A design appears here as soon as a customer saves one from the editor.'}
        </p>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {designs.map((project) => {
            const template = findTemplate(database, project.templateId);
            const product = findProduct(database, project.productId);
            return (
              <DesignCard
                key={project.id}
                project={project}
                templateName={template?.name}
                productName={product?.name}
                category={categoryName(database, template?.categoryId ?? '')}
              />
            );
          })}
        </div>
      )}
    </Panel>
  );
}

function DesignCard({
  project,
  templateName,
  productName,
  category,
}: {
  project: DesignProject;
  templateName?: string;
  productName?: string;
  category: string;
}) {
  // A saved preview can be a signed Storage URL that later expires; fall back to a clear
  // placeholder instead of a silently broken image.
  const [imageFailed, setImageFailed] = useState(false);
  const previewSrc = usePreviewSrc(project);
  const showImage = Boolean(previewSrc) && !imageFailed;

  return (
    <div className="overflow-hidden rounded-2xl border border-[#e6e0d8]">
      <div className="flex h-40 items-center justify-center bg-[#f5f1eb] p-3">
        {showImage ? (
          <img
            src={previewSrc}
            alt={templateName ?? 'Saved design'}
            className="h-full w-auto object-contain"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <div className="flex flex-col items-center gap-1 text-[#b9b4ad]">
            <FileText size={22} />
            <span className="text-[10px] font-semibold">Preview unavailable</span>
          </div>
        )}
      </div>
      <div className="p-3">
        <p className="truncate text-xs font-bold">{templateName ?? 'Saved design'}</p>
        <p className="mt-0.5 truncate text-[11px] text-[#8a8b90]">
          {productName ?? category}
          {project.customerName ? ` · ${project.customerName}` : ''}
        </p>
        <p className="mt-0.5 text-[11px] text-[#a5a6ab]">{new Date(project.updatedAt).toLocaleString()}</p>
        <div className="mt-2 flex items-center justify-between">
          <Badge tone={project.status === 'ready' ? 'green' : 'muted'}>{project.status}</Badge>
          <Link to={`/preview/${project.shareToken}`} className="inline-flex items-center gap-1 text-[11px] font-bold text-[#e42b52]">
            <Eye size={13} /> View
          </Link>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ settings */

function SettingsSection() {
  const { database, saveSettings, resetSampleData, refresh } = useCatalog();
  const [draft, setDraft] = useState<WebsiteSettings>(database.settings);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [pushing, setPushing] = useState(false);

  const update = <K extends keyof WebsiteSettings>(key: K, value: WebsiteSettings[K]) => setDraft((current) => ({ ...current, [key]: value }));

  const save = async () => {
    setBusy(true);
    setError('');
    await saveSettings(draft);
    setBusy(false);
    setNotice('Settings saved.');
    window.setTimeout(() => setNotice(''), 2600);
  };

  const push = async () => {
    setPushing(true);
    setError('');
    setNotice('');
    try {
      const summary = await catalogService.pushCatalogue(database);
      await refresh();
      setNotice(
        `Synced to Supabase: ${summary.categories} categories, ${summary.products} products, ${summary.templates} templates, ${summary.portfolio} portfolio items.`,
      );
      window.setTimeout(() => setNotice(''), 5000);
    } catch (pushError) {
      setError(pushError instanceof Error ? pushError.message : 'The catalogue sync failed.');
    } finally {
      setPushing(false);
    }
  };

  return (
    <Panel title="Studio settings" subtitle="Contact details and fonts used across the whole website.">
      <div className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Studio name"><TextInput value={draft.studioName} onChange={(event) => update('studioName', event.target.value)} /></Field>
          <Field label="Tagline"><TextInput value={draft.tagline} onChange={(event) => update('tagline', event.target.value)} /></Field>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="WhatsApp number" hint="International format without +, e.g. 918435307499.">
            <TextInput value={draft.whatsappNumber} onChange={(event) => update('whatsappNumber', event.target.value)} inputMode="tel" />
          </Field>
          <Field label="Phone number"><TextInput value={draft.phone} onChange={(event) => update('phone', event.target.value)} inputMode="tel" /></Field>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Email"><TextInput value={draft.email} onChange={(event) => update('email', event.target.value)} /></Field>
          <Field label="Opening hours"><TextInput value={draft.openingHours} onChange={(event) => update('openingHours', event.target.value)} /></Field>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Address line 1"><TextInput value={draft.addressLine1} onChange={(event) => update('addressLine1', event.target.value)} /></Field>
          <Field label="Address line 2"><TextInput value={draft.addressLine2} onChange={(event) => update('addressLine2', event.target.value)} /></Field>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Instagram handle"><TextInput value={draft.instagramHandle} onChange={(event) => update('instagramHandle', event.target.value)} /></Field>
          <Field label="Instagram URL"><TextInput value={draft.instagramUrl} onChange={(event) => update('instagramUrl', event.target.value)} /></Field>
        </div>
        <StringListField label="Available fonts" value={draft.availableFonts} onChange={(value) => update('availableFonts', value)} hint="Offered inside the design editor." />

        {notice ? <StateMessage tone="success">{notice}</StateMessage> : null}
        {error ? <StateMessage tone="error">{error}</StateMessage> : null}

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
          <Button variant="dark" onClick={() => void save()} disabled={busy} className="justify-center">
            <Save size={15} /> {busy ? 'Saving…' : 'Save settings'}
          </Button>
        </div>

        <div className="rounded-2xl border border-[#e6e0d8] bg-[#faf8f5] p-4">
          <p className="detail-label flex items-center gap-1.5"><Database size={12} /> Data source</p>
          <p className="mt-2 text-xs leading-5 text-[#777981]">
            {isSupabaseConfigured
              ? 'Supabase is connected. "Sync catalogue" writes the categories and products shown here into the live tables. It only adds or updates rows (matched by id), so it is safe to run again.'
              : 'Running on the clearly-labelled sample catalogue. Connect Supabase to go live, or reset the sample data to its original state.'}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            {isSupabaseConfigured ? (
              <Button variant="outline" onClick={() => void push()} disabled={pushing}>
                <Upload size={15} /> {pushing ? 'Syncing…' : 'Sync catalogue'}
              </Button>
            ) : (
              <Button variant="outline" onClick={() => { void resetSampleData(); void refresh(); }}>
                <RefreshCw size={15} /> Reset sample data
              </Button>
            )}
          </div>
        </div>

        <p className="flex items-start gap-2 text-[11px] leading-5 text-[#99999e]">
          <Check size={13} className="mt-0.5 shrink-0 text-[#1f8a52]" />
          Secrets never live in this dashboard. Only the public Supabase anon key is used in the browser; Row Level
          Security decides who may write.
        </p>
        <p className="flex items-start gap-2 text-[11px] leading-5 text-[#99999e]">
          <BarChart3 size={13} className="mt-0.5 shrink-0 text-[#e42b52]" />
          Active products: {activeProducts(database).length} · Templates: {database.templates.length} · Enquiries:{' '}
          {database.enquiries.length}
        </p>
      </div>
    </Panel>
  );
}

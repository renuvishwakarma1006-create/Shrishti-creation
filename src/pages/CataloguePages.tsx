import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Layers, MessageCircle, Search, Sliders, Sparkles } from 'lucide-react';
import { Link, useRouter } from '@/lib/router';
import {
  activeCategories,
  activeProducts,
  categoryName,
  findCategory,
  findProduct,
  templatesForProduct,
  useCatalog,
} from '@/lib/store';
import { Breadcrumbs, Button, Container, EmptyState, Eyebrow, LinkButton, Section, Select, StepGuide } from '@/components/ui';
import { CategoryTile, ProductCard, TemplateCard } from '@/components/cards';
import { whatsappLink } from '@/lib/whatsapp';

function PageHeader({ eyebrow, title, accent, children }: { eyebrow: string; title: string; accent?: string; children?: React.ReactNode }) {
  return (
    <Section className="pb-10 pt-12 sm:pt-16">
      <Container>
        <Eyebrow>{eyebrow}</Eyebrow>
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <h1 className="max-w-3xl font-display text-4xl font-semibold leading-[0.98] tracking-[-0.03em] sm:text-5xl lg:text-6xl">
            {title}
            {accent ? <><br /><em className="font-serif font-normal text-[#e42b52]">{accent}</em></> : null}
          </h1>
          {children ? <div className="max-w-sm text-sm leading-6 text-[#686a70]">{children}</div> : null}
        </div>
      </Container>
    </Section>
  );
}

/** Products shown per page of results; "Show more" adds another page. Keeps big catalogues fast. */
const PAGE_SIZE = 24;

export function AllProductsPage() {
  const { database, notice, source } = useCatalog();
  const { query, navigate } = useRouter();
  const activeCategoryId = query.get('category') ?? 'all';
  const [search, setSearch] = useState(query.get('q') ?? '');
  const [sort, setSort] = useState<'featured' | 'az'>('featured');
  const [visible, setVisible] = useState(PAGE_SIZE);

  const products = useMemo(() => {
    // Every word must appear somewhere in the name, description, tags or category name.
    const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const list = activeProducts(database).filter((product) => {
      const matchesCategory = activeCategoryId === 'all' || product.categoryId === activeCategoryId;
      const haystack = `${product.name} ${product.description} ${product.tags.join(' ')} ${categoryName(database, product.categoryId)}`.toLowerCase();
      return matchesCategory && words.every((word) => haystack.includes(word));
    });
    return sort === 'az'
      ? [...list].sort((a, b) => a.name.localeCompare(b.name))
      : [...list].sort((a, b) => Number(b.featured) - Number(a.featured));
  }, [database, activeCategoryId, search, sort]);

  const categories = activeCategories(database);

  return (
    <>
      <PageHeader eyebrow="All products & services" title="Everything we design" accent="and print.">
        {source === 'sample' ? notice : 'Browse the live studio catalogue. Tell us what you need and we will take it from there.'}
      </PageHeader>

      <Container className="pb-20">
        <StepGuide current={1} />

        <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1">
            <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#a9a9ae]" />
            <input
              value={search}
              onChange={(event) => { setSearch(event.target.value); setVisible(PAGE_SIZE); }}
              aria-label="Search products"
              placeholder="Search cards, packaging, posters, signage…"
              className="w-full rounded-xl border border-[#e4ddd4] bg-white py-3.5 pl-11 pr-4 text-sm outline-none transition focus:border-[#e42b52]"
            />
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-2 rounded-xl border border-[#e4ddd4] px-4 py-3 text-xs font-semibold text-[#8a8b90] sm:flex">
              <Layers size={15} className="text-[#e42b52]" /> {products.length} results
            </span>
            <Select value={sort} onChange={(event) => setSort(event.target.value as 'featured' | 'az')} className="w-auto">
              <option value="featured">Sort: Popular</option>
              <option value="az">Sort: A → Z</option>
            </Select>
          </div>
        </div>

        <div className="mt-6 flex gap-2 overflow-x-auto pb-2 scrollbar-none">
          <button
            type="button"
            onClick={() => navigate('/products')}
            className={`whitespace-nowrap rounded-full border px-4 py-2.5 text-xs font-bold transition ${activeCategoryId === 'all' ? 'border-[#1e2024] bg-[#1e2024] text-white' : 'border-[#e4ddd4] text-[#62646b] hover:border-[#e42b52] hover:text-[#e42b52]'}`}
          >
            All services
          </button>
          {categories.map((category) => (
            <button
              key={category.id}
              type="button"
              onClick={() => navigate(`/products?category=${category.id}`)}
              className={`whitespace-nowrap rounded-full border px-4 py-2.5 text-xs font-bold transition ${activeCategoryId === category.id ? 'border-[#1e2024] bg-[#1e2024] text-white' : 'border-[#e4ddd4] text-[#62646b] hover:border-[#e42b52] hover:text-[#e42b52]'}`}
            >
              {category.name}
            </button>
          ))}
        </div>

        {products.length === 0 ? (
          <div className="mt-10">
            <EmptyState
              title="No services match that search yet."
              text="Try a broader phrase, clear the search box, or browse every category."
              action={<Button variant="dark" onClick={() => { setSearch(''); navigate('/products'); }}>Reset filters</Button>}
            />
          </div>
        ) : (
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {products.slice(0, visible).map((product) => (
              <ProductCard key={product.id} product={product} category={findCategory(database, product.categoryId)} />
            ))}
          </div>
        )}
        {products.length > visible ? (
          <div className="mt-10 text-center">
            <p className="text-xs font-semibold text-[#8a8b90]">Showing {visible} of {products.length}</p>
            <Button variant="dark" className="mt-3" onClick={() => setVisible((count) => count + PAGE_SIZE)}>Show more</Button>
          </div>
        ) : null}
      </Container>
    </>
  );
}

export function CategoriesPage() {
  const { database } = useCatalog();
  const { query } = useRouter();
  const [search, setSearch] = useState(query.get('q') ?? '');
  const [sort, setSort] = useState<'default' | 'az' | 'most'>('default');
  const [filterOpen, setFilterOpen] = useState(false);
  const all = activeCategories(database);
  const products = activeProducts(database);

  const rows = useMemo(() => {
    const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const list = all
      .map((category) => {
        const items = products.filter((product) => product.categoryId === category.id);
        return { category, count: items.length, image: items.find((item) => item.image)?.image };
      })
      .filter(({ category }) => {
        const haystack = `${category.name} ${category.shortName} ${category.description}`.toLowerCase();
        return words.every((word) => haystack.includes(word));
      });
    if (sort === 'az') return [...list].sort((a, b) => a.category.name.localeCompare(b.category.name));
    if (sort === 'most') return [...list].sort((a, b) => b.count - a.count);
    return list;
  }, [all, products, search, sort]);

  const categories = all;

  return (
    <>
      <PageHeader eyebrow="Product categories" title="Find your starting" accent="point.">
        Organised categories — from wedding invitations and corporate stationery to outdoor
        printing and social media design.
      </PageHeader>

      <Container className="pb-16">
        <div className="relative flex items-center gap-3">
          <div className="relative flex-1">
            <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#a9a9ae]" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Search categories"
              placeholder="Search category"
              className="w-full rounded-full border border-[#e4ddd4] bg-white py-3.5 pl-11 pr-4 text-sm outline-none transition focus:border-[#e42b52]"
            />
          </div>
          <button
            type="button"
            onClick={() => setFilterOpen((open) => !open)}
            aria-label="Sort categories"
            aria-expanded={filterOpen}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#e4ddd4] bg-white text-[#1e2024] transition hover:border-[#e42b52] hover:text-[#e42b52]"
          >
            <Sliders size={18} />
          </button>
          {filterOpen ? (
            <div role="menu" className="absolute right-0 top-14 z-20 w-56 rounded-2xl border border-[#ebe5de] bg-white p-2 shadow-[0_18px_40px_rgba(42,31,24,0.12)]">
              {([['default', 'Default order'], ['az', 'Name A to Z'], ['most', 'Most products']] as const).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="menuitemradio"
                  aria-checked={sort === value}
                  onClick={() => { setSort(value); setFilterOpen(false); }}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition hover:bg-[#f5f1eb] ${sort === value ? 'text-[#e42b52]' : 'text-[#3c3e43]'}`}
                >
                  {label}{sort === value ? <Check size={15} /> : null}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {rows.length === 0 ? (
          <div className="mt-8">
            <EmptyState
              title="No categories match that search."
              text="Try a shorter word, or clear the search to see every category."
              action={<Button variant="dark" onClick={() => setSearch('')}>Clear search</Button>}
            />
          </div>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {rows.map(({ category, count, image }) => (
              <CategoryTile key={category.id} category={category} count={count} image={image} />
            ))}
          </div>
        )}
      </Container>

      <Section className="bg-[#f5f1eb] pt-16">
        <Container>
          <Eyebrow>Category at a glance</Eyebrow>
          <h2 className="max-w-2xl font-display text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
            Every service, grouped the way you would ask for it.
          </h2>
          <div className="mt-10 space-y-6">
            {categories.map((category) => {
              const items = activeProducts(database).filter((product) => product.categoryId === category.id);
              if (items.length === 0) return null;
              return (
                <div key={category.id} className="rounded-[1.25rem] border border-[#ebe5de] bg-white p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-display text-xl font-semibold tracking-[-0.02em]">{category.name}</h3>
                    <Link to={`/products?category=${category.id}`} className="flex items-center gap-1 text-xs font-bold text-[#e42b52]">
                      Open category <ArrowRight size={14} />
                    </Link>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {items.map((product) => (
                      <Link key={product.id} to={`/products/${product.id}`} className="rounded-full bg-[#f5f1eb] px-3 py-1.5 text-xs font-semibold text-[#4b4d53] transition hover:bg-[#fff0e6] hover:text-[#df3453]">
                        {product.name}
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </Container>
      </Section>
    </>
  );
}

export function ProductDetailPage() {
  const { database } = useCatalog();
  const { segments, navigate } = useRouter();
  const productId = segments[1] ?? '';
  const product = findProduct(database, productId);
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [quantity, setQuantity] = useState('');

  if (!product) {
    return (
      <Container className="py-24">
        <EmptyState
          title="That product could not be found."
          text="It may have been renamed or deactivated in the studio dashboard."
          action={<Button variant="coral" onClick={() => navigate('/products')}>Browse all products</Button>}
        />
      </Container>
    );
  }

  const settings = database.settings;
  const category = findCategory(database, product.categoryId);
  const templates = templatesForProduct(database, product.id);
  const related = activeProducts(database)
    .filter((item) => item.categoryId === product.categoryId && item.id !== product.id)
    .slice(0, 4);
  const isDigital = product.categoryId === 'digital';

  const optionGroups = [
    { key: 'size', label: 'Size', values: product.sizes },
    { key: 'paper', label: isDigital ? 'Delivery' : 'Paper type', values: product.paperTypes },
    { key: 'finish', label: isDigital ? 'Format' : 'Finish', values: product.finishes },
  ].filter((group) => group.values.length > 0);
  const chosen = optionGroups.filter((group) => picked[group.key]).map((group) => `${group.label}: ${picked[group.key]}`);
  const qty = quantity.trim() || (product.minQuantity ? String(product.minQuantity) : '');
  if (qty) chosen.push(`Quantity: ${qty}`);
  const enquiryMessage = `Hello ${settings.studioName}, I am interested in ${product.name}.${chosen.length ? ` My preferences: ${chosen.join('; ')}.` : ''} Please share the available options and a quotation.`;

  return (
    <>
      <Container className="pt-8">
        <Breadcrumbs
          items={[
            { label: 'Home', to: '/' },
            { label: 'Products', to: '/products' },
            ...(category ? [{ label: category.name, to: `/products?category=${category.id}` }] : []),
            { label: product.name },
          ]}
        />
        <button type="button" onClick={() => navigate('/products')} className="mt-4 flex items-center gap-2 text-xs font-bold text-[#62646b] transition hover:text-[#e42b52]">
          <ArrowLeft size={15} /> Back to all products
        </button>
      </Container>

      <Section className="pt-8">
        <Container className="grid gap-12 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
            <div className="relative overflow-hidden rounded-[1.75rem] bg-[#eee8df]">
              <img src={product.image} alt={product.name} className="aspect-[1.15] w-full object-cover" />
            </div>
            <div className="mt-6 rounded-2xl border border-[#ebe5de] bg-white p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <p className="detail-label">Build your print brief</p>
                {chosen.length > 0 ? (
                  <button type="button" onClick={() => { setPicked({}); setQuantity(''); }} className="text-[11px] font-bold text-[#e42b52]">Reset</button>
                ) : null}
              </div>
              <div className="mt-5 grid gap-5 sm:grid-cols-3">
                {optionGroups.map((group) => (
                  <div key={group.key}>
                    <p className="text-[11px] font-bold text-[#3c3e43]">{group.label}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {group.values.map((value) => {
                        const active = picked[group.key] === value;
                        return (
                          <button
                            key={value}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setPicked((current) => ({ ...current, [group.key]: active ? '' : value }))}
                            className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${active ? 'border-[#e42b52] bg-[#e42b52] text-white shadow-[0_6px_14px_rgba(228,43,82,.2)]' : 'border-transparent bg-[#f5f1eb] text-[#4b4d53] hover:border-[#e42b52]/40'}`}
                          >
                            {value}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-6 flex flex-col gap-4 border-t border-[#f0ebe4] pt-5 sm:flex-row sm:items-center sm:justify-between">
                <label className="flex items-center gap-3 text-[11px] font-bold text-[#3c3e43]">
                  Quantity
                  <input
                    inputMode="numeric"
                    value={quantity}
                    onChange={(event) => setQuantity(event.target.value.replace(/[^\d]/g, '').slice(0, 7))}
                    placeholder={product.minQuantity ? `Min ${product.minQuantity}` : 'e.g. 100'}
                    className="w-28 rounded-xl border border-[#e4ddd4] bg-[#faf8f5] px-3 py-2 text-sm font-semibold outline-none focus:border-[#e42b52]"
                  />
                </label>
                <p className="text-[11px] leading-5 text-[#8b8c91]">
                  {chosen.length ? chosen.join(' · ') : 'Pick any options you like — they are added to your enquiry.'}
                </p>
              </div>
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-full bg-[#fff0e6] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#df3453]">{category?.name}</span>
              {product.featured ? <span className="rounded-full bg-[#ffaf70] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#1e2024]">Popular</span> : null}
              {product.minQuantity ? <span className="text-[11px] font-semibold text-[#8a8b90]">Minimum quantity {product.minQuantity}</span> : null}
            </div>

            <h1 className="mt-5 font-display text-4xl font-semibold leading-[1] tracking-[-0.03em] sm:text-5xl">{product.name}</h1>
            <p className="mt-5 text-base leading-7 text-[#686a70]">
              {product.description} Share your requirement and we will recommend the best format{isDigital ? '' : ', paper and finish'} for your brief.
            </p>

            {templates.length > 0 ? (
              <div className="mt-8 rounded-2xl border border-[#ebe5de] bg-[#faf8f5] p-5">
                <div className="flex items-center justify-between gap-3">
                  <p className="detail-label">Start with a template</p>
                  <span className="text-[10px] font-semibold text-[#99999e]">{templates.length} direction{templates.length === 1 ? '' : 's'}</span>
                </div>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {templates.slice(0, 2).map((template) => (
                    <TemplateCard key={template.id} template={template} productName={product.name} />
                  ))}
                </div>
                <LinkButton variant="dark" href={`/templates?product=${product.id}`} className="mt-5 w-full justify-center">
                  <Layers size={15} /> See all templates for this product
                </LinkButton>
              </div>
            ) : null}

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              {templates[0] ? (
                <LinkButton variant="coral" href={`/editor/${templates[0].id}`} className="justify-center">
                  <Sparkles size={15} /> Start Designing
                </LinkButton>
              ) : null}
              {templates[0] ? (
                <LinkButton variant="dark" href={`/templates?product=${product.id}`} className="justify-center">
                  <Layers size={15} /> Customize Design
                </LinkButton>
              ) : (
                <LinkButton variant="dark" href={`/templates?product=${product.id}`} className="justify-center">
                  <Layers size={15} /> Browse templates
                </LinkButton>
              )}
              <LinkButton variant="outline" href={whatsappLink(settings, enquiryMessage)} external className="justify-center">
                Enquire on WhatsApp <ArrowUpRight size={15} />
              </LinkButton>
            </div>

            <div className="mt-6 rounded-2xl border border-[#ebe5de] p-5">
              <p className="detail-label">What you will share</p>
              <ul className="mt-3 space-y-2 text-sm leading-6 text-[#686a70]">
                <li className="flex items-start gap-2"><Check size={15} className="mt-1 shrink-0 text-[#e42b52]" /> Your exact text — names, dates, venue or offers.</li>
                <li className="flex items-start gap-2"><Check size={15} className="mt-1 shrink-0 text-[#e42b52]" /> Your logo and photos, if you have them ready.</li>
                <li className="flex items-start gap-2"><Check size={15} className="mt-1 shrink-0 text-[#e42b52]" /> Any printing preferences you already have in mind.</li>
              </ul>
              <p className="mt-4 flex items-start gap-2 text-[11px] leading-5 text-[#99999e]">
                <MessageCircle size={14} className="mt-0.5 shrink-0" />
                No online checkout, and no fixed online price. You will review a proof and receive a personal quotation before anything is printed.
              </p>
            </div>
          </div>
        </Container>
      </Section>

      {related.length > 0 ? (
        <Section className="bg-[#f5f1eb] pt-16">
          <Container>
            <div className="flex items-end justify-between gap-4">
              <h2 className="font-display text-3xl font-semibold tracking-[-0.03em]">More in {categoryName(database, product.categoryId)}</h2>
              <Link to={`/products?category=${product.categoryId}`} className="text-xs font-bold text-[#e42b52]">View category</Link>
            </div>
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((item) => <ProductCard key={item.id} product={item} category={category} />)}
            </div>
          </Container>
        </Section>
      ) : null}
    </>
  );
}

import { ArrowUpRight, Layers, PenTool } from 'lucide-react';
import { Link } from '@/lib/router';
import { Badge } from '@/components/ui';
import type { Category, DesignTemplate, Product } from '@/lib/types';

/** Product and template cards share the same hover language across every browsing page. */

export function ProductCard({ product, category }: { product: Product; category?: Category }) {
  return (
    <Link to={`/products/${product.id}`} className="group card-3d block text-left">
      <div className="relative aspect-[1.03] overflow-hidden rounded-[1.25rem] bg-[#eee8df]">
        <img
          src={product.image}
          alt={product.name}
          loading="lazy"
          className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#111316]/75 via-transparent to-transparent" />
        {product.featured ? (
          <span className="absolute left-4 top-4 rounded-full bg-[#ffaf70] px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.14em] text-[#1e2024]">
            Popular
          </span>
        ) : null}
        <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-3">
          <span className="max-w-[78%] font-display text-lg font-semibold leading-tight tracking-[-0.03em] text-white">
            {product.name}
          </span>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#1e2024] transition group-hover:bg-[#ffaf70]">
            <ArrowUpRight size={16} />
          </span>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="text-xs font-semibold text-[#8a8b90]">{category?.shortName ?? 'Design & print'}</p>
        {product.minQuantity ? (
          <p className="text-xs font-semibold text-[#8a8b90]">Min. order {product.minQuantity}</p>
        ) : null}
      </div>
      <span className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-[#e42b52]">
        See details &amp; templates <ArrowUpRight size={13} />
      </span>
    </Link>
  );
}

export function TemplateCard({ template, productName }: { template: DesignTemplate; productName?: string }) {
  const editableCount = template.elements.filter((element) => element.editable).length;
  return (
    <div className="group card-3d flex flex-col text-left">
      <Link to={`/templates/${template.id}`} className="block">
        <div className="relative aspect-[0.86] overflow-hidden rounded-[1.25rem] bg-[#eee8df]">
          <img
            src={template.previewImage}
            alt={template.name}
            loading="lazy"
            className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1e2024]/75 via-transparent to-transparent" />
          <div className="absolute bottom-4 left-4 right-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#ffbe82]">{productName ?? 'Template'}</p>
            <p className="mt-1 font-display text-lg font-semibold tracking-[-0.03em] text-white">{template.name}</p>
          </div>
          <span className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.12em] text-[#1e2024]">
            <Layers size={11} /> {editableCount} editable
          </span>
        </div>
        <p className="mt-3 text-[11px] font-semibold text-[#8a8b90]">{template.style}</p>
      </Link>
      {template.status === 'active' ? (
        <Link
          to={`/editor/${template.id}`}
          className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-[#1e2024] bg-[#1e2024] px-4 py-2.5 text-[11px] font-bold text-white transition hover:border-[#e42b52] hover:bg-[#e42b52]"
        >
          <PenTool size={13} /> Customize Your Design
        </Link>
      ) : null}
    </div>
  );
}

export function CategoryCard({ category, count }: { category: Category; count: number }) {
  return (
    <Link
      to={`/products?category=${category.id}`}
      className="group relative flex flex-col justify-between overflow-hidden rounded-[1.25rem] border border-[#ebe5de] bg-white p-6 transition hover:-translate-y-1 hover:border-[#e42b52]/40 hover:shadow-[0_18px_40px_rgba(42,31,24,0.08)]"
    >
      <span className="absolute inset-x-0 top-0 h-1 origin-left scale-x-0 bg-gradient-to-r from-[#e42b52] to-[#ffaf70] transition-transform duration-300 group-hover:scale-x-100" />
      <div>
        <div className="flex items-center justify-between gap-3">
          <Badge tone="coral">{count} services</Badge>
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#f5f1eb] text-[#1e2024] transition group-hover:bg-[#ffaf70]">
            <ArrowUpRight size={16} />
          </span>
        </div>
        <h3 className="mt-6 font-display text-xl font-semibold leading-tight tracking-[-0.02em]">{category.name}</h3>
        <p className="mt-3 text-sm leading-6 text-[#777981]">{category.description}</p>
      </div>
      <span className="mt-6 flex items-center gap-2 text-xs font-bold text-[#e42b52]">Browse category</span>
    </Link>
  );
}

/**
 * Large image tile for the category list: the first product's picture fills the tile, with the category
 * name and product count over a dark gradient. Falls back to a brand gradient when a category is empty.
 */
export function CategoryTile({ category, count, image }: { category: Category; count: number; image?: string }) {
  return (
    <Link
      to={`/products?category=${category.id}`}
      className="group relative block aspect-[16/9] overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-[#e42b52] via-[#ff6a4d] to-[#ffaf70] shadow-[0_10px_30px_rgba(42,31,24,0.08)] sm:aspect-[2/1] lg:aspect-[16/9]"
    >
      {image ? (
        <img src={image} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105" />
      ) : null}
      <div className="absolute inset-0 bg-gradient-to-t from-[#1e2024]/95 via-[#1e2024]/60 via-45% to-[#1e2024]/5" />
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 sm:p-6">
        <div className="min-w-0">
          <h3 className="font-display text-2xl font-semibold leading-tight tracking-[-0.02em] text-white">{category.name}</h3>
          <p className="mt-1 text-sm font-medium text-white/80">{count} {count === 1 ? 'Product' : 'Products'}</p>
        </div>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#1e2024] transition group-hover:bg-[#ffaf70]">
          <ArrowUpRight size={17} />
        </span>
      </div>
    </Link>
  );
}

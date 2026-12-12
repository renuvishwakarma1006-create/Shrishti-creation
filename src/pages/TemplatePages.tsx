import { ArrowLeft, ArrowUpRight, Layers, PenTool, Ruler, ShieldCheck, Sparkles } from 'lucide-react';
import { Link, useRouter } from '@/lib/router';
import {
  activeCategories,
  activeTemplates,
  findProduct,
  findTemplate,
  templatesForProduct,
  useCatalog,
} from '@/lib/store';
import { Container, EmptyState, Eyebrow, LinkButton, Section, StateMessage, Button, StepGuide } from '@/components/ui';
import { TemplateCard } from '@/components/cards';
import { whatsappLink } from '@/lib/whatsapp';

export function TemplatesPage() {
  const { database } = useCatalog();
  const { query, navigate } = useRouter();
  const productId = query.get('product');
  const categoryId = query.get('category');
  const settings = database.settings;

  let templates = activeTemplates(database);
  if (productId) templates = templates.filter((template) => template.productId === productId);
  else if (categoryId) templates = templates.filter((template) => template.categoryId === categoryId);

  const focusProduct = productId ? findProduct(database, productId) : undefined;
  const categories = activeCategories(database).filter((category) =>
    database.templates.some((template) => template.categoryId === category.id && template.status === 'active'),
  );

  return (
    <>
      <Section className="pb-10 pt-12 sm:pt-16">
        <Container>
          <Eyebrow>Browse templates</Eyebrow>
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <h1 className="max-w-3xl font-display text-4xl font-semibold leading-[0.98] tracking-[-0.03em] sm:text-5xl lg:text-6xl">
              Ready-made directions.<br /><em className="font-serif font-normal text-[#e42b52]">Made editable.</em>
            </h1>
            <p className="max-w-sm text-sm leading-6 text-[#686a70]">
              Each template locks the designer&apos;s artwork and unlocks only the details meant to be yours. Open one in
              the editor to see exactly what you can change.
            </p>
          </div>
        </Container>
      </Section>

      <Container className="pb-8">
        <StepGuide current={2} />

        {focusProduct ? (
          <StateMessage>
            Showing templates for <strong>{focusProduct.name}</strong>.{' '}
            <button type="button" className="font-bold underline underline-offset-4" onClick={() => navigate('/templates')}>
              Clear filter
            </button>
          </StateMessage>
        ) : (
          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
            <button
              type="button"
              onClick={() => navigate('/templates')}
              className={`whitespace-nowrap rounded-full border px-4 py-2.5 text-xs font-bold transition ${!categoryId ? 'border-[#1e2024] bg-[#1e2024] text-white' : 'border-[#e4ddd4] text-[#62646b] hover:border-[#e42b52] hover:text-[#e42b52]'}`}
            >
              All templates
            </button>
            {categories.map((category) => (
              <button
                key={category.id}
                type="button"
                onClick={() => navigate(`/templates?category=${category.id}`)}
                className={`whitespace-nowrap rounded-full border px-4 py-2.5 text-xs font-bold transition ${categoryId === category.id ? 'border-[#1e2024] bg-[#1e2024] text-white' : 'border-[#e4ddd4] text-[#62646b] hover:border-[#e42b52] hover:text-[#e42b52]'}`}
              >
                {category.name}
              </button>
            ))}
          </div>
        )}
      </Container>

      <Container className="pb-20">
        {templates.length === 0 ? (
          <EmptyState
            title="No templates here yet."
            text="The studio is still adding directions for this category. Tell us your brief on WhatsApp and we will design one for you."
            action={<LinkButton variant="coral" href={whatsappLink(settings, 'Hello, I would like a design for a product that does not have a template yet.')} external>Request a custom design</LinkButton>}
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {templates.map((template) => (
              <TemplateCard key={template.id} template={template} productName={database.products.find((p) => p.id === template.productId)?.name} />
            ))}
          </div>
        )}
      </Container>

      <Section className="bg-[#1e2024] text-white">
        <Container className="grid gap-8 lg:grid-cols-3">
          {[
            { icon: ShieldCheck, title: 'Master artwork stays intact', text: 'Locked elements can never be moved, recoloured or deleted, so the composition always looks right.' },
            { icon: PenTool, title: 'You change only your details', text: 'Names, dates, venue, offers, contact details, your logo and photos — exactly the fields the designer unlocked.' },
            { icon: Sparkles, title: 'Export and enquire', text: 'Save your version, generate a preview link, and send it with your printing requirements in one WhatsApp message.' },
          ].map((item) => (
            <div key={item.title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
              <item.icon size={20} className="text-[#ffaf70]" />
              <h3 className="mt-5 font-display text-xl font-semibold tracking-[-0.02em]">{item.title}</h3>
              <p className="mt-3 text-sm leading-6 text-white/55">{item.text}</p>
            </div>
          ))}
        </Container>
      </Section>
    </>
  );
}

export function TemplateDetailPage() {
  const { database } = useCatalog();
  const { segments, navigate } = useRouter();
  const templateId = segments[1] ?? '';
  const template = findTemplate(database, templateId);

  if (!template) {
    return (
      <Container className="py-24">
        <EmptyState
          title="That template could not be found."
          text="It may have been deactivated in the studio dashboard."
          action={<Button variant="coral" onClick={() => navigate('/templates')}>Browse all templates</Button>}
        />
      </Container>
    );
  }

  const settings = database.settings;
  const product = findProduct(database, template.productId);
  const editable = template.elements.filter((element) => element.editable);
  const siblings = templatesForProduct(database, template.productId).filter((item) => item.id !== template.id);

  return (
    <>
      <Container className="pt-8">
        <button type="button" onClick={() => navigate('/templates')} className="flex items-center gap-2 text-xs font-bold text-[#62646b] transition hover:text-[#e42b52]">
          <ArrowLeft size={15} /> Back to templates
        </button>
      </Container>

      <Section className="pt-8">
        <Container className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr]">
          <div>
            <div className="overflow-hidden rounded-[1.75rem] bg-[#eee8df] shadow-[0_24px_60px_rgba(42,31,24,0.12)]">
              <img src={template.previewImage} alt={template.name} className="w-full object-cover" />
            </div>
            <div className="mt-5 grid grid-cols-2 gap-4">
              <div className="rounded-2xl border border-[#ebe5de] bg-white p-4">
                <p className="detail-label flex items-center gap-1"><Ruler size={12} /> Print size</p>
                <p className="mt-2 text-sm font-bold">{template.printWidthMm} × {template.printHeightMm} mm</p>
                <p className="mt-1 text-[11px] text-[#99999e]">Safety bleed {template.bleedMm} mm</p>
              </div>
              <div className="rounded-2xl border border-[#ebe5de] bg-white p-4">
                <p className="detail-label">Canvas</p>
                <p className="mt-2 text-sm font-bold">{template.canvasWidth} × {template.canvasHeight} px</p>
                <p className="mt-1 text-[11px] text-[#99999e]">{template.fonts.length} fonts available</p>
              </div>
            </div>
          </div>

          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#e42b52]">Template preview</p>
            <h1 className="mt-4 font-display text-4xl font-semibold leading-[1] tracking-[-0.03em] sm:text-5xl">{template.name}</h1>
            <p className="mt-3 text-sm text-[#777981]">{template.style}{product ? ` · for ${product.name}` : ''}</p>

            <div className="mt-8 rounded-2xl bg-[#f5f1eb] p-5">
              <p className="detail-label">What you can change</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {editable.length === 0 ? (
                  <span className="text-xs font-semibold text-[#8a8b90]">This template is fully locked. Ask us for changes on WhatsApp.</span>
                ) : (
                  editable.map((element) => (
                    <span key={element.id} className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#4b4d53]">
                      <Layers size={12} className="text-[#e42b52]" /> {element.label}
                    </span>
                  ))
                )}
              </div>
            </div>

            <div className="mt-5 rounded-2xl border border-[#ebe5de] p-5">
              <p className="detail-label">What stays locked</p>
              <p className="mt-3 text-sm leading-6 text-[#686a70]">
                Backgrounds, framing, master headline artwork and studio branding are locked by the designer. This keeps
                your finished piece looking intentional — even after you personalise it.
              </p>
            </div>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <LinkButton variant="coral" href={`#/editor/${template.id}`} className="justify-center">
                <PenTool size={15} /> Customize Your Design
              </LinkButton>
              <LinkButton variant="dark" href={`#/editor/${template.id}`} className="justify-center">
                <Sparkles size={15} /> Open in Editor
              </LinkButton>
              <LinkButton variant="outline" href={whatsappLink(settings, `Hello ${settings.studioName}, I would like to use the "${template.name}" template for my project.`)} external className="justify-center">
                Use this direction <ArrowUpRight size={15} />
              </LinkButton>
            </div>
            <p className="mt-5 text-[11px] leading-5 text-[#99999e]">
              This is a design direction, not a final print file. After you customise it, we prepare a proper proof for
              your approval.
            </p>
          </div>
        </Container>
      </Section>

      {siblings.length > 0 ? (
        <Section className="bg-[#f5f1eb] pt-16">
          <Container>
            <div className="flex items-end justify-between gap-4">
              <h2 className="font-display text-3xl font-semibold tracking-[-0.03em]">More directions{product ? ` for ${product.name}` : ''}</h2>
              {product ? <Link to={`/products/${product.id}`} className="text-xs font-bold text-[#e42b52]">Back to product</Link> : null}
            </div>
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {siblings.map((sibling) => <TemplateCard key={sibling.id} template={sibling} productName={product?.name} />)}
            </div>
          </Container>
        </Section>
      ) : null}
    </>
  );
}

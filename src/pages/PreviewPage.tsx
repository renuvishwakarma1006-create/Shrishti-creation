import { ArrowUpRight, Check, Clock, Eye, Layers, MessageCircle, ShieldCheck } from 'lucide-react';
import { LinkButton, Container, Section } from '@/components/ui';
import { SharedProjectStatus } from '@/components/SharedProjectStatus';
import { Link } from '@/lib/router';
import { findProduct, findTemplate, useCatalog } from '@/lib/store';
import { useSharedProject } from '@/lib/useSharedProject';
import { usePreviewSrc } from '@/lib/usePreviewSrc';
import { whatsappLink } from '@/lib/whatsapp';
import type { DesignProject } from '@/lib/types';

/**
 * Read-only shared preview. This is the secure link a customer sends to the studio: it shows the
 * saved design, the printing choices and the notes, without exposing any editing controls.
 */
export default function PreviewPage({ token }: { token: string }) {
  const { database } = useCatalog();
  // Resolves the design from memory, or by share token from Supabase on refresh / another device.
  const shared = useSharedProject(token);

  if (shared.status !== 'ready') {
    return <SharedProjectStatus state={shared} retry={shared.retry} kind="preview" />;
  }

  const project = shared.project;
  const settings = database.settings;
  const product = findProduct(database, project.productId);
  const template = findTemplate(database, project.templateId);

  const options = (product?.printOptions ?? [])
    .map((group) => ({ label: group.label, value: project.printSelection[group.id] ?? '' }))
    .filter((option) => option.value.trim().length > 0);

  const created = new Date(project.createdAt);
  const updated = new Date(project.updatedAt);

  return (
    <>
      <Container className="pt-8">
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold uppercase tracking-[0.2em] text-[#e42b52]">
          <span className="flex items-center gap-1.5"><Eye size={14} /> Shared design preview</span>
        </div>
      </Container>

      <Section className="pt-8">
        <Container className="grid gap-12 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
            <div className="overflow-hidden rounded-[1.75rem] border border-[#ebe5de] bg-[#f5f1eb] p-4">
              <PreviewImage project={project} />
            </div>
            <p className="mt-4 flex items-start gap-2 text-[11px] leading-5 text-[#99999e]">
              <ShieldCheck size={14} className="mt-0.5 shrink-0 text-[#e42b52]" />
              This screen preview is for approval only. The studio prepares a proper print-ready file at the correct
              size, with bleed and safe area, before printing.
            </p>
          </div>

          <div>
            <h1 className="font-display text-4xl font-semibold leading-[1] tracking-[-0.03em] sm:text-5xl">
              {template?.name ?? 'Custom design'}
            </h1>
            <p className="mt-3 text-sm text-[#777981]">
              for {product?.name ?? 'your project'}
              {project.customerName ? ` · prepared by ${project.customerName}` : ''}
            </p>

            <div className="mt-6 flex flex-wrap gap-3 text-[11px] font-semibold text-[#8a8b90]">
              <span className="rounded-full bg-[#f5f1eb] px-3 py-1.5">Created {created.toLocaleDateString()}</span>
              <span className="rounded-full bg-[#f5f1eb] px-3 py-1.5">Updated {updated.toLocaleString()}</span>
              <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 ${project.status === 'ready' ? 'bg-[#e7f7ee] text-[#1f8a52]' : 'bg-[#f1efeb] text-[#8a8b90]'}`}>
                <Clock size={12} /> {project.status === 'ready' ? 'Enquiry sent' : 'Draft'}
              </span>
            </div>

            <div className="mt-8 rounded-2xl border border-[#ebe5de] p-5">
              <p className="detail-label flex items-center gap-1.5"><Layers size={12} /> Chosen printing options</p>
              {options.length === 0 ? (
                <p className="mt-3 text-sm text-[#8a8b90]">No printing options were selected yet.</p>
              ) : (
                <dl className="mt-4 divide-y divide-[#f0ece6]">
                  {options.map((option) => (
                    <div key={option.label} className="flex items-start justify-between gap-4 py-2.5">
                      <dt className="text-sm text-[#8a8b90]">{option.label}</dt>
                      <dd className="max-w-[60%] text-right text-sm font-semibold text-[#2b2d32]">{option.value}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>

            {project.notes.trim() ? (
              <div className="mt-5 rounded-2xl border border-[#ebe5de] bg-[#faf8f5] p-5">
                <p className="detail-label">Additional instructions</p>
                <p className="mt-3 whitespace-pre-line text-sm leading-6 text-[#4b4d53]">{project.notes}</p>
              </div>
            ) : null}

            <ul className="mt-6 space-y-2 text-xs leading-6 text-[#777981]">
              <li className="flex items-start gap-2"><Check size={14} className="mt-1 shrink-0 text-[#e42b52]" /> You can reopen and keep editing this design any time.</li>
              <li className="flex items-start gap-2"><Check size={14} className="mt-1 shrink-0 text-[#e42b52]" /> The studio master template is never changed — only your copy.</li>
            </ul>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <LinkButton variant="coral" href={whatsappLink(settings, `Hello ${settings.studioName}, I am looking at this design preview: ${window.location.href}`)} external className="justify-center">
                <MessageCircle size={16} /> Discuss on WhatsApp
              </LinkButton>
              <Link to={`/editor/${project.templateId}`} className="button-outline justify-center">
                Open in editor <ArrowUpRight size={15} />
              </Link>
            </div>
          </div>
        </Container>
      </Section>
    </>
  );
}

/** The design image; resolves a stored Storage reference to a fresh signed URL when needed. */
function PreviewImage({ project }: { project: DesignProject }) {
  const src = usePreviewSrc(project);
  if (!src) return <p className="py-24 text-center text-sm text-[#8a8b90]">Preview image loading…</p>;
  return (
    <img
      src={src}
      alt="Customised design preview"
      className="mx-auto max-h-[640px] w-auto rounded-xl bg-white shadow-[0_20px_60px_rgba(42,31,24,0.16)]"
    />
  );
}

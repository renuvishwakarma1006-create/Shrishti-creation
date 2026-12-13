import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, Check, Eye, MessageCircle, Printer, Send, ShieldCheck } from 'lucide-react';
import { Link, useRouter } from '@/lib/router';
import { findProduct, findTemplate, randomId, useCatalog } from '@/lib/store';
import { useAuth } from '@/lib/auth';
import { useSharedProject } from '@/lib/useSharedProject';
import { usePreviewSrc } from '@/lib/usePreviewSrc';
import { SharedProjectStatus } from '@/components/SharedProjectStatus';
import { Button, Container, EmptyState, Field, LinkButton, Section, Select, StateMessage, TextArea, TextInput } from '@/components/ui';
import { buildEnquiryMessage, whatsappLink } from '@/lib/whatsapp';
import type { DesignProject, Enquiry, PrintOptionGroup, PrintSelection, Product } from '@/lib/types';
import type { EnquiryAck } from '@/lib/catalogService';

/**
 * Printing requirements + WhatsApp enquiry.
 *
 * This is where the customer's saved design turns into a real enquiry: the project is finalised,
 * a shareable preview link is prepared, an enquiry row is recorded for the studio, and WhatsApp is
 * opened with everything pre-filled. Nothing is ever sent automatically — the customer presses send.
 */

function defaultSelection(product?: Product): PrintSelection {
  const selection: PrintSelection = {};
  product?.printOptions.forEach((group) => {
    selection[group.id] = group.defaultValue ?? group.choices?.[0] ?? '';
  });
  return selection;
}

export default function EnquiryPage({ token }: { token: string }) {
  // Resolves the design from memory, or by share token from Supabase on refresh / another device.
  const shared = useSharedProject(token);

  if (shared.status !== 'ready') {
    return <SharedProjectStatus state={shared} retry={shared.retry} kind="enquiry" />;
  }

  // Keyed on the project so the form's initial values are taken from the loaded design.
  return <EnquiryForm key={shared.project.id} project={shared.project} />;
}

function EnquiryForm({ project }: { project: DesignProject }) {
  const { database, updateProjectFields, submitEnquiry } = useCatalog();
  const previewSrc = usePreviewSrc(project);
  const { navigate } = useRouter();

  const product = findProduct(database, project.productId);
  const template = findTemplate(database, project.templateId);

  const [customerName, setCustomerName] = useState(project.customerName);
  const [phone, setPhone] = useState('');
  const account = useAuth();
  // A signed-in customer's saved name and phone fill the empty fields once; anything already typed is kept.
  useEffect(() => {
    if (!account.user) return;
    setCustomerName((current) => current || account.displayName);
    setPhone((current) => current || account.phone);
  }, [account.user, account.displayName, account.phone]);
  // Hidden anti-spam field: people never see or fill it, bots usually do (checked by submit-enquiry).
  const [website, setWebsite] = useState('');
  const [notes, setNotes] = useState(project.notes);
  const [selection, setSelection] = useState<PrintSelection>(() => ({
    ...defaultSelection(product),
    ...project.printSelection,
  }));
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [ack, setAck] = useState<'idle' | 'sending' | 'sent' | 'manual'>('idle');
  // Guards against duplicate submissions when the button is clicked again mid-flight.
  const submittingRef = useRef(false);

  if (!template) {
    return (
      <Container className="py-24">
        <EmptyState
          title="The template for this design is no longer available."
          text="Your saved design was found, but its template has been removed or deactivated by the studio. Please contact the studio on WhatsApp, or start a new design from a template."
          action={<Button variant="coral" onClick={() => navigate('/templates')}>Browse templates</Button>}
        />
      </Container>
    );
  }

  const settings = database.settings;
  const previewPath = `/preview/${project.shareToken}`;
  const chosenOptions = (product?.printOptions ?? [])
    .map((group) => ({ label: group.label, value: (selection[group.id] ?? '').trim() }))
    .filter((option) => option.value.length > 0);
  const quantityGroup = product?.printOptions.find((group) => group.kind === 'quantity');

  const setOption = (id: string, value: string) => setSelection((current) => ({ ...current, [id]: value }));

  // The in-app preview link is always available, so the WhatsApp message can be built synchronously
  // and rendered as the anchor's href. This lets the browser open it from a normal user click.
  const previewUrl = `${window.location.origin}${window.location.pathname}${previewPath}`;
  const whatsappHref = whatsappLink(
    settings,
    buildEnquiryMessage({
      studioName: settings.studioName,
      productName: product?.name ?? 'Custom design',
      templateName: template.name,
      customerName,
      printOptions: chosenOptions,
      previewUrl,
      notes,
    }),
  );

  /** Saves the enquiry for the studio. Returns true when the row was stored. */
  const recordEnquiry = async (): Promise<boolean> => {
    const now = new Date().toISOString();

    // Send ONLY the fields this form edits. The stored document and preview image are never resent,
    // so opening an old link on another device can never overwrite them.
    try {
      await updateProjectFields(project, {
        customerName: customerName.trim(),
        notes: notes.trim(),
        printSelection: selection,
        status: 'ready',
      });
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? `We could not save your design details: ${saveError.message}`
          : 'We could not save your design details. Please try again.',
      );
      return false;
    }

    // The enquiry links to the in-app preview page, which always shows a fresh image.
    const storedPreviewUrl = previewUrl;

    const enquiry: Enquiry = {
      id: randomId(),
      createdAt: now,
      projectId: project.id,
      shareToken: project.shareToken,
      customerName: customerName.trim(),
      customerPhone: phone.trim(),
      productId: project.productId,
      productName: product?.name ?? 'Custom design',
      templateName: template.name,
      quantity: quantityGroup ? selection[quantityGroup.id] ?? '' : '',
      printOptions: chosenOptions,
      notes: notes.trim(),
      previewUrl: storedPreviewUrl,
      channel: 'whatsapp',
      status: 'new',
    };

    // Deliberately awaited WITHOUT a swallowing wrapper: if Supabase rejects the insert, the exact
    // error is surfaced to the customer instead of being hidden in the provider's global state.
    let enquiryAck: EnquiryAck = 'manual';
    try {
      enquiryAck = await submitEnquiry(enquiry, website);
    } catch (submitError) {
      // The message is written for the customer (server refusal or the retry text), so show it as is.
      setError(submitError instanceof Error ? submitError.message : 'We could not save your enquiry. Please try again.');
      return false;
    }

    // The server sends the automatic WhatsApp acknowledgement itself (when the studio's WhatsApp Cloud API is
    // connected) and reports the outcome. Otherwise the studio answers personally.
    setAck(phone.trim() && enquiryAck === 'sent' ? 'sent' : 'manual');
    return true;
  };

  /**
   * Saves the enquiry first, then reveals the success panel from which the customer continues to
   * WhatsApp. The WhatsApp link there is a real user click, so the browser never blocks or aborts
   * it — and nothing is sent until the customer presses send inside WhatsApp.
   */
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current) return; // ignore repeated clicks while a save is in flight
    const missing = (product?.printOptions ?? []).find(
      (group) => group.required && !(selection[group.id] ?? '').trim(),
    );
    if (missing) {
      setError(`Please answer “${missing.label}” before continuing.`);
      return;
    }
    setError('');
    submittingRef.current = true;
    setSubmitting(true);
    try {
      if (await recordEnquiry()) setSent(true);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <>
      <Container className="pt-8">
        <Link to={`/templates/${template.id}`} className="flex items-center gap-2 text-xs font-bold text-[#62646b] transition hover:text-[#e42b52]">
          <ArrowLeft size={15} /> Back to the template
        </Link>
      </Container>

      <Section className="pt-8">
        <Container className="grid gap-12 lg:grid-cols-[1.05fr_0.95fr]">
          {/* ------------------------------------------------ preview + summary */}
          <div>
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-[#e42b52]">
              <Printer size={14} /> Step 2 of 3 · Printing details
            </div>
            <h1 className="mt-4 font-display text-4xl font-semibold leading-[1] tracking-[-0.03em] sm:text-5xl">
              Your design is ready.<br /><em className="font-serif font-normal text-[#e42b52]">Tell us how to print it.</em>
            </h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-[#686a70]">
              Choose the options below, then continue on WhatsApp. Your saved design and a preview link are included in
              the message — you press send yourself.
            </p>

            <div className="mt-8 overflow-hidden rounded-[1.5rem] border border-[#ebe5de] bg-[#f5f1eb] p-4">
              {previewSrc ? <img src={previewSrc} alt="Your customised design" className="mx-auto max-h-[520px] w-auto rounded-xl bg-white shadow-[0_18px_50px_rgba(42,31,24,0.14)]" /> : null}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#ebe5de] bg-white p-4">
              <div>
                <p className="detail-label">Saved design</p>
                <p className="mt-1 text-sm font-bold">{template.name}</p>
                <p className="text-[11px] text-[#8a8b90]">for {product?.name ?? 'Custom design'}</p>
              </div>
              <LinkButton variant="outline" href={previewPath} external className="justify-center">
                <Eye size={15} /> Open preview link
              </LinkButton>
            </div>
          </div>

          {/* ------------------------------------------------ form */}
          <div className="rounded-[1.5rem] border border-[#ebe5de] bg-white p-6 sm:p-8">
            {sent ? (
              <div className="space-y-5">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#e7f7ee] text-[#1f8a52]"><Check size={18} /></span>
                  <div>
                    <h2 className="font-display text-2xl font-semibold tracking-[-0.02em]">Enquiry received</h2>
                    <p className="text-xs text-[#8a8b90]">
                      {ack === 'sending' ? 'Preparing your acknowledgement…' : 'Your enquiry has been saved for the studio.'}
                    </p>
                  </div>
                </div>
                {ack === 'sent' ? (
                  <StateMessage tone="success">
                    Thank you{customerName.trim() ? `, ${customerName.trim()}` : ''}! An automatic acknowledgement has been
                    sent to your WhatsApp. Our studio will reply personally with your quotation shortly.
                  </StateMessage>
                ) : ack === 'sending' ? (
                  <StateMessage>
                    Your enquiry has been recorded for the studio. Sending your automatic acknowledgement reply now…
                  </StateMessage>
                ) : (
                  <StateMessage tone="success">
                    Your enquiry has been recorded for the studio — they will reply on WhatsApp shortly. Nothing is sent
                    until you press send inside WhatsApp.
                  </StateMessage>
                )}
                <div className="flex flex-col gap-3 sm:flex-row">
                  <LinkButton variant="whatsapp" href={whatsappHref} external className="flex-1 justify-center">
                    <MessageCircle size={16} /> Continue on WhatsApp
                  </LinkButton>
                  <LinkButton variant="outline" href={previewPath} external className="flex-1 justify-center">
                    <Eye size={15} /> View preview
                  </LinkButton>
                </div>
                <p className="text-[11px] leading-5 text-[#99999e]">
                  Your enquiry is saved. Tap “Continue on WhatsApp” to send it with your design details and preview link —
                  nothing is sent until you press send inside WhatsApp. The studio keeps your saved design so you can pick
                  it up again any time.
                </p>
              </div>
            ) : (
              <>
                <h2 className="font-display text-2xl font-semibold tracking-[-0.02em]">Printing details</h2>
                <p className="mt-2 text-xs leading-5 text-[#8a8b90]">
                  Only the options the studio configured for this product are shown. No prices are calculated here — the
                  studio confirms your quotation personally.
                </p>

                <form className="mt-6 space-y-5" onSubmit={handleSubmit}>
                  <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, overflow: 'hidden' }}>
                    <label>
                      Website
                      <input type="text" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} />
                    </label>
                  </div>
                  {(product?.printOptions ?? []).map((group) => (
                    <PrintOptionField key={group.id} group={group} value={selection[group.id] ?? ''} onChange={(value) => setOption(group.id, value)} />
                  ))}

                  {(product?.printOptions ?? []).length === 0 ? (
                    <StateMessage>This product has no printing questions yet — add your requirement in the notes below.</StateMessage>
                  ) : null}

                  <Field label="Your name">
                    <TextInput value={customerName} onChange={(event) => setCustomerName(event.target.value)} placeholder="e.g. Ramesh Sharma" />
                  </Field>
                  <Field label="Phone number" hint="So the studio can reach you about your quotation.">
                    <TextInput value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="10-digit mobile number" inputMode="tel" />
                  </Field>
                  <Field label="Additional instructions" hint="Anything else about paper, finishing, deadline or delivery.">
                    <TextArea rows={4} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="e.g. Match the gold foil on my sample card, needed before 20 December" />
                  </Field>

                  {error ? <StateMessage tone="error">{error}</StateMessage> : null}

                  <Button
                    type="submit"
                    variant="whatsapp"
                    disabled={submitting}
                    className="w-full justify-center disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting ? (
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    ) : (
                      <Send size={16} />
                    )}
                    {submitting ? 'Submitting your enquiry…' : 'Submit Enquiry'}
                  </Button>

                  <p className="flex items-start gap-2 text-[11px] leading-5 text-[#99999e]">
                    <ShieldCheck size={14} className="mt-0.5 shrink-0 text-[#e42b52]" />
                    Your design is stored as your own copy. The studio's master template is never changed, and your
                    preview link is only shared through the message you send.
                  </p>
                </form>
              </>
            )}
          </div>
        </Container>
      </Section>
    </>
  );
}

function PrintOptionField({ group, value, onChange }: { group: PrintOptionGroup; value: string; onChange: (value: string) => void }) {
  const label = `${group.label}${group.required ? '' : ' (optional)'}`;

  if (group.kind === 'choice') {
    return (
      <Field label={label}>
        <Select value={value} onChange={(event) => onChange(event.target.value)}>
          {!group.required ? <option value="">No preference</option> : null}
          {(group.choices ?? []).map((choice) => (
            <option key={choice} value={choice}>{choice}</option>
          ))}
        </Select>
      </Field>
    );
  }

  if (group.kind === 'quantity') {
    return (
      <Field label={label} hint={group.unit ? `In ${group.unit}` : undefined}>
        <TextInput
          value={value}
          onChange={(event) => onChange(event.target.value.replace(/[^\d]/g, ''))}
          placeholder={group.placeholder ?? 'e.g. 100'}
          inputMode="numeric"
        />
      </Field>
    );
  }

  return (
    <Field label={label}>
      <TextInput value={value} onChange={(event) => onChange(event.target.value)} placeholder={group.placeholder ?? 'Type your answer'} />
    </Field>
  );
}

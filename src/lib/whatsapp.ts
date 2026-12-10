import type { WebsiteSettings } from '@/lib/types';

/**
 * WhatsApp helpers. Nothing is ever sent automatically — every link simply opens WhatsApp with
 * the message pre-filled for the customer to review and press send themselves.
 *
 * `whatsappNumber` is stored in international format without the leading `+` (e.g. 918435307499),
 * which is what the wa.me deep link expects.
 */

export function whatsappLink(settings: WebsiteSettings, message?: string): string {
  const base = `https://wa.me/${settings.whatsappNumber.replace(/[^\d]/g, '')}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export function telLink(settings: WebsiteSettings): string {
  return `tel:${settings.phone.replace(/[^\d+]/g, '')}`;
}

export function mailLink(settings: WebsiteSettings, subject?: string): string {
  return `mailto:${settings.email}${subject ? `?subject=${encodeURIComponent(subject)}` : ''}`;
}

export type EnquiryMessageInput = {
  studioName: string;
  productName: string;
  templateName: string;
  customerName: string;
  printOptions: { label: string; value: string }[];
  previewUrl: string;
  notes: string;
};

/** Builds the pre-filled WhatsApp enquiry message shown to the studio. */
export function buildEnquiryMessage(input: EnquiryMessageInput): string {
  const lines: string[] = [];
  lines.push(`Hello ${input.studioName},`);
  lines.push('');
  lines.push(`I have customised a design and would like a quotation.`);
  lines.push('');
  lines.push(`• Product: ${input.productName}`);
  lines.push(`• Template: ${input.templateName}`);
  if (input.customerName.trim()) lines.push(`• My name: ${input.customerName.trim()}`);
  if (input.printOptions.length) {
    lines.push('');
    lines.push('Printing details:');
    input.printOptions.forEach((option) => lines.push(`• ${option.label}: ${option.value}`));
  }
  if (input.notes.trim()) {
    lines.push('');
    lines.push(`Notes: ${input.notes.trim()}`);
  }
  if (input.previewUrl) {
    lines.push('');
    lines.push(`Design preview: ${input.previewUrl}`);
  }
  lines.push('');
  lines.push('Please review my design and share the quotation. Thank you.');
  return lines.join('\n');
}

/** Studio WhatsApp number, international format without the plus (same number as the website settings). */
export const STUDIO_WHATSAPP = '918435307499';
export const STUDIO_NAME = 'Shrishti Creation Point';

export type EnquiryInput = { designTitle?: string; customerName?: string; note?: string };

const clean = (value: string | undefined, max: number): string => (value ?? '').replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

/** The message the customer sees in WhatsApp before pressing send. */
export function buildMessage(input: EnquiryInput, studioName = STUDIO_NAME): string {
  const title = clean(input.designTitle, 120);
  const name = clean(input.customerName, 80);
  const note = clean(input.note, 400);
  return [
    `Hello ${studioName}, I have finished my design${title ? ` "${title}"` : ''} in Canva${name ? ` (name: ${name})` : ''}.`,
    note ? `Details: ${note}.` : '',
    'I will share the Canva link with you here. Please check it and tell me the price and next step.',
  ].filter(Boolean).join(' ');
}

/** wa.me link that opens the studio chat with the message ready. Nothing is sent until the customer presses send. */
export function buildWhatsAppUrl(input: EnquiryInput, number = STUDIO_WHATSAPP): string {
  const digits = number.replace(/[^\d]/g, '');
  if (digits.length < 10 || digits.length > 15) throw new Error('Invalid WhatsApp number');
  return `https://wa.me/${digits}?text=${encodeURIComponent(buildMessage(input))}`;
}

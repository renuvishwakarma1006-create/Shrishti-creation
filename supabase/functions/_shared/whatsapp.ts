/**
 * WhatsApp Cloud API helpers shared by Edge Functions. Pure functions plus one send call whose `fetch`
 * can be injected, so everything is testable without network access or credentials.
 *
 * Secrets (Supabase Edge Function secrets, never in code):
 *   WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID            required to send anything
 *   WHATSAPP_API_VERSION                                 optional, default v21.0
 *   WHATSAPP_TEMPLATE_NAME, WHATSAPP_TEMPLATE_LANG       optional: approved template for business-initiated messages
 *
 * Meta only allows free-form text inside a 24-hour window after the CUSTOMER last messaged the studio.
 * An acknowledgement sent right after the web form is outside that window, so production use needs an
 * approved Utility template (WHATSAPP_TEMPLATE_NAME). Without a template the text fallback is attempted
 * and Meta may reject it; the website then shows the "we will reply personally" path.
 */
export type AckInput = { phone: string; customerName: string; productName: string; templateName: string; studioName?: string };
export type AckResult = 'sent' | 'not-configured' | 'failed';
export type WhatsappConfig = { token?: string; phoneNumberId?: string; apiVersion?: string; templateName?: string; templateLang?: string };

/** Indian-style numbers to the international digits-only form Meta expects, or null if not plausible. */
export function toWhatsappNumber(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  if (digits.length >= 11 && digits.length <= 15 && !digits.startsWith('0')) return digits;
  return null;
}

function oneLine(value: string, max: number): string {
  return value.replace(/[\r\n\t]+/g, ' ').trim().slice(0, max);
}

export function buildAckText(input: AckInput): string {
  const studio = oneLine(input.studioName || 'Shrishti Creation Point', 80);
  const name = oneLine(input.customerName, 80);
  const lines = [
    `Hello${name ? ` ${name}` : ''}! Thank you for contacting ${studio}.`,
    'We have received your enquiry and our team will reply here on WhatsApp shortly with a quotation.',
  ];
  if (input.productName) lines.push(`• Product: ${oneLine(input.productName, 120)}`);
  if (input.templateName) lines.push(`• Design: ${oneLine(input.templateName, 120)}`);
  lines.push('— This is an automatic acknowledgement. Please reply here to continue.');
  return lines.join('\n');
}

export function buildPayload(to: string, input: AckInput, config: WhatsappConfig): Record<string, unknown> {
  if (config.templateName) {
    return {
      messaging_product: 'whatsapp',
      to,
      type: 'template',
      template: {
        name: config.templateName,
        language: { code: config.templateLang || 'en' },
        // Template body variables: {{1}} customer name, {{2}} product.
        components: [{ type: 'body', parameters: [
          { type: 'text', text: oneLine(input.customerName, 60) || 'there' },
          { type: 'text', text: oneLine(input.productName, 120) || 'your design' },
        ] }],
      },
    };
  }
  return { messaging_product: 'whatsapp', to, type: 'text', text: { preview_url: false, body: buildAckText(input) } };
}

export async function sendAck(input: AckInput, config: WhatsappConfig, fetchImpl: typeof fetch = fetch): Promise<AckResult> {
  if (!config.token || !config.phoneNumberId) return 'not-configured';
  const to = toWhatsappNumber(input.phone);
  if (!to) return 'failed';
  try {
    const response = await fetchImpl(`https://graph.facebook.com/${config.apiVersion || 'v21.0'}/${config.phoneNumberId}/messages`, {
      method: 'POST',
      headers: { authorization: `Bearer ${config.token}`, 'content-type': 'application/json' },
      body: JSON.stringify(buildPayload(to, input, config)),
    });
    return response.ok ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}

export function configFromEnv(get: (key: string) => string | undefined): WhatsappConfig {
  return {
    token: get('WHATSAPP_TOKEN'),
    phoneNumberId: get('WHATSAPP_PHONE_NUMBER_ID'),
    apiVersion: get('WHATSAPP_API_VERSION'),
    templateName: get('WHATSAPP_TEMPLATE_NAME'),
    templateLang: get('WHATSAPP_TEMPLATE_LANG'),
  };
}

// Supabase Edge Function: whatsapp-ack
//
// Sends an automatic WhatsApp acknowledgement reply to a customer who has just submitted an
// enquiry. The customer pressed "Continue on WhatsApp" and sent their details to the studio, so an
// outbound reply is within the WhatsApp 24-hour customer-service window.
//
// It uses the WhatsApp Cloud API. If the secrets below are not set the function replies
// { sent: false, reason: "not-configured" } and the website keeps working — the studio simply
// answers personally.
//
// Required Edge Function secrets (set once with `supabase secrets set ...`):
//   WHATSAPP_TOKEN            permanent access token for the WhatsApp Business account
//   WHATSAPP_PHONE_NUMBER_ID  the Cloud API *phone number id* (not the display number)
// Optional:
//   WHATSAPP_API_VERSION      Graph API version, defaults to v21.0
//
// Deploy:  supabase functions deploy whatsapp-ack --no-verify-jwt

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

type Payload = {
  phone?: string;
  customerName?: string;
  studioName?: string;
  productName?: string;
  templateName?: string;
};

function json(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { ...corsHeaders, 'content-type': 'application/json' },
  });
}

function digits(value: string | undefined): string {
  return (value ?? '').replace(/[^\d]/g, '');
}

Deno.serve(async (request: Request): Promise<Response> => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return json({ sent: false, reason: 'method-not-allowed' }, 405);

  const token = Deno.env.get('WHATSAPP_TOKEN');
  const phoneNumberId = Deno.env.get('WHATSAPP_PHONE_NUMBER_ID');
  const apiVersion = Deno.env.get('WHATSAPP_API_VERSION') ?? 'v21.0';

  let payload: Payload = {};
  try {
    payload = (await request.json()) as Payload;
  } catch {
    return json({ sent: false, reason: 'invalid-json' }, 400);
  }

  if (!token || !phoneNumberId) return json({ sent: false, reason: 'not-configured' });

  const to = digits(payload.phone);
  if (!to) return json({ sent: false, reason: 'no-phone' });

  const studio = (payload.studioName || 'Shrishti Creation Point').trim();
  const name = (payload.customerName || '').trim();
  const lines = [
    `Hello${name ? ` ${name}` : ''}! Thank you for contacting ${studio}.`,
    'We have received your enquiry and our team will reply here on WhatsApp shortly with a quotation.',
  ];
  if (payload.productName) lines.push(`• Product: ${payload.productName}`);
  if (payload.templateName) lines.push(`• Design: ${payload.templateName}`);
  lines.push('— This is an automatic acknowledgement. Please reply here to continue.');

  const response = await fetch(`https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to,
      type: 'text',
      text: { preview_url: false, body: lines.join('\n') },
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    return json({ sent: false, reason: 'api-error', detail: detail.slice(0, 400) });
  }

  return json({ sent: true });
});

// Supabase Edge Function: whatsapp-webhook
// Answers Meta's webhook check and accepts WhatsApp events. Deploy with verify_jwt = false (Meta sends no JWT).
import { handle } from './core.ts';

Deno.serve((req) =>
  handle(req, {
    verifyToken: Deno.env.get('WHATSAPP_VERIFY_TOKEN'),
    appSecret: Deno.env.get('WHATSAPP_APP_SECRET'),
  }),
);

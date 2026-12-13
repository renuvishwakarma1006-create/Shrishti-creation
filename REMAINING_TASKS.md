# REMAINING TASKS

## Needs the owner (nothing below can be done by Claude)
1. **Approve** applying migrations 003 and 004 to the live database (after a backup).
2. **Approve** merging the dev branch to `main` / production deploy (live site still has the old editors).
3. **Canva:** create a Canva developer integration, register the redirect URL `https://shrishti-creation.vercel.app/canva/callback`, enable the four scopes, then enter `CANVA_CLIENT_ID`, `CANVA_CLIENT_SECRET`, `CANVA_REDIRECT_URI`, `CANVA_TOKEN_KEY` in the Supabase dashboard (never in chat), and approve deploying the `canva` function. Then verify the VERIFY items in `CANVA_INTEGRATION_PLAN.md` with a real account.
4. **WhatsApp Business** official credentials and customer-consent wording; **n8n** credentials and review before any workflow is activated.
5. **Razorpay** merchant account verification, keys as Supabase secrets, approval to deploy `payments`.
6. Real prices (Admin > Services), real portfolio images, genuine testimonials (with permission), confirmed business address (to turn on local SEO).

## Missing features (can be built next)
- Admin: Customers list, Gallery manager (beyond portfolio), uploaded-files viewer, website content editor, order items editor, per-order status history view.
- Razorpay: server-side order creation function and checkout button, refund handling UI. (Webhook verification is done and tested.)
- n8n workflows that read `notification_outbox`; email sending.
- Canva extras: brand-template autofill and asset upload (only where the Canva account is eligible); Canva errors written to `integration_logs`.
- Image optimisation pipeline (WebP/srcset) for uploaded portfolio images.
- Browser tests of admin screens against a mocked database; real-device mobile test.

## Not tested
Real Canva OAuth/API; real Supabase Auth in the browser; deployed functions; admin Services/Orders/Quotations against real tables; storage upload against the real bucket.

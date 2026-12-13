# CANVA INTEGRATION PLAN

Official platform: Canva Connect REST APIs (https://www.canva.dev/docs/connect/). The sandbox could not open canva.dev directly, so facts below come from search excerpts of the official docs. Items marked VERIFY must be checked in the Canva Developer Portal before go-live.

## Facts confirmed from official doc excerpts
- OAuth 2.0 authorization code flow with PKCE (S256). Authorize at `https://www.canva.com/api/oauth/authorize`; token at `https://api.canva.com/rest/v1/oauth/token`; the redirect URL must be registered in the portal (Outside Canva > Redirect URLs). Scopes requested must be enabled for the integration first.
- Scopes: `design:content:write` (create designs), `design:meta:read` (read design metadata); autofill additionally uses `design:content:read`, `brandtemplate:meta:read`, `brandtemplate:content:read`, `asset:read/write`.
- Create design: POST `/designs` needs `design:content:write`.
- Autofill: GET `/brand-templates/{id}/dataset`, POST `/autofills`, GET `/autofills/{jobId}`. Needs Canva Pro/Teams/Enterprise; some sources say Enterprise only. Autofill is therefore OPTIONAL and not built unless the owner's plan supports it.
- A refreshed token can only narrow, never widen, granted scopes.

## VERIFY before go-live (not confirmed here)
- Exact response field names for a design (`urls.edit_url`, `urls.view_url`, `thumbnail`) and edit_url lifetime (believed temporary, so we re-fetch via GET `/designs/{id}` instead of storing it as permanent).
- Export endpoints (POST `/exports`, GET `/exports/{id}`) and allowed formats for the account plan.
- Whether the integration must be made public/reviewed by Canva before customers other than the owner can connect (private integrations are limited to the owner's team).
- Rate limits, and whether the owner's Canva plan is required for each customer.

## Architecture
Browser never sees secrets or tokens. Supabase Edge Functions hold everything:
- `canva-auth` (POST, JWT required): actions `start` (create state + PKCE verifier, store hashed state, return authorize URL), `callback` (validate state, exchange code, encrypt and store tokens), `status`, `disconnect` (revoke + delete tokens).
- `canva-api` (POST, JWT required): actions `profile`, `list-designs`, `create-design`, `get-design` (fresh edit_url), `export-start`, `export-status`. Refreshes the access token when it is expired.
- Tokens encrypted with AES-GCM using `CANVA_TOKEN_KEY` (Edge Function secret). Client id/secret/redirect are secrets `CANVA_CLIENT_ID`, `CANVA_CLIENT_SECRET`, `CANVA_REDIRECT_URI`.
- Tables (migration prepared, NOT applied): `canva_oauth_states`, `canva_connections`, `canva_designs` with RLS: owners read their own `canva_designs`; token tables have no client policies.
- Frontend: `/account` Canva panel (status, connect, disconnect, create design from a service, list, open `edit_url` in a new tab, save the link/export to an enquiry), `/canva/callback`.

## Behaviour when not configured
If secrets or the portal app are missing, `canva-auth` returns `{configured:false}` and the UI shows a setup screen marked PENDING with the exact steps. No simulated responses, no fake buttons.

## Customer workflow
Service page > Canva option > connect Canva > create design (preset matching the service, e.g. poster, doc, presentation) > open `edit_url` in Canva > edit/export in Canva > return to Shrishti > paste the share/view link or upload the export in the quote form > order tracked in dashboard. Where API creation is not available (no connection/permissions), the alternative is: open Canva yourself, then paste the link.

## Owner actions required
1 Create the integration at canva.com/developers (Connect API), set redirect URL, enable scopes, note client id/secret. 2 Enter secrets as Supabase Edge Function secrets (never in chat/GitHub). 3 Deploy the two functions and apply the migration after approval. 4 Decide public vs private integration.


## Admin Canva setup page (built: Admin > Canva)
Shows: configured / pending credentials; connected customer count and saved design count; redirect URL in use; the four requested permissions; a "Test the connection" button (re-calls the `admin-status` action); recent Canva errors from `integration_logs` (no secrets are ever stored there); disable instructions (remove `CANVA_CLIENT_ID`); step-by-step setup. The `canva` function does not yet write to `integration_logs` (listed in REMAINING_TASKS).

## Customer side (built)
My Account > Canva connection: connect, create a design sized for a chosen service, list designs, open in Canva, save link, export PDF, disconnect. My designs lists saved references only (id, title, edit link, export link, service, dates). If Canva is not configured, the page says so and the manual workflow (paste a Canva share link in the enquiry form) is offered. Brand-template autofill and asset upload are NOT built.

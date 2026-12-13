# WEBSITE RESTRUCTURE PLAN

Decision (owner): stop offering our own graphic editor and video editor. Shrishti becomes a creative-services and design-ordering website. Canva (official Connect REST APIs) is the creative technology. Work happens on dev branch `claude/nifty-newton-ven6wg` only; nothing in this plan is merged to `main`, deployed to production or applied to the live database without separate approval.

## 1. Audit result (what exists today)

| Area | Where | State |
|---|---|---|
| Design editor (Fabric.js) | `src/components/DesignEditor.tsx` (1900 lines), `src/pages/EditorPage.tsx`, route `/editor/:id` | Working, being removed |
| Video editor | `src/pages/VideoStudioPage.tsx`, `src/lib/videoTemplates.ts`, route `/video-studio` | Working, being removed |
| Template library page | `src/pages/TemplateLibraryPage.tsx`, `TemplateThumb.tsx`, route `/template-library` | Editor-only, being removed |
| Editor content data | `src/data/designLibrary.ts, graphics.ts, backgrounds.ts, blankTemplates.ts`, `src/lib/draftStore.ts, pdf.ts` | Editor-only, being removed |
| Landing "Create" hub | `src/components/StudioHub.tsx` (used by HomePage) | Editor-only, being removed |
| Print-product templates | `src/pages/TemplatePages.tsx`, `src/data/templates.ts`, routes `/templates`, `/templates/:id` | Open into the editor, being removed from the public site |
| Catalogue | `CataloguePages.tsx`, `src/data/catalog.ts`, `catalogService.ts` | Working (products + categories), will be reworked into Services |
| Portfolio | `InfoPages.tsx` PortfolioPage, table `portfolio_items` (0 live rows, site shows labelled SAMPLE mockups) | Working, to be improved |
| Enquiry flow | `EnquiryPage.tsx` (needs a saved design token), Edge Function `submit-enquiry` (live, accepts enquiries WITHOUT a design) | Working; a design-free quote form will be added; token page kept for old links |
| Shared preview | `PreviewPage.tsx`, `design-preview` function, `/preview/:token` | Kept so links already sent to customers keep working |
| Auth | `src/lib/auth.tsx`, `AuthPages.tsx` (Supabase Auth, mocked-tested only) | Kept |
| Admin | `AdminPage.tsx` (products, categories, templates, portfolio, enquiries, designs, settings; `admin_profiles` + `is_studio_user()` RLS) | Kept; Templates section removed, Services/Orders/Canva panels added |
| Supabase (live) | 11 categories, 6 products, 1 template, 24 design_projects, 5 design_assets, 5 enquiries, 1 admin profile, 0 portfolio, 0 settings | NOT touched |

Dependencies used only by the editors: `fabric`. Everything else (`lucide-react`, fonts, supabase-js) is shared.

## 2. What gets removed (user-facing only)
Routes `/editor/*`, `/video-studio`, `/template-library`, `/templates`, `/templates/:id`; nav items "Templates", "Video studio"; header "Start designing"; the home "Create" hub; template CTAs on product pages; editor wording in FAQ/SEO. Old links redirect to Services (no dead ends).

## 3. What is deliberately kept
Customer uploads, `design_projects`, `design_assets`, `design_preview` function and `/preview/:token`, `/enquiry/:token`, admin "Design records" (read-only), all database tables and storage. No data is deleted and no migration is needed to remove the UI.

## 4. New site map
Home, About, Services (17 categories, `/services`, `/services/:category`, `/services/:category/:service`), Portfolio (filters, admin-managed), Pricing / Request a Quote (`/quote`), Contact, WhatsApp button, Login/Signup, Customer dashboard (`/account`: profile, Canva connection, Canva design records, orders, enquiries), Canva callback (`/canva/callback`), Admin (`/admin`).

## 5. Data model (prepared migration, NOT applied)
`supabase/migrations/20261214_003_services_canva.sql` + rollback: `service_categories`, `services` (price_from nullable, price_note, canva_enabled), `orders`, `canva_oauth_states`, `canva_connections` (encrypted tokens), `canva_designs`; `portfolio_items.description`; `enquiries.user_id`. Public read of active services; studio write via `is_studio_user()`; customers read only their own rows; token tables are server-only (no policies, service role). Until it is applied the site falls back to built-in sample services and shows honest "setup pending" states.

## 6. Pricing
No prices are invented. Services show "Request a quote" until the admin enters a starting price.

## 7. Stages
1 Plan docs. 2 Remove editors. 3 Services, quote form, portfolio. 4 Canva Edge Functions + migration. 5 Customer dashboard. 6 Admin additions. 7 Tests, docs, push to dev branch.

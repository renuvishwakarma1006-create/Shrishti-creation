# Project memory

## Product intent & audience

- Web app for "Shrishti Creation Point", a graphic design and printing studio.
- Customers browse a catalogue (printing + custom design services), pick templates, customise in a Fabric.js editor, and send enquiries via WhatsApp. No cart/payments/shipping/tracking.
- Admin (studio designer) manages catalogue, templates, projects, enquiries, settings.
- Audience: local print customers; admin users are studio staff/designers.

## Brand personality & voice

- Creative, professional studio brand; headline ethos: "Creative Designs. Professional Printing. Your Vision, Our Creation."
- Voice: friendly, trustworthy, craft-focused; avoid fake claims or invented contact details.

## Visual design & UX direction

- Palette: coral, orange, charcoal, neutrals — inspired by the studio logo.
- Homepage flow: hero → description → "Explore Products" + "Contact on WhatsApp" CTAs → categories → featured templates → How It Works (choose product → template → customise → preview → WhatsApp) → Why Choose Us → portfolio → testimonials → contact.
- Reusable catalogue components (no hardcoded product pages); search + category filters; product detail modals with sizes/print options.
- Editor layout: central canvas, left tool panel, right properties panel; simplified responsive mobile editing.
- Testimonials/portfolio are clearly labelled sample content until real assets exist; Pexels placeholders in use.

## Decisions, constraints & rationale

- Stack: Vite + React, Tailwind, lucide-react icons, `@/` path alias (per `.bolt/prompt`).
- Fabric.js editor: only designer-marked elements editable; customers edit copies, never master templates.
- WhatsApp enquiries: prefilled wa.me link to configurable number; customer presses send; no fake "sent" state. Backend arch prepared for future n8n + WhatsApp Business Cloud API (no invented credentials).
- Print fidelity: preserve document dimensions, plan high-res export with bleed/safe areas; no low-res screenshot as print file.
- Printing options per product configured by designer (quantity, paper size/type/thickness, finish, sides, colour, instructions); no pricing/quoting logic — designer quotes personally.
- Data: Supabase-planned schema (categories, products, product_print_options, templates, design_projects, design_assets, enquiries, admin_profiles, website_settings, portfolio_items) with RLS, public read-only for published content, signed URLs for private design files; clean data-service layer with clearly identified sample data until credentials connect.
- Security/perf: protected admin routes, file type/size validation, no exposed secrets, lazy loading/responsive images, loading/error/empty states.
- Milestone 1 complete: homepage, header/footer, category/product browsing + detail, template browsing, admin dashboard UI, Supabase-ready structure. Lint + production build pass.
- Next steps: Supabase connection, secure admin auth, storage, real CRUD, Fabric.js editor.

## Open questions & assumptions

- Real studio contact details, WhatsApp number, portfolio images, and testimonials not yet supplied — placeholders in use.
- Supabase credentials not yet connected; all data is sample/seed.
- High-res export, bleed/safe-area, undo/redo, saved design reopen: planned, not yet built.
- Admin auth mechanism (Supabase Auth assumed) not yet implemented.
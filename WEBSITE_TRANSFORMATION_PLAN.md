# WEBSITE TRANSFORMATION PLAN

Goal: Shrishti Creation Point becomes a premium Indian creative-services site where customers choose a service, send an enquiry or order request, receive a written quotation, approve it, and (optionally) design in Canva through the official Canva Connect API. Editing is NOT built into this website.

## Navigation
Home, Services, Our Work (`/portfolio`), About Us, Pricing, Contact, My Account. Primary button "Start Your Design" opens the services catalogue. Navigation switches to the mobile menu below 1280 px so seven links never wrap.

## Homepage sections (built)
Hero with Start Your Design; what we do (7 category cards); four showcase bands (Indian weddings and celebrations; social media and advertising; business and branding; printing and promotional); Canva workflow explanation; popular services; how it works; portfolio preview (labelled illustrative); FAQ; closing call to action with enquiry and WhatsApp. **Testimonials are intentionally absent:** none are genuine yet, and none will be invented.

## Service catalogue (7 categories, 88 services)
Wedding and invitations (16), Festival designs (16), Business and printing (17), Flex and advertising (13), Social media (10), Branding (7), Video and presentation (9). Defined in `src/data/services.ts` as a fallback; once migration 003 is applied the studio manages them in Admin > Services (add, edit, hide, price, image, sort), and the public site reads the database. Every service carries: name, description, category, preview, price or "Request a quote", delivery note, Canva size where relevant, Order and Enquiry buttons.

## Ordering workflow
Enquiry or order request (public form, `submit-enquiry`) -> studio creates an order and quotation (Admin > Orders, Quotations) -> customer approves in My Account (database function `respond_to_quotation`; the browser can never set an order or payment status) -> order confirmed -> design -> customer approval -> printing -> completed. Nine statuses: Enquiry received, Awaiting quotation, Awaiting confirmation, Confirmed, Design in progress, Awaiting customer approval, Ready for printing, Completed, Cancelled. Each change is written to `order_status_history` by a trigger.

## Pricing
Admin-managed. Quotation = base amount + optional rush charge + optional extra-design charge (total computed by the database). Fixed, starting-from, and custom prices are all supported; empty means "Request a quote". No price is invented in code.

## Portfolio
Seven category chips plus any custom types, full-size preview dialog, lazy images, admin upload via the existing portfolio manager. Only original, licensed or client-authorised images; current images are generated samples and are labelled.

## Design and trust rules
Premium coral/peach/charcoal Indian creative look; no fake statistics, reviews, addresses or locations; every button works or the feature says "setup pending".

## Out of scope until approved
Merge to `main`, production deploy, live migrations, real customer messaging, payments, paid services.

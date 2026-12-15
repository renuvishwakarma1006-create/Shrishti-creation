-- Rollback for migration 010. Only run if nothing needs the photo link or product details any more.
alter table public.enquiries drop column if exists product_image;
alter table public.enquiries drop column if exists product_details;

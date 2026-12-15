-- Migration 010 (PREPARED, not applied): an enquiry also carries the product photo link and the product details
-- the customer was looking at, so the studio sees exactly what was asked for.
-- Additive only (two columns with empty defaults). Rollback file: 20261218_010_enquiry_product_photo_rollback.sql
alter table public.enquiries add column if not exists product_image text not null default '';
alter table public.enquiries add column if not exists product_details text not null default '';

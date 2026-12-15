-- Migration 009 (PREPARED, not applied): lets the owner mark a service as a fixed-price item that can be bought online.
-- A service price normally means "From", so nothing is sold online until the owner turns this on for a service.
-- Additive only. Rollback file: 20261218_009_fixed_price_services_rollback.sql
alter table public.services add column if not exists price_is_fixed boolean not null default false;

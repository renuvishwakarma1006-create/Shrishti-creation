-- Rollback for 017: removes only the catalogue wedding-card rows.
delete from public.services where id like 'wc-%' and 'catalogue-card' = any(tags);

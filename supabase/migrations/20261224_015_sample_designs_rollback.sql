-- Rollback for 015: removes only the sample-design rows and their 3 categories (no other product is touched).
delete from public.services where id like 'sd-%' and 'sample-design' = any(tags);
delete from public.service_categories where id in ('packaging-labels', 'entry-gates', 'book-covers') and not exists (select 1 from public.services s where s.category_id = service_categories.id);

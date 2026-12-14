-- Rollback for migration 007: returns service_role to having no table permissions on public tables (the previous state).
revoke select, insert, update, delete on all tables in schema public from service_role;

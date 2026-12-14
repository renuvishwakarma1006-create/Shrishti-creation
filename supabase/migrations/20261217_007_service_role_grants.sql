-- Migration 007: let the server-side service role use the public tables.
-- Edge Functions (canva, submit-enquiry, payments) connect as service_role. This project did not give that role
-- any table permissions, so the canva function failed with "permission denied for table admin_profiles".
-- service_role is never exposed to browsers. No data, policy or function body changes.
grant select, insert, update, delete on all tables in schema public to service_role;

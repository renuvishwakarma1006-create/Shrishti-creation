-- Rollback for migration 013. Removes the assistant's own tables only (chat transcripts are deleted with them).
-- Enquiries and orders created from a chat stay in public.enquiries / public.orders.
drop table if exists public.chatbot_usage;
drop table if exists public.chatbot_events;
drop table if exists public.chatbot_cart_items;
drop table if exists public.chatbot_messages;
drop table if exists public.chatbot_sessions;
drop table if exists public.chatbot_knowledge;
drop table if exists public.chatbot_settings;

alter table public.leads add column if not exists conversation_id text;
create index if not exists leads_conversation_id_idx on public.leads(conversation_id);

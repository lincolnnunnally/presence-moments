-- Purposes made in the app (owner, 2026-12-02): "if I need to create a new purpose or use I can do that in
-- the app without an AI agent." The six built-in purposes stay in code (Laser backend/app/token_purposes.py);
-- each purpose made here is built on one of them (`base`), which decides the page layout and the checks
-- before a wave is saved. It adds its own name, help, page heading and message, who may send it, and a staff
-- checklist ([{title, detail}]) that becomes jobs on the Tokens board for every wave that uses it.
-- Server-only: RLS on with no policies (Laser API and the Presence server use the service role).
create table if not exists public.presence_coin_purposes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(_[a-z0-9]+)*$'),
  label text not null check (char_length(label) between 2 and 60),
  help text not null default '',
  base text not null check (base in ('encourage', 'meetup', 'table', 'place', 'welcome', 'thank_you')),
  voices text[] not null default array['ministry', 'town'],
  page_heading text,
  page_text text,
  checklist jsonb not null default '[]'::jsonb,
  status text not null default 'active' check (status in ('active', 'paused')),
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.presence_coin_purposes enable row level security;

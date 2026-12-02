-- Towns a coin wave can belong to (owner, 2026-12-02): "make it possible to add the town I need while
-- in the app. The app needs to be able to manage itself and grow."
-- Laser -> Tokens adds and edits towns; Presence reads a run's town (batch notes "town" = slug) for its
-- name, ZIP (Neighborly's weekend feed) and events link. Batches keep city/state as before.
-- Server-only: RLS on with no policies, so only the service role (Laser API, Presence server) reads it.
create table if not exists public.presence_towns (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 2 and 60),
  state text not null default 'GA' check (state ~ '^[A-Z]{2}$'),
  zip text check (zip is null or zip ~ '^[0-9]{5}$'),
  county text,
  events_url text check (events_url is null or events_url like 'https://%'),
  status text not null default 'active' check (status in ('active', 'paused')),
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.presence_towns enable row level security;

insert into public.presence_towns (slug, name, state, zip, county, events_url)
values
  ('vidalia-ga', 'Vidalia', 'GA', '30474', 'Toombs County', null),
  ('lyons-ga', 'Lyons', 'GA', '30436', 'Toombs County', 'https://www.lyonsga.gov/calendar.php')
on conflict (slug) do nothing;

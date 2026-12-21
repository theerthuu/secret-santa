-- Secret Santa schema. Run this once in the Supabase SQL editor.

create extension if not exists "pgcrypto";

create table if not exists events (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  group_photo_url text,
  status text not null default 'draft' check (status in ('draft', 'active', 'completed')),
  created_at timestamptz not null default now()
);

create table if not exists participants (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  name text not null,
  photo_url text,
  access_code_hash text,
  draw_completed boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, event_id)
);
create index if not exists participants_event_idx on participants(event_id);

create table if not exists assignments (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  giver_id uuid not null,
  recipient_id uuid not null,
  revealed boolean generated always as (revealed_at is not null) stored,
  revealed_at timestamptz,
  -- both people must belong to the same event
  foreign key (giver_id, event_id) references participants(id, event_id) on delete cascade,
  foreign key (recipient_id, event_id) references participants(id, event_id) on delete cascade,
  -- every participant gives exactly one gift and receives exactly one gift
  unique (event_id, giver_id),
  unique (event_id, recipient_id),
  -- nobody draws themselves
  check (giver_id <> recipient_id)
);

-- Lock everything down. The app only talks to the database from server-side API routes using the
-- service-role key (which bypasses RLS). With RLS enabled and NO policies, the public anon key
-- can read or write nothing, so assignments can never be queried from a browser.
alter table events enable row level security;
alter table participants enable row level security;
alter table assignments enable row level security;
revoke all on events, participants, assignments from anon, authenticated;

-- Public bucket for photographs. Anyone can view; only the service role can upload.
insert into storage.buckets (id, name, public)
values ('photos', 'photos', true)
on conflict (id) do nothing;

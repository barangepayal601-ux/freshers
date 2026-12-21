-- Freshers Crown Voting: run this whole file in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.candidates (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  category text not null check (category in ('mister','miss')),
  photo_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.voting_codes (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique,
  used boolean not null default false,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.votes (
  id uuid primary key default gen_random_uuid(),
  voting_code_id uuid not null unique references public.voting_codes(id),
  mister_candidate_id uuid not null references public.candidates(id),
  miss_candidate_id uuid not null references public.candidates(id),
  created_at timestamptz not null default now()
);

create table if not exists public.event_settings (
  id integer primary key default 1 check (id=1),
  voting_open boolean not null default false,
  results_announced boolean not null default false
);
insert into public.event_settings(id) values(1) on conflict(id) do nothing;

create table if not exists public.announced_winners (
  category text primary key check (category in ('mister','miss')),
  candidate_id uuid not null references public.candidates(id),
  candidate_name text not null,
  photo_url text,
  announced_at timestamptz not null default now()
);

create index if not exists votes_mister_idx on public.votes(mister_candidate_id);
create index if not exists votes_miss_idx on public.votes(miss_candidate_id);

-- No direct table access for anon/authenticated clients.
alter table public.candidates enable row level security;
alter table public.voting_codes enable row level security;
alter table public.votes enable row level security;
alter table public.event_settings enable row level security;
alter table public.announced_winners enable row level security;

revoke all on public.candidates, public.voting_codes, public.votes, public.event_settings, public.announced_winners from anon, authenticated;
grant all on public.candidates, public.voting_codes, public.votes, public.event_settings, public.announced_winners to service_role;

-- Atomic, one-time vote submission. The function exposes only a generic success/failure string.
create or replace function public.submit_freshers_vote(
  p_code text, p_mister_id uuid, p_miss_id uuid
) returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_code public.voting_codes%rowtype;
  v_open boolean;
  v_mister_category text;
  v_miss_category text;
begin
  select voting_open into v_open from public.event_settings where id=1;
  if coalesce(v_open,false) is not true then return 'NO'; end if;

  select * into v_code
  from public.voting_codes
  where code_hash = encode(digest(upper(trim(p_code)), 'sha256'), 'hex')
  for update;

  if not found or v_code.used then return 'NO'; end if;

  select category into v_mister_category from public.candidates
   where id=p_mister_id and is_active=true;
  select category into v_miss_category from public.candidates
   where id=p_miss_id and is_active=true;

  if v_mister_category is distinct from 'mister'
     or v_miss_category is distinct from 'miss' then return 'NO'; end if;

  insert into public.votes(voting_code_id,mister_candidate_id,miss_candidate_id)
  values(v_code.id,p_mister_id,p_miss_id);

  update public.voting_codes set used=true,used_at=now() where id=v_code.id;
  return 'OK';
exception when unique_violation then
  return 'NO';
end;
$$;

revoke all on function public.submit_freshers_vote(text,uuid,uuid) from public, anon, authenticated;
grant execute on function public.submit_freshers_vote(text,uuid,uuid) to service_role;

-- Public result view returns names ONLY after announcement. No vote counts.
create or replace view public.public_announced_winners as
select category,candidate_name,photo_url
from public.announced_winners
where exists (select 1 from public.event_settings where id=1 and results_announced=true);

-- This app reads the winner table server-side with service role. Do not grant direct access.
revoke all on public.public_announced_winners from anon, authenticated;

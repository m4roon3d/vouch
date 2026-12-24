-- vouch: run once in Supabase > SQL Editor. Safe to run again.

-- 1. Who may use vouch. Add people with:
--    insert into public.allowed_emails (email) values ('someone@example.com');
create table if not exists public.allowed_emails (
  email text primary key check (email = lower(email))
);
alter table public.allowed_emails enable row level security; -- no policies: not readable from the app
revoke all on public.allowed_emails from anon, authenticated;

create or replace function public.is_allowed() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.allowed_emails where email = lower(coalesce((select auth.jwt()) ->> 'email', '')));
$$;
revoke all on function public.is_allowed() from public, anon;
grant execute on function public.is_allowed() to authenticated;

-- 2. One private workspace per person.
create table if not exists public.workspaces (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null check (pg_column_size(data) < 2000000),
  rev integer not null default 1,
  updated_at timestamptz not null default now()
);
alter table public.workspaces enable row level security;
revoke all on public.workspaces from anon;
grant select, insert, update, delete on public.workspaces to authenticated;

drop policy if exists "own workspace" on public.workspaces;
create policy "own workspace" on public.workspaces for all to authenticated
  using (user_id = (select auth.uid()) and (select public.is_allowed()))
  with check (user_id = (select auth.uid()) and (select public.is_allowed()));

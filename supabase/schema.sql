create extension if not exists "pgcrypto";

create table if not exists public.portfolios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'Primary Portfolio',
  holdings jsonb not null default '[]'::jsonb,
  history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'portfolios_name_length'
  ) then
    alter table public.portfolios
      add constraint portfolios_name_length
      check (char_length(name) between 1 and 80);
  end if;
end $$;

create unique index if not exists portfolios_user_id_name_key
  on public.portfolios(user_id, name);

create index if not exists portfolios_user_id_updated_at_idx
  on public.portfolios(user_id, updated_at desc);

create table if not exists public.ai_chat_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  portfolio_id uuid references public.portfolios(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'ai_chat_history_content_length'
  ) then
    alter table public.ai_chat_history
      add constraint ai_chat_history_content_length
      check (char_length(content) between 1 and 4000);
  end if;
end $$;

create index if not exists ai_chat_history_user_id_created_at_idx
  on public.ai_chat_history(user_id, created_at desc);

alter table public.portfolios enable row level security;
alter table public.portfolios force row level security;
alter table public.ai_chat_history enable row level security;
alter table public.ai_chat_history force row level security;

revoke all on table public.portfolios from anon;
revoke all on table public.ai_chat_history from anon;
grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.portfolios to authenticated;
grant select, insert on table public.ai_chat_history to authenticated;

drop policy if exists "Users can read their portfolios" on public.portfolios;
create policy "Users can read their portfolios"
  on public.portfolios for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert their portfolios" on public.portfolios;
create policy "Users can insert their portfolios"
  on public.portfolios for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their portfolios" on public.portfolios;
create policy "Users can update their portfolios"
  on public.portfolios for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their portfolios" on public.portfolios;
create policy "Users can delete their portfolios"
  on public.portfolios for delete
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can read their chat history" on public.ai_chat_history;
create policy "Users can read their chat history"
  on public.ai_chat_history for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert their chat history" on public.ai_chat_history;
create policy "Users can insert their chat history"
  on public.ai_chat_history for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists set_portfolios_updated_at on public.portfolios;
create trigger set_portfolios_updated_at
before update on public.portfolios
for each row execute function public.set_updated_at();

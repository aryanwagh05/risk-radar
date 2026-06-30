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

create unique index if not exists portfolios_user_id_name_key
  on public.portfolios(user_id, name);

create table if not exists public.ai_chat_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  portfolio_id uuid references public.portfolios(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now()
);

alter table public.portfolios enable row level security;
alter table public.ai_chat_history enable row level security;

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.portfolios to authenticated;
grant select, insert on table public.ai_chat_history to authenticated;

drop policy if exists "Users can read their portfolios" on public.portfolios;
create policy "Users can read their portfolios"
  on public.portfolios for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their portfolios" on public.portfolios;
create policy "Users can insert their portfolios"
  on public.portfolios for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their portfolios" on public.portfolios;
create policy "Users can update their portfolios"
  on public.portfolios for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their portfolios" on public.portfolios;
create policy "Users can delete their portfolios"
  on public.portfolios for delete
  using (auth.uid() = user_id);

drop policy if exists "Users can read their chat history" on public.ai_chat_history;
create policy "Users can read their chat history"
  on public.ai_chat_history for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their chat history" on public.ai_chat_history;
create policy "Users can insert their chat history"
  on public.ai_chat_history for insert
  with check (auth.uid() = user_id);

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

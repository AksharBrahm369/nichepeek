create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  credits integer not null default 1 check (credits >= 0),
  plan text not null default 'free' check (plan in ('free', 'paid')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'queued' check (status in ('queued', 'running', 'done', 'failed')),
  business_name text not null,
  intake jsonb not null,
  result jsonb,
  error text,
  share_token text unique,
  credit_refunded boolean not null default false,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);

create index if not exists reports_user_created_idx on public.reports (user_id, created_at desc);

create table if not exists public.report_events (
  id bigint generated always as identity primary key,
  report_id uuid not null references public.reports(id) on delete cascade,
  stage text not null check (stage in ('plan', 'search', 'candidates', 'verify', 'teardown', 'analysis', 'validate')),
  message text not null,
  created_at timestamptz not null default now()
);

create index if not exists report_events_report_id_idx on public.report_events (report_id, id);

create table if not exists public.usage (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles(id) on delete set null,
  report_id uuid references public.reports(id) on delete set null,
  kind text not null check (kind in ('report', 'search', 'page_fetch', 'ai_call')),
  provider text,
  amount integer not null default 1,
  cost_estimate_inr numeric(10, 4),
  created_at timestamptz not null default now()
);

create index if not exists usage_user_created_idx on public.usage (user_id, created_at desc);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  razorpay_order_id text not null unique,
  razorpay_payment_id text unique,
  amount_inr integer not null,
  credits_added integer not null check (credits_added > 0),
  status text not null default 'created' check (status in ('created', 'paid', 'failed', 'refunded')),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create table if not exists public.search_cache (
  query_hash text primary key,
  provider text not null,
  query text not null,
  country text,
  results jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.page_cache (
  url text primary key,
  title text not null,
  text text not null,
  content_hash text not null,
  pricing_url text,
  features_url text,
  fetched_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, credits, plan)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'), 1, 'free')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.use_credit(p_user_id uuid)
returns boolean language plpgsql security definer set search_path = public
as $$
begin
  update public.profiles set credits = credits - 1 where id = p_user_id and credits > 0;
  return found;
end;
$$;

create or replace function public.refund_credit(p_report_id uuid)
returns boolean language plpgsql security definer set search_path = public
as $$
declare target_user_id uuid;
begin
  update public.reports set credit_refunded = true
  where id = p_report_id and status = 'failed' and credit_refunded = false
  returning user_id into target_user_id;
  if target_user_id is null then return false; end if;
  update public.profiles set credits = credits + 1 where id = target_user_id;
  return found;
end;
$$;

alter table public.profiles enable row level security;
alter table public.reports enable row level security;
alter table public.report_events enable row level security;
alter table public.usage enable row level security;
alter table public.payments enable row level security;
alter table public.search_cache enable row level security;
alter table public.page_cache enable row level security;

revoke all on public.profiles, public.reports, public.report_events, public.usage, public.payments, public.search_cache, public.page_cache from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;
grant select on public.reports, public.report_events, public.usage, public.payments to authenticated;

create policy "users read own profiles" on public.profiles for select to authenticated using (id = auth.uid());
create policy "users update own names" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "users read own reports" on public.reports for select to authenticated using (user_id = auth.uid());
create policy "users read own report events" on public.report_events for select to authenticated using (exists (select 1 from public.reports where reports.id = report_events.report_id and reports.user_id = auth.uid()));
create policy "users read own usage" on public.usage for select to authenticated using (user_id = auth.uid());
create policy "users read own payments" on public.payments for select to authenticated using (user_id = auth.uid());

revoke all on function public.use_credit(uuid), public.refund_credit(uuid) from public, anon, authenticated;
grant execute on function public.use_credit(uuid), public.refund_credit(uuid) to service_role;

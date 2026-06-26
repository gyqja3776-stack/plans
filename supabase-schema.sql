create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  region text not null,
  start_date date not null,
  end_date date not null,
  planner text not null,
  details text default '',
  place_name text default '',
  place_url text default '',
  created_at timestamptz not null default now()
);

alter table public.plans
add column if not exists place_name text default '';

alter table public.plans
add column if not exists place_url text default '';

alter table public.plans enable row level security;

drop policy if exists "Anyone can read plans" on public.plans;
drop policy if exists "Anyone can create plans" on public.plans;
drop policy if exists "Anyone can delete plans" on public.plans;

create policy "Anyone can read plans"
on public.plans
for select
to public
using (true);

create policy "Anyone can create plans"
on public.plans
for insert
to public
with check (true);

create policy "Anyone can delete plans"
on public.plans
for delete
to public
using (true);

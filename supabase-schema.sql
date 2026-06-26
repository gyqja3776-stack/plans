create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  region text not null,
  start_date date not null,
  end_date date not null,
  planner text not null,
  details text default '',
  created_at timestamptz not null default now()
);

alter table public.plans enable row level security;

create policy "Anyone can read plans"
on public.plans
for select
to anon
using (true);

create policy "Anyone can create plans"
on public.plans
for insert
to anon
with check (true);

create policy "Anyone can delete plans"
on public.plans
for delete
to anon
using (true);

create table if not exists public.financial_entries (
  id uuid primary key default gen_random_uuid(),
  entry_type text not null check (entry_type in ('income','expense')),
  category text not null check (length(trim(category)) between 2 and 80),
  description text not null check (length(trim(description)) between 2 and 300),
  amount numeric(12,2) not null check (amount > 0),
  payment_method text not null default 'Não informado' check (length(payment_method) <= 40),
  transaction_date date not null default current_date,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists financial_entries_date_idx on public.financial_entries(transaction_date desc, created_at desc);
alter table public.financial_entries enable row level security;
revoke all on public.financial_entries from anon, public;
grant select, insert, update, delete on public.financial_entries to authenticated;
grant all on public.financial_entries to service_role;
drop policy if exists "admin manage financial entries" on public.financial_entries;
create policy "admin manage financial entries"
on public.financial_entries
for all
to authenticated
using ((select public.has_role((select auth.uid()), 'admin')))
with check ((select public.has_role((select auth.uid()), 'admin')));

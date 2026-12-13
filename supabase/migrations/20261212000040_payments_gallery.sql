create table public.payments(id uuid primary key default gen_random_uuid(),appointment_id uuid not null unique references public.appointments(id) on delete cascade,method text not null default '',status text not null default 'pendente' check(status in('pendente','pago')),paid_at timestamptz);
grant select,insert,update on public.payments to authenticated;
grant all on public.payments to service_role;
alter table public.payments enable row level security;
create policy "admin payments" on public.payments for all to authenticated using((select public.has_role((select auth.uid()),'admin'))) with check((select public.has_role((select auth.uid()),'admin')));
alter table public.appointment_photos add column published boolean not null default false;
create index appointment_photos_published_idx on public.appointment_photos(published,created_at desc);
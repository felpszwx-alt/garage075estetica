create type public.app_role as enum ('admin');
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "own roles" on public.user_roles for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

-- first signup becomes admin
create or replace function public.handle_first_admin() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.email_confirmed_at is not null and lower(new.email) = 'felpszwx@gmail.com' then
    insert into public.user_roles(user_id, role) values (new.id, 'admin') on conflict (user_id, role) do nothing;
  end if;
  return new;
end $$;
create trigger on_auth_user_created_admin after insert on auth.users for each row execute function public.handle_first_admin();

create table public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default 'Geral',
  description text not null default '',
  price numeric(10,2) not null default 0,
  duration_min integer not null default 60,
  vehicle_type text not null default 'both' check (vehicle_type in ('car','moto','both')),
  image_url text,
  is_addon boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
grant select on public.services to anon;
grant select, insert, update, delete on public.services to authenticated;
grant all on public.services to service_role;
alter table public.services enable row level security;
create policy "public read active services" on public.services for select to anon using (active);
create policy "auth read services" on public.services for select to authenticated using (active or (select public.has_role((select auth.uid()), 'admin')));
create policy "admin insert services" on public.services for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "admin update services" on public.services for update to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "admin delete services" on public.services for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create table public.business_hours (
  weekday smallint primary key check (weekday between 0 and 6),
  is_open boolean not null default true,
  open_time time not null default '08:00',
  close_time time not null default '18:00'
);
create table public.app_settings (
  id smallint primary key default 1 check (id = 1),
  capacity integer not null default 1,
  slot_interval_min integer not null default 30
);
create table public.blocked_dates (
  id uuid primary key default gen_random_uuid(),
  date date not null unique,
  reason text not null default ''
);
grant select on public.business_hours, public.app_settings, public.blocked_dates to anon;
grant select, insert, update, delete on public.business_hours, public.app_settings, public.blocked_dates to authenticated;
grant all on public.business_hours, public.app_settings, public.blocked_dates to service_role;
alter table public.business_hours enable row level security;
alter table public.app_settings enable row level security;
alter table public.blocked_dates enable row level security;
create policy "read hours" on public.business_hours for select to anon, authenticated using (true);
create policy "admin write hours" on public.business_hours for update to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "read settings" on public.app_settings for select to anon, authenticated using (true);
create policy "admin write settings" on public.app_settings for update to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "read blocked" on public.blocked_dates for select to anon, authenticated using (true);
create policy "admin insert blocked" on public.blocked_dates for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "admin delete blocked" on public.blocked_dates for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

insert into public.business_hours(weekday, is_open, open_time, close_time) values
 (0,false,'08:00','12:00'),(1,true,'08:00','18:00'),(2,true,'08:00','18:00'),(3,true,'08:00','18:00'),
 (4,true,'08:00','18:00'),(5,true,'08:00','18:00'),(6,true,'08:00','13:00');
insert into public.app_settings(id) values (1);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  customer_name text not null,
  phone text not null,
  email text,
  vehicle_type text not null check (vehicle_type in ('car','moto')),
  brand text not null, model text not null, year text not null default '', color text not null default '', plate text not null default '',
  start_at timestamptz not null,
  end_at timestamptz not null,
  duration_min integer not null,
  total numeric(10,2) not null,
  notes text not null default '',
  status text not null default 'agendado',
  created_at timestamptz not null default now()
);
create index appointments_start_idx on public.appointments(start_at);
create index appointments_phone_idx on public.appointments(phone);
create table public.appointment_items (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  service_id uuid references public.services(id) on delete set null,
  name text not null, price numeric(10,2) not null, duration_min integer not null, is_addon boolean not null default false
);
create index appointment_items_appt_idx on public.appointment_items(appointment_id);
create index appointment_items_service_idx on public.appointment_items(service_id);
create table public.status_history (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  status text not null,
  changed_by text,
  created_at timestamptz not null default now()
);
create index status_history_appt_idx on public.status_history(appointment_id, created_at);
create table public.appointment_photos (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  path text not null,
  caption text not null default '',
  created_at timestamptz not null default now()
);
create index appointment_photos_appt_idx on public.appointment_photos(appointment_id);
grant select, insert, update, delete on public.appointments, public.appointment_items, public.status_history, public.appointment_photos to authenticated;
grant all on public.appointments, public.appointment_items, public.status_history, public.appointment_photos to service_role;
alter table public.appointments enable row level security;
alter table public.appointment_items enable row level security;
alter table public.status_history enable row level security;
alter table public.appointment_photos enable row level security;
create policy "admin all appointments" on public.appointments for all to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "admin all items" on public.appointment_items for all to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "admin all history" on public.status_history for all to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "admin all photos" on public.appointment_photos for all to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));

-- atomic booking: prevents overlaps beyond capacity
create or replace function public.book_appointment(p jsonb, p_service_ids uuid[])
returns table(code text, id uuid) language plpgsql security definer set search_path = public as $$
declare
  v_start timestamptz := (p->>'start_at')::timestamptz;
  v_dur int; v_total numeric; v_end timestamptz; v_cap int; v_overlap int; v_code text; v_id uuid;
  v_local timestamp; v_hours record; v_vt text := p->>'vehicle_type';
begin
  perform pg_advisory_xact_lock(75075);
  if coalesce(array_length(p_service_ids,1),0) = 0 then raise exception 'Selecione ao menos um serviço'; end if;
  select coalesce(sum(duration_min),0), coalesce(sum(price),0) into v_dur, v_total from services
    where services.id = any(p_service_ids) and active and (vehicle_type = 'both' or vehicle_type = v_vt);
  if v_dur = 0 or (select count(*) from services where services.id = any(p_service_ids) and active and (vehicle_type='both' or vehicle_type=v_vt)) <> array_length(p_service_ids,1)
    then raise exception 'Serviço indisponível'; end if;
  v_end := v_start + make_interval(mins => v_dur);
  if v_start < now() then raise exception 'Horário no passado'; end if;
  v_local := v_start at time zone 'America/Sao_Paulo';
  select * into v_hours from business_hours where weekday = extract(dow from v_local);
  if not v_hours.is_open or v_local::time < v_hours.open_time or (v_end at time zone 'America/Sao_Paulo') > (v_local::date + v_hours.close_time)
    then raise exception 'Fora do horário de funcionamento'; end if;
  if exists (select 1 from blocked_dates where date = v_local::date) then raise exception 'Data bloqueada'; end if;
  select capacity into v_cap from app_settings where app_settings.id = 1;
  select count(*) into v_overlap from appointments a where a.status <> 'cancelado' and a.start_at < v_end and a.end_at > v_start;
  if v_overlap >= v_cap then raise exception 'Horário indisponível'; end if;
  loop
    v_code := 'G075-' || upper(substr(md5(random()::text), 1, 6));
    exit when not exists (select 1 from appointments where appointments.code = v_code);
  end loop;
  insert into appointments(code, customer_name, phone, email, vehicle_type, brand, model, year, color, plate, start_at, end_at, duration_min, total, notes)
  values (v_code, p->>'customer_name', p->>'phone', nullif(p->>'email',''), v_vt, p->>'brand', p->>'model', coalesce(p->>'year',''), coalesce(p->>'color',''), upper(coalesce(p->>'plate','')), v_start, v_end, v_dur, v_total, coalesce(p->>'notes',''))
  returning appointments.id into v_id;
  insert into appointment_items(appointment_id, service_id, name, price, duration_min, is_addon)
    select v_id, s.id, s.name, s.price, s.duration_min, s.is_addon from services s where s.id = any(p_service_ids);
  insert into status_history(appointment_id, status, changed_by) values (v_id, 'agendado', 'cliente');
  return query select v_code, v_id;
end $$;
revoke execute on function public.book_appointment(jsonb, uuid[]) from public, anon, authenticated;
grant execute on function public.book_appointment(jsonb, uuid[]) to service_role;

insert into public.services(name, category, description, price, duration_min, vehicle_type, is_addon) values
 ('Lavagem Detalhada Moto','Lavagem','Lavagem completa com produtos premium e secagem sem riscos.',60,60,'moto',false),
 ('Lavagem Detalhada Carro','Lavagem','Lavagem externa e interna completa.',90,90,'car',false),
 ('Polimento Técnico','Polimento','Remoção de riscos superficiais e brilho intenso.',250,180,'both',false),
 ('Vitrificação','Proteção','Proteção cerâmica de longa duração.',450,240,'both',false),
 ('Higienização Interna','Interior','Limpeza profunda de bancos e estofados.',180,120,'car',false),
 ('Cera de Carnaúba','Adicionais','Camada extra de brilho e proteção.',40,30,'both',true),
 ('Limpeza de Corrente','Adicionais','Limpeza e lubrificação da corrente.',30,20,'moto',true),
 ('Revitalização de Plásticos','Adicionais','Recupera a cor dos plásticos externos.',35,20,'both',true);
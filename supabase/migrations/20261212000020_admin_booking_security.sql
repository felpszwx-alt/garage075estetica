create or replace function public.handle_first_admin() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.email_confirmed_at is not null and lower(new.email) = 'felpszwx@gmail.com' then
    insert into public.user_roles(user_id,role) values(new.id,'admin') on conflict(user_id,role) do nothing;
  end if;
  return new;
end $$;
create trigger on_auth_email_confirmed_admin after update of email_confirmed_at on auth.users for each row execute function public.handle_first_admin();
revoke execute on function public.handle_first_admin() from public,anon,authenticated;

alter table public.app_settings add column max_advance_days integer not null default 60 check(max_advance_days between 1 and 365);
alter table public.app_settings add column buffer_min integer not null default 0 check(buffer_min between 0 and 180);
alter table public.app_settings add column business_name text not null default 'GARAGE075';
alter table public.app_settings add column phone text not null default '';
alter table public.app_settings add column address text not null default '';
alter table public.app_settings add column payment_methods text not null default '';
alter table public.app_settings add column message_template text not null default 'Olá! Seu agendamento na GARAGE075 está confirmado.';
alter table public.app_settings add column logo_url text;
alter table public.app_settings add constraint settings_capacity_valid check(capacity between 1 and 20);
alter table public.app_settings add constraint settings_interval_valid check(slot_interval_min between 5 and 120);
alter table public.business_hours add column break_start time;
alter table public.business_hours add column break_end time;
alter table public.business_hours add constraint hours_valid check(open_time<close_time);
alter table public.business_hours add constraint breaks_valid check((break_start is null and break_end is null) or (break_start>=open_time and break_end<=close_time and break_start<break_end));
alter table public.services add constraint service_values_valid check(price>=0 and duration_min between 5 and 1440 and length(name) between 1 and 120 and length(description)<=2000);
alter table public.services add column verified boolean not null default false;

create table public.customers(id uuid primary key default gen_random_uuid(),name text not null check(length(name) between 2 and 120), phone text not null unique check(phone ~ '^[0-9]{10,15}$'),email text,created_at timestamptz not null default now());
create table public.vehicles(id uuid primary key default gen_random_uuid(),customer_id uuid not null references public.customers(id),vehicle_type text not null check(vehicle_type in('car','moto')),brand text not null,model text not null,year text not null default '',color text not null default '',plate text not null default '',created_at timestamptz not null default now());
create index vehicles_customer_idx on public.vehicles(customer_id);
alter table public.appointments add column customer_id uuid references public.customers(id);
alter table public.appointments add column vehicle_id uuid references public.vehicles(id);
alter table public.appointments add column started_at timestamptz;
alter table public.appointments add column finished_at timestamptz;
alter table public.appointments add column adjustment_total numeric(10,2) not null default 0;
create index appointments_customer_idx on public.appointments(customer_id,start_at);
create index appointments_vehicle_idx on public.appointments(vehicle_id);
create table public.blocked_slots(id uuid primary key default gen_random_uuid(),start_at timestamptz not null,end_at timestamptz not null,reason text not null default '',check(end_at>start_at));
create index blocked_slots_start_idx on public.blocked_slots(start_at);
create table public.price_adjustments(id uuid primary key default gen_random_uuid(),appointment_id uuid not null references public.appointments(id) on delete cascade,kind text not null check(kind in('fixed','percent','discount')),value numeric(10,2) not null check(value>0),amount numeric(10,2) not null,reason text not null check(length(reason) between 2 and 500),created_at timestamptz not null default now());
create index price_adjustments_appt_idx on public.price_adjustments(appointment_id);
grant select,insert,update,delete on public.customers,public.vehicles,public.blocked_slots to authenticated;
grant select,insert on public.price_adjustments to authenticated;
grant all on public.customers,public.vehicles,public.blocked_slots,public.price_adjustments to service_role;
alter table public.customers enable row level security;
alter table public.vehicles enable row level security;
alter table public.blocked_slots enable row level security;
alter table public.price_adjustments enable row level security;
create policy "admin customers" on public.customers for all to authenticated using((select public.has_role((select auth.uid()),'admin'))) with check((select public.has_role((select auth.uid()),'admin')));
create policy "admin vehicles" on public.vehicles for all to authenticated using((select public.has_role((select auth.uid()),'admin'))) with check((select public.has_role((select auth.uid()),'admin')));
create policy "admin blocked slots" on public.blocked_slots for all to authenticated using((select public.has_role((select auth.uid()),'admin'))) with check((select public.has_role((select auth.uid()),'admin')));
create policy "admin read adjustments" on public.price_adjustments for select to authenticated using((select public.has_role((select auth.uid()),'admin')));
create policy "admin insert adjustments" on public.price_adjustments for insert to authenticated with check((select public.has_role((select auth.uid()),'admin')));

create or replace function public.validate_appointment() returns trigger language plpgsql security definer set search_path=public as $$
declare st public.app_settings%rowtype; h public.business_hours%rowtype; local_start timestamp; local_end timestamp; peak int; c uuid; v uuid;
begin
  perform pg_advisory_xact_lock(75075);
  if new.status not in('agendado','aguardando','iniciado','andamento','aguardando_finalizacao','finalizado','entregue','cancelado') then raise exception 'Status inválido'; end if;
  if new.status <> 'cancelado' and (TG_OP='INSERT' or new.start_at is distinct from old.start_at or new.end_at is distinct from old.end_at or old.status='cancelado') then
    select * into st from app_settings where id=1;
    local_start:=new.start_at at time zone 'America/Sao_Paulo'; local_end:=new.end_at at time zone 'America/Sao_Paulo';
    select * into h from business_hours where weekday=extract(dow from local_start);
    if new.start_at<=now() or new.end_at<=new.start_at or local_start::date>(now() at time zone 'America/Sao_Paulo')::date+st.max_advance_days then raise exception 'Data indisponível'; end if;
    if not coalesce(h.is_open,false) or local_start::time<h.open_time or local_end>local_start::date+h.close_time or exists(select 1 from blocked_dates where date=local_start::date) then raise exception 'Fora do horário de funcionamento'; end if;
    if h.break_start is not null and local_start<local_start::date+h.break_end and local_end>local_start::date+h.break_start then raise exception 'Horário de intervalo'; end if;
    if exists(select 1 from blocked_slots where start_at<new.end_at and end_at>new.start_at) then raise exception 'Horário bloqueado'; end if;
    with events as (
      select greatest(a.start_at,new.start_at) as t,1 as delta from appointments a where a.id<>new.id and a.status<>'cancelado' and a.start_at<new.end_at+make_interval(mins=>st.buffer_min) and a.end_at+make_interval(mins=>st.buffer_min)>new.start_at
      union all
      select least(a.end_at+make_interval(mins=>st.buffer_min),new.end_at+make_interval(mins=>st.buffer_min)) as t,-1 as delta from appointments a where a.id<>new.id and a.status<>'cancelado' and a.start_at<new.end_at+make_interval(mins=>st.buffer_min) and a.end_at+make_interval(mins=>st.buffer_min)>new.start_at
    ), grouped as(select t,sum(delta) as delta from events group by t), running as(select sum(delta) over(order by t) as n from grouped)
    select coalesce(max(n),0) into peak from running;
    if peak>=st.capacity then raise exception 'Horário indisponível'; end if;
  end if;
  if TG_OP='INSERT' then
    if length(new.customer_name)<2 or length(new.customer_name)>120 or new.phone !~ '^[0-9]{10,15}$' or length(new.notes)>2000 then raise exception 'Dados inválidos'; end if;
    insert into customers(name,phone,email) values(new.customer_name,new.phone,new.email) on conflict(phone) do update set name=excluded.name,email=excluded.email returning id into c;
    select id into v from vehicles where customer_id=c and vehicle_type=new.vehicle_type and brand=new.brand and model=new.model and plate=new.plate limit 1;
    if v is null then insert into vehicles(customer_id,vehicle_type,brand,model,year,color,plate) values(c,new.vehicle_type,new.brand,new.model,new.year,new.color,new.plate) returning id into v; end if;
    new.customer_id:=c;new.vehicle_id:=v;
  end if;
  if new.status in('iniciado','andamento') and new.started_at is null then new.started_at:=now(); end if;
  if new.status in('finalizado','entregue') and new.finished_at is null then new.finished_at:=now(); end if;
  return new;
end $$;
create trigger validate_appointment before insert or update on public.appointments for each row execute function public.validate_appointment();
revoke execute on function public.validate_appointment() from public,anon,authenticated;

create or replace function public.record_status() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if TG_OP='UPDATE' and new.status is distinct from old.status then
    insert into status_history(appointment_id,status,changed_by) values(new.id,new.status,coalesce(auth.uid()::text,'admin'));
  end if;
  return new;
end $$;
create trigger record_status after update on public.appointments for each row execute function public.record_status();
revoke execute on function public.record_status() from public,anon,authenticated;

create or replace function public.apply_price_adjustment() returns trigger language plpgsql security definer set search_path=public as $$
declare base numeric; old_total numeric;
begin
  select total into old_total from appointments where id=new.appointment_id for update;
  select coalesce(sum(price),0) into base from appointment_items where appointment_id=new.appointment_id;
  new.amount:=round(case when new.kind='percent' then base*new.value/100 when new.kind='discount' then -new.value else new.value end,2);
  if old_total+new.amount<0 then raise exception 'Desconto maior que o total'; end if;
  update appointments set total=total+new.amount,adjustment_total=adjustment_total+new.amount where id=new.appointment_id;
  return new;
end $$;
create trigger apply_price_adjustment before insert on public.price_adjustments for each row execute function public.apply_price_adjustment();
revoke execute on function public.apply_price_adjustment() from public,anon,authenticated;
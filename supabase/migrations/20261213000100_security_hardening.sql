-- Tighten app settings access, role lookup, and self-discount protection.
revoke all on table public.app_settings from anon, authenticated, public;
grant select, update on table public.app_settings to authenticated;
alter table public.app_settings enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security invoker
set search_path = public
as $$
  select auth.uid() = _user_id
     and exists (
       select 1 from public.user_roles
       where user_id = _user_id and role = _role
     );
$$;
revoke all on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create or replace function public.apply_price_adjustment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base numeric;
  old_total numeric;
  booking_phone text;
  booking_email text;
  caller_phone text;
  caller_email text;
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'admin'::public.app_role) then
    raise exception 'Acesso não autorizado para alterar valores';
  end if;

  select a.total, regexp_replace(coalesce(a.phone, ''), '\\D', '', 'g'), lower(coalesce(a.email, ''))
    into old_total, booking_phone, booking_email
  from public.appointments a
  where a.id = new.appointment_id
  for update;

  select regexp_replace(coalesce(u.phone, ''), '\\D', '', 'g'), lower(coalesce(u.email, ''))
    into caller_phone, caller_email
  from auth.users u
  where u.id = auth.uid();

  if (caller_phone <> '' and booking_phone <> '' and caller_phone = booking_phone)
     or (caller_email <> '' and booking_email <> '' and caller_email = booking_email) then
    raise exception 'Não é permitido alterar o valor do próprio agendamento';
  end if;

  select coalesce(sum(price), 0)
    into base
  from public.appointment_items
  where appointment_id = new.appointment_id;

  new.amount := round(
    case
      when new.kind = 'percent' then base * new.value / 100
      when new.kind = 'discount' then -new.value
      else new.value
    end,
    2
  );

  if old_total + new.amount < 0 then
    raise exception 'Desconto maior que o total';
  end if;

  update public.appointments
  set total = total + new.amount,
      adjustment_total = adjustment_total + new.amount
  where id = new.appointment_id;

  return new;
end;
$$;

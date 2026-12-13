create or replace function public.book_appointment(p jsonb,p_service_ids uuid[]) returns table(code text,id uuid) language plpgsql security definer set search_path=public as $$
declare v_dur int;v_total numeric;v_count int;v_start timestamptz;v_id uuid;v_code text;v_vt text;
begin
 perform pg_advisory_xact_lock(75075);
 v_start:=(p->>'start_at')::timestamptz;v_vt:=p->>'vehicle_type';
 if coalesce(array_length(p_service_ids,1),0)=0 then raise exception 'Selecione ao menos um serviço';end if;
 select count(*),sum(duration_min),sum(price) into v_count,v_dur,v_total from services where services.id=any(p_service_ids) and active and verified and (vehicle_type='both' or vehicle_type=v_vt);
 if v_count<>array_length(p_service_ids,1) or not exists(select 1 from services where services.id=any(p_service_ids) and not is_addon) then raise exception 'Serviço indisponível';end if;
 v_code:='G075-'||upper(replace(gen_random_uuid()::text,'-',''));
 insert into appointments(code,customer_name,phone,email,vehicle_type,brand,model,year,color,plate,start_at,end_at,duration_min,total,notes)
 values(v_code,p->>'customer_name',p->>'phone',nullif(p->>'email',''),v_vt,p->>'brand',p->>'model',coalesce(p->>'year',''),coalesce(p->>'color',''),upper(coalesce(p->>'plate','')),v_start,v_start+make_interval(mins=>v_dur),v_dur,v_total,coalesce(p->>'notes','')) returning appointments.id into v_id;
 insert into appointment_items(appointment_id,service_id,name,price,duration_min,is_addon) select v_id,s.id,s.name,s.price,s.duration_min,s.is_addon from services s where s.id=any(p_service_ids);
 insert into status_history(appointment_id,status,changed_by) values(v_id,'agendado','cliente');
 return query select v_code,v_id;
end $$;
revoke execute on function public.book_appointment(jsonb,uuid[]) from public,anon,authenticated;
grant execute on function public.book_appointment(jsonb,uuid[]) to service_role;
alter policy "public read active services" on public.services using(active and verified);
alter policy "auth read services" on public.services using((active and verified) or (select public.has_role((select auth.uid()),'admin')));
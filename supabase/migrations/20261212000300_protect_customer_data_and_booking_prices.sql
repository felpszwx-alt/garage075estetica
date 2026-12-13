
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public
AS $$
  SELECT _user_id = auth.uid()
     AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;

CREATE OR REPLACE FUNCTION public.validate_appointment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  st public.app_settings%rowtype; h public.business_hours%rowtype;
  local_start timestamp; local_end timestamp; peak int; c uuid; v uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(75075);
  IF new.status NOT IN ('agendado','aguardando','iniciado','andamento','aguardando_finalizacao','finalizado','entregue','cancelado') THEN RAISE EXCEPTION 'Status inválido'; END IF;
  IF new.status <> 'cancelado' AND (TG_OP='INSERT' OR new.start_at IS DISTINCT FROM old.start_at OR new.end_at IS DISTINCT FROM old.end_at OR old.status='cancelado') THEN
    SELECT * INTO st FROM public.app_settings WHERE id=1;
    local_start:=new.start_at AT TIME ZONE 'America/Sao_Paulo'; local_end:=new.end_at AT TIME ZONE 'America/Sao_Paulo';
    SELECT * INTO h FROM public.business_hours WHERE weekday=extract(dow FROM local_start);
    IF new.start_at<=now() OR new.end_at<=new.start_at OR local_start::date>(now() AT TIME ZONE 'America/Sao_Paulo')::date+st.max_advance_days THEN RAISE EXCEPTION 'Data indisponível'; END IF;
    IF NOT coalesce(h.is_open,false) OR local_start::time<h.open_time OR local_end>local_start::date+h.close_time OR EXISTS(SELECT 1 FROM public.blocked_dates WHERE date=local_start::date) THEN RAISE EXCEPTION 'Fora do horário de funcionamento'; END IF;
    IF h.break_start IS NOT NULL AND local_start<local_start::date+h.break_end AND local_end>local_start::date+h.break_start THEN RAISE EXCEPTION 'Horário de intervalo'; END IF;
    IF EXISTS(SELECT 1 FROM public.blocked_slots WHERE start_at<new.end_at AND end_at>new.start_at) THEN RAISE EXCEPTION 'Horário bloqueado'; END IF;
    WITH events AS (
      SELECT greatest(a.start_at,new.start_at) t,1 delta FROM public.appointments a WHERE a.id<>new.id AND a.status<>'cancelado' AND a.start_at<new.end_at+make_interval(mins=>st.buffer_min) AND a.end_at+make_interval(mins=>st.buffer_min)>new.start_at
      UNION ALL
      SELECT least(a.end_at+make_interval(mins=>st.buffer_min),new.end_at+make_interval(mins=>st.buffer_min)) t,-1 delta FROM public.appointments a WHERE a.id<>new.id AND a.status<>'cancelado' AND a.start_at<new.end_at+make_interval(mins=>st.buffer_min) AND a.end_at+make_interval(mins=>st.buffer_min)>new.start_at
    ), grouped AS (SELECT t,sum(delta) delta FROM events GROUP BY t), running AS (SELECT sum(delta) OVER(ORDER BY t) n FROM grouped)
    SELECT coalesce(max(n),0) INTO peak FROM running;
    IF peak>=st.capacity THEN RAISE EXCEPTION 'Horário indisponível'; END IF;
  END IF;
  IF TG_OP='INSERT' THEN
    IF length(new.customer_name)<2 OR length(new.customer_name)>120 OR new.phone !~ '^[0-9]{10,15}$' OR length(new.notes)>2000 THEN RAISE EXCEPTION 'Dados inválidos'; END IF;
    SELECT id INTO c FROM public.customers WHERE phone=new.phone LIMIT 1;
    IF c IS NULL THEN
      INSERT INTO public.customers(name,phone,email) VALUES(new.customer_name,new.phone,new.email)
      ON CONFLICT(phone) DO NOTHING RETURNING id INTO c;
      IF c IS NULL THEN SELECT id INTO c FROM public.customers WHERE phone=new.phone LIMIT 1; END IF;
    END IF;
    SELECT id INTO v FROM public.vehicles WHERE customer_id=c AND vehicle_type=new.vehicle_type AND brand=new.brand AND model=new.model AND plate=new.plate LIMIT 1;
    IF v IS NULL THEN INSERT INTO public.vehicles(customer_id,vehicle_type,brand,model,year,color,plate) VALUES(c,new.vehicle_type,new.brand,new.model,new.year,new.color,new.plate) RETURNING id INTO v; END IF;
    new.customer_id:=c; new.vehicle_id:=v;
  END IF;
  IF new.status IN('iniciado','andamento') AND new.started_at IS NULL THEN new.started_at:=now(); END IF;
  IF new.status IN('finalizado','entregue') AND new.finished_at IS NULL THEN new.finished_at:=now(); END IF;
  RETURN new;
END;
$$;

CREATE OR REPLACE FUNCTION public.prevent_own_booking_price_changes()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=public
AS $$
DECLARE
  v_appointment_id uuid;
  v_email text:=lower(coalesce(auth.jwt()->>'email',''));
  v_phone text:=regexp_replace(coalesce(auth.jwt()->>'phone',''),'[^0-9]','','g');
  b_email text; b_phone text;
BEGIN
  IF auth.uid() IS NULL THEN IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF; END IF;
  IF TG_TABLE_NAME='appointments' THEN v_appointment_id:=OLD.id;
  ELSIF TG_OP='DELETE' THEN v_appointment_id:=OLD.appointment_id;
  ELSE v_appointment_id:=NEW.appointment_id; END IF;
  SELECT lower(coalesce(email,'')),regexp_replace(coalesce(phone,''),'[^0-9]','','g')
    INTO b_email,b_phone FROM public.appointments WHERE id=v_appointment_id;
  IF (v_email<>'' AND b_email<>'' AND v_email=b_email) OR (v_phone<>'' AND b_phone<>'' AND v_phone=b_phone) THEN
    RAISE EXCEPTION 'Não é permitido alterar preços do próprio agendamento';
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$;

DROP TRIGGER IF EXISTS prevent_own_booking_total_change ON public.appointments;
CREATE TRIGGER prevent_own_booking_total_change BEFORE UPDATE OF total,adjustment_total ON public.appointments
FOR EACH ROW EXECUTE FUNCTION public.prevent_own_booking_price_changes();
DROP TRIGGER IF EXISTS prevent_own_booking_item_price_change ON public.appointment_items;
CREATE TRIGGER prevent_own_booking_item_price_change BEFORE INSERT OR UPDATE OR DELETE ON public.appointment_items
FOR EACH ROW EXECUTE FUNCTION public.prevent_own_booking_price_changes();

CREATE OR REPLACE FUNCTION public.prevent_own_service_price_change()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=public
AS $$
DECLARE v_email text:=lower(coalesce(auth.jwt()->>'email','')); v_phone text:=regexp_replace(coalesce(auth.jwt()->>'phone',''),'[^0-9]','','g');
BEGIN
  IF auth.uid() IS NULL OR NEW.price IS NOT DISTINCT FROM OLD.price THEN RETURN NEW; END IF;
  IF EXISTS(SELECT 1 FROM public.appointment_items i JOIN public.appointments a ON a.id=i.appointment_id
    WHERE i.service_id=OLD.id AND ((v_email<>'' AND lower(coalesce(a.email,''))=v_email)
      OR (v_phone<>'' AND regexp_replace(coalesce(a.phone,''),'[^0-9]','','g')=v_phone))) THEN
    RAISE EXCEPTION 'Não é permitido alterar o preço de um serviço já agendado pela própria conta';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS prevent_own_service_price_change ON public.services;
CREATE TRIGGER prevent_own_service_price_change BEFORE UPDATE OF price ON public.services
FOR EACH ROW EXECUTE FUNCTION public.prevent_own_service_price_change();

CREATE OR REPLACE FUNCTION public.apply_price_adjustment()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=public
AS $$
DECLARE
  base numeric; old_total numeric; booking_phone text; booking_email text;
  caller_phone text:=regexp_replace(coalesce(auth.jwt()->>'phone',''),'[^0-9]','','g');
  caller_email text:=lower(coalesce(auth.jwt()->>'email',''));
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin'::public.app_role) THEN RAISE EXCEPTION 'Acesso não autorizado para alterar valores'; END IF;
  SELECT a.total,regexp_replace(coalesce(a.phone,''),'[^0-9]','','g'),lower(coalesce(a.email,''))
    INTO old_total,booking_phone,booking_email FROM public.appointments a WHERE a.id=new.appointment_id FOR UPDATE;
  IF (caller_phone<>'' AND booking_phone<>'' AND caller_phone=booking_phone) OR (caller_email<>'' AND booking_email<>'' AND caller_email=booking_email) THEN
    RAISE EXCEPTION 'Não é permitido alterar o valor do próprio agendamento';
  END IF;
  SELECT coalesce(sum(price),0) INTO base FROM public.appointment_items WHERE appointment_id=new.appointment_id;
  IF new.value<=0 OR new.kind NOT IN('percent','discount','fixed') THEN RAISE EXCEPTION 'Ajuste inválido'; END IF;
  new.amount:=round(CASE WHEN new.kind='percent' THEN base*new.value/100 WHEN new.kind='discount' THEN -new.value ELSE new.value END,2);
  IF old_total+new.amount<0 THEN RAISE EXCEPTION 'Desconto maior que o total'; END IF;
  UPDATE public.appointments SET total=total+new.amount,adjustment_total=adjustment_total+new.amount WHERE id=new.appointment_id;
  RETURN new;
END;
$$;

DROP POLICY IF EXISTS "Admins can read app settings" ON public.app_settings;
DROP POLICY IF EXISTS "admin write settings" ON public.app_settings;
CREATE POLICY "Admins can read app settings" ON public.app_settings FOR SELECT TO authenticated
USING (EXISTS(SELECT 1 FROM public.user_roles ur WHERE ur.user_id=auth.uid() AND ur.role='admin'::public.app_role));
CREATE POLICY "admin write settings" ON public.app_settings FOR UPDATE TO authenticated
USING (EXISTS(SELECT 1 FROM public.user_roles ur WHERE ur.user_id=auth.uid() AND ur.role='admin'::public.app_role))
WITH CHECK (EXISTS(SELECT 1 FROM public.user_roles ur WHERE ur.user_id=auth.uid() AND ur.role='admin'::public.app_role));
REVOKE ALL ON public.app_settings FROM anon,PUBLIC;
GRANT SELECT,UPDATE ON public.app_settings TO authenticated;
REVOKE ALL ON public.appointments,public.appointment_items,public.appointment_photos,public.customers,public.price_adjustments,public.user_roles FROM anon;

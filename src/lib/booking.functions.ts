import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { computeSlots, toInstant, onlyDigits } from "./slots";
import { bookingSchema } from "./booking.schemas";

export const getPublicCatalog = createServerFn({ method: "GET" }).handler(async () => {
  const { publicDb } = await import("./booking.server");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = publicDb();
  const [s, h, b, settings] = await Promise.all([
    db.from("services").select("id,name,category,description,price,duration_min,vehicle_type,image_url,is_addon").eq("active", true).eq("verified", true).order("category").order("name"),
    db.from("business_hours").select("*").order("weekday"),
    db.from("blocked_dates").select("date"),
    // app_settings contains private contact details; read only this public setting server-side.
    supabaseAdmin.from("app_settings").select("max_advance_days,message_template").eq("id", 1).single(),
  ]);
  if (s.error || h.error || b.error || settings.error) throw new Error("Não foi possível carregar os serviços");
  return {
    settings: settings.data,
    services: (s.data ?? []).map((x) => ({ ...x, price: Number(x.price) })),
    hours: h.data ?? [],
    blocked: (b.data ?? []).map((x) => x.date),
  };
});

export const getSlots = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), durationMin: z.number().int().min(1).max(1440) }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const weekday = new Date(`${data.date}T12:00:00-03:00`).getUTCDay();
    const [{ data: h }, { data: st }, { data: bl }] = await Promise.all([
      db.from("business_hours").select("*").eq("weekday", weekday).maybeSingle(),
      db.from("app_settings").select("*").eq("id", 1).maybeSingle(),
      db.from("blocked_dates").select("id").eq("date", data.date).maybeSingle(),
    ]);
    if (!h || !h.is_open || bl || toInstant(data.date, "00:00") > Date.now() + (st?.max_advance_days ?? 60) * 86400000) return { slots: [] as string[] };
    const dayStart = new Date(toInstant(data.date, "00:00")).toISOString();
    const dayEnd = new Date(toInstant(data.date, "00:00") + 86400000).toISOString();
    const { data: appts } = await db.from("appointments").select("start_at,end_at").neq("status", "cancelado").lt("start_at", dayEnd).gt("end_at", dayStart);
    const { data: blocked } = await db.from("blocked_slots").select("start_at,end_at").lt("start_at", dayEnd).gt("end_at", dayStart);
    const slots = computeSlots({
      date: data.date, open: h.open_time, close: h.close_time,
      intervalMin: st?.slot_interval_min ?? 30, durationMin: data.durationMin, capacity: st?.capacity ?? 1,
      busy: (appts ?? []).map((a) => ({ start: new Date(a.start_at).getTime(), end: new Date(a.end_at).getTime() })),
      blocked: (blocked ?? []).map((a) => ({ start: new Date(a.start_at).getTime(), end: new Date(a.end_at).getTime() })),
      bufferMin: st?.buffer_min ?? 0,
      ...(h.break_start && h.break_end ? { pause: { start: toInstant(data.date, h.break_start), end: toInstant(data.date, h.break_end) } } : {}),
      now: Date.now(),
    });
    return { slots };
  });

export const createBooking = createServerFn({ method: "POST" })
  .inputValidator((d) => bookingSchema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const start_at = new Date(toInstant(data.date, data.time)).toISOString();
    const { service_ids, date: _d, time: _t, ...rest } = data;
    const { data: res, error } = await db.rpc("book_appointment", {
      p: { ...rest, phone: onlyDigits(data.phone), start_at },
      p_service_ids: service_ids,
    });
    if (error) {
      const messages = ["Serviço indisponível", "Horário indisponível", "Horário bloqueado", "Data indisponível", "Fora do horário de funcionamento", "Horário de intervalo", "Dados inválidos"];
      console.error("Booking failed", error.code);
      return { ok: false as const, error: messages.find((m) => error.message.includes(m)) ?? "Não foi possível confirmar. Tente novamente." };
    }
    const row = res?.[0];
    if (!row) return { ok: false as const, error: "Falha ao agendar" };
    if (!data.trap) {
      const { notifyOwner } = await import("@lovable.dev/email-js");
      await notifyOwner({ subject: "GARAGE075 — novo agendamento", text: `Novo agendamento ${row.code}\n${data.customer_name}\nTelefone: ${data.phone}\nVeículo: ${data.brand} ${data.model}\nData: ${data.date} às ${data.time}\nObservações e logística: ${data.notes || "Nenhuma"}`, ...(data.email ? { replyTo: data.email } : {}) }, { apiKey: process.env["LOVABLE_API_KEY"], idempotencyKey: `booking-${row.id}` });
    }
    return { ok: true as const, code: row.code };
  });

export const trackAppointment = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ code: z.string().trim().min(4).max(40), phone: z.string().trim().min(8).max(20) }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: a } = await db
      .from("appointments")
      .select("id,code,customer_name,vehicle_type,brand,model,year,color,plate,start_at,end_at,duration_min,total,notes,status,appointment_items(name,price,is_addon),status_history(status,created_at)")
      .eq("code", data.code.toUpperCase())
      .eq("phone", onlyDigits(data.phone))
      .maybeSingle();
    if (!a) return { found: false as const };
    let photos: { url: string; downloadUrl: string; caption: string }[] = [];
    if (a.status !== "cancelado") {
      const { data: ph } = await db.from("appointment_photos").select("path,caption").eq("appointment_id", a.id).eq("published", true).order("created_at", { ascending: true });
      if (ph?.length) {
        const storage = db.storage.from("vehicle-photos");
        const [view, download] = await Promise.all([
          storage.createSignedUrls(ph.map((p) => p.path), 7 * 24 * 60 * 60),
          storage.createSignedUrls(ph.map((p) => p.path), 7 * 24 * 60 * 60, { download: true }),
        ]);
        photos = (view.data ?? []).map((s, i) => ({
          url: s.signedUrl ?? "",
          downloadUrl: download.data?.[i]?.signedUrl ?? "",
          caption: ph[i]?.caption ?? "",
        })).filter((p) => p.url);
      }
    }
    const { id: _id, ...pub } = a;
    return {
      found: true as const,
      appt: {
        ...pub,
        total: Number(a.total),
        appointment_items: a.appointment_items.map((i) => ({ ...i, price: Number(i.price) })),
        status_history: [...a.status_history].sort((x, y) => x.created_at.localeCompare(y.created_at)),
      },
      photos,
    };
  });

export const getGallery = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data, error } = await db.from("appointment_photos").select("path,caption,appointments!inner(status)").eq("published",true).in("appointments.status",["finalizado","entregue"]).order("created_at",{ascending:false}).limit(12);
  if(error) throw new Error("Não foi possível carregar a galeria");
  if(!data?.length) return [];
  const {data:signed}=await db.storage.from("vehicle-photos").createSignedUrls(data.map(p=>p.path),3600);
  return data.map((p,i)=>({caption:p.caption,url:signed?.[i]?.signedUrl??""})).filter(p=>p.url);
});

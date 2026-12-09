import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { computeSlots, toInstant, onlyDigits } from "./slots";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export const getPublicCatalog = createServerFn({ method: "GET" }).handler(async () => {
  const db = await admin();
  const [s, h, b] = await Promise.all([
    db.from("services").select("id,name,category,description,price,duration_min,vehicle_type,image_url,is_addon").eq("active", true).order("category").order("name"),
    db.from("business_hours").select("*").order("weekday"),
    db.from("blocked_dates").select("date"),
  ]);
  return {
    services: (s.data ?? []).map((x) => ({ ...x, price: Number(x.price) })),
    hours: h.data ?? [],
    blocked: (b.data ?? []).map((x) => x.date),
  };
});

export const getSlots = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), durationMin: z.number().int().min(1).max(1440) }).parse(d))
  .handler(async ({ data }) => {
    const db = await admin();
    const weekday = new Date(`${data.date}T12:00:00-03:00`).getUTCDay();
    const [{ data: h }, { data: st }, { data: bl }] = await Promise.all([
      db.from("business_hours").select("*").eq("weekday", weekday).maybeSingle(),
      db.from("app_settings").select("*").eq("id", 1).maybeSingle(),
      db.from("blocked_dates").select("id").eq("date", data.date).maybeSingle(),
    ]);
    if (!h || !h.is_open || bl) return { slots: [] as string[] };
    const dayStart = new Date(toInstant(data.date, "00:00")).toISOString();
    const dayEnd = new Date(toInstant(data.date, "00:00") + 86400000).toISOString();
    const { data: appts } = await db.from("appointments").select("start_at,end_at").neq("status", "cancelado").lt("start_at", dayEnd).gt("end_at", dayStart);
    const slots = computeSlots({
      date: data.date, open: h.open_time, close: h.close_time,
      intervalMin: st?.slot_interval_min ?? 30, durationMin: data.durationMin, capacity: st?.capacity ?? 1,
      busy: (appts ?? []).map((a) => ({ start: new Date(a.start_at).getTime(), end: new Date(a.end_at).getTime() })),
      now: Date.now(),
    });
    return { slots };
  });

const bookingSchema = z.object({
  customer_name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(10).max(20),
  email: z.string().trim().email().max(255).or(z.literal("")),
  vehicle_type: z.enum(["car", "moto"]),
  brand: z.string().trim().min(1).max(60),
  model: z.string().trim().min(1).max(60),
  year: z.string().trim().max(10),
  color: z.string().trim().max(40),
  plate: z.string().trim().max(10),
  notes: z.string().trim().max(2000),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  service_ids: z.array(z.string().uuid()).min(1).max(30),
});

export const createBooking = createServerFn({ method: "POST" })
  .inputValidator((d) => bookingSchema.parse(d))
  .handler(async ({ data }) => {
    const db = await admin();
    const start_at = new Date(toInstant(data.date, data.time)).toISOString();
    const { service_ids, date: _d, time: _t, ...rest } = data;
    const { data: res, error } = await db.rpc("book_appointment", {
      p: { ...rest, phone: onlyDigits(data.phone), start_at },
      p_service_ids: service_ids,
    });
    if (error) return { ok: false as const, error: error.message };
    const row = res?.[0];
    if (!row) return { ok: false as const, error: "Falha ao agendar" };
    return { ok: true as const, code: row.code };
  });

export const trackAppointment = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ code: z.string().trim().min(4).max(20), phone: z.string().trim().min(8).max(20) }).parse(d))
  .handler(async ({ data }) => {
    const db = await admin();
    const { data: a } = await db
      .from("appointments")
      .select("id,code,customer_name,vehicle_type,brand,model,year,color,plate,start_at,end_at,duration_min,total,notes,status,appointment_items(name,price,is_addon),status_history(status,created_at)")
      .eq("code", data.code.toUpperCase())
      .eq("phone", onlyDigits(data.phone))
      .maybeSingle();
    if (!a) return { found: false as const };
    let photos: { url: string; caption: string }[] = [];
    if (a.status === "finalizado" || a.status === "entregue") {
      const { data: ph } = await db.from("appointment_photos").select("path,caption").eq("appointment_id", a.id);
      if (ph?.length) {
        const { data: signed } = await db.storage.from("vehicle-photos").createSignedUrls(ph.map((p) => p.path), 3600);
        photos = (signed ?? []).map((s, i) => ({ url: s.signedUrl ?? "", caption: ph[i]?.caption ?? "" })).filter((p) => p.url);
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


import { z } from "zod";
export const bookingSchema = z.object({
  trap: z.string().max(200).optional(),
  customer_name: z.string().trim().min(2, "Informe seu nome completo").max(120),
  phone: z.string().transform((s) => s.replace(/\D/g, "")).pipe(z.string().regex(/^\d{10,15}$/, "Informe um telefone válido")),
  email: z.string().trim().email("E-mail inválido").max(255).or(z.literal("")),
  vehicle_type: z.enum(["car", "moto"]),
  brand: z.string().trim().min(1).max(60), model: z.string().trim().min(1).max(60),
  year: z.string().trim().max(10), color: z.string().trim().max(40), plate: z.string().trim().max(10),
  notes: z.string().trim().max(2000),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), time: z.string().regex(/^\d{2}:\d{2}$/),
  service_ids: z.array(z.string().uuid()).min(1).max(30),
});
export const serviceSchema = z.object({
  id: z.string().uuid().optional(), name: z.string().trim().min(1).max(120),
  category: z.string().trim().min(1).max(120), description: z.string().trim().max(2000),
  price: z.number().min(0).max(999999), duration_min: z.number().int().min(5).max(1440),
  vehicle_type: z.enum(["car", "moto", "both"]),
  image_url: z.string().url().startsWith("https://").nullable(),
  is_addon: z.boolean(), active: z.boolean(), verified: z.boolean(),
});

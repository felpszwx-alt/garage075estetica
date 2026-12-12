import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { serviceSchema } from "./booking.schemas";
export const saveService = createServerFn({ method: "POST" })
 .middleware([requireSupabaseAuth])
 .inputValidator((d) => serviceSchema.parse(d))
 .handler(async ({ data, context }) => {
  const { data: admin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!admin) throw new Error("Acesso não autorizado");
  const { id, ...row } = data;
  const result = id ? await context.supabase.from("services").update(row).eq("id", id) : await context.supabase.from("services").insert(row);
  if (result.error) throw new Error("Não foi possível salvar o serviço");
  return { ok: true };
 });

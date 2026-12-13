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


export const inviteAdministrator = createServerFn({ method: "POST" })
 .middleware([requireSupabaseAuth])
 .inputValidator((d) => z.object({ email: z.string().trim().email().max(254) }).parse(d))
 .handler(async ({ data, context }) => {
  const { data: allowed, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (roleError || !allowed) throw new Error("Somente um administrador pode cadastrar outro administrador.");

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const email = data.email.toLowerCase();
  const { data: invited, error: inviteError } = await supabaseAdmin.auth.admin.inviteUserByEmail(email);
  if (inviteError || !invited.user) {
    throw new Error(inviteError?.message?.includes("already") ? "Este e-mail já possui uma conta. Peça para a pessoa entrar primeiro ou use outro e-mail." : "Não foi possível enviar o convite. Confira o e-mail e tente novamente.");
  }

  const { error: insertError } = await supabaseAdmin.from("user_roles").insert({ user_id: invited.user.id, role: "admin" });
  if (insertError) {
    await supabaseAdmin.auth.admin.deleteUser(invited.user.id);
    throw new Error("O convite não pôde ser concluído. Nenhuma permissão foi concedida.");
  }
  return { ok: true as const, email };
 });

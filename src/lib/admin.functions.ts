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

  // Convites ficam limitados a domínios previamente autorizados no servidor.
  // Sem configuração explícita, somente o mesmo domínio do administrador que convida.
  const { data: callerResult, error: callerLookupError } = await supabaseAdmin.auth.admin.getUserById(context.userId);
  const callerEmail = callerResult.user?.email?.toLowerCase() ?? "";
  const callerDomain = callerEmail.split("@")[1] ?? "";
  if (callerLookupError || !callerDomain) throw new Error("Não foi possível validar o domínio do administrador.");
  const configuredDomains = (process.env["ADMIN_INVITE_ALLOWED_DOMAINS"] ?? "")
    .split(",").map((domain) => domain.trim().toLowerCase()).filter(Boolean);
  const allowedDomains = configuredDomains.length ? configuredDomains : [callerDomain];
  const targetDomain = email.split("@")[1] ?? "";
  if (!allowedDomains.includes(targetDomain)) {
    throw new Error("Este domínio não está autorizado para convites administrativos.");
  }

  const { data: users, error: usersError } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (usersError) throw new Error("Não foi possível verificar se este e-mail já possui cadastro.");

  let targetUser = users.users.find((u) => u.email?.toLowerCase() === email);
  let invited = false;
  if (!targetUser) {
    const { data: invitation, error: inviteError } = await supabaseAdmin.auth.admin.inviteUserByEmail(email);
    if (inviteError || !invitation.user) {
      throw new Error("Não foi possível enviar o convite. Confira o e-mail e tente novamente.");
    }
    targetUser = invitation.user;
    invited = true;
  }

  const { data: existingRole, error: existingRoleError } = await supabaseAdmin
    .from("user_roles").select("id").eq("user_id", targetUser.id).eq("role", "admin").maybeSingle();
  if (existingRoleError) {
    if (invited) await supabaseAdmin.auth.admin.deleteUser(targetUser.id);
    throw new Error("Não foi possível verificar as permissões desta conta.");
  }
  if (existingRole) {
    if (invited) await supabaseAdmin.auth.admin.deleteUser(targetUser.id);
    throw new Error("Este usuário já é administrador.");
  }

  const { error: insertError } = await supabaseAdmin.from("user_roles").insert({ user_id: targetUser.id, role: "admin" });
  if (insertError) {
    if (invited) await supabaseAdmin.auth.admin.deleteUser(targetUser.id);
    throw new Error("Não foi possível conceder acesso administrativo.");
  }
  return { ok: true as const, email, invited };
 });

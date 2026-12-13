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


export const listAdministrators = createServerFn({ method: "GET" })
 .middleware([requireSupabaseAuth])
 .handler(async ({ context }) => {
  const { data: allowed, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (roleError || !allowed) throw new Error("Acesso não autorizado.");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: roles, error } = await supabaseAdmin.from("user_roles").select("user_id").eq("role", "admin");
  if (error) throw new Error("Não foi possível listar administradores.");
  const entries = await Promise.all((roles ?? []).map(async (r) => {
    const { data } = await supabaseAdmin.auth.admin.getUserById(r.user_id);
    return { userId: r.user_id, email: data.user?.email ?? "E-mail não disponível", createdAt: data.user?.created_at ?? "" };
  }));
  return entries;
 });

export const removeAdministrator = createServerFn({ method: "POST" })
 .middleware([requireSupabaseAuth])
 .inputValidator((d) => z.object({ userId: z.string().uuid() }).parse(d))
 .handler(async ({ data, context }) => {
  const { data: allowed, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (roleError || !allowed) throw new Error("Acesso não autorizado.");
  if (data.userId === context.userId) throw new Error("Você não pode remover seu próprio acesso por esta tela.");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { count, error: countError } = await supabaseAdmin.from("user_roles").select("id", { count: "exact", head: true }).eq("role", "admin");
  if (countError) throw new Error("Não foi possível verificar os administradores.");
  if ((count ?? 0) <= 1) throw new Error("O último administrador não pode ser removido.");
  const { error } = await supabaseAdmin.from("user_roles").delete().eq("user_id", data.userId).eq("role", "admin");
  if (error) throw new Error("Não foi possível revogar o acesso administrativo.");
  return { ok: true as const };
 });

export const setPhotoPublished = createServerFn({ method: "POST" })
 .middleware([requireSupabaseAuth])
 .inputValidator((d) => z.object({ photoId: z.string().uuid(), published: z.boolean() }).parse(d))
 .handler(async ({ data, context }) => {
  const { data: allowed, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (roleError || !allowed) throw new Error("Acesso não autorizado.");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: photo, error: photoError } = await supabaseAdmin.from("appointment_photos").select("id,path").eq("id", data.photoId).maybeSingle();
  if (photoError || !photo) throw new Error("Foto não encontrada.");
  const { error: updateError } = await supabaseAdmin.from("appointment_photos").update({ published: data.published }).eq("id", data.photoId);
  if (updateError) throw new Error("Não foi possível atualizar a publicação da foto.");
  if (!data.published) {
    // Removing the object invalidates already-issued signed links immediately.
    const { error: removeError } = await supabaseAdmin.storage.from("vehicle-photos").remove([photo.path]);
    if (removeError) throw new Error("A foto foi retirada da galeria, mas não foi possível revogar o arquivo. Tente novamente.");
    await supabaseAdmin.from("appointment_photos").delete().eq("id", data.photoId);
  }
  return { ok: true as const };
 });

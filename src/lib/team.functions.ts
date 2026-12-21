import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { linkOrigin } from "./app-url";

const invite = z.object({
  email: z.string().trim().email().max(255),
  first_name: z.string().trim().min(1).max(80),
  job_title: z.string().trim().min(1).max(120),
  schedule: z.string().trim().max(120),
  weekly_hours: z.number().min(0).max(60),
  work_days: z.array(z.number().int().min(1).max(7)).max(7),
  role: z.enum(["admin", "collaborateur"]),
});

export const inviteMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => invite.parse(d))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("is_admin");
    if (!isAdmin) return { ok: false as const, error: "Réservé aux administrateurs." };
    const origin = linkOrigin(getRequestHeader("origin"));
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: created, error } = await supabaseAdmin.auth.admin.inviteUserByEmail(data.email, {
      data: { first_name: data.first_name },
      redirectTo: `${origin}/reset-password`,
    });
    if (error || !created.user) {
      console.error("Invitation refusée", error?.message);
      const code = `${error?.code ?? ""} ${error?.status ?? ""} ${error?.message ?? ""}`;
      const message = /email_exists|already|registered/i.test(code)
        ? "Cette adresse e-mail a déjà un compte dans l'équipe."
        : /rate_limit|rate limit|\b429\b/i.test(code)
          ? "Trop d'e-mails envoyés en peu de temps : l'invitation n'est pas partie. Réessayez dans une heure."
          : /could not be delivered|suppress|bounce/i.test(code)
            ? "Cette adresse e-mail n'existe pas ou refuse les messages. Vérifiez son orthographe."
          : /email_address_invalid|email_address_not_authorized|validation_failed|invalid/i.test(code)
            ? "Cette adresse e-mail est refusée. Vérifiez son orthographe."
            : "L'invitation n'a pas pu être envoyée. Réessayez dans quelques minutes.";
      return { ok: false as const, error: message };
    }
    const id = created.user.id;
    await supabaseAdmin
      .from("profiles")
      .update({ first_name: data.first_name, job_title: data.job_title, schedule: data.schedule, weekly_hours: data.weekly_hours, work_days: data.work_days })
      .eq("id", id);
    await supabaseAdmin.from("user_roles").upsert({ user_id: id, role: data.role }, { onConflict: "user_id,role" });
    return { ok: true as const };
  });

export const setMemberRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ user_id: z.string().uuid(), admin: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("is_admin");
    if (!isAdmin) return { ok: false as const, error: "Réservé aux administrateurs." };
    if (data.user_id === context.userId) return { ok: false as const, error: "Vous ne pouvez pas modifier vos propres droits." };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("user_roles").delete().eq("user_id", data.user_id);
    const { error } = await supabaseAdmin.from("user_roles").insert({ user_id: data.user_id, role: data.admin ? "admin" : "collaborateur" });
    if (error) return { ok: false as const, error: "Le changement de droits a échoué." };
    return { ok: true as const };
  });

export const approveMemberAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ user_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("approve_member_access", { _user: data.user_id });
    if (error) return { ok: false as const, error: "La demande n’a pas pu être validée. Vérifiez qu’elle est toujours en attente." };
    return { ok: true as const };
  });

/** Renvoie un lien de création de mot de passe à une personne invitée qui n'a pas terminé son inscription. */
export const resendInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ user_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("is_admin");
    if (!isAdmin) return { ok: false as const, error: "Réservé aux administrateurs." };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: profile } = await supabaseAdmin.from("profiles").select("active, access_approved, access_requested_at").eq("id", data.user_id).single();
    if (!profile || !profile.active || profile.access_approved || profile.access_requested_at) return { ok: false as const, error: "Cette personne a déjà terminé son inscription." };
    const { data: found } = await supabaseAdmin.auth.admin.getUserById(data.user_id);
    const email = found.user?.email;
    if (!email) return { ok: false as const, error: "Adresse e-mail introuvable pour ce compte." };
    const { error } = await supabaseAdmin.auth.resetPasswordForEmail(email, { redirectTo: `${linkOrigin(getRequestHeader("origin"))}/reset-password` });
    if (error) {
      console.error("Renvoi d'invitation refusé", error.message);
      const limited = /rate|429/i.test(`${error.code ?? ""} ${error.status ?? ""} ${error.message}`);
      if (/could not be delivered|suppress|bounce/i.test(error.message)) return { ok: false as const, error: `L'adresse ${email} n'existe pas ou refuse les messages : le premier e-mail est revenu. Vérifiez son orthographe.` };
      return { ok: false as const, error: limited ? "Trop d'e-mails envoyés en peu de temps. Réessayez dans une heure." : "Le lien n'a pas pu être envoyé. Réessayez dans quelques minutes." };
    }
    return { ok: true as const, email };
  });

/** Corrige l'adresse d'une personne invitée qui n'a pas encore choisi son mot de passe, puis lui envoie son lien. */
export const fixInviteEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ user_id: z.string().uuid(), email: z.string().trim().toLowerCase().email().max(255) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("is_admin");
    if (!isAdmin) return { ok: false as const, error: "Réservé aux administrateurs." };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: profile } = await supabaseAdmin.from("profiles").select("active, access_approved, access_requested_at").eq("id", data.user_id).single();
    if (!profile || !profile.active || profile.access_approved || profile.access_requested_at) return { ok: false as const, error: "Cette personne a déjà terminé son inscription : son adresse ne peut plus être corrigée ici." };
    const { error: changeError } = await supabaseAdmin.auth.admin.updateUserById(data.user_id, { email: data.email });
    if (changeError) {
      console.error("Correction d'adresse refusée", changeError.message);
      const known = /email_exists|already|registered/i.test(`${changeError.code ?? ""} ${changeError.message}`);
      return { ok: false as const, error: known ? "Cette adresse e-mail a déjà un compte dans l'équipe." : "L'adresse n'a pas pu être corrigée. Vérifiez son orthographe." };
    }
    const { error } = await supabaseAdmin.auth.resetPasswordForEmail(data.email, { redirectTo: `${linkOrigin(getRequestHeader("origin"))}/reset-password` });
    if (error) {
      console.error("Envoi après correction refusé", error.message);
      return { ok: false as const, error: "Adresse corrigée, mais le lien n'est pas parti. Utilisez « Renvoyer le lien » dans quelques minutes." };
    }
    return { ok: true as const, email: data.email };
  });

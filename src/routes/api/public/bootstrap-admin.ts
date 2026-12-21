import { createFileRoute } from "@tanstack/react-router";
import { PUBLIC_ORIGIN } from "@/lib/app-url";

/**
 * Invite le tout premier administrateur, dont l'adresse est enregistrée dans la base.
 * Sans effet dès qu'un administrateur existe ; ne renvoie aucune donnée privée.
 */
export const Route = createFileRoute("/api/public/bootstrap-admin")({
  server: {
    handlers: {
      POST: async () => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { count } = await supabaseAdmin.from("user_roles").select("id", { count: "exact", head: true }).eq("role", "admin");
        if ((count ?? 0) > 0) return Response.json({ ok: false, reason: "already_initialized" }, { status: 409 });
        const { data: cfg } = await supabaseAdmin.from("bootstrap_config").select("first_admin_email").maybeSingle();
        if (!cfg) return Response.json({ ok: false, reason: "not_configured" }, { status: 409 });
        const { error } = await supabaseAdmin.auth.admin.inviteUserByEmail(cfg.first_admin_email, { data: { first_name: "Nasser" }, redirectTo: `${PUBLIC_ORIGIN}/reset-password` });
        if (error) {
          console.error("Invitation du premier administrateur refusée", error.message);
          return Response.json({ ok: false, reason: "invite_failed" }, { status: 502 });
        }
        return Response.json({ ok: true });
      },
    },
  },
});

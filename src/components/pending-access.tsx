import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { AuthCard } from "@/components/auth-card";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { linkOrigin } from "@/lib/app-url";

export function PendingAccess({ requested, refresh }: { requested: boolean; refresh: () => void }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return <AuthCard title={requested ? "Accès en attente de validation" : "Finaliser mon invitation"} subtitle={requested ? "Votre demande a été envoyée à la direction. Vous pourrez accéder à votre espace après validation par Nasser ou Clothilde." : "Choisissez votre mot de passe à partir du lien d’invitation, puis soumettez votre demande."}>
    <div className="grid gap-3">
      <p className="text-sm">Les données internes restent inaccessibles tant que votre accès n’est pas validé.</p>
      {requested ? <Button onClick={refresh}>Vérifier mon accès</Button> : <Button disabled={busy} onClick={async () => {
        setBusy(true); setError("");
        try {
          const { data, error: userError } = await supabase.auth.getUser();
          if (userError || !data.user) throw new Error();
          const { error: sendError } = await supabase.auth.resetPasswordForEmail(data.user.email ?? "", { redirectTo: `${linkOrigin(window.location.origin)}/reset-password` });
          if (sendError && /rate|429/i.test(`${sendError.code ?? ""} ${sendError.status ?? ""} ${sendError.message}`)) { setError("Trop d’e-mails envoyés en peu de temps. Réessayez dans une heure."); return; }
          if (sendError) throw new Error();
          setError("Un lien pour choisir votre mot de passe vous a été envoyé. Vérifiez également les courriers indésirables.");
        } catch { setError("Le lien n’a pas pu être envoyé. Réessayez."); } finally { setBusy(false); }
      }}>Recevoir un lien pour choisir mon mot de passe</Button>}
      {error && <p role="status" className="text-sm">{error}</p>}
      <Button variant="outline" onClick={async () => {
        await queryClient.cancelQueries(); queryClient.clear();
        await supabase.auth.signOut(); await navigate({ to: "/auth", replace: true });
      }}>Se déconnecter</Button>
    </div>
  </AuthCard>;
}

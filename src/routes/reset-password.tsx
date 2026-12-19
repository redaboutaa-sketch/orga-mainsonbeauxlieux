import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AuthCard } from "@/components/auth-card";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/reset-password")({
  head: () => pageHead("Choisir un mot de passe", "Définissez votre mot de passe pour accéder à l'espace Maison Beaux Lieux."),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [state, setState] = useState<"checking" | "ready" | "invalid">("checking");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Le lien reçu par e-mail (invitation ou réinitialisation) ouvre la session à l'arrivée sur la page.
    const hash = window.location.hash;
    const fromLink = /type=(recovery|invite)/.test(hash) || /access_token=/.test(hash);
    let tries = 0;
    const check = () => {
      void supabase.auth.getSession().then(({ data }) => {
        if (data.session) setState("ready");
        else if (fromLink && tries++ < 10) setTimeout(check, 300);
        else setState("invalid");
      });
    };
    check();
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (password.length < 8) return setError("Le mot de passe doit contenir au moins 8 caractères.");
    if (password !== confirm) return setError("Les deux mots de passe ne sont pas identiques.");
    setBusy(true);
    const { data: updated, error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) return setError(/pwned|weak|compromis/i.test(err.message) ? "Ce mot de passe est trop courant ou a déjà fuité. Choisissez-en un autre." : "Le mot de passe n'a pas pu être enregistré. Redemandez un lien.");
    const { data: profile, error: profileError } = await supabase.from("profiles").select("access_approved").eq("id", updated.user!.id).single();
    if (profileError) return setError("Mot de passe enregistré, mais votre accès n’a pas pu être vérifié. Réessayez.");
    if (!profile.access_approved) {
      const { error: requestError } = await supabase.rpc("request_access");
      if (requestError) return setError("Mot de passe enregistré, mais la demande n’a pas pu être envoyée. Réessayez.");
    }
    await navigate({ to: "/tableau-de-bord", replace: true });
  };

  return (
    <AuthCard title="Choisir un mot de passe" subtitle="Il vous servira à vous connecter à votre espace personnel.">
      {state === "checking" && <p className="text-sm text-muted-foreground">Vérification du lien…</p>}
      {state === "invalid" && (
        <div className="grid gap-4 text-sm">
          <p>Ce lien n'est plus valable ou a déjà été utilisé.</p>
          <Button asChild><Link to="/auth">Demander un nouveau lien</Link></Button>
        </div>
      )}
      {state === "ready" && (
        <form onSubmit={submit} className="grid gap-4">
          <label className="grid gap-1.5 text-sm font-medium">
            Nouveau mot de passe
            <input type="password" required autoComplete="new-password" className="field" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          <label className="grid gap-1.5 text-sm font-medium">
            Confirmer le mot de passe
            <input type="password" required autoComplete="new-password" className="field" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </label>
          {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
          <Button type="submit" disabled={busy}>Enregistrer mon mot de passe</Button>
        </form>
      )}
    </AuthCard>
  );
}

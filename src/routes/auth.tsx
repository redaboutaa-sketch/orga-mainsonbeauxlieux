import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AuthCard } from "@/components/auth-card";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { linkOrigin } from "@/lib/app-url";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/auth")({
  head: () => pageHead("Connexion", "Connexion à l'espace de gestion interne de Maison Beaux Lieux."),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/tableau-de-bord", replace: true });
    });
  }, [navigate]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    if (mode === "login") {
      const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (err) setError("Adresse e-mail ou mot de passe incorrect.");
      else await navigate({ to: "/tableau-de-bord", replace: true });
    } else {
      const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${linkOrigin(window.location.origin)}/reset-password` });
      if (err) setError(/rate|429/i.test(`${err.code ?? ""} ${err.status ?? ""} ${err.message}`) ? "Trop d'e-mails envoyés en peu de temps. Réessayez dans une heure." : "L'envoi a échoué. Réessayez dans quelques minutes.");
      else setSent(true);
    }
    setBusy(false);
  };

  return (
    <AuthCard
      title={mode === "login" ? "Connexion" : "Mot de passe oublié"}
      subtitle={mode === "login" ? "Espace de gestion interne réservé à l'équipe." : "Recevez un lien pour choisir un nouveau mot de passe."}
    >
      {sent ? (
        <p className="rounded-xl bg-muted p-4 text-sm">Si un compte existe pour {email.trim()}, un e-mail vient de lui être envoyé. Pensez à vérifier les courriers indésirables.</p>
      ) : (
        <form onSubmit={submit} className="grid gap-4">
          <label className="grid gap-1.5 text-sm font-medium">
            Adresse e-mail
            <input type="email" required autoComplete="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          {mode === "login" && (
            <label className="grid gap-1.5 text-sm font-medium">
              Mot de passe
              <input type="password" required autoComplete="current-password" className="field" value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
          )}
          {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
          <Button type="submit" disabled={busy}>{mode === "login" ? "Se connecter" : "Envoyer le lien"}</Button>
        </form>
      )}
      <button
        type="button"
        className="mt-4 text-sm underline"
        onClick={() => {
          setMode(mode === "login" ? "forgot" : "login");
          setSent(false);
          setError("");
        }}
      >
        {mode === "login" ? "Mot de passe oublié ou première connexion ?" : "Retour à la connexion"}
      </button>
      <p className="mt-4 text-xs text-muted-foreground">Les comptes sont créés sur invitation de la direction.</p>
    </AuthCard>
  );
}

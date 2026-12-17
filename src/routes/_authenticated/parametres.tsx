import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Empty, FormDialog, PageHeader, Panel } from "@/components/common";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/head";
import { euro, fmtDateTime } from "@/lib/rules";
import { useData, useName } from "@/lib/store";
import { supabase } from "@/integrations/supabase/client";
import type { Pole } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/parametres")({
  head: () => pageHead("Paramètres", "Profil, pôles d'activité, budget matériel, délais de rappel et historique des actions."),
  component: SettingsPage,
});

function SettingsPage() {
  const { db, me, update, insert, remove } = useData();
  const name = useName();
  const [profile, setProfile] = useState(false);
  const [general, setGeneral] = useState(false);
  const [password, setPassword] = useState(false);
  const [pole, setPole] = useState<Pole | "new" | null>(null);
  const current = pole && pole !== "new" ? pole : null;
  const st = db.settings[0];
  return (
    <>
      <PageHeader title="Paramètres" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Mon profil" action={<Button size="sm" variant="outline" onClick={() => setProfile(true)}><Pencil /> Modifier</Button>}>
          <dl className="grid gap-2 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Prénom</dt><dd>{me.first_name}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Fonction</dt><dd>{me.job_title}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Profil</dt><dd>{me.is_admin ? "Administrateur" : "Collaborateur"}</dd></div>
          </dl>
          <Button size="sm" variant="outline" className="mt-4" onClick={() => setPassword(true)}>Changer mon mot de passe</Button>
        </Panel>
        {me.is_admin && st && (
          <Panel title="Budget et rappels" action={<Button size="sm" variant="outline" onClick={() => setGeneral(true)}><Pencil /> Modifier</Button>}>
            <dl className="grid gap-2 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Budget matériel mensuel</dt><dd>{euro(st.budget_monthly)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Rappel de validation en attente après</dt><dd>{st.reminder_hours} h</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Alerte d'échéance proche</dt><dd>{st.due_soon_days} jour{st.due_soon_days > 1 ? "s" : ""} avant</dd></div>
            </dl>
          </Panel>
        )}
        {me.is_admin && (
          <Panel title="Pôles d'activité" className="lg:col-span-2" action={<Button size="sm" variant="outline" onClick={() => setPole("new")}><Plus /> Ajouter un pôle</Button>}>
            <ul className="grid gap-3 md:grid-cols-2">
              {db.poles.map((p) => (
                <li key={p.id} className="rounded-2xl border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold">{p.name}</h3>
                    <span className="flex">
                      <Button size="icon" variant="ghost" aria-label={`Modifier ${p.name}`} onClick={() => setPole(p)}><Pencil /></Button>
                      <Button size="icon" variant="ghost" aria-label={`Supprimer ${p.name}`} onClick={() => { if (db.missions.some((m) => m.pole_id === p.id)) toast.error("Ce pôle est utilisé par des missions."); else if (window.confirm(`Supprimer le pôle ${p.name} ?`)) remove("poles", p.id); }}><Trash2 /></Button>
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{p.tasks.join(" · ") || "Aucune activité type"}</p>
                </li>
              ))}
            </ul>
          </Panel>
        )}
        {me.is_admin && (
          <Panel title="Historique des actions" className="lg:col-span-2">
            {db.activity_log.length === 0 ? <Empty>Aucune action enregistrée pour le moment.</Empty> : (
              <ul className="grid max-h-96 gap-2 overflow-y-auto text-sm">
                {[...db.activity_log].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 100).map((l) => (
                  <li key={l.id} className="flex flex-wrap justify-between gap-2 rounded-xl bg-muted px-3 py-2">
                    <span><strong>{name(l.user_id)}</strong> — {l.action} : {l.detail}</span>
                    <span className="text-xs text-muted-foreground">{fmtDateTime(l.at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}
      </div>
      <FormDialog
        open={profile}
        onOpenChange={setProfile}
        title="Modifier mon profil"
        fields={[{ name: "first_name", label: "Prénom", required: true }, ...(me.is_admin ? [{ name: "job_title", label: "Fonction", required: true }] : [])]}
        initial={{ first_name: me.first_name, job_title: me.job_title }}
        onSubmit={(v) => {
          update("profiles", me.id, me.is_admin ? { first_name: v("first_name").trim(), job_title: v("job_title").trim() } : { first_name: v("first_name").trim() });
        }}
      />
      <FormDialog
        open={password}
        onOpenChange={setPassword}
        title="Changer mon mot de passe"
        fields={[
          { name: "current", label: "Mot de passe actuel", type: "password", required: true, wide: true },
          { name: "next", label: "Nouveau mot de passe (8 caractères minimum)", type: "password", required: true, wide: true },
        ]}
        onSubmit={(v) => {
          if (v("next").length < 8) {
            toast.error("Le nouveau mot de passe doit contenir au moins 8 caractères.");
            return false;
          }
          void supabase.auth.updateUser({ password: v("next"), current_password: v("current") }).then(({ error }) => {
            if (error) toast.error("Le mot de passe n'a pas été changé. Vérifiez le mot de passe actuel ou choisissez-en un moins courant.");
            else toast.success("Mot de passe modifié");
          });
          return true;
        }}
      />
      <FormDialog
        open={general}
        onOpenChange={setGeneral}
        title="Budget et rappels"
        fields={[
          { name: "budget", label: "Budget matériel mensuel (€)", type: "number", required: true },
          { name: "hours", label: "Rappel de validation après (heures)", type: "number", required: true },
          { name: "days", label: "Alerte d'échéance (jours avant)", type: "number", required: true },
        ]}
        initial={st ? { budget: String(st.budget_monthly), hours: String(st.reminder_hours), days: String(st.due_soon_days) } : undefined}
        onSubmit={(v) => {
          if (!st) return;
          update("settings", st.id, { budget_monthly: Number(v("budget")) || 0, reminder_hours: Math.max(1, Number(v("hours")) || 24), due_soon_days: Math.max(0, Number(v("days")) || 0) });
        }}
      />
      <FormDialog
        open={!!pole}
        onOpenChange={(o) => !o && setPole(null)}
        title={current ? `Modifier ${current.name}` : "Nouveau pôle d'activité"}
        fields={[{ name: "name", label: "Nom du pôle", required: true, wide: true }, { name: "tasks", label: "Activités types (une par ligne)", type: "textarea" }]}
        initial={current ? { name: current.name, tasks: current.tasks.join("\n") } : undefined}
        onSubmit={(v) => {
          const row = { name: v("name").trim(), tasks: v("tasks").split("\n").map((t) => t.trim()).filter(Boolean) };
          if (current) update("poles", current.id, row);
          else insert("poles", row);
        }}
      />
    </>
  );
}

import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Pencil, UserPlus } from "lucide-react";
import { Avatar, FormDialog, PageHeader, Pill } from "@/components/common";
import { Button } from "@/components/ui/button";
import { useActions } from "@/lib/actions";
import { pageHead } from "@/lib/head";
import { DAYS } from "@/lib/labels";
import { useData } from "@/lib/store";
import type { Profile } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/equipe/")({
  head: () => pageHead("Équipe", "Collaborateurs de Maison Beaux Lieux : fonctions, horaires, accès et responsabilités."),
  component: Team,
});

export const PROFILE_FIELDS = [
  { name: "first_name", label: "Prénom", required: true },
  { name: "job_title", label: "Fonction", required: true },
  { name: "schedule", label: "Horaires habituels", placeholder: "9h00 – 17h30" },
  { name: "weekly_hours", label: "Heures par semaine", type: "number" as const, required: true },
  { name: "work_days", label: "Jours travaillés (1 = lundi … 7 = dimanche)", placeholder: "1,2,3,4,5", wide: true },
];
export const profileValues = (p: Profile) => ({ first_name: p.first_name, job_title: p.job_title, schedule: p.schedule, weekly_hours: String(p.weekly_hours), work_days: p.work_days.join(",") });
export const parseDays = (s: string) => [...new Set(s.split(/[,\s;]+/).map(Number).filter((n) => n >= 1 && n <= 7))].sort();

function Team() {
  const { db, me, update, insert, demo } = useData();
  const act = useActions();
  const [edit, setEdit] = useState<Profile | null>(null);
  const [add, setAdd] = useState(false);
  if (!me.is_admin) return <p className="text-sm text-muted-foreground">Cette page est réservée aux administrateurs.</p>;
  return (
    <>
      <PageHeader title="Équipe" subtitle={`${db.profiles.filter((p) => p.active).length} comptes actifs`}>
        <Button onClick={() => setAdd(true)}><UserPlus /> Ajouter un collaborateur</Button>
      </PageHeader>
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {db.profiles.map((p) => (
          <li key={p.id} className="panel p-4">
            <div className="flex items-center gap-3">
              <Avatar name={p.first_name} />
              <div className="min-w-0 flex-1">
                <Link to="/equipe/$id" params={{ id: p.id }} className="block truncate font-display text-xl font-semibold hover:underline">{p.first_name}</Link>
                <p className="truncate text-xs text-muted-foreground">{p.job_title}</p>
              </div>
              <Button size="icon" variant="ghost" aria-label={`Modifier ${p.first_name}`} onClick={() => setEdit(p)}><Pencil /></Button>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Pill tone={p.is_admin ? "brown" : "gray"} dot={false}>{p.is_admin ? "Administrateur" : "Collaborateur"}</Pill>
              <Pill tone={p.active ? "green" : "red"}>{p.active ? "Compte actif" : "Compte désactivé"}</Pill>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              {p.schedule || "Horaires à définir"} · {p.weekly_hours} h par semaine · {p.work_days.map((d) => DAYS[d - 1]?.slice(0, 3)).join(", ")}
            </p>
            {p.email && <p className="mt-1 truncate text-xs text-muted-foreground">{p.email}</p>}
            {p.id !== me.id && (
              <Button
                size="sm"
                variant="outline"
                className="mt-3"
                onClick={() => {
                  update("profiles", p.id, { active: !p.active });
                  act.log(p.active ? "Compte désactivé" : "Compte réactivé", p.first_name);
                }}
              >
                {p.active ? "Désactiver le compte" : "Réactiver le compte"}
              </Button>
            )}
          </li>
        ))}
      </ul>
      <FormDialog
        open={!!edit}
        onOpenChange={(o) => !o && setEdit(null)}
        title={`Modifier ${edit?.first_name ?? ""}`}
        fields={PROFILE_FIELDS}
        initial={edit ? profileValues(edit) : undefined}
        onSubmit={(v) => {
          if (!edit) return;
          update("profiles", edit.id, { first_name: v("first_name").trim(), job_title: v("job_title").trim(), schedule: v("schedule"), weekly_hours: Number(v("weekly_hours")) || 0, work_days: parseDays(v("work_days")) });
          act.log("Profil modifié", v("first_name"));
        }}
      />
      <FormDialog
        open={add}
        onOpenChange={setAdd}
        title="Ajouter un collaborateur"
        description="Le collaborateur recevra une invitation par e-mail pour créer son mot de passe."
        submitLabel="Envoyer l'invitation"
        fields={[{ name: "email", label: "Adresse e-mail", type: "email", required: true, wide: true }, ...PROFILE_FIELDS, { name: "role", label: "Profil", type: "select", required: true, options: [{ value: "collaborateur", label: "Collaborateur" }, { value: "admin", label: "Administrateur" }] }]}
        initial={{ weekly_hours: "35", work_days: "1,2,3,4,5", role: "collaborateur" }}
        onSubmit={(v) => {
          if (demo) {
            insert("profiles", { first_name: v("first_name").trim(), job_title: v("job_title").trim(), email: v("email").trim(), is_admin: v("role") === "admin", active: true, schedule: v("schedule"), weekly_hours: Number(v("weekly_hours")) || 0, work_days: parseDays(v("work_days")) });
            act.log("Collaborateur ajouté", v("first_name"));
          }
        }}
      />
    </>
  );
}

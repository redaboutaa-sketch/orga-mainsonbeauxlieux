import { useMutation } from "@tanstack/react-query";
import { canApproveAccess, canResendInvite, memberAccessLabel } from "@/lib/member-access";
import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Pencil, UserPlus } from "lucide-react";
import { Avatar, FormDialog, PageHeader, Pill } from "@/components/common";
import { Button } from "@/components/ui/button";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { approveMemberAccess, fixInviteEmail, inviteMember, resendInvite, setMemberRole } from "@/lib/team.functions";
import { pageHead } from "@/lib/head";
import { DAYS, MODULES } from "@/lib/labels";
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
  const { db, me, update, reload } = useData();
  const invite = useServerFn(inviteMember);
  const setRole = useServerFn(setMemberRole);
  const approve = useServerFn(approveMemberAccess);
  const approval = useMutation({
    mutationFn: approve,
    onSuccess: (r) => { if (r.ok) toast.success("Accès validé"); else toast.error(r.error); reload(); },
    onError: () => toast.error("La validation a échoué. Réessayez."),
  });
  const resendFn = useServerFn(resendInvite);
  const resend = useMutation({
    mutationFn: resendFn,
    onSuccess: (r) => { if (r.ok) toast.success(`Nouveau lien envoyé à ${r.email}`); else toast.error(r.error); },
    onError: () => toast.error("Le lien n'a pas pu être envoyé. Réessayez."),
  });
  const fixFn = useServerFn(fixInviteEmail);
  const fix = useMutation({
    mutationFn: fixFn,
    onSuccess: (r) => { if (r.ok) toast.success(`Adresse corrigée, lien envoyé à ${r.email}`); else toast.error(r.error); },
    onError: () => toast.error("L'adresse n'a pas pu être corrigée. Réessayez."),
  });
  const [fixing, setFixing] = useState<Profile | null>(null);
  const [edit, setEdit] = useState<Profile | null>(null);
  const [add, setAdd] = useState(false);
  const [services, setServices] = useState<string[]>([]);
  const [modules, setModules] = useState<string[]>([]);
  if (!me.is_admin) return <p className="text-sm text-muted-foreground">Cette page est réservée aux administrateurs.</p>;
  return (
    <>
      <PageHeader title="Équipe" subtitle={`${db.profiles.filter((p) => p.active && p.access_approved).length} comptes actifs`}>
        <Button onClick={() => setAdd(true)}><UserPlus /> Ajouter un collaborateur</Button>
      </PageHeader>
      <p className="mb-4 text-sm text-muted-foreground">Invitez un collaborateur avec son adresse e-mail. Le bouton « Valider l’accès » apparaît sur sa fiche dès qu’il a choisi son mot de passe depuis le lien reçu.</p>
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {db.profiles.map((p) => (
          <li key={p.id} className="panel p-4">
            <div className="flex items-center gap-3">
              <Avatar name={p.first_name} />
              <div className="min-w-0 flex-1">
                <Link to="/equipe/$id" params={{ id: p.id }} className="block truncate text-xl font-semibold hover:underline">{p.first_name}</Link>
                <p className="truncate text-xs text-muted-foreground">{p.job_title}</p>
              </div>
              <Button size="icon" variant="ghost" aria-label={`Modifier ${p.first_name}`} onClick={() => { setServices(p.pole_ids); setModules(p.modules); setEdit(p); }}><Pencil /></Button>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Pill tone={p.is_admin ? "brown" : "gray"} dot={false}>{p.is_admin ? "Administrateur" : "Collaborateur"}</Pill>
              <Pill tone={!p.active ? "red" : p.access_approved ? "green" : "orange"}>{memberAccessLabel(p)}</Pill>
              {db.poles.filter((s) => p.pole_ids.includes(s.id)).map((s) => <Pill key={s.id} tone="gray" dot={false}>{s.name}</Pill>)}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              {p.schedule || "Horaires à définir"} · {p.weekly_hours} h par semaine · {p.work_days.map((d) => DAYS[d - 1]?.slice(0, 3)).join(", ")}
            </p>
            {canApproveAccess(me, p) && <Button className="mt-3" size="sm" disabled={approval.isPending} onClick={() => approval.mutate({ data: { user_id: p.id } })}>Valider l’accès de {p.first_name}</Button>}
            {canResendInvite(p) && (
              <>
                <p className="mt-3 text-xs text-muted-foreground">{p.first_name} doit choisir son mot de passe depuis le lien reçu par e-mail. Le bouton de validation apparaîtra ici ensuite.</p>
                <Button className="mt-2 mr-2" size="sm" disabled={resend.isPending} onClick={() => resend.mutate({ data: { user_id: p.id } })}>Renvoyer le lien à {p.first_name}</Button>
                <Button className="mt-2" size="sm" variant="outline" disabled={fix.isPending} onClick={() => setFixing(p)}>Corriger l’adresse e-mail de {p.first_name}</Button>
              </>
            )}
            {p.id !== me.id && p.access_approved && (
              <Button
                size="sm"
                variant="outline"
                className="mt-3"
                onClick={() => {
                  update("profiles", p.id, { active: !p.active });
                }}
              >
                {p.active ? "Désactiver le compte" : "Réactiver le compte"}
              </Button>
            )}
            {p.id !== me.id && (
              <Button
                size="sm"
                variant="ghost"
                className="mt-3"
                onClick={() => {
                  if (!window.confirm(p.is_admin ? `Retirer les droits d'administration de ${p.first_name} ?` : `Donner les droits d'administration à ${p.first_name} ?`)) return;
                  void setRole({ data: { user_id: p.id, admin: !p.is_admin } }).then(
                    (r) => {
                      if (!r.ok) toast.error(r.error);
                      reload();
                    },
                    () => toast.error("Le changement de droits a échoué."),
                  );
                }}
              >
                {p.is_admin ? "Retirer l'administration" : "Rendre administrateur"}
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
          update("profiles", edit.id, { first_name: v("first_name").trim(), job_title: v("job_title").trim(), schedule: v("schedule"), weekly_hours: Number(v("weekly_hours")) || 0, work_days: parseDays(v("work_days")), pole_ids: services, modules }, "Fiche mise à jour");
        }}
      >
        <fieldset>
          <legend className="text-sm font-medium">Services de rattachement</legend>
          <p className="text-xs text-muted-foreground">Les missions validées d'un service sont renvoyées automatiquement aux personnes qui y sont rattachées.</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {db.poles.map((s) => (
              <label key={s.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={services.includes(s.id)} onChange={(e) => setServices((cur) => (e.target.checked ? [...cur, s.id] : cur.filter((x) => x !== s.id)))} />
                {s.name}
              </label>
            ))}
          </div>
        </fieldset>
        {edit && !edit.is_admin && (
          <fieldset className="mt-4">
            <legend className="text-sm font-medium">Activités accessibles</legend>
            <p className="text-xs text-muted-foreground">Décochez une activité pour la retirer du menu de cette personne ; elle ne pourra plus en consulter les données.</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {MODULES.map((m) => (
                <label key={m.id} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={modules.includes(m.id)} onChange={(e) => setModules((cur) => (e.target.checked ? [...cur, m.id] : cur.filter((x) => x !== m.id)))} />
                  {m.label}
                </label>
              ))}
            </div>
          </fieldset>
        )}
      </FormDialog>
      <FormDialog
        open={!!fixing}
        onOpenChange={(o) => !o && setFixing(null)}
        title={`Corriger l’adresse e-mail de ${fixing?.first_name ?? ""}`}
        description="La nouvelle adresse remplace l’ancienne et un lien pour choisir le mot de passe y est envoyé aussitôt."
        submitLabel="Corriger et envoyer le lien"
        fields={[{ name: "email", label: "Nouvelle adresse e-mail", type: "email", required: true, wide: true }]}
        onSubmit={(v) => {
          const email = v("email").trim();
          if (!fixing) return;
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { toast.error("L'adresse e-mail n'est pas valide."); return false; }
          fix.mutate({ data: { user_id: fixing.id, email } });
          return;
        }}
      />
      <FormDialog
        open={add}
        onOpenChange={setAdd}
        title="Ajouter un collaborateur"
        description="Le collaborateur recevra une invitation pour choisir son mot de passe. Vous devrez ensuite valider sa demande ici avant qu’il puisse accéder à l’application."
        submitLabel="Envoyer l'invitation"
        fields={[{ name: "email", label: "Adresse e-mail", type: "email", required: true, wide: true }, ...PROFILE_FIELDS, { name: "role", label: "Profil", type: "select", required: true, options: [{ value: "collaborateur", label: "Collaborateur" }, { value: "admin", label: "Administrateur" }] }]}
        initial={{ weekly_hours: "35", work_days: "1,2,3,4,5", role: "collaborateur" }}
        onSubmit={(v) => {
          const email = v("email").trim();
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { toast.error("L'adresse e-mail n'est pas valide."); return false; }
          if (Number(v("weekly_hours")) > 60) { toast.error("Les heures par semaine ne peuvent pas dépasser 60."); return false; }
          void invite({ data: { email, first_name: v("first_name").trim(), job_title: v("job_title").trim(), schedule: v("schedule").trim(), weekly_hours: Number(v("weekly_hours")) || 0, work_days: parseDays(v("work_days")), role: v("role") === "admin" ? "admin" : "collaborateur" } }).then(
            (r) => {
              if (r.ok) toast.success(`Invitation envoyée à ${email}`);
              else toast.error(r.error);
              reload();
            },
            () => toast.error("L'invitation n'a pas pu être envoyée : votre session a peut-être expiré. Déconnectez-vous, reconnectez-vous, puis réessayez."),
          );
          return;
        }}
      />
    </>
  );
}

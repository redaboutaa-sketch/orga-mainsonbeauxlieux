import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, ArrowLeft, CheckCircle2, Hourglass, ListChecks, Plus, Trash2 } from "lucide-react";
import { Avatar, Bar, Empty, FormDialog, PageHeader, Panel, Stat } from "@/components/common";
import { MissionList } from "@/components/missions";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/head";
import { fmtDate, fmtDateTime, missionStats, objectiveDone, pct, todayStr } from "@/lib/rules";
import { useData } from "@/lib/store";

export const Route = createFileRoute("/_authenticated/equipe/$id")({
  head: () => pageHead("Fiche collaborateur", "Missions, objectifs, absences et historique d'un collaborateur de Maison Beaux Lieux."),
  component: Person,
});

function Person() {
  const { id } = Route.useParams();
  const { db, me, insert, remove } = useData();
  const [absence, setAbsence] = useState(false);
  const p = db.profiles.find((x) => x.id === id);
  if (!p || (!me.is_admin && me.id !== id))
    return <Empty>Ce collaborateur est introuvable ou vous n'y avez pas accès.</Empty>;
  const missions = db.missions.filter((m) => m.assignee_id === p.id || m.associate_ids.includes(p.id)).sort((a, b) => a.due_date.localeCompare(b.due_date));
  const st = missionStats(missions, todayStr());
  const objectives = db.objectives.filter((o) => o.owner_id === p.id);
  const absences = db.absences.filter((a) => a.user_id === p.id).sort((a, b) => b.start_date.localeCompare(a.start_date));
  const history = db.activity_log.filter((l) => l.user_id === p.id).slice(0, 30);
  return (
    <>
      {me.is_admin && (
        <Link to="/equipe" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:underline"><ArrowLeft className="size-4" /> Équipe</Link>
      )}
      <div className="mb-2 flex items-center gap-4">
        <Avatar name={p.first_name} className="size-14 text-2xl" />
        <PageHeader title={p.first_name} subtitle={`${p.job_title} · ${p.schedule} · ${p.weekly_hours} h par semaine`} />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Missions attribuées" value={st.total} icon={ListChecks} />
        <Stat label="En attente de validation" value={st.en_attente} icon={Hourglass} tone="blue" />
        <Stat label="Validées" value={st.validee} icon={CheckCircle2} tone="green" />
        <Stat label="En retard" value={st.late} icon={AlertTriangle} tone="red" />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel title="Missions"><MissionList missions={missions} empty="Aucune mission attribuée." /></Panel>
        <div className="grid content-start gap-6">
          <Panel title="Objectifs">
            {objectives.length === 0 ? <Empty>Aucun objectif individuel.</Empty> : (
              <ul className="grid gap-3 text-sm">
                {objectives.map((o) => {
                  const done = objectiveDone(o, db);
                  return (
                    <li key={o.id}>
                      <div className="mb-1 flex justify-between gap-2"><span className="min-w-0 truncate">{o.label}</span><span className="tabular-nums">{done} / {o.target}</span></div>
                      <Bar value={pct(done, o.target)} />
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
          <Panel title="Absences" action={me.is_admin ? <Button size="sm" variant="outline" onClick={() => setAbsence(true)}><Plus /> Ajouter</Button> : undefined}>
            {absences.length === 0 ? <Empty>Aucune absence enregistrée.</Empty> : (
              <ul className="grid gap-2 text-sm">
                {absences.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-2 rounded-xl bg-muted px-3 py-2">
                    <span>{fmtDate(a.start_date)} → {fmtDate(a.end_date)} · {a.reason || "Absence"}</span>
                    {me.is_admin && <Button size="icon" variant="ghost" aria-label="Supprimer l'absence" onClick={() => remove("absences", a.id)}><Trash2 /></Button>}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Historique d'activité">
            {history.length === 0 ? <Empty>Aucune action enregistrée.</Empty> : (
              <ul className="grid gap-2 text-sm">
                {history.map((l) => (
                  <li key={l.id}><p className="font-medium">{l.action}</p><p className="text-xs text-muted-foreground">{l.detail} · {fmtDateTime(l.at)}</p></li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
      <FormDialog
        open={absence}
        onOpenChange={setAbsence}
        title={`Absence de ${p.first_name}`}
        fields={[{ name: "start", label: "Du", type: "date", required: true }, { name: "end", label: "Au", type: "date", required: true }, { name: "reason", label: "Motif (congé, formation, temps partiel…)", wide: true }]}
        initial={{ start: todayStr(), end: todayStr() }}
        onSubmit={(v) => {
          insert("absences", { user_id: p.id, start_date: v("start"), end_date: v("end") < v("start") ? v("start") : v("end"), reason: v("reason") });
        }}
      />
    </>
  );
}

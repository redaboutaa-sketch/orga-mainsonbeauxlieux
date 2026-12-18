import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Check, RotateCcw, X } from "lucide-react";
import { Empty, FormDialog, MissionBadge, PageHeader, Panel } from "@/components/common";
import { Button } from "@/components/ui/button";
import { useActions } from "@/lib/actions";
import { pageHead } from "@/lib/head";
import { fmtDateTime, hours, validationRecipients, type Decision } from "@/lib/rules";
import { useData, useName } from "@/lib/store";
import type { Mission } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/validations")({
  head: () => pageHead("Validations", "Missions soumises par l'équipe : valider, demander une correction ou refuser."),
  component: Validations,
});

function Validations() {
  const { db, me } = useData();
  const act = useActions();
  const name = useName();
  const [ask, setAsk] = useState<{ m: Mission; d: Decision } | null>(null);
  if (!me.is_admin) return <Empty>Cette page est réservée aux administrateurs.</Empty>;
  const pending = db.missions.filter((m) => m.status === "en_attente").sort((a, b) => (a.submitted_at ?? "").localeCompare(b.submitted_at ?? ""));
  const mine = pending.filter((m) => m.assignee_id === me.id || m.submitted_by === me.id);
  const todo = pending.filter((m) => !mine.includes(m));
  const decided = db.missions.filter((m) => m.decided_by && m.status !== "en_attente").sort((a, b) => (b.decided_at ?? "").localeCompare(a.decided_at ?? "")).slice(0, 10);
  return (
    <>
      <PageHeader title="Validations" subtitle={`${todo.length} mission${todo.length > 1 ? "s" : ""} en attente de votre décision — une seule validation suffit, la mission validée est renvoyée automatiquement au service concerné`} />
      {todo.length === 0 ? <Empty>Aucune mission en attente de validation.</Empty> : (
        <ul className="grid gap-4">
          {todo.map((m) => (
            <li key={m.id} className="panel p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-2xl font-semibold">{m.title}</h2>
                  <p className="text-sm text-muted-foreground">
                    Soumise par {name(m.submitted_by)} le {fmtDateTime(m.submitted_at)}
                    {m.time_spent_minutes ? ` · temps consacré ${hours(m.time_spent_minutes)}` : ""}
                  </p>
                </div>
                <MissionBadge mission={m} />
              </div>
              <p className="mt-3 whitespace-pre-wrap rounded-xl bg-muted p-3 text-sm">{m.report}</p>
              <p className="mt-2 text-sm text-muted-foreground">
                {m.pole_id
                  ? `Après validation, renvoi au service ${db.poles.find((x) => x.id === m.pole_id)?.name ?? "concerné"} : ${validationRecipients(m, db.profiles).map(name).join(", ")}.`
                  : `Aucun service indiqué sur cette mission : seul ${name(m.assignee_id)} sera prévenu.`}
              </p>
              {m.links && (
                <ul className="mt-2 grid gap-1 text-sm">
                  {m.links.split("\n").filter(Boolean).map((l) => <li key={l}><a href={l} target="_blank" rel="noreferrer" className="break-all underline">{l}</a></li>)}
                </ul>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                <Button onClick={() => act.decideMission(m, "valider", "")}><Check /> Valider</Button>
                <Button variant="outline" onClick={() => setAsk({ m, d: "corriger" })}><RotateCcw /> Demander une correction</Button>
                <Button variant="outline" onClick={() => setAsk({ m, d: "refuser" })}><X /> Refuser</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {mine.length > 0 && (
        <Panel title="Vos missions en attente de l'autre administrateur" className="mt-6">
          <ul className="grid gap-2 text-sm">
            {mine.map((m) => <li key={m.id} className="rounded-xl bg-muted px-3 py-2">{m.title} — soumise le {fmtDateTime(m.submitted_at)}</li>)}
          </ul>
        </Panel>
      )}
      <Panel title="Dernières décisions" className="mt-6">
        {decided.length === 0 ? <Empty>Aucune décision enregistrée.</Empty> : (
          <ul className="grid gap-2 text-sm">
            {decided.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted px-3 py-2">
                <span className="min-w-0">{m.title} · {name(m.assignee_id)} — décision de <strong>{name(m.decided_by)}</strong> le {fmtDateTime(m.decided_at)}</span>
                <MissionBadge mission={m} />
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <FormDialog
        open={!!ask}
        onOpenChange={(o) => !o && setAsk(null)}
        title={ask?.d === "refuser" ? "Refuser la mission" : "Demander une correction"}
        description={ask?.m.title}
        submitLabel={ask?.d === "refuser" ? "Refuser" : "Demander la correction"}
        fields={[{ name: "note", label: ask?.d === "refuser" ? "Motif du refus" : "Corrections attendues", type: "textarea", required: true }]}
        onSubmit={(v) => (ask ? act.decideMission(ask.m, ask.d, v("note")) : false)}
      />
    </>
  );
}

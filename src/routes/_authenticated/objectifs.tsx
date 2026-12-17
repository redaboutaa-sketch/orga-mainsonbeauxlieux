import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Bar, Empty, FormDialog, PageHeader, Pill } from "@/components/common";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/head";
import { METRICS, PERIODS } from "@/lib/labels";
import { euro, fmtDate, objectiveDone, pct, periodRange, todayStr } from "@/lib/rules";
import { useData, useName } from "@/lib/store";
import type { Metric, Objective, Period } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/objectifs")({
  head: () => pageHead("Objectifs", "Objectifs individuels et collectifs, quotidiens, hebdomadaires et mensuels, avec leur progression."),
  component: Objectives,
});

function Objectives() {
  const { db, me, insert, update, remove } = useData();
  const name = useName();
  const [edit, setEdit] = useState<Objective | "new" | null>(null);
  const list = db.objectives.filter((o) => me.is_admin || o.owner_id === me.id || o.owner_id === null);
  const current = edit && edit !== "new" ? edit : null;
  return (
    <>
      <PageHeader title="Objectifs" subtitle="Les missions ne sont comptées qu'après validation par la direction.">
        {me.is_admin && <Button onClick={() => setEdit("new")}><Plus /> Nouvel objectif</Button>}
      </PageHeader>
      {list.length === 0 ? <Empty>Aucun objectif fixé pour le moment.</Empty> : (
        <ul className="grid gap-4 md:grid-cols-2">
          {list.map((o) => {
            const done = objectiveDone(o, db);
            const show = (n: number) => (METRICS[o.metric].money ? euro(n) : String(n));
            const [a, b] = periodRange(o.period, o.start_date);
            return (
              <li key={o.id} className="panel p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate text-xl font-semibold">{o.label}</h2>
                    <p className="text-xs text-muted-foreground">
                      {o.owner_id ? name(o.owner_id) : "Objectif collectif"} · {PERIODS[o.period]} · {a === b ? fmtDate(a) : `${fmtDate(a)} → ${fmtDate(b)}`}
                    </p>
                  </div>
                  {me.is_admin && (
                    <div className="flex shrink-0">
                      <Button size="icon" variant="ghost" aria-label={`Modifier ${o.label}`} onClick={() => setEdit(o)}><Pencil /></Button>
                      <Button size="icon" variant="ghost" aria-label={`Supprimer ${o.label}`} onClick={() => window.confirm("Supprimer cet objectif ?") && remove("objectives", o.id)}><Trash2 /></Button>
                    </div>
                  )}
                </div>
                <div className="mt-4 flex items-end justify-between gap-3">
                  <p className="text-3xl font-semibold tabular-nums">{pct(done, o.target)} %</p>
                  <Pill tone={METRICS[o.metric].auto ? "green" : "gray"} dot={false}>{METRICS[o.metric].auto ? "Calcul automatique" : "Saisi par la direction"}</Pill>
                </div>
                <Bar value={pct(done, o.target)} className="mt-2" />
                <dl className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
                  <div className="rounded-xl bg-muted py-2"><dd className="font-semibold tabular-nums">{show(o.target)}</dd><dt className="text-xs text-muted-foreground">Fixé</dt></div>
                  <div className="rounded-xl bg-muted py-2"><dd className="font-semibold tabular-nums">{show(done)}</dd><dt className="text-xs text-muted-foreground">Réalisé</dt></div>
                  <div className="rounded-xl bg-muted py-2"><dd className="font-semibold tabular-nums">{show(Math.max(0, o.target - done))}</dd><dt className="text-xs text-muted-foreground">Restant</dt></div>
                </dl>
              </li>
            );
          })}
        </ul>
      )}
      <FormDialog
        open={!!edit}
        onOpenChange={(o) => !o && setEdit(null)}
        title={current ? "Modifier l'objectif" : "Nouvel objectif"}
        fields={[
          { name: "label", label: "Intitulé", required: true, wide: true },
          { name: "metric", label: "Indicateur", type: "select", required: true, options: (Object.keys(METRICS) as Metric[]).map((m) => ({ value: m, label: METRICS[m].label })) },
          { name: "period", label: "Période", type: "select", required: true, options: (Object.keys(PERIODS) as Period[]).map((p) => ({ value: p, label: PERIODS[p] })) },
          { name: "owner_id", label: "Collaborateur (vide = collectif)", type: "select", options: db.profiles.filter((p) => p.active).map((p) => ({ value: p.id, label: p.first_name })) },
          { name: "start_date", label: "Date de la période", type: "date", required: true },
          { name: "target", label: "Objectif fixé", type: "number", required: true },
          { name: "manual_done", label: "Réalisé (indicateurs saisis à la main)", type: "number" },
        ]}
        initial={current ? { label: current.label, metric: current.metric, period: current.period, owner_id: current.owner_id ?? "", start_date: current.start_date, target: String(current.target), manual_done: String(current.manual_done) } : { metric: "missions", period: "semaine", start_date: todayStr(), manual_done: "0" }}
        onSubmit={(v) => {
          const row = { label: v("label").trim(), metric: v("metric") as Metric, period: v("period") as Period, owner_id: v("owner_id") || null, start_date: v("start_date"), target: Number(v("target")) || 0, manual_done: Number(v("manual_done")) || 0 };
          if (current) update("objectives", current.id, row);
          else insert("objectives", row);
        }}
      />
    </>
  );
}

import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Check, RotateCcw, X } from "lucide-react";
import { Empty, FormDialog, MissionBadge, PageHeader, Pill } from "@/components/common";
import { Attachments, Links } from "@/components/missions";
import { DecideRequest } from "@/components/requests";
import { Button } from "@/components/ui/button";
import { useActions } from "@/lib/actions";
import { pageHead, searchOf } from "@/lib/head";
import { PRIORITY, REQUEST_STATUS } from "@/lib/labels";
import { elapsed, euro, fmtDateTime, hours, requestTotal, validationRecipients, type Decision } from "@/lib/rules";
import { useData, useName } from "@/lib/store";
import type { MaterialRequest, Mission } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/validations")({
  validateSearch: searchOf("onglet"),
  head: () => pageHead("Validations", "Toutes les décisions de la direction : missions à valider, demandes de matériel et historique."),
  component: Validations,
});

const URGENCY = { faible: "gray", normale: "brown", urgente: "red" } as const;

function Validations() {
  const { db, me } = useData();
  const act = useActions();
  const name = useName();
  const { onglet } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [ask, setAsk] = useState<{ m: Mission; d: Decision } | null>(null);
  const [decide, setDecide] = useState<MaterialRequest | null>(null);
  if (!me.is_admin) return <Empty>Cette page est réservée aux administrateurs.</Empty>;
  const tab = onglet === "materiel" || onglet === "historique" ? onglet : "missions";
  const pending = db.missions.filter((m) => m.status === "en_attente").sort((a, b) => (a.submitted_at ?? "").localeCompare(b.submitted_at ?? ""));
  const mine = pending.filter((m) => m.assignee_id === me.id || m.submitted_by === me.id);
  const todo = pending.filter((m) => !mine.includes(m));
  const requests = db.material_requests.filter((r) => r.status === "en_attente" || r.status === "infos").sort((a, b) => a.created_at.localeCompare(b.created_at));
  const history = [
    ...db.missions.filter((m) => m.decided_by && m.status !== "en_attente").map((m) => ({ id: m.id, at: m.decided_at ?? "", by: m.decided_by, title: m.title, who: m.assignee_id, note: m.decision_note, badge: <MissionBadge mission={m} /> })),
    ...db.material_requests.filter((r) => r.decided_by && r.status !== "en_attente").map((r) => ({ id: r.id, at: r.decided_at ?? "", by: r.decided_by, title: `Matériel : ${r.items.map((i) => i.label).join(", ")}`, who: r.requester_id, note: r.decision_note, badge: <Pill tone={REQUEST_STATUS[r.status].tone}>{REQUEST_STATUS[r.status].label}</Pill> })),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 40);
  const tabs = [
    { id: "missions", label: "Missions à valider", count: todo.length },
    { id: "materiel", label: "Demandes de matériel", count: requests.filter((r) => r.status === "en_attente").length },
    { id: "historique", label: "Historique", count: 0 },
  ];
  return (
    <>
      <PageHeader title="Validations" subtitle="Une seule validation suffit : dès qu'une décision est prise, la demande disparaît pour les deux administrateurs." />
      <div role="tablist" aria-label="Sections" className="mb-5 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => navigate({ to: ".", search: { onglet: t.id === "missions" ? undefined : t.id }, replace: true })} className={cn("flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold", tab === t.id ? "border-primary bg-primary text-primary-foreground" : "bg-card")}>
            {t.label}
            {t.count > 0 && <span className="rounded-full bg-st-red px-1.5 text-xs text-destructive-foreground">{t.count}</span>}
          </button>
        ))}
      </div>

      {tab === "missions" && (
        <>
          {todo.length === 0 ? <Empty>Aucune mission en attente de validation.</Empty> : (
            <ul className="grid gap-4">
              {todo.map((m) => (
                <li key={m.id} className="panel p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{name(m.submitted_by)} · {db.poles.find((x) => x.id === m.pole_id)?.name ?? "Sans service"}</p>
                      <h2 className="text-xl font-semibold">{m.title}</h2>
                      <p className="text-sm text-muted-foreground">
                        Soumise le {fmtDateTime(m.submitted_at)} · il y a {elapsed(m.submitted_at)}
                        {m.time_spent_minutes ? ` · temps consacré ${hours(m.time_spent_minutes)}` : ""}
                      </p>
                    </div>
                    <Pill tone={PRIORITY[m.priority].tone}>Priorité {PRIORITY[m.priority].label.toLowerCase()}</Pill>
                  </div>
                  <div className="mt-3 rounded-xl bg-muted p-3 text-sm">
                    <p className="whitespace-pre-wrap">{m.report}</p>
                    {m.comment && <p className="mt-2 whitespace-pre-wrap text-muted-foreground">Commentaire : {m.comment}</p>}
                    <Links text={m.links} />
                  </div>
                  <div className="mt-3"><Attachments missionId={m.id} /></div>
                  {m.correction_count > 0 && <p className="mt-2 text-xs font-medium text-st-orange">Nouvelle soumission après {m.correction_count} demande{m.correction_count > 1 ? "s" : ""} de correction.</p>}
                  <p className="mt-2 text-xs text-muted-foreground">
                    {m.pole_id
                      ? `Après validation, seront prévenus : ${validationRecipients(m, db.profiles).map(name).join(", ")}.`
                      : `Aucun service indiqué : seul ${name(m.assignee_id)} sera prévenu.`}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button className="bg-st-green text-white hover:bg-st-green/90" onClick={() => act.decideMission(m, "valider", "")}><Check /> Valider</Button>
                    <Button className="bg-st-orange text-white hover:bg-st-orange/90" onClick={() => setAsk({ m, d: "corriger" })}><RotateCcw /> Demander une correction</Button>
                    <Button className="bg-st-red text-white hover:bg-st-red/90" onClick={() => setAsk({ m, d: "refuser" })}><X /> Refuser</Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {mine.length > 0 && (
            <section className="mt-6">
              <h2 className="mb-2 text-lg font-semibold">Vos missions en attente de l'autre administrateur</h2>
              <ul className="grid gap-2 text-sm">
                {mine.map((m) => <li key={m.id} className="rounded-xl bg-muted px-3 py-2">{m.title} — soumise le {fmtDateTime(m.submitted_at)}</li>)}
              </ul>
            </section>
          )}
        </>
      )}

      {tab === "materiel" && (requests.length === 0 ? <Empty>Aucune demande de matériel en attente.</Empty> : (
        <ul className="grid gap-4">
          {requests.map((r) => (
            <li key={r.id} className="panel p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{name(r.requester_id)}{r.activity && ` · ${r.activity}`}</p>
                  <h2 className="text-xl font-semibold">{r.reason}</h2>
                  <p className="text-sm text-muted-foreground">Envoyée le {fmtDateTime(r.created_at)} · il y a {elapsed(r.created_at)}</p>
                </div>
                <span className="flex flex-wrap gap-1.5">
                  <Pill tone={URGENCY[r.urgency]}>Urgence {r.urgency}</Pill>
                  {r.status === "infos" && <Pill tone="orange">Informations demandées</Pill>}
                </span>
              </div>
              <ul className="mt-3 grid gap-1 text-sm">
                {r.items.map((it, i) => (
                  <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 rounded-xl bg-muted px-3 py-2">
                    <span className="min-w-0"><span className="font-medium">{it.qty} × {it.label}</span>{it.link && <a href={it.link} target="_blank" rel="noreferrer" className="ml-2 text-xs underline">Voir le produit</a>}</span>
                    <span className="tabular-nums">{euro(it.qty * it.unit_price)}</span>
                  </li>
                ))}
              </ul>
              {r.comments && <p className="mt-2 text-sm text-muted-foreground">{r.comments}</p>}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <p className="font-bold">Total estimé : <span className="tabular-nums">{euro(requestTotal(r.items))}</span></p>
                <Button onClick={() => setDecide(r)}>Traiter la demande</Button>
              </div>
            </li>
          ))}
        </ul>
      ))}

      {tab === "historique" && (history.length === 0 ? <Empty>Aucune décision enregistrée.</Empty> : (
        <ul className="grid gap-2 text-sm">
          {history.map((h) => (
            <li key={h.id} className="panel grid gap-1 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <span className="min-w-0">
                <span className="block truncate font-semibold">{h.title}</span>
                <span className="block text-xs text-muted-foreground">{name(h.who)} — décision de {name(h.by)} le {fmtDateTime(h.at)}{h.note && ` — ${h.note}`}</span>
              </span>
              {h.badge}
            </li>
          ))}
        </ul>
      ))}

      <FormDialog
        open={!!ask}
        onOpenChange={(o) => !o && setAsk(null)}
        title={ask?.d === "refuser" ? "Refuser la mission" : "Demander une correction"}
        description={ask?.m.title}
        submitLabel={ask?.d === "refuser" ? "Refuser" : "Demander la correction"}
        fields={[{ name: "note", label: ask?.d === "refuser" ? "Motif du refus" : "Corrections attendues", type: "textarea", required: true }]}
        onSubmit={(v) => (ask ? act.decideMission(ask.m, ask.d, v("note")) : false)}
      />
      {decide && <DecideRequest request={decide} onClose={() => setDecide(null)} />}
    </>
  );
}

import { useState } from "react";
import { Copy, MoreHorizontal, Pencil, Play, Send, ShieldAlert, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useActions } from "@/lib/actions";
import { PRIORITY, RECURRENCE } from "@/lib/labels";
import { OPEN_STATUSES, fmtDate, fmtDateTime, hours, todayStr } from "@/lib/rules";
import { useData, useName } from "@/lib/store";
import type { Mission, Priority, Recurrence } from "@/lib/types";
import { FormDialog, MissionBadge, Pill, type FieldDef } from "./common";

const opts = <T extends string>(rec: Record<T, string | { label: string }>) =>
  (Object.entries(rec) as [T, string | { label: string }][]).map(([value, v]) => ({ value, label: typeof v === "string" ? v : v.label }));

export function MissionFormDialog({ open, onOpenChange, mission, defaults }: { open: boolean; onOpenChange: (o: boolean) => void; mission?: Mission | undefined; defaults?: Record<string, string> | undefined }) {
  const { db } = useData();
  const act = useActions();
  const [assoc, setAssoc] = useState<string[]>(mission?.associate_ids ?? []);
  const people = db.profiles.filter((p) => p.active).map((p) => ({ value: p.id, label: p.first_name }));
  const fields: FieldDef[] = [
    { name: "title", label: "Intitulé", required: true, wide: true },
    { name: "description", label: "Description détaillée", type: "textarea" },
    { name: "pole_id", label: "Service concerné (pôle)", type: "select", options: db.poles.map((p) => ({ value: p.id, label: p.name })) },
    { name: "assignee_id", label: "Collaborateur responsable", type: "select", options: people, required: true },
    { name: "start_date", label: "Date de début", type: "date", required: true },
    { name: "due_date", label: "Date limite", type: "date", required: true },
    { name: "due_time", label: "Heure souhaitée", type: "time" },
    { name: "estimated_minutes", label: "Durée estimée (minutes)", type: "number" },
    { name: "priority", label: "Niveau de priorité", type: "select", options: opts(PRIORITY), required: true },
    { name: "recurrence", label: "Récurrence", type: "select", options: opts(RECURRENCE), required: true },
    { name: "recurrence_days", label: "Fréquence personnalisée (jours)", type: "number" },
    { name: "instructions", label: "Instructions", type: "textarea" },
    { name: "checklist", label: "Étapes à réaliser (une par ligne)", type: "textarea" },
  ];
  const initial: Record<string, string> = mission
    ? {
        title: mission.title, description: mission.description, pole_id: mission.pole_id ?? "", assignee_id: mission.assignee_id,
        start_date: mission.start_date, due_date: mission.due_date, due_time: mission.due_time ?? "", estimated_minutes: String(mission.estimated_minutes),
        priority: mission.priority, recurrence: mission.recurrence, recurrence_days: mission.recurrence_days ? String(mission.recurrence_days) : "",
        instructions: mission.instructions, checklist: mission.checklist.map((c) => c.label).join("\n"),
      }
    : { start_date: todayStr(), due_date: todayStr(), priority: "normale", recurrence: "aucune", estimated_minutes: "60", ...defaults };
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={mission ? "Modifier la mission" : "Nouvelle mission"}
      fields={fields}
      initial={initial}
      submitLabel={mission ? "Enregistrer" : "Créer et attribuer"}
      onSubmit={(v) => {
        const old = new Map((mission?.checklist ?? []).map((c) => [c.label, c.done]));
        const input = {
          title: v("title").trim(),
          description: v("description"),
          pole_id: v("pole_id") || null,
          assignee_id: v("assignee_id"),
          associate_ids: assoc.filter((a) => a !== v("assignee_id")),
          start_date: v("start_date"),
          due_date: v("due_date") < v("start_date") ? v("start_date") : v("due_date"),
          due_time: v("due_time") || null,
          estimated_minutes: Number(v("estimated_minutes")) || 0,
          priority: v("priority") as Priority,
          instructions: v("instructions"),
          checklist: v("checklist").split("\n").map((l) => l.trim()).filter(Boolean).map((label) => ({ label, done: old.get(label) ?? false })),
          recurrence: v("recurrence") as Recurrence,
          recurrence_days: v("recurrence") === "personnalisee" ? Number(v("recurrence_days")) || 1 : null,
        };
        if (mission) act.editMission(mission, input);
        else act.createMission(input);
      }}
    >
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Collaborateurs associés</legend>
        <div className="flex flex-wrap gap-2">
          {people.map((p) => (
            <label key={p.value} className="flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 text-sm">
              <input type="checkbox" checked={assoc.includes(p.value)} onChange={(e) => setAssoc((a) => (e.target.checked ? [...a, p.value] : a.filter((x) => x !== p.value)))} />
              {p.label}
            </label>
          ))}
        </div>
      </fieldset>
    </FormDialog>
  );
}

export function SubmitDialog({ mission, onClose }: { mission: Mission | null; onClose: () => void }) {
  const act = useActions();
  return (
    <FormDialog
      open={!!mission}
      onOpenChange={(o) => !o && onClose()}
      title="Soumettre pour validation"
      description={mission ? `${mission.title} — Nasser ou Clothilde validera votre travail.` : undefined}
      submitLabel="Soumettre pour validation"
      fields={[
        { name: "report", label: "Compte rendu du travail réalisé", type: "textarea", required: true },
        { name: "minutes", label: "Temps consacré (minutes)", type: "number" },
        { name: "links", label: "Liens et justificatifs (un par ligne)", type: "textarea", placeholder: "https://…" },
      ]}
      onSubmit={(v) => (mission ? act.submitMission(mission, v("report"), v("minutes") ? Number(v("minutes")) : null, v("links")) : false)}
    />
  );
}

export function BlockDialog({ mission, onClose }: { mission: Mission | null; onClose: () => void }) {
  const act = useActions();
  return (
    <FormDialog
      open={!!mission}
      onOpenChange={(o) => !o && onClose()}
      title="Signaler une difficulté"
      description={mission ? `${mission.title} — la mission passera au statut « Bloquée » et la direction sera prévenue.` : undefined}
      submitLabel="Signaler"
      fields={[{ name: "reason", label: "Difficulté rencontrée", type: "textarea", required: true }]}
      onSubmit={(v) => {
        if (mission) act.blockMission(mission, v("reason").trim());
      }}
    />
  );
}

export function MissionDetail({ mission, onClose }: { mission: Mission | null; onClose: () => void }) {
  const { db, me, update } = useData();
  const name = useName();
  const m = mission ? (db.missions.find((x) => x.id === mission.id) ?? null) : null;
  const mine = !!m && (m.assignee_id === me.id || m.associate_ids.includes(me.id));
  return (
    <Dialog open={!!m} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        {m && (
          <>
            <DialogHeader>
              <DialogTitle className="font-display text-2xl">{m.title}</DialogTitle>
              <DialogDescription>
                {db.poles.find((p) => p.id === m.pole_id)?.name ?? "Sans pôle"} · {name(m.assignee_id)}
                {m.associate_ids.length > 0 && ` avec ${m.associate_ids.map(name).join(", ")}`}
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 text-sm">
              <div className="flex flex-wrap gap-2">
                <MissionBadge mission={m} />
                <Pill tone={PRIORITY[m.priority].tone}>Priorité {PRIORITY[m.priority].label.toLowerCase()}</Pill>
                <Pill tone="brown" dot={false}>{RECURRENCE[m.recurrence]}</Pill>
              </div>
              <dl className="grid grid-cols-2 gap-3">
                <div><dt className="text-xs text-muted-foreground">Début</dt><dd>{fmtDate(m.start_date, "d MMMM yyyy")}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Échéance</dt><dd>{fmtDate(m.due_date, "d MMMM yyyy")}{m.due_time && ` à ${m.due_time}`}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Durée estimée</dt><dd>{hours(m.estimated_minutes)}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Temps consacré</dt><dd>{m.time_spent_minutes ? hours(m.time_spent_minutes) : "—"}</dd></div>
              </dl>
              {m.description && <p className="whitespace-pre-wrap">{m.description}</p>}
              {m.instructions && (
                <div><p className="text-xs font-medium uppercase text-muted-foreground">Instructions</p><p className="whitespace-pre-wrap">{m.instructions}</p></div>
              )}
              {m.checklist.length > 0 && (
                <div>
                  <p className="mb-1 text-xs font-medium uppercase text-muted-foreground">Étapes</p>
                  <ul className="grid gap-1">
                    {m.checklist.map((c, i) => (
                      <li key={c.label}>
                        <label className="flex items-center gap-2">
                          <input type="checkbox" checked={c.done} disabled={!mine || !OPEN_STATUSES.includes(m.status)} onChange={(e) => update("missions", m.id, { checklist: m.checklist.map((x, j) => (j === i ? { ...x, done: e.target.checked } : x)) })} />
                          <span className={c.done ? "text-muted-foreground line-through" : ""}>{c.label}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {m.report && (
                <div className="rounded-xl bg-muted p-3">
                  <p className="text-xs font-medium uppercase text-muted-foreground">Compte rendu — soumis par {name(m.submitted_by)} le {fmtDateTime(m.submitted_at)}</p>
                  <p className="mt-1 whitespace-pre-wrap">{m.report}</p>
                  {m.links && (
                    <ul className="mt-2 grid gap-1">
                      {m.links.split("\n").filter(Boolean).map((l) => (
                        <li key={l}><a href={l} target="_blank" rel="noreferrer" className="break-all underline">{l}</a></li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
              {m.decided_by && (
                <div className="rounded-xl border p-3">
                  <p className="text-xs font-medium uppercase text-muted-foreground">Décision de {name(m.decided_by)} le {fmtDateTime(m.decided_at)}</p>
                  {m.decision_note && <p className="mt-1 whitespace-pre-wrap">{m.decision_note}</p>}
                  {m.status === "validee" && m.pole_id && (
                    <p className="mt-1">Transmise au service {db.poles.find((p) => p.id === m.pole_id)?.name ?? "concerné"}.</p>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function MissionRow({ mission: m, showOwner = false, onOpen, onSubmit, onBlock, onEdit }: {
  mission: Mission;
  showOwner?: boolean;
  onOpen: (m: Mission) => void;
  onSubmit: (m: Mission) => void;
  onBlock: (m: Mission) => void;
  onEdit: (m: Mission) => void;
}) {
  const { db, me, remove } = useData();
  const act = useActions();
  const name = useName();
  const mine = m.assignee_id === me.id || m.associate_ids.includes(me.id);
  const open = OPEN_STATUSES.includes(m.status);
  return (
    <li className="panel grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <button type="button" onClick={() => onOpen(m)} className="min-w-0 text-left">
        <p className="truncate font-semibold">{m.title}</p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          {db.poles.find((p) => p.id === m.pole_id)?.name ?? "Sans pôle"}
          {showOwner && ` · ${name(m.assignee_id)}`} · échéance {fmtDate(m.due_date)}
          {m.due_time && ` à ${m.due_time}`} · {hours(m.estimated_minutes)}
        </p>
        <span className="mt-2 flex flex-wrap gap-1.5">
          <MissionBadge mission={m} />
          {(m.priority === "haute" || m.priority === "urgente") && <Pill tone={PRIORITY[m.priority].tone}>{PRIORITY[m.priority].label}</Pill>}
        </span>
        {m.status === "a_corriger" && m.decision_note && <p className="mt-2 text-xs text-st-yellow">À corriger : {m.decision_note}</p>}
        {m.status === "refusee" && m.decision_note && <p className="mt-2 text-xs text-st-red">Motif : {m.decision_note}</p>}
      </button>
      <div className="flex flex-wrap items-center gap-2">
        {mine && (m.status === "a_faire" || m.status === "a_corriger" || m.status === "bloquee") && (
          <Button size="sm" variant="outline" onClick={() => act.startMission(m)}>
            <Play /> {m.status === "a_faire" ? "Commencer" : "Reprendre"}
          </Button>
        )}
        {mine && open && (
          <Button size="sm" onClick={() => onSubmit(m)}>
            <Send /> Soumettre
          </Button>
        )}
        {(me.is_admin || (mine && open)) && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon" variant="ghost" aria-label={`Autres actions pour ${m.title}`}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {mine && open && m.status !== "bloquee" && (
                <DropdownMenuItem onClick={() => onBlock(m)}><ShieldAlert /> Signaler une difficulté</DropdownMenuItem>
              )}
              {me.is_admin && (
                <>
                  <DropdownMenuItem onClick={() => onEdit(m)}><Pencil /> Modifier ou réattribuer</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => act.duplicateMission(m)}><Copy /> Dupliquer</DropdownMenuItem>
                  {m.status !== "validee" && (
                    <DropdownMenuItem
                      onClick={() => {
                        if (window.confirm(`Annuler la mission « ${m.title} » ?`)) {
                          remove("missions", m.id);
                        }
                      }}
                    >
                      <Trash2 /> Annuler la mission
                    </DropdownMenuItem>
                  )}
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </li>
  );
}

/** Liste de missions avec toutes les fenêtres d'action. */
export function MissionList({ missions, showOwner = false, empty }: { missions: Mission[]; showOwner?: boolean; empty: string }) {
  const [detail, setDetail] = useState<Mission | null>(null);
  const [submit, setSubmit] = useState<Mission | null>(null);
  const [block, setBlock] = useState<Mission | null>(null);
  const [edit, setEdit] = useState<Mission | null>(null);
  return (
    <>
      {missions.length === 0 ? (
        <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="grid gap-3">
          {missions.map((m) => (
            <MissionRow key={m.id} mission={m} showOwner={showOwner} onOpen={setDetail} onSubmit={setSubmit} onBlock={setBlock} onEdit={setEdit} />
          ))}
        </ul>
      )}
      <MissionDetail mission={detail} onClose={() => setDetail(null)} />
      <SubmitDialog mission={submit} onClose={() => setSubmit(null)} />
      <BlockDialog mission={block} onClose={() => setBlock(null)} />
      {edit && <MissionFormDialog key={edit.id} open onOpenChange={(o) => !o && setEdit(null)} mission={edit} />}
    </>
  );
}

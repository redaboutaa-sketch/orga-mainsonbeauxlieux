import { useEffect, useState } from "react";
import { BookmarkPlus, Copy, FileText, MoreHorizontal, Paperclip, Pencil, Play, Plus, Send, ShieldAlert, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { useActions } from "@/lib/actions";
import { PRIORITY, RECURRENCE } from "@/lib/labels";
import { OPEN_STATUSES, fmtDate, fmtDateTime, hours, todayStr } from "@/lib/rules";
import { BUCKET, useData, useName } from "@/lib/store";
import type { Mission, MissionTemplate, Priority, Recurrence } from "@/lib/types";
import { Empty, FormDialog, MissionBadge, Pill, type FieldDef, type Getter } from "./common";

const opts = <T extends string>(rec: Record<T, string | { label: string }>) =>
  (Object.entries(rec) as [T, string | { label: string }][]).map(([value, v]) => ({ value, label: typeof v === "string" ? v : v.label }));

export const FILE_TYPES = "image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx";

/** Choix de fichiers : sur téléphone, le navigateur propose aussi l'appareil photo. */
export function FilePicker({ files, onChange, label = "Ajouter des photos ou des documents" }: { files: File[]; onChange: (f: File[]) => void; label?: string }) {
  return (
    <div className="grid gap-2">
      <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed bg-card px-3 py-3 text-sm font-medium hover:bg-muted">
        <Paperclip className="size-4" /> {label}
        <input type="file" multiple accept={FILE_TYPES} className="sr-only" onChange={(e) => { onChange([...files, ...Array.from(e.target.files ?? [])]); e.target.value = ""; }} />
      </label>
      {files.length > 0 && (
        <ul className="grid gap-1 text-sm">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl bg-muted px-3 py-1.5">
              <span className="truncate">{f.name}</span>
              <button type="button" aria-label={`Retirer ${f.name}`} onClick={() => onChange(files.filter((_, j) => j !== i))}><X className="size-4" /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Pièces jointes d'une mission, consultables sur place grâce à des liens temporaires sécurisés. */
export function Attachments({ missionId, canAdd = false }: { missionId: string; canAdd?: boolean }) {
  const { db, me, upload, removeFile } = useData();
  const list = db.attachments.filter((a) => a.mission_id === missionId);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const paths = list.map((a) => a.path).join("|");
  useEffect(() => {
    if (!paths) return;
    let live = true;
    void supabase.storage.from(BUCKET).createSignedUrls(paths.split("|"), 3600).then(({ data }) => {
      if (live && data) setUrls(Object.fromEntries(data.flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl]] : []))));
    });
    return () => {
      live = false;
    };
  }, [paths]);
  if (list.length === 0 && !canAdd) return null;
  return (
    <div>
      <p className="mb-1.5 text-xs font-medium uppercase text-muted-foreground">Pièces jointes</p>
      {list.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-2">
          {list.map((a) => {
            const url = urls[a.path];
            return (
              <li key={a.id} className="relative">
                {a.mime.startsWith("video/") && url ? (
                  <video controls preload="none" src={url} className="h-28 max-w-56 rounded-xl border bg-muted" aria-label={a.name} />
                ) : (
                  <a href={url} target="_blank" rel="noreferrer" title={a.name} className="block">
                    {a.mime.startsWith("image/") && url ? (
                      <img src={url} alt={a.name} loading="lazy" className="size-28 rounded-xl border object-cover" />
                    ) : (
                      <span className="flex h-28 w-36 flex-col items-center justify-center gap-1.5 rounded-xl border bg-muted px-2 text-center text-xs">
                        <FileText className="size-6" />
                        <span className="line-clamp-2 break-all">{a.name}</span>
                      </span>
                    )}
                  </a>
                )}
                {(me.is_admin || a.uploaded_by === me.id) && canAdd && (
                  <button type="button" aria-label={`Retirer ${a.name}`} onClick={() => removeFile(a)} className="absolute -right-1.5 -top-1.5 rounded-full border bg-card p-0.5 shadow-xs">
                    <X className="size-3.5" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {canAdd && (
        <FilePicker
          files={[]}
          label={busy ? "Envoi en cours…" : "Ajouter une pièce jointe"}
          onChange={(files) => {
            if (busy || files.length === 0) return;
            setBusy(true);
            void upload(missionId, files).finally(() => setBusy(false));
          }}
        />
      )}
    </div>
  );
}

const checklistOf = (text: string, old = new Map<string, boolean>()) =>
  text.split("\n").map((l) => l.trim()).filter(Boolean).map((label) => ({ label, done: old.get(label) ?? false }));

/** Champs communs aux missions et aux modèles, rangés dans les options avancées. */
const detailFields = (poles: { id: string; name: string }[]): FieldDef[] => [
  { name: "description", label: "Description détaillée", type: "textarea", advanced: true },
  { name: "instructions", label: "Instructions", type: "textarea", advanced: true },
  { name: "pole_id", label: "Service concerné", type: "select", options: poles.map((p) => ({ value: p.id, label: p.name })), advanced: true },
  { name: "estimated_minutes", label: "Durée estimée (minutes)", type: "number", advanced: true },
  { name: "checklist", label: "Checklist (une étape par ligne)", type: "textarea", advanced: true },
  { name: "recurrence", label: "Récurrence", type: "select", options: opts(RECURRENCE), required: true, advanced: true },
  { name: "recurrence_days", label: "Fréquence personnalisée (jours)", type: "number", advanced: true },
];
const detailValues = (m: Pick<Mission, "description" | "instructions" | "pole_id" | "estimated_minutes" | "checklist" | "recurrence" | "recurrence_days" | "priority" | "title">) => ({
  title: m.title, priority: m.priority, description: m.description, instructions: m.instructions, pole_id: m.pole_id ?? "",
  estimated_minutes: String(m.estimated_minutes), checklist: m.checklist.map((c) => c.label).join("\n"),
  recurrence: m.recurrence, recurrence_days: m.recurrence_days ? String(m.recurrence_days) : "",
});
const detailInput = (v: Getter, old?: Map<string, boolean>) => ({
  title: v("title").trim(),
  priority: v("priority") as Priority,
  description: v("description"),
  instructions: v("instructions"),
  pole_id: v("pole_id") || null,
  estimated_minutes: Number(v("estimated_minutes")) || 0,
  checklist: checklistOf(v("checklist"), old),
  recurrence: v("recurrence") as Recurrence,
  recurrence_days: v("recurrence") === "personnalisee" ? Number(v("recurrence_days")) || 1 : null,
});

function People({ legend, hint, value, onChange, exclude }: { legend: string; hint?: string; value: string[]; onChange: (v: string[]) => void; exclude?: string | undefined }) {
  const { db } = useData();
  return (
    <fieldset>
      <legend className="text-sm font-medium">{legend}</legend>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      <div className="mt-1.5 flex flex-wrap gap-2">
        {db.profiles.filter((p) => p.active && p.id !== exclude).map((p) => (
          <label key={p.id} className="flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 text-sm">
            <input type="checkbox" checked={value.includes(p.id)} onChange={(e) => onChange(e.target.checked ? [...value, p.id] : value.filter((x) => x !== p.id))} />
            {p.first_name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Formulaire rapide : quatre champs visibles, le reste dans « Options avancées ». */
export function MissionFormDialog({ open, onOpenChange, mission, defaults, template }: { open: boolean; onOpenChange: (o: boolean) => void; mission?: Mission | undefined; defaults?: Record<string, string> | undefined; template?: MissionTemplate | undefined }) {
  const { db } = useData();
  const act = useActions();
  const [tplId, setTplId] = useState(template?.id ?? "");
  const [assoc, setAssoc] = useState<string[]>(mission?.associate_ids ?? []);
  const [also, setAlso] = useState<string[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const tpl = db.mission_templates.find((t) => t.id === tplId);
  const people = db.profiles.filter((p) => p.active).map((p) => ({ value: p.id, label: p.first_name }));
  const fields: FieldDef[] = [
    { name: "title", label: "Intitulé de la mission", required: true, wide: true },
    { name: "assignee_id", label: "Collaborateur responsable", type: "select", options: people, required: true },
    { name: "due_date", label: "Date limite", type: "date", required: true },
    { name: "priority", label: "Priorité", type: "select", options: opts(PRIORITY), required: true },
    ...detailFields(db.poles),
    { name: "start_date", label: "Date de début", type: "date", advanced: true },
    { name: "due_time", label: "Heure limite", type: "time", advanced: true },
  ];
  const initial: Record<string, string> = mission
    ? { ...detailValues(mission), assignee_id: mission.assignee_id, start_date: mission.start_date, due_date: mission.due_date, due_time: mission.due_time ?? "" }
    : { start_date: todayStr(), due_date: todayStr(), priority: "normale", recurrence: "aucune", estimated_minutes: "60", ...(tpl ? detailValues(tpl) : {}), ...defaults };
  return (
    <FormDialog
      key={tplId}
      open={open}
      onOpenChange={onOpenChange}
      title={mission ? "Modifier la mission" : "Nouvelle mission"}
      description={mission ? undefined : "Quatre champs suffisent. Le reste se trouve dans les options avancées."}
      fields={fields}
      initial={initial}
      submitLabel={mission ? "Enregistrer" : "Créer et attribuer"}
      top={
        !mission && db.mission_templates.length > 0 ? (
          <label className="grid gap-1.5 text-sm font-medium">
            Partir d'un modèle
            <select className="field" value={tplId} onChange={(e) => setTplId(e.target.value)}>
              <option value="">Aucun modèle</option>
              {db.mission_templates.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
            </select>
          </label>
        ) : undefined
      }
      advanced={
        <>
          <People legend="Collaborateurs associés" hint="Ils travaillent sur la même mission ; le responsable principal reste celui choisi plus haut." value={assoc} onChange={setAssoc} />
          {!mission && (
            <>
              <People legend="Attribuer aussi à" hint="Chaque personne cochée reçoit sa propre copie de la mission, dont elle est responsable." value={also} onChange={setAlso} />
              <div className="grid gap-1.5">
                <p className="text-sm font-medium">Documents associés</p>
                <FilePicker files={files} onChange={setFiles} label="Joindre des documents" />
              </div>
            </>
          )}
        </>
      }
      onSubmit={(v) => {
        const due = v("due_date");
        const start = v("start_date") || due;
        const input = {
          ...detailInput(v, new Map((mission?.checklist ?? []).map((c) => [c.label, c.done]))),
          assignee_id: v("assignee_id"),
          associate_ids: assoc.filter((a) => a !== v("assignee_id")),
          start_date: start > due ? due : start,
          due_date: due,
          due_time: v("due_time") || null,
        };
        if (mission) act.editMission(mission, input);
        else act.createMission(input, also, files);
      }}
    />
  );
}

/** Création ou modification d'un modèle de la bibliothèque. */
export function TemplateFormDialog({ open, onOpenChange, template, from }: { open: boolean; onOpenChange: (o: boolean) => void; template?: MissionTemplate | undefined; from?: Mission | MissionTemplate | undefined }) {
  const { db } = useData();
  const act = useActions();
  const source = template ?? from;
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={template ? "Modifier le modèle" : "Nouveau modèle de mission"}
      fields={[
        { name: "title", label: "Intitulé du modèle", required: true, wide: true },
        { name: "priority", label: "Priorité", type: "select", options: opts(PRIORITY), required: true },
        ...detailFields(db.poles).map((f) => ({ ...f, advanced: false })),
      ]}
      initial={source ? detailValues(source) : { priority: "normale", recurrence: "aucune", estimated_minutes: "60" }}
      onSubmit={(v) => act.saveTemplate(detailInput(v), template?.id)}
    />
  );
}

export function SubmitDialog({ mission, onClose }: { mission: Mission | null; onClose: () => void }) {
  const act = useActions();
  const [files, setFiles] = useState<File[]>([]);
  useEffect(() => setFiles([]), [mission?.id]);
  return (
    <FormDialog
      open={!!mission}
      onOpenChange={(o) => !o && onClose()}
      title="Terminer et soumettre"
      description={mission ? `${mission.title} — la mission sera terminée une fois validée par la direction.` : undefined}
      submitLabel="Soumettre pour validation"
      fields={[
        { name: "report", label: "Compte rendu du travail effectué", type: "textarea", required: true },
        { name: "minutes", label: "Temps consacré en minutes (facultatif)", type: "number", wide: true },
        { name: "comment", label: "Commentaire complémentaire (facultatif)", type: "textarea" },
        { name: "links", label: "Liens externes (un par ligne, facultatif)", type: "textarea", placeholder: "https://…", advanced: true },
      ]}
      onSubmit={(v) => (mission ? act.submitMission(mission, v("report"), v("minutes") ? Number(v("minutes")) : null, v("links"), v("comment"), files) : false)}
    >
      <div className="grid gap-1.5">
        <p className="text-sm font-medium">Justificatifs (facultatif)</p>
        <FilePicker files={files} onChange={setFiles} label="Ajouter des photos, vidéos ou documents" />
      </div>
    </FormDialog>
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

/** Choix d'une mission avant une action : un clic sur la mission ouvre la suite. */
export function MissionPicker({ open, title, missions, onPick, onClose }: { open: boolean; title: string; missions: Mission[]; onPick: (m: Mission) => void; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl">{title}</DialogTitle>
          <DialogDescription>Choisissez la mission concernée.</DialogDescription>
        </DialogHeader>
        {missions.length === 0 ? <Empty>Aucune mission en cours.</Empty> : (
          <ul className="grid gap-2">
            {missions.map((m) => (
              <li key={m.id}>
                <button type="button" onClick={() => onPick(m)} className="grid w-full gap-1 rounded-xl border bg-card px-3 py-2.5 text-left hover:bg-muted">
                  <span className="font-semibold">{m.title}</span>
                  <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">échéance {fmtDate(m.due_date)}{m.due_time && ` à ${m.due_time}`} <MissionBadge mission={m} /></span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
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
              <DialogTitle className="text-2xl">{m.title}</DialogTitle>
              <DialogDescription>
                {db.poles.find((p) => p.id === m.pole_id)?.name ?? "Sans service"} · responsable : {name(m.assignee_id)}
                {m.associate_ids.length > 0 && ` · avec ${m.associate_ids.map(name).join(", ")}`}
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 text-sm">
              <div className="flex flex-wrap gap-2">
                <MissionBadge mission={m} />
                <Pill tone={PRIORITY[m.priority].tone}>Priorité {PRIORITY[m.priority].label.toLowerCase()}</Pill>
                {m.recurrence !== "aucune" && <Pill tone="brown" dot={false}>{RECURRENCE[m.recurrence]}</Pill>}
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
              {m.status === "bloquee" && m.block_reason && (
                <div className="rounded-xl bg-st-violet/10 p-3"><p className="text-xs font-medium uppercase text-st-violet">Difficulté signalée</p><p className="mt-1 whitespace-pre-wrap">{m.block_reason}</p></div>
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
                  {m.comment && <p className="mt-2 whitespace-pre-wrap text-muted-foreground">Commentaire : {m.comment}</p>}
                  <Links text={m.links} />
                </div>
              )}
              <Attachments missionId={m.id} canAdd={m.status !== "validee" && m.status !== "annulee" && (me.is_admin || (mine && OPEN_STATUSES.includes(m.status)))} />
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

export function Links({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <ul className="mt-2 grid gap-1">
      {text.split("\n").filter(Boolean).map((l) => (
        <li key={l}><a href={l} target="_blank" rel="noreferrer" className="break-all underline">{l}</a></li>
      ))}
    </ul>
  );
}

/** Carte de mission : intitulé, échéance, priorité, statut et action principale. */
export function MissionRow({ mission: m, showOwner = false, onOpen, onSubmit, onBlock, onEdit, onTemplate }: {
  mission: Mission;
  showOwner?: boolean;
  onOpen: (m: Mission) => void;
  onSubmit: (m: Mission) => void;
  onBlock: (m: Mission) => void;
  onEdit: (m: Mission) => void;
  onTemplate: (m: Mission) => void;
}) {
  const { db, me } = useData();
  const act = useActions();
  const name = useName();
  const mine = m.assignee_id === me.id || m.associate_ids.includes(me.id);
  const open = OPEN_STATUSES.includes(m.status);
  const files = db.attachments.filter((a) => a.mission_id === m.id).length;
  return (
    <li className="panel grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <button type="button" onClick={() => onOpen(m)} className="min-w-0 text-left">
        <p className="truncate font-bold">{m.title}</p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          Échéance {fmtDate(m.due_date)}{m.due_time && ` à ${m.due_time}`}
          {showOwner && ` · ${name(m.assignee_id)}`}
          {m.pole_id && ` · ${db.poles.find((p) => p.id === m.pole_id)?.name ?? ""}`}
          {files > 0 && ` · ${files} pièce${files > 1 ? "s" : ""} jointe${files > 1 ? "s" : ""}`}
        </p>
        <span className="mt-2 flex flex-wrap gap-1.5">
          <MissionBadge mission={m} />
          <Pill tone={PRIORITY[m.priority].tone}>Priorité {PRIORITY[m.priority].label.toLowerCase()}</Pill>
        </span>
        {m.status === "a_corriger" && m.decision_note && <p className="mt-2 text-xs font-medium text-st-orange">À corriger : {m.decision_note}</p>}
        {m.status === "refusee" && m.decision_note && <p className="mt-2 text-xs font-medium text-st-red">Motif : {m.decision_note}</p>}
      </button>
      <div className="flex flex-wrap items-center gap-2">
        {mine && (m.status === "a_faire" || m.status === "bloquee") && (
          <Button size="sm" variant="outline" onClick={() => act.startMission(m)}>
            <Play /> {m.status === "a_faire" ? "Commencer" : "Reprendre"}
          </Button>
        )}
        {mine && open && (
          <Button size="sm" onClick={() => onSubmit(m)}>
            <Send /> {m.status === "a_corriger" ? "Corriger et soumettre" : "Terminer et soumettre"}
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
                  <DropdownMenuItem onClick={() => onTemplate(m)}><BookmarkPlus /> Enregistrer comme modèle</DropdownMenuItem>
                  {m.status !== "validee" && m.status !== "annulee" && (
                    <DropdownMenuItem
                      onClick={() => {
                        if (window.confirm(`Annuler la mission « ${m.title} » ? Elle restera visible dans l'historique.`)) act.cancelMission(m);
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
  const [tpl, setTpl] = useState<Mission | null>(null);
  return (
    <>
      {missions.length === 0 ? (
        <Empty>{empty}</Empty>
      ) : (
        <ul className="grid gap-3">
          {missions.map((m) => (
            <MissionRow key={m.id} mission={m} showOwner={showOwner} onOpen={setDetail} onSubmit={setSubmit} onBlock={setBlock} onEdit={setEdit} onTemplate={setTpl} />
          ))}
        </ul>
      )}
      <MissionDetail mission={detail} onClose={() => setDetail(null)} />
      <SubmitDialog mission={submit} onClose={() => setSubmit(null)} />
      <BlockDialog mission={block} onClose={() => setBlock(null)} />
      {edit && <MissionFormDialog key={edit.id} open onOpenChange={(o) => !o && setEdit(null)} mission={edit} />}
      {tpl && <TemplateFormDialog key={tpl.id} open onOpenChange={(o) => !o && setTpl(null)} from={tpl} />}
    </>
  );
}

/** Bouton permanent « Nouvelle mission » pour la direction. */
export function NewMissionButton({ compact = false }: { compact?: boolean }) {
  const { me } = useData();
  const [open, setOpen] = useState(false);
  if (!me.is_admin) return null;
  return (
    <>
      <Button onClick={() => setOpen(true)} aria-label="Nouvelle mission">
        <Plus /> <span className={compact ? "hidden sm:inline" : undefined}>Nouvelle mission</span>
      </Button>
      {open && <MissionFormDialog open onOpenChange={setOpen} />}
    </>
  );
}

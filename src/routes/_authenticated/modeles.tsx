import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Copy, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { Empty, PageHeader, Pill } from "@/components/common";
import { MissionFormDialog, TemplateFormDialog } from "@/components/missions";
import { Button } from "@/components/ui/button";
import { useActions } from "@/lib/actions";
import { pageHead } from "@/lib/head";
import { PRIORITY, RECURRENCE } from "@/lib/labels";
import { hours } from "@/lib/rules";
import { useData } from "@/lib/store";
import type { MissionTemplate } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/modeles")({
  head: () => pageHead("Modèles de missions", "Bibliothèque de missions types de Maison Beaux Lieux : utiliser, modifier, dupliquer ou programmer un modèle."),
  component: Templates,
});

function Templates() {
  const { db, me, remove } = useData();
  const act = useActions();
  const [edit, setEdit] = useState<MissionTemplate | "new" | null>(null);
  const [use, setUse] = useState<MissionTemplate | null>(null);
  if (!me.is_admin) return <Empty>Cette page est réservée aux administrateurs.</Empty>;
  const list = [...db.mission_templates].sort((a, b) => a.title.localeCompare(b.title));
  return (
    <>
      <PageHeader title="Modèles de missions" subtitle="Un modèle récurrent recrée la mission automatiquement après chaque validation, au prochain jour travaillé.">
        <Button onClick={() => setEdit("new")}><Plus /> Nouveau modèle</Button>
      </PageHeader>
      {list.length === 0 ? <Empty>Aucun modèle pour le moment.</Empty> : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((t) => (
            <li key={t.id} className="panel flex flex-col gap-3 p-4">
              <div className="min-w-0">
                <h2 className="text-lg font-semibold">{t.title}</h2>
                {t.description && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{t.description}</p>}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Pill tone="brown" dot={false}>{RECURRENCE[t.recurrence]}</Pill>
                <Pill tone={PRIORITY[t.priority].tone}>Priorité {PRIORITY[t.priority].label.toLowerCase()}</Pill>
                <Pill tone="gray" dot={false}>{hours(t.estimated_minutes)}</Pill>
                {t.pole_id && <Pill tone="gray" dot={false}>{db.poles.find((p) => p.id === t.pole_id)?.name ?? ""}</Pill>}
              </div>
              <div className="mt-auto flex flex-wrap items-center gap-2">
                <Button size="sm" onClick={() => setUse(t)}><Play /> Utiliser</Button>
                <Button size="icon" variant="ghost" aria-label={`Modifier ${t.title}`} onClick={() => setEdit(t)}><Pencil /></Button>
                <Button size="icon" variant="ghost" aria-label={`Dupliquer ${t.title}`} onClick={() => { const { id: _id, created_at: _c, ...rest } = t; void _id; void _c; act.saveTemplate({ ...rest, title: `${t.title} (copie)` }); }}><Copy /></Button>
                <Button size="icon" variant="ghost" aria-label={`Supprimer ${t.title}`} onClick={() => { if (window.confirm(`Supprimer le modèle « ${t.title} » ? Les missions déjà créées ne changent pas.`)) remove("mission_templates", t.id, "Modèle supprimé"); }}><Trash2 /></Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {edit && <TemplateFormDialog key={edit === "new" ? "new" : edit.id} open onOpenChange={(o) => !o && setEdit(null)} template={edit === "new" ? undefined : edit} />}
      {use && <MissionFormDialog key={use.id} open onOpenChange={(o) => !o && setUse(null)} template={use} />}
    </>
  );
}

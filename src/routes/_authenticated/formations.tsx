import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { Bar, DataTable, FormDialog, PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/head";
import { fmtDate, pct, todayStr } from "@/lib/rules";
import { useData, useName } from "@/lib/store";
import type { Training } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/formations")({
  head: () => pageHead("Formations", "Calendrier des formations de Maison Beaux Lieux : dates, salles, formateurs et inscriptions."),
  component: Trainings,
});

function Trainings() {
  const { db, me, insert, update, remove } = useData();
  const name = useName();
  const [edit, setEdit] = useState<Training | "new" | null>(null);
  const current = edit && edit !== "new" ? edit : null;
  const rows = [...db.trainings].sort((a, b) => a.start_date.localeCompare(b.start_date));
  return (
    <>
      <PageHeader title="Formations" subtitle="Les formations programmées apparaissent aussi dans le planning.">
        {me.is_admin && <Button onClick={() => setEdit("new")}><Plus /> Programmer une formation</Button>}
      </PageHeader>
      <DataTable
        rows={rows}
        empty="Aucune formation programmée."
        onRow={me.is_admin ? setEdit : undefined}
        cols={[
          { h: "Formation", c: (t) => <span className="font-medium">{t.title}</span> },
          { h: "Dates", c: (t) => (t.start_date === t.end_date ? fmtDate(t.start_date, "d MMM yyyy") : `${fmtDate(t.start_date)} → ${fmtDate(t.end_date, "d MMM yyyy")}`) },
          { h: "Formateur", c: (t) => name(t.trainer_id) },
          { h: "Salle", c: (t) => t.room || "—" },
          { h: "Inscriptions", c: (t) => <div className="min-w-28"><span className="tabular-nums">{t.enrolled} / {t.seats}</span><Bar value={pct(t.enrolled, t.seats)} className="mt-1" /></div> },
        ]}
      />
      <FormDialog
        open={!!edit}
        onOpenChange={(o) => !o && setEdit(null)}
        title={current ? "Modifier la formation" : "Programmer une formation"}
        fields={[
          { name: "title", label: "Intitulé", required: true, wide: true },
          { name: "start_date", label: "Début", type: "date", required: true },
          { name: "end_date", label: "Fin", type: "date", required: true },
          { name: "trainer_id", label: "Formateur", type: "select", options: db.profiles.filter((p) => p.active).map((p) => ({ value: p.id, label: p.first_name })) },
          { name: "room", label: "Salle" },
          { name: "seats", label: "Places", type: "number", required: true },
          { name: "enrolled", label: "Inscrits", type: "number" },
          { name: "notes", label: "Notes", type: "textarea" },
        ]}
        initial={current ? { title: current.title, start_date: current.start_date, end_date: current.end_date, trainer_id: current.trainer_id ?? "", room: current.room, seats: String(current.seats), enrolled: String(current.enrolled), notes: current.notes } : { start_date: todayStr(), end_date: todayStr(), seats: "6", enrolled: "0" }}
        onSubmit={(v) => {
          const row = { title: v("title").trim(), start_date: v("start_date"), end_date: v("end_date") < v("start_date") ? v("start_date") : v("end_date"), trainer_id: v("trainer_id") || null, room: v("room"), seats: Number(v("seats")) || 0, enrolled: Number(v("enrolled")) || 0, notes: v("notes") };
          if (current) update("trainings", current.id, row);
          else insert("trainings", row);
        }}
      >
        {current && (
          <Button type="button" variant="outline" onClick={() => { if (window.confirm("Supprimer cette formation ?")) { remove("trainings", current.id); setEdit(null); } }}>
            Supprimer la formation
          </Button>
        )}
      </FormDialog>
    </>
  );
}

import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { DataTable, FormDialog, PageHeader, Pill, Stat } from "@/components/common";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/head";
import { fmtDate, todayStr } from "@/lib/rules";
import { useData } from "@/lib/store";
import type { Booking } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/coworking")({
  head: () => pageHead("Coworking", "Réservations, visites et abonnements des espaces de coworking de Maison Beaux Lieux."),
  component: Coworking,
});

const KIND = { reservation: "Réservation", visite: "Visite", abonnement: "Abonnement" } as const;
const STATUS = { confirmee: { label: "Confirmée", tone: "green" }, en_attente: { label: "En attente", tone: "blue" }, annulee: { label: "Annulée", tone: "red" } } as const;

function Coworking() {
  const { db, insert, update, remove } = useData();
  const [edit, setEdit] = useState<Booking | "new" | null>(null);
  const current = edit && edit !== "new" ? edit : null;
  const today = todayStr();
  const rows = [...db.bookings].sort((a, b) => (a.date + a.start_time).localeCompare(b.date + b.start_time));
  const active = rows.filter((b) => b.status !== "annulee");
  return (
    <>
      <PageHeader title="Coworking" subtitle="Les réservations apparaissent aussi dans le planning.">
        <Button onClick={() => setEdit("new")}><Plus /> Nouvelle réservation</Button>
      </PageHeader>
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Aujourd'hui" value={active.filter((b) => b.date === today).length} />
        <Stat label="À venir" value={active.filter((b) => b.date > today).length} />
        <Stat label="Visites programmées" value={active.filter((b) => b.kind === "visite" && b.date >= today).length} />
        <Stat label="Abonnements" value={active.filter((b) => b.kind === "abonnement").length} />
      </div>
      <DataTable
        rows={rows}
        empty="Aucune réservation enregistrée."
        onRow={setEdit}
        cols={[
          { h: "Date", c: (b) => `${fmtDate(b.date, "EEE d MMM")} · ${b.start_time}–${b.end_time}` },
          { h: "Professionnel", c: (b) => <span className="font-medium">{b.client}</span> },
          { h: "Espace", c: (b) => b.space },
          { h: "Type", c: (b) => KIND[b.kind] },
          { h: "Statut", c: (b) => <Pill tone={STATUS[b.status].tone}>{STATUS[b.status].label}</Pill> },
        ]}
      />
      <FormDialog
        open={!!edit}
        onOpenChange={(o) => !o && setEdit(null)}
        title={current ? "Modifier la réservation" : "Nouvelle réservation"}
        fields={[
          { name: "client", label: "Professionnel", required: true },
          { name: "space", label: "Espace ou cabine", required: true },
          { name: "date", label: "Date", type: "date", required: true },
          { name: "kind", label: "Type", type: "select", required: true, options: Object.entries(KIND).map(([value, label]) => ({ value, label })) },
          { name: "start_time", label: "Début", type: "time", required: true },
          { name: "end_time", label: "Fin", type: "time", required: true },
          { name: "status", label: "Statut", type: "select", required: true, options: Object.entries(STATUS).map(([value, s]) => ({ value, label: s.label })) },
          { name: "notes", label: "Notes", type: "textarea" },
        ]}
        initial={current ? { client: current.client, space: current.space, date: current.date, kind: current.kind, start_time: current.start_time, end_time: current.end_time, status: current.status, notes: current.notes } : { date: today, kind: "reservation", status: "confirmee", start_time: "09:00", end_time: "12:00" }}
        onSubmit={(v) => {
          const row = { client: v("client").trim(), space: v("space").trim(), date: v("date"), kind: v("kind") as Booking["kind"], start_time: v("start_time"), end_time: v("end_time"), status: v("status") as Booking["status"], notes: v("notes") };
          if (current) update("bookings", current.id, row);
          else insert("bookings", row);
        }}
      >
        {current && (
          <Button type="button" variant="outline" onClick={() => { if (window.confirm("Supprimer cette réservation ?")) { remove("bookings", current.id); setEdit(null); } }}>
            Supprimer la réservation
          </Button>
        )}
      </FormDialog>
    </>
  );
}

import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { DataTable, FormDialog, PageHeader, Pill, Select, Stat } from "@/components/common";
import { Button } from "@/components/ui/button";
import { useActions } from "@/lib/actions";
import { pageHead, searchOf } from "@/lib/head";
import { PROSPECT_STATUS } from "@/lib/labels";
import { euro, fmtDate, todayStr } from "@/lib/rules";
import { useData, useName } from "@/lib/store";
import type { Prospect, ProspectStatus } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/commercial")({
  validateSearch: searchOf("statut"),
  head: () => pageHead("Commercial", "Suivi des prospects de Maison Beaux Lieux : contacts, relances, rendez-vous, devis et conversions."),
  component: Commercial,
});

function Commercial() {
  const { db, me, insert, update } = useData();
  const act = useActions();
  const name = useName();
  const { statut } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [edit, setEdit] = useState<Prospect | "new" | null>(null);
  const current = edit && edit !== "new" ? edit : null;
  const today = todayStr();
  const rows = db.prospects.filter((p) => !statut || p.status === statut).sort((a, b) => (a.next_action_date ?? "9").localeCompare(b.next_action_date ?? "9"));
  const won = db.prospects.filter((p) => p.status === "converti");
  const openOnes = db.prospects.filter((p) => p.status !== "converti" && p.status !== "perdu");
  const statuses = Object.keys(PROSPECT_STATUS) as ProspectStatus[];
  return (
    <>
      <PageHeader title="Commercial" subtitle="Suivi des prospects et des actions commerciales">
        <Select label="Statut" value={statut ?? ""} onChange={(v) => navigate({ to: ".", search: { statut: v || undefined }, replace: true })} options={[{ value: "", label: "Tous les statuts" }, ...statuses.map((s) => ({ value: s, label: PROSPECT_STATUS[s].label }))]} />
        <Button onClick={() => setEdit("new")}><Plus /> Nouveau prospect</Button>
      </PageHeader>
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Prospects en cours" value={openOnes.length} />
        <Stat label="Montant potentiel" value={euro(openOnes.reduce((s, p) => s + p.amount, 0))} />
        <Stat label="Convertis" value={won.length} tone="green" />
        <Stat label="Chiffre d'affaires facturé" value={euro(won.reduce((s, p) => s + p.invoiced, 0))} />
        <Stat label="Chiffre d'affaires encaissé" value={euro(won.reduce((s, p) => s + p.cashed, 0))} />
      </div>
      <DataTable
        rows={rows}
        empty="Aucun prospect ne correspond."
        onRow={setEdit}
        cols={[
          { h: "Prospect", c: (p) => <><p className="font-medium">{p.name}</p><p className="text-xs text-muted-foreground">{p.wish}</p></> },
          { h: "Source", c: (p) => p.source || "—" },
          { h: "Responsable", c: (p) => name(p.owner_id) },
          { h: "Dernière relance", c: (p) => fmtDate(p.last_followup) },
          { h: "Prochaine action", c: (p) => <span className={p.next_action_date && p.next_action_date < today && p.status !== "converti" && p.status !== "perdu" ? "font-medium text-st-red" : ""}>{p.next_action || "—"}{p.next_action_date && ` · ${fmtDate(p.next_action_date)}`}</span> },
          { h: "Montant", right: true, c: (p) => euro(p.amount) },
          { h: "Statut", c: (p) => <Pill tone={PROSPECT_STATUS[p.status].tone}>{PROSPECT_STATUS[p.status].label}</Pill> },
        ]}
      />
      <FormDialog
        open={!!edit}
        onOpenChange={(o) => !o && setEdit(null)}
        title={current ? current.name : "Nouveau prospect"}
        fields={[
          { name: "name", label: "Nom du prospect", required: true },
          { name: "contact", label: "Coordonnées" },
          { name: "source", label: "Source du contact" },
          { name: "wish", label: "Formation ou prestation souhaitée" },
          { name: "owner_id", label: "Collaborateur responsable", type: "select", options: db.profiles.filter((p) => p.active).map((p) => ({ value: p.id, label: p.first_name })) },
          { name: "status", label: "Statut commercial", type: "select", required: true, options: statuses.map((s) => ({ value: s, label: PROSPECT_STATUS[s].label })) },
          { name: "first_contact", label: "Premier contact", type: "date", required: true },
          { name: "last_followup", label: "Dernière relance", type: "date" },
          { name: "next_action", label: "Prochaine action" },
          { name: "next_action_date", label: "Date de la prochaine action", type: "date" },
          { name: "amount", label: "Montant potentiel (€)", type: "number" },
          { name: "invoiced", label: "Montant facturé (€)", type: "number" },
          { name: "cashed", label: "Montant encaissé (€)", type: "number" },
          { name: "notes", label: "Commentaires", type: "textarea" },
        ]}
        initial={current ? { name: current.name, contact: current.contact, source: current.source, wish: current.wish, owner_id: current.owner_id ?? "", status: current.status, first_contact: current.first_contact, last_followup: current.last_followup ?? "", next_action: current.next_action, next_action_date: current.next_action_date ?? "", amount: String(current.amount), invoiced: String(current.invoiced), cashed: String(current.cashed), notes: current.notes } : { status: "nouveau", first_contact: today, owner_id: me.id, amount: "0", invoiced: "0", cashed: "0" }}
        onSubmit={(v) => {
          const status = v("status") as ProspectStatus;
          const row = {
            name: v("name").trim(), contact: v("contact"), source: v("source"), wish: v("wish"), owner_id: v("owner_id") || null, status,
            first_contact: v("first_contact"), last_followup: v("last_followup") || null, next_action: v("next_action"), next_action_date: v("next_action_date") || null,
            amount: Number(v("amount")) || 0, invoiced: Number(v("invoiced")) || 0, cashed: Number(v("cashed")) || 0, notes: v("notes"),
            converted_at: status === "converti" ? (current?.converted_at ?? today) : null,
          };
          if (current) update("prospects", current.id, row);
          else insert("prospects", row);
          if (status === "converti" && current?.status !== "converti") act.log("Prospect converti", row.name);
        }}
      />
    </>
  );
}

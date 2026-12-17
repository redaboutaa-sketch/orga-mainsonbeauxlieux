import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, Plus } from "lucide-react";
import { Bar, DataTable, Empty, FormDialog, PageHeader, Panel, Pill, Stat } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ExportButtons } from "@/components/export-buttons";
import { useActions } from "@/lib/actions";
import { pageHead, searchOf } from "@/lib/head";
import { CATEGORIES, ORDER_STATUS } from "@/lib/labels";
import { budgetSummary, euro, fmtDate, fmtDateTime, orderHT, orderRealHT, pct, todayStr, ttc } from "@/lib/rules";
import { useData, useName } from "@/lib/store";
import type { Order, StockItem, StockMove } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/commandes")({
  validateSearch: searchOf("onglet", "mois"),
  head: () => pageHead("Commandes et stocks", "Suivi des commandes, des réceptions, de l'inventaire et du budget matériel de Maison Beaux Lieux."),
  component: Orders,
});

function Receive({ order, onClose }: { order: Order; onClose: () => void }) {
  const act = useActions();
  const [qty, setQty] = useState(order.items.map((i) => i.received));
  const [inv, setInv] = useState(order.invoice_ref);
  const [bl, setBl] = useState(order.delivery_ref);
  const [ht, setHt] = useState(order.invoice_ht === null ? "" : String(order.invoice_ht));
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Réception — {order.supplier} {order.number}</DialogTitle>
          <DialogDescription>Le stock n'est mis à jour qu'avec les quantités réellement réceptionnées.</DialogDescription>
        </DialogHeader>
        <ul className="grid gap-2">
          {order.items.map((it, i) => (
            <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl bg-muted px-3 py-2 text-sm">
              <span className="min-w-0 truncate"><span className="font-medium">{it.label}</span> · commandé : {it.qty}</span>
              <label className="flex items-center gap-2 text-xs">Reçu<input type="number" min={it.received} max={it.qty} className="field w-20" value={qty[i] ?? 0} onChange={(e) => setQty((q) => q.map((x, j) => (j === i ? Number(e.target.value) : x)))} /></label>
            </li>
          ))}
        </ul>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="grid gap-1 text-sm font-medium">Bon de livraison<input className="field" value={bl} onChange={(e) => setBl(e.target.value)} /></label>
          <label className="grid gap-1 text-sm font-medium">Facture<input className="field" value={inv} onChange={(e) => setInv(e.target.value)} /></label>
          <label className="grid gap-1 text-sm font-medium">Montant facturé HT (€)<input type="number" min={0} step="any" className="field" value={ht} onChange={(e) => setHt(e.target.value)} /></label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Annuler</Button>
          <Button onClick={() => { act.receiveOrder(order, qty, inv, bl, ht === "" ? null : Number(ht)); onClose(); }}>Enregistrer la réception</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const MOVES: Record<StockMove["kind"], string> = { entree: "Entrée", sortie: "Sortie", reservation: "Réservation pour une formation", liberation: "Libération de réserve" };

function Orders() {
  const { db, me, insert, update } = useData();
  const act = useActions();
  const name = useName();
  const s = Route.useSearch();
  const navigate = Route.useNavigate();
  const tabs = me.is_admin ? (["commandes", "stocks", "budget"] as const) : (["stocks"] as const);
  const tab = tabs.find((t) => t === s.onglet) ?? tabs[0];
  const month = s.mois && /^\d{4}-\d{2}$/.test(s.mois) ? s.mois : todayStr().slice(0, 7);
  const [receive, setReceive] = useState<Order | null>(null);
  const [item, setItem] = useState<StockItem | "new" | null>(null);
  const [move, setMove] = useState<StockItem | null>(null);
  const currentItem = item && item !== "new" ? item : null;
  const b = budgetSummary(db, month);
  const group = (key: (o: Order, i: Order["items"][number]) => string) => {
    const map = new Map<string, number>();
    for (const o of b.orders) for (const i of o.items) map.set(key(o, i) || "Non précisé", (map.get(key(o, i) || "Non précisé") ?? 0) + i.qty * i.price_ht);
    return [...map.entries()].sort((x, y) => y[1] - x[1]);
  };
  const low = db.stock_items.filter((i) => i.qty < i.min_qty);
  return (
    <>
      <PageHeader title="Commandes et stocks" subtitle={low.length > 0 ? `${low.length} article${low.length > 1 ? "s" : ""} sous le seuil minimum` : "Inventaire à jour"}>
        <div className="flex overflow-hidden rounded-xl border bg-card">
          {tabs.map((t) => (
            <button key={t} type="button" aria-pressed={tab === t} onClick={() => navigate({ to: ".", search: (p) => ({ ...p, onglet: t }), replace: true })} className={cn("px-3 py-2 text-sm capitalize", tab === t && "bg-primary text-primary-foreground")}>{t}</button>
          ))}
        </div>
      </PageHeader>

      {tab === "commandes" && (
        <DataTable
          rows={[...db.orders].sort((a, c) => (c.order_date ?? "").localeCompare(a.order_date ?? ""))}
          empty="Aucune commande enregistrée. Les commandes se créent depuis une demande de matériel validée."
          cols={[
            { h: "Commande", c: (o) => <><p className="font-medium">{o.supplier}</p><p className="text-xs text-muted-foreground">{o.number}</p></> },
            { h: "Articles", c: (o) => <ul>{o.items.map((i, k) => <li key={k}>{i.received}/{i.qty} {i.label}</li>)}</ul> },
            { h: "Commandée le", c: (o) => fmtDate(o.order_date) },
            { h: "Livraison prévue", c: (o) => fmtDate(o.expected_date) },
            { h: "HT", right: true, c: (o) => euro(orderHT(o)) },
            { h: "TTC", right: true, c: (o) => euro(ttc(orderHT(o), o.vat_rate)) },
            { h: "Pièces", c: (o) => <span className="text-xs">{o.invoice_ref ? `Facture ${o.invoice_ref}` : "Facture —"}<br />{o.delivery_ref ? `BL ${o.delivery_ref}` : "BL —"}</span> },
            { h: "Statut", c: (o) => <Pill tone={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].label}</Pill> },
            { h: "", c: (o) => o.status !== "annulee" && (
              <div className="flex gap-1">
                <Button size="sm" variant="outline" onClick={() => setReceive(o)}>Réception</Button>
                {o.status === "commandee" && <Button size="sm" variant="ghost" onClick={() => { if (window.confirm("Annuler cette commande ?")) { update("orders", o.id, { status: "annulee" });} }}>Annuler</Button>}
              </div>
            ) },
          ]}
        />
      )}

      {tab === "stocks" && (
        <>
          {me.is_admin && <div className="mb-3 flex justify-end"><Button onClick={() => setItem("new")}><Plus /> Nouvel article</Button></div>}
          <DataTable
            rows={[...db.stock_items].sort((a, c) => a.label.localeCompare(c.label))}
            empty="L'inventaire est vide."
            cols={[
              { h: "Article", c: (i) => <><p className="font-medium">{i.label}</p><p className="text-xs text-muted-foreground">{i.ref} · {i.category}</p></> },
              { h: "Emplacement", c: (i) => i.location || "—" },
              { h: "Fournisseur", c: (i) => i.supplier || "—" },
              { h: "Disponible", right: true, c: (i) => <span className={i.qty < i.min_qty ? "font-semibold text-st-red" : ""}>{i.qty}{i.qty < i.min_qty && <AlertTriangle className="ml-1 inline size-3.5" aria-label="Sous le seuil minimum" />}</span> },
              { h: "Réservé", right: true, c: (i) => i.reserved },
              { h: "Seuil", right: true, c: (i) => i.min_qty },
              { h: "Prix d'achat", right: true, c: (i) => euro(i.price) },
              { h: "", c: (i) => (
                <div className="flex flex-wrap gap-1">
                  <Button size="sm" variant="outline" onClick={() => setMove(i)}>Mouvement</Button>
                  {me.is_admin && <Button size="sm" variant="ghost" onClick={() => setItem(i)}>Fiche</Button>}
                  <Button size="sm" variant="ghost" asChild><Link to="/materiel" search={{ nouvelle: "1", article: i.label }}>Réapprovisionner</Link></Button>
                </div>
              ) },
            ]}
          />
          <Panel title="Historique des entrées et sorties" className="mt-6">
            {db.stock_moves.length === 0 ? <Empty>Aucun mouvement enregistré.</Empty> : (
              <ul className="grid gap-2 text-sm">
                {db.stock_moves.slice(0, 30).map((m) => (
                  <li key={m.id} className="flex flex-wrap justify-between gap-2 rounded-xl bg-muted px-3 py-2">
                    <span>{MOVES[m.kind]} · {m.qty} × {db.stock_items.find((i) => i.id === m.item_id)?.label ?? "Article supprimé"}{m.note && ` — ${m.note}`}</span>
                    <span className="text-xs text-muted-foreground">{name(m.user_id)} · {fmtDateTime(m.at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </>
      )}

      {tab === "budget" && (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-sm">Mois<input type="month" className="field w-auto" value={month} onChange={(e) => navigate({ to: ".", search: (p) => ({ ...p, mois: e.target.value || undefined }), replace: true })} /></label>
            <span className="flex flex-wrap gap-2 print:hidden">
              <ExportButtons
                filename={`depenses-materiel-${month}.xlsx`}
                sheet="Dépenses"
                rows={() => [
                  ["Fournisseur", "Commande", "Date", "Article", "Catégorie", "Activité", "Quantité", "Reçu", "Prix unitaire HT", "Total HT", "Total TTC"],
                  ...b.orders.flatMap((o) => o.items.map((i) => [o.supplier, o.number, o.order_date ?? "", i.label, i.category, o.activity, i.qty, i.received, i.price_ht, i.qty * i.price_ht, ttc(i.qty * i.price_ht, o.vat_rate)])),
                  [],
                  ["Budget mensuel prévu", b.planned],
                  ["Demandes validées", b.validated],
                  ["Commandes HT", b.orderedHT],
                  ["Dépenses réelles HT", b.realHT],
                  ["Dépenses réelles TTC", b.realTTC],
                  ["Budget restant", b.remaining],
                ]}
              />
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Budget mensuel prévu" value={euro(b.planned)} />
            <Stat label="Montant des demandes" value={euro(b.requested)} />
            <Stat label="Demandes validées" value={euro(b.validated)} />
            <Stat label="Montant des commandes" value={euro(b.orderedHT)} hint="HT" />
            <Stat label="Dépenses réelles HT" value={euro(b.realHT)} />
            <Stat label="Dépenses réelles TTC" value={euro(b.realTTC)} />
            <Stat label="Budget engagé" value={euro(b.engaged)} hint="commandes + demandes validées non commandées" />
            <Stat label="Budget restant" value={euro(b.remaining)} tone={b.remaining < 0 ? "red" : "green"} />
          </div>
          <div className="mt-2"><Bar value={pct(b.engaged, b.planned)} /></div>
          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            {([["Dépenses par catégorie", group((_, i) => i.category)], ["Dépenses par formation ou activité", group((o) => o.activity)], ["Dépenses par fournisseur", group((o) => o.supplier)]] as const).map(([title, rows]) => (
              <Panel key={title} title={title}>
                {rows.length === 0 ? <Empty>Aucune dépense ce mois-ci.</Empty> : (
                  <ul className="grid gap-2 text-sm">{rows.map(([k, v]) => <li key={k} className="flex justify-between gap-3"><span className="min-w-0 truncate">{k}</span><span className="tabular-nums">{euro(v)}</span></li>)}</ul>
                )}
              </Panel>
            ))}
          </div>
          <p className="mt-4 text-xs text-muted-foreground">Une demande validée déjà commandée n'est comptée qu'une fois, par sa commande. Dépense réelle = facture si elle est saisie, sinon quantités réceptionnées ({euro(b.orders.reduce((x, o) => x + orderRealHT(o), 0))} HT).</p>
        </>
      )}

      {receive && <Receive order={receive} onClose={() => setReceive(null)} />}
      <FormDialog
        open={!!item}
        onOpenChange={(o) => !o && setItem(null)}
        title={currentItem ? currentItem.label : "Nouvel article"}
        description="Les quantités se modifient uniquement par un mouvement de stock enregistré."
        fields={[
          { name: "ref", label: "Référence", required: true },
          { name: "label", label: "Désignation", required: true },
          { name: "category", label: "Catégorie", type: "select", required: true, options: CATEGORIES.map((c) => ({ value: c, label: c })) },
          { name: "supplier", label: "Fournisseur" },
          { name: "location", label: "Emplacement" },
          { name: "min_qty", label: "Seuil minimum", type: "number", required: true },
          { name: "price", label: "Prix d'achat (€)", type: "number" },
        ]}
        initial={currentItem ? { ref: currentItem.ref, label: currentItem.label, category: currentItem.category, supplier: currentItem.supplier, location: currentItem.location, min_qty: String(currentItem.min_qty), price: String(currentItem.price) } : { category: CATEGORIES[0] ?? "", min_qty: "1", price: "0" }}
        onSubmit={(v) => {
          const row = { ref: v("ref").trim(), label: v("label").trim(), category: v("category"), supplier: v("supplier"), location: v("location"), min_qty: Number(v("min_qty")) || 0, price: Number(v("price")) || 0 };
          if (currentItem) update("stock_items", currentItem.id, row);
          else insert("stock_items", { ...row, qty: 0, reserved: 0 });
        }}
      />
      <FormDialog
        open={!!move}
        onOpenChange={(o) => !o && setMove(null)}
        title={`Mouvement — ${move?.label ?? ""}`}
        description={move ? `Disponible : ${move.qty} · réservé : ${move.reserved}` : undefined}
        fields={[
          { name: "kind", label: "Type de mouvement", type: "select", required: true, options: (Object.keys(MOVES) as StockMove["kind"][]).map((k) => ({ value: k, label: MOVES[k] })) },
          { name: "qty", label: "Quantité", type: "number", required: true },
          { name: "note", label: "Motif ou formation concernée", wide: true },
        ]}
        initial={{ kind: "sortie", qty: "1" }}
        onSubmit={(v) => (move ? act.stockMove(move, v("kind") as StockMove["kind"], Number(v("qty")), v("note")) : false)}
      />
    </>
  );
}

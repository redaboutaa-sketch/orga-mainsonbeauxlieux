import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Plus, Trash2 } from "lucide-react";
import { Empty, FormDialog, PageHeader, Pill } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DecideRequest, RequestTracker } from "@/components/requests";
import { useActions } from "@/lib/actions";
import { pageHead, searchOf } from "@/lib/head";
import { CATEGORIES, REQUEST_STATUS } from "@/lib/labels";
import { approvedTotal, euro, fmtDate, fmtDateTime, requestTotal } from "@/lib/rules";
import { useData, useName } from "@/lib/store";
import type { MaterialRequest, RequestItem } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/materiel")({
  validateSearch: searchOf("nouvelle", "article"),
  head: () => pageHead("Demandes de matériel", "Demandes de matériel et de consommables de l'équipe, avec validation par la direction."),
  component: Material,
});

const emptyItem = (label = ""): RequestItem => ({ label, qty: 1, qty_approved: null, category: CATEGORIES[0] ?? "", unit_price: 0, supplier: "", link: "" });
const URGENCY = { faible: "Faible", normale: "Normale", urgente: "Urgente" } as const;

function NewRequest({ open, onOpenChange, article }: { open: boolean; onOpenChange: (o: boolean) => void; article?: string | undefined }) {
  const act = useActions();
  const { db } = useData();
  const [items, setItems] = useState<RequestItem[]>([emptyItem(article)]);
  const [f, setF] = useState({ reason: article ? "Réapprovisionnement du stock" : "", activity: "", wanted_date: "", urgency: "normale" as MaterialRequest["urgency"], comments: "" });
  const setItem = (i: number, patch: Partial<RequestItem>) => setItems((list) => list.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="text-2xl">Nouvelle demande de matériel</DialogTitle>
          <DialogDescription>Nasser et Clothilde seront prévenus. Aucune commande n'est passée automatiquement.</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            const clean = items.filter((i) => i.label.trim() && i.qty > 0);
            if (act.submitRequest({ ...f, wanted_date: f.wanted_date || null, items: clean })) onOpenChange(false);
          }}
        >
          <div className="grid gap-3">
            {items.map((it, i) => (
              <fieldset key={i} className="grid gap-2 rounded-2xl border p-3 sm:grid-cols-6">
                <legend className="px-1 text-xs font-medium text-muted-foreground">Article {i + 1}</legend>
                <label className="grid gap-1 text-xs sm:col-span-4">Désignation du produit ou matériel *<input required className="field" value={it.label} onChange={(e) => setItem(i, { label: e.target.value })} /></label>
                <label className="grid gap-1 text-xs sm:col-span-2">Quantité *<input required type="number" min={1} className="field" value={it.qty} onChange={(e) => setItem(i, { qty: Number(e.target.value) })} /></label>
                <label className="grid gap-1 text-xs sm:col-span-2">Prix estimatif à l'unité (€, facultatif)<input type="number" min={0} step="any" className="field" value={it.unit_price || ""} onChange={(e) => setItem(i, { unit_price: Number(e.target.value) })} /></label>
                <label className="grid gap-1 text-xs sm:col-span-4">Lien fournisseur (facultatif)<input type="url" placeholder="https://…" className="field" value={it.link} onChange={(e) => setItem(i, { link: e.target.value })} /></label>
                <details className="text-xs sm:col-span-6">
                  <summary className="cursor-pointer font-medium text-muted-foreground">Catégorie et fournisseur</summary>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <label className="grid gap-1">Catégorie<select className="field" value={it.category} onChange={(e) => setItem(i, { category: e.target.value })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
                    <label className="grid gap-1">Fournisseur proposé<input className="field" value={it.supplier} onChange={(e) => setItem(i, { supplier: e.target.value })} /></label>
                  </div>
                </details>
                {items.length > 1 && (
                  <Button type="button" size="sm" variant="ghost" className="justify-self-start sm:col-span-6" onClick={() => setItems((l) => l.filter((_, j) => j !== i))}><Trash2 /> Retirer cet article</Button>
                )}
              </fieldset>
            ))}
            <Button type="button" variant="outline" className="justify-self-start" onClick={() => setItems((l) => [...l, emptyItem()])}><Plus /> Ajouter un article</Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-sm font-medium">Motif de la demande *<input required className="field" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></label>
            <label className="grid gap-1 text-sm font-medium">Service concerné<select className="field" value={f.activity} onChange={(e) => setF({ ...f, activity: e.target.value })}><option value="">—</option>{db.poles.map((p) => <option key={p.id}>{p.name}</option>)}</select></label>
            <label className="grid gap-1 text-sm font-medium">Date souhaitée<input type="date" className="field" value={f.wanted_date} onChange={(e) => setF({ ...f, wanted_date: e.target.value })} /></label>
            <label className="grid gap-1 text-sm font-medium">Niveau d'urgence<select className="field" value={f.urgency} onChange={(e) => setF({ ...f, urgency: e.target.value as MaterialRequest["urgency"] })}>{Object.entries(URGENCY).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
            <label className="grid gap-1 text-sm font-medium sm:col-span-2">Commentaire (facultatif)<textarea rows={2} className="field" value={f.comments} onChange={(e) => setF({ ...f, comments: e.target.value })} /></label>
          </div>
          <p className="text-right text-lg font-semibold">Montant total estimé : <span className="tabular-nums">{euro(requestTotal(items))}</span></p>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Annuler</Button>
            <Button type="submit">Envoyer la demande</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Material() {
  const { db, me } = useData();
  const act = useActions();
  const name = useName();
  const { nouvelle, article } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [create, setCreate] = useState(nouvelle === "1");
  const [decide, setDecide] = useState<MaterialRequest | null>(null);
  const [order, setOrder] = useState<MaterialRequest | null>(null);
  const list = db.material_requests.filter((r) => me.is_admin || r.requester_id === me.id).sort((a, b) => b.created_at.localeCompare(a.created_at));
  return (
    <>
      <PageHeader title={me.is_admin ? "Demandes de matériel" : "Mes demandes"} subtitle={me.is_admin ? "Toutes les demandes de l'équipe" : "Vos demandes de matériel et leur suivi"}>
        <Button onClick={() => setCreate(true)}><Plus /> Nouvelle demande</Button>
      </PageHeader>
      {list.length === 0 ? <Empty>Aucune demande de matériel.</Empty> : (
        <ul className="grid gap-4">
          {list.map((r) => {
            const hasOrder = db.orders.some((o) => o.request_id === r.id && o.status !== "annulee");
            const accepted = r.status === "acceptee" || r.status === "partielle";
            return (
              <li key={r.id} className="panel p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-xl font-semibold">{r.reason}</h2>
                    <p className="text-xs text-muted-foreground">
                      {name(r.requester_id)} · {fmtDateTime(r.created_at)}{r.activity && ` · ${r.activity}`}{r.wanted_date && ` · souhaité le ${fmtDate(r.wanted_date)}`} · urgence {URGENCY[r.urgency].toLowerCase()}
                    </p>
                  </div>
                  <Pill tone={REQUEST_STATUS[r.status].tone}>{REQUEST_STATUS[r.status].label}</Pill>
                </div>
                <ul className="mt-3 grid gap-1 text-sm">
                  {r.items.map((it, i) => (
                    <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 rounded-xl bg-muted px-3 py-2">
                      <span className="min-w-0">
                        <span className="font-medium">{it.qty} × {it.label}</span>
                        <span className="block truncate text-xs text-muted-foreground">{it.category}{it.supplier && ` · ${it.supplier}`}{it.qty_approved !== null && ` · autorisé : ${it.qty_approved}`}</span>
                        {it.link && <a href={it.link} target="_blank" rel="noreferrer" className="text-xs underline">Voir le produit</a>}
                      </span>
                      <span className="tabular-nums">{euro(it.qty * it.unit_price)}</span>
                    </li>
                  ))}
                </ul>
                {r.comments && <p className="mt-2 text-sm text-muted-foreground">{r.comments}</p>}
                <div className="mt-3"><RequestTracker request={r} /></div>
                {r.decided_by && (
                  <p className="mt-2 text-sm">Décision de <strong>{name(r.decided_by)}</strong> le {fmtDateTime(r.decided_at)}{r.decision_note && ` — ${r.decision_note}`}</p>
                )}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <p className="font-semibold">Total estimé : <span className="tabular-nums">{euro(requestTotal(r.items))}</span>{accepted && <span className="font-normal text-muted-foreground"> · autorisé : {euro(approvedTotal(r.items))}</span>}</p>
                  <div className="flex flex-wrap gap-2">
                    {me.is_admin && (r.status === "en_attente" || r.status === "infos") && <Button onClick={() => setDecide(r)}>Traiter la demande</Button>}
                    {me.is_admin && accepted && !hasOrder && <Button variant="outline" onClick={() => setOrder(r)}>Enregistrer la commande</Button>}
                    {accepted && hasOrder && <Pill tone="brown" dot={false}>Commande enregistrée</Pill>}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {create && (
        <NewRequest
          open
          onOpenChange={(o) => {
            setCreate(o);
            if (!o && nouvelle) void navigate({ to: ".", search: {}, replace: true });
          }}
          article={article}
        />
      )}
      {decide && <DecideRequest request={decide} onClose={() => setDecide(null)} />}
      <FormDialog
        open={!!order}
        onOpenChange={(o) => !o && setOrder(null)}
        title="Enregistrer la commande"
        description="À remplir une fois la commande passée par vos soins auprès du fournisseur. Aucun paiement n'est déclenché."
        fields={[{ name: "supplier", label: "Fournisseur", required: true }, { name: "number", label: "Numéro de commande", required: true }, { name: "expected", label: "Livraison prévue", type: "date" }]}
        initial={{ supplier: order?.items[0]?.supplier ?? "" }}
        onSubmit={(v) => (order ? act.createOrder(order, v("supplier").trim(), v("number").trim(), v("expected") || null) : false)}
      />
    </>
  );
}

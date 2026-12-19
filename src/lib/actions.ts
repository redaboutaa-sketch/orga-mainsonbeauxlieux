import { toast } from "sonner";
import { DECISION_STATUS, decisionBlocker, requestDecisionBlocker, submitBlocker, todayStr, type Decision } from "./rules";
import { useData } from "./store";
import type { MaterialRequest, Mission, MissionTemplate, Order, RequestItem, StockItem, StockMove } from "./types";

export type MissionInput = Pick<
  Mission,
  | "title" | "description" | "pole_id" | "assignee_id" | "associate_ids" | "start_date" | "due_date" | "due_time"
  | "estimated_minutes" | "priority" | "instructions" | "checklist" | "recurrence" | "recurrence_days"
>;
export type TemplateInput = Omit<MissionTemplate, "id" | "created_at">;

const blank = {
  block_reason: null, report: null, time_spent_minutes: null, links: null, comment: null, submitted_at: null, submitted_by: null,
  decided_at: null, decided_by: null, decision_note: null, correction_count: 0,
};

/**
 * Actions de l'application. Chaque règle est revérifiée par la base, qui écrit aussi
 * les notifications, l'historique et la prochaine occurrence des missions récurrentes.
 * Les messages de confirmation ne s'affichent qu'une fois l'enregistrement réussi.
 */
export function useActions() {
  const { db, me, insert, update, rpc, upload } = useData();
  const now = () => new Date().toISOString();
  const fail = (msg: string) => {
    toast.error(msg);
    return false;
  };

  return {
    /** Crée la mission pour le responsable, plus une mission distincte pour chaque personne de `also`. */
    createMission(input: MissionInput, also: string[] = [], files: File[] = []) {
      const owners = [input.assignee_id, ...also.filter((id) => id !== input.assignee_id)];
      owners.forEach((assignee_id, i) => {
        const row = { ...input, ...blank, assignee_id, associate_ids: input.associate_ids.filter((a) => a !== assignee_id), status: "a_faire" as const, created_by: me.id, created_at: now() };
        const m = insert(
          "missions",
          row,
          i === 0 ? (owners.length > 1 ? `${owners.length} missions créées et attribuées` : "Mission créée et attribuée") : undefined,
          files.length > 0 ? () => void upload(m.id, files) : undefined,
        );
      });
    },
    editMission(m: Mission, patch: Partial<MissionInput>) {
      update("missions", m.id, patch, "Mission mise à jour");
    },
    duplicateMission(m: Mission) {
      const { id: _id, ...rest } = m;
      void _id;
      insert("missions", { ...rest, ...blank, title: `${m.title} (copie)`, status: "a_faire", created_by: me.id, created_at: now() }, "Mission dupliquée");
    },
    cancelMission(m: Mission) {
      update("missions", m.id, { status: "annulee" }, "Mission annulée");
    },
    saveTemplate(t: TemplateInput, id?: string) {
      if (id) update("mission_templates", id, t, "Modèle mis à jour");
      else insert("mission_templates", { ...t, created_at: now() }, "Modèle enregistré");
    },
    startMission(m: Mission) {
      update("missions", m.id, { status: "en_cours", block_reason: null });
    },
    blockMission(m: Mission, reason: string) {
      update("missions", m.id, { status: "bloquee", block_reason: reason }, "Difficulté signalée à la direction");
    },
    submitMission(m: Mission, report: string, minutes: number | null, links: string, comment = "", files: File[] = []) {
      const err = submitBlocker(m, me, report);
      if (err) return fail(err);
      void (async () => {
        if (files.length > 0 && !(await upload(m.id, files))) {
          toast.error("La mission n'a pas été soumise : réessayez l'envoi des pièces jointes.");
          return;
        }
        update(
          "missions",
          m.id,
          {
            status: "en_attente", report: report.trim(), time_spent_minutes: minutes, links: links.trim() || null, comment: comment.trim() || null,
            submitted_at: now(), submitted_by: me.id, decided_at: null, decided_by: null,
          },
          "Mission soumise pour validation",
        );
      })();
      return true;
    },
    decideMission(m: Mission, decision: Decision, note: string) {
      const err = decisionBlocker(m, me, decision, note);
      if (err) return fail(err);
      const service = db.poles.find((p) => p.id === m.pole_id)?.name;
      const ok = { valider: service ? `Mission validée et transmise au service ${service}` : "Mission validée", corriger: "Correction demandée", refuser: "Mission refusée" }[decision];
      update("missions", m.id, { status: DECISION_STATUS[decision], decided_at: now(), decided_by: me.id, decision_note: note.trim() || null }, ok);
      return true;
    },
    submitRequest(input: Pick<MaterialRequest, "reason" | "activity" | "wanted_date" | "urgency" | "comments" | "items">) {
      if (input.items.length === 0) return fail("Ajoutez au moins un article.");
      insert("material_requests", { ...input, requester_id: me.id, created_at: now(), status: "en_attente", decided_by: null, decided_at: null, decision_note: null }, "Demande transmise à la direction");
      return true;
    },
    decideRequest(r: MaterialRequest, decision: "acceptee" | "infos" | "refusee", note: string, quantities: number[]) {
      const err = requestDecisionBlocker(r, me, decision, note);
      if (err) return fail(err);
      const items: RequestItem[] = r.items.map((it, i) => ({
        ...it,
        qty_approved: decision === "acceptee" ? Math.max(0, Math.min(it.qty, quantities[i] ?? it.qty)) : decision === "refusee" ? 0 : null,
      }));
      const partial = decision === "acceptee" && items.some((it) => (it.qty_approved ?? 0) < it.qty);
      const status = partial ? "partielle" : decision;
      const ok = { acceptee: "Demande de matériel validée", partielle: "Demande acceptée partiellement", infos: "Informations demandées", refusee: "Demande de matériel refusée" }[status];
      update("material_requests", r.id, { status, items, decided_by: me.id, decided_at: now(), decision_note: note.trim() || null }, ok);
      return true;
    },
    createOrder(r: MaterialRequest, supplier: string, number: string, expected: string | null) {
      if (db.orders.some((o) => o.request_id === r.id && o.status !== "annulee")) return fail("Une commande existe déjà pour cette demande.");
      insert(
        "orders",
        {
          request_id: r.id,
          supplier,
          number,
          items: r.items.filter((i) => (i.qty_approved ?? 0) > 0).map((i) => ({
            label: i.label,
            category: i.category,
            qty: i.qty_approved ?? 0,
            received: 0,
            price_ht: i.unit_price,
            stock_item_id: db.stock_items.find((s) => s.label.toLowerCase() === i.label.toLowerCase())?.id ?? null,
          })),
          vat_rate: 20, order_date: todayStr(), expected_date: expected, status: "commandee",
          invoice_ref: "", delivery_ref: "", invoice_ht: null, activity: r.activity,
        },
        "Commande enregistrée",
      );
      return true;
    },
    stockMove(item: StockItem, kind: StockMove["kind"], qty: number, note: string) {
      if (!(qty > 0)) return fail("Indiquez une quantité supérieure à zéro.");
      if (kind === "sortie" && qty > item.qty) return fail("Quantité supérieure au stock disponible.");
      if (kind === "reservation" && qty > item.qty - item.reserved) return fail("Quantité supérieure au stock non réservé.");
      if (kind === "liberation" && qty > item.reserved) return fail("Quantité supérieure à la réserve.");
      void rpc("stock_move", { _item: item.id, _kind: kind, _qty: qty, _note: note }).then((ok) => ok && toast.success("Mouvement enregistré"));
      return true;
    },
    receiveOrder(o: Order, received: number[], invoiceRef: string, deliveryRef: string, invoiceHT: number | null) {
      void rpc("receive_order", { _order: o.id, _received: received, _invoice_ref: invoiceRef, _delivery_ref: deliveryRef, _invoice_ht: invoiceHT }).then(
        (ok) => ok && toast.success("Réception enregistrée"),
      );
    },
  };
}

import { toast } from "sonner";
import {
  DECISION_STATUS,
  decisionBlocker,
  nextDates,
  requestDecisionBlocker,
  submitBlocker,
  todayStr,
  type Decision,
} from "./rules";
import { useData } from "./store";
import type { MaterialRequest, Mission, Order, RequestItem, StockItem, StockMove } from "./types";

export type MissionInput = Pick<
  Mission,
  | "title"
  | "description"
  | "pole_id"
  | "assignee_id"
  | "associate_ids"
  | "start_date"
  | "due_date"
  | "due_time"
  | "estimated_minutes"
  | "priority"
  | "instructions"
  | "checklist"
  | "recurrence"
  | "recurrence_days"
>;

const blank = {
  report: null,
  time_spent_minutes: null,
  links: null,
  submitted_at: null,
  submitted_by: null,
  decided_at: null,
  decided_by: null,
  decision_note: null,
  correction_count: 0,
};

export function useActions() {
  const { db, me, insert, update } = useData();
  const now = () => new Date().toISOString();
  const admins = () => db.profiles.filter((p) => p.is_admin && p.active).map((p) => p.id);
  const notify = (users: string[], kind: string, title: string, body: string, link: string, ref: string | null = null) => {
    for (const user_id of new Set(users))
      if (user_id !== me.id) insert("notifications", { user_id, kind, title, body, link, ref, read: false, at: now() });
  };
  const log = (action: string, detail: string) => insert("activity_log", { user_id: me.id, action, detail, at: now() });
  const fail = (msg: string) => {
    toast.error(msg);
    return false;
  };

  return {
    notify,
    log,
    createMission(input: MissionInput) {
      const m = insert("missions", { ...input, ...blank, status: "a_faire", created_by: me.id, created_at: now() });
      notify([input.assignee_id, ...input.associate_ids], "mission", "Nouvelle mission", input.title, "/missions", m.id);
      log("Création de mission", input.title);
      toast.success("Mission créée et attribuée");
      return m;
    },
    editMission(m: Mission, patch: Partial<MissionInput>) {
      update("missions", m.id, patch);
      if (patch.assignee_id && patch.assignee_id !== m.assignee_id) {
        notify([patch.assignee_id], "mission", "Mission attribuée", m.title, "/missions", m.id);
        log("Réattribution de mission", m.title);
      } else log("Modification de mission", m.title);
    },
    duplicateMission(m: Mission) {
      const { id: _id, ...rest } = m;
      void _id;
      insert("missions", { ...rest, ...blank, title: `${m.title} (copie)`, status: "a_faire", created_by: me.id, created_at: now() });
      log("Duplication de mission", m.title);
      toast.success("Mission dupliquée");
    },
    startMission(m: Mission) {
      update("missions", m.id, { status: "en_cours" });
      log("Mission commencée", m.title);
    },
    blockMission(m: Mission, reason: string) {
      update("missions", m.id, { status: "bloquee" });
      notify(admins(), "difficulte", `Difficulté signalée par ${me.first_name}`, `${m.title} — ${reason}`, "/missions", m.id);
      log("Difficulté signalée", `${m.title} — ${reason}`);
      toast.success("Difficulté signalée à la direction");
    },
    submitMission(m: Mission, report: string, minutes: number | null, links: string) {
      const err = submitBlocker(m, me, report);
      if (err) return fail(err);
      update("missions", m.id, {
        status: "en_attente",
        report: report.trim(),
        time_spent_minutes: minutes,
        links: links.trim() || null,
        submitted_at: now(),
        submitted_by: me.id,
        decided_at: null,
        decided_by: null,
      });
      notify(admins(), "soumission", `Travail soumis par ${me.first_name}`, m.title, "/validations", m.id);
      log("Soumission pour validation", m.title);
      toast.success("Mission soumise pour validation");
      return true;
    },
    decideMission(m: Mission, decision: Decision, note: string) {
      const err = decisionBlocker(m, me, decision, note);
      if (err) return fail(err);
      update("missions", m.id, {
        status: DECISION_STATUS[decision],
        decided_at: now(),
        decided_by: me.id,
        decision_note: note.trim() || null,
        correction_count: m.correction_count + (decision === "corriger" ? 1 : 0),
      });
      const titles = { valider: "Mission validée", corriger: "Correction demandée", refuser: "Mission refusée" };
      notify([m.assignee_id], decision === "valider" ? "validation" : decision === "corriger" ? "correction" : "refus", titles[decision], note.trim() ? `${m.title} — ${note.trim()}` : m.title, "/missions", m.id);
      log(titles[decision], m.title);
      const next = decision === "valider" ? nextDates(m) : null;
      if (next) {
        const { id: _id, ...rest } = m;
        void _id;
        insert("missions", { ...rest, ...blank, ...next, status: "a_faire", checklist: m.checklist.map((c) => ({ ...c, done: false })), created_at: now() });
      }
      toast.success(titles[decision]);
      return true;
    },
    submitRequest(input: Pick<MaterialRequest, "reason" | "activity" | "wanted_date" | "urgency" | "comments" | "items">) {
      if (input.items.length === 0) return fail("Ajoutez au moins un article.");
      const r = insert("material_requests", { ...input, requester_id: me.id, created_at: now(), status: "en_attente", decided_by: null, decided_at: null, decision_note: null });
      notify(admins(), "materiel", `Demande de matériel de ${me.first_name}`, input.items.map((i) => i.label).join(", "), "/materiel", r.id);
      log("Demande de matériel", input.items.map((i) => `${i.qty} × ${i.label}`).join(", "));
      toast.success("Demande transmise à la direction");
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
      update("material_requests", r.id, { status, items, decided_by: me.id, decided_at: now(), decision_note: note.trim() || null });
      const title = { acceptee: "Demande de matériel validée", partielle: "Demande acceptée partiellement", infos: "Informations demandées", refusee: "Demande de matériel refusée" }[status];
      notify([r.requester_id], "achat", title, note.trim() || r.items.map((i) => i.label).join(", "), "/materiel", r.id);
      log(title, r.items.map((i) => i.label).join(", "));
      toast.success(title);
      return true;
    },
    createOrder(r: MaterialRequest, supplier: string, number: string, expected: string | null) {
      if (db.orders.some((o) => o.request_id === r.id && o.status !== "annulee")) return fail("Une commande existe déjà pour cette demande.");
      insert("orders", {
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
        vat_rate: 20,
        order_date: todayStr(),
        expected_date: expected,
        status: "commandee",
        invoice_ref: "",
        delivery_ref: "",
        invoice_ht: null,
        activity: r.activity,
      });
      log("Commande enregistrée", `${supplier} ${number}`);
      toast.success("Commande enregistrée");
      return true;
    },
    stockMove(item: StockItem, kind: StockMove["kind"], qty: number, note: string) {
      if (!(qty > 0)) return fail("Indiquez une quantité supérieure à zéro.");
      const free = item.qty - item.reserved;
      if (kind === "sortie" && qty > item.qty) return fail("Quantité supérieure au stock disponible.");
      if (kind === "reservation" && qty > free) return fail("Quantité supérieure au stock non réservé.");
      if (kind === "liberation" && qty > item.reserved) return fail("Quantité supérieure à la réserve.");
      const patch =
        kind === "entree" ? { qty: item.qty + qty }
        : kind === "sortie" ? { qty: item.qty - qty, reserved: Math.min(item.reserved, item.qty - qty) }
        : kind === "reservation" ? { reserved: item.reserved + qty }
        : { reserved: item.reserved - qty };
      update("stock_items", item.id, patch);
      insert("stock_moves", { item_id: item.id, kind, qty, note, user_id: me.id, at: now() });
      log("Mouvement de stock", `${kind} ${qty} × ${item.label}`);
      const newQty = "qty" in patch ? patch.qty : item.qty;
      if (newQty < item.min_qty && item.qty >= item.min_qty)
        notify(admins(), "stock", "Stock insuffisant", `${item.label} : ${newQty} restant(s)`, "/commandes", item.id);
      return true;
    },
    receiveOrder(o: Order, received: number[], invoiceRef: string, deliveryRef: string, invoiceHT: number | null) {
      const items = o.items.map((it, i) => ({ ...it, received: Math.max(it.received, Math.min(it.qty, received[i] ?? it.received)) }));
      items.forEach((it, i) => {
        const delta = it.received - (o.items[i]?.received ?? 0);
        const stock = db.stock_items.find((s) => s.id === it.stock_item_id);
        if (delta > 0 && stock) {
          update("stock_items", stock.id, { qty: stock.qty + delta });
          insert("stock_moves", { item_id: stock.id, kind: "entree", qty: delta, note: `Réception commande ${o.number}`, user_id: me.id, at: now() });
        }
      });
      const all = items.every((it) => it.received >= it.qty);
      const some = items.some((it) => it.received > 0);
      update("orders", o.id, { items, status: all ? "receptionnee" : some ? "partielle" : o.status, invoice_ref: invoiceRef, delivery_ref: deliveryRef, invoice_ht: invoiceHT });
      const req = db.material_requests.find((r) => r.id === o.request_id);
      if (req && some) notify([req.requester_id], "livraison", all ? "Matériel réceptionné" : "Matériel partiellement réceptionné", items.map((i) => `${i.received}/${i.qty} ${i.label}`).join(", "), "/materiel", o.id);
      log("Réception de commande", `${o.supplier} ${o.number}`);
      toast.success("Réception enregistrée");
    },
  };
}

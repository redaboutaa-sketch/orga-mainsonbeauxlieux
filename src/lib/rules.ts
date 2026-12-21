import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  getISODay,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { fr } from "date-fns/locale";
import type {
  Content,
  Db,
  MaterialRequest,
  Mission,
  MissionStatus,
  Objective,
  Order,
  Period,
  Profile,
  RequestItem,
  Message,
  Pole,
} from "./types";

export const iso = (d: Date) => format(d, "yyyy-MM-dd");
export const todayStr = () => iso(new Date());
export const fmtDate = (d: string | null, pattern = "d MMM") =>
  d ? format(parseISO(d), pattern, { locale: fr }) : "—";
export const fmtDateTime = (d: string | null) =>
  d ? format(parseISO(d), "d MMM yyyy 'à' HH'h'mm", { locale: fr }) : "—";
export const euro = (n: number) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 2 }).format(n);
export const hours = (min: number) => {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return m ? `${h} h ${String(m).padStart(2, "0")}` : `${h} h`;
};
export const pct = (done: number, target: number) =>
  target <= 0 ? 0 : Math.min(100, Math.round((done / target) * 100));

export const OPEN_STATUSES: MissionStatus[] = ["a_faire", "en_cours", "a_corriger", "bloquee"];

/** Retard : échéance dépassée et travail pas encore soumis. Le statut reste inchangé. */
export function isLate(m: Pick<Mission, "status" | "due_date">, today: string): boolean {
  return OPEN_STATUSES.includes(m.status) && m.due_date < today;
}

export function submitBlocker(m: Mission, user: Profile, report: string): string | null {
  if (m.assignee_id !== user.id && !m.associate_ids.includes(user.id))
    return "Seul un collaborateur de la mission peut la soumettre.";
  if (!OPEN_STATUSES.includes(m.status)) return "Cette mission ne peut plus être soumise.";
  if (!report.trim()) return "Le compte rendu du travail réalisé est obligatoire.";
  return null;
}

export type Decision = "valider" | "corriger" | "refuser";

export function decisionBlocker(m: Mission, user: Profile, decision: Decision, note: string): string | null {
  if (!user.is_admin) return "Seuls les administrateurs peuvent valider le travail.";
  if (m.assignee_id === user.id || m.submitted_by === user.id)
    return "Vous ne pouvez pas valider votre propre mission.";
  if (m.status !== "en_attente") return "Cette mission a déjà été traitée.";
  if (decision === "refuser" && !note.trim()) return "Le motif du refus est obligatoire.";
  if (decision === "corriger" && !note.trim()) return "Précisez les corrections attendues.";
  return null;
}

/** Une mission validée est renvoyée à son auteur et aux personnes actives du service concerné. */
export function validationRecipients(m: Pick<Mission, "pole_id" | "assignee_id">, profiles: Pick<Profile, "id" | "active" | "pole_ids">[]): string[] {
  const pole = m.pole_id;
  const service = pole ? profiles.filter((p) => p.active && p.pole_ids.includes(pole)).map((p) => p.id) : [];
  return [...new Set([m.assignee_id, ...service])];
}

export const DECISION_STATUS: Record<Decision, MissionStatus> = {
  valider: "validee",
  corriger: "a_corriger",
  refuser: "refusee",
};

export function periodRange(period: Period | "trimestre" | "annee", ref: string): [string, string] {
  const d = parseISO(ref);
  if (period === "jour") return [ref, ref];
  if (period === "semaine")
    return [iso(startOfWeek(d, { weekStartsOn: 1 })), iso(endOfWeek(d, { weekStartsOn: 1 }))];
  if (period === "mois") return [iso(startOfMonth(d)), iso(endOfMonth(d))];
  if (period === "trimestre") {
    const q = Math.floor(d.getMonth() / 3) * 3;
    const s = new Date(d.getFullYear(), q, 1);
    return [iso(s), iso(endOfMonth(addMonths(s, 2)))];
  }
  return [`${d.getFullYear()}-01-01`, `${d.getFullYear()}-12-31`];
}
const within = (date: string | null, [a, b]: [string, string]) =>
  !!date && date.slice(0, 10) >= a && date.slice(0, 10) <= b;

type ObjectiveData = Pick<Db, "missions" | "prospects" | "contents">;

/** Réalisé d'un objectif. Les missions ne comptent qu'une fois validées, chacune une seule fois. */
export function objectiveDone(o: Objective, db: ObjectiveData): number {
  const range = periodRange(o.period, o.start_date);
  const mine = (id: string | null) => o.owner_id === null || id === o.owner_id;
  switch (o.metric) {
    case "missions":
      return db.missions.filter((m) => m.status === "validee" && mine(m.assignee_id) && within(m.decided_at, range)).length;
    case "convertis":
      return db.prospects.filter((p) => p.status === "converti" && mine(p.owner_id) && within(p.converted_at, range)).length;
    case "ca_facture":
      return db.prospects.filter((p) => p.status === "converti" && mine(p.owner_id) && within(p.converted_at, range)).reduce((s, p) => s + p.invoiced, 0);
    case "ca_encaisse":
      return db.prospects.filter((p) => p.status === "converti" && mine(p.owner_id) && within(p.converted_at, range)).reduce((s, p) => s + p.cashed, 0);
    case "publications":
      return db.contents.filter((c: Content) => c.status === "publie" && c.kind !== "Reel" && c.kind !== "Story" && mine(c.owner_id) && within(c.publish_at, range)).length;
    case "reels":
      return db.contents.filter((c: Content) => c.status === "publie" && c.kind === "Reel" && mine(c.owner_id) && within(c.publish_at, range)).length;
    default:
      return o.manual_done;
  }
}

export const requestTotal = (items: RequestItem[]) => items.reduce((s, i) => s + i.qty * i.unit_price, 0);
export const approvedTotal = (items: RequestItem[]) =>
  items.reduce((s, i) => s + (i.qty_approved ?? 0) * i.unit_price, 0);
export const orderHT = (o: Order) => o.items.reduce((s, i) => s + i.qty * i.price_ht, 0);
export const orderRealHT = (o: Order) =>
  o.invoice_ht ?? o.items.reduce((s, i) => s + i.received * i.price_ht, 0);
export const ttc = (ht: number, rate: number) => ht * (1 + rate / 100);

/**
 * Budget du mois sans double comptage : une demande validée déjà commandée
 * est comptée par sa commande, jamais deux fois.
 */
export function budgetSummary(
  db: Pick<Db, "material_requests" | "orders" | "settings">,
  month: string,
) {
  const inMonth = (d: string | null) => !!d && d.slice(0, 7) === month;
  const requests = db.material_requests.filter((r) => inMonth(r.created_at));
  const approved = requests.filter((r) => r.status === "acceptee" || r.status === "partielle");
  const orders = db.orders.filter((o) => o.status !== "annulee" && inMonth(o.order_date ?? null));
  const ordered = new Set(db.orders.filter((o) => o.status !== "annulee").map((o) => o.request_id));
  const requested = requests.reduce((s, r) => s + requestTotal(r.items), 0);
  const validated = approved.reduce((s, r) => s + approvedTotal(r.items), 0);
  const orderedHT = orders.reduce((s, o) => s + orderHT(o), 0);
  const notYetOrdered = approved.filter((r) => !ordered.has(r.id)).reduce((s, r) => s + approvedTotal(r.items), 0);
  const realHT = orders.reduce((s, o) => s + orderRealHT(o), 0);
  const realTTC = orders.reduce((s, o) => s + ttc(orderRealHT(o), o.vat_rate), 0);
  const planned = db.settings[0]?.budget_monthly ?? 0;
  const engaged = orderedHT + notYetOrdered;
  return { planned, requested, validated, orderedHT, realHT, realTTC, engaged, remaining: planned - engaged, orders };
}

export function isAbsent(db: Pick<Db, "absences">, userId: string, day: string) {
  return db.absences.some((a) => a.user_id === userId && a.start_date <= day && a.end_date >= day);
}
export function dayCapacityMin(p: Profile, day: string) {
  if (!p.work_days.includes(getISODay(parseISO(day))) || p.work_days.length === 0) return 0;
  return (p.weekly_hours * 60) / p.work_days.length;
}
/** Conflit : absence, jour non travaillé ou charge prévue supérieure au temps disponible. */
export function dayConflict(db: Pick<Db, "absences" | "missions">, p: Profile, day: string): string | null {
  const load = db.missions
    .filter((m) => m.assignee_id === p.id && m.due_date === day && m.status !== "validee" && m.status !== "refusee" && m.status !== "annulee")
    .reduce((s, m) => s + m.estimated_minutes, 0);
  if (load === 0) return null;
  if (isAbsent(db, p.id, day)) return "Absence ce jour-là";
  const cap = dayCapacityMin(p, day);
  if (cap === 0) return "Jour non travaillé";
  if (load > cap) return `Charge ${hours(load)} pour ${hours(cap)} disponibles`;
  return null;
}
export function weekLoad(missions: Mission[], userId: string, weekStart: string) {
  const end = iso(addDays(parseISO(weekStart), 6));
  return missions
    .filter((m) => m.assignee_id === userId && m.due_date >= weekStart && m.due_date <= end && m.status !== "refusee" && m.status !== "annulee")
    .reduce((s, m) => s + m.estimated_minutes, 0);
}

/** Date de la prochaine occurrence d'une mission récurrente. */
export function nextDates(m: Pick<Mission, "recurrence" | "recurrence_days" | "start_date" | "due_date">) {
  const shift = (d: string) => {
    const date = parseISO(d);
    if (m.recurrence === "quotidienne") return iso(addDays(date, 1));
    if (m.recurrence === "hebdomadaire") return iso(addDays(date, 7));
    if (m.recurrence === "mensuelle") return iso(addMonths(date, 1));
    return iso(addDays(date, Math.max(1, m.recurrence_days ?? 1)));
  };
  if (m.recurrence === "aucune") return null;
  return { start_date: shift(m.start_date), due_date: shift(m.due_date) };
}

export function missionStats(missions: Mission[], today: string) {
  const c = (s: MissionStatus) => missions.filter((m) => m.status === s).length;
  return {
    /** Les missions annulées ne comptent pas dans les missions attribuées. */
    total: missions.length - c("annulee"),
    annulee: c("annulee"),
    a_faire: c("a_faire"),
    en_cours: c("en_cours"),
    en_attente: c("en_attente"),
    validee: c("validee"),
    a_corriger: c("a_corriger"),
    refusee: c("refusee"),
    bloquee: c("bloquee"),
    late: missions.filter((m) => isLate(m, today)).length,
  };
}

export function requestDecisionBlocker(r: MaterialRequest, user: Profile, decision: string, note: string) {
  if (!user.is_admin) return "Seuls les administrateurs peuvent décider.";
  if (r.status !== "en_attente" && r.status !== "infos") return "Cette demande a déjà été traitée.";
  if ((decision === "refusee" || decision === "infos") && !note.trim())
    return decision === "refusee" ? "La justification du refus est obligatoire." : "Précisez les informations attendues.";
  return null;
}

export const REQUEST_STAGES = ["Demande envoyée", "En attente de validation", "Acceptée", "Commandée", "Livraison partielle", "Réceptionnée", "Disponible"] as const;
/**
 * Avancement d'une demande de matériel : `step` est la dernière étape atteinte dans REQUEST_STAGES.
 * Le matériel est disponible dès que la commande est entièrement réceptionnée (le stock est alors à jour).
 */
export function requestStage(r: Pick<MaterialRequest, "id" | "status">, orders: Pick<Order, "request_id" | "status">[]): { step: number; refused: boolean } {
  if (r.status === "refusee") return { step: 1, refused: true };
  if (r.status === "en_attente" || r.status === "infos") return { step: 1, refused: false };
  const order = orders.find((o) => o.request_id === r.id && o.status !== "annulee");
  const step = !order || order.status === "a_commander" ? 2 : order.status === "commandee" ? 3 : order.status === "partielle" ? 4 : 6;
  return { step, refused: false };
}
/** Temps écoulé en clair : « 35 min », « 5 h », « 3 j ». */
export function elapsed(from: string | null, now = Date.now()): string {
  if (!from) return "—";
  const min = Math.max(0, Math.round((now - new Date(from).getTime()) / 60000));
  return min < 60 ? `${min} min` : min < 48 * 60 ? `${Math.floor(min / 60)} h` : `${Math.floor(min / 1440)} j`;
}

/** Un message se retire par son auteur ou par la direction ; il ne se modifie jamais. */
export function canRemoveMessage(m: Pick<Message, "author_id">, user: Pick<Profile, "id" | "is_admin">): boolean {
  return user.is_admin || m.author_id === user.id;
}
/** Discussions dans l'ordre d'affichage : toute l'équipe, puis les services de la personne, puis les autres. */
export function channelsFor(poles: Pick<Pole, "id" | "name">[], user: Pick<Profile, "pole_ids">): { id: string | null; name: string; mine: boolean }[] {
  const rows = poles.map((p) => ({ id: p.id as string | null, name: p.name, mine: user.pole_ids.includes(p.id) }));
  return [{ id: null, name: "Toute l'équipe", mine: true }, ...rows.filter((r) => r.mine), ...rows.filter((r) => !r.mine)];
}

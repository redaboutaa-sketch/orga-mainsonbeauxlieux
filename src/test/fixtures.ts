import { addDays, startOfWeek } from "date-fns";
import { DEFAULT_POLES, EDITORIAL } from "@/lib/labels";
import { iso } from "@/lib/rules";
import type { Db, Mission, Profile } from "@/lib/types";

/** Jeu de données fictif, réservé aux tests automatiques. */
export function buildSeed(): Db {
  const now = new Date();
  const d = (n: number) => iso(addDays(now, n));
  const ts = (n: number, h = 9) => {
    const x = addDays(now, n);
    x.setHours(h, 0, 0, 0);
    return x.toISOString();
  };
  const person = (id: string, first_name: string, job_title: string, is_admin: boolean, weekly_hours = 35, work_days = [1, 2, 3, 4, 5]): Profile => ({
    id,
    first_name,
    job_title,
    email: "",
    is_admin,
    active: true,
    schedule: weekly_hours < 35 ? "9h00 – 16h00" : "9h00 – 17h30",
    weekly_hours,
    work_days,
    access_approved: true,
    access_requested_at: null,
    pole_ids: [],
    modules: ["formations", "coworking", "commercial", "communication", "stocks"],
  });
  const profiles: Profile[] = [
    person("nasser", "Nasser", "Directeur de structure", true),
    person("clothilde", "Clothilde", "Responsable pédagogique", true),
    person("imane", "Imane", "Fonction à définir", false),
    person("albane", "Albane", "Fonction à définir", false),
    person("lily", "Lily", "Fonction à définir", false, 24, [1, 2, 4, 5]),
    person("mountaz", "Mountaz", "Fonction à définir", false),
    person("marie", "Marie", "Fonction à définir", false, 28, [1, 2, 3, 4]),
  ];
  const poles = DEFAULT_POLES.map((p, i) => ({ id: `pole-${i}`, ...p }));
  const mission = (i: number, title: string, pole: number, who: string, due: number, status: Mission["status"], extra: Partial<Mission> = {}): Mission => ({
    id: `m-${i}`,
    title,
    description: "",
    pole_id: `pole-${pole}`,
    assignee_id: who,
    associate_ids: [],
    start_date: d(due - 1),
    due_date: d(due),
    due_time: null,
    estimated_minutes: 90,
    priority: "normale",
    instructions: "",
    checklist: [],
    recurrence: "aucune",
    recurrence_days: null,
    status,
    block_reason: null,
    report: null,
    time_spent_minutes: null,
    links: null,
    comment: null,
    submitted_at: null,
    submitted_by: null,
    decided_at: null,
    decided_by: null,
    decision_note: null,
    correction_count: 0,
    created_by: "nasser",
    created_at: ts(-6),
    ...extra,
  });
  const submitted = (who: string, n: number, report: string): Partial<Mission> => ({
    report,
    time_spent_minutes: 80,
    submitted_at: ts(n, 16),
    submitted_by: who,
  });
  const validated = (who: string, n: number): Partial<Mission> => ({
    ...submitted(who, n, "Travail réalisé comme prévu."),
    decided_at: ts(n, 18),
    decided_by: "clothilde",
  });
  const missions: Mission[] = [
    mission(1, "Préparer la salle de formation", 0, "imane", 0, "en_cours", { priority: "haute", due_time: "08:30", checklist: [{ label: "Installer les postes", done: true }, { label: "Vérifier les consommables", done: false }] }),
    mission(2, "Mettre à jour les dossiers stagiaires", 1, "imane", 1, "a_faire"),
    mission(3, "Relancer les prospects de la semaine", 4, "albane", 0, "a_faire", { priority: "urgente", recurrence: "hebdomadaire" }),
    mission(4, "Envoyer les devis en attente", 4, "albane", -2, "en_cours", { priority: "haute" }),
    mission(5, "Tourner le Reel de démonstration", 3, "lily", 1, "a_faire", { due_time: "14:00" }),
    mission(6, "Programmer les stories du jour", 3, "lily", 0, "en_attente", { recurrence: "quotidienne", ...submitted("lily", 0, "Quatre stories préparées et prêtes à être programmées.") }),
    mission(7, "Préparer les cabines coworking", 2, "mountaz", 0, "a_corriger", { ...submitted("mountaz", -1, "Cabines 1 et 2 prêtes."), decided_at: ts(-1, 18), decided_by: "nasser", decision_note: "La cabine 3 n'a pas été préparée.", correction_count: 1 }),
    mission(8, "Contrôle des disponibilités", 2, "mountaz", 2, "a_faire"),
    mission(9, "Nettoyage et désinfection des cabines", 5, "marie", 0, "en_attente", { recurrence: "quotidienne", ...submitted("marie", -2, "Toutes les cabines ont été nettoyées et désinfectées.") }),
    mission(10, "Vérifier le stock de consommables", 5, "marie", -1, "validee", validated("marie", -1)),
    mission(11, "Collecter les preuves qualité", 6, "clothilde", 3, "en_cours", { priority: "haute" }),
    mission(12, "Mettre à jour le planning des formations", 0, "clothilde", 0, "en_attente", submitted("clothilde", 0, "Planning du mois prochain mis à jour.")),
    mission(13, "Valider le budget matériel du mois", 1, "nasser", 2, "a_faire"),
    mission(14, "Accueil des professionnels", 2, "mountaz", -3, "validee", validated("mountaz", -3)),
    mission(15, "Classement administratif", 1, "imane", -2, "validee", validated("imane", -2)),
    mission(16, "Collecte des témoignages", 3, "lily", -4, "refusee", { ...submitted("lily", -4, "Deux témoignages recueillis."), decided_at: ts(-3, 10), decided_by: "nasser", decision_note: "Les autorisations de diffusion sont manquantes." }),
    mission(17, "Appels téléphoniques prospects", 4, "albane", -1, "validee", validated("albane", -1)),
    mission(18, "Commande de matériel en attente du fournisseur", 5, "marie", 1, "bloquee"),
  ];
  const monday = startOfWeek(now, { weekStartsOn: 1 });
  const contents = EDITORIAL.map((e, i) => ({
    id: `c-${i}`,
    title: e.title,
    channel: "Instagram et Facebook",
    kind: e.kind,
    owner_id: "lily",
    created_date: d(-3),
    publish_at: `${iso(addDays(monday, e.day - 1))}T${e.time}`,
    text: "",
    media_url: "",
    post_url: "",
    status: (["publie", "valide", "en_attente", "en_creation", "a_creer", "a_creer", "a_creer"] as const)[i] ?? "a_creer",
    validated_by: i < 2 ? "clothilde" : null,
  }));
  return {
    profiles,
    poles,
    missions,
    objectives: [
      { id: "o-1", label: "Missions validées de la semaine", metric: "missions", period: "semaine", owner_id: null, target: 20, manual_done: 0, start_date: d(0) },
      { id: "o-2", label: "Prospects contactés", metric: "prospects_contactes", period: "semaine", owner_id: "albane", target: 25, manual_done: 14, start_date: d(0) },
      { id: "o-3", label: "Prospects convertis", metric: "convertis", period: "mois", owner_id: "albane", target: 6, manual_done: 0, start_date: d(0) },
      { id: "o-4", label: "Reels publiés", metric: "reels", period: "mois", owner_id: "lily", target: 4, manual_done: 0, start_date: d(0) },
      { id: "o-5", label: "Dossiers administratifs traités", metric: "dossiers", period: "semaine", owner_id: "imane", target: 10, manual_done: 6, start_date: d(0) },
      { id: "o-6", label: "Chiffre d'affaires encaissé", metric: "ca_encaisse", period: "mois", owner_id: null, target: 8000, manual_done: 0, start_date: d(0) },
    ],
    prospects: [
      { id: "p-1", name: "Prospect exemple A", contact: "", source: "Instagram", wish: "Formation extensions de cils", owner_id: "albane", first_contact: d(-8), last_followup: d(-2), next_action: "Rappeler", next_action_date: d(1), notes: "", amount: 1200, status: "a_relancer", converted_at: null, invoiced: 0, cashed: 0 },
      { id: "p-2", name: "Prospect exemple B", contact: "", source: "Bouche-à-oreille", wish: "Cabine coworking", owner_id: "albane", first_contact: d(-5), last_followup: null, next_action: "Visite des espaces", next_action_date: d(2), notes: "", amount: 450, status: "rdv", converted_at: null, invoiced: 0, cashed: 0 },
      { id: "p-3", name: "Prospect exemple C", contact: "", source: "Site internet", wish: "Formation Head Spa", owner_id: "albane", first_contact: d(-12), last_followup: d(-4), next_action: "", next_action_date: null, notes: "", amount: 1800, status: "converti", converted_at: d(-3), invoiced: 1800, cashed: 900 },
      { id: "p-4", name: "Prospect exemple D", contact: "", source: "Facebook", wish: "Formation onglerie", owner_id: "imane", first_contact: d(-1), last_followup: null, next_action: "Premier appel", next_action_date: d(0), notes: "", amount: 950, status: "nouveau", converted_at: null, invoiced: 0, cashed: 0 },
    ],
    contents,
    material_requests: [
      { id: "r-1", requester_id: "marie", created_at: ts(-1), reason: "Stock presque épuisé", activity: "Entretien", wanted_date: d(5), urgency: "urgente", comments: "", status: "en_attente", decided_by: null, decided_at: null, decision_note: null, items: [{ label: "Désinfectant surfaces 5 L", qty: 4, qty_approved: null, category: "Produits d'entretien", unit_price: 18.5, supplier: "", link: "" }, { label: "Gants nitrile (boîte de 100)", qty: 10, qty_approved: null, category: "Produits consommables", unit_price: 7.9, supplier: "", link: "" }] },
      { id: "r-2", requester_id: "imane", created_at: ts(-6), reason: "Prochaine session de formation", activity: "Formation extensions de cils", wanted_date: d(3), urgency: "normale", comments: "", status: "acceptee", decided_by: "clothilde", decided_at: ts(-5), decision_note: null, items: [{ label: "Kit extensions de cils", qty: 6, qty_approved: 6, category: "Extensions de cils", unit_price: 32, supplier: "", link: "" }] },
    ],
    orders: [
      { id: "ord-1", request_id: "r-2", supplier: "Fournisseur exemple", number: "CMD-0001", items: [{ label: "Kit extensions de cils", category: "Extensions de cils", qty: 6, received: 0, price_ht: 32, stock_item_id: "s-2" }], vat_rate: 20, order_date: d(-4), expected_date: d(2), status: "commandee", invoice_ref: "", delivery_ref: "", invoice_ht: null, activity: "Formation extensions de cils" },
    ],
    stock_items: [
      { id: "s-1", ref: "ENT-001", label: "Désinfectant surfaces 5 L", category: "Produits d'entretien", supplier: "", qty: 1, reserved: 0, min_qty: 3, location: "Réserve", price: 18.5 },
      { id: "s-2", ref: "CIL-001", label: "Kit extensions de cils", category: "Extensions de cils", supplier: "Fournisseur exemple", qty: 4, reserved: 2, min_qty: 4, location: "Salle de formation", price: 32 },
      { id: "s-3", ref: "CON-001", label: "Gants nitrile (boîte de 100)", category: "Produits consommables", supplier: "", qty: 12, reserved: 0, min_qty: 5, location: "Réserve", price: 7.9 },
    ],
    stock_moves: [],
    daily_reports: [],
    notifications: [
      { id: "n-1", user_id: "nasser", kind: "soumission", title: "Travail soumis par Lily", body: "Programmer les stories du jour", link: "/validations", ref: "m-6", read: false, at: ts(0, 10) },
      { id: "n-2", user_id: "clothilde", kind: "soumission", title: "Travail soumis par Lily", body: "Programmer les stories du jour", link: "/validations", ref: "m-6", read: false, at: ts(0, 10) },
      { id: "n-3", user_id: "mountaz", kind: "correction", title: "Correction demandée", body: "Préparer les cabines coworking", link: "/missions", ref: "m-7", read: false, at: ts(-1, 18) },
    ],
    activity_log: [],
    trainings: [
      { id: "t-1", title: "Extensions de cils — initiation", start_date: d(3), end_date: d(4), trainer_id: "clothilde", room: "Salle 1", seats: 6, enrolled: 4, notes: "" },
      { id: "t-2", title: "Head Spa", start_date: d(9), end_date: d(10), trainer_id: "clothilde", room: "Salle 2", seats: 4, enrolled: 2, notes: "" },
    ],
    bookings: [
      { id: "b-1", client: "Client exemple", space: "Cabine 1", date: d(0), start_time: "10:00", end_time: "13:00", kind: "reservation", status: "confirmee", notes: "" },
      { id: "b-2", client: "Client exemple", space: "Cabine 3", date: d(1), start_time: "14:00", end_time: "15:00", kind: "visite", status: "en_attente", notes: "" },
    ],
    absences: [{ id: "a-1", user_id: "lily", start_date: d(2), end_date: d(2), reason: "Congé" }],
    mission_templates: [],
    attachments: [],
    messages: [],
    settings: [{ id: "main", budget_monthly: 1500, reminder_hours: 24, due_soon_days: 2 }],
  };
}

export type MissionStatus =
  | "a_faire"
  | "en_cours"
  | "en_attente"
  | "validee"
  | "a_corriger"
  | "refusee"
  | "bloquee"
  | "annulee";
export type Priority = "basse" | "normale" | "haute" | "urgente";
export type Recurrence = "aucune" | "quotidienne" | "hebdomadaire" | "mensuelle" | "personnalisee";

export interface ChecklistItem {
  label: string;
  done: boolean;
}
export interface Profile {
  id: string;
  first_name: string;
  job_title: string;
  email: string;
  is_admin: boolean;
  active: boolean;
  access_approved: boolean;
  access_requested_at: string | null;
  schedule: string;
  weekly_hours: number;
  work_days: number[];
  /** Services (pôles) auxquels la personne est rattachée. */
  pole_ids: string[];
  /** Activités auxquelles la personne a accès (les administrateurs ont tout). */
  modules: string[];
}
export interface Pole {
  id: string;
  name: string;
  tasks: string[];
}
export interface Mission {
  id: string;
  title: string;
  description: string;
  pole_id: string | null;
  assignee_id: string;
  associate_ids: string[];
  start_date: string;
  due_date: string;
  due_time: string | null;
  estimated_minutes: number;
  priority: Priority;
  instructions: string;
  checklist: ChecklistItem[];
  recurrence: Recurrence;
  recurrence_days: number | null;
  status: MissionStatus;
  block_reason: string | null;
  report: string | null;
  time_spent_minutes: number | null;
  links: string | null;
  /** Commentaire complémentaire laissé à la soumission. */
  comment: string | null;
  submitted_at: string | null;
  submitted_by: string | null;
  decided_at: string | null;
  decided_by: string | null;
  decision_note: string | null;
  correction_count: number;
  created_by: string;
  created_at: string;
}
export type Metric =
  | "missions"
  | "prospects_contactes"
  | "relances"
  | "rdv"
  | "convertis"
  | "inscriptions"
  | "clients_coworking"
  | "ca_facture"
  | "ca_encaisse"
  | "publications"
  | "reels"
  | "dossiers"
  | "autre";
export type Period = "jour" | "semaine" | "mois";
export interface Objective {
  id: string;
  label: string;
  metric: Metric;
  period: Period;
  owner_id: string | null;
  target: number;
  manual_done: number;
  start_date: string;
}
export type ProspectStatus =
  | "nouveau"
  | "contacte"
  | "a_relancer"
  | "rdv"
  | "devis"
  | "converti"
  | "perdu";
export interface Prospect {
  id: string;
  name: string;
  contact: string;
  source: string;
  wish: string;
  owner_id: string | null;
  first_contact: string;
  last_followup: string | null;
  next_action: string;
  next_action_date: string | null;
  notes: string;
  amount: number;
  status: ProspectStatus;
  converted_at: string | null;
  invoiced: number;
  cashed: number;
}
export type ContentStatus = "a_creer" | "en_creation" | "en_attente" | "valide" | "programme" | "publie";
export interface Content {
  id: string;
  title: string;
  channel: string;
  kind: string;
  owner_id: string | null;
  created_date: string;
  publish_at: string;
  text: string;
  media_url: string;
  post_url: string;
  status: ContentStatus;
  validated_by: string | null;
}
export interface RequestItem {
  label: string;
  qty: number;
  qty_approved: number | null;
  category: string;
  unit_price: number;
  supplier: string;
  link: string;
}
export type RequestStatus = "en_attente" | "acceptee" | "partielle" | "infos" | "refusee";
export interface MaterialRequest {
  id: string;
  requester_id: string;
  created_at: string;
  reason: string;
  activity: string;
  wanted_date: string | null;
  urgency: "faible" | "normale" | "urgente";
  comments: string;
  status: RequestStatus;
  decided_by: string | null;
  decided_at: string | null;
  decision_note: string | null;
  items: RequestItem[];
}
export interface OrderItem {
  label: string;
  category: string;
  qty: number;
  received: number;
  price_ht: number;
  stock_item_id: string | null;
}
export type OrderStatus = "a_commander" | "commandee" | "partielle" | "receptionnee" | "annulee";
export interface Order {
  id: string;
  request_id: string | null;
  supplier: string;
  number: string;
  items: OrderItem[];
  vat_rate: number;
  order_date: string | null;
  expected_date: string | null;
  status: OrderStatus;
  invoice_ref: string;
  delivery_ref: string;
  invoice_ht: number | null;
  activity: string;
}
export interface StockItem {
  id: string;
  ref: string;
  label: string;
  category: string;
  supplier: string;
  qty: number;
  reserved: number;
  min_qty: number;
  location: string;
  price: number;
}
export interface StockMove {
  id: string;
  item_id: string;
  kind: "entree" | "sortie" | "reservation" | "liberation";
  qty: number;
  note: string;
  user_id: string;
  at: string;
}
export interface DailyReport {
  id: string;
  author_id: string;
  date: string;
  done: string;
  not_done: string;
  issues: string;
  contacted: number;
  converted: number;
  results: string;
  needs: string;
  tomorrow: string;
  comments: string;
  created_at: string;
}
export interface Notification {
  id: string;
  user_id: string;
  kind: string;
  title: string;
  body: string;
  link: string;
  ref: string | null;
  read: boolean;
  at: string;
}
export interface LogEntry {
  id: string;
  user_id: string;
  action: string;
  detail: string;
  at: string;
}
export interface Training {
  id: string;
  title: string;
  start_date: string;
  end_date: string;
  trainer_id: string | null;
  room: string;
  seats: number;
  enrolled: number;
  notes: string;
}
export interface Booking {
  id: string;
  client: string;
  space: string;
  date: string;
  start_time: string;
  end_time: string;
  kind: "reservation" | "visite" | "abonnement";
  status: "confirmee" | "en_attente" | "annulee";
  notes: string;
}
export interface Absence {
  id: string;
  user_id: string;
  start_date: string;
  end_date: string;
  reason: string;
}
export interface Settings {
  id: string;
  budget_monthly: number;
  reminder_hours: number;
  due_soon_days: number;
}
export interface MissionTemplate {
  id: string;
  title: string;
  description: string;
  instructions: string;
  pole_id: string | null;
  estimated_minutes: number;
  priority: Priority;
  checklist: ChecklistItem[];
  recurrence: Recurrence;
  recurrence_days: number | null;
  created_at: string;
}
export interface Attachment {
  id: string;
  mission_id: string;
  path: string;
  name: string;
  mime: string;
  size: number;
  uploaded_by: string;
  at: string;
}
/** Message d'une discussion : `pole_id` vide = toute l'équipe. */
export interface Message {
  id: string;
  author_id: string;
  pole_id: string | null;
  body: string;
  at: string;
}
export interface Db {
  profiles: Profile[];
  poles: Pole[];
  missions: Mission[];
  objectives: Objective[];
  prospects: Prospect[];
  contents: Content[];
  material_requests: MaterialRequest[];
  orders: Order[];
  stock_items: StockItem[];
  stock_moves: StockMove[];
  daily_reports: DailyReport[];
  notifications: Notification[];
  activity_log: LogEntry[];
  trainings: Training[];
  bookings: Booking[];
  absences: Absence[];
  settings: Settings[];
  mission_templates: MissionTemplate[];
  attachments: Attachment[];
  messages: Message[];
}
export type TableName = keyof Db;
export type Row<T extends TableName> = Db[T][number];

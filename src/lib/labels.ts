import type {
  ContentStatus,
  Metric,
  MissionStatus,
  OrderStatus,
  Priority,
  ProspectStatus,
  RequestStatus,
} from "./types";

export type Tone = "gray" | "orange" | "blue" | "green" | "yellow" | "red" | "violet" | "brown";

export const MISSION_STATUS: Record<MissionStatus, { label: string; tone: Tone }> = {
  a_faire: { label: "À faire", tone: "gray" },
  en_cours: { label: "En cours", tone: "orange" },
  en_attente: { label: "Soumise pour validation", tone: "blue" },
  validee: { label: "Validée", tone: "green" },
  a_corriger: { label: "À corriger", tone: "yellow" },
  refusee: { label: "Refusée", tone: "red" },
  bloquee: { label: "Bloquée", tone: "violet" },
  annulee: { label: "Annulée", tone: "gray" },
};
/** Activités dont l'accès se règle par collaborateur dans l'onglet Équipe. */
export const MODULES = [
  { id: "formations", label: "Formations" },
  { id: "coworking", label: "Coworking" },
  { id: "commercial", label: "Commercial" },
  { id: "communication", label: "Communication" },
  { id: "stocks", label: "Stocks" },
] as const;
export const PRIORITY: Record<Priority, { label: string; tone: Tone }> = {
  basse: { label: "Basse", tone: "gray" },
  normale: { label: "Normale", tone: "brown" },
  haute: { label: "Haute", tone: "orange" },
  urgente: { label: "Urgente", tone: "red" },
};
export const RECURRENCE = {
  aucune: "Ponctuelle",
  quotidienne: "Quotidienne",
  hebdomadaire: "Hebdomadaire",
  mensuelle: "Mensuelle",
  personnalisee: "Personnalisée",
} as const;
export const PROSPECT_STATUS: Record<ProspectStatus, { label: string; tone: Tone }> = {
  nouveau: { label: "Nouveau prospect", tone: "gray" },
  contacte: { label: "Contacté", tone: "brown" },
  a_relancer: { label: "À relancer", tone: "orange" },
  rdv: { label: "Rendez-vous programmé", tone: "blue" },
  devis: { label: "Devis transmis", tone: "violet" },
  converti: { label: "Prospect converti", tone: "green" },
  perdu: { label: "Prospect perdu", tone: "red" },
};
export const CONTENT_STATUS: Record<ContentStatus, { label: string; tone: Tone }> = {
  a_creer: { label: "À créer", tone: "gray" },
  en_creation: { label: "En création", tone: "orange" },
  en_attente: { label: "En attente de validation", tone: "blue" },
  valide: { label: "Validé", tone: "green" },
  programme: { label: "Programmé", tone: "violet" },
  publie: { label: "Publié", tone: "brown" },
};
export const REQUEST_STATUS: Record<RequestStatus, { label: string; tone: Tone }> = {
  en_attente: { label: "En attente de validation", tone: "blue" },
  acceptee: { label: "Validée", tone: "green" },
  partielle: { label: "Acceptée partiellement", tone: "green" },
  infos: { label: "Informations demandées", tone: "orange" },
  refusee: { label: "Refusée", tone: "red" },
};
export const ORDER_STATUS: Record<OrderStatus, { label: string; tone: Tone }> = {
  a_commander: { label: "En attente de commande", tone: "gray" },
  commandee: { label: "Commandée", tone: "blue" },
  partielle: { label: "Partiellement réceptionnée", tone: "yellow" },
  receptionnee: { label: "Réceptionnée", tone: "green" },
  annulee: { label: "Annulée", tone: "red" },
};
export const METRICS: Record<Metric, { label: string; auto: boolean; money: boolean }> = {
  missions: { label: "Missions réalisées", auto: true, money: false },
  prospects_contactes: { label: "Prospects contactés", auto: false, money: false },
  relances: { label: "Relances", auto: false, money: false },
  rdv: { label: "Rendez-vous", auto: false, money: false },
  convertis: { label: "Prospects convertis", auto: true, money: false },
  inscriptions: { label: "Inscriptions en formation", auto: false, money: false },
  clients_coworking: { label: "Nouveaux clients coworking", auto: false, money: false },
  ca_facture: { label: "Chiffre d'affaires facturé", auto: true, money: true },
  ca_encaisse: { label: "Chiffre d'affaires encaissé", auto: true, money: true },
  publications: { label: "Publications", auto: true, money: false },
  reels: { label: "Reels", auto: true, money: false },
  dossiers: { label: "Dossiers administratifs traités", auto: false, money: false },
  autre: { label: "Autre", auto: false, money: false },
};
export const PERIODS = { jour: "Quotidien", semaine: "Hebdomadaire", mois: "Mensuel" } as const;
export const CATEGORIES = [
  "Matériel esthétique",
  "Produits consommables",
  "Onglerie",
  "Extensions de cils",
  "Head Spa",
  "Soins du visage",
  "Soins du corps",
  "Coiffure",
  "Matériel pédagogique",
  "Fournitures administratives",
  "Produits d'entretien",
  "Mobilier",
  "Informatique",
  "Maintenance",
];
export const DAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
export const EDITORIAL: { day: number; time: string; title: string; kind: string }[] = [
  { day: 1, time: "12:15", title: "Calendrier des formations", kind: "Publication" },
  { day: 2, time: "18:30", title: "Reel de démonstration esthétique", kind: "Reel" },
  { day: 3, time: "12:30", title: "Présentation du coworking", kind: "Publication" },
  { day: 4, time: "18:30", title: "Témoignage ou immersion en formation", kind: "Publication" },
  { day: 5, time: "18:00", title: "Conseils professionnels", kind: "Publication" },
  { day: 6, time: "10:00", title: "Stories et coulisses", kind: "Story" },
  { day: 7, time: "19:00", title: "Rappel des inscriptions et réservations", kind: "Publication" },
];
export const STORY_TIMES = ["09:00", "12:00", "15:30", "18:30"];
export const DEFAULT_POLES: { name: string; tasks: string[] }[] = [
  { name: "Formation", tasks: ["Préparation des salles", "Préparation du matériel", "Préparation des supports pédagogiques", "Animation des formations", "Évaluation des stagiaires", "Suivi après formation"] },
  { name: "Administration", tasks: ["Gestion des dossiers stagiaires", "Conventions de formation", "Émargements", "Devis", "Inscriptions", "Suivi des financements", "Classement administratif"] },
  { name: "Coworking", tasks: ["Gestion des réservations", "Accueil des professionnels", "Visites des espaces", "Suivi des abonnements", "Contrôle des disponibilités", "Préparation des cabines"] },
  { name: "Communication", tasks: ["Création de publications", "Réalisation de Reels", "Stories Instagram", "Gestion de Facebook", "Programmation des publications", "Collecte des témoignages", "Création de supports marketing"] },
  { name: "Commercial", tasks: ["Recherche de prospects", "Appels téléphoniques", "Relances", "Rendez-vous", "Devis commerciaux", "Conversion des prospects", "Fidélisation des clients"] },
  { name: "Entretien et logistique", tasks: ["Nettoyage et désinfection", "Contrôle des cabines", "Vérification du matériel", "Gestion des consommables", "Rangement des espaces", "Réapprovisionnement"] },
  { name: "Qualiopi", tasks: ["Contrôle des dossiers", "Suivi des évaluations", "Collecte des preuves qualité", "Mise à jour des documents", "Suivi des réclamations", "Actions d'amélioration"] },
];

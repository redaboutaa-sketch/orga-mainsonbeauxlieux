import { describe, expect, it } from "vitest";
import { budgetSummary, decisionBlocker, validationRecipients, isLate, nextDates, objectiveDone, submitBlocker, requestStage, missionStats, REQUEST_STAGES, canRemoveMessage, channelsFor } from "@/lib/rules";
import { buildSeed } from "./fixtures";
import type { Mission, Profile } from "@/lib/types";

const db = buildSeed();
const who = (id: string) => db.profiles.find((p) => p.id === id) as Profile;
const mission = (patch: Partial<Mission>): Mission => ({ ...(db.missions[0] as Mission), ...patch });

describe("validation obligatoire du travail", () => {
  const pending = mission({ assignee_id: "imane", submitted_by: "imane", status: "en_attente" });
  it("un collaborateur ne peut pas valider", () => {
    expect(decisionBlocker(pending, who("albane"), "valider", "")).not.toBeNull();
  });
  it("Nasser ou Clothilde peut valider, une seule validation suffit", () => {
    expect(decisionBlocker(pending, who("nasser"), "valider", "")).toBeNull();
    expect(decisionBlocker(pending, who("clothilde"), "valider", "")).toBeNull();
  });
  it("empêche la double validation", () => {
    expect(decisionBlocker({ ...pending, status: "validee" }, who("clothilde"), "valider", "")).not.toBeNull();
  });
  it("personne ne valide sa propre mission : l'autre administrateur valide", () => {
    const own = mission({ assignee_id: "nasser", submitted_by: "nasser", status: "en_attente" });
    expect(decisionBlocker(own, who("nasser"), "valider", "")).not.toBeNull();
    expect(decisionBlocker(own, who("clothilde"), "valider", "")).toBeNull();
  });
  it("le motif est obligatoire pour refuser ou demander une correction", () => {
    expect(decisionBlocker(pending, who("nasser"), "refuser", " ")).not.toBeNull();
    expect(decisionBlocker(pending, who("nasser"), "corriger", "")).not.toBeNull();
    expect(decisionBlocker(pending, who("nasser"), "refuser", "Incomplet")).toBeNull();
  });
  it("le compte rendu est obligatoire pour soumettre", () => {
    const m = mission({ assignee_id: "imane", status: "en_cours" });
    expect(submitBlocker(m, who("imane"), "  ")).not.toBeNull();
    expect(submitBlocker(m, who("imane"), "Fait")).toBeNull();
    expect(submitBlocker(m, who("albane"), "Fait")).not.toBeNull();
  });
});

describe("renvoi au service concerné après validation", () => {
  const team = [
    { id: "imane", active: true, pole_ids: ["com"] },
    { id: "albane", active: true, pole_ids: ["com", "commercial"] },
    { id: "lily", active: true, pole_ids: ["commercial"] },
    { id: "marie", active: false, pole_ids: ["com"] },
  ];
  it("transmet à l'auteur et aux personnes actives du service de la mission", () => {
    expect(validationRecipients({ pole_id: "com", assignee_id: "lily" }, team)).toEqual(["lily", "imane", "albane"]);
  });
  it("ne prévient pas deux fois l'auteur déjà membre du service", () => {
    expect(validationRecipients({ pole_id: "com", assignee_id: "imane" }, team)).toEqual(["imane", "albane"]);
  });
  it("sans service, seul l'auteur est prévenu", () => {
    expect(validationRecipients({ pole_id: null, assignee_id: "lily" }, team)).toEqual(["lily"]);
  });
});

describe("retards", () => {
  it("signale le retard sans changer le statut", () => {
    const m = mission({ status: "en_cours", due_date: "2026-01-10" });
    expect(isLate(m, "2026-01-11")).toBe(true);
    expect(m.status).toBe("en_cours");
    expect(isLate(m, "2026-01-10")).toBe(false);
    expect(isLate({ ...m, status: "validee" }, "2026-01-11")).toBe(false);
  });
});

describe("objectifs", () => {
  const o = { id: "o", label: "", metric: "missions" as const, period: "mois" as const, owner_id: "imane", target: 5, manual_done: 99, start_date: "2026-03-15" };
  const base = { prospects: [], contents: [] };
  it("ne compte les missions qu'après validation", () => {
    const missions = [
      mission({ id: "a", assignee_id: "imane", status: "validee", decided_at: "2026-03-02T10:00:00.000Z" }),
      mission({ id: "b", assignee_id: "imane", status: "en_attente", decided_at: null }),
      mission({ id: "c", assignee_id: "imane", status: "validee", decided_at: "2026-04-01T10:00:00.000Z" }),
      mission({ id: "d", assignee_id: "albane", status: "validee", decided_at: "2026-03-02T10:00:00.000Z" }),
    ];
    expect(objectiveDone(o, { ...base, missions })).toBe(1);
  });
  it("distingue le chiffre d'affaires facturé de l'encaissé", () => {
    const prospects = [{ ...(db.prospects[0] as (typeof db.prospects)[number]), owner_id: "imane", status: "converti" as const, converted_at: "2026-03-05", invoiced: 1800, cashed: 900 }];
    expect(objectiveDone({ ...o, metric: "ca_facture" }, { missions: [], contents: [], prospects })).toBe(1800);
    expect(objectiveDone({ ...o, metric: "ca_encaisse" }, { missions: [], contents: [], prospects })).toBe(900);
  });
});

describe("budget matériel", () => {
  it("ne compte pas deux fois une demande validée déjà commandée", () => {
    const request = { ...(db.material_requests[1] as (typeof db.material_requests)[number]), created_at: "2026-03-02T09:00:00.000Z" };
    const order = { ...(db.orders[0] as (typeof db.orders)[number]), request_id: request.id, order_date: "2026-03-03" };
    const settings = [{ id: "main", budget_monthly: 1000, reminder_hours: 24, due_soon_days: 2 }];
    const withOrder = budgetSummary({ material_requests: [request], orders: [order], settings }, "2026-03");
    expect(withOrder.engaged).toBe(192);
    expect(withOrder.remaining).toBe(808);
    const without = budgetSummary({ material_requests: [request], orders: [], settings }, "2026-03");
    expect(without.engaged).toBe(192);
  });
});

describe("missions récurrentes", () => {
  it("calcule la prochaine occurrence", () => {
    const m = { start_date: "2026-03-02", due_date: "2026-03-03", recurrence_days: 3 };
    expect(nextDates({ ...m, recurrence: "aucune" })).toBeNull();
    expect(nextDates({ ...m, recurrence: "quotidienne" })?.due_date).toBe("2026-03-04");
    expect(nextDates({ ...m, recurrence: "hebdomadaire" })?.due_date).toBe("2026-03-10");
    expect(nextDates({ ...m, recurrence: "mensuelle" })?.due_date).toBe("2026-04-03");
    expect(nextDates({ ...m, recurrence: "personnalisee" })?.due_date).toBe("2026-03-06");
  });
});

describe("statut annulé et retard", () => {
  it("une mission annulée n'est ni en retard ni comptée dans les missions attribuées", () => {
    const cancelled = mission({ status: "annulee", due_date: "2020-01-01" });
    expect(isLate(cancelled, "2026-01-01")).toBe(false);
    expect(missionStats([cancelled, mission({ status: "a_faire" })], "2026-01-01").total).toBe(1);
  });
  it("le retard s'ajoute au statut sans le remplacer", () => {
    const late = mission({ status: "en_cours", due_date: "2020-01-01" });
    expect(isLate(late, "2026-01-01")).toBe(true);
    expect(late.status).toBe("en_cours");
  });
});

describe("suivi d'une demande de matériel", () => {
  const r = (status: "en_attente" | "acceptee" | "partielle" | "infos" | "refusee") => ({ id: "x", status });
  const o = (status: "a_commander" | "commandee" | "partielle" | "receptionnee" | "annulee") => [{ request_id: "x", status }];
  const label = (step: number) => REQUEST_STAGES[step];
  it("suit les étapes de l'envoi à la mise à disposition", () => {
    expect(label(requestStage(r("en_attente"), []).step)).toBe("En attente de validation");
    expect(label(requestStage(r("acceptee"), []).step)).toBe("Acceptée");
    expect(label(requestStage(r("partielle"), o("commandee")).step)).toBe("Commandée");
    expect(label(requestStage(r("acceptee"), o("partielle")).step)).toBe("Livraison partielle");
    expect(label(requestStage(r("acceptee"), o("receptionnee")).step)).toBe("Disponible");
  });
  it("une commande annulée ne fait pas avancer la demande, un refus l'arrête", () => {
    expect(label(requestStage(r("acceptee"), o("annulee")).step)).toBe("Acceptée");
    expect(requestStage(r("refusee"), []).refused).toBe(true);
  });
});

describe("messagerie entre services", () => {
  const author = { id: "a", is_admin: false };
  it("un message se retire par son auteur ou par la direction, pas par un autre collaborateur", () => {
    expect(canRemoveMessage({ author_id: "a" }, author)).toBe(true);
    expect(canRemoveMessage({ author_id: "a" }, { id: "b", is_admin: true })).toBe(true);
    expect(canRemoveMessage({ author_id: "a" }, { id: "b", is_admin: false })).toBe(false);
  });
  it("toute l'équipe d'abord, puis les services de la personne, puis les autres", () => {
    const poles = [{ id: "p1", name: "Formation" }, { id: "p2", name: "Communication" }];
    expect(channelsFor(poles, { pole_ids: ["p2"] }).map((c) => c.name)).toEqual(["Toute l'équipe", "Communication", "Formation"]);
  });
});

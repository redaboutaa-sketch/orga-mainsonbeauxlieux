import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen, Plus } from "lucide-react";
import { PageHeader, Panel, Select } from "@/components/common";
import { MissionFormDialog, MissionList } from "@/components/missions";
import { Button } from "@/components/ui/button";
import { pageHead, searchOf } from "@/lib/head";
import { MISSION_STATUS } from "@/lib/labels";
import { isLate, todayStr } from "@/lib/rules";
import { useData } from "@/lib/store";
import type { MissionStatus } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/missions")({
  validateSearch: searchOf("statut", "qui", "nouvelle"),
  head: () => pageHead("Missions", "Missions quotidiennes et récurrentes : commencer, soumettre pour validation, signaler une difficulté."),
  component: Missions,
});

function Missions() {
  const { db, me } = useData();
  const { statut, qui, nouvelle } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [create, setCreate] = useState(nouvelle === "1" && me.is_admin);
  const who = me.is_admin ? (qui ?? "tous") : "moi";
  const today = todayStr();
  const list = db.missions
    .filter((m) => (who === "tous" ? true : who === "moi" ? m.assignee_id === me.id || m.associate_ids.includes(me.id) : m.assignee_id === who))
    .filter((m) => (!statut ? m.status !== "annulee" : statut === "retard" ? isLate(m, today) : m.status === statut))
    .sort((a, b) => a.due_date.localeCompare(b.due_date));
  const fromService = db.missions
    .filter((m) => m.status === "validee" && !!m.pole_id && me.pole_ids.includes(m.pole_id) && m.assignee_id !== me.id && !m.associate_ids.includes(me.id))
    .sort((a, b) => (b.decided_at ?? "").localeCompare(a.decided_at ?? ""))
    .slice(0, 20);
  const set = (patch: { statut?: string | undefined; qui?: string | undefined }) =>
    navigate({ to: ".", search: (p) => ({ ...p, nouvelle: undefined, ...patch }), replace: true });
  return (
    <>
      <PageHeader title={who === "moi" ? "Mes missions" : "Missions"} subtitle={`${list.length} mission${list.length > 1 ? "s" : ""}`}>
        {me.is_admin && (
          <Select
            label="Collaborateur"
            value={who}
            onChange={(v) => set({ qui: v })}
            options={[{ value: "tous", label: "Toute l'équipe" }, { value: "moi", label: "Mes missions" }, ...db.profiles.filter((p) => p.id !== me.id).map((p) => ({ value: p.id, label: p.first_name }))]}
          />
        )}
        <Select
          label="Statut"
          value={statut ?? ""}
          onChange={(v) => set({ statut: v || undefined })}
          options={[{ value: "", label: "Tous les statuts" }, { value: "retard", label: "En retard" }, ...(Object.keys(MISSION_STATUS) as MissionStatus[]).map((s) => ({ value: s, label: MISSION_STATUS[s].label }))]}
        />
        {me.is_admin && <Button asChild variant="outline"><Link to="/modeles"><BookOpen /> Modèles</Link></Button>}
        {me.is_admin && (
          <Button onClick={() => setCreate(true)}>
            <Plus /> Nouvelle mission
          </Button>
        )}
      </PageHeader>
      <MissionList missions={list} showOwner={who !== "moi"} empty="Aucune mission ne correspond à ces critères." />
      {who === "moi" && fromService.length > 0 && (
        <Panel title="Missions validées transmises à mon service" className="mt-6">
          <MissionList missions={fromService} showOwner empty="" />
        </Panel>
      )}
      {create && (
        <MissionFormDialog
          open
          onOpenChange={(o) => {
            setCreate(o);
            if (!o && nouvelle) void navigate({ to: ".", search: (p) => ({ ...p, nouvelle: undefined }), replace: true });
          }}
        />
      )}
    </>
  );
}

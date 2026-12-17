import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { Empty, FormDialog, PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { useActions } from "@/lib/actions";
import { pageHead, searchOf } from "@/lib/head";
import { OPEN_STATUSES, fmtDate, todayStr } from "@/lib/rules";
import { useData, useName } from "@/lib/store";

export const Route = createFileRoute("/_authenticated/comptes-rendus")({
  validateSearch: searchOf("nouveau"),
  head: () => pageHead("Comptes rendus", "Comptes rendus de fin de journée de l'équipe de Maison Beaux Lieux."),
  component: Reports,
});

function Reports() {
  const { db, me, insert } = useData();
  const act = useActions();
  const name = useName();
  const { nouveau } = Route.useSearch();
  const [create, setCreate] = useState(nouveau === "1");
  const today = todayStr();
  const mine = db.missions.filter((m) => m.assignee_id === me.id || m.associate_ids.includes(me.id));
  const prefill = {
    date: today,
    done: mine.filter((m) => m.submitted_at?.slice(0, 10) === new Date().toISOString().slice(0, 10) || (m.status === "validee" && m.decided_at?.slice(0, 10) === today)).map((m) => `• ${m.title}`).join("\n"),
    not_done: mine.filter((m) => OPEN_STATUSES.includes(m.status) && m.due_date <= today).map((m) => `• ${m.title}`).join("\n"),
    contacted: String(db.prospects.filter((p) => p.owner_id === me.id && (p.first_contact === today || p.last_followup === today)).length),
    converted: String(db.prospects.filter((p) => p.owner_id === me.id && p.converted_at === today).length),
    needs: db.material_requests.filter((r) => r.requester_id === me.id && r.created_at.slice(0, 10) === today).flatMap((r) => r.items.map((i) => `• ${i.qty} × ${i.label}`)).join("\n"),
    tomorrow: mine.filter((m) => OPEN_STATUSES.includes(m.status) && m.due_date > today).sort((a, b) => a.due_date.localeCompare(b.due_date)).slice(0, 5).map((m) => `• ${m.title}`).join("\n"),
  };
  const list = db.daily_reports.filter((r) => me.is_admin || r.author_id === me.id).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const blocks = (r: (typeof list)[number]) => [["Missions réalisées", r.done], ["Missions non terminées", r.not_done], ["Difficultés rencontrées", r.issues], ["Résultats obtenus", r.results], ["Besoins en matériel", r.needs], ["Priorités du lendemain", r.tomorrow], ["Commentaires", r.comments]] as const;
  return (
    <>
      <PageHeader title="Comptes rendus" subtitle="Compte rendu de fin de journée, prérempli avec vos missions et vos prospects du jour">
        <Button onClick={() => setCreate(true)}><Plus /> Rédiger un compte rendu</Button>
      </PageHeader>
      {list.length === 0 ? <Empty>Aucun compte rendu transmis.</Empty> : (
        <ul className="grid gap-4">
          {list.map((r) => (
            <li key={r.id} className="panel p-5">
              <h2 className="text-xl font-semibold">{name(r.author_id)} — {fmtDate(r.date, "EEEE d MMMM yyyy")}</h2>
              <p className="text-xs text-muted-foreground">{r.contacted} prospect{r.contacted > 1 ? "s" : ""} contacté{r.contacted > 1 ? "s" : ""} · {r.converted} converti{r.converted > 1 ? "s" : ""}</p>
              <dl className="mt-3 grid gap-3 text-sm md:grid-cols-2">
                {blocks(r).filter(([, v]) => v.trim()).map(([l, v]) => (
                  <div key={l}><dt className="text-xs font-medium uppercase text-muted-foreground">{l}</dt><dd className="whitespace-pre-wrap">{v}</dd></div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      )}
      <FormDialog
        open={create}
        onOpenChange={setCreate}
        title="Compte rendu de fin de journée"
        description="Les informations déjà enregistrées sont reprises automatiquement ; complétez ou corrigez-les."
        submitLabel="Transmettre à la direction"
        fields={[
          { name: "date", label: "Journée", type: "date", required: true },
          { name: "done", label: "Missions réalisées", type: "textarea" },
          { name: "not_done", label: "Missions non terminées", type: "textarea" },
          { name: "issues", label: "Difficultés rencontrées", type: "textarea" },
          { name: "contacted", label: "Prospects contactés", type: "number" },
          { name: "converted", label: "Prospects convertis", type: "number" },
          { name: "results", label: "Résultats obtenus", type: "textarea" },
          { name: "needs", label: "Besoins en matériel", type: "textarea" },
          { name: "tomorrow", label: "Missions prioritaires du lendemain", type: "textarea" },
          { name: "comments", label: "Commentaires", type: "textarea" },
        ]}
        initial={prefill}
        onSubmit={(v) => {
          const r = insert("daily_reports", { author_id: me.id, date: v("date"), done: v("done"), not_done: v("not_done"), issues: v("issues"), contacted: Number(v("contacted")) || 0, converted: Number(v("converted")) || 0, results: v("results"), needs: v("needs"), tomorrow: v("tomorrow"), comments: v("comments"), created_at: new Date().toISOString() });
          act.notify(db.profiles.filter((p) => p.is_admin && p.active).map((p) => p.id), "compte_rendu", `Compte rendu de ${me.first_name}`, fmtDate(v("date"), "EEEE d MMMM"), "/comptes-rendus", r.id);
          act.log("Compte rendu transmis", fmtDate(v("date"), "d MMMM yyyy"));
        }}
      />
    </>
  );
}

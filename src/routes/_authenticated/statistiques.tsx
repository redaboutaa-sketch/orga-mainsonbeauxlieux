import { createFileRoute } from "@tanstack/react-router";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Empty, PageHeader, Panel, Select, Stat } from "@/components/common";
import { pageHead, searchOf } from "@/lib/head";
import { euro, fmtDate, hours, objectiveDone, orderRealHT, pct, periodRange, todayStr } from "@/lib/rules";
import { ExportButtons } from "@/components/export-buttons";
import { useData } from "@/lib/store";

export const Route = createFileRoute("/_authenticated/statistiques")({
  validateSearch: searchOf("periode", "qui", "pole", "date"),
  head: () => pageHead("Statistiques", "Statistiques de Maison Beaux Lieux par collaborateur, pôle d'activité et période."),
  component: Stats,
});

const PERIODS = [["jour", "Jour"], ["semaine", "Semaine"], ["mois", "Mois"], ["trimestre", "Trimestre"], ["annee", "Année"]] as const;

export function useStats(periode: string | undefined, qui: string | undefined, pole: string | undefined, date: string | undefined) {
  const { db } = useData();
  const period = PERIODS.find(([p]) => p === periode)?.[0] ?? "mois";
  const range = periodRange(period, date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayStr());
  const inR = (d: string | null) => !!d && d.slice(0, 10) >= range[0] && d.slice(0, 10) <= range[1];
  const who = (id: string | null) => !qui || id === qui;
  const missions = db.missions.filter((m) => inR(m.due_date) && who(m.assignee_id) && (!pole || m.pole_id === pole));
  const validated = missions.filter((m) => m.status === "validee");
  const won = db.prospects.filter((p) => p.status === "converti" && inR(p.converted_at) && who(p.owner_id));
  const objectives = db.objectives.filter((o) => who(o.owner_id) || o.owner_id === null);
  const orders = db.orders.filter((o) => o.status !== "annulee" && inR(o.order_date));
  const moves = db.stock_moves.filter((m) => inR(m.at));
  const rows: [string, string][] = [
    ["Missions prévues", String(missions.length)],
    ["Taux de réalisation", `${pct(validated.length, missions.length)} %`],
    ["Missions validées", String(validated.length)],
    ["Corrections demandées", String(missions.reduce((s, m) => s + m.correction_count, 0))],
    ["Charge de travail prévue", hours(missions.reduce((s, m) => s + m.estimated_minutes, 0))],
    ["Objectifs réalisés", `${objectives.filter((o) => pct(objectiveDone(o, db), o.target) >= 100).length} / ${objectives.length}`],
    ["Prospects convertis", String(won.length)],
    ["Chiffre d'affaires facturé", euro(won.reduce((s, p) => s + p.invoiced, 0))],
    ["Chiffre d'affaires encaissé", euro(won.reduce((s, p) => s + p.cashed, 0))],
    ["Inscriptions en formation", String(db.trainings.filter((t) => inR(t.start_date)).reduce((s, t) => s + t.enrolled, 0))],
    ["Réservations coworking", String(db.bookings.filter((b) => inR(b.date) && b.status !== "annulee").length)],
    ["Dépenses de matériel HT", euro(orders.reduce((s, o) => s + orderRealHT(o), 0))],
    ["Entrées de stock", String(moves.filter((m) => m.kind === "entree").reduce((s, m) => s + m.qty, 0))],
    ["Sorties de stock", String(moves.filter((m) => m.kind === "sortie").reduce((s, m) => s + m.qty, 0))],
  ];
  const chart = db.profiles.filter((p) => p.active && who(p.id)).map((p) => {
    const mine = missions.filter((m) => m.assignee_id === p.id);
    return { name: p.first_name, Validées: mine.filter((m) => m.status === "validee").length, "En attente": mine.filter((m) => m.status === "en_attente").length, Autres: mine.filter((m) => m.status !== "validee" && m.status !== "en_attente").length };
  });
  return { period, range, rows, chart };
}

function Stats() {
  const { db, me } = useData();
  const s = Route.useSearch();
  const navigate = Route.useNavigate();
  const { period, range, rows, chart } = useStats(s.periode, s.qui, s.pole, s.date);
  const set = (patch: Partial<Record<"periode" | "qui" | "pole" | "date", string | undefined>>) => navigate({ to: ".", search: (p) => ({ ...p, ...patch }), replace: true });
  if (!me.is_admin) return <Empty>Cette page est réservée aux administrateurs.</Empty>;
  return (
    <>
      <PageHeader title="Statistiques" subtitle={`Du ${fmtDate(range[0], "d MMMM yyyy")} au ${fmtDate(range[1], "d MMMM yyyy")}`}>
        <Select label="Période" value={period} onChange={(v) => set({ periode: v })} options={PERIODS.map(([value, label]) => ({ value, label }))} />
        <input type="date" aria-label="Date de référence" className="field w-auto" value={s.date ?? todayStr()} onChange={(e) => set({ date: e.target.value || undefined })} />
        <Select label="Collaborateur" value={s.qui ?? ""} onChange={(v) => set({ qui: v || undefined })} options={[{ value: "", label: "Toute la structure" }, ...db.profiles.map((p) => ({ value: p.id, label: p.first_name }))]} />
        <Select label="Pôle d'activité" value={s.pole ?? ""} onChange={(v) => set({ pole: v || undefined })} options={[{ value: "", label: "Tous les pôles" }, ...db.poles.map((p) => ({ value: p.id, label: p.name }))]} />
        <ExportButtons
          filename={`statistiques-${range[0]}-${range[1]}.xlsx`}
          sheet="Statistiques"
          rows={() => [
            ["Indicateur", "Valeur"],
            ["Période", `${range[0]} au ${range[1]}`],
            ["Collaborateur", db.profiles.find((p) => p.id === s.qui)?.first_name ?? "Toute la structure"],
            ...rows,
            [],
            ["Collaborateur", "Validées", "En attente", "Autres"],
            ...chart.map((c) => [c.name, c["Validées"], c["En attente"], c.Autres]),
          ]}
        />
      </PageHeader>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        {rows.map(([l, v]) => <Stat key={l} label={l} value={v} />)}
      </div>
      <Panel title="Missions par collaborateur" className="mt-6">
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="var(--muted-foreground)" />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} stroke="var(--muted-foreground)" />
              <Tooltip />
              <Legend />
              <Bar dataKey="Validées" stackId="a" fill="var(--st-green)" />
              <Bar dataKey="En attente" stackId="a" fill="var(--st-blue)" />
              <Bar dataKey="Autres" stackId="a" fill="var(--taupe)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Panel>
    </>
  );
}

import { useState, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, CalendarDays, CheckCircle2, Hourglass, ListChecks, Package, Play, Send, ShieldAlert, Target, Wallet, type LucideIcon } from "lucide-react";
import { startOfWeek } from "date-fns";
import { Avatar, Bar, Empty, PageHeader, Panel, Select, Stat } from "@/components/common";
import { BlockDialog, MissionList, MissionPicker, SubmitDialog } from "@/components/missions";
import { pageHead, searchOf } from "@/lib/head";
import { type Tone } from "@/lib/labels";
import { OPEN_STATUSES, budgetSummary, euro, fmtDate, hours, isAbsent, isLate, iso, missionStats, objectiveDone, pct, periodRange, todayStr, weekLoad } from "@/lib/rules";
import { useData } from "@/lib/store";
import type { Db, Mission, Profile } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/tableau-de-bord")({
  validateSearch: searchOf("periode", "qui", "pole"),
  head: () => pageHead("Tableau de bord", "Vue d'ensemble des missions, des validations, des objectifs et du matériel de Maison Beaux Lieux."),
  component: Dashboard,
});

function objectivePct(db: Db, ownerId: string | null) {
  const list = db.objectives.filter((o) => o.owner_id === ownerId);
  if (list.length === 0) return null;
  return Math.round(list.reduce((s, o) => s + pct(objectiveDone(o, db), o.target), 0) / list.length);
}

function PersonCard({ p, missions }: { p: Profile; missions: Mission[] }) {
  const { db } = useData();
  const today = todayStr();
  const mine = missions.filter((m) => m.assignee_id === p.id);
  const st = missionStats(mine, today);
  const done = st.validee + st.en_attente;
  const load = weekLoad(db.missions, p.id, iso(startOfWeek(new Date(), { weekStartsOn: 1 })));
  const obj = objectivePct(db, p.id);
  return (
    <Link to="/equipe/$id" params={{ id: p.id }} className="panel block p-4 transition-shadow hover:shadow-md">
      <div className="flex items-center gap-3">
        <Avatar name={p.first_name} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-xl font-medium">{p.first_name}</p>
          <p className="truncate text-xs text-muted-foreground">{p.job_title}{isAbsent(db, p.id, today) && " · absent(e) aujourd'hui"}</p>
        </div>
        {st.late > 0 && (
          <span className="flex items-center gap-1 rounded-full bg-st-red px-2 py-0.5 text-xs font-semibold text-destructive-foreground">
            <AlertTriangle className="size-3" /> {st.late} en retard
          </span>
        )}
      </div>
      <dl className="mt-3 grid grid-cols-4 gap-2 text-center">
        {[["Attribuées", st.total], ["Réalisées", done], ["Validées", st.validee], ["Restantes", st.total - done - st.refusee]].map(([l, v]) => (
          <div key={l} className="rounded-xl border bg-muted/60 px-1 py-2">
            <dd className="text-lg font-bold tabular-nums">{v}</dd>
            <dt className="text-[0.65rem] text-muted-foreground">{l}</dt>
          </div>
        ))}
      </dl>
      <div className="mt-3 grid gap-2 text-xs">
        <div>
          <div className="mb-1 flex justify-between"><span>Charge de la semaine</span><span className="tabular-nums">{hours(load)} / {p.weekly_hours} h</span></div>
          <Bar value={pct(load, p.weekly_hours * 60)} />
        </div>
        <div>
          <div className="mb-1 flex justify-between"><span>Objectifs réalisés</span><span className="tabular-nums">{obj === null ? "aucun objectif" : `${obj} %`}</span></div>
          <Bar value={obj ?? 0} />
        </div>
      </div>
    </Link>
  );
}

const PERIODS = [{ value: "", label: "Toutes les dates" }, { value: "jour", label: "Aujourd'hui" }, { value: "semaine", label: "Cette semaine" }, { value: "mois", label: "Ce mois-ci" }];

function AdminDashboard() {
  const { db, me } = useData();
  const s = Route.useSearch();
  const navigate = Route.useNavigate();
  const set = (patch: Partial<Record<"periode" | "qui" | "pole", string | undefined>>) => navigate({ to: ".", search: (p) => ({ ...p, ...patch }), replace: true });
  const today = todayStr();
  const range = s.periode === "jour" || s.periode === "semaine" || s.periode === "mois" ? periodRange(s.periode, today) : null;
  const missions = db.missions.filter((m) => (!s.qui || m.assignee_id === s.qui) && (!s.pole || m.pole_id === s.pole) && (!range || (m.due_date >= range[0] && m.due_date <= range[1])));
  const st = missionStats(missions, today);
  const objectives = db.objectives.filter((o) => pct(objectiveDone(o, db), o.target) >= 100).length;
  const budget = budgetSummary(db, today.slice(0, 7));
  const hoursLimit = db.settings[0]?.reminder_hours ?? 24;
  const stale = db.missions.filter((m) => m.status === "en_attente" && m.assignee_id !== me.id && m.submitted_by !== me.id && m.submitted_at && Date.now() - new Date(m.submitted_at).getTime() > hoursLimit * 3600_000);
  const who = s.qui ?? "tous";
  const requests = db.material_requests.filter((r) => r.status === "en_attente").length;
  const card = "block rounded-2xl transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-ring";
  return (
    <>
      <PageHeader title={`Bonjour ${me.first_name}`} subtitle={fmtDate(today, "EEEE d MMMM yyyy")}>
        <Select label="Période" value={s.periode ?? ""} onChange={(v) => set({ periode: v || undefined })} options={PERIODS} />
        <Select label="Collaborateur" value={s.qui ?? ""} onChange={(v) => set({ qui: v || undefined })} options={[{ value: "", label: "Toute l'équipe" }, ...db.profiles.filter((p) => p.active).map((p) => ({ value: p.id, label: p.first_name }))]} />
        <Select label="Service" value={s.pole ?? ""} onChange={(v) => set({ pole: v || undefined })} options={[{ value: "", label: "Tous les services" }, ...db.poles.map((p) => ({ value: p.id, label: p.name }))]} />
      </PageHeader>
      {stale.length > 0 && (
        <Link to="/validations" className="mb-4 flex items-center gap-2 rounded-2xl border border-st-red/40 bg-st-red/10 px-4 py-3 text-sm font-medium text-st-red">
          <AlertTriangle className="size-4 shrink-0" />
          {stale.length} mission{stale.length > 1 ? "s" : ""} en attente de validation depuis plus de {hoursLimit} h
        </Link>
      )}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Link className={card} to="/missions" search={{ statut: "a_faire", qui: who }}><Stat label="Missions à réaliser" value={st.a_faire} icon={ListChecks} tone="gray" /></Link>
        <Link className={card} to="/missions" search={{ statut: "en_cours", qui: who }}><Stat label="Missions en cours" value={st.en_cours} icon={Play} /></Link>
        <Link className={card} to="/validations"><Stat label="Validations en attente" value={st.en_attente} icon={Hourglass} tone="blue" /></Link>
        <Link className={card} to="/missions" search={{ statut: "retard", qui: who }}><Stat label="Missions en retard" value={st.late} icon={AlertTriangle} tone="red" /></Link>
        <Link className={card} to="/missions" search={{ statut: "bloquee", qui: who }}><Stat label="Missions bloquées" value={st.bloquee} icon={ShieldAlert} tone="violet" /></Link>
        <Link className={card} to="/validations" search={{ onglet: "materiel" }}><Stat label="Demandes de matériel en attente" value={requests} icon={Package} tone="blue" /></Link>
        <Link className={card} to="/objectifs"><Stat label="Objectifs réalisés" value={`${objectives} / ${db.objectives.length}`} icon={Target} tone="green" /></Link>
        <Link className={card} to="/commandes"><Stat label="Budget matériel engagé" value={euro(budget.engaged)} hint={`sur ${euro(budget.planned)} ce mois-ci`} icon={Wallet} /></Link>
      </div>
      <h2 className="mb-3 mt-8 text-xl font-semibold">L'équipe</h2>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {db.profiles.filter((p) => p.active && (!s.qui || p.id === s.qui) && (!s.pole || p.pole_ids.includes(s.pole))).map((p) => <PersonCard key={p.id} p={p} missions={missions} />)}
      </div>
    </>
  );
}

function Shortcut({ icon: Icon, label, tone, children }: { icon: LucideIcon; label: string; tone: Tone; children: (inner: ReactNode, className: string) => ReactNode }) {
  const tones: Partial<Record<Tone, string>> = { green: "bg-st-green/14 text-st-green", blue: "bg-st-blue/12 text-st-blue", brown: "bg-accent text-gold-dark", orange: "bg-st-orange/14 text-st-orange" };
  return children(
    <>
      <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${tones[tone] ?? ""}`}><Icon className="size-5" /></span>
      <span className="min-w-0 text-sm font-bold leading-tight">{label}</span>
    </>,
    "panel flex w-full items-center gap-3 p-3 text-left transition-shadow hover:shadow-md",
  );
}

function CollabDashboard() {
  const { db, me } = useData();
  const [pick, setPick] = useState<"submit" | "block" | null>(null);
  const [submit, setSubmit] = useState<Mission | null>(null);
  const [block, setBlock] = useState<Mission | null>(null);
  const today = todayStr();
  const mine = db.missions.filter((m) => m.assignee_id === me.id || m.associate_ids.includes(me.id));
  const openOnes = mine.filter((m) => OPEN_STATUSES.includes(m.status)).sort((a, b) => a.due_date.localeCompare(b.due_date));
  // Chaque mission apparaît une seule fois, dans la rubrique la plus urgente.
  const seen = new Set<string>();
  const take = (test: (m: Mission) => boolean) => openOnes.filter((m) => !seen.has(m.id) && test(m) && !!seen.add(m.id));
  const sections: { title: string; list: Mission[]; always?: boolean }[] = [
    { title: "À corriger", list: take((m) => m.status === "a_corriger") },
    { title: "En retard", list: take((m) => isLate(m, today)) },
    { title: "Missions du jour", list: take((m) => m.due_date === today), always: true },
    { title: "Missions prioritaires", list: take((m) => m.priority === "urgente" || m.priority === "haute") },
    { title: "Missions en cours", list: take((m) => m.status === "en_cours" || m.status === "bloquee") },
  ];
  const waiting = mine.filter((m) => m.status === "en_attente");
  const upcoming = openOnes.filter((m) => !seen.has(m.id)).length;
  const weekly = db.objectives.filter((o) => (o.owner_id === me.id || o.owner_id === null) && o.period === "semaine");
  const objectives = weekly.length > 0 ? weekly : db.objectives.filter((o) => o.owner_id === me.id || o.owner_id === null);
  return (
    <>
      <PageHeader title={`Bonjour ${me.first_name}`} subtitle={fmtDate(today, "EEEE d MMMM yyyy")} />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Shortcut icon={Send} label="Soumettre un travail" tone="green">{(inner, c) => <button type="button" className={c} onClick={() => setPick("submit")}>{inner}</button>}</Shortcut>
        <Shortcut icon={Package} label="Demander du matériel" tone="blue">{(inner, c) => <Link className={c} to="/materiel" search={{ nouvelle: "1" }}>{inner}</Link>}</Shortcut>
        <Shortcut icon={CalendarDays} label="Consulter mon planning" tone="brown">{(inner, c) => <Link className={c} to="/planning" search={{ qui: me.id }}>{inner}</Link>}</Shortcut>
        <Shortcut icon={ShieldAlert} label="Signaler une difficulté" tone="orange">{(inner, c) => <button type="button" className={c} onClick={() => setPick("block")}>{inner}</button>}</Shortcut>
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="grid content-start gap-6">
          {sections.filter((x) => x.always || x.list.length > 0).map((x) => (
            <section key={x.title}>
              <h2 className="mb-2 text-lg font-semibold">{x.title} <span className="text-sm font-medium text-muted-foreground">({x.list.length})</span></h2>
              <MissionList missions={x.list} empty="Rien de prévu pour aujourd'hui." />
            </section>
          ))}
          <Link to="/missions" className="text-sm font-semibold underline">
            Voir toutes mes missions{upcoming > 0 && ` (${upcoming} à venir)`}
          </Link>
        </div>
        <div className="grid content-start gap-6">
          <Panel title="En attente de validation">
            {waiting.length === 0 ? <Empty>Aucun travail en attente.</Empty> : (
              <ul className="grid gap-2 text-sm">
                {waiting.map((m) => (
                  <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl bg-muted px-3 py-2">
                    <span className="truncate font-medium">{m.title}</span>
                    <CheckCircle2 className="size-4 text-st-blue" aria-label="Soumise" />
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title={weekly.length > 0 ? "Objectifs de la semaine" : "Mes objectifs"} action={<Link to="/objectifs" className="text-sm underline">Détail</Link>}>
            {objectives.length === 0 ? <Empty>Aucun objectif fixé pour le moment.</Empty> : (
              <ul className="grid gap-3">
                {objectives.map((o) => {
                  const done = objectiveDone(o, db);
                  return (
                    <li key={o.id} className="text-sm">
                      <div className="mb-1 flex justify-between gap-2"><span className="min-w-0 truncate">{o.label}</span><span className="shrink-0 tabular-nums">{done} / {o.target}</span></div>
                      <Bar value={pct(done, o.target)} />
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>
      </div>
      <MissionPicker
        open={pick !== null}
        title={pick === "block" ? "Signaler une difficulté" : "Soumettre un travail"}
        missions={pick === "block" ? openOnes.filter((m) => m.status !== "bloquee") : openOnes}
        onClose={() => setPick(null)}
        onPick={(m) => {
          if (pick === "block") setBlock(m);
          else setSubmit(m);
          setPick(null);
        }}
      />
      <SubmitDialog mission={submit} onClose={() => setSubmit(null)} />
      <BlockDialog mission={block} onClose={() => setBlock(null)} />
    </>
  );
}

function Dashboard() {
  const { me } = useData();
  return me.is_admin ? <AdminDashboard /> : <CollabDashboard />;
}

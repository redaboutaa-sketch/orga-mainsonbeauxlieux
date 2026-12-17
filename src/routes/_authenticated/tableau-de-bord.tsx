import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, CheckCircle2, ClipboardList, Clock, FileText, Hourglass, ListChecks, Package, Play, Send, ShieldAlert, ShoppingCart, Target, Wallet, Wrench } from "lucide-react";
import { startOfWeek } from "date-fns";
import { Avatar, Bar, Empty, PageHeader, Panel, Stat } from "@/components/common";
import { MissionList } from "@/components/missions";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/head";
import { budgetSummary, euro, fmtDate, hours, isAbsent, isLate, iso, missionStats, objectiveDone, pct, todayStr, weekLoad } from "@/lib/rules";
import { useData } from "@/lib/store";
import type { Db, Profile } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/tableau-de-bord")({
  head: () => pageHead("Tableau de bord", "Vue d'ensemble des missions, des validations, des objectifs et du matériel de Maison Beaux Lieux."),
  component: Dashboard,
});

function objectivePct(db: Db, ownerId: string | null) {
  const list = db.objectives.filter((o) => o.owner_id === ownerId);
  if (list.length === 0) return null;
  return Math.round(list.reduce((s, o) => s + pct(objectiveDone(o, db), o.target), 0) / list.length);
}

function PersonCard({ p }: { p: Profile }) {
  const { db } = useData();
  const today = todayStr();
  const mine = db.missions.filter((m) => m.assignee_id === p.id);
  const st = missionStats(mine, today);
  const done = st.validee + st.en_attente;
  const load = weekLoad(db.missions, p.id, iso(startOfWeek(new Date(), { weekStartsOn: 1 })));
  const obj = objectivePct(db, p.id);
  const todayCount = mine.filter((m) => m.due_date === today).length;
  return (
    <Link to="/equipe/$id" params={{ id: p.id }} className="panel block p-4 transition-shadow hover:shadow-md">
      <div className="flex items-center gap-3">
        <Avatar name={p.first_name} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-xl font-semibold">{p.first_name}</p>
          <p className="truncate text-xs text-muted-foreground">{p.job_title}</p>
        </div>
        {st.late > 0 && (
          <span className="flex items-center gap-1 rounded-full bg-st-red px-2 py-0.5 text-xs font-semibold text-destructive-foreground">
            <AlertTriangle className="size-3" /> {st.late} retard{st.late > 1 ? "s" : ""}
          </span>
        )}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Aujourd'hui : {isAbsent(db, p.id, today) ? "absent(e)" : `${p.schedule} · ${todayCount} mission${todayCount > 1 ? "s" : ""}`}
      </p>
      <dl className="mt-3 grid grid-cols-4 gap-2 text-center">
        {[["Attribuées", st.total], ["Réalisées", done], ["Validées", st.validee], ["Restantes", st.total - done - st.refusee]].map(([l, v]) => (
          <div key={l} className="rounded-xl bg-muted px-1 py-2">
            <dd className="text-lg font-semibold tabular-nums">{v}</dd>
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

function AdminDashboard() {
  const { db, me } = useData();
  const today = todayStr();
  const st = missionStats(db.missions, today);
  const objectives = db.objectives.filter((o) => pct(objectiveDone(o, db), o.target) >= 100).length;
  const budget = budgetSummary(db, today.slice(0, 7));
  const hoursLimit = db.settings[0]?.reminder_hours ?? 24;
  const stale = db.missions.filter((m) => m.status === "en_attente" && m.assignee_id !== me.id && m.submitted_at && Date.now() - new Date(m.submitted_at).getTime() > hoursLimit * 3600_000);
  return (
    <>
      <PageHeader title={`Bonjour ${me.first_name}`} subtitle={`Vue d'ensemble de la structure — ${fmtDate(today, "EEEE d MMMM yyyy")}`}>
        <Button asChild variant="outline"><Link to="/validations"><CheckCircle2 /> Validations</Link></Button>
        <Button asChild><Link to="/missions" search={{ nouvelle: "1" }}><ListChecks /> Nouvelle mission</Link></Button>
      </PageHeader>
      {stale.length > 0 && (
        <Link to="/validations" className="mb-4 flex items-center gap-2 rounded-2xl border border-st-red/40 bg-st-red/10 px-4 py-3 text-sm font-medium text-st-red">
          <AlertTriangle className="size-4 shrink-0" />
          {stale.length} mission{stale.length > 1 ? "s" : ""} en attente de validation depuis plus de {hoursLimit} h
        </Link>
      )}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        <Stat label="Missions" value={st.total} icon={ClipboardList} />
        <Stat label="À réaliser" value={st.a_faire} icon={ListChecks} tone="gray" />
        <Stat label="En cours" value={st.en_cours} icon={Play} tone="orange" />
        <Stat label="En attente de validation" value={st.en_attente} icon={Hourglass} tone="blue" />
        <Stat label="Terminées et validées" value={st.validee} icon={CheckCircle2} tone="green" />
        <Stat label="En retard" value={st.late} icon={AlertTriangle} tone="red" />
        <Stat label="À corriger" value={st.a_corriger} icon={Wrench} tone="yellow" />
        <Stat label="Objectifs réalisés" value={`${objectives} / ${db.objectives.length}`} icon={Target} />
        <Stat label="Demandes de matériel en attente" value={db.material_requests.filter((r) => r.status === "en_attente").length} icon={Package} tone="blue" />
        <Stat label="Commandes en cours" value={db.orders.filter((o) => o.status === "commandee" || o.status === "partielle" || o.status === "a_commander").length} icon={ShoppingCart} />
        <Stat label="Budget matériel engagé" value={euro(budget.engaged)} hint={`sur ${euro(budget.planned)} ce mois-ci`} icon={Wallet} />
      </div>
      <h2 className="mb-3 mt-8 text-2xl font-semibold">L'équipe</h2>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {db.profiles.filter((p) => p.active).map((p) => <PersonCard key={p.id} p={p} />)}
      </div>
    </>
  );
}

function CollabDashboard() {
  const { db, me } = useData();
  const today = todayStr();
  const mine = db.missions.filter((m) => m.assignee_id === me.id || m.associate_ids.includes(me.id));
  const openOnes = mine.filter((m) => ["a_faire", "en_cours", "a_corriger", "bloquee"].includes(m.status));
  const todayList = openOnes.filter((m) => m.due_date <= today && m.start_date <= today || m.due_date === today);
  const late = mine.filter((m) => isLate(m, today));
  const soonLimit = iso(new Date(Date.now() + 7 * 86400_000));
  const upcoming = openOnes.filter((m) => m.due_date > today && m.due_date <= soonLimit).sort((a, b) => a.due_date.localeCompare(b.due_date));
  const objectives = db.objectives.filter((o) => o.owner_id === me.id || o.owner_id === null);
  const global = objectivePct(db, me.id);
  const unread = db.notifications.filter((n) => n.user_id === me.id && !n.read);
  const requests = db.material_requests.filter((r) => r.requester_id === me.id && (r.status === "en_attente" || r.status === "infos"));
  return (
    <>
      <PageHeader title={`Bonjour ${me.first_name}`} subtitle={fmtDate(today, "EEEE d MMMM yyyy")} />
      <div className="mb-6 flex flex-wrap gap-2">
        <Button asChild><Link to="/missions" search={{ statut: "a_faire" }}><Play /> Commencer une mission</Link></Button>
        <Button asChild variant="outline"><Link to="/missions" search={{ statut: "en_cours" }}><Send /> Soumettre une mission pour validation</Link></Button>
        <Button asChild variant="outline"><Link to="/materiel" search={{ nouvelle: "1" }}><Package /> Faire une demande de matériel</Link></Button>
        <Button asChild variant="outline"><Link to="/comptes-rendus" search={{ nouveau: "1" }}><FileText /> Rédiger un compte rendu</Link></Button>
        <Button asChild variant="outline"><Link to="/missions"><ShieldAlert /> Signaler une difficulté</Link></Button>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Missions du jour" value={todayList.length} icon={ListChecks} />
        <Stat label="En retard" value={late.length} icon={AlertTriangle} tone="red" />
        <Stat label="À corriger" value={mine.filter((m) => m.status === "a_corriger").length} icon={Wrench} tone="yellow" />
        <Stat label="En attente de validation" value={mine.filter((m) => m.status === "en_attente").length} icon={Hourglass} tone="blue" />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="grid gap-6">
          <Panel title="Missions du jour">
            <MissionList missions={todayList.sort((a, b) => Number(b.priority === "urgente" || b.priority === "haute") - Number(a.priority === "urgente" || a.priority === "haute"))} empty="Aucune mission prévue aujourd'hui." />
          </Panel>
          <Panel title="Échéances prochaines" action={<Link to="/planning" className="text-sm underline">Planning de la semaine</Link>}>
            <MissionList missions={upcoming} empty="Aucune échéance dans les sept prochains jours." />
          </Panel>
        </div>
        <div className="grid content-start gap-6">
          <Panel title="Mes objectifs" action={global !== null ? <span className="text-sm font-semibold tabular-nums">{global} %</span> : undefined}>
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
          <Panel title="Nouvelles notifications" action={<Link to="/notifications" className="text-sm underline">Tout voir</Link>}>
            {unread.length === 0 ? <Empty>Aucune nouvelle notification.</Empty> : (
              <ul className="grid gap-2 text-sm">
                {unread.slice(0, 5).map((n) => (
                  <li key={n.id} className="rounded-xl bg-muted px-3 py-2"><p className="font-medium">{n.title}</p><p className="text-xs text-muted-foreground">{n.body}</p></li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Mes demandes de matériel en cours">
            {requests.length === 0 ? <Empty>Aucune demande en cours.</Empty> : (
              <ul className="grid gap-2 text-sm">
                {requests.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-2 rounded-xl bg-muted px-3 py-2">
                    <span className="min-w-0 truncate">{r.items.map((i) => i.label).join(", ")}</span>
                    <Clock className="size-4 shrink-0 text-st-blue" />
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}

function Dashboard() {
  const { me } = useData();
  return me.is_admin ? <AdminDashboard /> : <CollabDashboard />;
}

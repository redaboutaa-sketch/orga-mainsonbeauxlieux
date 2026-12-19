import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { addDays, addMonths, endOfMonth, getISODay, parseISO, startOfMonth, startOfWeek } from "date-fns";
import { AlertTriangle, ChevronLeft, ChevronRight, GraduationCap, Building2 } from "lucide-react";
import { Empty, PageHeader, Panel, Select } from "@/components/common";
import { MissionDetail, MissionList } from "@/components/missions";
import { Button } from "@/components/ui/button";
import { useActions } from "@/lib/actions";
import { pageHead, searchOf } from "@/lib/head";
import { DAYS, MISSION_STATUS, PRIORITY } from "@/lib/labels";
import { dayConflict, fmtDate, hours, isAbsent, isLate, iso, todayStr, weekLoad } from "@/lib/rules";
import { useData } from "@/lib/store";
import type { Mission, Priority } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/planning")({
  validateSearch: searchOf("vue", "date", "qui", "pole", "prio"),
  head: () => pageHead("Planning", "Planning journalier, hebdomadaire et mensuel de l'équipe, avec les formations et les réservations coworking."),
  component: Planning,
});

const DOT: Record<string, string> = {
  gray: "border-l-st-gray", orange: "border-l-st-orange", blue: "border-l-st-blue", green: "border-l-st-green",
  yellow: "border-l-st-yellow", red: "border-l-st-red", violet: "border-l-st-violet", brown: "border-l-brown",
};

function Planning() {
  const { db, me } = useData();
  const act = useActions();
  const s = Route.useSearch();
  const navigate = Route.useNavigate();
  const [detail, setDetail] = useState<Mission | null>(null);
  const [over, setOver] = useState("");
  const vue = s.vue === "jour" || s.vue === "mois" ? s.vue : "semaine";
  const today = todayStr();
  const ref = s.date && /^\d{4}-\d{2}-\d{2}$/.test(s.date) ? s.date : today;
  const set = (patch: Partial<Record<"vue" | "date" | "qui" | "pole" | "prio", string | undefined>>) =>
    navigate({ to: ".", search: (p) => ({ ...p, ...patch }), replace: true });
  const move = (n: number) => {
    const d = parseISO(ref);
    set({ date: iso(vue === "jour" ? addDays(d, n) : vue === "semaine" ? addDays(d, 7 * n) : addMonths(d, n)) });
  };
  const people = db.profiles.filter((p) => p.active && (!s.qui || p.id === s.qui));
  const missions = db.missions.filter((m) => (!s.pole || m.pole_id === s.pole) && (!s.prio || m.priority === s.prio) && m.status !== "refusee" && m.status !== "annulee");
  const monday = iso(startOfWeek(parseISO(ref), { weekStartsOn: 1 }));
  const week = Array.from({ length: 7 }, (_, i) => iso(addDays(parseISO(monday), i)));
  const events = (day: string) => [
    ...db.trainings.filter((t) => t.start_date <= day && t.end_date >= day).map((t) => ({ id: t.id, label: t.title, icon: GraduationCap })),
    ...db.bookings.filter((b) => b.date === day && b.status !== "annulee").map((b) => ({ id: b.id, label: `${b.start_time} ${b.space}`, icon: Building2 })),
  ];
  const chip = (m: Mission) => (
    <button
      key={m.id}
      type="button"
      draggable={me.is_admin}
      onDragStart={(e) => e.dataTransfer.setData("text/plain", m.id)}
      onClick={() => setDetail(m)}
      className={cn("w-full rounded-lg border border-l-4 bg-card px-2 py-1 text-left text-xs shadow-xs", DOT[MISSION_STATUS[m.status].tone], me.is_admin && "cursor-grab")}
      title={`${m.title} — ${MISSION_STATUS[m.status].label}`}
    >
      <span className="line-clamp-2 font-medium">{m.title}</span>
      <span className="flex items-center gap-1 text-muted-foreground">
        {m.due_time ?? hours(m.estimated_minutes)}
        {isLate(m, today) && <AlertTriangle className="size-3 text-st-red" aria-label="En retard" />}
      </span>
    </button>
  );
  const title = vue === "jour" ? fmtDate(ref, "EEEE d MMMM yyyy") : vue === "semaine" ? `Semaine du ${fmtDate(monday, "d MMMM")} au ${fmtDate(week[6] ?? monday, "d MMMM yyyy")}` : fmtDate(ref, "MMMM yyyy");

  return (
    <>
      <PageHeader title="Planning" subtitle={title}>
        <div className="flex overflow-hidden rounded-xl border bg-card">
          {(["jour", "semaine", "mois"] as const).map((v) => (
            <button key={v} type="button" onClick={() => set({ vue: v })} aria-pressed={vue === v} className={cn("px-3 py-2 text-sm capitalize", vue === v && "bg-primary text-primary-foreground")}>{v}</button>
          ))}
        </div>
        <Button size="icon" variant="outline" aria-label="Période précédente" onClick={() => move(-1)}><ChevronLeft /></Button>
        <Button variant="outline" onClick={() => set({ date: undefined })}>Aujourd'hui</Button>
        <Button size="icon" variant="outline" aria-label="Période suivante" onClick={() => move(1)}><ChevronRight /></Button>
      </PageHeader>
      <div className="mb-4 flex flex-wrap gap-2">
        <Select label="Collaborateur" value={s.qui ?? ""} onChange={(v) => set({ qui: v || undefined })} options={[{ value: "", label: "Toute l'équipe" }, ...db.profiles.filter((p) => p.active).map((p) => ({ value: p.id, label: p.first_name }))]} />
        <Select label="Pôle d'activité" value={s.pole ?? ""} onChange={(v) => set({ pole: v || undefined })} options={[{ value: "", label: "Tous les pôles" }, ...db.poles.map((p) => ({ value: p.id, label: p.name }))]} />
        <Select label="Priorité" value={s.prio ?? ""} onChange={(v) => set({ prio: v || undefined })} options={[{ value: "", label: "Toutes les priorités" }, ...(Object.keys(PRIORITY) as Priority[]).map((p) => ({ value: p, label: PRIORITY[p].label }))]} />
      </div>

      {vue === "semaine" && (
        <div className="panel overflow-x-auto p-3">
          <div className="grid min-w-[56rem] grid-cols-[7rem_repeat(7,minmax(0,1fr))] gap-1.5">
            <div />
            {week.map((day, i) => (
              <div key={day} className={cn("rounded-xl px-2 py-1.5 text-center text-xs", day === today ? "bg-primary text-primary-foreground" : "bg-muted")}>
                <p className="font-semibold">{DAYS[i]}</p>
                <p>{fmtDate(day)}</p>
              </div>
            ))}
            <div className="py-1 text-xs font-medium text-muted-foreground">Formations et coworking</div>
            {week.map((day) => (
              <div key={day} className="grid content-start gap-1">
                {events(day).map((e) => (
                  <span key={e.id} className="flex items-center gap-1 rounded-lg bg-secondary px-2 py-1 text-xs"><e.icon className="size-3 shrink-0" /><span className="truncate">{e.label}</span></span>
                ))}
              </div>
            ))}
            {people.map((p) => {
              const load = weekLoad(db.missions, p.id, monday);
              return [
                <div key={p.id} className="border-t pt-2">
                  <p className="text-lg font-semibold">{p.first_name}</p>
                  <p className={cn("text-xs", load > p.weekly_hours * 60 ? "font-semibold text-st-red" : "text-muted-foreground")}>{hours(load)} / {p.weekly_hours} h</p>
                </div>,
                ...week.map((day) => {
                  const key = `${p.id}|${day}`;
                  const conflict = dayConflict(db, p, day);
                  const off = isAbsent(db, p.id, day) || !p.work_days.includes(getISODay(parseISO(day)));
                  return (
                    <div
                      key={key}
                      onDragOver={(e) => { if (me.is_admin) { e.preventDefault(); setOver(key); } }}
                      onDragLeave={() => setOver("")}
                      onDrop={(e) => {
                        e.preventDefault();
                        setOver("");
                        const m = db.missions.find((x) => x.id === e.dataTransfer.getData("text/plain"));
                        if (m && me.is_admin && (m.due_date !== day || m.assignee_id !== p.id))
                          act.editMission(m, { due_date: day, assignee_id: p.id, start_date: m.start_date > day ? day : m.start_date });
                      }}
                      className={cn("grid min-h-20 content-start gap-1 rounded-xl border-t p-1 pt-2", off && "bg-muted/70", over === key && "outline-2 outline-ring")}
                    >
                      {isAbsent(db, p.id, day) && <span className="text-[0.65rem] text-muted-foreground">Absent(e)</span>}
                      {missions.filter((m) => m.assignee_id === p.id && m.due_date === day).map(chip)}
                      {conflict && <span className="flex items-start gap-1 text-[0.65rem] font-medium text-st-red"><AlertTriangle className="mt-0.5 size-3 shrink-0" />{conflict}</span>}
                    </div>
                  );
                }),
              ];
            })}
          </div>
          {me.is_admin && <p className="mt-3 text-xs text-muted-foreground">Faites glisser une mission vers un autre jour ou un autre collaborateur pour la déplacer.</p>}
        </div>
      )}

      {vue === "jour" && (
        <div className="grid gap-4">
          {events(ref).length > 0 && (
            <Panel title="Formations et coworking">
              <ul className="flex flex-wrap gap-2 text-sm">{events(ref).map((e) => <li key={e.id} className="flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1"><e.icon className="size-4" />{e.label}</li>)}</ul>
            </Panel>
          )}
          {people.map((p) => {
            const conflict = dayConflict(db, p, ref);
            return (
              <Panel key={p.id} title={p.first_name} action={conflict ? <span className="flex items-center gap-1 text-xs font-medium text-st-red"><AlertTriangle className="size-3" />{conflict}</span> : undefined}>
                <MissionList missions={missions.filter((m) => m.assignee_id === p.id && m.due_date === ref)} empty={isAbsent(db, p.id, ref) ? "Absent(e) ce jour-là." : "Aucune mission ce jour-là."} />
              </Panel>
            );
          })}
        </div>
      )}

      {vue === "mois" && (() => {
        const first = startOfMonth(parseISO(ref));
        const days = Array.from({ length: endOfMonth(first).getDate() }, (_, i) => iso(addDays(first, i)));
        const ids = new Set(people.map((p) => p.id));
        return (
          <div className="panel overflow-x-auto p-3">
            <div className="grid min-w-[44rem] grid-cols-7 gap-1.5">
              {DAYS.map((d) => <div key={d} className="py-1 text-center text-xs font-semibold text-muted-foreground">{d}</div>)}
              {Array.from({ length: getISODay(first) - 1 }, (_, i) => <div key={`b${i}`} />)}
              {days.map((day) => {
                const list = missions.filter((m) => m.due_date === day && ids.has(m.assignee_id));
                return (
                  <button key={day} type="button" onClick={() => set({ vue: "jour", date: day })} className={cn("min-h-24 rounded-xl border p-2 text-left align-top hover:bg-muted", day === today && "border-primary bg-secondary/50")}>
                    <span className="text-sm font-semibold">{Number(day.slice(8))}</span>
                    {list.length > 0 && <span className="mt-1 block text-xs">{list.length} mission{list.length > 1 ? "s" : ""}</span>}
                    {list.some((m) => isLate(m, today)) && <span className="block text-xs font-medium text-st-red">Retard</span>}
                    {events(day).length > 0 && <span className="block truncate text-xs text-muted-foreground">{events(day).length} formation/réservation</span>}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })()}
      {people.length === 0 && <Empty>Aucun collaborateur à afficher.</Empty>}
      <MissionDetail mission={detail} onClose={() => setDetail(null)} />
    </>
  );
}

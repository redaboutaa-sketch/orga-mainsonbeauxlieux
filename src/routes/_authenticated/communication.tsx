import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { addDays, parseISO, startOfWeek } from "date-fns";
import { CalendarPlus, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { toast } from "sonner";
import { FormDialog, PageHeader, Pill } from "@/components/common";
import { Button } from "@/components/ui/button";
import { useActions } from "@/lib/actions";
import { pageHead, searchOf } from "@/lib/head";
import { CONTENT_STATUS, DAYS, EDITORIAL, STORY_TIMES } from "@/lib/labels";
import { fmtDate, iso, todayStr } from "@/lib/rules";
import { useData, useName } from "@/lib/store";
import type { Content, ContentStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/communication")({
  validateSearch: searchOf("date"),
  head: () => pageHead("Communication", "Calendrier éditorial Instagram et Facebook de Maison Beaux Lieux, avec validation avant programmation."),
  component: Communication,
});

function Communication() {
  const { db, me, insert, update, remove } = useData();
  const act = useActions();
  const name = useName();
  const { date } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [edit, setEdit] = useState<Content | "new" | null>(null);
  const current = edit && edit !== "new" ? edit : null;
  const monday = iso(startOfWeek(parseISO(date ?? todayStr()), { weekStartsOn: 1 }));
  const week = Array.from({ length: 7 }, (_, i) => iso(addDays(parseISO(monday), i)));
  const go = (n: number) => navigate({ to: ".", search: { date: iso(addDays(parseISO(monday), 7 * n)) }, replace: true });
  const inWeek = db.contents.filter((c) => c.publish_at.slice(0, 10) >= monday && c.publish_at.slice(0, 10) <= (week[6] ?? monday));
  const generate = () => {
    const exists = (at: string, title: string) => db.contents.some((c) => c.publish_at === at && c.title === title);
    let n = 0;
    const add = (at: string, title: string, kind: string) => {
      if (exists(at, title)) return;
      insert("contents", { title, channel: "Instagram et Facebook", kind, owner_id: null, created_date: todayStr(), publish_at: at, text: "", media_url: "", post_url: "", status: "a_creer", validated_by: null });
      n++;
    };
    week.forEach((day, i) => {
      for (const e of EDITORIAL.filter((x) => x.day === i + 1)) add(`${day}T${e.time}`, e.title, e.kind);
      for (const t of STORY_TIMES) add(`${day}T${t}`, `Story de ${t.replace(":", "h")}`, "Story");
    });
    toast.success(n ? `${n} contenus ajoutés au calendrier` : "Le programme de cette semaine existe déjà");
  };
  const allowed = (c: Content | null): ContentStatus[] => {
    const all = Object.keys(CONTENT_STATUS) as ContentStatus[];
    return all.filter((s) => {
      if (s === "valide") return me.is_admin || c?.status === "valide";
      if (s === "programme" || s === "publie") return !!c?.validated_by;
      return true;
    });
  };
  return (
    <>
      <PageHeader title="Communication" subtitle={`Calendrier éditorial — semaine du ${fmtDate(monday, "d MMMM yyyy")}`}>
        <Button size="icon" variant="outline" aria-label="Semaine précédente" onClick={() => go(-1)}><ChevronLeft /></Button>
        <Button size="icon" variant="outline" aria-label="Semaine suivante" onClick={() => go(1)}><ChevronRight /></Button>
        <Button variant="outline" onClick={generate}><CalendarPlus /> Générer le programme de la semaine</Button>
        <Button onClick={() => setEdit("new")}><Plus /> Nouveau contenu</Button>
      </PageHeader>
      <p className="mb-4 rounded-2xl border bg-card px-4 py-3 text-sm text-muted-foreground">
        Programmation manuelle : aucun compte Instagram ou Facebook n'est relié, rien n'est publié automatiquement. Un contenu ne peut être programmé qu'après validation par la direction.
      </p>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {week.map((day, i) => {
          const list = inWeek.filter((c) => c.publish_at.startsWith(day)).sort((a, b) => a.publish_at.localeCompare(b.publish_at));
          return (
            <section key={day} className={cn("panel p-3", day === todayStr() && "border-primary")}>
              <h2 className="mb-2 text-lg font-semibold">{DAYS[i]} <span className="font-sans text-xs font-normal text-muted-foreground">{fmtDate(day)}</span></h2>
              {list.length === 0 ? <p className="text-xs text-muted-foreground">Aucun contenu prévu.</p> : (
                <ul className="grid gap-2">
                  {list.map((c) => (
                    <li key={c.id}>
                      <button type="button" onClick={() => setEdit(c)} className="w-full rounded-xl bg-muted px-3 py-2 text-left hover:bg-secondary">
                        <span className="text-xs tabular-nums text-muted-foreground">{c.publish_at.slice(11).replace(":", "h")} · {c.kind}{c.owner_id && ` · ${name(c.owner_id)}`}</span>
                        <span className="block text-sm font-medium">{c.title}</span>
                        <span className="mt-1 block"><Pill tone={CONTENT_STATUS[c.status].tone}>{CONTENT_STATUS[c.status].label}</Pill></span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
      <FormDialog
        open={!!edit}
        onOpenChange={(o) => !o && setEdit(null)}
        title={current ? current.title : "Nouveau contenu"}
        description={current?.validated_by ? `Validé par ${name(current.validated_by)}` : "La programmation définitive n'est possible qu'après validation par la direction."}
        fields={[
          { name: "title", label: "Titre", required: true, wide: true },
          { name: "kind", label: "Format", type: "select", required: true, options: ["Publication", "Reel", "Story"].map((k) => ({ value: k, label: k })) },
          { name: "channel", label: "Réseau", type: "select", required: true, options: ["Instagram et Facebook", "Instagram", "Facebook"].map((k) => ({ value: k, label: k })) },
          { name: "owner_id", label: "Responsable", type: "select", options: db.profiles.filter((p) => p.active).map((p) => ({ value: p.id, label: p.first_name })) },
          { name: "publish_at", label: "Date et heure de publication", type: "datetime-local", required: true },
          { name: "status", label: "Statut", type: "select", required: true, options: allowed(current).map((s) => ({ value: s, label: CONTENT_STATUS[s].label })) },
          { name: "media_url", label: "Lien vers le visuel ou la vidéo", type: "url" },
          { name: "text", label: "Texte", type: "textarea" },
          { name: "post_url", label: "Lien vers la publication", type: "url", wide: true },
        ]}
        initial={current ? { title: current.title, kind: current.kind, channel: current.channel, owner_id: current.owner_id ?? "", publish_at: current.publish_at, status: current.status, media_url: current.media_url, text: current.text, post_url: current.post_url } : { kind: "Publication", channel: "Instagram et Facebook", owner_id: me.id, publish_at: `${monday}T12:00`, status: "a_creer" }}
        onSubmit={(v) => {
          const status = v("status") as ContentStatus;
          const validated_by = status === "valide" && current?.status !== "valide" ? me.id : status === "programme" || status === "publie" || status === "valide" ? (current?.validated_by ?? null) : null;
          if ((status === "programme" || status === "publie") && !validated_by) {
            toast.error("Ce contenu doit d'abord être validé par la direction.");
            return false;
          }
          const row = { title: v("title").trim(), kind: v("kind"), channel: v("channel"), owner_id: v("owner_id") || null, publish_at: v("publish_at"), status, media_url: v("media_url"), text: v("text"), post_url: v("post_url"), validated_by };
          if (current) update("contents", current.id, row);
          else insert("contents", { ...row, created_date: todayStr() });
          if (status === "en_attente" && current?.status !== "en_attente")
            act.notify(db.profiles.filter((p) => p.is_admin).map((p) => p.id), "contenu", `Contenu à valider (${me.first_name})`, row.title, "/communication", current?.id ?? null);
          if (status === "valide" && current && current.status !== "valide" && current.owner_id)
            act.notify([current.owner_id], "validation", "Contenu validé", row.title, "/communication", current.id);
          return true;
        }}
      >
        {current && (
          <Button type="button" variant="outline" onClick={() => { if (window.confirm("Supprimer ce contenu ?")) { remove("contents", current.id); setEdit(null); } }}>
            Supprimer le contenu
          </Button>
        )}
      </FormDialog>
    </>
  );
}

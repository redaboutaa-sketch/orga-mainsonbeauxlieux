import { useEffect, useRef, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Eye, Send, Trash2 } from "lucide-react";
import { Avatar, Empty, PageHeader, Pill } from "@/components/common";
import { Button } from "@/components/ui/button";
import { pageHead, searchOf } from "@/lib/head";
import { canRemoveMessage, channelsFor, fmtDateTime } from "@/lib/rules";
import { useData, useName } from "@/lib/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/messages")({
  validateSearch: searchOf("canal"),
  head: () => pageHead("Messagerie", "Discussions entre les services de Maison Beaux Lieux."),
  component: Messages,
});

const TEAM = "equipe";
const ALL = "tout";

function Messages() {
  const { db, me, insert, remove } = useData();
  const name = useName();
  const { canal } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [text, setText] = useState("");
  const end = useRef<HTMLLIElement>(null);

  const channels = channelsFor(db.poles, me);
  const overview = me.is_admin && canal === ALL;
  const current = overview ? null : (channels.find((c) => (c.id ?? TEAM) === canal) ?? channels[0]);
  const poleName = (id: string | null) => channels.find((c) => c.id === id)?.name ?? "Service supprimé";
  const thread = db.messages
    .filter((m) => overview || m.pole_id === (current?.id ?? null))
    .sort((a, b) => a.at.localeCompare(b.at));
  const last = thread.at(-1)?.id;

  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [last, canal]);

  const open = (key: string) => void navigate({ to: ".", search: { canal: key }, replace: true });
  const send = (e: FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body || !current) return;
    insert("messages", { author_id: me.id, pole_id: current.id, body: body.slice(0, 2000), at: new Date().toISOString() });
    setText("");
  };
  const tab = (key: string, label: string, count: number, extra?: { mine?: boolean; icon?: boolean }) => {
    const active = overview ? key === ALL : key === (current?.id ?? TEAM);
    return (
      <button
        key={key}
        type="button"
        aria-current={active ? "true" : undefined}
        onClick={() => open(key)}
        className={cn(
          "flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm font-medium transition-colors lg:w-full",
          active ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-secondary",
        )}
      >
        {extra?.icon && <Eye className="size-4 shrink-0" />}
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {extra?.mine && <span className={cn("shrink-0 text-xs", active ? "opacity-80" : "text-muted-foreground")}>Mon service</span>}
        <span className={cn("shrink-0 text-xs tabular-nums", active ? "opacity-80" : "text-muted-foreground")}>{count}</span>
      </button>
    );
  };

  return (
    <>
      <PageHeader
        title="Messagerie"
        subtitle={me.is_admin ? "Discussions entre les services — vous voyez tous les échanges" : "Écrivez à toute l'équipe ou à un service"}
      />
      <div className="grid gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <nav aria-label="Discussions" className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
          {me.is_admin && tab(ALL, "Vue d'ensemble", db.messages.length, { icon: true })}
          {channels.map((c) => tab(c.id ?? TEAM, c.name, db.messages.filter((m) => m.pole_id === c.id).length, { mine: c.mine && c.id !== null }))}
        </nav>
        <section className="panel flex min-h-[24rem] flex-col p-4 lg:p-5">
          <h2 className="text-xl font-semibold">{overview ? "Vue d'ensemble" : current?.name}</h2>
          <p className="mb-3 text-xs text-muted-foreground">
            {overview ? "Tous les messages récents, tous services confondus." : current?.id ? `Messages adressés au service ${current.name}.` : "Messages adressés à toute l'équipe."}
          </p>
          {thread.length === 0 ? (
            <Empty>Aucun message pour l'instant.</Empty>
          ) : (
            <ul className="flex max-h-[60vh] flex-1 flex-col gap-3 overflow-y-auto pr-1">
              {thread.map((m) => (
                <li key={m.id} ref={m.id === last ? end : undefined} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3">
                  <Avatar name={name(m.author_id)} className="size-8 text-sm" />
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                      <span className="font-semibold">{m.author_id === me.id ? "Vous" : name(m.author_id)}</span>
                      <span className="text-xs text-muted-foreground">{fmtDateTime(m.at)}</span>
                      {overview && <Pill tone="gray" dot={false}>{poleName(m.pole_id)}</Pill>}
                    </p>
                    <p className="whitespace-pre-wrap break-words text-sm">{m.body}</p>
                  </div>
                  {canRemoveMessage(m, me) ? (
                    <Button size="icon" variant="ghost" aria-label="Retirer le message" onClick={() => remove("messages", m.id, "Message retiré")}><Trash2 /></Button>
                  ) : <span />}
                </li>
              ))}
            </ul>
          )}
          {current && (
            <form onSubmit={send} className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 border-t pt-4">
              <textarea
                aria-label={`Message pour ${current.name}`}
                className="field min-h-11 resize-y"
                rows={2}
                maxLength={2000}
                placeholder={`Écrire à ${current.id ? `${current.name}` : "toute l'équipe"}…`}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }
                }}
              />
              <Button type="submit" disabled={!text.trim()}><Send /> Envoyer</Button>
            </form>
          )}
        </section>
      </div>
    </>
  );
}

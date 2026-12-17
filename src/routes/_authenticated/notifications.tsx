import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCheck } from "lucide-react";
import { NAV } from "@/components/app-shell";
import { Empty, PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/head";
import { fmtDateTime } from "@/lib/rules";
import { useData } from "@/lib/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/notifications")({
  head: () => pageHead("Notifications", "Nouvelles missions, validations, corrections, demandes de matériel et rappels."),
  component: Notifications,
});

function Notifications() {
  const { db, me, update } = useData();
  const list = db.notifications.filter((n) => n.user_id === me.id).sort((a, b) => b.at.localeCompare(a.at));
  const unread = list.filter((n) => !n.read);
  return (
    <>
      <PageHeader title="Notifications" subtitle={`${unread.length} non lue${unread.length > 1 ? "s" : ""}`}>
        {unread.length > 0 && <Button variant="outline" onClick={() => unread.forEach((n) => update("notifications", n.id, { read: true }))}><CheckCheck /> Tout marquer comme lu</Button>}
      </PageHeader>
      {list.length === 0 ? <Empty>Aucune notification.</Empty> : (
        <ul className="grid gap-2">
          {list.map((n) => {
            const target = NAV.find((x) => x.to === n.link)?.to ?? "/tableau-de-bord";
            return (
              <li key={n.id}>
                <Link to={target} onClick={() => !n.read && update("notifications", n.id, { read: true })} className={cn("panel flex items-start gap-3 p-4", !n.read && "border-primary")}>
                  <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read ? "bg-border" : "bg-st-red")} />
                  <span className="min-w-0 flex-1">
                    <span className={cn("block", !n.read && "font-semibold")}>{n.title}</span>
                    <span className="block text-sm text-muted-foreground">{n.body}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">{fmtDateTime(n.at)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

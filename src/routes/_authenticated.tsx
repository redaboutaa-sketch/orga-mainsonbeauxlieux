import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AppShell } from "@/components/app-shell";
import { DataProvider, useData } from "@/lib/store";

export const Route = createFileRoute("/_authenticated")({
  component: Layout,
});

function DemoSwitch() {
  const { db, me, setMeId } = useData();
  return (
    <label className="mt-3 grid gap-1 text-xs text-sidebar-foreground/70">
      Voir en tant que
      <select value={me.id} onChange={(e) => setMeId(e.target.value)} className="rounded-lg border border-sidebar-border bg-sidebar-accent px-2 py-1.5 text-sm text-sidebar-foreground">
        {db.profiles.map((p) => (
          <option key={p.id} value={p.id}>
            {p.first_name}
          </option>
        ))}
      </select>
    </label>
  );
}

function Layout() {
  return (
    <DataProvider>
      <AppShell
        userSlot={<DemoSwitch />}
        banner={
          <p className="border-b bg-secondary/60 px-4 py-1.5 text-center text-xs text-secondary-foreground lg:px-8">
            Données d'exemple — elles seront remplacées par vos données réelles.
          </p>
        }
      >
        <Outlet />
      </AppShell>
    </DataProvider>
  );
}

import { createFileRoute, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { DataProvider } from "@/lib/store";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    // Lien d'invitation ou de réinitialisation arrivé ailleurs : le mot de passe se choisit d'abord.
    const hash = window.location.hash;
    if (/type=(invite|recovery)/.test(hash)) throw redirect({ to: "/reset-password", hash: hash.slice(1) });
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    return { userId: data.user.id };
  },
  component: Layout,
});

function useSignOut() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  };
}

function Layout() {
  const { userId } = Route.useRouteContext();
  const signOut = useSignOut();
  return (
    <DataProvider
      userId={userId}
      fallback={(state, retry) => (
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center text-sm">
          {state === "loading" && <p className="text-muted-foreground">Chargement…</p>}
          {state === "error" && (
            <>
              <p>Les données n'ont pas pu être chargées.</p>
              <Button onClick={retry}>Réessayer</Button>
            </>
          )}
          {state === "inactive" && (
            <>
              <p className="max-w-sm">Votre compte est désactivé. Contactez la direction de Maison Beaux Lieux pour le réactiver.</p>
              <Button variant="outline" onClick={signOut}>Se déconnecter</Button>
            </>
          )}
        </div>
      )}
    >
      <AppShell
        userSlot={
          <button type="button" onClick={signOut} className="mt-3 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground">
            <LogOut className="size-4" /> Se déconnecter
          </button>
        }
      >
        <Outlet />
      </AppShell>
    </DataProvider>
  );
}

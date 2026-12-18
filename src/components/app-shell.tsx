import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  BarChart3, Bell, Briefcase, CalendarDays, CheckCircle2, ClipboardList, FileText, GraduationCap, LayoutDashboard,
  ListChecks, Megaphone, Menu, Package, Settings, ShoppingCart, Target, Users, Building2,
} from "lucide-react";
import logo from "@/assets/logo-officiel.png.asset.json";
import mono from "@/assets/monogramme-officiel.png.asset.json";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useData } from "@/lib/store";
import { Avatar } from "./common";

export const NAV = [
  { to: "/tableau-de-bord", label: "Tableau de bord", icon: LayoutDashboard, admin: false },
  { to: "/missions", label: "Mes missions", icon: ListChecks, admin: false },
  { to: "/equipe", label: "Équipe", icon: Users, admin: true },
  { to: "/planning", label: "Planning", icon: CalendarDays, admin: false },
  { to: "/validations", label: "Validations", icon: CheckCircle2, admin: true },
  { to: "/objectifs", label: "Objectifs", icon: Target, admin: false },
  { to: "/formations", label: "Formations", icon: GraduationCap, admin: false },
  { to: "/coworking", label: "Coworking", icon: Building2, admin: false },
  { to: "/commercial", label: "Commercial", icon: Briefcase, admin: false },
  { to: "/communication", label: "Communication", icon: Megaphone, admin: false },
  { to: "/materiel", label: "Demandes de matériel", icon: Package, admin: false },
  { to: "/commandes", label: "Commandes et stocks", icon: ShoppingCart, admin: false },
  { to: "/comptes-rendus", label: "Comptes rendus", icon: FileText, admin: false },
  { to: "/notifications", label: "Notifications", icon: Bell, admin: false },
  { to: "/statistiques", label: "Statistiques", icon: BarChart3, admin: true },
  { to: "/parametres", label: "Paramètres", icon: Settings, admin: false },
] as const;

function NavList({ onNavigate }: { onNavigate?: (() => void) | undefined }) {
  const { db, me } = useData();
  const unread = db.notifications.filter((n) => n.user_id === me.id && !n.read).length;
  const pending = db.missions.filter((m) => m.status === "en_attente" && m.assignee_id !== me.id).length;
  return (
    <nav aria-label="Menu principal" className="flex flex-col gap-0.5">
      {NAV.filter((n) => !n.admin || me.is_admin).map((n) => {
        const count = n.to === "/notifications" ? unread : n.to === "/validations" ? pending : 0;
        return (
          <Link
            key={n.to}
            to={n.to}
            onClick={onNavigate}
            className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground"
            activeProps={{ className: "bg-sidebar-primary !text-sidebar-primary-foreground font-semibold hover:bg-sidebar-primary" }}
          >
            <n.icon className="size-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate">{n.label}</span>
            {count > 0 && (
              <span className="rounded-full bg-st-red px-1.5 text-xs font-semibold text-destructive-foreground">{count}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

function UserBox({ children }: { children?: ReactNode }) {
  const { me } = useData();
  return (
    <div className="mt-auto border-t border-sidebar-border pt-4">
      <div className="flex items-center gap-3">
        <Avatar name={me.first_name} className="bg-sidebar-accent text-sidebar-foreground" />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-sidebar-foreground">{me.first_name}</p>
          <p className="truncate text-xs text-sidebar-foreground/70">{me.job_title}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

export function AppShell({ children, userSlot, banner }: { children: ReactNode; userSlot?: ReactNode; banner?: ReactNode }) {
  const { db, me } = useData();
  const [open, setOpen] = useState(false);
  const unread = db.notifications.filter((n) => n.user_id === me.id && !n.read).length;
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[17rem_minmax(0,1fr)] print:block">
      <aside className="sticky top-0 hidden h-screen flex-col gap-5 overflow-y-auto bg-sidebar p-4 lg:flex print:hidden">
        <img src={logo.url} alt="Maison Beaux Lieux" width={1196} height={938} fetchPriority="high" className="mx-auto h-28 w-auto" />
        <NavList />
        <UserBox>{userSlot}</UserBox>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b bg-background/90 px-4 py-3 backdrop-blur-sm lg:px-8 print:hidden">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger className="rounded-xl border p-2 lg:hidden" aria-label="Ouvrir le menu">
              <Menu className="size-5" />
            </SheetTrigger>
            <SheetContent side="left" className="flex w-72 flex-col gap-4 overflow-y-auto border-sidebar-border bg-sidebar p-4 text-sidebar-foreground">
              <SheetTitle className="sr-only">Menu</SheetTitle>
              <img src={logo.url} alt="Maison Beaux Lieux" width={1196} height={938} className="mx-auto h-24 w-auto" />
              <NavList onNavigate={() => setOpen(false)} />
              <UserBox>{userSlot}</UserBox>
            </SheetContent>
          </Sheet>
          <img src={mono.url} alt="" width={512} height={512} className="size-9 lg:hidden" />
          <p className="min-w-0 flex-1 truncate font-display text-lg font-semibold lg:text-xl">Maison Beaux Lieux</p>
          <Link to="/notifications" className="relative rounded-xl border bg-card p-2" aria-label={`Notifications, ${unread} non lue(s)`}>
            <Bell className="size-5" />
            {unread > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex min-w-5 items-center justify-center rounded-full bg-st-red px-1 text-xs font-semibold text-destructive-foreground">
                {unread}
              </span>
            )}
          </Link>
        </header>
        {banner}
        <main className="mx-auto w-full max-w-7xl px-4 py-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}

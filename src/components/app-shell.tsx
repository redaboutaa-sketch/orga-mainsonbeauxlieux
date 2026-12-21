import { useState, type ReactNode } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import {
  BarChart3, Bell, Boxes, Briefcase, Building2, CalendarDays, CheckCircle2, ChevronDown, FileText, GraduationCap, Home, LayoutDashboard,
  Layers, ListChecks, Megaphone, Menu, MessagesSquare, Package, Settings, ShoppingCart, Target, Users, type LucideIcon,
} from "lucide-react";
import logo from "@/assets/logo-officiel.png";
import mono from "@/assets/monogramme-officiel.png";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useData } from "@/lib/store";
import type { Profile } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Avatar } from "./common";
import { NewMissionButton } from "./missions";

/** Toutes les pages de l'application (sert aussi à retrouver la cible d'une notification). */
export const NAV = [
  { to: "/tableau-de-bord", label: "Tableau de bord", icon: LayoutDashboard },
  { to: "/missions", label: "Missions", icon: ListChecks },
  { to: "/equipe", label: "Équipe", icon: Users },
  { to: "/planning", label: "Planning", icon: CalendarDays },
  { to: "/validations", label: "Validations", icon: CheckCircle2 },
  { to: "/objectifs", label: "Objectifs", icon: Target },
  { to: "/formations", label: "Formations", icon: GraduationCap },
  { to: "/coworking", label: "Coworking", icon: Building2 },
  { to: "/commercial", label: "Commercial", icon: Briefcase },
  { to: "/communication", label: "Communication", icon: Megaphone },
  { to: "/materiel", label: "Demandes de matériel", icon: Package },
  { to: "/commandes", label: "Commandes et stocks", icon: ShoppingCart },
  { to: "/comptes-rendus", label: "Comptes rendus", icon: FileText },
  { to: "/messages", label: "Messagerie", icon: MessagesSquare },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/statistiques", label: "Statistiques", icon: BarChart3 },
  { to: "/parametres", label: "Paramètres", icon: Settings },
] as const;

type Path = (typeof NAV)[number]["to"];
interface Item { to: Path; label: string; icon: LucideIcon; module?: string }
interface Group { label: string; icon: LucideIcon; children: Item[] }
type Entry = Item | Group;

const ACTIVITIES: Item[] = [
  { to: "/formations", label: "Formations", icon: GraduationCap, module: "formations" },
  { to: "/coworking", label: "Coworking", icon: Building2, module: "coworking" },
  { to: "/commercial", label: "Commercial", icon: Briefcase, module: "commercial" },
  { to: "/communication", label: "Communication", icon: Megaphone, module: "communication" },
  { to: "/comptes-rendus", label: "Comptes rendus", icon: FileText },
];

/** Menu selon le rôle : direction ou collaborateur, limité aux activités autorisées. */
export function menuFor(me: Pick<Profile, "is_admin" | "modules">): Entry[] {
  if (me.is_admin)
    return [
      { to: "/tableau-de-bord", label: "Tableau de bord", icon: LayoutDashboard },
      { to: "/equipe", label: "Équipe", icon: Users },
      { to: "/missions", label: "Missions", icon: ListChecks },
      { to: "/planning", label: "Planning", icon: CalendarDays },
      { to: "/validations", label: "Validations", icon: CheckCircle2 },
      { to: "/objectifs", label: "Objectifs", icon: Target },
      { to: "/messages", label: "Messagerie", icon: MessagesSquare },
      { label: "Activités", icon: Layers, children: ACTIVITIES },
      { label: "Achats et stocks", icon: ShoppingCart, children: [
        { to: "/materiel", label: "Demandes de matériel", icon: Package },
        { to: "/commandes", label: "Commandes et stocks", icon: Boxes },
      ] },
      { to: "/statistiques", label: "Statistiques", icon: BarChart3 },
      { to: "/parametres", label: "Paramètres", icon: Settings },
    ];
  const allowed = (i: Item) => !i.module || me.modules.includes(i.module);
  return [
    { to: "/tableau-de-bord", label: "Accueil", icon: Home },
    { to: "/missions", label: "Mes missions", icon: ListChecks },
    { to: "/planning", label: "Mon planning", icon: CalendarDays },
    { to: "/objectifs", label: "Mes objectifs", icon: Target },
    { to: "/materiel", label: "Mes demandes", icon: Package },
    { label: "Mes activités", icon: Layers, children: [...ACTIVITIES, { to: "/commandes" as const, label: "Stocks", icon: Boxes, module: "stocks" }].filter(allowed) },
    { to: "/messages", label: "Messagerie", icon: MessagesSquare },
    { to: "/notifications", label: "Notifications", icon: Bell },
  ];
}

function useCounts() {
  const { db, me } = useData();
  return {
    unread: db.notifications.filter((n) => n.user_id === me.id && !n.read).length,
    pending:
      db.missions.filter((m) => m.status === "en_attente" && m.assignee_id !== me.id && m.submitted_by !== me.id).length +
      db.material_requests.filter((r) => r.status === "en_attente").length,
  };
}

const itemClass = "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground";
const activeClass = "bg-sidebar-primary !text-sidebar-primary-foreground font-semibold shadow-sm hover:bg-sidebar-primary hover:!text-sidebar-primary-foreground";

function NavLink({ item, onNavigate }: { item: Item; onNavigate?: (() => void) | undefined }) {
  const { me } = useData();
  const { unread, pending } = useCounts();
  const count = item.to === "/notifications" ? unread : item.to === "/validations" && me.is_admin ? pending : 0;
  return (
    <Link to={item.to} onClick={onNavigate} className={itemClass} activeProps={{ className: activeClass }}>
      <item.icon className="size-4 shrink-0" />
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {count > 0 && <span className="rounded-full bg-st-red px-1.5 text-xs font-semibold text-destructive-foreground">{count}</span>}
    </Link>
  );
}

function NavGroup({ group, onNavigate }: { group: Group; onNavigate?: (() => void) | undefined }) {
  const path = useLocation({ select: (l) => l.pathname });
  const [open, setOpen] = useState(group.children.some((c) => path.startsWith(c.to)));
  if (group.children.length === 0) return null;
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={cn(itemClass, "w-full")}>
        <group.icon className="size-4 shrink-0" />
        <span className="min-w-0 flex-1 truncate text-left">{group.label}</span>
        <ChevronDown className={cn("size-4 shrink-0 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="ml-4 mt-0.5 flex flex-col gap-0.5 border-l border-sidebar-border pl-2">
          {group.children.map((c) => <NavLink key={c.to} item={c} onNavigate={onNavigate} />)}
        </div>
      )}
    </div>
  );
}

function NavList({ onNavigate }: { onNavigate?: (() => void) | undefined }) {
  const { me } = useData();
  return (
    <nav aria-label="Menu principal" className="flex flex-col gap-0.5">
      {menuFor(me).map((e) => ("children" in e ? <NavGroup key={e.label} group={e} onNavigate={onNavigate} /> : <NavLink key={e.to} item={e} onNavigate={onNavigate} />))}
    </nav>
  );
}

function UserBox({ children, onNavigate }: { children?: ReactNode; onNavigate?: (() => void) | undefined }) {
  const { me } = useData();
  return (
    <div className="mt-auto border-t border-sidebar-border pt-4">
      <Link to="/parametres" onClick={onNavigate} className="flex items-center gap-3 rounded-xl p-1 hover:bg-sidebar-accent" aria-label="Mon compte">
        <Avatar name={me.first_name} className="bg-card" />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-sidebar-foreground">{me.first_name}</p>
          <p className="truncate text-xs text-sidebar-foreground/70">{me.job_title || "Mon compte"}</p>
        </div>
      </Link>
      {children}
    </div>
  );
}

/** Barre du bas sur téléphone : les cinq raccourcis du quotidien. */
function BottomNav() {
  const { me } = useData();
  const { unread, pending } = useCounts();
  const items: (Item & { count?: number })[] = [
    { to: "/tableau-de-bord", label: "Accueil", icon: Home },
    { to: "/missions", label: "Missions", icon: ListChecks },
    { to: "/planning", label: "Planning", icon: CalendarDays },
    me.is_admin ? { to: "/validations", label: "Validations", icon: CheckCircle2, count: pending } : { to: "/materiel", label: "Demandes", icon: Package },
    { to: "/notifications", label: "Notifications", icon: Bell, count: unread },
  ];
  return (
    <nav aria-label="Raccourcis" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden">
      {items.map((i) => (
        <Link key={i.to} to={i.to} className="relative flex flex-col items-center gap-0.5 px-1 py-2 text-[0.68rem] text-muted-foreground" activeProps={{ className: "!text-gold-dark font-bold" }}>
          <span className="relative">
            <i.icon className="size-5" />
            {!!i.count && <span className="absolute -right-2.5 -top-1.5 min-w-4 rounded-full bg-st-red px-1 text-center text-[0.6rem] font-semibold text-destructive-foreground">{i.count}</span>}
          </span>
          <span className="max-w-full truncate">{i.label}</span>
        </Link>
      ))}
    </nav>
  );
}

export function AppShell({ children, userSlot, banner }: { children: ReactNode; userSlot?: ReactNode; banner?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const { unread } = useCounts();
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[17rem_minmax(0,1fr)] print:block">
      <aside className="sticky top-0 hidden h-screen flex-col gap-5 overflow-y-auto border-r border-sidebar-border bg-sidebar p-4 lg:flex print:hidden">
        <img src={logo} alt="Maison Beaux Lieux" width={1196} height={938} fetchPriority="high" className="mx-auto h-28 w-auto" />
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
              <img src={logo} alt="Maison Beaux Lieux" width={1196} height={938} className="mx-auto h-24 w-auto" />
              <NavList onNavigate={() => setOpen(false)} />
              <UserBox onNavigate={() => setOpen(false)}>{userSlot}</UserBox>
            </SheetContent>
          </Sheet>
          <img src={mono} alt="" width={512} height={512} className="size-9 lg:hidden" />
          <p className="min-w-0 flex-1 truncate font-display text-lg font-medium lg:text-xl">Maison Beaux Lieux</p>
          <NewMissionButton compact />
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
        <main className="mx-auto w-full max-w-7xl px-4 pb-24 pt-6 lg:px-8 lg:py-8">{children}</main>
      </div>
      <BottomNav />
    </div>
  );
}

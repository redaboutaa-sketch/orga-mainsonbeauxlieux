import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Db, Profile, Row, TableName } from "./types";

export interface Store {
  db: Db;
  me: Profile;
  insert: <T extends TableName>(table: T, row: Omit<Row<T>, "id">) => Row<T>;
  update: <T extends TableName>(table: T, id: string, patch: Partial<Row<T>>) => void;
  remove: (table: TableName, id: string) => void;
  /** Action contrôlée par la base (mouvement de stock, réception de commande). */
  rpc: (fn: "stock_move" | "receive_order", args: Record<string, unknown>) => Promise<boolean>;
  reload: () => void;
}

interface Result {
  data: unknown;
  error: { message: string } | null;
}
// Les tables sont lues par leur nom : l'accès générique contourne le typage par table du client.
const api = supabase as unknown as {
  from: (table: string) => {
    select: (cols: string) => PromiseLike<Result>;
    insert: (row: unknown) => PromiseLike<Result>;
    update: (patch: unknown) => { eq: (col: string, v: string) => PromiseLike<Result> };
    delete: () => { eq: (col: string, v: string) => PromiseLike<Result> };
  };
  rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<Result>;
};

const TABLES: TableName[] = [
  "profiles", "poles", "missions", "objectives", "prospects", "contents", "material_requests", "orders", "stock_items",
  "stock_moves", "daily_reports", "notifications", "activity_log", "trainings", "bookings", "absences", "settings",
];

async function loadAll(): Promise<Db> {
  const [roles, ...tables] = await Promise.all([api.from("user_roles").select("user_id, role"), ...TABLES.map((t) => api.from(t).select("*"))]);
  const failed = [roles, ...tables].find((r) => r.error);
  if (failed?.error) throw new Error(failed.error.message);
  const admins = new Set(((roles.data ?? []) as { user_id: string; role: string }[]).filter((r) => r.role === "admin").map((r) => r.user_id));
  const db = Object.fromEntries(TABLES.map((t, i) => [t, (tables[i]?.data ?? []) as unknown[]])) as unknown as Db;
  db.profiles = db.profiles
    .map((p) => ({ ...p, email: "", is_admin: admins.has(p.id), weekly_hours: Number(p.weekly_hours), pole_ids: p.pole_ids ?? [] }))
    .sort((a, b) => Number(b.is_admin) - Number(a.is_admin) || a.first_name.localeCompare(b.first_name));
  db.stock_moves.sort((a, b) => b.at.localeCompare(a.at));
  return db;
}

/** Colonnes calculées côté application, absentes de la base. */
const strip = (table: TableName, row: Record<string, unknown>) => {
  if (table !== "profiles") return row;
  const { email: _e, is_admin: _a, ...rest } = row;
  void _e;
  void _a;
  return rest;
};

const Ctx = createContext<Store | null>(null);

export function DataProvider({ userId, fallback, children }: { userId: string; fallback: (state: "loading" | "inactive" | "error", retry: () => void) => ReactNode; children: ReactNode }) {
  const [db, setDb] = useState<Db | null>(null);
  const [failed, setFailed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reload = useCallback(() => {
    loadAll()
      .then((d) => {
        setDb(d);
        setFailed(false);
      })
      .catch((e: unknown) => {
        console.error(e);
        setFailed(true);
      });
  }, []);
  const reloadSoon = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(reload, 250);
  }, [reload]);

  useEffect(() => {
    reload();
    const every = setInterval(reload, 60_000);
    window.addEventListener("focus", reload);
    return () => {
      clearInterval(every);
      window.removeEventListener("focus", reload);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [reload]);

  const settle = useCallback(
    (p: PromiseLike<Result>) =>
      Promise.resolve(p).then(
        (r) => {
          if (r.error) toast.error(r.error.message);
          reloadSoon();
          return !r.error;
        },
        () => {
          toast.error("L'enregistrement a échoué. Vérifiez votre connexion.");
          reloadSoon();
          return false;
        },
      ),
    [reloadSoon],
  );

  const insert = useCallback(
    <T extends TableName>(table: T, row: Omit<Row<T>, "id">): Row<T> => {
      const full = { ...row, id: crypto.randomUUID() } as Row<T>;
      setDb((d) => (d ? ({ ...d, [table]: [full, ...d[table]] } as Db) : d));
      void settle(api.from(table).insert(strip(table, full as unknown as Record<string, unknown>)));
      return full;
    },
    [settle],
  );
  const update = useCallback(
    <T extends TableName>(table: T, id: string, patch: Partial<Row<T>>) => {
      setDb((d) => (d ? ({ ...d, [table]: (d[table] as Row<T>[]).map((r) => (r.id === id ? { ...r, ...patch } : r)) } as Db) : d));
      void settle(api.from(table).update(strip(table, patch as Record<string, unknown>)).eq("id", id));
    },
    [settle],
  );
  const remove = useCallback(
    (table: TableName, id: string) => {
      setDb((d) => (d ? ({ ...d, [table]: (d[table] as { id: string }[]).filter((r) => r.id !== id) } as Db) : d));
      void settle(api.from(table).delete().eq("id", id));
    },
    [settle],
  );
  const rpc = useCallback((fn: "stock_move" | "receive_order", args: Record<string, unknown>) => settle(api.rpc(fn, args)), [settle]);

  const me = db?.profiles.find((p) => p.id === userId);
  const value = useMemo<Store | null>(
    () => (db && me?.active ? { db, me, insert, update, remove, rpc, reload } : null),
    [db, me, insert, update, remove, rpc, reload],
  );

  if (!value) return <>{fallback(failed && !db ? "error" : !db ? "loading" : "inactive", reload)}</>;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useData doit être utilisé dans DataProvider");
  return s;
}
export function useName() {
  const { db } = useData();
  return (id: string | null) => db.profiles.find((p) => p.id === id)?.first_name ?? "—";
}

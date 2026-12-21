import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PendingAccess } from "@/components/pending-access";
import type { Attachment, Db, Profile, Row, TableName } from "./types";

export const BUCKET = "pieces-jointes";

export interface Store {
  db: Db;
  me: Profile;
  /** `ok` : message affiché seulement une fois l'enregistrement réellement réussi ; `after` : suite à exécuter ensuite. */
  insert: <T extends TableName>(table: T, row: Omit<Row<T>, "id">, ok?: string, after?: () => void) => Row<T>;
  update: <T extends TableName>(table: T, id: string, patch: Partial<Row<T>>, ok?: string) => void;
  remove: (table: TableName, id: string, ok?: string) => void;
  /** Envoie des fichiers dans l'espace sécurisé et les rattache à une mission. */
  upload: (missionId: string, files: File[]) => Promise<boolean>;
  removeFile: (a: Attachment) => void;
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
    select: (cols: string) => PromiseLike<Result> & { order: (col: string, o: { ascending: boolean }) => { limit: (n: number) => PromiseLike<Result> } };
    insert: (row: unknown) => PromiseLike<Result>;
    update: (patch: unknown) => { eq: (col: string, v: string) => PromiseLike<Result> };
    delete: () => { eq: (col: string, v: string) => PromiseLike<Result> };
  };
  rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<Result>;
};

const TABLES: TableName[] = [
  "profiles", "poles", "missions", "objectives", "prospects", "contents", "material_requests", "orders", "stock_items",
  "stock_moves", "daily_reports", "notifications", "activity_log", "trainings", "bookings", "absences", "settings",
  "mission_templates", "attachments", "messages",
];
/** Les discussions grandissent sans fin : seuls les messages récents sont chargés. */
const RECENT_MESSAGES = 500;

async function loadAll(): Promise<Db> {
  const [roles, ...tables] = await Promise.all([api.from("user_roles").select("user_id, role"), ...TABLES.map((t) => (t === "messages" ? api.from(t).select("*").order("at", { ascending: false }).limit(RECENT_MESSAGES) : api.from(t).select("*")))]);
  const failed = [roles, ...tables].find((r) => r.error);
  if (failed?.error) throw new Error(failed.error.message);
  const admins = new Set(((roles.data ?? []) as { user_id: string; role: string }[]).filter((r) => r.role === "admin").map((r) => r.user_id));
  const db = Object.fromEntries(TABLES.map((t, i) => [t, (tables[i]?.data ?? []) as unknown[]])) as unknown as Db;
  db.profiles = db.profiles
    .map((p) => ({ ...p, email: "", is_admin: admins.has(p.id), weekly_hours: Number(p.weekly_hours), pole_ids: p.pole_ids ?? [], modules: p.modules ?? [] }))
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
  const [pending, setPending] = useState<{ requested: boolean } | null>(null);
  const [failed, setFailed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reload = useCallback(() => {
    Promise.resolve(supabase.from("profiles").select("active, access_approved, access_requested_at").eq("id", userId).single())
      .then(async ({ data, error }) => {
        if (error) throw error;
        if (data.active && !data.access_approved) {
          setPending({ requested: !!data.access_requested_at });
          setDb(null);
          setFailed(false);
          return null;
        }
        setPending(null);
        return loadAll();
      })
      .then((d) => {
        setDb(d);
        setFailed(false);
      })
      .catch((e: unknown) => {
        console.error(e);
        setFailed(true);
      });
  }, [userId]);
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

  // Les nouveaux messages arrivent sans recharger la page.
  useEffect(() => {
    const channel = supabase
      .channel(`messages-${userId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, reloadSoon)
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, reloadSoon]);

  const settle = useCallback(
    (p: PromiseLike<Result>, ok?: string, after?: () => void) =>
      Promise.resolve(p).then(
        (r) => {
          if (r.error) toast.error(r.error.message);
          else {
            if (ok) toast.success(ok);
            after?.();
          }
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
    <T extends TableName>(table: T, row: Omit<Row<T>, "id">, ok?: string, after?: () => void): Row<T> => {
      const full = { ...row, id: crypto.randomUUID() } as Row<T>;
      setDb((d) => (d ? ({ ...d, [table]: [full, ...d[table]] } as Db) : d));
      void settle(api.from(table).insert(strip(table, full as unknown as Record<string, unknown>)), ok, after);
      return full;
    },
    [settle],
  );
  const update = useCallback(
    <T extends TableName>(table: T, id: string, patch: Partial<Row<T>>, ok?: string) => {
      setDb((d) => (d ? ({ ...d, [table]: (d[table] as Row<T>[]).map((r) => (r.id === id ? { ...r, ...patch } : r)) } as Db) : d));
      void settle(api.from(table).update(strip(table, patch as Record<string, unknown>)).eq("id", id), ok);
    },
    [settle],
  );
  const remove = useCallback(
    (table: TableName, id: string, ok?: string) => {
      setDb((d) => (d ? ({ ...d, [table]: (d[table] as { id: string }[]).filter((r) => r.id !== id) } as Db) : d));
      void settle(api.from(table).delete().eq("id", id), ok);
    },
    [settle],
  );
  const rpc = useCallback((fn: "stock_move" | "receive_order", args: Record<string, unknown>) => settle(api.rpc(fn, args)), [settle]);

  const upload = useCallback(
    async (missionId: string, files: File[]) => {
      let ok = true;
      for (const f of files) {
        const path = `missions/${missionId}/${crypto.randomUUID()}-${f.name.replace(/[^\w.-]+/g, "_")}`;
        const up = await supabase.storage.from(BUCKET).upload(path, f, f.type ? { contentType: f.type } : {});
        const saved = up.error ? null : await api.from("attachments").insert({ mission_id: missionId, path, name: f.name, mime: f.type, size: f.size, uploaded_by: userId });
        if (up.error || saved?.error) {
          console.error(up.error ?? saved?.error);
          toast.error(`Le fichier « ${f.name} » n'a pas pu être enregistré.`);
          ok = false;
        }
      }
      reloadSoon();
      return ok;
    },
    [reloadSoon, userId],
  );
  const removeFile = useCallback(
    (a: Attachment) => {
      void supabase.storage.from(BUCKET).remove([a.path]);
      remove("attachments", a.id, "Pièce jointe retirée");
    },
    [remove],
  );

  const me = db?.profiles.find((p) => p.id === userId);
  const value = useMemo<Store | null>(
    () => (db && me?.active ? { db, me, insert, update, remove, rpc, reload, upload, removeFile } : null),
    [db, me, insert, update, remove, rpc, reload, upload, removeFile],
  );

  if (pending) return <PendingAccess requested={pending.requested} refresh={reload} />;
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

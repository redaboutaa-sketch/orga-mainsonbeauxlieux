import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { buildSeed } from "./seed";
import type { Db, Profile, Row, TableName } from "./types";

export interface Store {
  db: Db;
  me: Profile;
  demo: boolean;
  setMeId: (id: string) => void;
  insert: <T extends TableName>(table: T, row: Omit<Row<T>, "id">) => Row<T>;
  update: <T extends TableName>(table: T, id: string, patch: Partial<Row<T>>) => void;
  remove: (table: TableName, id: string) => void;
}

const Ctx = createContext<Store | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<Db | null>(null);
  const [meId, setMeId] = useState("nasser");
  useEffect(() => setDb(buildSeed()), []);

  const insert = useCallback(<T extends TableName>(table: T, row: Omit<Row<T>, "id">): Row<T> => {
    const full = { ...row, id: crypto.randomUUID() } as Row<T>;
    setDb((d) => (d ? ({ ...d, [table]: [full, ...d[table]] } as Db) : d));
    return full;
  }, []);
  const update = useCallback(<T extends TableName>(table: T, id: string, patch: Partial<Row<T>>) => {
    setDb((d) =>
      d ? ({ ...d, [table]: (d[table] as Row<T>[]).map((r) => (r.id === id ? { ...r, ...patch } : r)) } as Db) : d,
    );
  }, []);
  const remove = useCallback((table: TableName, id: string) => {
    setDb((d) => (d ? ({ ...d, [table]: (d[table] as { id: string }[]).filter((r) => r.id !== id) } as Db) : d));
  }, []);

  const value = useMemo<Store | null>(() => {
    if (!db) return null;
    const me = db.profiles.find((p) => p.id === meId) ?? db.profiles[0];
    if (!me) return null;
    return { db, me, demo: true, setMeId, insert, update, remove };
  }, [db, meId, insert, update, remove]);

  if (!value)
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        Chargement…
      </div>
    );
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

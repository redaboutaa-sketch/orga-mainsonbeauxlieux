import { useEffect, useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { MISSION_STATUS, type Tone } from "@/lib/labels";
import { isLate, todayStr } from "@/lib/rules";
import type { Mission } from "@/lib/types";
import { cn } from "@/lib/utils";

const TONES: Record<Tone, string> = {
  gray: "bg-st-gray/12 text-st-gray",
  orange: "bg-st-orange/14 text-st-orange",
  blue: "bg-st-blue/12 text-st-blue",
  green: "bg-st-green/14 text-st-green",
  yellow: "bg-st-yellow/18 text-st-yellow",
  red: "bg-st-red/12 text-st-red",
  violet: "bg-st-violet/12 text-st-violet",
  brown: "bg-accent text-gold-dark",
};
const DOTS: Record<Tone, string> = {
  gray: "bg-st-gray",
  orange: "bg-st-orange",
  blue: "bg-st-blue",
  green: "bg-st-green",
  yellow: "bg-st-yellow",
  red: "bg-st-red",
  violet: "bg-st-violet",
  brown: "bg-gold",
};

export function Pill({ tone, children, dot = true }: { tone: Tone; children: ReactNode; dot?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium", TONES[tone])}>
      {dot && <span className={cn("size-1.5 rounded-full", DOTS[tone])} />}
      {children}
    </span>
  );
}
export function MissionBadge({ mission }: { mission: Pick<Mission, "status" | "due_date"> }) {
  const s = MISSION_STATUS[mission.status];
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <Pill tone={s.tone}>{s.label}</Pill>
      {isLate(mission, todayStr()) && (
        <span className="inline-flex items-center gap-1 rounded-full bg-st-red px-2 py-0.5 text-xs font-semibold text-destructive-foreground">
          <AlertTriangle className="size-3" /> En retard
        </span>
      )}
    </span>
  );
}
export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string | undefined; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-3xl font-medium sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2 print:hidden">{children}</div>}
    </div>
  );
}
export function Stat({ label, value, hint, icon: Icon, tone }: { label: string; value: ReactNode; hint?: string | undefined; icon?: LucideIcon | undefined; tone?: Tone | undefined }) {
  return (
    <div className="panel flex h-full flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-4 sm:p-5">
      {Icon && (
        <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-2xl", TONES[tone ?? "brown"])}>
          <Icon className="size-5" />
        </span>
      )}
      <div className="min-w-0">
        <p className="text-2xl font-bold leading-none tabular-nums sm:text-3xl">{value}</p>
        <p className="mt-1.5 text-sm font-medium leading-snug text-muted-foreground">{label}</p>
        {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
      </div>
    </div>
  );
}
export function Bar({ value, className }: { value: number; className?: string | undefined }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-secondary", className)} role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn("h-full rounded-full transition-all", v >= 100 ? "bg-st-green" : "bg-primary")} style={{ width: `${v}%` }} />
    </div>
  );
}
export function Panel({ title, action, children, className }: { title?: string | undefined; action?: ReactNode; children: ReactNode; className?: string | undefined }) {
  return (
    <section className={cn("panel p-5", className)}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="text-lg font-semibold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">{children}</p>;
}
export function Avatar({ name, className }: { name: string; className?: string | undefined }) {
  return (
    <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary font-display text-lg font-semibold text-gold-dark ring-1 ring-gold/30", className)}>
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
export function Select({ value, onChange, options, label, className }: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; label: string; className?: string | undefined }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={cn("field w-auto", className)}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export interface FieldDef {
  name: string;
  label: string;
  type?: "text" | "textarea" | "number" | "date" | "time" | "datetime-local" | "select" | "url" | "email" | "password";
  options?: { value: string; label: string }[];
  required?: boolean;
  wide?: boolean;
  placeholder?: string;
  /** Rangé dans « Options avancées », replié par défaut. */
  advanced?: boolean;
}
export type Getter = (key: string) => string;

export function FormDialog({ open, onOpenChange, title, description, fields, initial, submitLabel = "Enregistrer", onSubmit, children, top, advanced }: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description?: string | undefined;
  fields: FieldDef[];
  initial?: Record<string, string> | undefined;
  submitLabel?: string | undefined;
  onSubmit: (get: Getter) => boolean | void;
  children?: ReactNode;
  /** Contenu placé avant les champs. */
  top?: ReactNode;
  /** Contenu ajouté dans « Options avancées ». */
  advanced?: ReactNode;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  useEffect(() => {
    if (open) {
      setValues(initial ?? {});
      setError("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const get: Getter = (k) => values[k] ?? "";
  const main = fields.filter((f) => !f.advanced);
  const adv = fields.filter((f) => f.advanced);
  const renderField = (f: FieldDef) => {
            const id = `f-${f.name}`;
            const common = {
              id,
              value: get(f.name),
              placeholder: f.placeholder,
              onChange: (e: { target: { value: string } }) => setValues((v) => ({ ...v, [f.name]: e.target.value })),
              className: "field",
            };
            return (
              <div key={f.name} className={cn("grid gap-1.5", (f.wide || f.type === "textarea") && "sm:col-span-2")}>
                <label htmlFor={id} className="text-sm font-medium">
                  {f.label}
                  {f.required && " *"}
                </label>
                {f.type === "textarea" ? (
                  <textarea rows={3} {...common} />
                ) : f.type === "select" ? (
                  <select {...common}>
                    {!f.required && <option value="">—</option>}
                    {f.required && !get(f.name) && <option value="">Choisir…</option>}
                    {(f.options ?? []).map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input type={f.type ?? "text"} step={f.type === "number" ? "any" : undefined} min={f.type === "number" ? 0 : undefined} {...common} />
                )}
              </div>
            );
          };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-medium">{title}</DialogTitle>
          <DialogDescription>{description ?? "Les champs marqués d'un astérisque sont obligatoires."}</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            const missing = fields.find((f) => f.required && !get(f.name).trim());
            if (missing) return setError(`Le champ « ${missing.label} » est obligatoire.`);
            if (onSubmit(get) !== false) onOpenChange(false);
          }}
        >
          {top && <div className="sm:col-span-2">{top}</div>}
          {main.map(renderField)}
          {(adv.length > 0 || advanced) && (
            <details className="rounded-2xl border bg-muted/40 p-3 sm:col-span-2">
              <summary className="cursor-pointer text-sm font-semibold">Options avancées</summary>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                {adv.map(renderField)}
                {advanced && <div className="grid gap-4 sm:col-span-2">{advanced}</div>}
              </div>
            </details>
          )}
          {children && <div className="sm:col-span-2">{children}</div>}
          {error && <p className="text-sm font-medium text-destructive sm:col-span-2">{error}</p>}
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Annuler
            </Button>
            <Button type="submit">{submitLabel}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DataTable<T extends { id: string }>({ rows, cols, empty, onRow }: {
  rows: T[];
  cols: { h: string; c: (r: T) => ReactNode; right?: boolean }[];
  empty: string;
  onRow?: ((r: T) => void) | undefined;
}) {
  if (rows.length === 0) return <Empty>{empty}</Empty>;
  return (
    <div className="panel overflow-x-auto">
      <table className="w-full min-w-[40rem] text-sm">
        <thead>
          <tr className="border-b bg-muted/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
            {cols.map((c) => (
              <th key={c.h} scope="col" className={cn("px-4 py-3 font-medium", c.right && "text-right")}>
                {c.h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} onClick={onRow ? () => onRow(r) : undefined} className={cn("border-b last:border-0", onRow && "cursor-pointer hover:bg-muted/60")}>
              {cols.map((c) => (
                <td key={c.h} className={cn("px-4 py-3 align-top", c.right && "text-right tabular-nums")}>
                  {c.c(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

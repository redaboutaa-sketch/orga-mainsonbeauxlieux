export function pageHead(title: string, description: string) {
  const full = `${title} — Maison Beaux Lieux`;
  return {
    meta: [
      { title: full },
      { name: "description", content: description },
      { property: "og:title", content: full },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  };
}
export function searchOf<K extends string>(...keys: K[]) {
  return (s: Record<string, unknown>): { [P in K]?: string | undefined } => {
    const out: { [P in K]?: string | undefined } = {};
    for (const k of keys) {
      const v = s[k];
      if (typeof v === "string" && v) out[k] = v;
      else if (typeof v === "number") out[k] = String(v);
    }
    return out;
  };
}

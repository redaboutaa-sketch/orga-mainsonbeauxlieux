/** Adresse publique de l'application : la seule que les invités peuvent ouvrir sans compte Lovable. */
export const PUBLIC_ORIGIN = "https://beaux-lieux-mission-studio.lovable.app";

/** Les liens envoyés par e-mail doivent mener au site publié, jamais à un aperçu (réservé à l'équipe du projet). */
export function linkOrigin(origin: string | null | undefined) {
  if (!origin) return PUBLIC_ORIGIN;
  let host: string;
  try { host = new URL(origin).hostname; } catch { return PUBLIC_ORIGIN; }
  const preview = /(^|\.)(id-)?preview--/.test(host) || /lovableproject(-dev)?\.com$/.test(host) || host === "localhost" || host === "127.0.0.1";
  return preview ? PUBLIC_ORIGIN : new URL(origin).origin;
}

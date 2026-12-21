import type { Profile } from "./types";
type Access = Pick<Profile, "active" | "access_approved" | "access_requested_at">;
export function canApproveAccess(admin: Pick<Profile, "is_admin" | "active" | "access_approved">, member: Access) {
  return admin.is_admin && admin.active && admin.access_approved && member.active && !member.access_approved && !!member.access_requested_at;
}
/** Invitation restée sans suite : la personne n'a pas encore choisi son mot de passe. */
export function canResendInvite(member: Access) {
  return member.active && !member.access_approved && !member.access_requested_at;
}
export function memberAccessLabel(member: Access) {
  if (!member.active) return "Compte désactivé";
  if (member.access_approved) return "Compte actif";
  return member.access_requested_at ? "Demande à valider" : "Invitation envoyée, mot de passe pas encore choisi";
}

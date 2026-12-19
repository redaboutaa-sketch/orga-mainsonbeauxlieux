import { describe, expect, it } from "vitest";
import { canApproveAccess, memberAccessLabel } from "@/lib/member-access";
const admin = { is_admin: true, active: true, access_approved: true };
const invited = { active: true, access_approved: false, access_requested_at: null };
const pending = { ...invited, access_requested_at: "2026-12-19T11:00:00Z" };
describe("Validation des invités", () => {
  it("attend la demande de l’invité avant de proposer la validation", () => {
    expect(canApproveAccess(admin, invited)).toBe(false);
    expect(canApproveAccess(admin, pending)).toBe(true);
  });
  it("réserve la validation aux administrateurs déjà autorisés", () => {
    expect(canApproveAccess({ ...admin, is_admin: false }, pending)).toBe(false);
    expect(canApproveAccess({ ...admin, access_approved: false }, pending)).toBe(false);
  });
  it("ne valide ni un compte désactivé ni un compte déjà validé", () => {
    expect(canApproveAccess(admin, { ...pending, active: false })).toBe(false);
    expect(canApproveAccess(admin, { ...pending, access_approved: true })).toBe(false);
  });
  it("distingue invitation, demande et accès actif", () => {
    expect(memberAccessLabel(invited)).toBe("Invitation envoyée");
    expect(memberAccessLabel(pending)).toBe("Demande à valider");
    expect(memberAccessLabel({ ...pending, access_approved: true })).toBe("Compte actif");
  });
});

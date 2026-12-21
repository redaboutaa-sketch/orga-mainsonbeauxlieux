import { describe, expect, it } from "vitest";
import { linkOrigin, PUBLIC_ORIGIN } from "@/lib/app-url";
describe("Adresse des liens envoyés par e-mail", () => {
  it("renvoie vers le site publié quand l’invitation part d’un aperçu", () => {
    expect(linkOrigin("https://preview--beaux-lieux-mission-studio.lovable.app")).toBe(PUBLIC_ORIGIN);
    expect(linkOrigin("https://id-preview--b60f188c-304d-42f0-b5ec-7eedcfca5f9c.lovable.app")).toBe(PUBLIC_ORIGIN);
    expect(linkOrigin("https://b60f188c-304d-42f0-b5ec-7eedcfca5f9c.lovableproject.com")).toBe(PUBLIC_ORIGIN);
    expect(linkOrigin("http://localhost:8080")).toBe(PUBLIC_ORIGIN);
    expect(linkOrigin(undefined)).toBe(PUBLIC_ORIGIN);
  });
  it("garde le site publié ou un nom de domaine propre", () => {
    expect(linkOrigin(PUBLIC_ORIGIN)).toBe(PUBLIC_ORIGIN);
    expect(linkOrigin("https://app.maisonbeauxlieux.com")).toBe("https://app.maisonbeauxlieux.com");
  });
});

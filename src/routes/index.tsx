import { createFileRoute, redirect } from "@tanstack/react-router";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/")({
  head: () => pageHead("Gestion interne", "Outil de gestion interne de Maison Beaux Lieux : missions, plannings, validations et objectifs."),
  beforeLoad: () => {
    throw redirect({ to: "/tableau-de-bord" });
  },
});

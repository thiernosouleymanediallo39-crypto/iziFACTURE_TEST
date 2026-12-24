import { describe, expect, it } from "vitest";
import {
  normalizeSearchText,
  rankBySearch,
  scorePrimaryField,
  scoreSecondaryField,
} from "@/lib/search-rank";

describe("search-rank", () => {
  it("normalise les accents et la casse", () => {
    expect(normalizeSearchText("  Électricité Sénégal  ")).toBe(
      "electricite senegal"
    );
  });

  it("privilégie exclusivement les noms commençant par l'initiale sur une recherche à 1 lettre", () => {
    const clients = [
      { name: "Kaawou Fallou" },
      { name: "Alpha Diallo" },
      { name: "Amina Ndiaye" },
      { name: "Mamadou Ba" },
    ];

    const ranked = rankBySearch(clients, "A", (c, q) =>
      scorePrimaryField(c.name, q)
    );

    expect(ranked.map((c) => c.name)).toEqual(["Alpha Diallo", "Amina Ndiaye"]);
  });

  it("classe les correspondances exactes et préfixes avant les sous-chaînes", () => {
    const items = [
      { name: "Super Riz Brisé" },
      { name: "Riz parfumé" },
      { name: "Riz" },
    ];

    const ranked = rankBySearch(items, "riz", (item, q) =>
      scorePrimaryField(item.name, q)
    );

    expect(ranked.map((i) => i.name)).toEqual([
      "Riz",
      "Riz parfumé",
      "Super Riz Brisé",
    ]);
  });

  it("ignore les champs secondaires sur une seule lettre pour éviter le bruit", () => {
    expect(scoreSecondaryField("falou@izifacture.sn", "a")).toBe(0);
    expect(scoreSecondaryField("falou@izifacture.sn", "fal")).toBeGreaterThan(0);
  });
});

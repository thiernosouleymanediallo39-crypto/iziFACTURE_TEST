import { describe, expect, it } from "vitest";
import { getGreeting } from "@/lib/greeting";

describe("Salutation du tableau de bord", () => {
  it("affiche le nom propre à chaque utilisateur", () => {
    expect(getGreeting("Awa Ndiaye")).toBe("Assalamu alaikum Awa Ndiaye");
    expect(getGreeting(" Moussa Fall ")).toBe("Assalamu alaikum Moussa Fall");
  });

  it("affiche la salutation seule si le nom est vide", () => {
    expect(getGreeting("")).toBe("Assalamu alaikum");
    expect(getGreeting("   ")).toBe("Assalamu alaikum");
  });
});

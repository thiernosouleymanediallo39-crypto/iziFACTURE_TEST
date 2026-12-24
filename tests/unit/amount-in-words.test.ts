import { describe, expect, it } from "vitest";
import { montantEnLettres } from "@/lib/amount-in-words";

describe("montantEnLettres", () => {
  it("orthographie correctement les nombres clés du français en FCFA", () => {
    expect(montantEnLettres(0, "XOF")).toBe("zéro franc CFA");
    expect(montantEnLettres(1, "XOF")).toBe("un franc CFA");
    expect(montantEnLettres(21, "XOF")).toBe("vingt et un francs CFA");
    expect(montantEnLettres(71, "XOF")).toBe("soixante et onze francs CFA");
    expect(montantEnLettres(80, "XOF")).toBe("quatre-vingts francs CFA");
    expect(montantEnLettres(81, "XOF")).toBe("quatre-vingt-un francs CFA");
    expect(montantEnLettres(200, "XOF")).toBe("deux cents francs CFA");
    expect(montantEnLettres(201, "XOF")).toBe("deux cent un francs CFA");
    expect(montantEnLettres(1_000, "XOF")).toBe("mille francs CFA");
    expect(montantEnLettres(80_000, "XOF")).toBe("quatre-vingt mille francs CFA");
    expect(montantEnLettres(200_000, "XOF")).toBe("deux cent mille francs CFA");
    expect(montantEnLettres(1_250_000, "XOF")).toBe(
      "un million deux cent cinquante mille francs CFA"
    );
  });

  it("adapte automatiquement le libellé aux devises mondiales", () => {
    expect(montantEnLettres(100_000, "GNF")).toBe("cent mille francs guinéens");
    expect(montantEnLettres(5_000, "GMD")).toBe("cinq mille dalasis gambiens");
    expect(montantEnLettres(250, "EUR")).toBe("deux cent cinquante euros");
    expect(montantEnLettres(1_000, "USD")).toBe("mille dollars américains");
  });
});

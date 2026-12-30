// Vérifie la clé et le produit Maketou, sans aucun paiement : npm run maketou:check
import { existsSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const key = process.env.MAKETOU_API_KEY?.trim();
const productId = process.env.MAKETOU_PRODUCT_ID?.trim();

const stop = (message) => {
  console.error(`✗ ${message}`);
  process.exit(1);
};

const missing = [
  "MAKETOU_API_KEY",
  "MAKETOU_PRODUCT_ID",
  "SUPABASE_SECRET_KEY",
  "CRON_SECRET",
].filter((name) => !process.env[name]?.trim());
if (missing.length) stop(`À remplir dans .env.local : ${missing.join(", ")}`);

async function probe(email, customerPrice) {
  const res = await fetch(
    "https://api.maketou.net/api/v1/stores/cart/checkout",
    {
      method: "POST",
      signal: AbortSignal.timeout(15_000),
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        productDocumentId: productId,
        email,
        firstName: "Test",
        lastName: "-",
        customerPrice,
      }),
    }
  );
  return { status: res.status, body: await res.json().catch(() => ({})) };
}

try {
  // Un e-mail invalide fait échouer la demande avant toute création de panier.
  const auth = await probe("invalide", 1000);
  if (auth.status === 401 || auth.status === 403) stop("Clé API refusée.");
  if (auth.status !== 422) stop(`Réponse inattendue (${auth.status}).`);
  console.log("✓ Clé API acceptée");

  // Un prix de 1 FCFA doit être refusé par un produit « Prix libre ».
  const product = await probe("test@example.com", 1);
  if (product.body?.code === "INVALID_PRODUCT") {
    stop("Produit introuvable ou non publié : vérifiez MAKETOU_PRODUCT_ID.");
  }
  if (product.status === 201) {
    stop(
      "Le produit accepte 1 FCFA ou n'est pas en « Prix libre » : choisissez « Prix libre » avec un minimum de 1 000 FCFA."
    );
  }
  if (product.body?.code !== "CUSTOMER_PRICE_BELOW_MINIMUM") {
    stop(`Réponse inattendue pour le produit (${product.status}).`);
  }
  console.log("✓ Produit publié en « Prix libre » avec un prix minimum");
} catch (error) {
  stop(`Maketou est injoignable (${error.name}).`);
}

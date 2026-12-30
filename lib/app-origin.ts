import "server-only";
import { headers } from "next/headers";

export async function resolveAppOrigin(): Promise<string> {
  // Privilégie l'hôte réel de la requête (évite un décalage avec NEXT_PUBLIC_APP_URL sur Vercel)
  const headerStore = await headers();
  const host =
    headerStore.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    headerStore.get("host")?.trim();

  if (host) {
    const proto =
      headerStore.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
      (host.startsWith("localhost") || host.startsWith("127.0.0.1")
        ? "http"
        : "https");
    return `${proto}://${host}`;
  }

  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }

  return "http://localhost:3000";
}

/**
 * Adresse à envoyer à un client. En production, toujours le domaine officiel :
 * les adresses propres à un déploiement Vercel demandent un compte Vercel.
 */
export async function resolvePublicOrigin(): Promise<string> {
  const domain = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  return process.env.VERCEL_ENV === "production" && domain
    ? `https://${domain}`
    : resolveAppOrigin();
}

import { resolve4, resolve6, resolveMx } from "node:dns/promises";

export interface DomainMailCheckResult {
  deliverable: boolean;
  reason?: string;
}

const DNS_TIMEOUT_MS = 3500;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(Object.assign(new Error("DNS_TIMEOUT"), { code: "ETIMEOUT" }));
    }, ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function getDnsErrorCode(err: unknown): string {
  if (err && typeof err === "object" && "code" in err) {
    return String((err as { code?: unknown }).code ?? "");
  }
  return "";
}

/**
 * Vérifie côté serveur (DNS MX, puis repli A/AAAA selon RFC 5321) que le domaine
 * d'une adresse email existe réellement et peut recevoir des courriels.
 * En cas d'erreur réseau transitoire / timeout DNS, on laisse passer (fail-open)
 * pour ne pas bloquer un utilisateur légitime.
 */
export async function verifyEmailDomainCanReceiveMail(
  email: string
): Promise<DomainMailCheckResult> {
  const atIndex = email.lastIndexOf("@");
  if (atIndex <= 0 || atIndex === email.length - 1) {
    return {
      deliverable: false,
      reason: "Adresse email invalide.",
    };
  }

  const domain = email.slice(atIndex + 1).trim().toLowerCase();
  if (!domain || !domain.includes(".") || domain.endsWith(".")) {
    return {
      deliverable: false,
      reason: "Le domaine de cette adresse email est invalide.",
    };
  }

  try {
    const mxRecords = await withTimeout(resolveMx(domain), DNS_TIMEOUT_MS);
    const hasValidMx = mxRecords.some(
      (record) => record.exchange && record.exchange.trim() !== ""
    );
    if (hasValidMx) {
      return { deliverable: true };
    }
    return {
      deliverable: false,
      reason: `Le domaine « ${domain} » ne dispose pas de serveur mail actif.`,
    };
  } catch (err) {
    const code = getDnsErrorCode(err);

    // Domaine inexistant
    if (code === "ENOTFOUND" || code === "NXDOMAIN") {
      return {
        deliverable: false,
        reason: `Le domaine « ${domain} » n'existe pas. Vérifiez l'orthographe de votre email.`,
      };
    }

    // Pas d'enregistrement MX explicite : repli RFC 5321 sur A / AAAA
    if (code === "ENODATA" || code === "NODATA") {
      try {
        const aRecords = await withTimeout(resolve4(domain), DNS_TIMEOUT_MS);
        if (aRecords.length > 0) return { deliverable: true };
      } catch {
        // Essaie IPv6
      }
      try {
        const aaaaRecords = await withTimeout(resolve6(domain), DNS_TIMEOUT_MS);
        if (aaaaRecords.length > 0) return { deliverable: true };
      } catch {
        // Aucun enregistrement mail/hôte
      }
      return {
        deliverable: false,
        reason: `Le domaine « ${domain} » ne peut pas recevoir d'emails.`,
      };
    }

    // Timeout ou indisponibilité DNS temporaire : fail-open
    return { deliverable: true };
  }
}

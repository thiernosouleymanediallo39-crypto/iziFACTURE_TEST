import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Maketou refuse localhost : les achats se testent sur http://localtest.me:3000
  allowedDevOrigins: ["localtest.me"],
  // PDF de facture envoyé par shareInvoicePdfAction (1 Mo par défaut)
  experimental: { serverActions: { bodySizeLimit: "4.5mb" } },
  serverExternalPackages: ["@react-pdf/renderer"],
};

export default nextConfig;

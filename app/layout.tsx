import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "IziFacture — Facturation simple en FCFA",
    template: "%s · IziFacture",
  },
  description:
    "Faites vos factures sur votre téléphone, envoyez-les par WhatsApp et sachez toujours qui vous doit de l'argent. Vos 5 premières factures sont offertes.",
  openGraph: {
    type: "website",
    locale: "fr_FR",
    siteName: "IziFacture",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" className={inter.variable}>
      <body className="min-h-screen bg-[#FAFAFA] text-[#111827] antialiased">
        {children}
      </body>
    </html>
  );
}

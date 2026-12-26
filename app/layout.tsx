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
    "Logiciel de facturation SaaS conçu pour les entrepreneurs africains de la zone FCFA (UEMOA / CEMAC).",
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

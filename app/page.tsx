import { LandingPage } from "@/components/landing/landing-page";

// Les utilisateurs connectés sont redirigés vers /dashboard par proxy.ts.
export default function HomePage() {
  return <LandingPage />;
}

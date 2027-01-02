import Image from "next/image";
import Link from "next/link";
import { Caveat } from "next/font/google";
import { Check } from "lucide-react";
import { BrandLogo } from "@/components/ui/logo";
import {
  CREDIT_PACKS,
  CREDIT_PACK_CURRENCY,
  INVOICE_CREDIT_COST,
  SUBSCRIPTION_PLANS,
  WELCOME_CREDITS,
} from "@/lib/credits";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import acompteImage from "./images/acompte.webp";
import factureImage from "./images/facture.webp";
import tableauDeBordImage from "./images/tableau-de-bord.webp";
import whatsappImage from "./images/envoi-whatsapp.webp";

const handwriting = Caveat({ subsets: ["latin"], weight: "500" });

const FREE_INVOICES = Math.floor(WELCOME_CREDITS / INVOICE_CREDIT_COST);

const NOTEBOOK_LINES = [
  { before: "Fatou, 2 robes", amount: "90 000" },
  { before: "Ibrahima", struck: "60 000", amount: "45 000 ?" },
  { before: "Hôtel, acompte", amount: "???" },
  { before: "Mme Sow, reste", amount: "25 000 ?" },
  { before: "Total mois", struck: "480 000", amount: "?" },
];

const PROBLEMS = [
  {
    slug: "modou-detail",
    shop: "Modou, boutiquier au détail",
    quote: "« Mais je t'ai déjà payé ! »",
    text: "Le client en est sûr, vous aussi. Sans trace écrite, c'est souvent vous qui laissez tomber.",
  },
  {
    slug: "fatou-gros",
    shop: "Fatou, grossiste",
    quote: "« Envoyez-nous votre facture. »",
    text: "Un gros client veut commander. Une photo de papier écrit à la main ne le rassure pas.",
  },
  {
    slug: "ousmane-detail-et-gros",
    shop: "Ousmane, détail et gros",
    quote: "« Où est passé l'argent ? »",
    text: "Une partie est dans le cahier, une autre dans Wave, le reste dans votre tête.",
  },
];

const FEATURES = [
  {
    title: "Une vraie facture, à votre nom",
    text: "Choisissez le client, le produit et la quantité. Le total et la TVA se calculent tout seuls. Ajoutez votre logo, et votre NINEA si vous en avez un.",
    image: factureImage,
    alt: "Facture de 531 000 FCFA au nom de la boutique Awa Couture",
  },
  {
    title: "Envoyée par WhatsApp",
    text: "Le message est déjà écrit, avec le lien de la facture en PDF. Votre client l'ouvre sans créer de compte.",
    image: whatsappImage,
    alt: "Fenêtre d'envoi d'une facture PDF par WhatsApp",
  },
  {
    title: "Chaque acompte est noté",
    text: "Écrivez le montant reçu et le moyen de paiement. Le reste à payer se met à jour, et les retards s'affichent en rouge.",
    image: acompteImage,
    alt: "Enregistrement d'un acompte de 265 500 FCFA payé par Wave",
  },
];

const STEPS = [
  {
    title: "Créez votre compte",
    text: "Votre nom, votre e-mail et un mot de passe. Touchez ensuite le lien reçu par e-mail.",
  },
  {
    title: "Présentez votre boutique",
    text: "Dans Paramètres, écrivez son nom, votre téléphone et vos numéros de paiement.",
  },
  {
    title: "Faites votre première facture",
    text: "Ajoutez un client, écrivez ce qu'il achète, puis envoyez.",
  },
];

const QUESTIONS = [
  {
    question: "Faut-il un NINEA pour s'inscrire ?",
    answer:
      "Non. Si vous en avez un, il s'affiche sur vos factures. Sinon, laissez la case vide.",
  },
  {
    question: "Faut-il un ordinateur ?",
    answer: "Non. Tout se fait depuis le navigateur de votre téléphone.",
  },
  {
    question: "Mon client doit-il s'inscrire aussi ?",
    answer: "Non. Il touche le lien que vous lui envoyez et la facture s'ouvre.",
  },
  {
    question: "Que se passe-t-il après les factures offertes ?",
    answer:
      "Vous achetez des crédits ou un abonnement quand vous en avez besoin. Rien n'est prélevé automatiquement.",
  },
];

function SignupLink({
  inverted = false,
  className,
}: {
  inverted?: boolean;
  className?: string;
}) {
  return (
    <Link
      href="/signup"
      className={cn(
        "inline-flex h-13 items-center justify-center rounded-xl px-6 text-[16px] font-semibold whitespace-nowrap transition-colors duration-150",
        inverted
          ? "bg-white text-[#111111] hover:bg-[#E7F3EB] focus-visible:outline-white"
          : "bg-[#111111] text-white hover:bg-[#27272A]",
        className
      )}
    >
      Créer mon compte gratuit
    </Link>
  );
}

function Notebook() {
  return (
    <div
      aria-hidden="true"
      className={cn(
        handwriting.className,
        "w-[312px] -rotate-3 rounded-r-2xl rounded-l-md bg-[#FFFDF4] py-3 pr-4 pl-12 text-[25px] leading-[44px] text-[#23407F] shadow-[0_16px_40px_rgba(17,24,39,0.14)] sm:w-[352px] sm:text-[28px]"
      )}
      style={{
        backgroundImage:
          "linear-gradient(90deg, transparent 36px, #E99A9A 36px, #E99A9A 37.5px, transparent 37.5px), repeating-linear-gradient(transparent 0 42.5px, #C5D7E8 42.5px 44px)",
        backgroundPosition: "0 0, 0 8px",
      }}
    >
      {NOTEBOOK_LINES.map((line) => (
        <p key={line.before} className="whitespace-nowrap">
          {line.before} : {line.struck && <s>{line.struck}</s>} {line.amount}
        </p>
      ))}
    </div>
  );
}

const SECTION = "mx-auto w-full max-w-[1080px] px-5 sm:px-8";
const HEADING =
  "text-[30px] leading-[1.12] font-bold tracking-[-0.03em] text-balance sm:text-[40px]";

export function LandingPage() {
  return (
    <div className="bg-white">
      <header className={cn(SECTION, "flex h-16 items-center justify-between")}>
        <BrandLogo />
        <Link
          href="/login"
          className="inline-flex h-11 items-center rounded-lg px-3 text-[14.5px] font-medium text-[#111827] hover:bg-[#F3F4F6]"
        >
          Se connecter
        </Link>
      </header>

      <main>
        <section
          className={cn(
            SECTION,
            "grid items-center gap-12 pt-8 pb-16 md:grid-cols-[1.05fr_1fr] md:pt-14 md:pb-24"
          )}
        >
          <div>
            <h1 className="text-[40px] leading-[1.04] font-bold tracking-[-0.04em] text-balance sm:text-[56px]">
              Sachez toujours qui vous doit de l&apos;argent
            </h1>
            <p className="mt-5 max-w-[30em] text-[17.5px] leading-[1.55] text-[#4B5563]">
              Faites vos factures sur votre téléphone, envoyez-les par WhatsApp
              et notez chaque paiement. Le cahier peut se reposer.
            </p>
            <SignupLink className="mt-7 w-full sm:w-auto" />
            <p className="mt-3 text-[14.5px] text-[#4B5563]">
              Vos {FREE_INVOICES} premières factures sont offertes, sans carte
              bancaire.
            </p>
          </div>

          <div className="relative mx-auto h-[530px] w-full max-w-[420px] sm:h-[590px]">
            <div className="absolute top-2 left-0">
              <Notebook />
            </div>
            <div className="absolute right-0 bottom-0 h-[370px] w-[228px] overflow-hidden rounded-[34px] border-[7px] border-[#111111] bg-[#FAFAFA] shadow-[0_24px_60px_rgba(17,24,39,0.28)] sm:h-[430px] sm:w-[262px]">
              <Image
                src={tableauDeBordImage}
                alt="Tableau de bord : argent encaissé, factures en attente et factures en retard"
                sizes="262px"
                priority
                className="w-full"
              />
            </div>
          </div>
        </section>

        <section className="bg-[#17181C] py-16 text-white sm:py-24">
          <div className={SECTION}>
            <h2 className={HEADING}>Vous avez déjà entendu ça ?</h2>
            <p className="mt-4 max-w-[34em] text-[16.5px] leading-[1.6] text-[#D1D5DB]">
              Trois histoires fictives d&apos;une minute, inspirées du quotidien
              des boutiques au Sénégal.
            </p>
            <ul className="-mx-5 mt-10 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-4 scroll-px-5 sm:-mx-8 sm:px-8 sm:scroll-px-8 md:mx-0 md:grid md:grid-cols-3 md:gap-10 md:overflow-visible md:px-0 md:pb-0">
              {PROBLEMS.map((problem) => (
                <li
                  key={problem.slug}
                  className="w-[76%] max-w-[300px] shrink-0 snap-start md:w-auto md:max-w-none"
                >
                  <video
                    controls
                    playsInline
                    preload="none"
                    poster={`/histoires/${problem.slug}.jpg`}
                    src={`/histoires/${problem.slug}.mp4`}
                    aria-label={`Histoire de ${problem.shop}`}
                    className="aspect-[9/16] w-full rounded-2xl bg-black object-cover"
                  />
                  <p className="mt-5 text-[14.5px] text-[#D1D5DB]">
                    {problem.shop}
                  </p>
                  <p className="mt-1 text-[21px] leading-snug font-semibold tracking-[-0.02em] text-[#FFC53D]">
                    {problem.quote}
                  </p>
                  <p className="mt-2.5 text-[16px] leading-[1.6] text-[#D1D5DB]">
                    {problem.text}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className={cn(SECTION, "py-16 sm:py-24")}>
          <h2 className={HEADING}>Avec IziFacture, tout est écrit</h2>
          <div className="mt-12 space-y-16 sm:space-y-20">
            {FEATURES.map((feature, index) => (
              <div
                key={feature.title}
                className="grid items-center gap-7 md:grid-cols-2 md:gap-16"
              >
                <div className={cn(index % 2 === 1 && "md:order-2")}>
                  <h3 className="text-[24px] leading-tight font-bold tracking-[-0.025em] sm:text-[28px]">
                    {feature.title}
                  </h3>
                  <p className="mt-3 max-w-[32em] text-[16.5px] leading-[1.6] text-[#4B5563]">
                    {feature.text}
                  </p>
                </div>
                <div className="overflow-hidden rounded-3xl bg-[#E3F3E8] px-6 pt-6 sm:px-12 sm:pt-10">
                  <Image
                    src={feature.image}
                    alt={feature.alt}
                    sizes="(min-width: 768px) 400px, 85vw"
                    className="mx-auto w-full max-w-[380px] rounded-t-2xl shadow-[0_12px_36px_rgba(17,24,39,0.16)]"
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="border-t border-[#EAECF0] bg-[#FAFAFA] py-16 sm:py-24">
          <div className={SECTION}>
            <h2 className={HEADING}>Comment commencer</h2>
            <ol className="mt-10 grid gap-8 md:grid-cols-3 md:gap-10">
              {STEPS.map((step, index) => (
                <li key={step.title} className="flex gap-4 md:block">
                  <span
                    aria-hidden="true"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#111111] text-[17px] font-bold text-white"
                  >
                    {index + 1}
                  </span>
                  <div className="md:mt-4">
                    <h3 className="text-[18px] font-semibold tracking-[-0.015em]">
                      {step.title}
                    </h3>
                    <p className="mt-1.5 text-[16px] leading-[1.55] text-[#4B5563]">
                      {step.text}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className={cn(SECTION, "py-16 sm:py-24")}>
          <h2 className={HEADING}>Commencez gratuitement, payez si ça vous sert</h2>
          <p className="mt-4 max-w-[36em] text-[16.5px] leading-[1.6] text-[#4B5563]">
            À l&apos;inscription, vous recevez {WELCOME_CREDITS} crédits. Une
            facture envoyée coûte {INVOICE_CREDIT_COST} crédits, et les
            brouillons sont gratuits.
          </p>
          <div className="mt-10 grid gap-10 md:grid-cols-2 md:gap-16">
            <PriceList
              title="Crédits, à garder aussi longtemps que vous voulez"
              rows={CREDIT_PACKS.map((pack) => ({
                label: `${Math.floor(pack.credits / INVOICE_CREDIT_COST)} factures`,
                amount: pack.amount,
              }))}
            />
            <PriceList
              title="Abonnement, factures illimitées"
              rows={SUBSCRIPTION_PLANS.map((plan) => ({
                label: plan.days === 1 ? "1 jour" : `${plan.days} jours`,
                amount: plan.amount,
              }))}
            />
          </div>
          <p className="mt-6 flex items-start gap-2 text-[15px] text-[#4B5563]">
            <Check
              aria-hidden="true"
              className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#15803D]"
            />
            Aucun renouvellement automatique : vous payez seulement quand vous
            le décidez.
          </p>
        </section>

        <section className="border-t border-[#EAECF0] py-16 sm:py-24">
          <div className={SECTION}>
            <h2 className={HEADING}>Vos questions</h2>
            <dl className="mt-10 grid gap-x-16 gap-y-8 md:grid-cols-2">
              {QUESTIONS.map((item) => (
                <div key={item.question}>
                  <dt className="text-[17px] font-semibold tracking-[-0.01em]">
                    {item.question}
                  </dt>
                  <dd className="mt-1.5 text-[16px] leading-[1.6] text-[#4B5563]">
                    {item.answer}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="bg-[#0F5B2E] py-16 text-white sm:py-24">
          <div className={SECTION}>
            <h2 className="max-w-[15em] text-[34px] leading-[1.08] font-bold tracking-[-0.035em] text-balance sm:text-[48px]">
              Faites votre première facture aujourd&apos;hui
            </h2>
            <p className="mt-4 text-[17px] text-[#D5EBDD]">
              Les {FREE_INVOICES} premières sont offertes.
            </p>
            <SignupLink inverted className="mt-7 w-full sm:w-auto" />
          </div>
        </section>
      </main>

      <footer
        className={cn(
          SECTION,
          "flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-7 text-[14px] text-[#4B5563]"
        )}
      >
        <div>
          <p>IziFacture, la facturation simple en FCFA</p>
          <p className="mt-1 text-[13px]">
            Voix des vidéos : synthèse à partir du corpus SIWIS (
            <a
              href="https://creativecommons.org/licenses/by/4.0/deed.fr"
              className="underline"
            >
              CC BY 4.0
            </a>
            )
          </p>
        </div>
        <Link href="/login" className="py-2 hover:text-[#111827] hover:underline">
          Se connecter
        </Link>
      </footer>
    </div>
  );
}

function PriceList({
  title,
  rows,
}: {
  title: string;
  rows: { label: string; amount: number }[];
}) {
  return (
    <div>
      <h3 className="text-[17px] font-semibold tracking-[-0.01em]">{title}</h3>
      <ul className="mt-3 border-t border-[#D8DCE3]">
        {rows.map((row) => (
          <li
            key={row.label}
            className="flex items-baseline justify-between gap-4 border-b border-[#EAECF0] py-3.5 text-[16px]"
          >
            <span className="text-[#4B5563]">{row.label}</span>
            <span className="font-semibold whitespace-nowrap tabular-nums">
              {formatMoney(row.amount, CREDIT_PACK_CURRENCY)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

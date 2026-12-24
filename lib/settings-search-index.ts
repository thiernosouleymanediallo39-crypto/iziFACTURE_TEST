export type SettingsTabKey = "company" | "payments" | "invoicing";

export interface SettingsSearchEntry {
  id: string;
  title: string;
  description: string;
  tab: SettingsTabKey;
  tabLabel: string;
  targetId: string;
  keywords: string;
}

export const SETTINGS_JUMP_EVENT = "izifacture:settings-jump";

export interface SettingsJumpDetail {
  tab: SettingsTabKey;
  targetId: string;
}

export const SETTINGS_TAB_META: Record<
  SettingsTabKey,
  {
    label: string;
    placeholder: string;
    ariaLabel: string;
    emptyHint: string;
  }
> = {
  company: {
    label: "Entreprise",
    placeholder: "Rechercher dans Entreprise...",
    ariaLabel: "Rechercher dans les paramètres Entreprise",
    emptyHint:
      "Essayez : Logo, Raison sociale, Forme juridique, Email, Téléphone, Adresse, NINEA ou RCCM.",
  },
  payments: {
    label: "Wave / OM",
    placeholder: "Rechercher dans Wave / OM...",
    ariaLabel: "Rechercher dans les paramètres Wave et Orange Money",
    emptyHint:
      "Essayez : Wave, Orange Money, Free Money, MTN, Moov, Banque, RIB ou IBAN.",
  },
  invoicing: {
    label: "TVA & Facture",
    placeholder: "Rechercher dans TVA & Facture...",
    ariaLabel: "Rechercher dans les paramètres TVA et Facture",
    emptyHint:
      "Essayez : Devise, FCFA, TVA, Préfixe, Échéance ou Note de pied de facture.",
  },
};

export const SETTINGS_SEARCH_INDEX: SettingsSearchEntry[] = [
  // Onglet 1 : Entreprise
  {
    id: "set-logo",
    title: "Logo de l'entreprise",
    description:
      "Importer, glisser-déposer ou scanner votre logo pour les factures et PDF",
    tab: "company",
    tabLabel: "Entreprise",
    targetId: "section-company-logo",
    keywords: "logo image photo scanner camera importer marque png jpeg webp",
  },
  {
    id: "set-name",
    title: "Raison sociale / Nom commercial",
    description: "Nom de votre entreprise affiché en en-tête de vos factures",
    tab: "company",
    tabLabel: "Entreprise",
    targetId: "company-name",
    keywords: "nom entreprise societe raison sociale commercial marque",
  },
  {
    id: "set-legal",
    title: "Forme juridique",
    description: "SARL, SUARL, EI, SAS, SA, GIE...",
    tab: "company",
    tabLabel: "Entreprise",
    targetId: "company-legal",
    keywords: "forme juridique statut sarl suarl ei sas sa gie",
  },
  {
    id: "set-email",
    title: "Email professionnel",
    description: "Adresse email de contact affichée sur vos factures",
    tab: "company",
    tabLabel: "Entreprise",
    targetId: "company-email",
    keywords: "email mail courriel contact entreprise",
  },
  {
    id: "set-phone",
    title: "Téléphone de l'entreprise",
    description: "Numéro de téléphone professionnel (+221...)",
    tab: "company",
    tabLabel: "Entreprise",
    targetId: "company-phone",
    keywords: "telephone tel numero appel mobile contact",
  },
  {
    id: "set-address",
    title: "Adresse, ville & pays",
    description: "Localisation du siège affichée sur vos factures",
    tab: "company",
    tabLabel: "Entreprise",
    targetId: "company-address",
    keywords: "adresse rue quartier ville pays senegal dakar guinee gambie siege",
  },
  {
    id: "set-ninea",
    title: "NINEA & Identifiant fiscal",
    description: "Numéro NINEA, NCC, IFU, NIF ou NIU affiché sur vos factures",
    tab: "company",
    tabLabel: "Entreprise",
    targetId: "company-tax-id",
    keywords: "ninea fiscal impot taxe ifu ncc nif niu mentions legales",
  },
  {
    id: "set-rccm",
    title: "Numéro RCCM",
    description: "Registre du commerce et du crédit mobilier",
    tab: "company",
    tabLabel: "Entreprise",
    targetId: "company-rccm",
    keywords: "rccm registre commerce mentions legales",
  },

  // Onglet 2 : Wave / OM
  {
    id: "set-wave",
    title: "Numéro Wave",
    description:
      "Numéro d'encaissement Wave affiché sur vos factures et WhatsApp",
    tab: "payments",
    tabLabel: "Wave / OM",
    targetId: "pay-wave",
    keywords: "wave paiement mobile money encaissement numero",
  },
  {
    id: "set-om",
    title: "Numéro Orange Money",
    description:
      "Numéro Orange Money affiché sur vos factures et WhatsApp",
    tab: "payments",
    tabLabel: "Wave / OM",
    targetId: "pay-om",
    keywords: "orange money om paiement mobile money encaissement numero",
  },
  {
    id: "set-free",
    title: "Free Money / MTN / Moov",
    description: "Autre numéro Mobile Money (optionnel)",
    tab: "payments",
    tabLabel: "Wave / OM",
    targetId: "pay-free",
    keywords: "free money mtn moov mobile money paiement",
  },
  {
    id: "set-bank",
    title: "Banque / RIB / IBAN",
    description: "Coordonnées bancaires pour les virements",
    tab: "payments",
    tabLabel: "Wave / OM",
    targetId: "pay-bank",
    keywords: "banque rib iban virement compte bancaire cbao",
  },

  // Onglet 3 : TVA & Facture
  {
    id: "set-currency",
    title: "Devise de facturation",
    description:
      "Choisir parmi 155 devises mondiales (FCFA, GNF, GMD, EUR, USD...)",
    tab: "invoicing",
    tabLabel: "TVA & Facture",
    targetId: "section-inv-currency",
    keywords:
      "devise monnaie fcfa xof xaf gnf gmd franc guineen dalasi euro dollar usd eur",
  },
  {
    id: "set-prefix",
    title: "Préfixe des numéros de facture",
    description: "Personnaliser le préfixe de numérotation (FAC, INV...)",
    tab: "invoicing",
    tabLabel: "TVA & Facture",
    targetId: "inv-prefix",
    keywords: "prefixe numero numerotation fac inv facture",
  },
  {
    id: "set-tva",
    title: "Taux de TVA par défaut",
    description:
      "Définir la TVA par défaut (18 %, 0 % exonéré ou taux personnalisé)",
    tab: "invoicing",
    tabLabel: "TVA & Facture",
    targetId: "inv-tva",
    keywords: "tva taxe 18 0 pourcentage exonere taux",
  },
  {
    id: "set-terms",
    title: "Délai d'échéance par défaut",
    description: "Nombre de jours avant échéance (Comptant, 7, 15, 30 jours...)",
    tab: "invoicing",
    tabLabel: "TVA & Facture",
    targetId: "inv-terms",
    keywords: "echeance delai jours comptant reglement paiement",
  },
  {
    id: "set-notes",
    title: "Note par défaut en bas de facture",
    description: "Mention ou conditions affichées en pied de vos factures",
    tab: "invoicing",
    tabLabel: "TVA & Facture",
    targetId: "inv-default-notes",
    keywords: "note mention pied de page conditions bas de facture texte",
  },
];

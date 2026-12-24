export type HelpGuideKey = "invoice" | "client" | "payments" | "setup";

export interface HelpGuideStep {
  title: string;
  detail: string;
  actionHint?: string;
}

export interface HelpGuide {
  key: HelpGuideKey;
  tabLabel: string;
  title: string;
  subtitle: string;
  duration: string;
  ctaLabel: string;
  ctaHref: string;
  steps: HelpGuideStep[];
  exampleTitle: string;
  exampleLines: string[];
  proTip: string;
  keywords: string;
}

export interface HelpFaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
  keywords: string;
}

export const HELP_JUMP_EVENT = "izifacture:help-jump";

export interface HelpJumpDetail {
  guideKey?: HelpGuideKey;
  faqId?: string;
}

export const HELP_GUIDES: HelpGuide[] = [
  {
    key: "invoice",
    tabLabel: "Créer une facture",
    title: "Créer et envoyer une facture professionnelle en 1 minute",
    subtitle:
      "Suivez ces 5 étapes concrètes pour émettre une facture conforme avec calcul automatique, aperçu A4 et envoi PDF / WhatsApp.",
    duration: "~1 min",
    ctaLabel: "Créer une facture maintenant",
    ctaHref: "/invoices/new",
    steps: [
      {
        title: "Ouvrir le formulaire de création",
        detail:
          "Cliquez sur « Factures » dans le menu gauche puis sur le bouton noir « + Nouvelle facture ». Vous pouvez aussi lancer une facture directement depuis la fiche d'un client : il sera déjà pré-sélectionné.",
        actionHint: "Menu → Factures → + Nouvelle facture",
      },
      {
        title: "Sélectionner le client et vérifier les dates",
        detail:
          "Choisissez votre client dans la liste déroulante. La date d'émission (aujourd'hui) et la date d'échéance (selon votre délai par défaut) sont pré-remplies automatiquement.",
        actionHint: "Client * · Émission · Échéance",
      },
      {
        title: "Saisir vos produits avec la mémorisation intelligente",
        detail:
          "Tapez simplement la première lettre d'un produit déjà vendu : IziFacture vous le propose avec son dernier prix unitaire. Appuyez sur Entrée pour enchaîner sans effort : Produit → Quantité → Prix unitaire → Produit suivant.",
        actionHint: "Touche Entrée = passage rapide au champ suivant",
      },
      {
        title: "Ajouter une remise globale ou un acompte (optionnel)",
        detail:
          "Si vous accordez une remise, choisissez « % » ou votre devise dans « Remise globale (HT) » : elle est déduite avant la TVA. Si le client a déjà payé une avance, cochez « Le client a déjà versé un acompte » et indiquez le montant + moyen (Wave, Orange Money, Espèces).",
        actionHint: "Calcul HT, Remise, TVA et TTC en direct",
      },
      {
        title: "Enregistrer et partager en PDF ou WhatsApp",
        detail:
          "Vérifiez l'aperçu A4 (à droite sur ordinateur ou via « Aperçu » sur mobile), puis cliquez sur « Enregistrer » (ou « Brouillon » pour finir plus tard). Sur la fiche facture, cliquez sur « PDF » ou « WhatsApp » pour transmettre le document officiel au client.",
        actionHint: "Bouton Enregistrer → PDF / WhatsApp",
      },
    ],
    exampleTitle: "Exemple concret : vente avec remise et acompte",
    exampleLines: [
      "Client : Alpha Diallo · 10 sacs de riz × 15 000 FCFA = 150 000 FCFA HT",
      "Remise globale 10 % (-15 000 FCFA) → Base imposable 135 000 FCFA → TVA 18 % (+24 300 FCFA) → Total TTC : 159 300 FCFA",
      "Acompte de 80 000 FCFA reçu via Wave à la livraison → Statut automatique « Acompte · Livré », reste à payer : 79 300 FCFA.",
    ],
    proTip:
      "Pour refacturer un client récurrent sans tout retaper, ouvrez une ancienne facture et cliquez sur « Dupliquer » : une copie en brouillon à la date du jour est prête immédiatement.",
    keywords:
      "creer facture nouvelle facture ligne produit quantite prix tva remise apercu pdf enregistrer",
  },
  {
    key: "client",
    tabLabel: "Ajouter un client",
    title: "Créer, organiser et facturer vos clients sans doublon",
    subtitle:
      "Un répertoire propre garantit des factures conformes (nom, téléphone WhatsApp, email, adresse) et un suivi clair des soldes dus.",
    duration: "~30 sec",
    ctaLabel: "Ouvrir le répertoire Clients",
    ctaHref: "/clients",
    steps: [
      {
        title: "Ouvrir le formulaire d'ajout",
        detail:
          "Allez dans « Clients » puis cliquez sur « + Ajouter un client ». Sur mobile, une feuille de saisie glisse depuis le bas pour une frappe confortable à une main.",
        actionHint: "Menu → Clients → + Ajouter un client",
      },
      {
        title: "Choisir Particulier ou Entreprise",
        detail:
          "Sélectionnez « Particulier » pour un client individuel (ex. Amina Ndiaye) ou « Entreprise » pour une société (ex. TechDakar SARL) afin d'ajouter également le nom de votre interlocuteur principal.",
        actionHint: "Sélecteur Particulier / Entreprise",
      },
      {
        title: "Renseigner les coordonnées clés (téléphone international)",
        detail:
          "Saisissez le nom complet et le numéro avec l'indicatif pays (ex. +221 77 123 45 67) : ce numéro permet l'envoi WhatsApp en un clic. L'email et l'adresse apparaissent directement dans le bloc « Facturé à » du PDF.",
        actionHint: "Protection anti-doublon automatique sur nom et email",
      },
      {
        title: "Consulter la fiche client et facturer en 1 clic",
        detail:
          "Cliquez sur n'importe quel client dans la liste (ou tapez son initiale dans la barre de recherche du haut) pour voir son chiffre d'affaires, son solde restant dû, l'historique de toutes ses factures et le bouton « + Nouvelle facture » pré-rempli à son nom.",
        actionHint: "Fiche client → KPIs + Historique + Facturer",
      },
    ],
    exampleTitle: "Exemple concret : fiche client prête pour WhatsApp & PDF",
    exampleLines: [
      "Type : Entreprise · Nom : Teranga Logistique SARL · Contact : Moussa Ndiaye",
      "Téléphone : +221 77 450 22 10 (ouvre directement la conversation WhatsApp du client)",
      "Adresse : Zone Industrielle, Dakar, Sénégal · Email : compta@teranga.sn",
    ],
    proTip:
      "Si vous modifiez le téléphone ou l'adresse d'un client existant, cliquez sur l'icône crayon : ses informations sont mises à jour proprement dans tout votre répertoire.",
    keywords:
      "ajouter client creer client nouveau client particulier entreprise contact telephone adresse doublon fiche client",
  },
  {
    key: "payments",
    tabLabel: "Acomptes & WhatsApp",
    title: "Suivre les paiements partiels, livraisons et envois WhatsApp PDF",
    subtitle:
      "Gérez sereinement les clients qui paient en 2 ou 3 tranches et envoyez des justificatifs PDF propres à chaque étape.",
    duration: "~45 sec",
    ctaLabel: "Voir toutes les factures",
    ctaHref: "/invoices",
    steps: [
      {
        title: "Enregistrer un acompte ou un solde",
        detail:
          "Ouvrez la facture concernée puis cliquez sur « Acompte / Paiement ». Saisissez le montant reçu (ou cliquez sur « 50 % » / « Solder 100 % »), sélectionnez le mode (Wave, Orange Money, Free Money, Espèces, Virement, Chèque) et cochez si la commande est livrée.",
        actionHint: "Détail facture → Acompte / Paiement",
      },
      {
        title: "Laisser le statut et le tableau de bord se mettre à jour seuls",
        detail:
          "Dès l'enregistrement, la barre de progression d'encaissement avance, le reste à payer diminue et les cartes du Dashboard (Total Encaissé, Factures en Attente, En Retard) reflètent le montant exact au franc près.",
        actionHint: "Cliquez sur une carte du Dashboard pour voir ses factures",
      },
      {
        title: "Envoyer le PDF au client sur WhatsApp",
        detail:
          "Cliquez sur le bouton vert « WhatsApp » : IziFacture génère automatiquement le fichier PDF avec le récapitulatif des acomptes et du solde restant. Sur mobile, le partage natif joint directement le PDF ; sur ordinateur, le PDF se télécharge pendant que WhatsApp s'ouvre avec le message prêt.",
        actionHint: "Détail facture → WhatsApp → Partager / Télécharger PDF",
      },
      {
        title: "Exporter votre suivi pour la comptabilité (CSV)",
        detail:
          "Sur la page Factures, filtrez par statut si besoin puis cliquez sur « Exporter CSV » pour ouvrir votre journal de factures dans Microsoft Excel ou Google Sheets.",
        actionHint: "Factures → Exporter CSV (UTF-8 Excel)",
      },
    ],
    exampleTitle: "Exemple concret : client livré qui paie en 2 fois",
    exampleLines: [
      "Jour 1 — Facture de 100 000 FCFA livrée avec acompte de 50 000 FCFA (Wave) → Statut « Acompte · Livré », reste 50 000 FCFA.",
      "Jour 10 — Le client règle les 50 000 FCFA restants (Orange Money) → cliquez « Acompte / Paiement » → « Solder 100 % ».",
      "Résultat : la facture passe automatiquement en « Payé Livré » (100 % encaissé) et vous pouvez renvoyer le PDF acquitté sur WhatsApp.",
    ],
    proTip:
      "Si une facture a été créée par erreur sans aucun paiement, préférez « Annuler » plutôt que « Supprimer » pour garder un suivi propre : elle passe en gris barré et n'est plus comptée dans votre chiffre d'affaires.",
    keywords:
      "acompte paiement partiel solde livraison statut whatsapp pdf partager csv excel annuler",
  },
  {
    key: "setup",
    tabLabel: "Catalogue & Paramètres",
    title: "Configurer votre identité légale, logo, devises et catalogue",
    subtitle:
      "Paramétrez une seule fois vos informations d'entreprise : chaque nouvelle facture et chaque PDF seront automatiquement prêts.",
    duration: "~2 min",
    ctaLabel: "Ouvrir les Paramètres",
    ctaHref: "/settings",
    steps: [
      {
        title: "Importer ou scanner votre logo",
        detail:
          "Dans Paramètres → Entreprise, cliquez sur le cadre Logo, glissez-déposez votre fichier (PNG, JPEG ou WEBP) ou cliquez sur « Scanner / Photo » depuis votre téléphone. Le logo est optimisé et enregistré immédiatement.",
        actionHint: "Paramètres → Entreprise → Logo",
      },
      {
        title: "Compléter vos mentions légales (NINEA / RCCM)",
        detail:
          "Renseignez votre raison sociale, forme juridique (SARL, SUARL, EI…), adresse, identifiant fiscal (NINEA, NCC, IFU, NIF…) et numéro RCCM. Toutes ces mentions figurent en en-tête de vos factures PDF.",
        actionHint: "Paramètres → Entreprise → Mentions légales",
      },
      {
        title: "Ajouter vos numéros Wave, Orange Money et RIB",
        detail:
          "Dans l'onglet « Wave / OM », saisissez vos numéros d'encaissement et votre RIB bancaire. Ils sont automatiquement ajoutés en bas de vos factures PDF et dans vos messages WhatsApp pour accélérer le règlement.",
        actionHint: "Paramètres → Wave / OM",
      },
      {
        title: "Choisir votre devise (155 devises), TVA et gérer vos produits",
        detail:
          "Dans « TVA & Facture », choisissez votre devise (FCFA XOF/XAF, Franc Guinéen GNF, Dalasi GMD, Euro, Dollar…), votre taux de TVA par défaut (18 % ou 0 %) et votre préfixe (FAC). Retrouvez ensuite tous vos articles mémorisés dans le menu « Produits ».",
        actionHint: "Paramètres → TVA & Facture · Menu → Produits",
      },
    ],
    exampleTitle: "Astuce de configuration multi-pays",
    exampleLines: [
      "Sénégal / Côte d'Ivoire / Mali : Devise XOF (FCFA), TVA 18 %, NINEA / NCC + Wave / Orange Money.",
      "Guinée : Devise GNF (Franc Guinéen), montant arrêté en lettres automatiquement en « francs guinéens ».",
      "Gambie / International : Devise GMD (Dalasi), EUR (€) ou USD ($) disponibles instantanément.",
    ],
    proTip:
      "Utilisez la barre de recherche en haut de l'écran dans Paramètres : elle s'adapte à l'onglet ouvert (Entreprise, Wave / OM ou TVA & Facture) pour sauter directement au champ voulu.",
    keywords:
      "parametres logo scanner photo ninea rccm wave orange money rib banque devise tva prefixe produits catalogue",
  },
];

export const HELP_FAQ_ITEMS: HelpFaqItem[] = [
  {
    id: "faq-creer-client",
    category: "Clients",
    question: "Pourquoi un client ne peut-il pas être ajouté deux fois ?",
    answer:
      "IziFacture vérifie automatiquement le nom et l'adresse email lors de la saisie afin d'éviter les doublons dans votre comptabilité. Si le client existe déjà, une alerte vous l'indique pour que vous puissiez ouvrir sa fiche existante et lui créer directement une nouvelle facture.",
    keywords: "client ajouter doublon creer repertoire email nom",
  },
  {
    id: "faq-creer-facture-mobile",
    category: "Facturation",
    question: "Comment saisir plusieurs produits rapidement sur téléphone ?",
    answer:
      "Tapez le nom du produit (ou choisissez une suggestion mémorisée) puis appuyez sur Entrée : le curseur passe automatiquement sur Quantité, puis Prix unitaire, puis crée la ligne du produit suivant. Une fois tous vos produits saisis, appuyez sur le bouton noir « Enregistrer » fixé en bas de l'écran.",
    keywords: "mobile telephone entree clavier produit ligne facture enregistrer",
  },
  {
    id: "faq-acompte",
    category: "Paiements",
    question: "Comment enregistrer un acompte quand le client paie en plusieurs fois ?",
    answer:
      "Lors de la création d'une facture, cochez « Le client a déjà versé un acompte » pour saisir le montant reçu. Sur une facture existante, cliquez sur « Acompte / Paiement » : indiquez le montant (ou utilisez 50 % / Solder 100 %), choisissez Wave, Orange Money, Espèces ou Virement, et précisez si la commande est livrée.",
    keywords: "acompte partiel paiement solde restant livraison wave orange money",
  },
  {
    id: "faq-whatsapp-pdf",
    category: "Partage",
    question: "Comment envoyer une facture au format PDF par WhatsApp ?",
    answer:
      "Ouvrez la facture puis cliquez sur le bouton vert « WhatsApp ». Sur téléphone compatible, le partage natif joint directement le fichier PDF dans la conversation WhatsApp du client. Sur ordinateur (WhatsApp Web / Desktop), cliquez sur « Télécharger le PDF + Ouvrir WhatsApp » : le PDF est enregistré puis la discussion s'ouvre avec le message pré-rempli.",
    keywords: "whatsapp pdf partager envoyer fichier telephone ordinateur",
  },
  {
    id: "faq-devise",
    category: "Devises & TVA",
    question: "Puis-je facturer en Franc Guinéen, Dalasi, Euro, Dollar ou FCFA ?",
    answer:
      "Oui. Rendez-vous dans Paramètres → TVA & Facture → Devise de facturation. Vous pouvez rechercher et sélectionner l'une des 155 devises mondiales (XOF, XAF, GNF, GMD, EUR, USD, MAD…). Tous les montants, exports CSV, PDF et montants arrêtés en lettres s'adaptent automatiquement.",
    keywords: "devise monnaie fcfa xof xaf gnf gmd franc guineen dalasi euro dollar",
  },
  {
    id: "faq-logo",
    category: "Paramètres",
    question: "Comment ajouter ou scanner le logo de mon entreprise ?",
    answer:
      "Dans Paramètres → Entreprise, cliquez directement sur le cadre Logo, glissez-déposez votre image (PNG, JPEG ou WEBP), ou utilisez « Scanner / Photo » depuis votre téléphone pour photographier votre logo. L'image est redimensionnée et sauvegardée automatiquement.",
    keywords: "logo photo scanner camera image png jpeg webp entreprise",
  },
  {
    id: "faq-remise-dupliquer",
    category: "Facturation",
    question: "Quelle est la différence entre Dupliquer, Annuler et Supprimer une facture ?",
    answer:
      "« Dupliquer » crée une copie en brouillon à la date du jour pour refacturer un client récurrent en un clic. « Annuler » conserve la facture avec un badge gris barré tout en l'excluant des totaux du tableau de bord (uniquement si aucun paiement n'a été enregistré). « Supprimer » efface définitivement la facture.",
    keywords: "dupliquer copier annuler supprimer brouillon remise",
  },
  {
    id: "faq-csv",
    category: "Exports",
    question: "Comment exporter mes factures vers Excel (CSV) ?",
    answer:
      "Dans la fenêtre Factures, filtrez éventuellement par statut ou par client puis cliquez sur « Exporter CSV ». Le fichier téléchargé est encodé en UTF-8 avec séparateur point-virgule pour s'ouvrir directement dans Microsoft Excel ou Google Sheets avec tous les accents et montants exacts.",
    keywords: "csv excel export tableau comptabilite telecharger",
  },
];

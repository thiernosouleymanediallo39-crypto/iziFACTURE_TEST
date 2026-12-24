# Gemini.md — Mémoire & Guide de Référence du projet **IziFacture**

Ce document résume l'ensemble du projet **IziFacture** : son objectif, toutes les fonctionnalités déjà construites, l'arborescence exacte du code, la stack technique, les décisions de design et les règles impératives à suivre par tout futur modèle IA intervenant sur le dépôt.

---

## 1. Ce que fait l'application

**IziFacture** est un SaaS de facturation conçu en français pour les entrepreneurs et commerçants africains (Sénégal / zone FCFA UEMOA & CEMAC par défaut, avec prise en charge de **155 devises mondiales**).

Objectifs prioritaires :
- **Exactitude financière absolue** : tous les montants sont des entiers (sans virgule ni erreur de flottants), arrondis demi vers le haut via `BigInt`.
- **Adaptation au commerce réel en Afrique** : suivi des **acomptes / paiements partiels** couplés à l'état de **livraison** (*Payé Livré*, *Payé non Livré*, *Acompte · Livré*, *Acompte · non Livré*, *Livré non Payé*), rappel automatique des **soldes antérieurs impayés** sur la dernière facture d'un client, coordonnées **Wave / Orange Money / Free Money / RIB**, montant arrêté **en toutes lettres** et partage **WhatsApp avec PDF**.
- **Simplicité & rapidité mobile/desktop** : mémorisation automatique de chaque produit saisi, recherche contextuelle intelligente par initiale, saisie de montants formatés en direct (`5 000 FCFA`), design minimaliste inspiré de Notion / Linear.

### État d'avancement du plan (`PLAN.md`)
- **Phase 0 (Prérequis)** : Node.js LTS et Git installés, dépôt initialisé.
- **Phase 1 (Design system & pages)** : **Terminée**.
- **Phase 2 (Interactivité locale, validation Zod & tests unitaires Vitest)** : **Terminée** (`26 / 26` tests passés, `0` erreur TypeScript, `0` erreur ESLint).
- **Phases restantes** :
  - **Phase 3** : Base de données Supabase (migrations SQL multi-tenant, RLS, triggers, RPC atomiques, upload logo, Resend email, page publique `/i/[token]`).
  - **Phase 4** : Authentification (`/login`, `/signup`, PKCE, `proxy.ts` Next.js 16, onboarding).
  - **Phase 5** : Landing page marketing (`/`) + SEO.
  - **Phase 6** : Audit sécurité, Playwright E2E, déploiement Vercel (`cdg1`).

---

## 2. Toutes les fonctionnalités implémentées

### Tableau de bord (`/dashboard`)
- Salutation personnalisée : **`Assalamu alaikum Koto Thierno`**.
- **4 cartes KPI calculées en temps réel** depuis le store :
  1. `Total Encaissé` (somme des factures payées + acomptes encaissés)
  2. `Factures en Attente` (soldes restants hors retard, hors brouillons et hors annulées)
  3. `En Retard` (montant total en retard)
  4. `Clients` (nombre total de clients et de factures)
- **Drill-down interactif** : cliquer sur n'importe quelle carte filtre instantanément le tableau en dessous pour afficher exactement les factures qui composent son total, avec pied de tableau récapitulatif exact au franc près.
- Skeleton loader au premier chargement.

### Factures (`/invoices`, `/invoices/new`, `/invoices/[id]`, `/invoices/[id]/edit`)
- **Liste des factures (`/invoices`)** :
  - Filtres par statut en pills avec compteurs en direct (`Tous`, `Brouillon`, `Envoyée`, `Payé Livré`, `Payé non Livré`, `Acompte · Livré`, `Acompte · non Livré`, `Livré non Payé`, `En retard`, `Annulée`).
  - Recherche classée par pertinence (initiales strictes).
  - Affichage du payé / reste sur les acomptes ET badge violet **rappel de solde antérieur** + **total cumulé dû** si le client a encore un impayé sur une commande précédente.
  - **Export CSV Excel** (UTF-8 avec BOM, séparateur `;`, protection contre l'injection de formules CSV).
- **Création & Modification (`/invoices/new`, `/invoices/[id]/edit`)** :
  - Pré-sélection client via `?clientId=...` (encapsulée dans `<Suspense>`).
  - Alerte automatique dès la sélection d'un client ayant déjà un reste d'acompte ou solde impayé.
  - Lignes dynamiques avec **auto-complétion des produits mémorisés** (proposés dès la première lettre avec leur dernier prix + puces de sélection rapide).
  - **Chaîne clavier `Entrée` mobile & desktop** : `Description` → `Quantité` → `Prix unitaire` → `Produit suivant` (jamais d'envoi involontaire sur `Entrée`).
  - **Remise globale HT** (`Aucune`, `%` avec raccourcis `5 % / 10 % / 15 %`, ou montant fixe plafonné au sous-total).
  - **Acompte initial optionnel** à la création (montant, raccourci `50 %`, moyen de paiement, case commande livrée).
  - **Aperçu A4 en direct** (colonne droite sur grand écran avec bascule *Afficher l'aperçu*, plein écran sur mobile).
  - **Barre CTA fixe en bas sur mobile** avec Total / Reste en direct et boutons `Brouillon` et **`Enregistrer`**.
- **Détail d'une facture (`/invoices/[id]`)** :
  - Tableau des lignes dans l'ordre exact : **`Quantité` (centré) | `Produit` | `Prix unitaire` | `Prix total`**, avec bordures horizontales et verticales nettes (`#CBD5E1`) identiques à l'écran et en PDF.
  - **Rappel de solde antérieur** : encadré violet cliquable listant les factures antérieures non soldées du client + lignes *Reste d'acompte antérieur* et *Total cumulé dû* dans le bloc totaux (sans altérer le Total TTC légal de la facture).
  - Mention légale du **montant arrêté en toutes lettres** adaptée à la devise active.
  - **Enregistrement d'acomptes / paiements partiels** (modale dédiée avec raccourcis `50 %` et `Solder (100 %)`, saisie formatée `5 000 FCFA`, modes Wave / Orange Money / Free Money / Espèces / Virement / Chèque, option livraison, historique et suppression d'un versement).
  - Actions avec retour tactile harmonisé : **PDF**, **WhatsApp**, **Acompte / Paiement**, **Changer le statut**, **Dupliquer** (crée une copie en brouillon à la date du jour), **Annuler** (gris barré, refusé si un paiement existe déjà, exclu des totaux Dashboard), **Modifier**, **Supprimer** (avec modale de confirmation).
- **Export PDF A4 & Partage WhatsApp** :
  - Génération PDF vectorielle côté client à la demande (`@react-pdf/renderer` chargé en lazy import) incluant logo, NINEA/RCCM, tableau quadrillé identique, remise, acomptes, relevé de solde antérieur, montant en lettres et coordonnées Wave/OM/RIB.
  - Modale WhatsApp dédiée : partage natif du vrai fichier `.pdf` (`navigator.share({ files })` sur mobile HTTPS) + solution universelle 1-clic (*Télécharger le PDF + Ouvrir WhatsApp* avec message pré-rempli mentionnant le solde antérieur éventuel).

### Clients (`/clients`, `/clients/[id]`)
- Liste responsive (tableau desktop, cartes tactiles mobile) avec compteur de factures.
- Modale Bottom-Sheet mobile / centrée desktop pour ajouter ou modifier un client : sélecteur **Particulier / Entreprise** (avec champ *Interlocuteur* pour les entreprises), email, téléphone international, adresse, et **blocage automatique des doublons** (nom ou email).
- **Fiche client (`/clients/[id]`)** : coordonnées complètes, 3 KPIs financiers (Total facturé, Encaissé, Reste à payer — hors brouillons et annulées), liste de ses factures et bouton `+ Nouvelle facture` pré-rempli.

### Catalogue de Produits (`/products`)
- Tous les produits saisis dans les factures sont automatiquement mémorisés (`localStorage`) avec leur dernier prix unitaire et compteur d'utilisations.
- CRUD complet (ajouter, modifier, supprimer avec confirmation), choix d'unités rapides (`Unité`, `Forfait`, `Jour`, `Heure`, `Sac`, `Carton`, `Kg`, `Lot`), saut et mise en surbrillance depuis la barre de recherche du haut.

### Paramètres (`/settings`)
- 3 onglets segmentés :
  1. **Entreprise** : carte Logo interactive cliquable + glisser-déposer + bouton **`Scanner / Photo`** (`capture="environment"`, accepte jusqu'à 8 Mo redimensionnés en PNG 320px côté navigateur, SVG refusé par sécurité, sauvegarde immédiate), raison sociale, forme juridique, coordonnées, pays, identifiant fiscal configurable (`NINEA`, `NCC`, `IFU`, `NIF`, `NIU`) et `RCCM`.
  2. **Wave / OM** : numéros Wave, Orange Money, Free Money/MTN/Moov, Banque/RIB + aperçu en direct du bloc paiement.
  3. **TVA & Facture** : **sélecteur recherchable des 155 devises mondiales** (`XOF`, `XAF`, `GNF`, `GMD`, `EUR`, `USD`, etc.) propagé partout en direct, préfixe de numérotation (`FAC`), taux de TVA par défaut (`18 %`, `0 %` ou personnalisé), délai d'échéance et note par défaut.

### Barre de recherche contextuelle globale (`⌘K` / `Ctrl+K`)
- S'adapte automatiquement à la fenêtre active et se réinitialise proprement à chaque changement de page :
  - `/dashboard` : recherche globale (clients, factures, produits).
  - `/invoices` : uniquement les factures (+ filtre en direct).
  - `/clients` : uniquement les clients (+ filtre en direct).
  - `/products` : uniquement les produits (+ filtre en direct, clic sur un résultat surligne la ligne).
  - `/settings` : **synchronisée avec l'onglet actif** (`Entreprise`, `Wave / OM`, `TVA & Facture`), affiche les champs de l'onglet en priorité puis les autres onglets, bascule d'onglet, scrolle, met au focus et pulse le contour.
  - `/help` : recherche dans les guides étape par étape et la FAQ, bascule et déplie la réponse exacte.
- Classement intelligent sans bruit (`lib/search-rank.ts`) : sur une recherche à **1 lettre** (initiale ex. `A`), remonte uniquement les noms/mots commençant par cette lettre.

### Aide et Support (`/help`), Toasts & Pages d'erreur
- **Centre d'aide interactif (`/help`)** : checklist de démarrage connectée aux vraies données du store, **4 guides pratiques pas-à-pas** par onglets (*Créer une facture*, *Ajouter un client*, *Acomptes & WhatsApp* avec légende visuelle des 9 statuts, *Catalogue & Paramètres*), exemples chiffrés concrets, conseils pro, FAQ accordéon, raccourcis clavier et liens support WhatsApp/Email.
- **Toasts unifiés** (`components/ui/toast.tsx`) avec variantes `success`, `info`, `error`.
- **Pages d'erreur** (`app/not-found.tsx`, `app/(app)/error.tsx`) et skeleton loaders sur toutes les routes.

---

## 3. Structure exacte des fichiers

```text
iziFACTURE_TEST/
├── AGENTS.md                         # Généré automatiquement par Next.js 16 (ne pas supprimer)
├── Gemini.md                         # Ce fichier de référence projet
├── PLAN.md                           # Plan d'implémentation complet Phases 0 → 6
├── package.json                      # Dépendances et scripts (dev, build, lint, typecheck, test)
├── next.config.ts                    # serverExternalPackages: ["@react-pdf/renderer"]
├── tsconfig.json                     # TypeScript strict + alias @/*
├── eslint.config.mjs                 # ESLint 9 + eslint-config-next 16
├── postcss.config.mjs                # Tailwind CSS v4
├── vitest.config.mts                 # Configuration Vitest (alias @ + tests/unit)
├── .env.example                      # Modèle des variables d'environnement futures
│
├── app/
│   ├── globals.css                   # Tokens Tailwind v4 + animations tactiles & shimmer
│   ├── layout.tsx                    # Police Inter, metadata FR
│   ├── loading.tsx                   # Skeleton racine
│   ├── not-found.tsx                 # Page 404 personnalisée
│   ├── page.tsx                      # Redirection vers /dashboard (future landing en Phase 5)
│   └── (app)/
│       ├── layout.tsx                # Enveloppe AppShell (sidebar + topbar + providers)
│       ├── loading.tsx               # Skeleton layout applicatif
│       ├── error.tsx                 # Error boundary applicatif
│       ├── dashboard/ (page.tsx, loading.tsx)
│       ├── invoices/
│       │   ├── page.tsx, loading.tsx
│       │   ├── new/page.tsx          # Création facture (<Suspense>)
│       │   └── [id]/ (page.tsx, edit/page.tsx)
│       ├── clients/ (page.tsx, loading.tsx, [id]/page.tsx)
│       ├── products/ (page.tsx, loading.tsx)
│       ├── settings/ (page.tsx, loading.tsx)
│       └── help/page.tsx
│
├── components/
│   ├── ui/
│   │   ├── button.tsx, card.tsx, skeleton.tsx, logo.tsx
│   │   ├── confirm-dialog.tsx        # Confirmation actions destructrices / annulation
│   │   ├── money-input.tsx           # Champ montant formaté en direct ("5 000" + badge devise)
│   │   ├── notion-icons.tsx          # Icônes SVG duotone style Notion
│   │   └── toast.tsx                 # ToastProvider + useToast()
│   ├── layout/
│   │   ├── app-shell.tsx             # Sidebar desktop fixe + drawer mobile + topbar
│   │   ├── sidebar.tsx               # Menu (Dashboard, Factures, Clients, Produits, Paramètres, Aide) + profil KT
│   │   ├── global-search.tsx         # Barre de recherche contextuelle ⌘K
│   │   ├── search-context.tsx        # État query par route + settingsTab actif
│   │   ├── shell-skeleton.tsx
│   │   └── section-placeholder.tsx
│   ├── dashboard/
│   │   ├── dashboard-client.tsx      # 4 KPIs live + filtrage par carte cliquée
│   │   ├── stat-card.tsx             # Carte KPI tactile avec contour pulse & icône Notion
│   │   ├── recent-invoices-table.tsx # Tableau filtrable avec résumé en pied de tableau
│   │   └── dashboard-skeleton.tsx
│   ├── invoices/
│   │   ├── invoices-list-client.tsx  # Liste + 10 filtres statuts + CSV + badges solde antérieur
│   │   ├── invoice-form-client.tsx   # Formulaire facture + remise + acompte + aperçu A4 + CTA mobile
│   │   ├── invoice-detail-client.tsx # Fiche facture + quadrillage + acomptes + solde antérieur + PDF/WA
│   │   ├── product-autocomplete-input.tsx # Autocomplétion produits mémorisés
│   │   ├── status-badge.tsx          # 9 statuts en pills arrondies + couleurs contour
│   │   └── whatsapp-share-dialog.tsx # Modale partage PDF WhatsApp (Web Share API + fallback)
│   ├── clients/
│   │   ├── clients-client.tsx        # Répertoire + Bottom-Sheet + anti-doublon
│   │   └── client-detail-client.tsx  # Fiche client + KPIs + historique factures
│   ├── products/
│   │   └── products-client.tsx       # Catalogue CRUD + saut depuis recherche topbar
│   ├── settings/
│   │   ├── settings-client.tsx       # 3 onglets + upload/scan logo + écoute saut recherche
│   │   └── currency-picker.tsx       # Sélecteur recherchable des 155 devises
│   └── help/
│       └── help-client.tsx           # Checklist live + 4 guides pas-à-pas + FAQ + support
│
├── lib/
│   ├── mock-store.tsx                # Store externe useSyncExternalStore + localStorage
│   ├── mock-dashboard-data.ts        # Types statuts, moyens de paiement, données initiales
│   ├── invoice-math.ts               # Arithmétique entière BigInt (lignes, remise %/fixe, TVA, TTC)
│   ├── client-balance.ts             # Calcul pur du solde antérieur impayé et cumul client
│   ├── money.ts                      # formatMoney (sans U+202F), formatMoneyInputValue, parseMoneyInputValue
│   ├── currencies.ts                 # Catalogue complet des 155 devises ISO 4217
│   ├── amount-in-words.ts            # Montant en lettres FR adapté à chaque devise
│   ├── dates.ts                      # Format JJ/MM/AAAA
│   ├── search-rank.ts                # Normalisation accents + pertinence stricte sur initiale
│   ├── settings-search-index.ts      # Index des 17 champs Paramètres + métadonnées par onglet
│   ├── help-faq.ts                   # 4 guides pas-à-pas structurés + 8 FAQ
│   ├── export-csv.ts                 # Génération CSV UTF-8 BOM sécurisé Excel
│   ├── whatsapp.ts                   # Normalisation tél. (+221) + message WhatsApp avec rappel solde
│   ├── utils.ts                      # Helper cn (clsx + tailwind-merge)
│   ├── validation/schemas.ts         # Schémas Zod 4 (client, produit, facture, paiement, entreprise)
│   └── pdf/
│       ├── invoice-pdf-document.tsx  # Template PDF A4 (@react-pdf/renderer)
│       └── download-invoice-pdf.tsx  # Génération lazy Blob/File + téléchargement
│
└── tests/unit/
    ├── invoice-math.test.ts          # Arrondis, remises, TVA, gros montants, égalité Dashboard
    ├── amount-in-words.test.ts       # Orthographe française (21, 71, 80, 81, 200, 1 250 000) & devises
    ├── client-balance.test.ts        # Rappel d'acompte antérieur et cumul client
    ├── money.test.ts                 # Formatage sans U+202F, 155 devises, saisie live MoneyInput
    ├── search-rank.test.ts           # Initiale stricte 1 lettre, accents, pertinence
    └── validation-and-csv.test.ts    # Schémas Zod + export CSV anti-injection
```

---

## 4. Technologies utilisées

- **Framework** : Next.js `16.x` (App Router, Turbopack), React `19.x`, TypeScript `5.8` (mode strict).
- **Styles & UI** : Tailwind CSS `v4` (`@tailwindcss/postcss`, `@theme inline`), `clsx`, `tailwind-merge`, `lucide-react`, icônes SVG duotone custom (`notion-icons.tsx`).
- **PDF & Graphiques** : `@react-pdf/renderer` (chargé paresseusement + déclaré dans `serverExternalPackages`), `recharts`.
- **Validation & Tests** : `zod` (v4), `vitest` (v5).
- **Qualité** : ESLint `9` (`eslint-config-next@16`).
- **Persistance actuelle (Phase 2)** : `useSyncExternalStore` + `localStorage` (`izifacture_clients_v1`, `izifacture_invoices_v1`, `izifacture_products_v1`, `izifacture_company_v1`).

Scripts disponibles :
- `npm run dev` — serveur de développement Turbopack (`http://localhost:3000`).
- `npm run build` — build de production.
- `npm run test` — suite unitaire Vitest (`26` tests).
- `npm run typecheck` — vérification TypeScript (`tsc --noEmit`).
- `npm run lint` — analyse ESLint complète (`eslint .`).

---

## 5. Décisions de design & ergonomie (Design System)

### Identité visuelle (style Notion / Linear minimaliste)
- **Canvas** : `#FAFAFA`, **Cartes** : `#FFFFFF` avec bordure fine `#E5E7EB` et rayon `12px`, sans ombre lourde.
- **Encre** : `#111827` (principal), `#4B5563` (secondaire), `#717784` / `#6B7280` (atténué).
- **CTA principal** : noir `#111111` (hover `#27272A`).
- **Monogramme marque** : carré noir arrondi avec `I` blanc + `IziFacture`.
- **Police** : `Inter` + classe `.tabular-nums` sur tous les chiffres, dates et montants.

### Palette des 9 statuts de facture (toujours en pills `rounded-full`)
| Statut | Libellé | Couleur |
| --- | --- | --- |
| `draft` | Brouillon | Gris (`#F3F4F6` / `#4B5563`) |
| `sent` | Envoyée | Ambre (`#FEF9E7` / `#B45309`) |
| `paid_delivered` | Payé Livré | Vert (`#E6F7ED` / `#15803D`) |
| `paid_not_delivered` | Payé non Livré | Bleu (`#EFF5FF` / `#1D4ED8`) |
| `partial_delivered` | Acompte · Livré | Violet (`#F3EFFE` / `#6D28D9`) |
| `partial_not_delivered` | Acompte · non Livré | Cyan (`#ECFEFF` / `#0E7490`) |
| `delivered_not_paid` | Livré non Payé | Orange (`#FFF2E6` / `#C2410C`) |
| `overdue` | En retard | Rouge (`#FDECEC` / `#C81E1E`) |
| `cancelled` | Annulée | Gris barré (`line-through`) |

### Ergonomie tactile & responsive (375 px → 1440 px)
- **Feedback tactile fiable sur iOS/Android & Desktop** : ne jamais compter uniquement sur CSS `:active`. Utiliser `onPointerDown` / `onPointerUp` + un compteur `tapCount` sur un `<span>` overlay keyé (`animate-card-contour`), `animate-icon-tap` sur les icônes et `animate-loupe-zoom` sur la loupe de recherche.
- **Anti-zoom iOS Safari** : toujours utiliser `text-[16px]` sur les champs de saisie sur mobile (`sm:text-[13.5px]`).
- **Modales mobiles** : privilégier le format Bottom-Sheet (`items-end`, `rounded-t-2xl`, `animate-sheet-up`).
- **Imports fichiers / caméra mobile** : toujours lier via `<label htmlFor="...">` natif (jamais `.click()` impératif bloqué par certains navigateurs mobiles).
- **Tableau facture (écran + PDF)** : toujours 4 colonnes dans l'ordre exact **`Quantité` (centrée) | `Produit` | `Prix unitaire` | `Prix total`**, séparées par des traits horizontaux et verticaux `#CBD5E1`.
- **Bouton principal facture** : libellé **`Enregistrer`** (jamais *Envoyer*), épinglé en bas sur mobile.
- **Saisie de montants** : toujours passer par `<MoneyInput />` (`5 000` + badge devise) afin de ne jamais afficher des chiffres collés.

---

## 6. Règles métier & invariants à ne jamais casser

1. **Entiers uniquement (`BigInt` dans `lib/invoice-math.ts`)** : jamais de calculs financiers en flottants bruts ; remise globale plafonnée au sous-total HT et appliquée avant TVA ; arrondi demi vers le haut.
2. **Sécurité PDF (`lib/money.ts`)** : `formatMoney()` remplace toujours `U+202F` et `U+00A0` par des espaces normaux (`" "`), sinon `@react-pdf/renderer` affiche des glyphes cassés.
3. **Égalité comptable du Dashboard** : sur les factures émises non annulées et non brouillons : `Facturé = Encaissé + En attente + En retard`. Les factures `draft` et `cancelled` sont exclues des totaux.
4. **Rappel de solde antérieur (`lib/client-balance.ts`)** : ne jamais modifier le `total` TTC légal de la nouvelle facture ; afficher le solde antérieur et le cumul dû séparément pour éviter tout double comptage.
5. **Annulation** : une facture ayant au moins un paiement enregistré (`amountPaid > 0`) ne peut pas être annulée tant que les paiements n'ont pas été retirés.
6. **Sécurité logos** : PNG, JPEG ou WEBP uniquement ; **SVG strictement interdit** (risque XSS).

---

## 7. Instructions impératives pour un futur modèle IA

1. **Règle de salutation utilisateur** : vérifier les règles actives (`<user_rules>`) — tant que le plugin `bonjour-koto-thierno` est actif, commencer **chaque** réponse en première ligne par : `Assalam aleikum Koto Thierno`.
2. **Langue** : toute l'interface, les messages d'erreur, les toasts, le PDF, les emails et les échanges avec l'utilisateur sont en **français**.
3. **Environnement Windows PowerShell 5.1** :
   - La politique d'exécution bloque `npm.ps1` : **toujours exécuter `npm.cmd` et `npx.cmd`** en préfixant `$env:Path = "C:\Program Files\nodejs;" + $env:Path;`.
   - Ne pas utiliser `&&` ni `||` dans PowerShell 5.1 (utiliser `;` et vérifier `$LASTEXITCODE`).
   - Le projet est actuellement dans OneDrive (`C:\Users\DELL\OneDrive\Desktop\saas\iziFACTURE_TEST`) ; il est recommandé de le déplacer hors OneDrive (ex. `C:\dev\iziFACTURE`) avant la Phase 3/production.
4. **Règles Next.js 16 & React 19 ESLint** :
   - Lire `node_modules/next/dist/docs/` avant d'utiliser des APIs Next.js 16 (ex. le middleware d'auth s'appelle `proxy.ts`).
   - Ne pas supprimer `AGENTS.md`.
   - Respecter `react-hooks/set-state-in-effect` (ne pas appeler `setState` de façon synchrone dans un `useEffect` ; préférer `useSyncExternalStore` ou état dérivé).
   - Respecter `react-hooks/immutability` (ne jamais muter de variable locale dans un `.map()` JSX).
   - Tout composant utilisant `useSearchParams()` doit être enveloppé dans `<Suspense>`.
5. **Qualité obligatoire après chaque modification** :
   - Lancer `npm.cmd run test`, `npm.cmd run typecheck` et `npm.cmd run lint` — tout doit passer avec **0 erreur**.
   - Toute modification de l'affichage d'une facture doit être appliquée de manière synchrone sur la fiche écran (`invoice-detail-client.tsx`) ET sur le PDF (`invoice-pdf-document.tsx`).
6. **Prochaine étape recommandée (Phase 3 — Supabase)** :
   - Introduire une interface repository (`lib/data/types.ts`) avec adaptateur mock et adaptateur Supabase (piloté par `DATA_SOURCE`), écrire les migrations SQL dans `supabase/migrations/` (tables multi-tenant `company_id`, RLS avec `(select auth.uid())`, vues `security_invoker = true`, RPC transactionnelles `save_invoice_draft`, `issue_invoice`, `record_payment`, `cancel_invoice`, `get_public_invoice`), puis brancher Resend et `/i/[token]`.

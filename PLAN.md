# iziFACTURE — Plan d'implémentation

SaaS de facturation pour entrepreneurs africains (zone UEMOA / FCFA).
Stack : Next.js 14 (App Router) · TypeScript · Tailwind CSS · Supabase (Postgres, Auth, Storage) · Vercel.

---

## 0. Décisions d'architecture structurantes

Ces choix conditionnent tout le reste : ils sont fixés dès le départ pour éviter les réécritures.

| Sujet | Décision | Pourquoi |
|---|---|---|
| **Montants** | Entiers (`bigint`) en FCFA, jamais de `float` | Le FCFA (XOF/XAF) n'a pas de centimes. Les flottants produisent des erreurs d'arrondi sur l'argent. |
| **Calculs** | Une seule fonction pure `computeInvoiceTotals()` partagée client/serveur | L'aperçu live et la valeur enregistrée sont calculés par le même code. Le serveur **recalcule toujours** : il ne fait jamais confiance aux totaux envoyés par le navigateur. |
| **Règle TVA** | TVA par ligne (défaut 18 %, options 0 % / 18 %). Remise globale appliquée sur le HT **avant** TVA, répartie au prorata des lignes. Arrondi à l'unité FCFA par ligne. | Pratique fiscale courante (Sénégal, CGI). Règle unique, testée. |
| **Statuts** | Stockés : `draft`, `sent`, `paid`, `cancelled`. **`overdue` est dérivé** (`sent` + `due_date < aujourd'hui` + solde > 0), pas stocké. | Pas besoin de cron pour passer les factures « en retard » ; impossible d'avoir un statut incohérent. |
| **Paiements** | Table `payments` (paiements partiels possibles : Wave, Orange Money, virement, espèces, chèque). `paid` = solde nul. | Réalité terrain : les clients paient souvent en plusieurs fois et par mobile money. |
| **Numérotation** | Séquentielle par entreprise et par année, sans trou (`FAC-2026-0001`), attribuée par une fonction Postgres avec verrou, **au moment de l'émission** (les brouillons n'ont pas de numéro définitif). | Exigence légale : numérotation continue. Le verrou évite les doublons en cas d'envois simultanés. |
| **Immutabilité** | Une facture émise n'est plus modifiable (seulement annulable). Elle garde un **instantané** (snapshot JSON) du client et de l'entreprise au moment de l'émission. | Modifier l'adresse d'un client ne doit pas changer une facture déjà envoyée. |
| **Multi-tenant** | Toutes les données portent `company_id`. Table `company_members` (user ↔ entreprise, rôle). MVP : 1 entreprise par utilisateur, mais le schéma permet les équipes plus tard. | Isolation via RLS ; évolutif sans migration douloureuse. |
| **Mutations** | Server Actions + validation Zod (schémas partagés avec les formulaires). | Moins d'API à maintenir, typage de bout en bout. |
| **Couche données** | Interface « repository » (`lib/data/*`) : implémentation **mock** en phase 2, **Supabase** en phase 3. Les pages et actions n'importent que l'interface. | Le passage local → base de données ne touche pas aux pages. |
| **Langue / format** | Interface en français, locale `fr-FR` : `1 250 000 FCFA`, dates `31 janv. 2026`, téléphones au format international (`+221 77 123 45 67`). | Public cible. |

---

## 1. Stack et dépendances

- **UI** : Tailwind CSS, composants shadcn/ui (Radix) restylés selon les captures, `lucide-react` pour les icônes, police Inter ou Plus Jakarta Sans (selon les captures).
- **Formulaires** : `react-hook-form` + `zod` + `useFieldArray` (lignes dynamiques).
- **Données** : `@supabase/supabase-js`, `@supabase/ssr` (cookies, middleware).
- **PDF** : `@react-pdf/renderer`, rendu côté serveur dans une route `/api/invoices/[id]/pdf`.
- **Email** (envoi de facture) : Resend (pièce jointe PDF + lien public).
- **Graphiques dashboard** : Recharts.
- **Tests** : Vitest (unitaires), Supabase CLI local + Vitest (intégration / RLS), Playwright (E2E).
- **Qualité** : ESLint, Prettier, `tsc --noEmit`, GitHub Actions (lint + typecheck + tests).

---

## 2. Modèle de données (Supabase / Postgres)

```
companies          id, name, legal_name, email, phone, address, city, country,
                   ninea, rccm, logo_path, currency ('XOF'), default_tax_rate (18),
                   default_payment_terms_days (30), invoice_prefix ('FAC'),
                   invoice_footer_note, bank_details, mobile_money_details,
                   created_at, updated_at

company_members    company_id, user_id, role ('owner'|'admin'|'member'), created_at

profiles           id (= auth.users.id), full_name, avatar_url, created_at

clients            id, company_id, name, contact_name, email, phone, address, city,
                   country, ninea, notes, archived_at, created_at, updated_at

products           id, company_id, name, description, unit_price, tax_rate, unit,
                   archived_at   -- catalogue de prestations réutilisables

invoices           id, company_id, client_id, number (null si brouillon),
                   status, issue_date, due_date, currency,
                   discount_type ('percent'|'amount'), discount_value,
                   subtotal, discount_total, tax_total, total, amount_paid,
                   notes, terms, client_snapshot jsonb, company_snapshot jsonb,
                   public_token (uuid, pour le lien client), sent_at, paid_at,
                   cancelled_at, created_by, created_at, updated_at

invoice_items      id, invoice_id, position, description, quantity (numeric),
                   unit_price, tax_rate, line_subtotal, line_tax, line_total

payments           id, invoice_id, company_id, amount, method
                   ('wave'|'orange_money'|'free_money'|'bank_transfer'|'cash'|'check'|'other'),
                   paid_on, reference, note, created_at

invoice_sequences  company_id, year, last_number   -- PK (company_id, year)

activity_log       id, company_id, invoice_id, actor_id, action, metadata, created_at
```

**Éléments côté base :**
- Fonction `issue_invoice(invoice_id)` : verrouille la séquence, attribue le numéro, fige les snapshots, passe en `sent`, dans une transaction.
- Trigger sur `payments` → met à jour `invoices.amount_paid`, et `status = 'paid'` / `paid_at` quand le solde est nul.
- Vue `invoices_with_status` exposant `effective_status` (calcule `overdue`).
- Vue / fonction `dashboard_stats(company_id, période)` : nombre total, montant facturé, payé, en attente, en retard.
- Contraintes `CHECK` : montants ≥ 0, `due_date >= issue_date`, `tax_rate` entre 0 et 100.
- Index : `(company_id, status)`, `(company_id, due_date)`, `(company_id, client_id)`, recherche `pg_trgm` sur `clients.name`.
- **RLS sur toutes les tables** : accès seulement si `company_id` appartient à une entreprise dont l'utilisateur est membre (fonction `is_member(company_id)` en `security definer`).
- **Storage** : bucket `logos`, chemin `{company_id}/logo.png`, policies par membre ; types acceptés png/jpg/svg/webp, 2 Mo max.
- Trigger `on auth.users insert` → crée le `profile`.

---

## 3. Arborescence des routes

```
app/
  (marketing)/
    page.tsx                      Landing page
    pricing/page.tsx              (optionnel)
  (auth)/
    login/page.tsx
    signup/page.tsx
    forgot-password/page.tsx
    reset-password/page.tsx
  auth/callback/route.ts          Échange du code OAuth / magic link
  onboarding/page.tsx             Création de l'entreprise au 1er login
  (app)/                          Layout : sidebar + topbar, protégé
    dashboard/page.tsx            KPIs, graphique, factures récentes, retards
    invoices/page.tsx             Liste, filtres statut/client/date, recherche, pagination
    invoices/new/page.tsx         Formulaire + aperçu live (style capture)
    invoices/[id]/page.tsx        Détail, paiements, historique, actions
    invoices/[id]/edit/page.tsx   Brouillons uniquement
    clients/page.tsx              Liste + recherche
    clients/[id]/page.tsx         Fiche client + ses factures + solde dû
    products/page.tsx             Catalogue de prestations
    settings/
      company/page.tsx            Nom, adresse, logo, NINEA/RCCM, coordonnées bancaires/mobile money
      invoicing/page.tsx          Préfixe, TVA par défaut, délai de paiement, mentions de pied
      profile/page.tsx            Nom, email, mot de passe
  i/[token]/page.tsx              Facture publique (lien envoyé au client) + téléchargement PDF
  api/invoices/[id]/pdf/route.ts  Génération PDF
middleware.ts
```

Organisation du code :
```
components/ui/        primitives (Button, Input, Select, Card, Badge, Dialog, Table, Toast…)
components/invoices/  InvoiceForm, LineItemsEditor, InvoicePreview, StatusBadge, PaymentDialog
components/clients/   ClientForm, ClientCombobox (sélection + création rapide)
components/dashboard/ StatCard, RevenueChart, RecentInvoices
lib/money.ts          formatFCFA, parse
lib/invoice-math.ts   computeInvoiceTotals (pur, testé)
lib/validation/       schémas Zod
lib/data/             interfaces repository + impl mock + impl supabase
lib/supabase/         client navigateur, client serveur, middleware helper
actions/              server actions (invoices, clients, payments, settings)
supabase/migrations/  SQL versionné
tests/unit|integration|e2e
```

---

## 4. Phases

### Phase 1 — Design system et pages (à partir des captures)
1. Initialiser le projet (Next 14, TS strict, Tailwind, ESLint/Prettier, alias `@/`).
2. Extraire des captures les **tokens** : couleurs (primaire bleue des CTA, accent vert foncé de la marque, gris de fond, bordures), rayons, ombres, typographie, espacements → `tailwind.config.ts` + variables CSS.
3. Construire les primitives UI (champs avec label flottant comme sur la capture, selects, date picker, toggle, onglets segmentés, badges de statut, tableaux, cartes).
4. Layout applicatif : sidebar (Dashboard, Factures, Clients, Produits, Paramètres), topbar, version mobile (drawer) — beaucoup d'utilisateurs seront sur téléphone.
5. Toutes les pages de la section 3 avec données statiques.
6. Écran clé : **création de facture en deux colonnes** (formulaire à gauche, aperçu A4 à droite avec bascule « Afficher l'aperçu », boutons « Enregistrer le brouillon » / « Envoyer la facture »).

**Validé quand** : toutes les routes s'affichent, cohérentes avec les captures, en desktop et en mobile.

### Phase 2 — Interactivité avec données locales
1. `lib/invoice-math.ts` + `lib/money.ts` avec tests Vitest (arrondis, remise %, remise fixe, TVA mixte 0/18 %, quantités décimales, facture vide).
2. Schémas Zod partagés.
3. Repository mock (store en mémoire côté serveur, initialisé avec des données réalistes : clients sénégalais/ivoiriens, factures dans tous les statuts).
4. Server Actions branchées sur le repository : CRUD clients/produits, brouillon → émission, enregistrement d'un paiement, annulation, duplication.
5. Formulaire : lignes dynamiques (ajout, suppression, réordonnancement), choix d'un produit du catalogue, calcul live, création rapide d'un client depuis le formulaire.
6. Listes : filtres, recherche, tri, pagination via `searchParams` (URL partageable).
7. États vides, chargement (`loading.tsx`), erreurs (`error.tsx`), toasts de confirmation, dialogues de confirmation pour les actions destructrices.

**Validé quand** : on peut parcourir tout le cycle (créer un client → facturer → émettre → encaisser en deux fois → voir le dashboard bouger) sans base de données.

### Phase 3 — Base de données Supabase et tests
1. Supabase CLI en local (nécessite Docker Desktop sous Windows), migrations SQL de la section 2, `seed.sql`.
2. Types générés (`supabase gen types typescript`).
3. Implémentation Supabase du repository ; on bascule, les pages ne changent pas.
4. Upload du logo (Storage) avec aperçu.
5. Génération PDF et page publique `/i/[token]`.
6. Tests d'intégration contre la base locale :
   - **RLS** : l'utilisateur A ne peut ni lire, ni modifier, ni supprimer les données de l'entreprise B (toutes tables + storage).
   - Numérotation : émissions concurrentes → pas de doublon, pas de trou.
   - Trigger paiements : paiement partiel, puis complet → `paid`.
   - Facture émise : la modification est refusée.

**Validé quand** : tous les tests passent ; les données persistent ; le PDF est correct.

### Phase 4 — Authentification
1. Supabase Auth : email + mot de passe, confirmation par email, mot de passe oublié. (Optionnel : Google OAuth, magic link.)
2. `middleware.ts` : rafraîchit la session (`@supabase/ssr`), redirige les visiteurs non connectés de `(app)` vers `/login`, et les connectés hors de `(auth)`.
3. Côté serveur, toujours `supabase.auth.getUser()` (vérifié par le serveur), jamais `getSession()` seul.
4. Onboarding : un utilisateur sans entreprise est redirigé vers `/onboarding`.
5. Chaque Server Action revérifie l'utilisateur et l'appartenance à l'entreprise (défense en profondeur, en plus de la RLS).

**Validé quand** : inscription → confirmation → onboarding → dashboard fonctionne ; aucune page protégée n'est accessible sans session.

### Phase 5 — Landing page
Hero (proposition de valeur : « Facturez en FCFA en 2 minutes »), fonctionnalités (TVA 18 % automatique, Wave/Orange Money, PDF pro, suivi des retards), aperçu produit, tarifs, FAQ, CTA d'inscription, footer. SEO : metadata, Open Graph, `sitemap.ts`, `robots.ts`. Même design system que l'application.

### Phase 6 — Passe complète, sécurité, déploiement
1. **E2E Playwright** : inscription, onboarding, création client, facture (brouillon → émission), paiement partiel puis complet, PDF, lien public, déconnexion, accès refusé sans session.
2. **Sécurité** :
   - Audit RLS (aucune table sans policy ; `supabase db lint`).
   - Clé `service_role` uniquement côté serveur, jamais préfixée `NEXT_PUBLIC_`.
   - En-têtes : CSP, `X-Frame-Options`, `Referrer-Policy`, HSTS (`next.config.js`).
   - Token public de facture non devinable (UUID v4), révocable.
   - Validation des uploads (type MIME, taille).
   - Pas de fuite d'informations dans les messages d'erreur.
3. **Performance / accessibilité** : Lighthouse > 90, contraste, navigation clavier, labels de formulaires.
4. **Déploiement** : projet Supabase de production, `supabase db push`, variables d'environnement Vercel, URLs de redirection Auth, SMTP personnalisé (Resend) pour les emails d'auth, domaine.
5. **Retest en production** : rejouer le parcours E2E sur l'URL de production.

---

## 5. Hors MVP (prévu par le schéma, à faire ensuite)
Devis convertibles en facture, factures récurrentes, relances automatiques par email/WhatsApp, multi-utilisateurs par entreprise, multi-devises (EUR, USD, GNF…), export comptable CSV, paiement en ligne (Wave / PayDunya / CinetPay).

## 6. Choix par défaut retenus (à confirmer)
- Taux de TVA proposés : 18 % (défaut) et 0 % (exonéré), configurable dans les paramètres.
- Paiements partiels : oui.
- Une entreprise par compte pour le MVP.
- Envoi de facture : email avec PDF + lien public. WhatsApp : bouton « partager » avec le lien (sans API).

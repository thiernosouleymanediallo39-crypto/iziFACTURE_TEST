# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Read `AGENTS.md` too: this is Next.js 16, whose APIs differ from older versions (e.g. `proxy.ts` replaces `middleware.ts`, `params` is a Promise). Check `node_modules/next/dist/docs/` before writing Next-specific code.

## Commands

```bash
npm run dev
npm run build
npm run lint
npm run typecheck
npm test                                        # all unit tests (vitest run)
npx vitest run tests/unit/money.test.ts         # single file
npx vitest run -t "part of a test name"         # single test by name
npx eslint app actions components lib tests     # lint app code only
```

Vitest runs in a `node` environment and only picks up `tests/unit/**/*.test.ts`: pure logic, no component, database or E2E tests.

On Windows, run Vitest from a path with an uppercase drive letter (`C:\...`). From `c:\...` every file fails with `Cannot read properties of undefined (reading 'config')`.

`izisaas mobile money skills/` holds payment-provider reference examples, not app code; it is excluded from TypeScript and ESLint.

## Product

iziFACTURE is an invoicing SaaS for West African entrepreneurs (default currency XOF/FCFA, 18 % VAT, Wave / Orange Money / Free Money payments). UI text, error messages, code comments and SQL exceptions are in French; identifiers are in English.

`PLAN.md` is the original design document, useful for intent but not a description of the code. Notable differences: invoices get their number at creation, drafts included (not at issue); VAT is per invoice, not per line; issued invoices are editable through the update action/RPC; PDFs are generated in the browser. The `/onboarding` route, email sending through Resend, and the `/api` PDF route do not exist.

## Architecture

### Data flow

1. `proxy.ts` → `lib/supabase/proxy.ts` refreshes the session and redirects. Route classification lives in `lib/supabase/routes.ts`: **a new authenticated section must be added to `PROTECTED_ROUTE_PREFIXES`**. Without Supabase env vars, protected routes redirect to `/login`.
2. `app/(app)/layout.tsx` re-checks the user with `getUser()`, then `loadWorkspaceData()` (`lib/data/workspace.ts`) loads the company's *entire* dataset (clients, products, invoices, items, payments) at once.
3. `AppShell` passes it as `initialData` to `AppStoreProvider` in `lib/mock-store.tsx`. Pages under `app/(app)` are thin wrappers around a `*-client.tsx` component that reads from `useAppStore()`; they don't fetch data themselves.
4. Mutations: component → store method → Server Action in `actions/*` → Supabase. The action returns the full updated record, which the store merges into its state and announces with a toast. Changes are not optimistic.

Adding a mutation therefore usually touches the action, the store (interface, callback, and both the `useMemo` value and its dependency list) and the component.

**The "mock" names are historical.** `lib/mock-store.tsx` is the real Supabase-backed store (`useMockStore` is an alias of `useAppStore`), and `lib/mock-dashboard-data.ts` defines the live `InvoiceDisplayStatus` and `PaymentMethod` types.

### Server Actions

- Return `{ ok: true, ... } | { ok: false, error }` with a French, user-facing message rather than throwing.
- Start with `getActiveCompanyContext()` (includes the company row) or the lighter `getActiveCompanyId()`, validate with the Zod schemas in `lib/validation/schemas.ts`, and filter every query by `company_id` in addition to RLS.
- Recompute invoice totals on the server with `computeInvoiceTotals()`; never trust totals from the browser.
- Convert database rows with the `map*Row` functions in `lib/data/workspace.ts` (snake_case rows → camelCase records from `lib/types.ts`).

### Money

Amounts are integers in every currency (`bigint` in Postgres, no decimals even for EUR/USD). Invoice arithmetic belongs in `lib/invoice-math.ts` (BigInt, half-up rounding, quantities to 3 decimals, discount applied before VAT), which is shared by the live preview and the server. Format with `formatMoney(amount, currency)`.

### Invoice status

The database stores `draft | sent | paid | overdue | cancelled` plus an `is_delivered` flag. The UI uses the nine-value `InvoiceDisplayStatus`, which combines payment, delivery and lateness. The two conversions must stay in sync:

- DB → UI: `deriveDisplayStatus()` in `lib/data/workspace.ts` (a late invoice is normally derived from `due_date`)
- UI → DB: `displayStatusToDbFields()` in `actions/invoices.ts`

Labels and styles are in `STATUS_CONFIG` (`components/invoices/status-badge.tsx`). Changing the status has payment side effects in `updateInvoiceStatusAction`: marking as paid inserts a payment for the balance, and moving a fully paid invoice back to an unpaid status deletes its payments.

### Database (`supabase/migrations/`)

- Creating and updating invoices goes through the `create_invoice_with_items` / `update_invoice_with_items` RPCs: one atomic round trip that also handles numbering, the client snapshot, items, the deposit (create only) and the product catalogue upsert. Their current definitions are in `202612260002_fast_invoice_rpc_return_products.sql`.
- `invoices.amount_paid` and the paid status are maintained by the `payments_sync_invoice_totals` trigger. Insert or delete `payments` rows; don't write `amount_paid` directly.
- `next_invoice_number` allocates `PREFIX-YEAR-0001` numbers per company and year.
- A trigger on `auth.users` creates the profile, company and owner membership at signup. The app uses the user's first membership as the active company.
- RLS on tenant tables relies on `private.user_company_ids()`. RPCs run as `security invoker`, so RLS still applies.
- Clients and products are soft-deleted (`archived_at`); invoices are hard-deleted. Invoices display the client from `client_snapshot`, not the live client.
- After a schema change, add a new migration and update `lib/supabase/database.types.ts`.

### Credits and Maketou

Each company gets 15 free credits, and issuing an invoice costs 3. Rules live in `lib/credits.ts` (pack prices are only there; the cost and the welcome bonus are duplicated in the SQL, and a unit test checks they match).

- Postgres does the charging: the `invoices_charge_credits` trigger debits once, the first time an invoice leaves `draft`, and raises `INSUFFICIENT_CREDITS`. Any action that can issue an invoice must map that error with `isInsufficientCreditsError()`. Drafts are free, so their PDF and WhatsApp sharing is blocked in the invoice detail page.
- Subscriptions (`SUBSCRIPTION_PLANS`: 1, 7 or 30 days) are prepaid, never auto-renewed, and sold through the same purchase flow (`getOffer()`, `credit_purchases.subscription_days`). While `company_credits.subscription_until` is in the future the trigger charges 0 and the credit balance is kept; buying again extends the end date. Current SQL is in `202612290003_subscriptions.sql`.
- Credit tables are read-only for users. Only `lib/supabase/admin.ts` (secret key, bypasses RLS) writes purchases, and `complete_credit_purchase` credits a purchase exactly once.
- Purchase flow: `buyCreditsAction` → Maketou cart (`lib/maketou.ts`) → hosted payment page → webhook `app/api/webhooks/maketou` and/or the return to `/credits?achat=<id>`. Both call `settleCreditPurchase()`, which reads the cart status from Maketou's API; never trust the webhook body or the return URL. For the same reason an invalid webhook signature is only logged and rate limited, not rejected: a real payment (2026-12-29) was not settled by its webhook.
- A `payment_failed` cart can still become `completed`, so a purchase stays `pending` for 48 h and network or config errors never close it. Pending purchases are re-checked by the Credits page and by a daily Vercel cron (`app/api/cron/maketou`, `vercel.json`, needs `CRON_SECRET`).
- Maketou rejects `localhost` return URLs: test purchases on `http://localtest.me:3000` (log in there too). `npm run maketou:check` validates the key and the product without charging anything.
- `maketou-integration skill.md` is reference material and says Maketou has no webhooks; the official docs do document them.
- All packs use one Maketou product, which must be priced as « Prix libre »: the pack price is sent as `customerPrice`. Maketou does not return the amount paid and has no test mode.

### PDF

`lib/pdf/` renders with `@react-pdf/renderer` in the browser and is lazy-loaded; keep it out of static imports in page components.

WhatsApp links can't carry a file, so the share dialog uploads the PDF through `shareInvoicePdfAction` to the private `invoice-pdfs` bucket and puts a public `/i/<token>` link in the message. The token is an HMAC of the invoice id keyed by `SUPABASE_SECRET_KEY` (rotating the key changes future links; old ones keep working). The link shows the last PDF shared, is only created on an https origin, and dies when the invoice is deleted.

## Environment

Copy `.env.example` to `.env.local`. The app reads `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (falling back to `NEXT_PUBLIC_SUPABASE_ANON_KEY`) and `NEXT_PUBLIC_APP_URL`. Buying credits also needs `SUPABASE_SECRET_KEY`, `MAKETOU_API_KEY`, `MAKETOU_PRODUCT_ID` and `CRON_SECRET` (server only). `DATA_SOURCE` and the `RESEND_*` variables are listed there but not used by the code.

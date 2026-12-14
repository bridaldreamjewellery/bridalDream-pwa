# Bridal Dream Admin PWA: instructions for AI coding agents

You are helping build an offline-first admin app (PWA) for the Bridal Dream
jewellery shop. Staff use it on Android phones, often with no internet. It uses
the SAME Appwrite project as the customer website.

Read this whole file before writing code. Follow it exactly. For full code
examples, open `docs/pwaGuide.txt` and use the section number given in
brackets, for example [guide 10] = section 10 of that file.

## What the app does

- Create and edit products, with photos.
- Record walk-in counter sales.
- View website orders and update their status.
- Works fully offline. Saves everything on the phone first, then syncs to
  Appwrite when internet is back.

## Stack (do not add or swap libraries without asking)

- React (JavaScript + JSX, NOT TypeScript), Vite
- react-router v7. Import from `"react-router"` (not `react-router-dom`)
- react-hook-form + zod + @hookform/resolvers for ALL forms
- Dexie + dexie-react-hooks for local data (IndexedDB)
- Appwrite is reached two ways, chosen by the build: directly from the browser
  in development (`BRIDAL_DREAM_*` in `.env`), and through a Vercel function
  (`api/[...path].js`, `node-appwrite`) on the live site.
  **`docs/vercel.md` overrides this file on networking, env variables and hosting.**
- Tailwind CSS v4 (`@tailwindcss/vite`), tokens from `src/index.css`
- vite-plugin-pwa for the service worker and manifest
- lucide-react for icons
- Oxlint for linting

Do NOT add: Redux, Zustand, TanStack Query, axios, UI kits (MUI, Chakra,
shadcn), or any library that needs a server. Dexie replaces global state and
data fetching.

## Hard rules (never break these)

1. **Screens read only from Dexie.** Pages and components get data with
   `useLiveQuery`. They never call Appwrite and never show loading spinners
   for data that is on the phone.
2. **All writes go through `src/lib/repo/*`**, which call `writeLocalAndQueue`
   (local record + outbox line in ONE Dexie transaction) [guide 9].
3. **Only `src/lib/appwrite.js` (`apiFetch`) and `src/lib/gateway.js` talk to the
   network**, and only `sync.js` and `auth.js` use them. Components never call them.
4. **Make IDs on the device** with `ID.unique()`. Pass it as the Appwrite row
   id. This makes retries safe (no duplicate rows).
5. **Never delete rows.** Products become `status: "archived"`, sales become
   `status: "voided"`. The pull step cannot see deleted rows.
6. **Offline is normal, not an error.** A failed request is checked with
   `isNetworkError` [guide 6]. Network failures keep the outbox line and retry
   later. Never show them as an error message to the user.
7. **Never clear the outbox** on a 401, on logout, or on an error. Logout must
   refuse while changes are waiting.
8. **Stock:** the phone never writes a new stock number for a sale. Sales are
   append-only rows in `shop_sales`; a server function subtracts stock once
   [guide 13]. On screen, show last pulled stock minus unsent local sales.
9. **Do not use localStorage/sessionStorage for app data.** Use Dexie. (The
   `meta` table holds small settings.)
10. **No Appwrite API key anywhere in the browser code.** The `BRIDAL_DREAM_*`
    ids live only in the local `.env` (never committed). NEVER set a
    `BRIDAL_DREAM_*` or `VITE_*` variable in Vercel: the live build must contain
    no ids. The server-only variables are listed in `docs/vercel.md`.
11. **Service worker caches the app files and product photos only.** Never
    add runtime caching for Appwrite database or account requests.
12. **Appwrite SDK calls use object parameters**:
    `tables.createRow({ databaseId, tableId, rowId, data })`. If you are unsure of
    a method name or option, check the Appwrite docs. Do not guess. The Vercel
    function only offers the fixed routes it already has: do not turn it into a
    general proxy.
13. **Admin login is email + password only.** In gateway mode the session is an
    HttpOnly cookie: never read, store or send a token from JavaScript. Never use
    anonymous sessions or `ensureGuest()` (that is shop-only code).
14. **Money is whole rupees (integers).** Phone numbers use Pakistani format,
    normalised like `OrderService.normalizePhone` in the shop.

## Appwrite data (same project as the shop)

Tables (ids come from env): `products`, `sales` (discount campaigns, read
only in the admin), `orders` (website orders, admin reads and updates),
`shop_sales` (NEW, walk-in sales). Storage bucket for product images.

Product columns: name, slug, sku, description, category, productGroup, tags,
price, compareAtPrice, colors, material, sizeInfo, thumbnail, images, stock,
inStock, featured, newArrival, returnable, returnWindowDays, status, sortOrder.
Slug = slugified name + last 4 chars of the id.

Order statuses: pending, confirmed, processing, dispatched, delivered,
cancelled, returned. Admin may edit only: status, courier, trackingNumber,
cancelReason, paymentStatus, advanceAmount, confirmedAt, dispatchedAt,
deliveredAt.

`shop_sales` columns: receiptNumber (unique), items (JSON string, max 20000
chars), itemCount, subtotal, discountTotal, total, paymentMethod (cash, card,
transfer, credit), customerName, customerPhone, note, soldAt, deviceId,
createdBy, status (completed, voided). Full list: [guide 3.4].

Local Dexie tables: products, sales, orders, shop_sales, outbox, blobs, meta
[guide 8].

## Project layout

`websiteFileStructure.txt` lists the files. The project has moved on since it was
written, so check the real folders before creating anything.

```
src/
  main.jsx  App.jsx  index.css
  lib/        api.js  auth.js  db.js  sync.js  repo.js  backup.js
  schemas.js  hooks.js                          (zod schemas, small hooks)
  components/ Layout  SyncBar  PwaPrompts  ui
  pages/      Login  Dashboard  Products  ProductForm  NewSale
              SalesHistory  Orders  OrderDetail  Settings
api/
  [...path].js                                  (the Vercel gateway)
vercel.json
```

Put a new file in the folder that matches its job. Do not create other
top-level folders without asking.

## Coding conventions

- Function components and hooks. One component per file, named exports for
  helpers, default export for pages.
- Forms: `useForm` with `zodResolver`. Zod schema lives in `src/schemas/`.
  Error messages are short, plain sentences (for example "Please enter a price.").
- Design: follow the tokens in `src/index.css`. Never type hex colors in
  components. Use `bg-bg`, `bg-surface`, `text-text`, `text-muted`,
  `bg-accent text-on-accent`, `border-border`, etc. Panels `rounded-2xl border
  border-border bg-surface`; buttons and inputs `rounded-xl`; tap targets at
  least 44px; one primary button per section; no animations except short
  color transitions; sentence case text. Status colors (success, warning,
  error) always come with words.
- Mobile first. Design for a 360px wide phone, one-handed use.
- Plain, short comments that explain WHY. No dead code, no TODO spam.
- Keep functions small. Do not refactor files unrelated to the task.

## How to work

1. Work on ONE phase at a time (below). Do not start the next phase until the
   current "Done when" list passes.
2. Before coding, state in 2 to 5 lines which files you will create or change.
3. After coding, run `npm run lint` and `npm run build`. Fix all errors.
4. Test offline behaviour on the production build: `npm run build && npm run
   preview`, then DevTools > Network > Offline. The service worker does not
   behave like production in `npm run dev`.
5. Finish each task by listing the files changed and what to test by hand.
6. If something here conflicts with what the user asks, tell the user and ask.

## Ask the user before continuing when

- You need Appwrite ids, a table schema detail, or the contents of
  `functions/decrease-stock` (it is in the shop repo; you cannot see it).
- Stock rule: should `stock: 0` mean "not tracked" (current shop behaviour) or
  "sold out"? Recommended: add a `trackStock` boolean column. Do not decide
  alone.
- You would add a library not listed in Stack.

## Phases and "Done when"

**Phase 1: Skeleton and PWA**
Tailwind + `index.css` tokens copied from the shop, router with a Login and a
Dashboard placeholder, `vite.config.js` with VitePWA [guide 7], manifest, icons,
`public/_headers`.
Done when: build passes, Lighthouse says installable, app reloads offline.

**Phase 2: Data core**
`lib/appwrite.js`, `lib/gateway.js`, `lib/auth.js`, `lib/db.js`, `lib/sync.js` (outbox,
push, pull and the network-error check live here) and `lib/repo.js` are already
written for the products, sales (discount campaigns) and orders tables.
Still to build: SyncBar wiring, PwaPrompts, the login guard in App.jsx.
Done when: login works online and the app opens offline; a test write goes to
the outbox offline and reaches Appwrite once online, with no duplicates; a 401
or network drop loses nothing.

**Phase 3: Products**
Products list (local search and filter), ProductForm (react-hook-form + zod),
photo capture, resize and offline upload [guide 11], archive.
Done when: a product with a photo created offline appears in Appwrite and on
the shop website after reconnecting.

**Phase 4: Counter sales**
`shop_sales` repo, NewSale screen (search, cart, payment, receipt), history,
void, stock estimate [guide 13]. Counter prices use the shop's pure pricing
code (`SaleService.bestPrice` / `priceCart`) fed by local campaigns.
Done when: 3 offline sales sync once each; stock drops exactly once per sale.

**Phase 5: Website orders**
Orders list and detail, status updates through the outbox [guide 14].
Done when: an order status changed offline is applied after reconnecting.

**Phase 6: Polish**
Dashboard (totals calculated from Dexie), Sync issues screen (retry or discard
failed lines), final test checklist [guide 18], Vercel deploy (see `docs/vercel.md`).
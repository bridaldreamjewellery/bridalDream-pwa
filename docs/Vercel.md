# Vercel deployment and gateway: instructions for the coding agent

Read `../website functionality` first (it describes the working code). This
file ADDS to it. Where this file disagrees with `docs/AGENTS.md`,
`docs/pwaGuide.txt` or `websiteFileStructure.txt` about hosting, environment
variables or networking, THIS file wins. There is no Cloudflare in this
project any more.

## Goal

- The app is hosted on Vercel now and will move to normal web hosting later.
- Local development keeps working exactly as it does today: the browser talks
  to Appwrite directly using the `BRIDAL_DREAM_*` variables in `.env`.
- On Vercel, the live bundle must contain NO Appwrite ids. It calls `/api/*`
  on the same site instead, and a Vercel function holds the secrets.

## How the mode is chosen (no code switch to maintain)

`src/lib/gateway.js` exports `USE_GATEWAY = !import.meta.env.BRIDAL_DREAM_PROJECT_ID`.

- `.env` on a developer machine has `BRIDAL_DREAM_*` -> direct mode (current behaviour).
- Vercel has NO `BRIDAL_DREAM_*` variables -> the build has no ids -> gateway mode.

NEVER add a `BRIDAL_DREAM_*` or `VITE_*` variable in Vercel. Vite copies those
into the public JavaScript.

## Files added (already written, do not rewrite)

- `api/[...path].js`: the Vercel function (login, logout, me, table rows).
- `vercel.json`: Singapore region, single page app rewrite (never for `/api`),
  no-cache headers for the service worker and manifest.
- `src/lib/gateway.js`: `USE_GATEWAY`, `gatewayFetch()`, `gatewayAuth`.

## Changes to make (only what is listed)

1. **Dependencies.** `npm install node-appwrite` (a normal dependency, because
   the function needs it on Vercel). Remove anything Cloudflare:
   `npm uninstall @cloudflare/vite-plugin wrangler` if installed.

2. **Delete Cloudflare files** if they exist: `wrangler.jsonc`, `worker/`,
   `.dev.vars.sample`, and `src/lib/index.js` (the old Worker copy). If
   `vite.config.js` imports `@cloudflare/vite-plugin`, remove the import and
   the `cloudflare()` plugin. Keep `envPrefix` and the HTTPS plugin.

3. **`src/lib/appwrite.js`:**
   - Import `USE_GATEWAY` and `gatewayFetch` from `./gateway`.
   - Do NOT create the Appwrite `Client`, `Account` or `TablesDB` when
     `USE_GATEWAY` is true. `new Client().setEndpoint("")` throws at import
     time. Create them only in direct mode (lazily or behind the flag).
   - At the very top of `apiFetch(path, options)` add:
     `if (USE_GATEWAY) return gatewayFetch(path, options);`
     Keep the same return shape as direct mode: `{ rows }` for a pull,
     `{ row }` for a single row, `{ ok: true }` for create and update.
     Adapt `options` if `apiFetch` uses a different signature.
   - Keep exporting `ApiError` and `ID` (`ID.unique()` works without a client).

4. **`src/lib/auth.js`:** when `USE_GATEWAY` is true use `gatewayAuth` instead
   of the Appwrite SDK. It returns the user as `{ id, name, email, labels }`.
   - `login`: `user = await gatewayAuth.login(email, password)`. The server has
     already checked the `admin` label. Save the user in Dexie as today.
   - `checkSession`: offline -> cached user (unchanged). Online ->
     `gatewayAuth.me()`. A 401 or 403 clears the cached user. A network error
     (`code === 0`, or `code >= 500`) falls back to the cached user.
   - `logout`: keep the pending-changes check, then `gatewayAuth.logout()`,
     then clear Dexie as today.
   - Direct mode code stays unchanged.

5. **Do not** change `sync.js`, `db.js`, `repo.js`, the pages, or the Layout.
   They already go through `apiFetch`.

## Vercel environment variables (server only)

Set these in Vercel > Project > Settings > Environment Variables
(Production and Preview). They are read only by `api/[...path].js`:

```
APPWRITE_ENDPOINT
APPWRITE_PROJECT_ID
APPWRITE_DATABASE_ID
PRODUCTS_TABLE_ID
SALES_TABLE_ID
ORDERS_TABLE_ID
SHOP_SALES_TABLE_ID
APPWRITE_BUCKET_ID
APPWRITE_API_KEY
```

`APPWRITE_API_KEY`: Appwrite console > Overview > API keys > create a key with
ONLY the sessions scope (`sessions.write`). If login reports a scope error,
add `users.read`. Mark this variable as Sensitive in Vercel.

`APPWRITE_BUCKET_ID`: the product-images storage bucket id.

`SHOP_SALES_TABLE_ID`: the Appwrite `shop_sales` table id.

## Deploy steps

1. Push the project to GitHub (private repo).
2. vercel.com > Add New > Project > import the repo. Framework preset: Vite.
   Build command `npm run build`, output directory `dist`.
3. Add the nine variables above. Add no others.
4. Deploy. Open the `.vercel.app` address. Log in.
5. In gateway mode the Appwrite "Web platform" list is not needed (the server
   calls Appwrite, not the browser).
6. In Appwrite, configure the existing stock function to listen for:
   `databases.<database>.tables.<shop_sales>.rows.*.create` and
   `databases.<database>.tables.<shop_sales>.rows.*.update`. The create event
   subtracts the sale items once; the update event restores stock when a sale
   changes to `voided`.

## Check it works

- DevTools > Network: requests go to `/api/...` on your own address, and there
  are no calls to `cloud.appwrite.io` from the browser.
- `grep -r "6b1aa" dist/` finds nothing (no Appwrite ids in the build).
- Wrong password shows "Wrong email or password." A user without the `admin`
  label shows "This account cannot use the admin app."
- Create a product offline, reconnect: it reaches Appwrite once.
- If `/api/...` returns 404 on Vercel, the catch-all file name is not being
  picked up. Tell the user: do not guess a fix.

## Moving to normal web hosting later

A plain static host cannot run `api/`. There, build in DIRECT mode:

1. Put the `BRIDAL_DREAM_*` variables in `.env` and run `npm run build`.
   (The ids are then public in the bundle. This is normal for Appwrite and is
   protected by Appwrite permissions, not by hiding the ids.)
2. Upload the contents of `dist/`.
3. In Appwrite add the site's address as a Web platform.
4. Send every unknown address to `index.html` and keep the service worker
   fresh, with this `.htaccess` (Apache / cPanel):

```
RewriteEngine On
RewriteBase /
RewriteRule ^index\.html$ - [L]
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule . /index.html [L]

<FilesMatch "^(sw\.js|registerSW\.js|manifest\.webmanifest|index\.html)$">
  Header set Cache-Control "no-cache"
</FilesMatch>
```

HTTPS is required for the service worker and install. Use the host's free
SSL option.
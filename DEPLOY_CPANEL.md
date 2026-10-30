# cPanel deployment

## Prepared deployment archives

The repository root contains two deployment archives:

- `zeescents-frontend-cpanel.tar.gz` contains the built frontend files, including `.htaccess`, with its entries at the archive root (`index.html`, `assets/`, `.htaccess`). Extract it directly into the domain's document root (`public_html` or the domain's configured root) so `index.html` lands at the root, not in a nested `dist/` folder.

  The document root must contain only the **built** output. Never upload the `Frontend/` source tree (`src/`, `index.html`, `package.json`, `vite.config.js`) to it: the source `index.html` loads `/src/main.jsx`, and a browser cannot run untranspiled JSX. This shows up as a blank page with `Failed to load module script ... MIME type of "application/octet-stream"` in the console. Deleting the stray source files and extracting the archive at the root fixes it; no `.htaccess` MIME change is involved.
- `zeescents-backend-cpanel.tar.gz` contains `package.json`, `package-lock.json`, and `src/` at the archive root. Extract it into the Node.js application's root outside `public_html`.

The frontend archive was built with the API URL from `Frontend/.env.production`. Rebuild it after changing `VITE_API_BASE_URL`.

## Backend (Node.js Application)

1. In cPanel, create a MySQL database and user, then grant that user **All Privileges** on the database.
2. Upload `Backend` outside `public_html`. In **Setup Node.js App**, select the application's Node version, set the application root to that folder, and startup file to `app_wrapper.cjs` (the CommonJS launcher imports the ES module server in `src/server.js`).
3. Run `npm install --omit=dev` in the application root and run `npm run migrate` once.
4. Create the production `.env` from the documented variable list below. cPanel supplies `PORT`; do not hard-code a public port or expose the backend port in a URL.
5. Click **Restart Application** after every backend environment change.
6. After uploading a new backend archive, extract/overwrite the application files, run `npm install --omit=dev`, then `npm run migrate`. Migrations are tracked by filename, so only new ones run.

### Product video uploads

Admins can upload product reels up to **200MB**. The Node server allows 20 minutes per upload request, but the web server in front of it may cap request size or time first:

- **Apache / LiteSpeed:** make sure `LimitRequestBody` (or LiteSpeed's *Max Request Body Size*) is at least 210MB, or unset.
- **Nginx (if used as a proxy):** set `client_max_body_size 210M;` and raise `proxy_read_timeout` / `client_body_timeout`.
- Keep enough disk quota for `Backend/uploads` — each reel is typically 20–150MB. Replaced or removed videos are deleted automatically.

## Frontend (static site)

1. Set `Frontend/.env.production` to your public API URL, including `/api`, for example `VITE_API_BASE_URL=https://api.example.com/api`.
2. Run `npm run build` inside `Frontend`.
3. Upload the **contents** of `Frontend/dist` to the website document root (`public_html` or the domain's document root). The build includes `.htaccess`, which makes React refreshes and direct links work.

## Required production backend variables

`NODE_ENV=production`, `JWT_SECRET`, `FRONTEND_URL`, `APP_URL`, and `BACKEND_URL` are required for the API process to start. MySQL settings (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME`) are required for product, cart, order, and other database-backed features to work. Google OAuth (`CLIENT_ID`, `CLIENT_SECRET`) and email (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`) are optional until those features are used.

The API starts and serves `/api/health` even if MySQL is unavailable; the health response reports `database: "disconnected"` with HTTP 503 so deployment routing can be checked separately from database credentials.

Set `FRONTEND_URL` and `APP_URL` to the canonical storefront URL, and `FRONTEND_URLS` to the comma-separated storefront origins allowed by API CORS (for example `https://zeescents.com,https://www.zeescents.com`). Set `BACKEND_URL` to the public API origin without `/api`. In Google Cloud Console add `${BACKEND_URL}/api/auth/google/callback` as an authorized redirect URI.

The storefront's AI chat now uses the Node API route `/api/chat`; it no longer calls the separate Python chat app. Set `GROQ_API_KEY` and `GROQ_MODEL` in the Node application's private environment, then restart it. Never put the Groq key in frontend files, the public document root, or a frontend `.env` file.

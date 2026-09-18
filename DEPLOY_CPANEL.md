# cPanel deployment

## Backend (Node.js Application)

1. In cPanel, create a MySQL database and user, then grant that user **All Privileges** on the database.
2. Upload `Backend` outside `public_html`. In **Setup Node.js App**, select the application's Node version, set the application root to that folder, and startup file to `src/server.js`.
3. Run `npm install --omit=dev` in the application root and run `npm run migrate` once.
4. Create the production `.env` from the documented variable list below. cPanel supplies `PORT`; do not hard-code a public port or expose the backend port in a URL.
5. Click **Restart Application** after every backend environment change.

## Frontend (static site)

1. Set `Frontend/.env.production` to your public API URL, including `/api`, for example `VITE_API_BASE_URL=https://api.example.com/api`.
2. Run `npm run build` inside `Frontend`.
3. Upload the **contents** of `Frontend/dist` to the website document root (`public_html` or the domain's document root). The build includes `.htaccess`, which makes React refreshes and direct links work.

## Required production backend variables

`NODE_ENV=production`, `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `JWT_SECRET`, `FRONTEND_URL`, `APP_URL`, `BACKEND_URL`, `CLIENT_ID`, `CLIENT_SECRET`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, and `MAIL_FROM`.

Set `FRONTEND_URL` and `APP_URL` to the public storefront URL, and `BACKEND_URL` to the public API origin without `/api`. In Google Cloud Console add `${BACKEND_URL}/api/auth/google/callback` as an authorized redirect URI.

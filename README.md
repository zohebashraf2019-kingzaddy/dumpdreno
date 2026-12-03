# DUMPD Junk Removal — Reno & Sparks, NV

Static site + one Vercel serverless function (`/api/quote`) for the quote form.

## Deploy
Import the repo in Vercel (framework preset: **Other**, no build command).

## Quote form email (optional)
Add in Vercel → Settings → Environment Variables:
- `RESEND_API_KEY` — API key from resend.com
- `QUOTE_TO_EMAIL` — DUMPD's inbox (comma-separate for multiple)
- `QUOTE_FROM_EMAIL` — optional verified sender

Without these, the form falls back to "Text it to DUMPD" / call / Instagram DM buttons.

## Estimator prices
Edit the numbers at the top of the ESTIMATOR block in `app.js` (MIN, LOADS, ROOMS, ITEMS, PER_YD).

Website by [Nexora Digital](https://www.nexoradigital.live).

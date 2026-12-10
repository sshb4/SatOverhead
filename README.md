# Overhead — satellite passes over St. George, UT

Next.js app. Lists ISS, NOAA 15/18/19, and Tiangong passes over St. George
in the next 24 hours (above 10° elevation), with:

- **Direction to look** — rise / highest / set compass directions + degrees
- **Sky-path visualization** — the arc each satellite takes across the sky
- **Live speed + altitude** at each pass's highest point (from the TLE)
- **Satellite info** — who made it, why it's up there, size, launch year

Orbit data comes fresh from CelesTrak TLEs (`/api/tle`). Positions are
computed in the browser with satellite.js.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000

## Deploy (Vercel)

Push the folder to GitHub, import the repo in Vercel, deploy with defaults.
No environment variables needed for the website itself. Vercel gives you a
free URL automatically (like sat-tracker.vercel.app) — no need to buy a domain.

## Text alerts (Twilio) — framework

`/api/subscribe` and `/api/notify` are the framework for text alerts.
Nothing sends until Twilio is configured — no account is created by this code.

- `POST /api/subscribe` with `{"phone": "+14355550100"}` adds a number.
  **Capped at 5 subscribers** (`MAX_SUBSCRIBERS` in `lib/subscribers.js`).
- `GET /api/notify` is a dry run — shows what would be sent, sends nothing.
- `POST /api/notify` sends alerts for passes starting in the next 15 minutes.
  Point a cron (e.g. Vercel Cron, every 10 min) at it.

To turn alerts on, set these in Vercel → Settings → Environment Variables:

- `TWILIO_ACCOUNT_SID`
- `TWILIO_AUTH_TOKEN`
- `TWILIO_FROM_NUMBER` (your Twilio number, +1XXXXXXXXXX)

Subscriber list is in-memory for now — it resets on server restart. Swap in a
real store (Vercel KV, Upstash, a tiny DB) before opening signups beyond the 5.

## Later

- App version of this site.
- A separate, far more complex tracker just for the UT Core CubeSat.

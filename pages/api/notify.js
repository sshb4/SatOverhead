// /api/notify — text alerts for passes starting soon.
//
// GET  → dry run: shows what WOULD be sent, sends nothing.
// POST → sends for real (only if Twilio env vars are set, else reports why not).
//
// A cron (e.g. Vercel Cron every 10 min) can POST here to fire alerts for
// passes starting in the next 15 minutes.
import * as satellite from "satellite.js";
import { SATS, computePasses, alertText } from "../../lib/satellites";
import { listSubscribers } from "../../lib/subscribers";
import { twilioConfigured, sendSms } from "../../lib/twilio";

const WINDOW_MIN = 15;

async function upcomingPasses() {
  const now = new Date();
  const found = [];
  for (const s of SATS) {
    const r = await fetch(
      `https://celestrak.org/NORAD/elements/gp.php?CATNR=${s.catnr}&FORMAT=tle`
    );
    const lines = (await r.text()).trim().split("\n").map((l) => l.trim());
    if (!lines[1] || !lines[2]) continue;
    const satrec = satellite.twoline2satrec(lines[1], lines[2]);
    for (const p of computePasses(satrec, now, 1)) {
      const minsAway = (p.start - now) / 60000;
      if (minsAway >= 0 && minsAway <= WINDOW_MIN) {
        found.push({ ...p, name: s.name });
      }
    }
  }
  found.sort((a, b) => a.start - b.start);
  return found;
}

export default async function handler(req, res) {
  try {
    const passes = await upcomingPasses();
    const subscribers = listSubscribers();
    const messages = passes.map((p) => alertText(p));
    const dry = req.method !== "POST";

    if (dry) {
      return res.status(200).json({
        ok: true,
        dryRun: true,
        twilioConfigured: twilioConfigured(),
        subscribers: subscribers.length,
        passesInNext15Min: passes.length,
        wouldSend: messages,
      });
    }

    if (!twilioConfigured()) {
      return res.status(200).json({
        ok: false,
        reason: "twilio not configured — set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER",
        passesInNext15Min: passes.length,
        wouldSend: messages,
      });
    }

    const results = [];
    for (const to of subscribers) {
      for (const body of messages) {
        results.push({ to, ...(await sendSms(to, body)) });
      }
    }
    return res.status(200).json({ ok: true, sent: results });
  } catch (e) {
    return res.status(500).json({ error: "notify failed" });
  }
}

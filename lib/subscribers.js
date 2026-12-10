// Tiny subscriber store for text alerts.
//
// MAX_SUBSCRIBERS caps the list at 5 so a runaway signup can't burn
// through Twilio credit. The cap is enforced in pages/api/subscribe.js.
//
// NOTE: this lives in memory, so it resets when the server restarts.
// Swap it for a real store (Vercel KV, Upstash, a tiny DB) before
// opening signups to anyone beyond the 5.
export const MAX_SUBSCRIBERS = 5;

const subscribers = new Set();

function normalize(phone) {
  return String(phone || "").replace(/[\s\-().]/g, "");
}

export function addSubscriber(phone) {
  const n = normalize(phone);
  if (!/^\+\d{10,15}$/.test(n)) {
    return { ok: false, reason: "phone must be in +1XXXXXXXXXX format" };
  }
  if (subscribers.has(n)) {
    return { ok: false, reason: "already subscribed" };
  }
  if (subscribers.size >= MAX_SUBSCRIBERS) {
    return { ok: false, reason: `subscriber cap reached (${MAX_SUBSCRIBERS})` };
  }
  subscribers.add(n);
  return { ok: true, count: subscribers.size };
}

export function removeSubscriber(phone) {
  const n = normalize(phone);
  subscribers.delete(n);
  return { ok: true, count: subscribers.size };
}

export function listSubscribers() {
  return [...subscribers];
}

// POST /api/subscribe  { "phone": "+14355550100" }
// Adds a phone number to the text-alert list. Capped at 5 subscribers.
import { addSubscriber, listSubscribers, MAX_SUBSCRIBERS } from "../../lib/subscribers";

export default function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "POST only" });
  }
  const result = addSubscriber(req.body?.phone);
  if (!result.ok) {
    return res.status(result.reason.includes("cap") ? 429 : 400).json({
      ok: false,
      error: result.reason,
      count: listSubscribers().length,
      max: MAX_SUBSCRIBERS,
    });
  }
  return res.status(200).json({
    ok: true,
    count: result.count,
    max: MAX_SUBSCRIBERS,
  });
}

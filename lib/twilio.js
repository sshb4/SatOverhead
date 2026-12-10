// Twilio SMS sending, framework only.
// Nothing is sent unless these env vars are set (Vercel dashboard → Settings →
// Environment Variables). No Twilio account is created by this code.
//
//   TWILIO_ACCOUNT_SID
//   TWILIO_AUTH_TOKEN
//   TWILIO_FROM_NUMBER   (your Twilio phone number, +1XXXXXXXXXX)

export function twilioConfigured() {
  return Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_FROM_NUMBER
  );
}

export async function sendSms(to, body) {
  if (!twilioConfigured()) {
    return { sent: false, reason: "twilio not configured" };
  }
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const auth = Buffer.from(
    `${sid}:${process.env.TWILIO_AUTH_TOKEN}`
  ).toString("base64");
  const res = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        To: to,
        From: process.env.TWILIO_FROM_NUMBER,
        Body: body,
      }),
    }
  );
  if (!res.ok) {
    return { sent: false, reason: `twilio error ${res.status}` };
  }
  return { sent: true };
}

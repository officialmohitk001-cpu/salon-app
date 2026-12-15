// Confirmation email for online booking requests, sent through Resend's web API (no extra library).
import { showDate, showTime } from "./booking";

const WEEKDAY = (utc: string) =>
  new Date(utc).toLocaleDateString("en-GB", { weekday: "short", timeZone: "Asia/Kolkata" });

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

const KEEP_NOTE = "Keep this email: after you confirm, the same link lets you change or cancel your booking, up to 2 hours before.";

export function confirmationEmail(input: { salon: string; service: string; startsAt: string; link: string }) {
  const when = `${WEEKDAY(input.startsAt)} ${showDate(input.startsAt)}, ${showTime(input.startsAt)}`;
  const subject = `Confirm your booking at ${input.salon}`;
  const text = [
    `Please confirm your booking at ${input.salon}:`,
    `${input.service}, ${when}`,
    "",
    `Confirm here: ${input.link}`,
    "",
    "This link works for 30 minutes. If you didn't ask for this booking, ignore this email and nothing will be saved.",
    "",
    KEEP_NOTE,
  ].join("\n");
  const html = `<p>Please confirm your booking at <strong>${escapeHtml(input.salon)}</strong>:</p>
<p style="font-size:18px"><strong>${escapeHtml(input.service)}</strong>, ${escapeHtml(when)}</p>
<p><a href="${escapeHtml(input.link)}" style="display:inline-block;padding:12px 20px;background:#18181b;color:#fff;border-radius:8px;text-decoration:none">Confirm my booking</a></p>
<p style="color:#52525b">This link works for 30 minutes. If you didn't ask for this booking, ignore this email and nothing will be saved.</p>
<p style="color:#52525b">${KEEP_NOTE}</p>`;
  return { subject, text, html };
}

// Returns true only if Resend accepted the email.
export async function sendEmail(to: string, message: { subject: string; text: string; html: string }): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.error("RESEND_API_KEY is not set");
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        // shortcut: Resend's shared test sender only delivers to the account owner's own email; set EMAIL_FROM after verifying a domain.
        from: process.env.EMAIL_FROM || "Salon Booking <onboarding@resend.dev>",
        to: [to],
        ...message,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error("Resend refused the email", res.status);
    return res.ok;
  } catch {
    console.error("Resend could not be reached");
    return false;
  }
}

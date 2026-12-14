// WhatsApp click-to-chat (free, no API): opens WhatsApp with a ready message; the owner presses send.
import { showDate, showTime } from "./booking";

export function confirmationMessage(input: { customerName: string; service: string; salon: string; startsAt: string }): string {
  const firstName = input.customerName.trim().split(/\s+/)[0];
  const weekday = new Date(input.startsAt).toLocaleDateString("en-GB", { weekday: "short", timeZone: "Asia/Kolkata" });
  return `Hi ${firstName}, your ${input.service} at ${input.salon} is confirmed for ${weekday} ${showDate(input.startsAt)} at ${showTime(input.startsAt)}. See you soon!`;
}

// phone is stored as "+919876543210"; wa.me wants digits only.
export function whatsappLink(phone: string, message: string): string {
  return `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`;
}

import { expect, test } from "vitest";
import { confirmationMessage, whatsappLink } from "../../src/lib/whatsapp";

test("message has first name, service, salon, weekday, DD/MM/YYYY and 12-hour time", () => {
  expect(
    confirmationMessage({ customerName: "Priya Sharma", service: "Haircut", salon: "Glow Salon", startsAt: "2026-12-14T05:00:00+00:00" }),
  ).toBe("Hi Priya, your Haircut at Glow Salon is confirmed for Mon 14/12/2026 at 10:30 AM. See you soon!");
});

test("time is in Indian time, even just after midnight", () => {
  expect(
    confirmationMessage({ customerName: "Asha", service: "Facial", salon: "Glow", startsAt: "2026-12-14T18:45:00+00:00" }),
  ).toContain("Tue 15/12/2026 at 12:15 AM");
});

test("link uses digits only and safely encodes the message", () => {
  expect(whatsappLink("+919876543210", "Hi & bye? 50% #1")).toBe("https://wa.me/919876543210?text=Hi%20%26%20bye%3F%2050%25%20%231");
});

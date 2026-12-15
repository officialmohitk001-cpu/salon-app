import { expect, test } from "vitest";
import { confirmationEmail } from "../../src/lib/email";

const base = {
  salon: "Glow Salon",
  service: "Haircut",
  startsAt: "2026-12-15T08:30:00+00:00", // Tue 15/12/2026, 2:00 PM in India
  link: "https://example.test/book/confirm/abc123",
};

test("email says salon, service, Indian date and 12-hour time, with the link", () => {
  const email = confirmationEmail(base);
  expect(email.subject).toBe("Confirm your booking at Glow Salon");
  expect(email.text).toContain("Haircut, Tue 15/12/2026, 2:00 PM");
  expect(email.text).toContain("https://example.test/book/confirm/abc123");
  expect(email.html).toContain('href="https://example.test/book/confirm/abc123"');
  expect(email.html).toContain("Confirm my booking");
  expect(email.text).toContain("change or cancel your booking");
});

test("names typed by salons can't inject HTML into the email", () => {
  const email = confirmationEmail({ ...base, salon: '<img src=x onerror="alert(1)">', service: "Cut & Colour" });
  expect(email.html).not.toContain("<img");
  expect(email.html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
  expect(email.html).toContain("Cut &amp; Colour");
});

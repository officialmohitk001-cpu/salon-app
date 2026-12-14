import { existsSync } from "node:fs";
import { expect, test } from "vitest";
import manifest from "../../src/app/manifest";

test("app can be installed: name, full screen, opens at bookings, 192 and 512 icons that exist", () => {
  const m = manifest();
  expect(m).toMatchObject({ name: "Salon Booking", start_url: "/", display: "standalone" });
  const sizes = m.icons?.map((i) => i.sizes);
  expect(sizes).toContain("192x192");
  expect(sizes).toContain("512x512");
  for (const icon of m.icons ?? []) expect(existsSync(`public${icon.src}`)).toBe(true);
});

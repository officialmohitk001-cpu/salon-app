import { expect, test } from "vitest";
import { siteUrl } from "../../src/lib/site";

test("uses SITE_URL first", () => {
  expect(siteUrl({ SITE_URL: "https://bookings.example.in/", VERCEL_BRANCH_URL: "x.vercel.app" })).toBe("https://bookings.example.in");
});

test("uses Vercel's own address for test versions and LIVE", () => {
  expect(siteUrl({ VERCEL_ENV: "preview", VERCEL_BRANCH_URL: "salon-app-git-dev.vercel.app" })).toBe("https://salon-app-git-dev.vercel.app");
  expect(siteUrl({ VERCEL_ENV: "production", VERCEL_PROJECT_PRODUCTION_URL: "salon-app.vercel.app", VERCEL_BRANCH_URL: "x" })).toBe(
    "https://salon-app.vercel.app",
  );
});

test("localhost on your computer; nothing (fail closed) elsewhere", () => {
  expect(siteUrl({ NODE_ENV: "development" })).toBe("http://localhost:3000");
  expect(siteUrl({ NODE_ENV: "production" })).toBeNull();
});

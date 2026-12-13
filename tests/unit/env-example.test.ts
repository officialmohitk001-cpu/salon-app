import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

// .env.example is saved in git, so it must never hold real values.
test(".env.example has only empty values", () => {
  const lines = readFileSync(".env.example", "utf8")
    .split(/\r?\n/)
    .filter((l) => l.trim() && !l.startsWith("#"));
  expect(lines.length).toBeGreaterThan(0);
  for (const line of lines) expect(line).toMatch(/^[A-Z_]+=$/);
});

test("secret key is never exposed to the browser", () => {
  expect(readFileSync(".env.example", "utf8")).not.toMatch(/NEXT_PUBLIC_\w*SECRET/);
});

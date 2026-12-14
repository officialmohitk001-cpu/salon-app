// The app's own web address, from fixed settings only. Never from request headers, which a visitor can fake
// (that would let someone make emailed links point to another site).
export function siteUrl(env: Record<string, string | undefined> = process.env): string | null {
  if (env.SITE_URL) return env.SITE_URL.replace(/\/+$/, "");
  // Set by Vercel on every deployment.
  const vercelHost = env.VERCEL_ENV === "production" ? env.VERCEL_PROJECT_PRODUCTION_URL : env.VERCEL_BRANCH_URL;
  if (vercelHost) return `https://${vercelHost}`;
  if (env.NODE_ENV !== "production") return "http://localhost:3000";
  return null;
}

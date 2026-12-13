// The TEST Supabase project. Scripts that change data or create users refuse to run anywhere else.
export const TEST_PROJECT_REF = "ybtheiwqirxjzeszlqez";

export function assertTestDatabase(url: string | undefined): void {
  if (!url || !url.includes(TEST_PROJECT_REF)) {
    throw new Error("Refusing to run: this is not the TEST database. Check .env.local.");
  }
}

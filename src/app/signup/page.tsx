import Link from "next/link";
import { ActionForm, Field } from "@/components/action-form";
import { signUp } from "../login/actions";

export default function SignupPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 p-6">
      <h1 className="text-2xl font-semibold">Create an account</h1>
      <ActionForm action={signUp} submitLabel="Create account" pendingLabel="Creating…">
        <Field label="Email" name="email" type="email" autoComplete="email" required />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          hint="At least 8 characters."
          required
        />
      </ActionForm>
      <p className="text-center">
        Already have an account?{" "}
        <Link href="/login" className="font-medium underline">
          Sign in
        </Link>
      </p>
    </main>
  );
}

import { redirect } from "next/navigation";
import { ActionForm, Field } from "@/components/action-form";
import { requireUser } from "@/lib/salon";
import { signOut } from "../login/actions";
import { createSalon } from "./actions";

export default async function SetupPage() {
  const { supabase } = await requireUser();
  const { data } = await supabase.from("accounts").select("id").limit(1);
  if (data?.length) redirect("/");

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold">Set up your salon</h1>
      </div>
      <ActionForm action={createSalon} submitLabel="Save and continue">
        <Field label="Salon name" name="salonName" maxLength={100} required />
        <Field label="Branch name" name="branchName" defaultValue="Main" maxLength={100} required />
        <Field
          label="Branch phone (optional)"
          name="branchPhone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          hint="10-digit mobile number."
        />
      </ActionForm>
      <form action={signOut} className="mt-auto">
        <button type="submit" className="h-12 w-full rounded-lg border border-zinc-300 font-medium">
          Sign out
        </button>
      </form>
    </main>
  );
}

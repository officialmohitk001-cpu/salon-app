"use client";

import { startTransition, useActionState } from "react";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

export type ActionState = { error?: string; saved?: boolean };

/** A form that shows errors, blocks double taps and keeps what was typed when saving fails. */
export function ActionForm({
  action,
  submitLabel,
  children,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  submitLabel: string;
  children: React.ReactNode;
}) {
  const [state, run, pending] = useActionState(action, {});
  return (
    <form
      className="group/form grid gap-5"
      onSubmit={(event) => {
        // Not <form action>: React would clear the fields after an error.
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        startTransition(() => run(form));
      }}
    >
      {children}
      <div aria-live="polite" className="empty:hidden">
        {state.error && <p className="rounded-lg bg-destructive/10 p-3 text-destructive">{state.error}</p>}
        {state.saved && !pending && <p className="rounded-lg bg-green-100 p-3 text-green-900">{t.common.saved}</p>}
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? t.common.saving : submitLabel}
      </Button>
    </form>
  );
}

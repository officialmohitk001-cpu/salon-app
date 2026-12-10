"use client";

import { startTransition, useActionState } from "react";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { t } from "@/lib/i18n";
import { logIn } from "./actions";

export function LoginForm() {
  const [state, run, pending] = useActionState(logIn, {});
  return (
    <form
      className="grid gap-5"
      onSubmit={(event) => {
        // Not <form action>: React would clear the field after an error.
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        startTransition(() => run(form));
      }}
    >
      {state.mobile ? (
        <>
          <p>
            {t.login.sentTo} <strong>{state.mobile}</strong>.{" "}
            <button type="button" className="text-primary underline" onClick={() => window.location.reload()}>
              {t.login.change}
            </button>
          </p>
          <input type="hidden" name="mobile" value={state.mobile} />
          <Field key="code" label={t.login.code} htmlFor="code">
            <Input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus required />
          </Field>
        </>
      ) : (
        <Field key="mobile" label={t.login.mobile} htmlFor="mobile" hint={t.login.intro}>
          <Input id="mobile" name="mobile" type="tel" autoComplete="tel" placeholder="98765 43210" required />
        </Field>
      )}
      {state.error && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-destructive">{state.error}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? t.common.saving : state.mobile ? t.login.verify : t.login.send}
      </Button>
    </form>
  );
}

"use client";

import { startTransition, useActionState } from "react";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { t } from "@/lib/i18n";
import { setPassword } from "../actions";

export function PasswordForm() {
  const [state, run, pending] = useActionState(setPassword, {});
  return (
    <form
      className="grid gap-5"
      onSubmit={(event) => {
        // Not <form action>: React would clear the fields after an error.
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        startTransition(() => run(form));
      }}
    >
      {state.email ? (
        <>
          <p>
            {t.login.sentTo} <strong className="break-all">{state.email}</strong>.{" "}
            <button type="button" className="text-primary underline" onClick={() => window.location.reload()}>
              {t.login.change}
            </button>
          </p>
          <input type="hidden" name="email" value={state.email} />
          <Field key="code" label={t.login.code} htmlFor="code">
            <Input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus required />
          </Field>
          <Field key="password" label={t.login.newPassword} htmlFor="password" hint={t.login.passwordHint}>
            <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
          </Field>
        </>
      ) : (
        <Field key="email" label={t.login.email} htmlFor="email" hint={t.login.intro}>
          <Input id="email" name="email" type="email" autoComplete="username" required />
        </Field>
      )}
      {state.error && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-destructive">{state.error}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? t.common.saving : state.email ? t.login.savePassword : t.login.send}
      </Button>
    </form>
  );
}

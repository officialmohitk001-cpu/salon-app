"use client";

import { startTransition, useActionState, useEffect, useRef, type ReactNode } from "react";

export type FormState = { error?: string; message?: string; warning?: string } | undefined;
type Action = (state: FormState, form: FormData) => Promise<FormState>;

// A form that sends to the server, shows "Saving…" while waiting, then the error or success message.
export function ActionForm({
  action,
  submitLabel,
  pendingLabel = "Saving…",
  variant = "primary",
  clearOnSuccess = false,
  hideOnSuccess = false,
  children,
}: {
  action: Action;
  submitLabel: string;
  pendingLabel?: string;
  variant?: "primary" | "secondary";
  clearOnSuccess?: boolean;
  hideOnSuccess?: boolean;
  children?: ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (clearOnSuccess && state?.message) formRef.current?.reset();
  }, [state, clearOnSuccess]);

  return (
    // method="post": if tapped before the page finishes loading, typed details never end up in the web address.
    <form method="post"
      ref={formRef}
      className="flex flex-col gap-4"
      // Sent this way (not the action prop) so React doesn't wipe what was typed when there's an error.
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
        startTransition(() => formAction(data));
      }}
    >
      {children}
      {state?.error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">
          {state.error}
        </p>
      )}
      {state?.warning && !pending && (
        <div role="alert" className="flex flex-col gap-3 rounded-lg bg-amber-50 p-3 text-amber-900">
          <p>{state.warning}</p>
          <button type="submit" name="confirm" value="yes" className="h-12 rounded-lg border border-amber-900 font-medium">
            Save anyway
          </button>
        </div>
      )}
      {state?.message && !pending && (
        <p role="status" className="rounded-lg bg-green-50 p-3 text-green-800">
          {state.message}
        </p>
      )}
      {!(hideOnSuccess && state?.message) && (
      <button
        type="submit"
        disabled={pending}
        className={
          variant === "primary"
            ? "h-12 rounded-lg bg-brand px-4 font-medium text-white disabled:opacity-60"
            : "h-12 rounded-lg border border-zinc-300 px-4 font-medium text-zinc-900 disabled:opacity-60"
        }
      >
        {pending ? pendingLabel : submitLabel}
      </button>
      )}
    </form>
  );
}

export function Field({
  label,
  name,
  hint,
  ...input
}: { label: string; name: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-medium">{label}</span>
      <input
        name={name}
        className="h-12 rounded-lg border border-zinc-400 bg-white px-3 text-base text-zinc-900"
        {...input}
      />
      {hint && <span className="text-sm text-zinc-600">{hint}</span>}
    </label>
  );
}

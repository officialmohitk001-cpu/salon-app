"use client";

import { useState } from "react";
import { ActionForm, type FormState } from "@/components/action-form";

// Asks once more before an action that can't easily be undone, so one wrong tap can't do it.
export function ConfirmButton(props: {
  id: string;
  action: (state: FormState, form: FormData) => Promise<FormState>;
  label: string;
  question: string;
  yesLabel: string;
  pendingLabel: string;
  noLabel: string;
}) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className="h-12 rounded-lg border border-red-700 font-medium text-red-800">
        {props.label}
      </button>
    );
  }
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-red-200 p-4">
      <p className="font-medium">{props.question}</p>
      <ActionForm action={props.action} submitLabel={props.yesLabel} pendingLabel={props.pendingLabel} hideOnSuccess>
        <input type="hidden" name="id" value={props.id} />
      </ActionForm>
      <button type="button" onClick={() => setAsking(false)} className="h-12 rounded-lg border border-zinc-300 font-medium">
        {props.noLabel}
      </button>
    </div>
  );
}

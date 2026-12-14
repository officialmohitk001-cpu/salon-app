"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";

// Updates the list a moment after typing stops, by changing ?q= in the address.
export function SearchBox({ initial }: { initial: string }) {
  const router = useRouter();
  const [searching, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <label className="flex flex-col gap-1">
      <span className="font-medium">Search by name, phone or email</span>
      <input
        type="search"
        defaultValue={initial}
        placeholder="Priya or 98765"
        autoComplete="off"
        className="h-12 rounded-lg border border-zinc-400 bg-white px-3 text-base text-zinc-900"
        onChange={(event) => {
          const q = event.target.value;
          clearTimeout(timer.current);
          timer.current = setTimeout(() => {
            startTransition(() => router.replace(q.trim() ? `/customers?q=${encodeURIComponent(q)}` : "/customers"));
          }, 300);
        }}
      />
      <span className="h-5 text-sm text-zinc-600" aria-live="polite">
        {searching ? "Searching…" : ""}
      </span>
    </label>
  );
}

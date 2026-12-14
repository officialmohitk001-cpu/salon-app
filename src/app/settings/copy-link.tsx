"use client";

import { useState } from "react";

export function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState<"yes" | "failed" | null>(null);
  return (
    <div className="flex flex-col gap-2">
      <p className="break-all rounded-lg bg-zinc-100 p-3 font-mono text-sm">{url}</p>
      <button
        type="button"
        className="h-12 rounded-lg border border-zinc-300 font-medium"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setCopied("yes");
          } catch {
            setCopied("failed");
          }
        }}
      >
        {copied === "yes" ? "Copied ✓" : "Copy link"}
      </button>
      {copied === "failed" && <p className="text-sm text-zinc-600">Couldn&apos;t copy. Press and hold the link above to copy it.</p>}
    </div>
  );
}

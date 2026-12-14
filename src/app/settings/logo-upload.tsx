"use client";

import { startTransition, useActionState, useState } from "react";
import type { FormState } from "@/components/action-form";
import { removeLogo, uploadLogo } from "./actions";

const SIZE = 256; // pixels; plenty for a logo, and only a few KB to upload

// Crops the middle square of any photo and shrinks it to a small WebP file, in the phone's browser.
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  canvas.getContext("2d")!.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b && b.type === "image/webp" ? resolve(b) : reject(new Error("no webp"))), "image/webp", 0.85),
  );
}

export function LogoUpload({ currentUrl, salonName }: { currentUrl: string | null; salonName: string }) {
  const [state, upload, uploading] = useActionState(uploadLogo, undefined);
  const [removeState, remove, removing] = useActionState(removeLogo, undefined);
  const [preview, setPreview] = useState<{ url: string; blob: Blob } | null>(null);
  const [pickError, setPickError] = useState("");
  const shown = preview?.url ?? (removeState?.message ? null : currentUrl);
  const message: FormState = state ?? removeState;

  return (
    <div className="flex flex-col gap-3">
      <span className="font-medium">Logo (optional)</span>
      <div className="flex items-center gap-4">
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element -- tiny logo from our own storage; no resizing needed
          <img src={shown} alt={`${salonName} logo`} width={64} height={64} className="h-16 w-16 rounded-full border border-zinc-200 object-cover" />
        ) : (
          <span aria-hidden="true" className="flex h-16 w-16 items-center justify-center rounded-full bg-brand text-2xl font-semibold text-white">
            {salonName.trim().charAt(0).toUpperCase()}
          </span>
        )}
        <label className="flex min-h-12 cursor-pointer items-center rounded-lg border border-zinc-300 bg-white px-4 font-medium">
          Choose picture
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setPickError("");
              try {
                const blob = await shrink(file);
                setPreview({ url: URL.createObjectURL(blob), blob });
              } catch {
                setPickError("That picture couldn't be opened. Please try a JPG or PNG photo.");
              }
            }}
          />
        </label>
      </div>
      {pickError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">{pickError}</p>}
      {message?.error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">{message.error}</p>}
      {message?.message && !uploading && !removing && (
        <p role="status" className="rounded-lg bg-green-50 p-3 text-green-800">{message.message}</p>
      )}
      {preview && (
        <button
          type="button"
          disabled={uploading}
          onClick={() => {
            const data = new FormData();
            data.append("logo", new File([preview.blob], "logo.webp", { type: "image/webp" }));
            startTransition(() => upload(data));
            setPreview(null);
          }}
          className="h-12 rounded-lg bg-brand px-4 font-medium text-white disabled:opacity-60"
        >
          {uploading ? "Saving…" : "Save logo"}
        </button>
      )}
      {!preview && currentUrl && !removeState?.message && (
        <button
          type="button"
          disabled={removing}
          onClick={() => startTransition(() => remove())}
          className="h-12 rounded-lg border border-zinc-300 bg-white px-4 font-medium disabled:opacity-60"
        >
          {removing ? "Removing…" : "Remove logo"}
        </button>
      )}
    </div>
  );
}

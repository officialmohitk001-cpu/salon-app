"use client";

// Shown when a page fails to load. Never shows the raw error to the user.
export default function Error({ retry }: { error: Error; retry: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-xl font-semibold">Something went wrong</h1>
      <p className="text-zinc-600">Please check your internet and try again.</p>
      <button type="button" onClick={() => retry()} className="h-12 rounded-lg bg-zinc-900 px-6 font-medium text-white">
        Try again
      </button>
    </main>
  );
}

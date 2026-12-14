// Shown while a page loads: grey shapes where the content will appear, so the screen doesn't jump.
export default function Loading() {
  const block = "rounded-xl bg-zinc-200 motion-safe:animate-pulse";
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 p-6" aria-busy="true" aria-label="Loading">
      <div className={`${block} h-8 w-2/3`} />
      <div className={`${block} h-12`} />
      <div className={`${block} mt-2 h-6 w-1/2`} />
      <div className={`${block} h-20`} />
      <div className={`${block} h-20`} />
      <div className={`${block} h-20`} />
      <span className="sr-only">Loading…</span>
    </main>
  );
}

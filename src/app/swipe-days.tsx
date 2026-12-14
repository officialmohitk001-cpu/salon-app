"use client";

import { useRouter } from "next/navigation";
import { useRef, type ReactNode } from "react";

// Swipe left for the next day, right for the previous one. The ‹ › buttons do the same for anyone who can't swipe.
export function SwipeDays({ prev, next, children }: { prev: string; next: string; children: ReactNode }) {
  const router = useRouter();
  const start = useRef<{ x: number; y: number } | null>(null);
  return (
    <section
      className="flex flex-col gap-4"
      onTouchStart={(e) => (start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
      onTouchEnd={(e) => {
        if (!start.current) return;
        const dx = e.changedTouches[0].clientX - start.current.x;
        const dy = e.changedTouches[0].clientY - start.current.y;
        start.current = null;
        // Mostly sideways and long enough, so scrolling up and down never changes the day.
        if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) router.push(dx < 0 ? next : prev);
      }}
    >
      {children}
    </section>
  );
}

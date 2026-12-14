// Day calendar maths: where each booking sits on the timeline, side-by-side lanes for overlaps, and how full the day is.
import { toUtc } from "./booking";

export type Span = { start: number; end: number }; // minutes from midnight (Indian time)

// "13:30" -> 810
export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

// A stored UTC time as minutes from midnight of that Indian date (can be below 0 or above 1440 for other days).
export function minutesOnDay(date: string, utc: string): number {
  return Math.round((Date.parse(utc) - toUtc(date, "00:00").getTime()) / 60_000);
}

// Gives each item a lane (0, 1, 2…) so overlapping items sit side by side; lanes = how many share its overlap group.
export function assignLanes<T extends Span>(items: T[]): (T & { lane: number; lanes: number })[] {
  const sorted = [...items].sort((a, b) => a.start - b.start || b.end - a.end);
  const out: (T & { lane: number; lanes: number })[] = [];
  let group: (T & { lane: number; lanes: number })[] = [];
  let groupEnd = -Infinity;
  const close = () => {
    const lanes = Math.max(0, ...group.map((g) => g.lane)) + 1;
    for (const g of group) g.lanes = lanes;
    group = [];
  };
  for (const item of sorted) {
    if (item.start >= groupEnd) close();
    const laneEnds = new Map<number, number>();
    for (const g of group) laneEnds.set(g.lane, Math.max(laneEnds.get(g.lane) ?? -Infinity, g.end));
    let lane = 0;
    while ((laneEnds.get(lane) ?? -Infinity) > item.start) lane++;
    const placed = { ...item, lane, lanes: 1 };
    group.push(placed);
    out.push(placed);
    groupEnd = Math.max(groupEnd, item.end);
  }
  close();
  return out;
}

// Booked minutes inside opening hours (outside the break), counting overlapping bookings once, as a share of open time.
export function busyShare(busy: Span[], open: Span | null, breakTime: Span | null): { bookedMinutes: number; openMinutes: number; percent: number } {
  if (!open) return { bookedMinutes: 0, openMinutes: 0, percent: 0 };
  const cut = (s: Span): Span[] => {
    const inside = { start: Math.max(s.start, open.start), end: Math.min(s.end, open.end) };
    if (inside.end <= inside.start) return [];
    if (!breakTime || breakTime.end <= inside.start || breakTime.start >= inside.end) return [inside];
    return [
      { start: inside.start, end: Math.min(inside.end, breakTime.start) },
      { start: Math.max(inside.start, breakTime.end), end: inside.end },
    ].filter((p) => p.end > p.start);
  };
  const pieces = busy.flatMap(cut).sort((a, b) => a.start - b.start);
  let bookedMinutes = 0;
  let reached = -Infinity;
  for (const p of pieces) {
    const from = Math.max(p.start, reached);
    if (p.end > from) bookedMinutes += p.end - from;
    reached = Math.max(reached, p.end);
  }
  const openMinutes = cut(open).reduce((sum, p) => sum + p.end - p.start, 0);
  return { bookedMinutes, openMinutes, percent: openMinutes ? Math.round((bookedMinutes / openMinutes) * 100) : 0 };
}

// "4h 30m", "45m", "2h"
export function showDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && `${h}h`, m && `${m}m`].filter(Boolean).join(" ") || "0m";
}

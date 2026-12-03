import {
  addDays,
  differenceInCalendarDays,
  differenceInMinutes,
  endOfDay,
  format,
  isSameDay,
  isValid,
  parseISO,
  startOfDay,
} from "date-fns";
import type { WorkItem, WorkStatus } from "./types";

export function toDate(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const d = parseISO(iso);
  return isValid(d) ? d : null;
}

export function isFinished(status: WorkStatus): boolean {
  return (
    status === "graded" ||
    status === "submitted" ||
    status === "late" ||
    status === "excused" ||
    status === "done"
  );
}

/** Short time like "11:59 PM" or "9 AM". */
export function timeLabel(d: Date): string {
  return d.getMinutes() === 0 ? format(d, "h a") : format(d, "h:mm a");
}

/** Human label for a due date relative to now: "Due in 45 min", "Today 11:59 PM", "Tue 9 AM", "Overdue · 2 days". */
export function dueLabel(iso: string | null, now: Date = new Date()): string {
  const d = toDate(iso);
  if (!d) return "No due date";
  const mins = differenceInMinutes(d, now);
  const days = differenceInCalendarDays(d, now);
  if (mins < 0) {
    const ago = differenceInCalendarDays(now, d);
    if (ago === 0) return `Was due ${timeLabel(d)}`;
    if (ago === 1) return `Was due yesterday ${timeLabel(d)}`;
    return `Was due ${format(d, "MMM d")}`;
  }
  if (mins < 60) return `Due in ${Math.max(1, mins)} min`;
  if (days === 0) return `Due today ${timeLabel(d)}`;
  if (days === 1) return `Due tomorrow ${timeLabel(d)}`;
  if (days < 7) return `Due ${format(d, "EEE")} ${timeLabel(d)}`;
  return `Due ${format(d, "MMM d")} ${timeLabel(d)}`;
}

/** Short relative "time ago" label for posted/graded timestamps. */
export function agoLabel(iso: string | null, now: Date = new Date()): string {
  const d = toDate(iso);
  if (!d) return "";
  const mins = Math.max(0, differenceInMinutes(now, d));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  if (mins < 60 * 24) return `${Math.floor(mins / 60)}h ago`;
  const days = differenceInCalendarDays(now, d);
  if (days < 7) return `${days}d ago`;
  return format(d, "MMM d");
}

export function fullDateLabel(iso: string | null): string {
  const d = toDate(iso);
  return d ? format(d, "EEE, MMM d, yyyy 'at' h:mm a") : "—";
}

export function dayKey(d: Date): string {
  return format(d, "yyyy-MM-dd");
}

export type Buckets = {
  overdue: WorkItem[];
  today: WorkItem[];
  tomorrow: WorkItem[];
  week: WorkItem[];
  later: WorkItem[];
};

/** Groups unfinished work for the Today screen. */
export function bucketWork(items: WorkItem[], now: Date = new Date()): Buckets {
  const b: Buckets = { overdue: [], today: [], tomorrow: [], week: [], later: [] };
  const tomorrow = addDays(now, 1);
  const weekEnd = endOfDay(addDays(now, 7));
  for (const item of items) {
    if (isFinished(item.status) || item.type === "announcement") continue;
    const d = toDate(item.dueAt);
    if (!d) {
      b.later.push(item);
      continue;
    }
    if (d < now) {
      // Only gradable items can be "overdue"; past events/notes just drop off.
      if (
        item.status === "missing" ||
        item.type === "assignment" ||
        item.type === "quiz" ||
        item.type === "discussion"
      )
        b.overdue.push(item);
    } else if (isSameDay(d, now)) b.today.push(item);
    else if (isSameDay(d, tomorrow)) b.tomorrow.push(item);
    else if (d <= weekEnd) b.week.push(item);
    else b.later.push(item);
  }
  return b;
}

/** Grid of days (Sunday-first, 6 weeks) covering the month that contains `month`. */
export function monthGrid(month: Date): Date[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const start = addDays(first, -first.getDay());
  return Array.from({ length: 42 }, (_, i) => startOfDay(addDays(start, i)));
}

export function groupByDay<T extends { dueAt: string | null }>(items: T[]): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const d = toDate(item.dueAt);
    if (!d) continue;
    const key = dayKey(d);
    const list = map.get(key);
    if (list) list.push(item);
    else map.set(key, [item]);
  }
  return map;
}

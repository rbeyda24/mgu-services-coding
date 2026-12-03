import { bucketWork, type Buckets } from "./dates";
import { compareDue } from "./normalize";
import type { Dashboard, WorkItem } from "./types";

export type TodayView = Buckets & { missing: WorkItem[] };

/** Same assignment can appear as "quiz:12" in the planner and "assignment:34" in missing. */
export function dedupeKey(item: WorkItem): string {
  return item.assignmentId ? `a:${item.courseId ?? ""}:${item.assignmentId}` : item.key;
}

/**
 * Builds the Today screen: Canvas's missing list merged with planner items flagged
 * missing (deduped), and the rest bucketed by due date without repeating missing work.
 */
export function buildToday(d: Pick<Dashboard, "planner" | "missing">, now: Date): TodayView {
  const plannerByKey = new Map(d.planner.map((i) => [dedupeKey(i), i]));
  const missingMap = new Map<string, WorkItem>();
  for (const item of d.missing) {
    const k = dedupeKey(item);
    const fromPlanner = plannerByKey.get(k);
    // A planner copy that's already submitted/graded wins over a stale missing flag.
    if (fromPlanner && fromPlanner.status !== "missing" && fromPlanner.status !== "open") continue;
    missingMap.set(k, fromPlanner ? { ...fromPlanner, status: "missing" } : item);
  }
  for (const item of d.planner)
    if (item.status === "missing") missingMap.set(dedupeKey(item), item);
  const missing = [...missingMap.values()].sort(compareDue);
  const rest = d.planner.filter((i) => !missingMap.has(dedupeKey(i)));
  return { ...bucketWork(rest, now), missing };
}

/** Removes courses the student chose to hide (and everything belonging to them). */
export function withoutHidden<T extends { courseId: string | null }>(
  items: T[],
  hidden: string[],
): T[] {
  if (!hidden.length) return items;
  const set = new Set(hidden);
  return items.filter((i) => !i.courseId || !set.has(i.courseId));
}

export function visibleDashboard(d: Dashboard, hidden: string[]): Dashboard {
  if (!hidden.length) return d;
  const set = new Set(hidden);
  return {
    ...d,
    courses: d.courses.filter((c) => !set.has(c.id)),
    planner: withoutHidden(d.planner, hidden),
    missing: withoutHidden(d.missing, hidden),
    announcements: withoutHidden(d.announcements, hidden),
    recentGrades: d.recentGrades.filter((g) => !set.has(g.courseId)),
  };
}

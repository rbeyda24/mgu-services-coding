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

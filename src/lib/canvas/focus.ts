// "Do next" ranking: which unfinished work deserves attention first.
// A transparent heuristic, not a black box: every pick comes with its reasons.
import { differenceInMinutes } from "date-fns";

import { isFinished, toDate } from "./dates";
import type { CourseSummary, WorkItem } from "./types";

export type FocusPick = { item: WorkItem; score: number; reasons: string[] };

const GRADABLE = new Set(["assignment", "quiz", "discussion"]);

export function rankFocus(
  items: WorkItem[],
  courses: CourseSummary[],
  now: Date,
  targets: Record<string, number> = {},
  limit = 3,
): FocusPick[] {
  const byId = new Map(courses.map((c) => [c.id, c]));
  const picks: FocusPick[] = [];
  const seen = new Set<string>();

  for (const item of items) {
    if (seen.has(item.key) || isFinished(item.status) || !GRADABLE.has(item.type)) continue;
    seen.add(item.key);
    const due = toDate(item.dueAt);
    const missing = item.status === "missing";
    const minutes = due ? differenceInMinutes(due, now) : null;
    // Only the next week, plus anything missing or past due.
    if (!missing && (minutes === null || minutes > 7 * 24 * 60)) continue;

    const reasons: string[] = [];
    let score = 0;

    if (missing) {
      score += 70;
      reasons.push("Missing — may still earn late credit");
    } else if (minutes !== null && minutes < 0) {
      score += 60;
      reasons.push("Past due");
    } else if (minutes !== null) {
      const hours = minutes / 60;
      score += 100 * Math.exp(-hours / 36);
      if (hours < 24)
        reasons.push(hours < 1 ? "Due within the hour" : `Due in ${Math.round(hours)}h`);
    }

    const pts = item.pointsPossible ?? 0;
    if (pts > 0) {
      score += (Math.log10(1 + pts) / 2) * 30; // 0–30, 100 pts ≈ 30
      if (pts >= 50) reasons.push(`Worth ${pts} points`);
    }

    const course = item.courseId ? byId.get(item.courseId) : undefined;
    const grade = course && !course.hideFinalGrades ? course.currentScore : null;
    const target = item.courseId ? targets[item.courseId] : undefined;
    if (grade !== null && target !== undefined && grade < target) {
      score += 18;
      reasons.push(`${course!.name} is below your ${target}% goal`);
    } else if (grade !== null && grade < 70) {
      score += 20;
      reasons.push(`Helps your lowest grade (${Math.round(grade)}%)`);
    } else if (grade !== null && grade < 80) {
      score += 10;
    }

    if (!reasons.length) reasons.push("Coming up this week");
    picks.push({ item, score, reasons });
  }

  return picks.sort((a, b) => b.score - a.score).slice(0, limit);
}

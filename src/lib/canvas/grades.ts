// Grade math that mirrors how Canvas calculates a "current" grade: only graded,
// counted assignments contribute, drop rules apply per group, and weighted courses
// rescale by the weights of groups that have grades.
import type { AssignmentGroup, CourseAssignment } from "./types";

export type GroupResult = {
  id: string;
  name: string;
  weight: number;
  earned: number;
  possible: number;
  percent: number | null;
  gradedCount: number;
  totalCount: number;
  droppedIds: string[];
};

export type CourseGradeResult = {
  percent: number | null;
  groups: GroupResult[];
};

type Scored = { id: string; score: number; possible: number };

function countedScores(assignments: CourseAssignment[]): Scored[] {
  const out: Scored[] = [];
  for (const a of assignments) {
    const s = a.submission;
    if (a.omitFromFinalGrade || !s || s.excused || s.score === null) continue;
    out.push({ id: a.id, score: s.score, possible: Math.max(0, a.pointsPossible ?? 0) });
  }
  return out;
}

const ratio = (x: Scored) => (x.possible > 0 ? x.score / x.possible : Number.POSITIVE_INFINITY);

/** Applies Canvas-style drop rules; always keeps at least one graded item. */
export function applyDrops(
  scores: Scored[],
  rules: AssignmentGroup["rules"],
): { kept: Scored[]; dropped: string[] } {
  const never = new Set(rules.neverDrop);
  const locked = scores.filter((s) => never.has(s.id));
  let candidates = scores.filter((s) => !never.has(s.id)).sort((a, b) => ratio(a) - ratio(b));
  const dropped: string[] = [];
  const canDrop = () => locked.length + candidates.length > 1;
  for (let i = 0; i < rules.dropLowest && candidates.length && canDrop(); i++) {
    dropped.push(candidates.shift()!.id);
  }
  for (let i = 0; i < rules.dropHighest && candidates.length && canDrop(); i++) {
    dropped.push(candidates.pop()!.id);
  }
  candidates = [...candidates, ...locked];
  return { kept: candidates, dropped };
}

export function computeGroup(group: AssignmentGroup): GroupResult {
  const scores = countedScores(group.assignments);
  const { kept, dropped } = applyDrops(scores, group.rules);
  const earned = kept.reduce((sum, s) => sum + s.score, 0);
  const possible = kept.reduce((sum, s) => sum + s.possible, 0);
  return {
    id: group.id,
    name: group.name,
    weight: group.weight,
    earned,
    possible,
    percent: possible > 0 ? (earned / possible) * 100 : kept.length && earned > 0 ? 100 : null,
    gradedCount: scores.length,
    totalCount: group.assignments.filter((a) => !a.omitFromFinalGrade).length,
    droppedIds: dropped,
  };
}

export function computeCourseGrade(
  groups: AssignmentGroup[],
  weighted: boolean,
): CourseGradeResult {
  const results = groups.map(computeGroup);
  if (weighted) {
    const active = results.filter((g) => g.percent !== null && g.weight > 0);
    const totalWeight = active.reduce((s, g) => s + g.weight, 0);
    const percent =
      totalWeight > 0
        ? active.reduce((s, g) => s + g.weight * (g.percent as number), 0) / totalWeight
        : null;
    return { percent, groups: results };
  }
  const earned = results.reduce((s, g) => s + g.earned, 0);
  const possible = results.reduce((s, g) => s + g.possible, 0);
  return { percent: possible > 0 ? (earned / possible) * 100 : null, groups: results };
}

const SCALE: [number, string][] = [
  [93, "A"],
  [90, "A-"],
  [87, "B+"],
  [83, "B"],
  [80, "B-"],
  [77, "C+"],
  [73, "C"],
  [70, "C-"],
  [67, "D+"],
  [63, "D"],
  [60, "D-"],
];

/** A common US letter scale; used only when Canvas doesn't send the course's own letter. */
export function letterFor(percent: number | null): string | null {
  if (percent === null || !Number.isFinite(percent)) return null;
  for (const [min, letter] of SCALE) if (percent >= min - 1e-9) return letter;
  return "F";
}

export type Tone = "great" | "good" | "ok" | "low" | "none";

export function toneFor(percent: number | null): Tone {
  if (percent === null || !Number.isFinite(percent)) return "none";
  if (percent >= 90) return "great";
  if (percent >= 80) return "good";
  if (percent >= 70) return "ok";
  return "low";
}

export function formatPercent(percent: number | null, digits = 1): string {
  if (percent === null || !Number.isFinite(percent)) return "—";
  return `${percent.toFixed(digits).replace(/\.0+$/, "")}%`;
}

export function formatPoints(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return Number.isInteger(value)
    ? String(value)
    : value.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}

/** Average of course scores that exist (for the Grades overview). */
export function averageScore(scores: (number | null)[]): number | null {
  const valid = scores.filter((s): s is number => s !== null && Number.isFinite(s));
  return valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : null;
}

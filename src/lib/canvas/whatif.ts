// "What if" projections on top of the Canvas-style grade math in ./grades.
import { computeCourseGrade } from "./grades";
import type { AssignmentGroup, CourseAssignment } from "./types";

/** Hypothetical scores by assignment id (points, not percent). */
export type Hypotheticals = Record<string, number>;

/** Ungraded work that will count toward the grade once scored. */
export function remainingAssignments(groups: AssignmentGroup[]): CourseAssignment[] {
  return groups.flatMap((g) =>
    g.assignments.filter((a) => {
      const s = a.submission;
      return (
        !a.omitFromFinalGrade &&
        (a.pointsPossible ?? 0) > 0 &&
        !(s && (s.excused || s.score !== null))
      );
    }),
  );
}

/** Returns groups with hypothetical scores applied as if they were graded. */
export function withHypotheticals(
  groups: AssignmentGroup[],
  hyp: Hypotheticals,
): AssignmentGroup[] {
  const ids = Object.keys(hyp);
  if (!ids.length) return groups;
  return groups.map((g) => ({
    ...g,
    assignments: g.assignments.map((a) => {
      const value = hyp[a.id];
      if (value === undefined || !Number.isFinite(value)) return a;
      return {
        ...a,
        status: "graded" as const,
        submission: {
          score: value,
          grade: null,
          submittedAt: a.submission?.submittedAt ?? null,
          gradedAt: null,
          late: false,
          missing: false,
          excused: false,
          hidden: false,
          workflowState: "graded",
          attempt: a.submission?.attempt ?? null,
        },
      };
    }),
  }));
}

export function projectGrade(
  groups: AssignmentGroup[],
  weighted: boolean,
  hyp: Hypotheticals = {},
): number | null {
  return computeCourseGrade(withHypotheticals(groups, hyp), weighted).percent;
}

/** Grade range if every remaining assignment scores 0% (worst) or 100% (best). */
export function gradeRange(
  groups: AssignmentGroup[],
  weighted: boolean,
  hyp: Hypotheticals = {},
): { worst: number | null; best: number | null } {
  const remaining = remainingAssignments(groups).filter((a) => hyp[a.id] === undefined);
  const zeros: Hypotheticals = { ...hyp };
  const fulls: Hypotheticals = { ...hyp };
  for (const a of remaining) {
    zeros[a.id] = 0;
    fulls[a.id] = a.pointsPossible ?? 0;
  }
  return {
    worst: projectGrade(groups, weighted, zeros),
    best: projectGrade(groups, weighted, fulls),
  };
}

export type Needed =
  | { kind: "secured" }
  | { kind: "impossible"; max: number | null }
  | { kind: "need"; score: number; percent: number };

/**
 * Lowest score on `assignmentId` that brings the course to `target` percent, holding
 * everything else (including other hypotheticals) fixed. The projected grade never
 * decreases as that score rises, so a bisection search is rounded up to 0.1 points.
 */
export function scoreNeeded(
  groups: AssignmentGroup[],
  weighted: boolean,
  assignmentId: string,
  target: number,
  hyp: Hypotheticals = {},
): Needed {
  const assignment = groups.flatMap((g) => g.assignments).find((a) => a.id === assignmentId);
  const possible = assignment?.pointsPossible ?? 0;
  if (!assignment || possible <= 0) return { kind: "impossible", max: null };
  const at = (score: number) =>
    projectGrade(groups, weighted, { ...hyp, [assignmentId]: score }) ?? 0;
  const eps = 1e-9;
  if (at(0) >= target - eps) return { kind: "secured" };
  const max = at(possible);
  if (max < target - eps) return { kind: "impossible", max };
  let lo = 0;
  let hi = possible;
  for (let i = 0; i < 60 && hi - lo > 0.001; i++) {
    const mid = (lo + hi) / 2;
    if (at(mid) >= target - eps) hi = mid;
    else lo = mid;
  }
  // Round to 0.1 points: use the rounded-down value when it already reaches the goal.
  const down = Math.floor(hi * 10) / 10;
  const score = Math.min(possible, at(down) >= target - eps ? down : Math.ceil(hi * 10) / 10);
  return { kind: "need", score, percent: (score / possible) * 100 };
}

/** Common target percentages and their usual letter. */
export const TARGETS: { letter: string; percent: number }[] = [
  { letter: "A", percent: 93 },
  { letter: "A-", percent: 90 },
  { letter: "B+", percent: 87 },
  { letter: "B", percent: 83 },
  { letter: "B-", percent: 80 },
  { letter: "C+", percent: 77 },
  { letter: "C", percent: 73 },
  { letter: "C-", percent: 70 },
];

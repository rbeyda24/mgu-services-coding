import { describe, expect, it } from "vitest";

import {
  applyDrops,
  averageScore,
  computeCourseGrade,
  computeGroup,
  formatPercent,
  formatPoints,
  letterFor,
  toneFor,
} from "@/lib/canvas/grades";
import type { AssignmentGroup, CourseAssignment } from "@/lib/canvas/types";

function a(
  id: string,
  possible: number | null,
  score: number | null,
  extra: Partial<CourseAssignment> = {},
): CourseAssignment {
  return {
    id,
    name: id,
    dueAt: null,
    pointsPossible: possible,
    omitFromFinalGrade: false,
    submissionTypes: [],
    htmlUrl: "https://x.test",
    status: score === null ? "open" : "graded",
    submission:
      score === null && !extra.submission
        ? null
        : {
            score,
            grade: null,
            submittedAt: null,
            gradedAt: null,
            late: false,
            missing: false,
            excused: false,
            hidden: false,
            workflowState: "graded",
            attempt: 1,
          },
    ...extra,
  };
}

function group(
  id: string,
  weight: number,
  assignments: CourseAssignment[],
  rules: Partial<AssignmentGroup["rules"]> = {},
): AssignmentGroup {
  return {
    id,
    name: id,
    weight,
    position: 0,
    assignments,
    rules: { dropLowest: 0, dropHighest: 0, neverDrop: [], ...rules },
  };
}

describe("computeGroup", () => {
  it("sums only graded, counted work", () => {
    const g = computeGroup(group("hw", 0, [a("1", 10, 8), a("2", 10, null), a("3", 20, 20)]));
    expect(g.earned).toBe(28);
    expect(g.possible).toBe(30);
    expect(g.percent).toBeCloseTo(93.333, 2);
    expect(g.gradedCount).toBe(2);
    expect(g.totalCount).toBe(3);
  });

  it("ignores excused and omitted assignments", () => {
    const excused = a("2", 10, null, {
      submission: {
        score: null,
        grade: null,
        submittedAt: null,
        gradedAt: null,
        late: false,
        missing: false,
        excused: true,
        hidden: false,
        workflowState: "graded",
        attempt: null,
      },
    });
    const omitted = a("3", 100, 0, { omitFromFinalGrade: true });
    const g = computeGroup(group("hw", 0, [a("1", 10, 5), excused, omitted]));
    expect(g.percent).toBe(50);
    expect(g.totalCount).toBe(2);
  });

  it("counts extra credit (0-point assignments) as bonus points", () => {
    const g = computeGroup(group("hw", 0, [a("1", 10, 10), a("bonus", 0, 2)]));
    expect(g.percent).toBe(120);
  });

  it("returns null percent when nothing is graded", () => {
    expect(computeGroup(group("hw", 0, [a("1", 10, null)])).percent).toBeNull();
  });
});

describe("applyDrops", () => {
  const scores = [
    { id: "a", score: 5, possible: 10 },
    { id: "b", score: 9, possible: 10 },
    { id: "c", score: 10, possible: 10 },
  ];

  it("drops the lowest", () => {
    expect(applyDrops(scores, { dropLowest: 1, dropHighest: 0, neverDrop: [] }).dropped).toEqual([
      "a",
    ]);
  });

  it("drops the highest", () => {
    expect(applyDrops(scores, { dropLowest: 0, dropHighest: 1, neverDrop: [] }).dropped).toEqual([
      "c",
    ]);
  });

  it("respects never-drop", () => {
    expect(applyDrops(scores, { dropLowest: 1, dropHighest: 0, neverDrop: ["a"] }).dropped).toEqual(
      ["b"],
    );
  });

  it("always keeps at least one score", () => {
    const res = applyDrops([scores[0]!], { dropLowest: 3, dropHighest: 0, neverDrop: [] });
    expect(res.kept).toHaveLength(1);
    expect(res.dropped).toEqual([]);
  });
});

describe("computeCourseGrade", () => {
  it("uses total points when unweighted", () => {
    const res = computeCourseGrade(
      [group("a", 0, [a("1", 10, 9)]), group("b", 0, [a("2", 90, 45)])],
      false,
    );
    expect(res.percent).toBe(54);
  });

  it("weights groups and rescales when some groups have no grades", () => {
    const groups = [
      group("hw", 40, [a("1", 10, 10)]), // 100%
      group("tests", 40, [a("2", 100, 50)]), // 50%
      group("final", 20, [a("3", 100, null)]), // ungraded -> excluded
    ];
    expect(computeCourseGrade(groups, true).percent).toBe(75);
  });

  it("returns null when nothing is graded", () => {
    expect(computeCourseGrade([group("hw", 50, [a("1", 10, null)])], true).percent).toBeNull();
  });
});

describe("formatting helpers", () => {
  it("maps percentages to letters", () => {
    expect(letterFor(95)).toBe("A");
    expect(letterFor(90)).toBe("A-");
    expect(letterFor(89.99)).toBe("B+");
    expect(letterFor(59)).toBe("F");
    expect(letterFor(null)).toBeNull();
  });

  it("maps percentages to tones", () => {
    expect(toneFor(91)).toBe("great");
    expect(toneFor(85)).toBe("good");
    expect(toneFor(72)).toBe("ok");
    expect(toneFor(40)).toBe("low");
    expect(toneFor(null)).toBe("none");
  });

  it("formats numbers cleanly", () => {
    expect(formatPercent(90)).toBe("90%");
    expect(formatPercent(87.25)).toBe("87.3%");
    expect(formatPercent(null)).toBe("—");
    expect(formatPoints(10)).toBe("10");
    expect(formatPoints(9.5)).toBe("9.5");
    expect(formatPoints(null)).toBe("—");
  });

  it("averages only real scores", () => {
    expect(averageScore([90, null, 80])).toBe(85);
    expect(averageScore([null])).toBeNull();
  });
});

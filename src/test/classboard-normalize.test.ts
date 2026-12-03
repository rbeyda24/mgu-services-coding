import { describe, expect, it } from "vitest";

import { addDays, addHours, setHours, startOfDay } from "date-fns";

import { bucketWork, dueLabel, monthGrid } from "@/lib/canvas/dates";
import {
  absoluteUrl,
  htmlToText,
  normalizeCourse,
  normalizeGroups,
  normalizePlanner,
  normalizeRecentGrade,
  normalizeSubmission,
  plannerStatus,
  submissionStatus,
} from "@/lib/canvas/normalize";
import type { RawPlannerItem } from "@/lib/canvas/raw";
import { buildToday } from "@/lib/canvas/today";
import type { WorkItem } from "@/lib/canvas/types";

const BASE = "https://school.instructure.com";

function planner(id: string, extra: Partial<RawPlannerItem> = {}): RawPlannerItem {
  return {
    plannable_id: id,
    plannable_type: "assignment",
    course_id: "10",
    context_name: "Biology",
    html_url: `/courses/10/assignments/${id}`,
    plannable: { title: `Assignment ${id}`, due_at: "2026-12-05T07:59:00Z", points_possible: 10 },
    submissions: { submitted: false, graded: false, missing: false, excused: false, late: false },
    ...extra,
  };
}

describe("planner normalization", () => {
  it("derives status from submission flags", () => {
    expect(plannerStatus(planner("1"))).toBe("open");
    expect(plannerStatus(planner("1", { submissions: { submitted: true } }))).toBe("submitted");
    expect(plannerStatus(planner("1", { submissions: { submitted: true, late: true } }))).toBe(
      "late",
    );
    expect(plannerStatus(planner("1", { submissions: { submitted: true, graded: true } }))).toBe(
      "graded",
    );
    expect(plannerStatus(planner("1", { submissions: { missing: true } }))).toBe("missing");
    expect(plannerStatus(planner("1", { submissions: { excused: true, missing: true } }))).toBe(
      "excused",
    );
    expect(
      plannerStatus(
        planner("1", { submissions: false, planner_override: { marked_complete: true } }),
      ),
    ).toBe("done");
  });

  it("makes urls absolute, dedupes, skips announcements and dismissed items, sorts by due", () => {
    const items = normalizePlanner(BASE, [
      planner("2", { plannable: { title: "Later", due_at: "2026-12-09T00:00:00Z" } }),
      planner("1"),
      planner("1"),
      planner("3", { plannable_type: "announcement" }),
      planner("4", { planner_override: { dismissed: true } }),
      planner("5", {
        plannable_type: "planner_note",
        plannable: { title: "Note", todo_date: null },
      }),
    ]);
    expect(items.map((i) => i.key)).toEqual(["assignment:1", "assignment:2", "planner_note:5"]);
    expect(items[0]!.htmlUrl).toBe(`${BASE}/courses/10/assignments/1`);
    expect(items[0]!.assignmentId).toBe("1");
  });

  it("links quizzes and discussions to their assignment id", () => {
    const [quiz] = normalizePlanner(BASE, [
      planner("77", {
        plannable_type: "quiz",
        plannable: { title: "Quiz", due_at: null, assignment_id: "900" },
      }),
    ]);
    expect(quiz!.type).toBe("quiz");
    expect(quiz!.assignmentId).toBe("900");
  });

  it("survives missing fields", () => {
    const [item] = normalizePlanner(BASE, [{ plannable_id: "9", plannable_type: "wiki_page" }]);
    expect(item!.title).toBe("Untitled");
    expect(item!.courseId).toBeNull();
    expect(item!.status).toBe("open");
  });
});

describe("course normalization", () => {
  it("prefers the current grading period score when available", () => {
    const c = normalizeCourse(BASE, {
      id: "10",
      name: "Biology",
      enrollments: [
        {
          type: "student",
          computed_current_score: 80,
          computed_current_grade: "B-",
          has_grading_periods: true,
          current_period_computed_current_score: 92,
          current_period_computed_current_grade: "A-",
        },
      ],
    });
    expect(c.currentScore).toBe(92);
    expect(c.currentGrade).toBe("A-");
    expect(c.htmlUrl).toBe(`${BASE}/courses/10`);
  });

  it("handles courses without enrollments", () => {
    const c = normalizeCourse(BASE, { id: "11" });
    expect(c.name).toBe("Untitled course");
    expect(c.currentScore).toBeNull();
  });

  it("drops unpublished assignments and sorts groups", () => {
    const groups = normalizeGroups(BASE, "10", [
      { id: "2", name: "Tests", position: 2, group_weight: 60, assignments: [] },
      {
        id: "1",
        name: "HW",
        position: 1,
        group_weight: 40,
        rules: { drop_lowest: 1, never_drop: ["5"] },
        assignments: [
          { id: "5", name: "HW 1", points_possible: 10, published: true },
          { id: "6", name: "Draft", published: false },
        ],
      },
    ]);
    expect(groups.map((g) => g.name)).toEqual(["HW", "Tests"]);
    expect(groups[0]!.assignments).toHaveLength(1);
    expect(groups[0]!.rules).toEqual({ dropLowest: 1, dropHighest: 0, neverDrop: ["5"] });
  });
});

describe("submissions", () => {
  it("detects hidden (unposted) grades", () => {
    const s = normalizeSubmission({ workflow_state: "graded", score: null, grade: null });
    expect(s!.hidden).toBe(true);
    expect(submissionStatus(s)).toBe("submitted");
  });

  it("classifies submission states", () => {
    expect(submissionStatus(null)).toBe("open");
    expect(submissionStatus(normalizeSubmission({ score: 9 }))).toBe("graded");
    expect(submissionStatus(normalizeSubmission({ missing: true }))).toBe("missing");
    expect(
      submissionStatus(normalizeSubmission({ submitted_at: "2026-01-01T00:00:00Z", late: true })),
    ).toBe("late");
    expect(submissionStatus(normalizeSubmission({ excused: true }))).toBe("excused");
  });

  it("skips recent grades that aren't posted", () => {
    expect(
      normalizeRecentGrade("10", "Bio", { assignment_id: "1", score: null, grade: null }),
    ).toBeNull();
    expect(
      normalizeRecentGrade("10", "Bio", {
        assignment_id: "1",
        score: 8,
        assignment: { id: "1", name: "Lab", points_possible: 10 },
      })?.title,
    ).toBe("Lab");
  });
});

describe("text helpers", () => {
  it("strips html and decodes entities", () => {
    expect(
      htmlToText("<p>Hello&nbsp;<b>class</b> &amp; welcome</p><script>alert(1)</script>"),
    ).toBe("Hello class & welcome");
    expect(htmlToText("a".repeat(300), 10)).toBe("aaaaaaaaa…");
    expect(htmlToText(null)).toBe("");
  });

  it("refuses non-http urls", () => {
    expect(absoluteUrl(BASE, "javascript:alert(1)")).toBe(BASE);
    expect(absoluteUrl(BASE, "/courses/1")).toBe(`${BASE}/courses/1`);
  });
});

function work(key: string, dueAt: Date | null, extra: Partial<WorkItem> = {}): WorkItem {
  return {
    key,
    type: "assignment",
    title: key,
    courseId: "10",
    courseName: "Bio",
    assignmentId: key,
    dueAt: dueAt?.toISOString() ?? null,
    pointsPossible: 10,
    status: "open",
    hasNewActivity: false,
    htmlUrl: BASE,
    ...extra,
  };
}

describe("dates and buckets", () => {
  const now = setHours(startOfDay(new Date(2026, 11, 3)), 10); // Thu Dec 3 2026, 10:00 local

  it("labels due dates relative to now", () => {
    expect(dueLabel(null, now)).toBe("No due date");
    expect(dueLabel(addHours(now, 0.5).toISOString(), now)).toBe("Due in 30 min");
    expect(dueLabel(setHours(now, 23).toISOString(), now)).toBe("Due today 11 PM");
    expect(dueLabel(addDays(now, 1).toISOString(), now)).toBe("Due tomorrow 10 AM");
    expect(dueLabel(addDays(now, -3).toISOString(), now)).toBe("Was due Nov 30");
  });

  it("buckets unfinished work and hides finished work", () => {
    const b = bucketWork(
      [
        work("past", addDays(now, -1)),
        work("today", addHours(now, 2)),
        work("tomorrow", addDays(now, 1)),
        work("week", addDays(now, 4)),
        work("later", addDays(now, 20)),
        work("done", addHours(now, 2), { status: "submitted" }),
        work("event-past", addDays(now, -1), { type: "event" }),
      ],
      now,
    );
    expect(b.overdue.map((i) => i.key)).toEqual(["past"]);
    expect(b.today.map((i) => i.key)).toEqual(["today"]);
    expect(b.tomorrow.map((i) => i.key)).toEqual(["tomorrow"]);
    expect(b.week.map((i) => i.key)).toEqual(["week"]);
    expect(b.later.map((i) => i.key)).toEqual(["later"]);
  });

  it("builds a 6-week month grid starting on Sunday", () => {
    const grid = monthGrid(new Date(2026, 11, 15));
    expect(grid).toHaveLength(42);
    expect(grid[0]!.getDay()).toBe(0);
    expect(grid.some((d) => d.getMonth() === 11 && d.getDate() === 1)).toBe(true);
  });
});

describe("buildToday", () => {
  const now = new Date(2026, 11, 3, 10);

  it("merges missing work without duplicates and keeps it out of other buckets", () => {
    const quizInPlanner = work("quiz:1", addDays(now, -2), {
      type: "quiz",
      assignmentId: "50",
      status: "open",
    });
    const missingFromApi = work("assignment:50", addDays(now, -2), {
      assignmentId: "50",
      status: "missing",
    });
    const view = buildToday(
      { planner: [quizInPlanner, work("x", addHours(now, 3))], missing: [missingFromApi] },
      now,
    );
    expect(view.missing).toHaveLength(1);
    expect(view.missing[0]!.type).toBe("quiz");
    expect(view.overdue).toHaveLength(0);
    expect(view.today.map((i) => i.key)).toEqual(["x"]);
  });

  it("trusts a submitted planner item over a stale missing flag", () => {
    const submitted = work("assignment:7", addDays(now, -1), {
      assignmentId: "7",
      status: "submitted",
    });
    const stale = work("assignment:7", addDays(now, -1), { assignmentId: "7", status: "missing" });
    expect(buildToday({ planner: [submitted], missing: [stale] }, now).missing).toHaveLength(0);
  });
});

// Turns raw Canvas API shapes into the app's models. Pure and defensive: Canvas
// omits fields depending on permissions, so nothing here assumes a field exists.
import type {
  RawAnnouncement,
  RawAssignment,
  RawAssignmentGroup,
  RawCourse,
  RawPlannerItem,
  RawProfile,
  RawSubmission,
} from "./raw";
import type {
  Announcement,
  AssignmentDetail,
  AssignmentGroup,
  CourseAssignment,
  CourseSummary,
  Profile,
  RecentGrade,
  SubmissionInfo,
  WorkItem,
  WorkStatus,
  WorkType,
} from "./types";

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v : null);

export function absoluteUrl(baseUrl: string, url: string | null | undefined): string {
  if (!url) return baseUrl;
  try {
    const parsed = new URL(url, baseUrl);
    return parsed.protocol === "https:" || parsed.protocol === "http:"
      ? parsed.toString()
      : baseUrl;
  } catch {
    return baseUrl;
  }
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  "#39": "'",
  rsquo: "’",
  lsquo: "‘",
  rdquo: "”",
  ldquo: "“",
  ndash: "–",
  mdash: "—",
  hellip: "…",
};

/** HTML → short plain text (for previews; never rendered as HTML). */
export function htmlToText(html: string | null | undefined, max = 240): string {
  if (!html) return "";
  const text = html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>|<\/(p|div|li|h\d)>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+\d*);/gi, (m, e: string) => {
      const key = e.toLowerCase();
      if (ENTITIES[key]) return ENTITIES[key];
      if (key.startsWith("#x")) return String.fromCodePoint(parseInt(key.slice(2), 16) || 32);
      if (key.startsWith("#")) return String.fromCodePoint(parseInt(key.slice(1), 10) || 32);
      return m;
    })
    .replace(/\s+/g, " ")
    .trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

export function normalizeProfile(raw: RawProfile | null | undefined, baseUrl?: string): Profile {
  const name = str(raw?.name) ?? "Student";
  return {
    name,
    shortName: str(raw?.short_name) ?? name.split(" ")[0] ?? name,
    avatarUrl: str(raw?.avatar_url),
    calendarFeedUrl: safeFeedUrl(str(raw?.calendar?.ics ?? null), baseUrl),
  };
}

/** Only accept an https .ics feed on the school's own Canvas host. */
export function safeFeedUrl(url: string | null, baseUrl?: string): string | null {
  if (!url || !baseUrl) return null;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.host === new URL(baseUrl).host ? u.toString() : null;
  } catch {
    return null;
  }
}

function studentEnrollment(course: RawCourse) {
  const list = course.enrollments ?? [];
  return list.find((e) => e.type === "student" || e.type === "StudentEnrollment") ?? list[0];
}

export function normalizeCourse(baseUrl: string, raw: RawCourse): CourseSummary {
  const e = studentEnrollment(raw);
  const usePeriod = e?.has_grading_periods && num(e.current_period_computed_current_score) !== null;
  return {
    id: raw.id,
    name: str(raw.name) ?? str(raw.original_name) ?? "Untitled course",
    code: str(raw.course_code) ?? "",
    term: str(raw.term?.name ?? null),
    currentScore: num(
      usePeriod ? e?.current_period_computed_current_score : e?.computed_current_score,
    ),
    currentGrade: str(
      usePeriod ? e?.current_period_computed_current_grade : e?.computed_current_grade,
    ),
    finalScore: num(e?.computed_final_score),
    hideFinalGrades: raw.hide_final_grades === true,
    htmlUrl: absoluteUrl(baseUrl, `/courses/${raw.id}`),
  };
}

/** Courses the student can actually open (Canvas lists date-restricted stubs too). */
export function isUsableCourse(raw: RawCourse): boolean {
  return !raw.access_restricted_by_date && !!raw.id && raw.workflow_state !== "deleted";
}

const TYPE_MAP: Record<string, WorkType> = {
  assignment: "assignment",
  quiz: "quiz",
  discussion_topic: "discussion",
  announcement: "announcement",
  calendar_event: "event",
  wiki_page: "page",
  planner_note: "note",
};

export function plannerStatus(item: RawPlannerItem): WorkStatus {
  const s = item.submissions;
  const markedDone = item.planner_override?.marked_complete === true;
  if (s) {
    if (s.excused) return "excused";
    if (s.graded && !s.redo_request) return "graded";
    if (s.missing) return markedDone ? "done" : "missing";
    if (s.submitted) return s.late ? "late" : "submitted";
  }
  return markedDone ? "done" : "open";
}

export function normalizePlannerItem(baseUrl: string, raw: RawPlannerItem): WorkItem | null {
  if (raw.planner_override?.dismissed) return null;
  const type = TYPE_MAP[raw.plannable_type] ?? "other";
  const p = raw.plannable ?? {};
  const assignmentId =
    type === "assignment"
      ? raw.plannable_id
      : type === "quiz" || type === "discussion"
        ? str(p.assignment_id)
        : null;
  return {
    key: `${raw.plannable_type}:${raw.plannable_id}`,
    type,
    title: str(p.title) ?? str(p.name) ?? "Untitled",
    courseId: str(raw.course_id),
    courseName: str(raw.context_name),
    assignmentId,
    dueAt: str(p.due_at) ?? str(p.todo_date) ?? str(p.start_at) ?? str(raw.plannable_date),
    pointsPossible: num(p.points_possible),
    status: plannerStatus(raw),
    hasNewActivity: raw.new_activity === true,
    htmlUrl: absoluteUrl(baseUrl, raw.html_url),
  };
}

export function normalizePlanner(baseUrl: string, raws: RawPlannerItem[]): WorkItem[] {
  const seen = new Set<string>();
  const out: WorkItem[] = [];
  for (const raw of raws) {
    if (!raw || !raw.plannable_id || raw.plannable_type === "announcement") continue;
    const item = normalizePlannerItem(baseUrl, raw);
    if (!item || seen.has(item.key)) continue;
    seen.add(item.key);
    out.push(item);
  }
  return out.sort(compareDue);
}

/** Sort by due date ascending; undated items last. */
export function compareDue(a: { dueAt: string | null }, b: { dueAt: string | null }): number {
  const ta = a.dueAt ? Date.parse(a.dueAt) : Number.POSITIVE_INFINITY;
  const tb = b.dueAt ? Date.parse(b.dueAt) : Number.POSITIVE_INFINITY;
  if (ta === tb) return 0;
  return ta < tb ? -1 : 1;
}

export function normalizeSubmission(raw: RawSubmission | null | undefined): SubmissionInfo | null {
  if (!raw) return null;
  const score = num(raw.score);
  const grade = str(raw.grade);
  const excused = raw.excused === true;
  const workflowState = str(raw.workflow_state);
  return {
    score,
    grade,
    submittedAt: str(raw.submitted_at),
    gradedAt: str(raw.graded_at),
    late: raw.late === true,
    missing: raw.missing === true,
    excused,
    hidden: workflowState === "graded" && score === null && grade === null && !excused,
    workflowState,
    attempt: num(raw.attempt),
  };
}

export function submissionStatus(sub: SubmissionInfo | null): WorkStatus {
  if (!sub) return "open";
  if (sub.excused) return "excused";
  if (sub.score !== null || sub.grade !== null) return "graded";
  if (sub.missing) return "missing";
  if (sub.submittedAt) return sub.late ? "late" : "submitted";
  if (sub.hidden) return "submitted";
  return "open";
}

export function normalizeCourseAssignment(
  baseUrl: string,
  courseId: string,
  raw: RawAssignment,
): CourseAssignment {
  const submission = normalizeSubmission(raw.submission);
  return {
    id: raw.id,
    name: str(raw.name) ?? "Untitled assignment",
    dueAt: str(raw.due_at),
    pointsPossible: num(raw.points_possible),
    omitFromFinalGrade: raw.omit_from_final_grade === true,
    submissionTypes: Array.isArray(raw.submission_types) ? raw.submission_types : [],
    htmlUrl: absoluteUrl(baseUrl, raw.html_url ?? `/courses/${courseId}/assignments/${raw.id}`),
    submission,
    status: submissionStatus(submission),
  };
}

export function normalizeGroups(
  baseUrl: string,
  courseId: string,
  raws: RawAssignmentGroup[],
): AssignmentGroup[] {
  return raws
    .map((g) => ({
      id: g.id,
      name: str(g.name) ?? "Assignments",
      weight: num(g.group_weight) ?? 0,
      position: num(g.position) ?? 0,
      rules: {
        dropLowest: Math.max(0, num(g.rules?.drop_lowest) ?? 0),
        dropHighest: Math.max(0, num(g.rules?.drop_highest) ?? 0),
        neverDrop: Array.isArray(g.rules?.never_drop) ? g.rules!.never_drop!.map(String) : [],
      },
      assignments: (g.assignments ?? [])
        .filter((a) => a && a.published !== false)
        .map((a) => normalizeCourseAssignment(baseUrl, courseId, a))
        .sort(compareDue),
    }))
    .sort((a, b) => a.position - b.position);
}

export function normalizeMissing(
  baseUrl: string,
  raws: RawAssignment[],
  courseNames: Map<string, string>,
): WorkItem[] {
  return raws
    .filter((a) => a && a.id)
    .map((a) => {
      const courseId = str(a.course_id);
      return {
        key: `assignment:${a.id}`,
        type: "assignment" as const,
        title: str(a.name) ?? "Untitled assignment",
        courseId,
        courseName: courseId ? (courseNames.get(courseId) ?? null) : null,
        assignmentId: a.id,
        dueAt: str(a.due_at),
        pointsPossible: num(a.points_possible),
        status: "missing" as const,
        hasNewActivity: false,
        htmlUrl: absoluteUrl(baseUrl, a.html_url),
      };
    })
    .sort(compareDue);
}

export function normalizeAnnouncement(
  baseUrl: string,
  raw: RawAnnouncement,
  courseNames: Map<string, string>,
): Announcement {
  const courseId = str(raw.context_code)?.replace(/^course_/, "") ?? null;
  return {
    id: raw.id,
    courseId,
    courseName: courseId ? (courseNames.get(courseId) ?? null) : null,
    title: str(raw.title) ?? "Announcement",
    excerpt: htmlToText(raw.message, 280),
    author: str(raw.author?.display_name ?? null) ?? str(raw.user_name),
    postedAt: str(raw.posted_at),
    read: raw.read_state === "read",
    htmlUrl: absoluteUrl(baseUrl, raw.html_url),
  };
}

export function normalizeRecentGrade(
  courseId: string,
  courseName: string,
  raw: RawSubmission,
): RecentGrade | null {
  const assignment = raw.assignment;
  const assignmentId = str(raw.assignment_id) ?? assignment?.id ?? null;
  if (!assignmentId) return null;
  const score = num(raw.score);
  const grade = str(raw.grade);
  const excused = raw.excused === true;
  if (score === null && grade === null && !excused) return null; // not posted yet
  return {
    key: `${courseId}:${assignmentId}`,
    courseId,
    courseName,
    assignmentId,
    title: str(assignment?.name ?? null) ?? "Assignment",
    score,
    grade,
    pointsPossible: num(assignment?.points_possible),
    gradedAt: str(raw.graded_at),
    excused,
  };
}

export function normalizeAssignmentDetail(
  baseUrl: string,
  courseId: string,
  courseName: string,
  raw: RawAssignment,
  rawSubmission: RawSubmission | null,
): AssignmentDetail {
  const submission = normalizeSubmission(rawSubmission ?? raw.submission);
  const assessment = rawSubmission?.rubric_assessment ?? null;
  return {
    id: raw.id,
    courseId,
    courseName,
    name: str(raw.name) ?? "Untitled assignment",
    descriptionHtml: str(raw.description),
    dueAt: str(raw.due_at),
    lockAt: str(raw.lock_at),
    unlockAt: str(raw.unlock_at),
    pointsPossible: num(raw.points_possible),
    submissionTypes: Array.isArray(raw.submission_types) ? raw.submission_types : [],
    allowedAttempts: num(raw.allowed_attempts),
    htmlUrl: absoluteUrl(baseUrl, raw.html_url ?? `/courses/${courseId}/assignments/${raw.id}`),
    submission,
    status: submissionStatus(submission),
    rubric: (raw.rubric ?? []).map((c) => {
      const a = assessment?.[c.id];
      return {
        id: c.id,
        description: str(c.description) ?? "Criterion",
        longDescription: str(c.long_description),
        points: num(c.points),
        ratings: (c.ratings ?? []).map((r) => ({
          id: r.id,
          description: str(r.description) ?? "",
          points: num(r.points),
        })),
        assessed: a
          ? { points: num(a.points), comments: str(a.comments), ratingId: str(a.rating_id) }
          : null,
      };
    }),
    comments: (rawSubmission?.submission_comments ?? [])
      .filter((c) => c && str(c.comment))
      .map((c) => ({
        id: c.id,
        author: str(c.author_name) ?? "Instructor",
        comment: c.comment!.trim(),
        createdAt: str(c.created_at),
      })),
    fetchedAt: new Date().toISOString(),
  };
}

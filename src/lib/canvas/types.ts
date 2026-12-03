// App-facing models for the Classboard (Canvas) app. These are the normalized shapes
// that server functions return; raw Canvas API shapes live in ./raw.ts.

export type ErrorCode =
  | "not_configured"
  | "unauthorized"
  | "bad_passcode"
  | "token_invalid"
  | "forbidden"
  | "not_found"
  | "rate_limited"
  | "canvas_down"
  | "unreachable"
  | "bad_request"
  | "ai_not_configured"
  | "ai_credits"
  | "unknown";

export type AppErrorPayload = { code: ErrorCode; message: string };

export type Result<T> = { ok: true; data: T } | { ok: false; error: AppErrorPayload };

export type Profile = {
  name: string;
  shortName: string;
  avatarUrl: string | null;
  /** Canvas's personal calendar feed (.ics), for subscribing in the iPhone Calendar. */
  calendarFeedUrl: string | null;
};

export type CourseSummary = {
  id: string;
  name: string;
  code: string;
  term: string | null;
  currentScore: number | null;
  currentGrade: string | null;
  finalScore: number | null;
  hideFinalGrades: boolean;
  htmlUrl: string;
};

export type WorkType =
  "assignment" | "quiz" | "discussion" | "announcement" | "event" | "page" | "note" | "other";

/** Where a piece of work stands for the student. */
export type WorkStatus = "missing" | "late" | "excused" | "graded" | "submitted" | "done" | "open";

export type WorkItem = {
  /** Unique key (type + id). */
  key: string;
  type: WorkType;
  title: string;
  courseId: string | null;
  courseName: string | null;
  /** Canvas assignment id, when the item maps to an assignment (for the in-app detail view). */
  assignmentId: string | null;
  dueAt: string | null;
  pointsPossible: number | null;
  status: WorkStatus;
  /** Teacher left new feedback / grade since last viewed. */
  hasNewActivity: boolean;
  htmlUrl: string;
};

export type Announcement = {
  id: string;
  courseId: string | null;
  courseName: string | null;
  title: string;
  excerpt: string;
  author: string | null;
  postedAt: string | null;
  read: boolean;
  htmlUrl: string;
};

export type RecentGrade = {
  key: string;
  courseId: string;
  courseName: string;
  assignmentId: string;
  title: string;
  score: number | null;
  grade: string | null;
  pointsPossible: number | null;
  gradedAt: string | null;
  excused: boolean;
};

export type Dashboard = {
  profile: Profile;
  courses: CourseSummary[];
  planner: WorkItem[];
  missing: WorkItem[];
  announcements: Announcement[];
  recentGrades: RecentGrade[];
  /** Non-fatal problems (e.g. announcements unavailable) to show as a quiet notice. */
  warnings: string[];
  fetchedAt: string;
};

export type SubmissionInfo = {
  score: number | null;
  grade: string | null;
  submittedAt: string | null;
  gradedAt: string | null;
  late: boolean;
  missing: boolean;
  excused: boolean;
  /** Canvas has a grade but has not posted it to the student yet. */
  hidden: boolean;
  workflowState: string | null;
  attempt: number | null;
};

export type CourseAssignment = {
  id: string;
  name: string;
  dueAt: string | null;
  pointsPossible: number | null;
  omitFromFinalGrade: boolean;
  submissionTypes: string[];
  htmlUrl: string;
  submission: SubmissionInfo | null;
  status: WorkStatus;
};

export type DropRules = {
  dropLowest: number;
  dropHighest: number;
  neverDrop: string[];
};

export type AssignmentGroup = {
  id: string;
  name: string;
  weight: number;
  position: number;
  rules: DropRules;
  assignments: CourseAssignment[];
};

export type CourseDetail = {
  course: CourseSummary;
  weighted: boolean;
  groups: AssignmentGroup[];
  fetchedAt: string;
};

export type RubricCriterion = {
  id: string;
  description: string;
  longDescription: string | null;
  points: number | null;
  ratings: { id: string; description: string; points: number | null }[];
  assessed: { points: number | null; comments: string | null; ratingId: string | null } | null;
};

export type SubmissionComment = {
  id: string;
  author: string;
  comment: string;
  createdAt: string | null;
};

export type AssignmentDetail = {
  id: string;
  courseId: string;
  courseName: string;
  name: string;
  descriptionHtml: string | null;
  dueAt: string | null;
  lockAt: string | null;
  unlockAt: string | null;
  pointsPossible: number | null;
  submissionTypes: string[];
  allowedAttempts: number | null;
  htmlUrl: string;
  submission: SubmissionInfo | null;
  status: WorkStatus;
  rubric: RubricCriterion[];
  comments: SubmissionComment[];
  fetchedAt: string;
};

export type PlannerRange = { start: string; end: string };

export type PlannerResult = {
  items: WorkItem[];
  range: PlannerRange;
  fetchedAt: string;
};

export type AppStatus = {
  configured: { token: boolean; baseUrl: boolean; passcode: boolean };
  authenticated: boolean;
  canvasHost: string | null;
  ai: boolean;
};

export type CoachMode = "plan" | "week" | "raise" | "breakdown" | "ask";

export type CoachRequest = {
  mode: CoachMode;
  question?: string | undefined;
  courseId?: string | undefined;
  assignmentId?: string | undefined;
};

export type CoachAnswer = { text: string; model: string; createdAt: string };

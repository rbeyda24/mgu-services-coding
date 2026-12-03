// Minimal shapes of the Canvas REST API responses we read. Requests send
// `Accept: application/json+canvas-string-ids`, so every id arrives as a string.
// Every field is optional/nullable on purpose: Canvas omits fields depending on
// permissions and course settings, and normalizers must never assume presence.

export type RawProfile = {
  id?: string;
  name?: string | null;
  short_name?: string | null;
  avatar_url?: string | null;
  calendar?: { ics?: string | null } | null;
};

export type RawEnrollment = {
  type?: string;
  role?: string;
  computed_current_score?: number | null;
  computed_current_grade?: string | null;
  computed_final_score?: number | null;
  computed_final_grade?: string | null;
  current_period_computed_current_score?: number | null;
  current_period_computed_current_grade?: string | null;
  has_grading_periods?: boolean;
  multiple_grading_periods_enabled?: boolean;
};

export type RawCourse = {
  id: string;
  name?: string | null;
  course_code?: string | null;
  original_name?: string | null;
  workflow_state?: string;
  access_restricted_by_date?: boolean;
  hide_final_grades?: boolean;
  apply_assignment_group_weights?: boolean;
  term?: { name?: string | null } | null;
  enrollments?: RawEnrollment[];
};

export type RawPlannerItem = {
  context_type?: string;
  course_id?: string | null;
  plannable_id: string;
  plannable_type: string;
  plannable_date?: string | null;
  context_name?: string | null;
  html_url?: string | null;
  new_activity?: boolean;
  planner_override?: { marked_complete?: boolean; dismissed?: boolean } | null;
  submissions?:
    | false
    | {
        submitted?: boolean;
        excused?: boolean;
        graded?: boolean;
        late?: boolean;
        missing?: boolean;
        needs_grading?: boolean;
        has_feedback?: boolean;
        redo_request?: boolean;
      };
  plannable?: {
    id?: string;
    title?: string | null;
    name?: string | null;
    due_at?: string | null;
    todo_date?: string | null;
    start_at?: string | null;
    points_possible?: number | null;
    assignment_id?: string | null;
  } | null;
};

export type RawSubmission = {
  id?: string;
  assignment_id?: string;
  score?: number | null;
  grade?: string | null;
  submitted_at?: string | null;
  graded_at?: string | null;
  posted_at?: string | null;
  late?: boolean;
  missing?: boolean;
  excused?: boolean | null;
  workflow_state?: string | null;
  attempt?: number | null;
  assignment?: RawAssignment;
  submission_comments?: {
    id: string;
    author_name?: string | null;
    comment?: string | null;
    created_at?: string | null;
  }[];
  rubric_assessment?: Record<
    string,
    { points?: number | null; comments?: string | null; rating_id?: string | null }
  > | null;
};

export type RawAssignment = {
  id: string;
  name?: string | null;
  description?: string | null;
  due_at?: string | null;
  lock_at?: string | null;
  unlock_at?: string | null;
  points_possible?: number | null;
  omit_from_final_grade?: boolean;
  submission_types?: string[];
  allowed_attempts?: number | null;
  html_url?: string | null;
  course_id?: string;
  published?: boolean;
  submission?: RawSubmission | null;
  rubric?: {
    id: string;
    description?: string | null;
    long_description?: string | null;
    points?: number | null;
    ratings?: { id: string; description?: string | null; points?: number | null }[];
  }[];
};

export type RawAssignmentGroup = {
  id: string;
  name?: string | null;
  position?: number | null;
  group_weight?: number | null;
  rules?: { drop_lowest?: number; drop_highest?: number; never_drop?: string[] } | null;
  assignments?: RawAssignment[];
};

export type RawAnnouncement = {
  id: string;
  title?: string | null;
  message?: string | null;
  posted_at?: string | null;
  context_code?: string | null;
  html_url?: string | null;
  read_state?: string | null;
  author?: { display_name?: string | null } | null;
  user_name?: string | null;
};

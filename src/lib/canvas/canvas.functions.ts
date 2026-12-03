// Server functions for the Classboard app. Every Canvas call happens here, on the
// server, so the Canvas token never reaches the browser. Each function returns a
// Result<T> instead of throwing, so the UI can show a precise message.
import { createServerFn } from "@tanstack/react-start";
import { deleteCookie, getCookie, getRequestUrl, setCookie } from "@tanstack/react-start/server";
import { z } from "zod";

import { aiConfigured, chatComplete } from "./ai.server";
import { canvasGet, canvasGetAll, getCanvasConfig, readCanvasEnv } from "./client.server";
import { buildCoachMessages } from "./coach-prompt";
import { AppError, toErrorPayload } from "./errors";
import {
  isUsableCourse,
  normalizeAnnouncement,
  normalizeAssignmentDetail,
  normalizeCourse,
  normalizeGroups,
  normalizeMissing,
  normalizePlanner,
  normalizeProfile,
  normalizeRecentGrade,
} from "./normalize";
import type {
  RawAnnouncement,
  RawAssignment,
  RawAssignmentGroup,
  RawCourse,
  RawPlannerItem,
  RawProfile,
  RawSubmission,
} from "./raw";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_S,
  createSessionValue,
  passcodeMatches,
  sessionSecret,
  verifySessionValue,
} from "./session";
import type {
  AppStatus,
  CoachAnswer,
  AssignmentDetail,
  CourseDetail,
  Dashboard,
  PlannerResult,
  RecentGrade,
  Result,
} from "./types";

const DAY = 24 * 60 * 60 * 1000;

function passcode(): string | null {
  return process.env["CANVAS_APP_PASSCODE"]?.trim() || null;
}

function secret(): string | null {
  const code = passcode();
  const { token } = readCanvasEnv();
  if (!code || !token) return null;
  return sessionSecret(code, token, process.env["CANVAS_SESSION_SECRET"]);
}

async function isAuthenticated(): Promise<boolean> {
  const s = secret();
  if (!s) return false;
  return verifySessionValue(getCookie(SESSION_COOKIE), s);
}

function cookieOptions() {
  let secure = true;
  try {
    const host = getRequestUrl().hostname;
    secure = !(host === "localhost" || host === "127.0.0.1");
  } catch {
    // keep secure
  }
  return { httpOnly: true, secure, sameSite: "lax" as const, path: "/" };
}

async function guarded<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    const { baseUrl, token } = readCanvasEnv();
    if (!baseUrl || !token || !passcode()) throw new AppError("not_configured");
    if (!(await isAuthenticated())) throw new AppError("unauthorized");
    return { ok: true, data: await fn() };
  } catch (error) {
    if (!(error instanceof AppError)) console.error("[classboard]", error);
    return { ok: false, error: toErrorPayload(error) };
  }
}

const COURSE_INCLUDES = ["total_scores", "current_grading_period_scores", "term"];
const idSchema = z.string().regex(/^[0-9~]{1,40}$/, "Invalid id");

function parseInput<T>(schema: z.ZodType<T>, data: unknown): T {
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw new AppError("bad_request");
  return parsed.data;
}

/* ---------------------------------- auth --------------------------------- */

export const getAppStatus = createServerFn({ method: "POST" }).handler(
  async (): Promise<AppStatus> => {
    const { baseUrl, token } = readCanvasEnv();
    return {
      configured: { token: !!token, baseUrl: !!baseUrl, passcode: !!passcode() },
      authenticated: await isAuthenticated(),
      canvasHost: baseUrl ? new URL(baseUrl).host : null,
      ai: aiConfigured(),
    };
  },
);

export const signIn = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    const parsed = z.object({ passcode: z.string().max(200) }).safeParse(data);
    return parsed.success ? parsed.data : { passcode: "" };
  })
  .handler(async ({ data }): Promise<Result<true>> => {
    const expected = passcode();
    const s = secret();
    if (!expected || !s || !readCanvasEnv().baseUrl)
      return { ok: false, error: toErrorPayload(new AppError("not_configured")) };
    if (!data.passcode || !(await passcodeMatches(data.passcode, expected))) {
      await new Promise((r) => setTimeout(r, 600)); // slow down guessing
      return { ok: false, error: toErrorPayload(new AppError("bad_passcode")) };
    }
    setCookie(SESSION_COOKIE, await createSessionValue(s), {
      ...cookieOptions(),
      maxAge: SESSION_MAX_AGE_S,
    });
    return { ok: true, data: true };
  });

export const signOut = createServerFn({ method: "POST" }).handler(
  async (): Promise<Result<true>> => {
    deleteCookie(SESSION_COOKIE, cookieOptions());
    return { ok: true, data: true };
  },
);

/* -------------------------------- dashboard ------------------------------- */

async function loadCourses() {
  const config = getCanvasConfig();
  const raw = await canvasGetAll<RawCourse>(config, "/courses", {
    enrollment_type: "student",
    enrollment_state: "active",
    "include[]": COURSE_INCLUDES,
  });
  return raw.filter(isUsableCourse).map((c) => normalizeCourse(config.baseUrl, c));
}

function settledWarning(result: PromiseSettledResult<unknown>, label: string, warnings: string[]) {
  if (result.status === "rejected") {
    const reason = result.reason;
    if (reason instanceof AppError && reason.code === "token_invalid") throw reason;
    if (!(reason instanceof AppError)) console.error(`[classboard] ${label}`, reason);
    warnings.push(`${label} couldn't be loaded right now.`);
  }
}

export const getDashboard = createServerFn({ method: "POST" }).handler(() =>
  guarded(async (): Promise<Dashboard> => {
    const config = getCanvasConfig();
    const now = Date.now();
    const [profileRes, courses] = await Promise.all([
      canvasGet<RawProfile>(config, "/users/self/profile").then(
        (v) => ({ ok: true as const, v }),
        (e: unknown) => ({ ok: false as const, e }),
      ),
      loadCourses(),
    ]);
    const names = new Map(courses.map((c) => [c.id, c.name]));
    const warnings: string[] = [];

    const [planner, missing, announcements, grades] = await Promise.allSettled([
      canvasGetAll<RawPlannerItem>(config, "/planner/items", {
        start_date: new Date(now - 14 * DAY).toISOString(),
        end_date: new Date(now + 35 * DAY).toISOString(),
      }),
      canvasGetAll<RawAssignment>(config, "/users/self/missing_submissions", {
        "filter[]": ["submittable"],
      }),
      courses.length
        ? canvasGet<RawAnnouncement[]>(config, "/announcements", {
            "context_codes[]": courses.map((c) => `course_${c.id}`),
            start_date: new Date(now - 21 * DAY).toISOString(),
            end_date: new Date(now + DAY).toISOString(),
            per_page: 30,
          })
        : Promise.resolve([] as RawAnnouncement[]),
      Promise.all(
        courses.map((c) =>
          canvasGet<RawSubmission[]>(config, `/courses/${c.id}/students/submissions`, {
            "student_ids[]": ["self"],
            "include[]": ["assignment"],
            graded_since: new Date(now - 21 * DAY).toISOString(),
            per_page: 30,
          })
            .then((subs) =>
              (Array.isArray(subs) ? subs : [])
                .map((s) => normalizeRecentGrade(c.id, c.name, s))
                .filter((g): g is RecentGrade => g !== null),
            )
            .catch((e: unknown) => {
              if (e instanceof AppError && (e.code === "forbidden" || e.code === "not_found"))
                return [];
              throw e;
            }),
        ),
      ),
    ]);
    settledWarning(planner, "Your planner", warnings);
    settledWarning(missing, "Missing work", warnings);
    settledWarning(announcements, "Announcements", warnings);
    settledWarning(grades, "Recent grades", warnings);
    if (!profileRes.ok)
      settledWarning({ status: "rejected", reason: profileRes.e }, "Your profile", warnings);

    return {
      profile: normalizeProfile(profileRes.ok ? profileRes.v : null, config.baseUrl),
      courses,
      planner:
        planner.status === "fulfilled" ? normalizePlanner(config.baseUrl, planner.value) : [],
      missing:
        missing.status === "fulfilled"
          ? normalizeMissing(config.baseUrl, missing.value, names)
          : [],
      announcements:
        announcements.status === "fulfilled" && Array.isArray(announcements.value)
          ? announcements.value
              .map((a) => normalizeAnnouncement(config.baseUrl, a, names))
              .sort((a, b) => Date.parse(b.postedAt ?? "0") - Date.parse(a.postedAt ?? "0"))
          : [],
      recentGrades:
        grades.status === "fulfilled"
          ? grades.value
              .flat()
              .sort((a, b) => Date.parse(b.gradedAt ?? "0") - Date.parse(a.gradedAt ?? "0"))
              .slice(0, 20)
          : [],
      warnings,
      fetchedAt: new Date().toISOString(),
    };
  }),
);

/* --------------------------------- planner -------------------------------- */

const rangeSchema = z
  .object({ start: z.iso.datetime({ offset: true }), end: z.iso.datetime({ offset: true }) })
  .refine((r) => Date.parse(r.end) > Date.parse(r.start), "end must be after start")
  .refine((r) => Date.parse(r.end) - Date.parse(r.start) <= 120 * DAY, "range too long");

export const getPlanner = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(({ data }) =>
    guarded(async (): Promise<PlannerResult> => {
      const range = parseInput(rangeSchema, data);
      const config = getCanvasConfig();
      const raw = await canvasGetAll<RawPlannerItem>(config, "/planner/items", {
        start_date: range.start,
        end_date: range.end,
      });
      return {
        items: normalizePlanner(config.baseUrl, raw),
        range,
        fetchedAt: new Date().toISOString(),
      };
    }),
  );

/* ---------------------------------- course -------------------------------- */

export const getCourseDetail = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(({ data }) =>
    guarded(async (): Promise<CourseDetail> => {
      const { courseId } = parseInput(z.object({ courseId: idSchema }), data);
      return loadCourseDetail(courseId);
    }),
  );

async function loadCourseDetail(courseId: string): Promise<CourseDetail> {
  const config = getCanvasConfig();
  const [rawCourse, rawGroups] = await Promise.all([
    canvasGet<RawCourse>(config, `/courses/${courseId}`, { "include[]": COURSE_INCLUDES }),
    canvasGetAll<RawAssignmentGroup>(config, `/courses/${courseId}/assignment_groups`, {
      "include[]": ["assignments", "submission"],
      "exclude_response_fields[]": ["description", "rubric"],
    }),
  ]);
  return {
    course: normalizeCourse(config.baseUrl, rawCourse),
    weighted: rawCourse.apply_assignment_group_weights === true,
    groups: normalizeGroups(config.baseUrl, courseId, rawGroups),
    fetchedAt: new Date().toISOString(),
  };
}

/* -------------------------------- assignment ------------------------------ */

export const getAssignmentDetail = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(({ data }) =>
    guarded(async (): Promise<AssignmentDetail> => {
      const { courseId, assignmentId } = parseInput(
        z.object({ courseId: idSchema, assignmentId: idSchema }),
        data,
      );
      return loadAssignmentDetail(courseId, assignmentId);
    }),
  );

async function loadAssignmentDetail(
  courseId: string,
  assignmentId: string,
): Promise<AssignmentDetail> {
  const config = getCanvasConfig();
  const [course, assignment, submission] = await Promise.allSettled([
    canvasGet<RawCourse>(config, `/courses/${courseId}`),
    canvasGet<RawAssignment>(config, `/courses/${courseId}/assignments/${assignmentId}`, {
      "include[]": ["submission"],
    }),
    canvasGet<RawSubmission>(
      config,
      `/courses/${courseId}/assignments/${assignmentId}/submissions/self`,
      {
        "include[]": ["submission_comments", "rubric_assessment"],
      },
    ),
  ]);
  if (assignment.status === "rejected") throw assignment.reason;
  if (submission.status === "rejected") {
    const r = submission.reason;
    if (!(r instanceof AppError) || !["forbidden", "not_found"].includes(r.code)) throw r;
  }
  return normalizeAssignmentDetail(
    config.baseUrl,
    courseId,
    course.status === "fulfilled" ? (course.value.name ?? "Course") : "Course",
    assignment.value,
    submission.status === "fulfilled" ? submission.value : null,
  );
}

/* ---------------------------------- coach --------------------------------- */

const coachSchema = z.object({
  mode: z.enum(["plan", "week", "raise", "breakdown", "ask"]),
  question: z.string().trim().max(500).optional(),
  courseId: idSchema.optional(),
  assignmentId: idSchema.optional(),
  timeZone: z.string().max(64).optional(),
  targets: z.record(z.string().regex(/^[0-9~]{1,40}$/), z.number().min(1).max(150)).optional(),
});

function validTimeZone(tz: string | undefined): string {
  if (!tz) return "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz;
  } catch {
    return "UTC";
  }
}

export const askCoach = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(({ data }) =>
    guarded(async (): Promise<CoachAnswer> => {
      const input = parseInput(coachSchema, data);
      if (input.mode === "ask" && !input.question)
        throw new AppError("bad_request", "Type a question first.");
      if (input.mode === "breakdown" && !(input.courseId && input.assignmentId))
        throw new AppError("bad_request");
      if (!aiConfigured()) throw new AppError("ai_not_configured");
      const config = getCanvasConfig();
      const now = new Date();
      const timeZone = validTimeZone(input.timeZone);
      const targets = input.targets ?? {};

      let messages;
      if (input.mode === "breakdown") {
        const assignment = await loadAssignmentDetail(input.courseId!, input.assignmentId!);
        messages = buildCoachMessages("breakdown", {
          now,
          timeZone,
          studentName: "the student",
          courses: [],
          upcoming: [],
          missing: [],
          targets,
          assignment,
        });
      } else {
        const [profile, courses, planner, missing] = await Promise.all([
          canvasGet<RawProfile>(config, "/users/self/profile").catch(() => null),
          loadCourses(),
          canvasGetAll<RawPlannerItem>(config, "/planner/items", {
            start_date: new Date(now.getTime() - DAY).toISOString(),
            end_date: new Date(now.getTime() + 8 * DAY).toISOString(),
          }).catch(() => [] as RawPlannerItem[]),
          canvasGetAll<RawAssignment>(config, "/users/self/missing_submissions", {
            "filter[]": ["submittable"],
          }).catch(() => [] as RawAssignment[]),
        ]);
        const names = new Map(courses.map((c) => [c.id, c.name]));
        const upcoming = normalizePlanner(config.baseUrl, planner).filter(
          (i) =>
            i.dueAt &&
            Date.parse(i.dueAt) >= now.getTime() - 6 * 3600_000 &&
            !["graded", "submitted", "excused", "done"].includes(i.status),
        );
        let focusCourse;
        if (input.mode === "raise") {
          const graded = courses.filter((c) => !c.hideFinalGrades && c.currentScore !== null);
          const pick =
            (input.courseId && courses.find((c) => c.id === input.courseId)) ||
            graded.sort((a, b) => (a.currentScore ?? 0) - (b.currentScore ?? 0))[0];
          if (pick) {
            const detail = await loadCourseDetail(pick.id);
            focusCourse = {
              course: detail.course,
              groups: detail.groups,
              weighted: detail.weighted,
            };
          }
        }
        messages = buildCoachMessages(input.mode, {
          now,
          timeZone,
          studentName: normalizeProfile(profile).shortName,
          courses,
          upcoming,
          missing: normalizeMissing(config.baseUrl, missing, names),
          targets,
          focusCourse,
          question: input.question,
        });
      }
      const { text, model } = await chatComplete(messages);
      return { text, model, createdAt: new Date().toISOString() };
    }),
  );

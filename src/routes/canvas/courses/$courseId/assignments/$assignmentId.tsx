import { Link, createFileRoute } from "@tanstack/react-router";
import {
  CalendarClock,
  ExternalLink,
  MessageSquare,
  RotateCcw,
  Sparkles,
  Target,
  Upload,
} from "lucide-react";

import { BackLink } from "@/components/classboard/BackLink";
import { PullToRefresh } from "@/components/classboard/PullToRefresh";
import { SafeHtml } from "@/components/classboard/SafeHtml";
import {
  Card,
  ErrorState,
  GradeText,
  List,
  PageHeader,
  ScoreRing,
  Section,
  SkeletonPage,
  StaleBanner,
  StatusPill,
  courseColor,
} from "@/components/classboard/ui";
import { agoLabel, dueLabel, fullDateLabel } from "@/lib/canvas/dates";
import { formatPercent, formatPoints } from "@/lib/canvas/grades";
import { usePrefs } from "@/lib/canvas/prefs";
import { useAssignmentDetail, useCourseDetail } from "@/lib/canvas/queries";
import { scoreNeeded } from "@/lib/canvas/whatif";
import type { AssignmentDetail } from "@/lib/canvas/types";
import { useNow } from "@/lib/canvas/use-now";

export const Route = createFileRoute("/canvas/courses/$courseId/assignments/$assignmentId")({
  head: () => ({ meta: [{ title: "Assignment · Classboard" }] }),
  component: AssignmentPage,
});

const SUBMISSION_LABELS: Record<string, string> = {
  online_upload: "File upload",
  online_text_entry: "Text entry",
  online_url: "Website URL",
  online_quiz: "Quiz",
  discussion_topic: "Discussion",
  media_recording: "Media recording",
  external_tool: "External tool",
  on_paper: "On paper",
  none: "No submission",
  student_annotation: "Annotation",
};

function AssignmentPage() {
  const { courseId, assignmentId } = Route.useParams();
  const q = useAssignmentDetail(courseId, assignmentId);
  const now = useNow();
  return (
    <PullToRefresh onRefresh={() => q.refetch()}>
      <PageHeader
        back={<BackLink label="Back" fallback={`/canvas/courses/${courseId}`} />}
        title={q.data?.name ?? "Assignment"}
        subtitle={q.data?.courseName}
      />
      {q.data ? (
        <>
          {q.isError && <StaleBanner error={q.error} onRetry={() => q.refetch()} />}
          <AssignmentContent a={q.data} now={now} />
        </>
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : (
        <SkeletonPage />
      )}
    </PullToRefresh>
  );
}

function AssignmentContent({ a, now }: { a: AssignmentDetail; now: Date }) {
  const s = a.submission;
  const pct =
    s?.score !== null && s?.score !== undefined && a.pointsPossible
      ? (s.score / a.pointsPossible) * 100
      : null;
  const baseUrl = new URL(a.htmlUrl).origin;
  const canSubmit = a.submissionTypes.some(
    (t) =>
      t.startsWith("online") ||
      t === "media_recording" ||
      t === "student_annotation" ||
      t === "external_tool",
  );
  const color = courseColor(a.courseId);

  return (
    <div className="animate-cb-in">
      <Section className="mt-1">
        <Card className="p-4">
          <div className="flex items-center gap-4">
            {s && (s.score !== null || s.grade) ? (
              <ScoreRing
                percent={pct}
                size={72}
                stroke={7}
                label={pct === null ? (s.grade ?? "—") : `${Math.round(pct)}%`}
              />
            ) : (
              <span
                className="grid h-[72px] w-[72px] shrink-0 place-items-center rounded-full"
                style={{ backgroundColor: `color-mix(in oklch, ${color} 15%, transparent)`, color }}
              >
                <CalendarClock className="h-7 w-7" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <StatusPill status={a.status} />
                {s?.late && a.status !== "late" && <StatusPill status="late" />}
              </div>
              {s && s.score !== null ? (
                <p className="mt-1 text-[15px]">
                  <GradeText percent={pct} grade={null} />{" "}
                  <span className="text-muted-foreground">
                    · {formatPoints(s.score)} / {formatPoints(a.pointsPossible)} pts
                  </span>
                </p>
              ) : (
                <p className="mt-1 text-[15px] font-medium">
                  {a.pointsPossible !== null
                    ? `${formatPoints(a.pointsPossible)} points`
                    : "Not graded"}
                </p>
              )}
              {s?.hidden && (
                <p className="text-[12.5px] text-muted-foreground">
                  Graded — your teacher hasn't released it yet.
                </p>
              )}
              <p className="mt-0.5 text-[12.5px] text-muted-foreground">{dueLabel(a.dueAt, now)}</p>
            </div>
          </div>
        </Card>
      </Section>

      <Section title="Details">
        <List>
          <Detail label="Due" value={fullDateLabel(a.dueAt)} />
          {a.unlockAt && <Detail label="Available" value={fullDateLabel(a.unlockAt)} />}
          {a.lockAt && <Detail label="Closes" value={fullDateLabel(a.lockAt)} />}
          <Detail
            label="Submit as"
            value={
              a.submissionTypes
                .map((t) => SUBMISSION_LABELS[t] ?? t.replace(/_/g, " "))
                .join(", ") || "—"
            }
          />
          {a.allowedAttempts !== null && a.allowedAttempts > 0 && (
            <Detail label="Attempts" value={`${s?.attempt ?? 0} of ${a.allowedAttempts} used`} />
          )}
          {s?.submittedAt && (
            <Detail
              label="Submitted"
              value={`${fullDateLabel(s.submittedAt)}${s.late ? " (late)" : ""}`}
            />
          )}
          {s?.gradedAt && s.score !== null && (
            <Detail label="Graded" value={agoLabel(s.gradedAt, now)} />
          )}
        </List>
      </Section>

      {(!s || (s.score === null && !s.excused)) && <GoalNeed a={a} />}

      <div className="px-safe mt-4">
        <a
          href={a.htmlUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-[15px] font-semibold text-primary-foreground active:opacity-80"
        >
          {canSubmit && a.status === "open" ? (
            <Upload className="h-4 w-4" />
          ) : canSubmit && s?.submittedAt ? (
            <RotateCcw className="h-4 w-4" />
          ) : (
            <ExternalLink className="h-4 w-4" />
          )}
          {canSubmit && a.status === "open"
            ? "Submit in Canvas"
            : canSubmit && s?.submittedAt
              ? "Resubmit or view in Canvas"
              : "Open in Canvas"}
        </a>
        <Link
          to="/canvas/coach"
          search={{ mode: "breakdown", courseId: a.courseId, assignmentId: a.id, title: a.name }}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-accent py-3 text-[15px] font-semibold text-accent-foreground active:opacity-80"
        >
          <Sparkles className="h-4 w-4" /> Break it down with AI
        </Link>
      </div>

      {a.comments.length > 0 && (
        <Section title="Feedback" count={a.comments.length}>
          <List>
            {a.comments.map((c) => (
              <div key={c.id} className="px-4 py-3">
                <p className="flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
                  <MessageSquare className="h-3.5 w-3.5" /> {c.author} ·{" "}
                  {agoLabel(c.createdAt, now)}
                </p>
                <p className="mt-1 whitespace-pre-wrap text-[14.5px]">{c.comment}</p>
              </div>
            ))}
          </List>
        </Section>
      )}

      {a.rubric.length > 0 && (
        <Section title="Rubric">
          <List>
            {a.rubric.map((c) => (
              <div key={c.id} className="px-4 py-3">
                <div className="flex items-start gap-3">
                  <p className="min-w-0 flex-1 text-[14.5px] font-medium">{c.description}</p>
                  <span className="shrink-0 text-[13px] tabular-nums text-muted-foreground">
                    {c.assessed?.points !== null && c.assessed?.points !== undefined
                      ? `${formatPoints(c.assessed.points)} / `
                      : ""}
                    {formatPoints(c.points)} pts
                  </span>
                </div>
                {c.longDescription && (
                  <p className="mt-1 text-[13px] text-muted-foreground">{c.longDescription}</p>
                )}
                {c.ratings.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {c.ratings.map((r) => {
                      const picked = c.assessed?.ratingId === r.id;
                      return (
                        <span
                          key={r.id}
                          className={
                            picked
                              ? "rounded-lg bg-primary px-2 py-1 text-[12px] font-medium text-primary-foreground"
                              : "rounded-lg bg-muted px-2 py-1 text-[12px] text-muted-foreground"
                          }
                        >
                          {r.description || "Rating"} · {formatPoints(r.points)}
                        </span>
                      );
                    })}
                  </div>
                )}
                {c.assessed?.comments && (
                  <p className="mt-2 rounded-lg bg-accent px-2.5 py-1.5 text-[13px] text-accent-foreground">
                    {c.assessed.comments}
                  </p>
                )}
              </div>
            ))}
          </List>
        </Section>
      )}

      {a.descriptionHtml && (
        <Section title="Instructions">
          <Card className="px-4 py-2">
            <SafeHtml html={a.descriptionHtml} baseUrl={baseUrl} />
          </Card>
        </Section>
      )}
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 px-4 py-3 text-[14.5px]">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right">{value}</span>
    </div>
  );
}

/** "To reach your goal you need X on this" — only when a course goal is set. */
function GoalNeed({ a }: { a: AssignmentDetail }) {
  const { prefs } = usePrefs();
  const goal = prefs.targets[a.courseId];
  const course = useCourseDetail(a.courseId);
  if (goal === undefined || !course.data || !a.pointsPossible) return null;
  const need = scoreNeeded(course.data.groups, course.data.weighted, a.id, goal);
  const text =
    need.kind === "secured"
      ? `Your ${formatPercent(goal)} goal in this course holds whatever you score here.`
      : need.kind === "impossible"
        ? `This alone can't bring the course to ${formatPercent(goal)}${need.max !== null ? ` (max ${formatPercent(need.max)})` : ""}.`
        : `Score at least ${formatPoints(need.score)}/${formatPoints(a.pointsPossible)} (${Math.ceil(need.percent)}%) to be at your ${formatPercent(goal)} goal.`;
  return (
    <div className="px-safe mt-3">
      <p className="flex items-start gap-2 rounded-xl bg-accent px-3 py-2.5 text-[13.5px] text-accent-foreground">
        <Target className="mt-0.5 h-4 w-4 shrink-0" />
        {text}
      </p>
    </div>
  );
}

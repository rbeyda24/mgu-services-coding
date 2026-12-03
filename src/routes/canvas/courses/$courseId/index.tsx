import { Link, createFileRoute } from "@tanstack/react-router";
import { format } from "date-fns";
import { ChevronDown, ChevronRight, EyeOff, Info, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { BackLink } from "@/components/classboard/BackLink";
import { WhatIfPanel } from "@/components/classboard/WhatIf";
import { PullToRefresh } from "@/components/classboard/PullToRefresh";
import {
  Card,
  ErrorState,
  GradeText,
  List,
  OpenInCanvas,
  PageHeader,
  ProgressBar,
  ScoreRing,
  Section,
  SkeletonPage,
  StaleBanner,
  StatusPill,
  courseColor,
} from "@/components/classboard/ui";
import { dueLabel, toDate } from "@/lib/canvas/dates";
import {
  computeCourseGrade,
  formatPercent,
  formatPoints,
  letterFor,
  type GroupResult,
} from "@/lib/canvas/grades";
import { usePrefs } from "@/lib/canvas/prefs";
import { useCourseDetail } from "@/lib/canvas/queries";
import type { AssignmentGroup, CourseAssignment, CourseDetail } from "@/lib/canvas/types";
import { useNow } from "@/lib/canvas/use-now";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/canvas/courses/$courseId/")({
  head: () => ({ meta: [{ title: "Course · Classboard" }] }),
  component: CoursePage,
});

function CoursePage() {
  const { courseId } = Route.useParams();
  const q = useCourseDetail(courseId);
  const now = useNow();
  return (
    <PullToRefresh onRefresh={() => q.refetch()}>
      <PageHeader
        back={<BackLink label="Courses" fallback="/canvas/courses" />}
        title={q.data?.course.name ?? "Course"}
        subtitle={
          q.data ? [q.data.course.code, q.data.course.term].filter(Boolean).join(" · ") : undefined
        }
      />
      {q.data ? (
        <>
          {q.isError && <StaleBanner error={q.error} onRetry={() => q.refetch()} />}
          <CourseContent detail={q.data} now={now} />
        </>
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : (
        <SkeletonPage />
      )}
    </PullToRefresh>
  );
}

function CourseContent({ detail, now }: { detail: CourseDetail; now: Date }) {
  const { course } = detail;
  const calc = useMemo(() => computeCourseGrade(detail.groups, detail.weighted), [detail]);
  const official = course.hideFinalGrades ? null : course.currentScore;
  const shown = official ?? (course.hideFinalGrades ? null : calc.percent);
  const differs =
    official !== null && calc.percent !== null && Math.abs(official - calc.percent) >= 0.5;
  const upcoming = detail.groups
    .flatMap((g) => g.assignments)
    .filter((a) => a.status === "open" && a.dueAt && toDate(a.dueAt)! > now)
    .sort((a, b) => Date.parse(a.dueAt!) - Date.parse(b.dueAt!))
    .slice(0, 3);

  return (
    <div className="animate-cb-in">
      <Section className="mt-1">
        <Card className="flex items-center gap-4 p-4">
          <ScoreRing
            percent={shown}
            size={84}
            stroke={8}
            label={shown === null ? "—" : formatPercent(shown, 1)}
          />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] text-muted-foreground">Current grade</p>
            {course.hideFinalGrades ? (
              <p className="text-[15px] font-medium">Your teacher has hidden the total grade.</p>
            ) : (
              <GradeText
                percent={shown}
                grade={course.currentGrade ?? letterFor(shown)}
                className="text-2xl"
              />
            )}
            <p className="mt-1 text-[12px] text-muted-foreground">
              {detail.weighted ? "Weighted by category" : "Total points"} · graded work only
            </p>
          </div>
        </Card>
        {differs && (
          <p className="mt-2 flex items-start gap-1.5 px-1 text-[12px] text-muted-foreground">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Canvas reports {formatPercent(official)}; the breakdown below works out to{" "}
            {formatPercent(calc.percent)}. Hidden grades or special course settings can cause small
            differences. Canvas's number is the official one.
          </p>
        )}
      </Section>

      {upcoming.length > 0 && (
        <Section title="Coming up">
          <List>
            {upcoming.map((a) => (
              <AssignmentRow key={a.id} courseId={course.id} a={a} now={now} />
            ))}
          </List>
        </Section>
      )}

      <WhatIfPanel detail={detail} now={now} />

      <TrendChart groups={detail.groups} courseId={course.id} />

      <Section title="Breakdown">
        <div className="space-y-2.5">
          {detail.groups.map((g, i) => (
            <GroupCard
              key={g.id}
              group={g}
              result={calc.groups[i]!}
              weighted={detail.weighted}
              courseId={course.id}
              now={now}
            />
          ))}
          {detail.groups.length === 0 && (
            <p className="px-1 text-sm text-muted-foreground">No assignments posted yet.</p>
          )}
        </div>
      </Section>

      <CourseActions courseId={course.id} courseName={course.name} />

      <div className="px-safe mt-6 flex justify-center">
        <OpenInCanvas href={course.htmlUrl} />
      </div>
    </div>
  );
}

function GroupCard({
  group,
  result,
  weighted,
  courseId,
  now,
}: {
  group: AssignmentGroup;
  result: GroupResult;
  weighted: boolean;
  courseId: string;
  now: Date;
}) {
  const [open, setOpen] = useState(false);
  const dropped = new Set(result.droppedIds);
  return (
    <Card>
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full px-4 py-3 text-left active:bg-muted/60"
        aria-expanded={open}
      >
        <div className="flex items-center gap-2">
          <p className="min-w-0 flex-1 truncate text-[15px] font-semibold">{group.name}</p>
          {weighted && (
            <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
              {formatPercent(group.weight, 1)} of grade
            </span>
          )}
          <GradeText percent={result.percent} className="w-14 text-right text-[14px]" />
          <ChevronDown
            className={cn(
              "h-4 w-4 text-muted-foreground transition-transform",
              open && "rotate-180",
            )}
          />
        </div>
        <ProgressBar percent={result.percent} className="mt-2" />
        <p className="mt-1.5 text-[12px] text-muted-foreground">
          {formatPoints(result.earned)} / {formatPoints(result.possible)} pts · {result.gradedCount}{" "}
          of {result.totalCount} graded
          {dropped.size > 0 && ` · ${dropped.size} dropped`}
        </p>
      </button>
      {open && (
        <div className="divide-y divide-border/70 border-t border-border/70">
          {group.assignments.length === 0 && (
            <p className="px-4 py-3 text-sm text-muted-foreground">Nothing here yet.</p>
          )}
          {group.assignments.map((a) => (
            <AssignmentRow
              key={a.id}
              courseId={courseId}
              a={a}
              now={now}
              dropped={dropped.has(a.id)}
            />
          ))}
        </div>
      )}
    </Card>
  );
}

function AssignmentRow({
  courseId,
  a,
  now,
  dropped,
}: {
  courseId: string;
  a: CourseAssignment;
  now: Date;
  dropped?: boolean;
}) {
  const s = a.submission;
  const pct =
    s?.score !== null && s?.score !== undefined && a.pointsPossible
      ? (s.score / a.pointsPossible) * 100
      : null;
  return (
    <Link
      to="/canvas/courses/$courseId/assignments/$assignmentId"
      params={{ courseId, assignmentId: a.id }}
      className="flex items-center gap-3 px-4 py-3 active:bg-muted/70"
    >
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "truncate text-[14.5px] font-medium",
            dropped && "text-muted-foreground line-through",
          )}
        >
          {a.name}
        </p>
        <p className="truncate text-[12px] text-muted-foreground">
          {dueLabel(a.dueAt, now)}
          {a.omitFromFinalGrade && " · doesn't count"}
          {dropped && " · dropped"}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-0.5">
        {s && (s.score !== null || s.excused) ? (
          s.excused ? (
            <StatusPill status="excused" />
          ) : (
            <>
              <GradeText percent={pct} className="text-[14px]" />
              <span className="text-[11px] tabular-nums text-muted-foreground">
                {formatPoints(s.score)}/{formatPoints(a.pointsPossible)}
              </span>
            </>
          )
        ) : (
          <>
            {a.status !== "open" && <StatusPill status={a.status} />}
            {s?.hidden && <span className="text-[11px] text-muted-foreground">Grade hidden</span>}
            {a.pointsPossible !== null && a.status === "open" && (
              <span className="text-[11px] tabular-nums text-muted-foreground">
                {formatPoints(a.pointsPossible)} pts
              </span>
            )}
          </>
        )}
      </div>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60" />
    </Link>
  );
}

function TrendChart({ groups, courseId }: { groups: AssignmentGroup[]; courseId: string }) {
  const points = useMemo(() => {
    return groups
      .flatMap((g) => g.assignments)
      .filter(
        (a) =>
          !a.omitFromFinalGrade &&
          a.submission &&
          !a.submission.excused &&
          a.submission.score !== null &&
          (a.pointsPossible ?? 0) > 0,
      )
      .map((a) => {
        const when =
          toDate(a.dueAt) ?? toDate(a.submission!.gradedAt) ?? toDate(a.submission!.submittedAt);
        return when
          ? {
              t: when.getTime(),
              name: a.name,
              pct: Math.round((a.submission!.score! / a.pointsPossible!) * 1000) / 10,
            }
          : null;
      })
      .filter((p): p is { t: number; name: string; pct: number } => p !== null)
      .sort((a, b) => a.t - b.t);
  }, [groups]);

  if (points.length < 2) return null;
  const color = courseColor(courseId);
  const min = Math.max(0, Math.floor(Math.min(...points.map((p) => p.pct)) / 10) * 10 - 10);
  const max = Math.max(100, Math.ceil(Math.max(...points.map((p) => p.pct)) / 10) * 10);

  return (
    <Section title="Score trend">
      <Card className="px-2 pt-4 pb-2">
        <div
          className="h-44 w-full"
          role="img"
          aria-label={`Scores on ${points.length} graded assignments over time`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={points} margin={{ top: 4, right: 12, bottom: 0, left: -18 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis
                dataKey="t"
                type="number"
                domain={["dataMin", "dataMax"]}
                tickFormatter={(t: number) => format(t, "MMM d")}
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                tickLine={false}
                axisLine={false}
                minTickGap={24}
              />
              <YAxis
                domain={[min, max]}
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                tickLine={false}
                axisLine={false}
                unit="%"
              />
              <Tooltip
                cursor={{ stroke: "var(--border)" }}
                contentStyle={{
                  background: "var(--popover)",
                  border: "1px solid var(--border)",
                  borderRadius: 12,
                  fontSize: 12,
                  color: "var(--popover-foreground)",
                }}
                labelFormatter={(_, payload) =>
                  (payload?.[0]?.payload as { name?: string } | undefined)?.name ?? ""
                }
                formatter={(v) => [`${v}%`, "Score"]}
              />
              <Line
                type="monotone"
                dataKey="pct"
                stroke={color}
                strokeWidth={2.5}
                dot={{ r: 3, fill: color, strokeWidth: 0 }}
                activeDot={{ r: 5 }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </Section>
  );
}

function CourseActions({ courseId, courseName }: { courseId: string; courseName: string }) {
  const { prefs, setHidden } = usePrefs();
  const hidden = prefs.hiddenCourses.includes(courseId);
  return (
    <Section>
      <List>
        <Link
          to="/canvas/coach"
          search={{ mode: "raise", courseId, title: courseName }}
          className="flex items-center gap-3 px-4 py-3 text-[15px] text-primary active:bg-muted/70"
        >
          <Sparkles className="h-5 w-5" /> Ask the coach how to raise this grade
        </Link>
        <button
          onClick={() => setHidden(courseId, !hidden)}
          className="flex w-full items-center gap-3 px-4 py-3 text-left text-[15px] active:bg-muted/70"
        >
          <EyeOff className="h-5 w-5 text-muted-foreground" />
          {hidden
            ? "Show this course everywhere again"
            : "Hide this course from Today, To-do and Grades"}
        </button>
      </List>
    </Section>
  );
}

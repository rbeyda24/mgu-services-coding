import { Link, createFileRoute } from "@tanstack/react-router";
import { BarChart3 } from "lucide-react";

import { PullToRefresh } from "@/components/classboard/PullToRefresh";
import {
  Card,
  EmptyState,
  ErrorState,
  GradeText,
  List,
  PageHeader,
  ProgressBar,
  ScoreRing,
  Section,
  SkeletonPage,
  StaleBanner,
  courseColor,
} from "@/components/classboard/ui";
import { agoLabel } from "@/lib/canvas/dates";
import { averageScore, formatPercent, formatPoints, letterFor } from "@/lib/canvas/grades";
import { usePrefs } from "@/lib/canvas/prefs";
import { useDashboard } from "@/lib/canvas/queries";
import { useNow } from "@/lib/canvas/use-now";

export const Route = createFileRoute("/canvas/grades")({
  head: () => ({ meta: [{ title: "Grades · Classboard" }] }),
  component: GradesPage,
});

function GradesPage() {
  const q = useDashboard();
  const now = useNow();
  const { prefs } = usePrefs();
  const hidden = new Set(prefs.hiddenCourses);
  const courses = (q.data?.courses ?? []).filter((c) => !hidden.has(c.id));
  const recentGrades = (q.data?.recentGrades ?? []).filter((g) => !hidden.has(g.courseId));
  const visible = courses.filter((c) => !c.hideFinalGrades && c.currentScore !== null);
  const avg = averageScore(visible.map((c) => c.currentScore));
  const best = [...visible].sort((a, b) => (b.currentScore ?? 0) - (a.currentScore ?? 0))[0];
  const focus = [...visible].sort((a, b) => (a.currentScore ?? 0) - (b.currentScore ?? 0))[0];

  return (
    <PullToRefresh onRefresh={() => q.refetch()}>
      <PageHeader title="Grades" />
      {q.data ? (
        <div className="animate-cb-in">
          {q.isError && <StaleBanner error={q.error} onRetry={() => q.refetch()} />}
          {visible.length === 0 ? (
            <Section className="mt-1">
              <Card>
                <EmptyState
                  icon={<BarChart3 className="h-8 w-8" />}
                  title="No grades yet"
                  body="Once teachers post grades, they'll appear here."
                />
              </Card>
            </Section>
          ) : (
            <>
              <Section className="mt-1">
                <Card className="flex items-center gap-4 p-4">
                  <ScoreRing percent={avg} size={84} stroke={8} label={formatPercent(avg, 1)} />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="text-[13px] text-muted-foreground">
                      Average across {visible.length} {visible.length === 1 ? "course" : "courses"}
                    </p>
                    {best && visible.length > 1 && (
                      <p className="truncate text-[13.5px]">
                        <span className="text-muted-foreground">Strongest: </span>
                        {best.name}
                      </p>
                    )}
                    {focus && visible.length > 1 && focus.id !== best?.id && (
                      <p className="truncate text-[13.5px]">
                        <span className="text-muted-foreground">Needs focus: </span>
                        {focus.name}
                      </p>
                    )}
                  </div>
                </Card>
              </Section>

              <Section title="By course">
                <List>
                  {courses.map((c) => {
                    const score = c.hideFinalGrades ? null : c.currentScore;
                    return (
                      <Link
                        key={c.id}
                        to="/canvas/courses/$courseId"
                        params={{ courseId: c.id }}
                        className="block px-4 py-3 active:bg-muted/70"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: courseColor(c.id) }}
                          />
                          <p className="min-w-0 flex-1 truncate text-[15px] font-medium">
                            {c.name}
                          </p>
                          {c.hideFinalGrades ? (
                            <span className="text-[12px] text-muted-foreground">Hidden</span>
                          ) : (
                            <GradeText
                              percent={score}
                              grade={c.currentGrade ?? letterFor(score)}
                              className="text-[14px]"
                            />
                          )}
                        </div>
                        <ProgressBar percent={score} className="mt-2" />
                      </Link>
                    );
                  })}
                </List>
              </Section>
            </>
          )}

          {recentGrades.length > 0 && (
            <Section title="Recently graded" count={recentGrades.length}>
              <List>
                {recentGrades.map((g) => {
                  const pct =
                    g.score !== null && g.pointsPossible
                      ? (g.score / g.pointsPossible) * 100
                      : null;
                  return (
                    <Link
                      key={g.key}
                      to="/canvas/courses/$courseId/assignments/$assignmentId"
                      params={{ courseId: g.courseId, assignmentId: g.assignmentId }}
                      className="flex items-center gap-3 px-4 py-3 active:bg-muted/70"
                    >
                      <span
                        className="h-9 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: courseColor(g.courseId) }}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-medium">{g.title}</p>
                        <p className="truncate text-[12.5px] text-muted-foreground">
                          {g.courseName} · {agoLabel(g.gradedAt, now)}
                        </p>
                      </div>
                      <div className="text-right">
                        {g.excused ? (
                          <span className="text-sm text-muted-foreground">Excused</span>
                        ) : (
                          <>
                            <GradeText percent={pct} className="text-[15px]" />
                            <p className="text-[11px] tabular-nums text-muted-foreground">
                              {g.grade && pct === null
                                ? g.grade
                                : `${formatPoints(g.score)}/${formatPoints(g.pointsPossible)}`}
                            </p>
                          </>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </List>
            </Section>
          )}
          <p className="px-safe mt-6 text-center text-[11px] text-muted-foreground">
            Course grades come straight from Canvas and count graded work only.
          </p>
        </div>
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : (
        <SkeletonPage />
      )}
    </PullToRefresh>
  );
}

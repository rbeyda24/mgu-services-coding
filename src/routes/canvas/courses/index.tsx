import { Link, createFileRoute } from "@tanstack/react-router";
import { BookOpen, ChevronRight } from "lucide-react";

import { PullToRefresh } from "@/components/classboard/PullToRefresh";
import {
  Card,
  EmptyState,
  ErrorState,
  GradeText,
  List,
  PageHeader,
  ProgressBar,
  Section,
  SkeletonPage,
  StaleBanner,
  courseColor,
} from "@/components/classboard/ui";
import { letterFor } from "@/lib/canvas/grades";
import { usePrefs } from "@/lib/canvas/prefs";
import { useDashboard } from "@/lib/canvas/queries";

export const Route = createFileRoute("/canvas/courses/")({
  head: () => ({ meta: [{ title: "Courses · Classboard" }] }),
  component: CoursesPage,
});

function CoursesPage() {
  const q = useDashboard();
  const { prefs } = usePrefs();
  const hiddenSet = new Set(prefs.hiddenCourses);
  const all = q.data?.courses ?? [];
  // Hidden courses stay reachable here (dimmed, at the bottom) so they can be un-hidden.
  const courses = [
    ...all.filter((c) => !hiddenSet.has(c.id)),
    ...all.filter((c) => hiddenSet.has(c.id)),
  ];
  return (
    <PullToRefresh onRefresh={() => q.refetch()}>
      <PageHeader
        title="Courses"
        subtitle={
          all.length ? `${all.filter((c) => !hiddenSet.has(c.id)).length} active` : undefined
        }
      />
      {q.data ? (
        <>
          {q.isError && <StaleBanner error={q.error} onRetry={() => q.refetch()} />}
          <Section className="mt-1">
            {courses.length === 0 ? (
              <Card>
                <EmptyState
                  icon={<BookOpen className="h-8 w-8" />}
                  title="No active courses"
                  body="Courses you're enrolled in as a student will show up here."
                />
              </Card>
            ) : (
              <List>
                {courses.map((c) => {
                  const score = c.hideFinalGrades ? null : c.currentScore;
                  const isHidden = hiddenSet.has(c.id);
                  return (
                    <Link
                      key={c.id}
                      to="/canvas/courses/$courseId"
                      params={{ courseId: c.id }}
                      className={`flex items-center gap-3 px-4 py-3.5 active:bg-muted/70 ${isHidden ? "opacity-50" : ""}`}
                    >
                      <span
                        className="h-11 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: courseColor(c.id) }}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-semibold">{c.name}</p>
                        <p className="truncate text-[12.5px] text-muted-foreground">
                          {[c.code, c.term, isHidden ? "Hidden" : null].filter(Boolean).join(" · ")}
                        </p>
                        <ProgressBar percent={score} className="mt-2" />
                      </div>
                      <div className="w-20 shrink-0 text-right">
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
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60" />
                    </Link>
                  );
                })}
              </List>
            )}
          </Section>
        </>
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : (
        <SkeletonPage />
      )}
    </PullToRefresh>
  );
}

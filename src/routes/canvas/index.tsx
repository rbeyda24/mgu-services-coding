import { Link, createFileRoute } from "@tanstack/react-router";
import { format } from "date-fns";
import {
  ChevronDown,
  ChevronRight,
  Info,
  PartyPopper,
  Settings,
  Sparkles,
  Zap,
} from "lucide-react";
import { useMemo, useState } from "react";

import { PullToRefresh } from "@/components/classboard/PullToRefresh";
import { WorkRow } from "@/components/classboard/WorkRow";
import {
  Card,
  EmptyState,
  ErrorState,
  GradeText,
  List,
  OpenInCanvas,
  PageHeader,
  ScoreRing,
  Section,
  SkeletonPage,
  StaleBanner,
  courseColor,
} from "@/components/classboard/ui";
import { agoLabel } from "@/lib/canvas/dates";
import { formatPoints } from "@/lib/canvas/grades";
import { useDashboard } from "@/lib/canvas/queries";
import { rankFocus } from "@/lib/canvas/focus";
import { usePrefs } from "@/lib/canvas/prefs";
import { buildToday, visibleDashboard } from "@/lib/canvas/today";
import type { Announcement, Dashboard, WorkItem } from "@/lib/canvas/types";
import { useNow } from "@/lib/canvas/use-now";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/canvas/")({
  head: () => ({ meta: [{ title: "Today · Classboard" }] }),
  component: TodayPage,
});

function greeting(now: Date) {
  const h = now.getHours();
  if (h < 5) return "Up late";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function TodayPage() {
  const now = useNow();
  const q = useDashboard();

  return (
    <PullToRefresh onRefresh={() => q.refetch()}>
      <PageHeader
        subtitle={format(now, "EEEE, MMMM d")}
        title={q.data ? `${greeting(now)}, ${q.data.profile.shortName}` : greeting(now)}
        right={
          <>
            <Link
              to="/canvas/coach"
              aria-label="AI coach"
              className="grid h-9 w-9 place-items-center rounded-full bg-accent text-accent-foreground active:opacity-70"
            >
              <Sparkles className="h-[18px] w-[18px]" />
            </Link>
            <Link
              to="/canvas/settings"
              aria-label="Settings"
              className="grid h-9 w-9 place-items-center rounded-full bg-secondary active:opacity-70"
            >
              {q.data?.profile.avatarUrl ? (
                <img
                  src={q.data.profile.avatarUrl}
                  alt=""
                  className="h-9 w-9 rounded-full object-cover"
                />
              ) : (
                <Settings className="h-[18px] w-[18px]" />
              )}
            </Link>
          </>
        }
      />
      {q.data ? (
        <>
          {q.isError && <StaleBanner error={q.error} onRetry={() => q.refetch()} />}
          <TodayContent data={q.data} now={now} />
        </>
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : (
        <SkeletonPage />
      )}
    </PullToRefresh>
  );
}

function TodayContent({ data: raw, now }: { data: Dashboard; now: Date }) {
  const { prefs } = usePrefs();
  const data = useMemo(
    () => visibleDashboard(raw, prefs.hiddenCourses),
    [raw, prefs.hiddenCourses],
  );
  const view = useMemo(() => buildToday(data, now), [data, now]);
  const focus = useMemo(
    () =>
      rankFocus(
        [...view.missing, ...view.overdue, ...view.today, ...view.tomorrow, ...view.week],
        data.courses,
        now,
        prefs.targets,
      ),
    [view, data.courses, now, prefs.targets],
  );
  const dueSoon = view.today.length + view.tomorrow.length;
  const nothingDue = !view.missing.length && !view.overdue.length && !dueSoon && !view.week.length;

  return (
    <div className="animate-cb-in">
      <div className="px-safe grid grid-cols-3 gap-2.5">
        <Stat
          to="today"
          label="Due today"
          value={view.today.length}
          tone={view.today.length ? "ok" : "none"}
        />
        <Stat
          to="week"
          label="Next 7 days"
          value={view.today.length + view.tomorrow.length + view.week.length}
          tone="none"
        />
        <Stat
          to="missing"
          label="Missing"
          value={view.missing.length}
          tone={view.missing.length ? "low" : "great"}
        />
      </div>

      {data.warnings.length > 0 && (
        <div className="px-safe mt-3">
          <p className="flex items-start gap-2 rounded-xl bg-muted px-3 py-2 text-[12.5px] text-muted-foreground">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {data.warnings.join(" ")}
          </p>
        </div>
      )}

      {focus.length > 0 && (
        <Section
          title={
            <span className="flex items-center gap-1.5">
              <Zap className="h-4 w-4 text-primary" /> Do next
            </span>
          }
          action={
            <Link
              to="/canvas/coach"
              search={{ mode: "plan" }}
              className="flex items-center gap-1 text-[13px] font-medium text-primary"
            >
              <Sparkles className="h-3.5 w-3.5" /> Plan my night
            </Link>
          }
        >
          <List>
            {focus.map(({ item, reasons }) => (
              <div key={item.key}>
                <WorkRow item={item} now={now} />
                <p className="-mt-1.5 line-clamp-2 pb-2.5 pl-[3.75rem] pr-4 text-[12px] font-medium text-primary">
                  {reasons.join(" · ")}
                </p>
              </div>
            ))}
          </List>
        </Section>
      )}

      {view.missing.length > 0 && (
        <WorkSection title="Missing" items={view.missing} now={now} limit={5} filter="missing" />
      )}
      {view.overdue.length > 0 && (
        <WorkSection title="Past due" items={view.overdue} now={now} limit={4} />
      )}
      {view.today.length > 0 && <WorkSection title="Today" items={view.today} now={now} />}
      {view.tomorrow.length > 0 && <WorkSection title="Tomorrow" items={view.tomorrow} now={now} />}
      {view.week.length > 0 && (
        <WorkSection title="This week" items={view.week} now={now} limit={6} filter="upcoming" />
      )}

      {nothingDue && (
        <Section>
          <Card>
            <EmptyState
              icon={<PartyPopper className="h-8 w-8 text-tone-great" />}
              title="You're all caught up"
              body="Nothing due in the next week. Nice work."
            />
          </Card>
        </Section>
      )}

      {data.recentGrades.length > 0 && (
        <Section title="New grades" action={<SeeAll to="/canvas/grades" />}>
          <List>
            {data.recentGrades.slice(0, 5).map((g) => {
              const pct =
                g.score !== null && g.pointsPossible ? (g.score / g.pointsPossible) * 100 : null;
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
                        <GradeText percent={pct} className="text-[15px]" grade={null} />
                        <p className="text-[11px] tabular-nums text-muted-foreground">
                          {formatPoints(g.score)}/{formatPoints(g.pointsPossible)}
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

      {data.courses.length > 0 && (
        <Section title="Courses" action={<SeeAll to="/canvas/courses" />}>
          <div className="-mx-4 flex snap-x gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
            {data.courses.map((c) => (
              <Link
                key={c.id}
                to="/canvas/courses/$courseId"
                params={{ courseId: c.id }}
                className="w-36 shrink-0 snap-start rounded-2xl border border-border/60 bg-card p-3 active:opacity-80"
              >
                <div
                  className="mb-2 h-1 w-8 rounded-full"
                  style={{ backgroundColor: courseColor(c.id) }}
                />
                <ScoreRing
                  percent={c.hideFinalGrades ? null : c.currentScore}
                  size={48}
                  stroke={5}
                />
                <p className="mt-2 line-clamp-2 text-[13px] font-medium leading-snug">{c.name}</p>
              </Link>
            ))}
          </div>
        </Section>
      )}

      {data.announcements.length > 0 && (
        <Section
          title="Announcements"
          count={data.announcements.filter((a) => !a.read).length || undefined}
        >
          <List>
            {data.announcements.slice(0, 5).map((a) => (
              <AnnouncementRow key={a.id} a={a} now={now} />
            ))}
          </List>
        </Section>
      )}

      <p className="px-safe mt-6 text-center text-[11px] text-muted-foreground">
        Updated {agoLabel(data.fetchedAt, now)} · Pull down to refresh
      </p>
    </div>
  );
}

function Stat({
  to,
  label,
  value,
  tone,
}: {
  to: "today" | "week" | "missing";
  label: string;
  value: number;
  tone: "ok" | "low" | "great" | "none";
}) {
  const filter = to === "missing" ? "missing" : "upcoming";
  return (
    <Link
      to="/canvas/assignments"
      search={{ filter }}
      className="rounded-2xl border border-border/60 bg-card px-3 py-3 active:opacity-80"
    >
      <p
        className={cn(
          "text-[26px] font-bold leading-none tabular-nums",
          tone === "ok" && "text-tone-ok",
          tone === "low" && "text-tone-low",
          tone === "great" && "text-tone-great",
        )}
      >
        {value}
      </p>
      <p className="mt-1.5 text-[12px] font-medium text-muted-foreground">{label}</p>
    </Link>
  );
}

function SeeAll({ to }: { to: "/canvas/grades" | "/canvas/courses" }) {
  return (
    <Link
      to={to}
      className="flex items-center text-[13px] font-medium text-primary active:opacity-70"
    >
      See all <ChevronRight className="h-3.5 w-3.5" />
    </Link>
  );
}

function WorkSection({
  title,
  items,
  now,
  limit,
  filter,
}: {
  title: string;
  items: WorkItem[];
  now: Date;
  limit?: number;
  filter?: "missing" | "upcoming";
}) {
  const shown = limit ? items.slice(0, limit) : items;
  return (
    <Section
      title={title}
      count={items.length}
      action={
        limit && items.length > limit && filter ? (
          <Link
            to="/canvas/assignments"
            search={{ filter }}
            className="flex items-center text-[13px] font-medium text-primary"
          >
            See all <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        ) : undefined
      }
    >
      <List>
        {shown.map((item) => (
          <WorkRow key={item.key} item={item} now={now} />
        ))}
      </List>
    </Section>
  );
}

function AnnouncementRow({ a, now }: { a: Announcement; now: Date }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="px-4 py-3">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-start gap-3 text-left"
        aria-expanded={open}
      >
        <span
          className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
          style={{ backgroundColor: a.read ? "transparent" : courseColor(a.courseId) }}
        />
        <div className="min-w-0 flex-1">
          <p className={cn("text-[15px]", a.read ? "font-normal" : "font-semibold")}>{a.title}</p>
          <p className="truncate text-[12.5px] text-muted-foreground">
            {[a.courseName, a.author, agoLabel(a.postedAt, now)].filter(Boolean).join(" · ")}
          </p>
          {a.excerpt && (
            <p className={cn("mt-1 text-[13.5px] text-muted-foreground", !open && "line-clamp-2")}>
              {a.excerpt}
            </p>
          )}
        </div>
        <ChevronDown
          className={cn(
            "mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180",
          )}
        />
      </button>
      {open && (
        <OpenInCanvas href={a.htmlUrl} label="Read full announcement" className="mt-2 ml-5" />
      )}
    </div>
  );
}

import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { addDays, endOfDay, format, startOfDay } from "date-fns";
import { ListChecks, Search, X } from "lucide-react";
import { useMemo, useState } from "react";

import { PullToRefresh } from "@/components/classboard/PullToRefresh";
import { WorkRow } from "@/components/classboard/WorkRow";
import {
  Card,
  EmptyState,
  ErrorState,
  List,
  PageHeader,
  Section,
  SkeletonPage,
  StaleBanner,
  courseColor,
} from "@/components/classboard/ui";
import { isFinished, toDate } from "@/lib/canvas/dates";
import { usePrefs } from "@/lib/canvas/prefs";
import { searchId } from "@/lib/canvas/errors";
import { useDashboard, usePlanner } from "@/lib/canvas/queries";
import { buildToday, dedupeKey, withoutHidden } from "@/lib/canvas/today";
import type { WorkItem } from "@/lib/canvas/types";
import { useNow } from "@/lib/canvas/use-now";
import { cn } from "@/lib/utils";

const FILTERS = ["upcoming", "missing", "done", "all"] as const;
type Filter = (typeof FILTERS)[number];
const FILTER_LABEL: Record<Filter, string> = {
  upcoming: "Upcoming",
  missing: "Missing",
  done: "Done",
  all: "All",
};

type Search = { filter: Filter; course?: string | undefined };

export const Route = createFileRoute("/canvas/assignments")({
  validateSearch: (raw: Record<string, unknown>): Search => ({
    filter: FILTERS.includes(raw["filter"] as Filter) ? (raw["filter"] as Filter) : "upcoming",
    course: searchId(raw["course"]),
  }),
  head: () => ({ meta: [{ title: "To-do · Classboard" }] }),
  component: AssignmentsPage,
});

function AssignmentsPage() {
  const { filter, course } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const now = useNow();
  const [range] = useState(() => {
    const today = new Date();
    return {
      start: startOfDay(addDays(today, -30)).toISOString(),
      end: endOfDay(addDays(today, 60)).toISOString(),
    };
  });
  const planner = usePlanner(range);
  const dash = useDashboard();
  const [query, setQuery] = useState("");

  const { prefs } = usePrefs();
  const all = useMemo(() => {
    if (!planner.data) return null;
    const view = buildToday(
      { planner: planner.data.items, missing: dash.data?.missing ?? [] },
      now,
    );
    const missingKeys = new Set(view.missing.map(dedupeKey));
    const items = [
      ...view.missing,
      ...planner.data.items.filter((i) => !missingKeys.has(dedupeKey(i))),
    ];
    return withoutHidden(items, prefs.hiddenCourses).filter((i) => i.type !== "announcement");
  }, [planner.data, dash.data, now, prefs.hiddenCourses]);

  const courses = (dash.data?.courses ?? []).filter((c) => !prefs.hiddenCourses.includes(c.id));

  const filtered = useMemo(() => {
    if (!all) return [];
    const q = query.trim().toLowerCase();
    return all
      .filter((i) => {
        if (course && i.courseId !== course) return false;
        if (q && !`${i.title} ${i.courseName ?? ""}`.toLowerCase().includes(q)) return false;
        const due = toDate(i.dueAt);
        switch (filter) {
          case "missing":
            return i.status === "missing";
          case "done":
            return isFinished(i.status);
          case "upcoming":
            return (
              !isFinished(i.status) && i.status !== "missing" && (!due || due >= startOfDay(now))
            );
          default:
            return true;
        }
      })
      .sort((a, b) => {
        const ta = a.dueAt ? Date.parse(a.dueAt) : Infinity;
        const tb = b.dueAt ? Date.parse(b.dueAt) : Infinity;
        return filter === "done" ? tb - ta : ta - tb;
      });
  }, [all, filter, course, query, now]);

  const grouped = useMemo(() => groupForList(filtered), [filtered]);

  const setSearch = (next: Partial<Search>) =>
    navigate({ search: (prev: Search) => ({ ...prev, ...next }), replace: true });

  return (
    <PullToRefresh onRefresh={() => Promise.all([planner.refetch(), dash.refetch()])}>
      <PageHeader
        title="To-do"
        subtitle={
          all ? `${filtered.length} ${filtered.length === 1 ? "item" : "items"}` : undefined
        }
      />

      <div className="px-safe space-y-2.5">
        <div className="flex items-center gap-2 rounded-xl bg-secondary px-3 py-2">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search assignments"
            aria-label="Search assignments"
            className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground"
          />
          {query && (
            <button onClick={() => setQuery("")} aria-label="Clear search">
              <X className="h-4 w-4 text-muted-foreground" />
            </button>
          )}
        </div>
        <div role="tablist" className="grid grid-cols-4 rounded-xl bg-secondary p-0.5">
          {FILTERS.map((f) => (
            <button
              key={f}
              role="tab"
              aria-selected={filter === f}
              onClick={() => setSearch({ filter: f })}
              className={cn(
                "rounded-[10px] py-1.5 text-[13px] font-medium transition-colors",
                filter === f ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
              )}
            >
              {FILTER_LABEL[f]}
            </button>
          ))}
        </div>
        {courses.length > 1 && (
          <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
            <Chip active={!course} onClick={() => setSearch({ course: undefined })}>
              All courses
            </Chip>
            {courses.map((c) => (
              <Chip
                key={c.id}
                active={course === c.id}
                onClick={() => setSearch({ course: course === c.id ? undefined : c.id })}
                color={courseColor(c.id)}
              >
                {c.code || c.name}
              </Chip>
            ))}
          </div>
        )}
      </div>

      {planner.data ? (
        <>
          {planner.isError && (
            <StaleBanner error={planner.error} onRetry={() => planner.refetch()} />
          )}
          {filtered.length === 0 ? (
            <Section>
              <Card>
                <EmptyState
                  icon={<ListChecks className="h-8 w-8" />}
                  title={
                    query
                      ? "No matches"
                      : filter === "missing"
                        ? "Nothing missing"
                        : filter === "upcoming"
                          ? "Nothing coming up"
                          : "Nothing here"
                  }
                  body={
                    query ? "Try a different search." : "Covers the last 30 days and next 60 days."
                  }
                />
              </Card>
            </Section>
          ) : (
            grouped.map(([label, items]) => (
              <Section key={label} title={label} count={items.length}>
                <List>
                  {items.map((i) => (
                    <WorkRow key={i.key} item={i} now={now} showCourse={!course} />
                  ))}
                </List>
              </Section>
            ))
          )}
        </>
      ) : planner.isError ? (
        <ErrorState error={planner.error} onRetry={() => planner.refetch()} />
      ) : (
        <SkeletonPage />
      )}
    </PullToRefresh>
  );
}

function groupForList(items: WorkItem[]): [string, WorkItem[]][] {
  const groups = new Map<string, WorkItem[]>();
  for (const item of items) {
    const d = toDate(item.dueAt);
    const label = d ? format(d, "EEEE, MMM d") : "No due date";
    const list = groups.get(label);
    if (list) list.push(item);
    else groups.set(label, [item]);
  }
  return [...groups.entries()];
}

function Chip({
  active,
  onClick,
  color,
  children,
}: {
  active: boolean;
  onClick: () => void;
  color?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-medium",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-card text-foreground",
      )}
    >
      {color && <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />}
      {children}
    </button>
  );
}

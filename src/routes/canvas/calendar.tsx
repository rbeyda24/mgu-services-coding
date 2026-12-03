import { createFileRoute } from "@tanstack/react-router";
import { addMonths, endOfDay, format, isSameDay, isSameMonth, startOfMonth } from "date-fns";
import { CalendarCheck, ChevronLeft, ChevronRight } from "lucide-react";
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
  SkeletonRows,
  StaleBanner,
  courseColor,
} from "@/components/classboard/ui";
import { dayKey, groupByDay, isFinished, monthGrid } from "@/lib/canvas/dates";
import { usePrefs } from "@/lib/canvas/prefs";
import { usePlanner } from "@/lib/canvas/queries";
import { withoutHidden } from "@/lib/canvas/today";
import { useNow } from "@/lib/canvas/use-now";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/canvas/calendar")({
  head: () => ({ meta: [{ title: "Calendar · Classboard" }] }),
  component: CalendarPage,
});

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

function CalendarPage() {
  const now = useNow();
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [selected, setSelected] = useState(() => new Date());
  const days = useMemo(() => monthGrid(month), [month]);
  const range = useMemo(
    () => ({ start: days[0]!.toISOString(), end: endOfDay(days[days.length - 1]!).toISOString() }),
    [days],
  );
  const q = usePlanner(range);
  const { prefs } = usePrefs();
  const byDay = useMemo(
    () => groupByDay(withoutHidden(q.data?.items ?? [], prefs.hiddenCourses)),
    [q.data, prefs.hiddenCourses],
  );
  const selectedItems = byDay.get(dayKey(selected)) ?? [];

  const go = (delta: number) => {
    const next = addMonths(month, delta);
    setMonth(next);
    setSelected(isSameMonth(now, next) ? now : next);
  };

  return (
    <PullToRefresh onRefresh={() => q.refetch()}>
      <PageHeader
        title={format(month, "MMMM")}
        subtitle={format(month, "yyyy")}
        right={
          <>
            {!isSameMonth(month, now) && (
              <button
                onClick={() => {
                  setMonth(startOfMonth(now));
                  setSelected(now);
                }}
                className="rounded-full bg-secondary px-3 py-1.5 text-[13px] font-medium text-primary"
              >
                Today
              </button>
            )}
            <button
              onClick={() => go(-1)}
              aria-label="Previous month"
              className="grid h-9 w-9 place-items-center rounded-full bg-secondary active:opacity-70"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              onClick={() => go(1)}
              aria-label="Next month"
              className="grid h-9 w-9 place-items-center rounded-full bg-secondary active:opacity-70"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        }
      />

      <div className="px-safe">
        <Card className="p-2">
          <div className="grid grid-cols-7 pb-1 text-center text-[11px] font-semibold text-muted-foreground">
            {WEEKDAYS.map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </div>
          <div
            className="grid grid-cols-7 gap-y-0.5"
            role="grid"
            aria-label={format(month, "MMMM yyyy")}
          >
            {days.map((d) => {
              const items = byDay.get(dayKey(d)) ?? [];
              const inMonth = isSameMonth(d, month);
              const isSel = isSameDay(d, selected);
              const isToday = isSameDay(d, now);
              const open = items.filter((i) => !isFinished(i.status));
              return (
                <button
                  key={d.toISOString()}
                  role="gridcell"
                  aria-selected={isSel}
                  aria-label={`${format(d, "EEEE, MMMM d")}, ${items.length} items`}
                  onClick={() => setSelected(d)}
                  className="flex h-12 flex-col items-center justify-start gap-1 pt-1"
                >
                  <span
                    className={cn(
                      "grid h-7 w-7 place-items-center rounded-full text-[14px] tabular-nums",
                      !inMonth && "text-muted-foreground/50",
                      isToday && !isSel && "font-bold text-primary",
                      isSel && "bg-primary font-semibold text-primary-foreground",
                    )}
                  >
                    {d.getDate()}
                  </span>
                  <span className="flex h-1.5 gap-0.5">
                    {(open.length ? open : items).slice(0, 3).map((i) => (
                      <span
                        key={i.key}
                        className="h-1.5 w-1.5 rounded-full"
                        style={{
                          backgroundColor: courseColor(i.courseId),
                          opacity: open.length ? 1 : 0.35,
                        }}
                      />
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
        </Card>
      </div>

      {q.isError && q.data && <StaleBanner error={q.error} onRetry={() => q.refetch()} />}

      <Section
        title={isSameDay(selected, now) ? "Today" : format(selected, "EEEE, MMM d")}
        count={q.data ? selectedItems.length : undefined}
      >
        {q.data ? (
          selectedItems.length ? (
            <List>
              {selectedItems.map((i) => (
                <WorkRow key={i.key} item={i} now={now} />
              ))}
            </List>
          ) : (
            <Card>
              <EmptyState icon={<CalendarCheck className="h-8 w-8" />} title="Nothing scheduled" />
            </Card>
          )
        ) : q.isError ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : (
          <SkeletonRows rows={2} />
        )}
      </Section>
    </PullToRefresh>
  );
}

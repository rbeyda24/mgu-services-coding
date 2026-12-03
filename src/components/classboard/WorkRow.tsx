import { Link } from "@tanstack/react-router";
import { ChevronRight, ExternalLink } from "lucide-react";

import { dueLabel, isFinished, toDate } from "@/lib/canvas/dates";
import { formatPoints } from "@/lib/canvas/grades";
import type { WorkItem } from "@/lib/canvas/types";
import { cn } from "@/lib/utils";

import { StatusPill, TypeIcon, courseColor } from "./ui";

export function WorkRow({
  item,
  now,
  showCourse = true,
}: {
  item: WorkItem;
  now: Date;
  showCourse?: boolean;
}) {
  const color = courseColor(item.courseId);
  const done = isFinished(item.status);
  const due = toDate(item.dueAt);
  const urgent =
    !done && due !== null && due.getTime() - now.getTime() < 24 * 3600_000 && due > now;
  const overdue = !done && (item.status === "missing" || (due !== null && due < now));

  const body = (
    <>
      <TypeIcon type={item.type} color={color} done={done} />
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "truncate text-[15px] font-medium",
            done && "text-muted-foreground line-through decoration-muted-foreground/40",
          )}
        >
          {item.title}
        </p>
        <div className="mt-0.5 flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
          {showCourse && item.courseName && (
            <>
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
              <span className="truncate">{item.courseName}</span>
              <span aria-hidden>·</span>
            </>
          )}
          <span
            className={cn(
              "shrink-0",
              urgent && "font-semibold text-tone-ok",
              overdue && "font-semibold text-tone-low",
            )}
          >
            {dueLabel(item.dueAt, now)}
          </span>
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        {item.status !== "open" && <StatusPill status={item.status} />}
        {item.pointsPossible !== null && item.pointsPossible > 0 && (
          <span className="text-[11px] tabular-nums text-muted-foreground">
            {formatPoints(item.pointsPossible)} pts
          </span>
        )}
      </div>
    </>
  );

  if (item.courseId && item.assignmentId) {
    return (
      <Link
        to="/canvas/courses/$courseId/assignments/$assignmentId"
        params={{ courseId: item.courseId, assignmentId: item.assignmentId }}
        className="flex items-center gap-3 px-4 py-3 active:bg-muted/70"
      >
        {body}
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60" />
      </Link>
    );
  }
  return (
    <a
      href={item.htmlUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-3 px-4 py-3 active:bg-muted/70"
    >
      {body}
      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60" />
    </a>
  );
}

import { FlaskConical, RotateCcw, Target } from "lucide-react";
import { useMemo, useState } from "react";

import { dueLabel } from "@/lib/canvas/dates";
import { formatPercent, formatPoints } from "@/lib/canvas/grades";
import { usePrefs } from "@/lib/canvas/prefs";
import type { CourseDetail } from "@/lib/canvas/types";
import {
  TARGETS,
  gradeRange,
  projectGrade,
  remainingAssignments,
  scoreNeeded,
  type Hypotheticals,
} from "@/lib/canvas/whatif";
import { cn } from "@/lib/utils";

import { Card, GradeText, ScoreRing, Section } from "./ui";

export function WhatIfPanel({ detail, now }: { detail: CourseDetail; now: Date }) {
  const { prefs, setTarget } = usePrefs();
  const courseId = detail.course.id;
  const goal = prefs.targets[courseId] ?? null;
  const [hyp, setHyp] = useState<Hypotheticals>({});

  const remaining = useMemo(
    () =>
      remainingAssignments(detail.groups)
        .slice()
        .sort(
          (a, b) =>
            (a.dueAt ? Date.parse(a.dueAt) : Infinity) - (b.dueAt ? Date.parse(b.dueAt) : Infinity),
        ),
    [detail.groups],
  );
  const baseline = useMemo(() => projectGrade(detail.groups, detail.weighted), [detail]);
  const projected = useMemo(() => projectGrade(detail.groups, detail.weighted, hyp), [detail, hyp]);
  const range = useMemo(() => gradeRange(detail.groups, detail.weighted, hyp), [detail, hyp]);
  const touched = Object.keys(hyp).length > 0;
  const delta = projected !== null && baseline !== null ? projected - baseline : null;

  if (detail.course.hideFinalGrades) return null;

  return (
    <Section title="What if?">
      <Card className="p-4">
        <div className="flex items-center gap-4">
          <ScoreRing percent={projected} size={64} stroke={6} label={formatPercent(projected, 1)} />
          <div className="min-w-0 flex-1 text-[13.5px]">
            <p className="text-muted-foreground">
              {touched ? "Projected grade" : "Calculated grade now"}
            </p>
            {touched && delta !== null && (
              <p
                className={cn(
                  "font-semibold tabular-nums",
                  delta >= 0 ? "text-tone-great" : "text-tone-low",
                )}
              >
                {delta >= 0 ? "+" : ""}
                {delta.toFixed(1)} points vs now
              </p>
            )}
            {remaining.length > 0 && (
              <p className="mt-0.5 text-muted-foreground">
                Range if the rest is 0% → 100%:{" "}
                <span className="font-medium text-foreground tabular-nums">
                  {formatPercent(range.worst)} – {formatPercent(range.best)}
                </span>
              </p>
            )}
          </div>
          {touched && (
            <button
              onClick={() => setHyp({})}
              aria-label="Reset what-if scores"
              className="grid h-9 w-9 place-items-center rounded-full bg-secondary active:opacity-70"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="mt-4">
          <p className="flex items-center gap-1.5 text-[13px] font-medium">
            <Target className="h-4 w-4 text-primary" /> Goal for this course
          </p>
          <div className="-mx-4 mt-2 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
            {TARGETS.map((t) => (
              <button
                key={t.letter}
                onClick={() => setTarget(courseId, goal === t.percent ? null : t.percent)}
                aria-pressed={goal === t.percent}
                className={cn(
                  "shrink-0 rounded-full border px-3 py-1 text-[13px] font-medium",
                  goal === t.percent
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card",
                )}
              >
                {t.letter} <span className="opacity-70">{t.percent}%</span>
              </button>
            ))}
          </div>
          {goal !== null && (
            <GoalStatus goal={goal} worst={range.worst} best={range.best} projected={projected} />
          )}
        </div>
      </Card>

      {remaining.length > 0 ? (
        <Card className="mt-2.5 divide-y divide-border/70">
          <p className="flex items-center gap-1.5 px-4 py-2.5 text-[12.5px] text-muted-foreground">
            <FlaskConical className="h-3.5 w-3.5" /> Slide to try scores on work that isn't graded
            yet.
          </p>
          {remaining.map((a) => {
            const pp = a.pointsPossible ?? 0;
            const value = hyp[a.id];
            const need =
              goal !== null ? scoreNeeded(detail.groups, detail.weighted, a.id, goal, hyp) : null;
            return (
              <div key={a.id} className="px-4 py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="min-w-0 flex-1 truncate text-[14.5px] font-medium">{a.name}</p>
                  <span className="shrink-0 text-[13px] tabular-nums">
                    {value === undefined ? (
                      <span className="text-muted-foreground">— / {formatPoints(pp)}</span>
                    ) : (
                      <>
                        <GradeText percent={(value / pp) * 100} />{" "}
                        <span className="text-muted-foreground">
                          {formatPoints(value)}/{formatPoints(pp)}
                        </span>
                      </>
                    )}
                  </span>
                </div>
                <p className="text-[12px] text-muted-foreground">
                  {dueLabel(a.dueAt, now)}
                  {need && value === undefined && (
                    <>
                      {" · "}
                      {need.kind === "secured"
                        ? "goal holds even with a 0"
                        : need.kind === "impossible"
                          ? "can't reach goal with this alone"
                          : `need ${formatPoints(need.score)}/${formatPoints(pp)} (${Math.ceil(need.percent)}%) for goal`}
                    </>
                  )}
                </p>
                <input
                  type="range"
                  min={0}
                  max={pp}
                  step={pp > 20 ? 1 : 0.5}
                  value={value ?? pp}
                  onChange={(e) => setHyp((h) => ({ ...h, [a.id]: Number(e.target.value) }))}
                  aria-label={`What-if score for ${a.name}`}
                  className={cn(
                    "mt-2 w-full accent-[var(--primary)]",
                    value === undefined && "opacity-40",
                  )}
                />
                {value !== undefined && (
                  <button
                    onClick={() =>
                      setHyp((h) => {
                        const next = { ...h };
                        delete next[a.id];
                        return next;
                      })
                    }
                    className="text-[12px] font-medium text-primary"
                  >
                    Clear
                  </button>
                )}
              </div>
            );
          })}
        </Card>
      ) : (
        <p className="mt-2 px-1 text-[12.5px] text-muted-foreground">
          Everything in this course is graded — nothing left to project.
        </p>
      )}
    </Section>
  );
}

function GoalStatus({
  goal,
  worst,
  best,
  projected,
}: {
  goal: number;
  worst: number | null;
  best: number | null;
  projected: number | null;
}) {
  let text: string;
  let tone: string;
  if (worst !== null && worst >= goal) {
    text = "You're on track to keep this goal even if the rest goes badly.";
    tone = "text-tone-great";
  } else if (best !== null && best < goal) {
    text = `Even perfect scores on the rest reach ${formatPercent(best)}. Consider a goal you can still hit.`;
    tone = "text-tone-low";
  } else if (projected !== null && projected >= goal) {
    text = "You're at or above your goal right now. Keep it up.";
    tone = "text-tone-great";
  } else {
    text = `You're ${projected === null ? "not graded yet" : `${formatPercent(goal - (projected ?? 0))} below`} — see what each assignment needs below.`;
    tone = "text-tone-ok";
  }
  return <p className={cn("mt-2 text-[13px] font-medium", tone)}>{text}</p>;
}

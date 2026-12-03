import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowUp, CalendarRange, Loader2, Moon, Sparkles, TrendingUp } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { BackLink } from "@/components/classboard/BackLink";
import { CoachText } from "@/components/classboard/CoachText";
import { Card, PageHeader, Section } from "@/components/classboard/ui";
import { askCoach } from "@/lib/canvas/canvas.functions";
import { AppError, searchId, unwrap } from "@/lib/canvas/errors";
import { usePrefs } from "@/lib/canvas/prefs";
import { useAppStatus } from "@/lib/canvas/queries";
import type { CoachMode } from "@/lib/canvas/types";
import { cn } from "@/lib/utils";

type Search = {
  mode?: CoachMode | undefined;
  courseId?: string | undefined;
  assignmentId?: string | undefined;
  title?: string | undefined;
};
const MODES: CoachMode[] = ["plan", "week", "raise", "breakdown", "ask"];

export const Route = createFileRoute("/canvas/coach")({
  validateSearch: (raw: Record<string, unknown>): Search => ({
    mode: MODES.includes(raw["mode"] as CoachMode) ? (raw["mode"] as CoachMode) : undefined,
    courseId: searchId(raw["courseId"]),
    assignmentId: searchId(raw["assignmentId"]),
    title:
      typeof raw["title"] === "string" || typeof raw["title"] === "number"
        ? String(raw["title"]).slice(0, 120)
        : undefined,
  }),
  head: () => ({ meta: [{ title: "Coach · Classboard" }] }),
  component: CoachPage,
});

type Turn = { id: number; label: string; mode: CoachMode; text?: string; error?: string };

const QUICK: { mode: CoachMode; label: string; icon: typeof Moon }[] = [
  { mode: "plan", label: "Plan my night", icon: Moon },
  { mode: "week", label: "Prioritize my week", icon: CalendarRange },
  { mode: "raise", label: "Raise my lowest grade", icon: TrendingUp },
];

function timeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return "UTC";
  }
}

function CoachPage() {
  const search = Route.useSearch();
  const status = useAppStatus();
  const { prefs } = usePrefs();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [question, setQuestion] = useState("");
  const nextId = useRef(1);
  const started = useRef(false);
  const endRef = useRef<HTMLDivElement>(null);

  const mutation = useMutation({
    mutationFn: async (vars: {
      id: number;
      mode: CoachMode;
      question?: string;
      courseId?: string;
      assignmentId?: string;
    }) =>
      unwrap(
        await askCoach({
          data: {
            mode: vars.mode,
            question: vars.question,
            courseId: vars.courseId,
            assignmentId: vars.assignmentId,
            timeZone: timeZone(),
            targets: prefs.targets,
          },
        }),
      ),
    onSuccess: (answer, vars) =>
      setTurns((t) => t.map((x) => (x.id === vars.id ? { ...x, text: answer.text } : x))),
    onError: (error, vars) =>
      setTurns((t) =>
        t.map((x) =>
          x.id === vars.id
            ? {
                ...x,
                error:
                  error instanceof AppError
                    ? error.message
                    : "Couldn't reach the coach. Check your connection.",
              }
            : x,
        ),
      ),
  });

  const ask = (
    mode: CoachMode,
    label: string,
    extra: { question?: string; courseId?: string; assignmentId?: string } = {},
  ) => {
    if (mutation.isPending) return;
    const id = nextId.current++;
    setTurns((t) => [...t, { id, label, mode }]);
    mutation.mutate({ id, mode, ...extra });
  };

  // Deep link from an assignment ("Break it down") or course ("Raise this grade").
  useEffect(() => {
    if (started.current || !search.mode || !status.data?.ai) return;
    started.current = true;
    if (search.mode === "breakdown" && search.courseId && search.assignmentId) {
      ask("breakdown", `Break down: ${search.title ?? "this assignment"}`, {
        courseId: search.courseId,
        assignmentId: search.assignmentId,
      });
    } else if (search.mode === "raise") {
      ask(
        "raise",
        search.title ? `How do I raise my grade in ${search.title}?` : "Raise my lowest grade",
        search.courseId ? { courseId: search.courseId } : {},
      );
    } else if (search.mode !== "ask" && search.mode !== "breakdown") {
      const q = QUICK.find((x) => x.mode === search.mode);
      if (q) ask(q.mode, q.label);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.mode, status.data?.ai]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;
    setQuestion("");
    ask("ask", q, { question: q });
  };

  const aiOff = status.data && !status.data.ai;

  return (
    <div className="flex min-h-[calc(100dvh-6rem)] flex-col">
      <PageHeader
        back={<BackLink label="Back" fallback="/canvas" />}
        title="Coach"
        subtitle="AI study help from your Canvas data"
      />

      {aiOff ? (
        <Section className="mt-1">
          <Card className="p-4 text-[14.5px]">
            <p className="font-semibold">Turn on the AI coach</p>
            <p className="mt-1 text-muted-foreground">
              In Lovable, enable <strong>Lovable AI</strong> for this project (it provides the
              LOVABLE_API_KEY secret automatically), then reopen this screen. Everything else in
              Classboard works without it.
            </p>
          </Card>
        </Section>
      ) : (
        <>
          {turns.length === 0 && (
            <Section className="mt-1">
              <div className="mb-3 flex items-center gap-2 px-1 text-[13px] text-muted-foreground">
                <Sparkles className="h-4 w-4 text-primary" />
                Pick a shortcut or ask anything about your classes.
              </div>
              <div className="grid gap-2">
                {QUICK.map(({ mode, label, icon: Icon }) => (
                  <button
                    key={mode}
                    onClick={() => ask(mode, label)}
                    className="flex items-center gap-3 rounded-2xl border border-border/60 bg-card px-4 py-3.5 text-left text-[15px] font-medium active:opacity-80"
                  >
                    <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent text-accent-foreground">
                      <Icon className="h-[18px] w-[18px]" />
                    </span>
                    {label}
                  </button>
                ))}
              </div>
              <p className="mt-3 px-1 text-[12px] text-muted-foreground">
                Your courses, grades and due dates are sent to Lovable AI to write the answer.
                Answers can be wrong — double-check important details in Canvas.
              </p>
            </Section>
          )}

          <div className="flex-1">
            {turns.map((t) => (
              <Section key={t.id} className="animate-cb-in">
                <div className="mb-2 flex justify-end">
                  <p className="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-3.5 py-2 text-[15px] text-primary-foreground">
                    {t.label}
                  </p>
                </div>
                <Card className="p-4">
                  {t.text ? (
                    <CoachText text={t.text} />
                  ) : t.error ? (
                    <p className="text-[14.5px] text-tone-low">{t.error}</p>
                  ) : (
                    <p className="flex items-center gap-2 text-[14.5px] text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-cb-spin" /> Reading your Canvas and
                      thinking…
                    </p>
                  )}
                </Card>
              </Section>
            ))}
            {turns.length > 0 && !mutation.isPending && (
              <div className="px-safe mt-3 flex flex-wrap gap-1.5">
                {QUICK.map(({ mode, label }) => (
                  <button
                    key={mode}
                    onClick={() => ask(mode, label)}
                    className="rounded-full border border-border bg-card px-3 py-1.5 text-[13px] font-medium"
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form
            onSubmit={submit}
            className="px-safe sticky bottom-[calc(env(safe-area-inset-bottom)+4.25rem)] mt-4 pb-2"
          >
            <div className="flex items-end gap-2 rounded-3xl border border-border bg-card p-1.5 pl-4 shadow-sm">
              <textarea
                value={question}
                onChange={(e) => setQuestion(e.target.value.slice(0, 500))}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    submit(e);
                  }
                }}
                rows={1}
                placeholder="Ask about your classes…"
                aria-label="Ask the coach"
                className="max-h-32 min-h-[2.25rem] flex-1 resize-none bg-transparent py-1.5 text-[16px] outline-none placeholder:text-muted-foreground"
              />
              <button
                type="submit"
                disabled={!question.trim() || mutation.isPending}
                aria-label="Send"
                className={cn(
                  "grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground disabled:opacity-40",
                )}
              >
                {mutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-cb-spin" />
                ) : (
                  <ArrowUp className="h-4 w-4" />
                )}
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}

import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  CircleDashed,
  ClipboardList,
  ExternalLink,
  FileText,
  Megaphone,
  MessagesSquare,
  NotebookPen,
  RefreshCw,
  StickyNote,
  WifiOff,
} from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

import { AppError, defaultMessage, errorCodeOf } from "@/lib/canvas/errors";
import { formatPercent, toneFor, type Tone } from "@/lib/canvas/grades";
import type { WorkStatus, WorkType } from "@/lib/canvas/types";
import { cn } from "@/lib/utils";

/* --------------------------------- colors --------------------------------- */

const HUES = [266, 152, 25, 200, 45, 320, 290, 235, 345, 180];

/** Stable color per course, so a course looks the same everywhere. */
export function courseColor(courseId: string | null | undefined): string {
  if (!courseId) return "oklch(0.6 0.02 260)";
  let h = 0;
  for (let i = 0; i < courseId.length; i++) h = (h * 31 + courseId.charCodeAt(i)) >>> 0;
  return `oklch(0.64 0.15 ${HUES[h % HUES.length]})`;
}

export const TONE_TEXT: Record<Tone, string> = {
  great: "text-tone-great",
  good: "text-tone-good",
  ok: "text-tone-ok",
  low: "text-tone-low",
  none: "text-muted-foreground",
};

export const TONE_BG: Record<Tone, string> = {
  great: "bg-tone-great",
  good: "bg-tone-good",
  ok: "bg-tone-ok",
  low: "bg-tone-low",
  none: "bg-muted-foreground/40",
};

/* --------------------------------- layout --------------------------------- */

export function PageHeader({
  title,
  subtitle,
  right,
  back,
}: {
  title: string;
  subtitle?: ReactNode;
  right?: ReactNode;
  back?: ReactNode;
}) {
  return (
    <header className="pt-safe px-safe pb-3">
      {back && <div className="mb-1 -ml-1">{back}</div>}
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          {subtitle && <p className="text-[13px] font-medium text-muted-foreground">{subtitle}</p>}
          <h1
            className={cn(
              "line-clamp-3 font-bold leading-tight break-words",
              title.length > 26 ? "text-[24px]" : "text-[30px]",
            )}
          >
            {title}
          </h1>
        </div>
        {right && <div className="flex shrink-0 items-center gap-2 pb-1">{right}</div>}
      </div>
    </header>
  );
}

export function Section({
  title,
  count,
  action,
  children,
  className,
}: {
  title?: ReactNode;
  count?: number | undefined;
  action?: ReactNode;
  children: ReactNode;
  className?: string | undefined;
}) {
  return (
    <section className={cn("px-safe mt-5", className)}>
      {(title || action) && (
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-[15px] font-semibold">
            {title}
            {count !== undefined && (
              <span className="ml-1.5 font-normal text-muted-foreground">{count}</span>
            )}
          </h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Card({
  children,
  className,
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-border/60 bg-card shadow-[0_1px_2px_rgb(0_0_0/0.04)]",
        className,
      )}
      style={style}
    >
      {children}
    </div>
  );
}

/** A grouped list (iOS "inset grouped" style): children separated by hairlines. */
export function List({ children, className }: { children: ReactNode; className?: string }) {
  return <Card className={cn("divide-y divide-border/70", className)}>{children}</Card>;
}

/* --------------------------------- status --------------------------------- */

const STATUS_META: Record<WorkStatus, { label: string; className: string }> = {
  missing: { label: "Missing", className: "bg-tone-low/12 text-tone-low" },
  late: { label: "Late", className: "bg-tone-ok/15 text-tone-ok" },
  excused: { label: "Excused", className: "bg-muted text-muted-foreground" },
  graded: { label: "Graded", className: "bg-tone-great/12 text-tone-great" },
  submitted: { label: "Submitted", className: "bg-tone-good/12 text-tone-good" },
  done: { label: "Done", className: "bg-muted text-muted-foreground" },
  open: { label: "To do", className: "bg-accent text-accent-foreground" },
};

export function StatusPill({ status, className }: { status: WorkStatus; className?: string }) {
  const meta = STATUS_META[status];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold",
        meta.className,
        className,
      )}
    >
      {meta.label}
    </span>
  );
}

const TYPE_ICON: Record<WorkType, typeof FileText> = {
  assignment: FileText,
  quiz: ClipboardList,
  discussion: MessagesSquare,
  announcement: Megaphone,
  event: CalendarDays,
  page: BookOpen,
  note: StickyNote,
  other: NotebookPen,
};

export function TypeIcon({ type, color, done }: { type: WorkType; color: string; done?: boolean }) {
  const Icon = done ? CheckCircle2 : TYPE_ICON[type];
  return (
    <span
      className="grid h-9 w-9 shrink-0 place-items-center rounded-xl"
      style={{ backgroundColor: `color-mix(in oklch, ${color} 16%, transparent)`, color }}
      aria-hidden
    >
      <Icon className="h-[18px] w-[18px]" />
    </span>
  );
}

/* --------------------------------- grades --------------------------------- */

export function ScoreRing({
  percent,
  size = 56,
  stroke = 6,
  label,
}: {
  percent: number | null;
  size?: number;
  stroke?: number;
  label?: string | null;
}) {
  const tone = toneFor(percent);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = percent === null ? 0 : Math.max(0, Math.min(100, percent));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          className="stroke-muted"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - p / 100)}
          className={cn("transition-[stroke-dashoffset] duration-700", TONE_TEXT[tone])}
          stroke="currentColor"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center leading-none">
        <span className={cn("font-semibold tabular-nums", size >= 72 ? "text-lg" : "text-[13px]")}>
          {label ?? (percent === null ? "—" : Math.round(percent))}
        </span>
      </div>
    </div>
  );
}

export function GradeText({
  percent,
  grade,
  className,
}: {
  percent: number | null;
  grade?: string | null;
  className?: string;
}) {
  const tone = toneFor(percent);
  return (
    <span className={cn("font-semibold tabular-nums", TONE_TEXT[tone], className)}>
      {grade && percent !== null
        ? `${grade} · ${formatPercent(percent)}`
        : (grade ?? formatPercent(percent))}
    </span>
  );
}

export function ProgressBar({
  percent,
  className,
}: {
  percent: number | null;
  className?: string;
}) {
  const p = percent === null ? 0 : Math.max(0, Math.min(100, percent));
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)}>
      <div
        className={cn(
          "h-full rounded-full transition-[width] duration-700",
          TONE_BG[toneFor(percent)],
        )}
        style={{ width: `${p}%` }}
      />
    </div>
  );
}

/* ------------------------------ states / misc ------------------------------ */

export function EmptyState({
  icon,
  title,
  body,
}: {
  icon?: ReactNode;
  title: string;
  body?: string;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <div className="mb-3 text-muted-foreground">
        {icon ?? <CircleDashed className="h-8 w-8" />}
      </div>
      <p className="font-semibold">{title}</p>
      {body && <p className="mt-1 max-w-xs text-sm text-muted-foreground">{body}</p>}
    </div>
  );
}

/** True when the phone itself has no connection (vs. our server failing to reach Canvas). */
function deviceOffline(error: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  return !(error instanceof AppError) && errorCodeOf(error) === "unreachable";
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const code = errorCodeOf(error);
  const offline = deviceOffline(error);
  const message = offline
    ? "Connect to the internet and try again."
    : error instanceof AppError
      ? error.message
      : defaultMessage(code);
  return (
    <div className="px-safe mt-6">
      <Card className="flex flex-col items-center px-6 py-8 text-center">
        {offline ? (
          <WifiOff className="mb-3 h-8 w-8 text-muted-foreground" />
        ) : (
          <AlertTriangle className="mb-3 h-8 w-8 text-tone-ok" />
        )}
        <p className="font-semibold">{offline ? "You're offline" : "Couldn't load this"}</p>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">{message}</p>
        {onRetry && (
          <button
            onClick={onRetry}
            className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground active:opacity-80"
          >
            <RefreshCw className="h-4 w-4" /> Try again
          </button>
        )}
      </Card>
    </div>
  );
}

/** Thin banner shown when cached data is on screen but the latest refresh failed. */
export function StaleBanner({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const code = errorCodeOf(error);
  const offline = deviceOffline(error);
  return (
    <div className="px-safe mt-2 mb-3">
      <button
        onClick={onRetry}
        className="flex w-full items-center gap-2 rounded-xl bg-tone-ok/12 px-3 py-2 text-left text-[13px] text-foreground active:opacity-80"
      >
        {offline ? (
          <WifiOff className="h-4 w-4 shrink-0 text-tone-ok" />
        ) : (
          <AlertTriangle className="h-4 w-4 shrink-0 text-tone-ok" />
        )}
        <span className="min-w-0 flex-1">
          {offline
            ? "You're offline — showing your last synced data."
            : `Showing your last synced data. ${defaultMessage(code)}`}
        </span>
        <RefreshCw className="h-4 w-4 shrink-0 text-muted-foreground" />
      </button>
    </div>
  );
}

export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <List>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3.5">
          <div className="h-9 w-9 animate-pulse rounded-xl bg-muted" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-2/3 animate-pulse rounded bg-muted" />
            <div className="h-3 w-1/3 animate-pulse rounded bg-muted" />
          </div>
        </div>
      ))}
    </List>
  );
}

export function SkeletonPage() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <Section>
        <div className="h-24 animate-pulse rounded-2xl bg-muted" />
      </Section>
      <Section>
        <SkeletonRows />
      </Section>
    </div>
  );
}

export function OpenInCanvas({
  href,
  label = "Open in Canvas",
  className,
}: {
  href: string;
  label?: string;
  className?: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex items-center gap-1.5 text-sm font-medium text-primary active:opacity-70",
        className,
      )}
    >
      {label}
      <ExternalLink className="h-3.5 w-3.5" />
    </a>
  );
}

export function RowLink({
  children,
  ...props
}: { children: ReactNode } & Parameters<typeof Link>[0]) {
  return (
    <Link {...props} className="flex items-center gap-3 px-4 py-3 active:bg-muted/70">
      {children}
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60" />
    </Link>
  );
}

import { RefreshCw } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

const THRESHOLD = 70;
const MAX_PULL = 110;

/**
 * Pull-to-refresh for the home-screen app (iOS standalone web apps have none built in).
 * Only engages when the page is scrolled to the very top and the pull is mostly vertical.
 */
export function PullToRefresh({
  onRefresh,
  children,
}: {
  onRefresh: () => Promise<unknown>;
  children: ReactNode;
}) {
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const pullRef = useRef(0);
  const busy = useRef(false);
  const refreshRef = useRef(onRefresh);
  refreshRef.current = onRefresh;

  useEffect(() => {
    const onStart = (e: TouchEvent) => {
      const t = e.touches[0];
      if (busy.current || window.scrollY > 0 || e.touches.length !== 1 || !t) return;
      start.current = { x: t.clientX, y: t.clientY };
    };
    const onMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!start.current || !t) return;
      const dy = t.clientY - start.current.y;
      const dx = Math.abs(t.clientX - start.current.x);
      if (dy <= 0 || dx > dy || window.scrollY > 0) {
        if (pullRef.current) setPull((pullRef.current = 0));
        return;
      }
      const distance = Math.min(MAX_PULL, dy * 0.5);
      pullRef.current = distance;
      setPull(distance);
      if (e.cancelable) e.preventDefault();
    };
    const onEnd = () => {
      const shouldRefresh = pullRef.current >= THRESHOLD;
      start.current = null;
      if (!shouldRefresh) {
        setPull((pullRef.current = 0));
        return;
      }
      busy.current = true;
      setRefreshing(true);
      setPull((pullRef.current = 56));
      if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(10);
      Promise.resolve(refreshRef.current())
        .catch(() => undefined)
        .finally(() => {
          busy.current = false;
          setRefreshing(false);
          setPull((pullRef.current = 0));
        });
    };
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, []);

  const progress = Math.min(1, pull / THRESHOLD);
  return (
    <>
      <div
        className="pointer-events-none fixed inset-x-0 z-30 flex justify-center"
        style={{
          top: "calc(env(safe-area-inset-top) + 4px)",
          opacity: refreshing ? 1 : progress,
          transform: `translateY(${pull * 0.35}px)`,
        }}
        aria-hidden={!refreshing}
      >
        <span className="grid h-9 w-9 place-items-center rounded-full border border-border/60 bg-card shadow-sm">
          <RefreshCw
            className={cn("h-4 w-4 text-primary", refreshing && "animate-cb-spin")}
            style={refreshing ? undefined : { transform: `rotate(${progress * 270}deg)` }}
          />
        </span>
      </div>
      <div
        style={{
          transform: pull ? `translateY(${pull}px)` : undefined,
          transition: start.current ? "none" : "transform 0.25s ease",
        }}
      >
        {children}
      </div>
      {refreshing && (
        <span className="sr-only" role="status">
          Refreshing
        </span>
      )}
    </>
  );
}

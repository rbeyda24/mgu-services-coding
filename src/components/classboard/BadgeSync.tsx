import { useEffect, useMemo } from "react";

import { usePrefs } from "@/lib/canvas/prefs";
import { useDashboard } from "@/lib/canvas/queries";
import { buildToday, visibleDashboard } from "@/lib/canvas/today";
import { useNow } from "@/lib/canvas/use-now";

type BadgeNavigator = Navigator & {
  setAppBadge?: (n?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
};

/** iOS allows badges only for home-screen apps with notification permission. */
export function badgeSupported(): boolean {
  return (
    typeof navigator !== "undefined" &&
    "setAppBadge" in navigator &&
    typeof Notification !== "undefined"
  );
}

export function clearBadge() {
  const nav = navigator as BadgeNavigator;
  nav.clearAppBadge?.().catch(() => undefined);
}

/** Keeps the home-screen icon badge at (missing + due today). Rendered only when enabled. */
export function BadgeSync() {
  const { prefs } = usePrefs();
  const q = useDashboard();
  const now = useNow();
  const count = useMemo(() => {
    if (!q.data) return null;
    const view = buildToday(visibleDashboard(q.data, prefs.hiddenCourses), now);
    return view.missing.length + view.overdue.length + view.today.length;
  }, [q.data, prefs.hiddenCourses, now]);

  useEffect(() => {
    if (count === null || !badgeSupported()) return;
    if (typeof Notification !== "undefined" && Notification.permission !== "granted") return;
    const nav = navigator as BadgeNavigator;
    (count > 0 ? nav.setAppBadge?.(count) : nav.clearAppBadge?.())?.catch(() => undefined);
  }, [count]);

  return null;
}

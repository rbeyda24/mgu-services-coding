// Per-device preferences (grade goals, hidden courses, badge). Stored in localStorage:
// they're conveniences for this phone, not data that has to sync anywhere.
import { useCallback, useSyncExternalStore } from "react";

export type Prefs = {
  targets: Record<string, number>;
  hiddenCourses: string[];
  badge: boolean;
};

const KEY = "cb:prefs";
const EVENT = "cb:prefs-change";
const DEFAULTS: Prefs = { targets: {}, hiddenCourses: [], badge: false };

let cachedRaw: string | null | undefined;
let cached: Prefs = DEFAULTS;

function sanitize(value: unknown): Prefs {
  const v = (value ?? {}) as Partial<Prefs>;
  const targets: Record<string, number> = {};
  if (v.targets && typeof v.targets === "object") {
    for (const [id, pct] of Object.entries(v.targets)) {
      if (typeof pct === "number" && pct > 0 && pct <= 150) targets[id] = pct;
    }
  }
  return {
    targets,
    hiddenCourses: Array.isArray(v.hiddenCourses)
      ? v.hiddenCourses.filter((x): x is string => typeof x === "string")
      : [],
    badge: v.badge === true,
  };
}

export function readPrefs(): Prefs {
  let raw: string | null = null;
  try {
    raw = typeof window === "undefined" ? null : window.localStorage.getItem(KEY);
  } catch {
    raw = null;
  }
  if (raw === cachedRaw) return cached;
  cachedRaw = raw;
  try {
    cached = raw ? sanitize(JSON.parse(raw)) : DEFAULTS;
  } catch {
    cached = DEFAULTS;
  }
  return cached;
}

export function writePrefs(update: (p: Prefs) => Prefs) {
  const next = sanitize(update(readPrefs()));
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage blocked: keep the change for this session only.
    cachedRaw = JSON.stringify(next);
    cached = next;
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function usePrefs() {
  const prefs = useSyncExternalStore(subscribe, readPrefs, () => DEFAULTS);
  const setTarget = useCallback((courseId: string, pct: number | null) => {
    writePrefs((p) => {
      const targets = { ...p.targets };
      if (pct === null) delete targets[courseId];
      else targets[courseId] = pct;
      return { ...p, targets };
    });
  }, []);
  const setHidden = useCallback((courseId: string, hidden: boolean) => {
    writePrefs((p) => ({
      ...p,
      hiddenCourses: hidden
        ? [...new Set([...p.hiddenCourses, courseId])]
        : p.hiddenCourses.filter((id) => id !== courseId),
    }));
  }, []);
  const setBadge = useCallback((on: boolean) => writePrefs((p) => ({ ...p, badge: on })), []);
  return { prefs, setTarget, setHidden, setBadge };
}

export function clearPrefs() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
  window.dispatchEvent(new Event(EVENT));
}

// Client-side data hooks. Results are mirrored into localStorage so the app opens
// instantly (and works offline) with the last synced data, then refreshes.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import {
  getAppStatus,
  getAssignmentDetail,
  getCourseDetail,
  getDashboard,
  getPlanner,
} from "./canvas.functions";
import { errorCodeOf, isPermanent, unwrap } from "./errors";
import type { PlannerRange, Result } from "./types";

const PREFIX = "cb:q:";
const MAX_ENTRY_BYTES = 400_000;

function storage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

function readCache<T>(key: string): { data: T; at: number } | undefined {
  try {
    const raw = storage()?.getItem(PREFIX + key);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as { data: T; at: number; v: number };
    return parsed && parsed.v === 1 ? { data: parsed.data, at: parsed.at } : undefined;
  } catch {
    return undefined;
  }
}

function writeCache(key: string, data: unknown) {
  try {
    const value = JSON.stringify({ v: 1, at: Date.now(), data });
    if (value.length <= MAX_ENTRY_BYTES) storage()?.setItem(PREFIX + key, value);
  } catch {
    // Storage full or blocked: the app still works, just without the offline copy.
  }
}

export function clearCachedData() {
  const s = storage();
  if (!s) return;
  try {
    for (const key of Object.keys(s)) if (key.startsWith(PREFIX)) s.removeItem(key);
  } catch {
    // ignore
  }
}

export const STATUS_KEY = ["cb", "status"] as const;

export function useAppStatus() {
  return useQuery({
    queryKey: STATUS_KEY,
    queryFn: () => getAppStatus(),
    staleTime: 5 * 60_000,
    retry: 2,
  });
}

function useCanvasQuery<T>(key: string[], fn: () => Promise<Result<T>>, enabled = true) {
  const queryClient = useQueryClient();
  const cacheKey = key.join("|");
  const query = useQuery({
    queryKey: ["cb", "data", ...key],
    queryFn: async () => {
      const data = unwrap(await fn());
      writeCache(cacheKey, data);
      return data;
    },
    initialData: () => readCache<T>(cacheKey)?.data,
    initialDataUpdatedAt: () => readCache<T>(cacheKey)?.at,
    staleTime: 60_000,
    gcTime: 30 * 60_000,
    enabled,
    retry: (count, error) => !isPermanent(errorCodeOf(error)) && count < 2,
    retryDelay: (attempt) => Math.min(800 * 2 ** attempt, 5000),
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

  const code = query.error ? errorCodeOf(query.error) : null;
  useEffect(() => {
    if (code === "unauthorized" || code === "not_configured") {
      void queryClient.invalidateQueries({ queryKey: STATUS_KEY });
    }
  }, [code, queryClient]);

  return query;
}

export const useDashboard = () => useCanvasQuery(["dashboard"], () => getDashboard());

export const usePlanner = (range: PlannerRange) =>
  useCanvasQuery(["planner", range.start, range.end], () => getPlanner({ data: range }));

export const useCourseDetail = (courseId: string) =>
  useCanvasQuery(["course", courseId], () => getCourseDetail({ data: { courseId } }));

export const useAssignmentDetail = (courseId: string, assignmentId: string) =>
  useCanvasQuery(["assignment", courseId, assignmentId], () =>
    getAssignmentDetail({ data: { courseId, assignmentId } }),
  );

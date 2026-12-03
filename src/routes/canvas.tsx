import { Outlet, createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";

import { BadgeSync } from "@/components/classboard/BadgeSync";
import { LockScreen, SetupScreen, Splash } from "@/components/classboard/Gate";
import { TabBar } from "@/components/classboard/TabBar";
import { ErrorState } from "@/components/classboard/ui";
import { usePrefs } from "@/lib/canvas/prefs";
import { useAppStatus } from "@/lib/canvas/queries";

const THEME_LIGHT = "#f4f5f9";
const THEME_DARK = "#0d0f16";

export const Route = createFileRoute("/canvas")({
  head: () => ({
    meta: [
      { title: "Classboard" },
      {
        name: "description",
        content: "Your Canvas grades, assignments and calendar in one fast app.",
      },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "Classboard" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
      { name: "format-detection", content: "telephone=no" },
      { name: "theme-color", content: THEME_LIGHT, media: "(prefers-color-scheme: light)" },
    ],
    links: [
      { rel: "manifest", href: "/classboard/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/classboard/apple-touch-icon.png" },
      {
        // iPhone 14 Plus portrait launch screen (428×926 pt @3x).
        rel: "apple-touch-startup-image",
        href: "/classboard/splash-1284x2778.png",
        media:
          "(device-width: 428px) and (device-height: 926px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
      },
    ],
  }),
  component: ClassboardLayout,
});

function useServiceWorker() {
  useEffect(() => {
    if (
      !import.meta.env.PROD ||
      typeof navigator === "undefined" ||
      !("serviceWorker" in navigator)
    )
      return;
    navigator.serviceWorker.register("/classboard-sw.js", { scope: "/canvas" }).catch(() => {
      // Offline support is a bonus; the app works without it.
    });
  }, []);
}

/** Route head() keeps one tag per name, so the dark-mode theme-color is added on the client. */
function useDarkThemeColor() {
  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "theme-color";
    meta.content = THEME_DARK;
    meta.media = "(prefers-color-scheme: dark)";
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);
}

function ClassboardLayout() {
  useServiceWorker();
  useDarkThemeColor();
  const status = useAppStatus();
  const { prefs } = usePrefs();

  let content;
  if (status.isPending) content = <Splash />;
  else if (status.isError && !status.data)
    content = <ErrorState error={status.error} onRetry={() => status.refetch()} />;
  else {
    const s = status.data!;
    const configured = s.configured.baseUrl && s.configured.token && s.configured.passcode;
    if (!configured) content = <SetupScreen status={s} />;
    else if (!s.authenticated) content = <LockScreen canvasHost={s.canvasHost} />;
    else
      content = (
        <>
          <div className="pb-tabbar mx-auto max-w-2xl">
            <Outlet />
          </div>
          <TabBar />
          {prefs.badge && <BadgeSync />}
        </>
      );
  }

  return <div className="cb min-h-dvh">{content}</div>;
}

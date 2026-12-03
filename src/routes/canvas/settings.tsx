import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Loader2, LogOut, PlusSquare, RefreshCw, Share } from "lucide-react";
import { useEffect, useState } from "react";

import { BackLink } from "@/components/classboard/BackLink";
import { List, PageHeader, Section } from "@/components/classboard/ui";
import { signOut } from "@/lib/canvas/canvas.functions";
import { agoLabel } from "@/lib/canvas/dates";
import { clearCachedData, useAppStatus, useDashboard } from "@/lib/canvas/queries";
import { useNow } from "@/lib/canvas/use-now";

export const Route = createFileRoute("/canvas/settings")({
  head: () => ({ meta: [{ title: "Settings · Classboard" }] }),
  component: SettingsPage,
});

function useStandalone() {
  const [standalone, setStandalone] = useState(false);
  useEffect(() => {
    const nav = navigator as Navigator & { standalone?: boolean };
    setStandalone(
      nav.standalone === true || window.matchMedia("(display-mode: standalone)").matches,
    );
  }, []);
  return standalone;
}

function SettingsPage() {
  const queryClient = useQueryClient();
  const status = useAppStatus();
  const dash = useDashboard();
  const now = useNow();
  const standalone = useStandalone();
  const [busy, setBusy] = useState<"refresh" | "signout" | null>(null);

  async function refreshAll() {
    setBusy("refresh");
    try {
      await queryClient.refetchQueries({ queryKey: ["cb", "data"], type: "all" });
    } finally {
      setBusy(null);
    }
  }

  async function doSignOut() {
    setBusy("signout");
    try {
      await signOut();
    } catch {
      // Even if the network call fails, clear local data below.
    }
    clearCachedData();
    queryClient.removeQueries({ queryKey: ["cb", "data"] });
    await queryClient.invalidateQueries({ queryKey: ["cb", "status"] });
    setBusy(null);
  }

  const profile = dash.data?.profile;
  return (
    <div>
      <PageHeader back={<BackLink label="Today" fallback="/canvas" />} title="Settings" />

      {profile && (
        <Section className="mt-1">
          <List>
            <div className="flex items-center gap-3 px-4 py-3">
              {profile.avatarUrl ? (
                <img
                  src={profile.avatarUrl}
                  alt=""
                  className="h-12 w-12 rounded-full object-cover"
                />
              ) : (
                <span className="grid h-12 w-12 place-items-center rounded-full bg-primary text-lg font-semibold text-primary-foreground">
                  {profile.name.charAt(0)}
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate text-[16px] font-semibold">{profile.name}</p>
                <p className="truncate text-[13px] text-muted-foreground">
                  {status.data?.canvasHost ?? "Canvas"}
                </p>
              </div>
            </div>
          </List>
        </Section>
      )}

      <Section title="Data">
        <List>
          <div className="flex items-center justify-between px-4 py-3 text-[15px]">
            <span>Last synced</span>
            <span className="text-muted-foreground">
              {dash.data ? agoLabel(dash.data.fetchedAt, now) : "—"}
            </span>
          </div>
          <button
            onClick={refreshAll}
            disabled={busy !== null}
            className="flex w-full items-center gap-3 px-4 py-3 text-left text-[15px] text-primary active:bg-muted/70 disabled:opacity-50"
          >
            {busy === "refresh" ? (
              <Loader2 className="h-5 w-5 animate-cb-spin" />
            ) : (
              <RefreshCw className="h-5 w-5" />
            )}
            Refresh everything
          </button>
        </List>
      </Section>

      {!standalone && (
        <Section title="Add to Home Screen">
          <List>
            <div className="space-y-2.5 px-4 py-3 text-[14.5px]">
              <p className="flex items-center gap-2">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-muted text-[12px] font-semibold">
                  1
                </span>
                Tap <Share className="h-4 w-4 text-primary" /> Share in Safari
              </p>
              <p className="flex items-center gap-2">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-muted text-[12px] font-semibold">
                  2
                </span>
                Choose <PlusSquare className="h-4 w-4" /> Add to Home Screen
              </p>
              <p className="flex items-center gap-2">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-muted text-[12px] font-semibold">
                  3
                </span>
                Keep "Open as Web App" on, then tap Add
              </p>
              <p className="text-[12.5px] text-muted-foreground">
                The home-screen app keeps its own sign-in, so you'll enter your passcode once more
                there.
              </p>
            </div>
          </List>
        </Section>
      )}

      <Section>
        <List>
          <button
            onClick={doSignOut}
            disabled={busy !== null}
            className="flex w-full items-center gap-3 px-4 py-3 text-left text-[15px] text-tone-low active:bg-muted/70 disabled:opacity-50"
          >
            {busy === "signout" ? (
              <Loader2 className="h-5 w-5 animate-cb-spin" />
            ) : (
              <LogOut className="h-5 w-5" />
            )}
            Lock & sign out on this device
          </button>
        </List>
        <p className="mt-2 px-1 text-[12px] text-muted-foreground">
          Signing out also clears grades saved on this device for offline use.
        </p>
      </Section>
    </div>
  );
}

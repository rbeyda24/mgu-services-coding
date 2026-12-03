import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, GraduationCap, KeyRound, Loader2, XCircle } from "lucide-react";
import { useState, type FormEvent } from "react";

import { signIn } from "@/lib/canvas/canvas.functions";
import { STATUS_KEY } from "@/lib/canvas/queries";
import type { AppStatus } from "@/lib/canvas/types";

function Logo() {
  return (
    <span className="grid h-16 w-16 place-items-center rounded-[22px] bg-primary text-primary-foreground shadow-lg shadow-primary/30">
      <GraduationCap className="h-8 w-8" />
    </span>
  );
}

export function Splash() {
  return (
    <div
      className="flex min-h-dvh items-center justify-center"
      aria-busy="true"
      aria-label="Loading"
    >
      <Logo />
    </div>
  );
}

export function LockScreen({ canvasHost }: { canvasHost: string | null }) {
  const queryClient = useQueryClient();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!code.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await signIn({ data: { passcode: code } });
      if (res.ok) {
        await queryClient.invalidateQueries({ queryKey: ["cb"] });
      } else {
        setError(res.error.message);
        setCode("");
      }
    } catch {
      setError("Couldn't reach the server. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pt-safe px-safe flex min-h-dvh flex-col items-center justify-center pb-16">
      <Logo />
      <h1 className="mt-5 text-2xl font-bold">Classboard</h1>
      <p className="mt-1 text-center text-sm text-muted-foreground">
        {canvasHost ? `Connected to ${canvasHost}` : "Your Canvas, at a glance"}
      </p>
      <form onSubmit={submit} className="mt-8 w-full max-w-xs">
        <label htmlFor="cb-passcode" className="sr-only">
          Passcode
        </label>
        <div className="flex items-center gap-2 rounded-2xl border border-border bg-card px-4 py-3 focus-within:ring-2 focus-within:ring-ring">
          <KeyRound className="h-5 w-5 text-muted-foreground" />
          <input
            id="cb-passcode"
            type="password"
            inputMode="text"
            autoComplete="current-password"
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Passcode"
            className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground"
          />
        </div>
        {error && (
          <p role="alert" className="mt-2 text-center text-sm text-tone-low">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy || !code.trim()}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-[16px] font-semibold text-primary-foreground disabled:opacity-50"
        >
          {busy && <Loader2 className="h-4 w-4 animate-cb-spin" />}
          Unlock
        </button>
      </form>
      <p className="mt-6 max-w-xs text-center text-xs text-muted-foreground">
        You stay unlocked on this device for 6 months.
      </p>
    </div>
  );
}

function Check({ ok, label, hint }: { ok: boolean; label: string; hint: string }) {
  return (
    <li className="flex gap-3 px-4 py-3">
      {ok ? (
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-tone-great" />
      ) : (
        <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-tone-low" />
      )}
      <div>
        <p className="font-mono text-[13px] font-semibold">{label}</p>
        <p className="text-[13px] text-muted-foreground">{hint}</p>
      </div>
    </li>
  );
}

export function SetupScreen({ status }: { status: AppStatus }) {
  const queryClient = useQueryClient();
  return (
    <div className="pt-safe px-safe mx-auto flex min-h-dvh max-w-lg flex-col justify-center pb-12">
      <div className="flex flex-col items-center text-center">
        <Logo />
        <h1 className="mt-5 text-2xl font-bold">Finish setting up</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Add these secrets in Lovable (Project → Settings → Secrets). They stay on the server and
          never reach your phone.
        </p>
      </div>
      <ul className="mt-6 divide-y divide-border/70 overflow-hidden rounded-2xl border border-border/60 bg-card">
        <Check
          ok={status.configured.baseUrl}
          label="CANVAS_BASE_URL"
          hint="Your school's Canvas address, e.g. https://yourschool.instructure.com"
        />
        <Check
          ok={status.configured.token}
          label="CANVAS_TOKEN"
          hint="Canvas → Account → Settings → + New Access Token"
        />
        <Check
          ok={status.configured.passcode}
          label="CANVAS_APP_PASSCODE"
          hint="Any passcode you choose; it locks the app to you"
        />
      </ul>
      <button
        onClick={() => queryClient.invalidateQueries({ queryKey: STATUS_KEY })}
        className="mt-6 rounded-2xl bg-primary py-3 font-semibold text-primary-foreground active:opacity-80"
      >
        Check again
      </button>
    </div>
  );
}

import { useEffect, useState } from "react";
import { APPS } from "@/lib/pricing";

const LINES = ["> connecting to head unit…", "> handshake OK", "> installing app store", "> pushing apps (4)", "> verifying signatures", "> done ✓ reboot"];

export function ScreenMock() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((v) => (v + 1) % (LINES.length + 2)), 1100);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="relative rounded-[1.75rem] border border-border bg-card p-3 shadow-glow">
      <div className="relative overflow-hidden rounded-2xl bg-screen p-4">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-16 animate-scan bg-gradient-to-b from-transparent via-primary/10 to-transparent" />
        <div className="mb-3 flex items-center justify-between font-mono text-[10px] text-muted-foreground">
          <span>HU · REMOTE SESSION</span><span className="text-accent">● LIVE</span>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {APPS.slice(0, 8).map((a, k) => (
            <div key={a.id} className={`flex aspect-square flex-col items-center justify-center rounded-xl border text-[10px] transition-all duration-500 ${k < i * 1.5 ? "border-primary/50 bg-primary/15 text-foreground" : "border-border bg-muted/40 text-muted-foreground/50"}`}>
              <span className="font-display text-base font-bold">{a.name[0]}</span>
              <span className="truncate px-1">{a.name}</span>
            </div>
          ))}
        </div>
        <div className="mt-4 h-24 space-y-1 font-mono text-[11px]">
          {LINES.slice(0, Math.min(i, LINES.length)).map((l) => (
            <p key={l} className={`animate-pop ${l.includes("✓") ? "text-accent" : "text-muted-foreground"}`}>{l}</p>
          ))}
        </div>
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-muted"><div className="h-full animate-fill rounded-full bg-primary" /></div>
      </div>
    </div>
  );
}

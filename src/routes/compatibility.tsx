import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { PageHead, meta } from "@/components/site/PageHead";
import { checkCompat, type IDrive } from "@/lib/compat";

export const Route = createFileRoute("/compatibility")({
  head: () => meta("Compatibility Checker — CodeShift Remote", "Check if your car's iDrive version can get the app store and remote coding."),
  component: Compat,
});

const SERIES = ["1 Series", "2 Series", "3 Series", "4 Series", "5 Series", "7 Series", "X1", "X3", "X5", "X7", "Z4", "Other"];
const YEARS = Array.from({ length: 9 }, (_, i) => 2026 - i);
const DRIVES: { v: IDrive; l: string }[] = [{ v: "ID7", l: "iDrive 7" }, { v: "ID8", l: "iDrive 8" }, { v: "ID8.5", l: "iDrive 8.5 / 9" }, { v: "unsure", l: "Not sure" }];

function Compat() {
  const [series, setSeries] = useState("");
  const [year, setYear] = useState<number | null>(null);
  const [drive, setDrive] = useState<IDrive | null>(null);
  const result = year && drive && series ? checkCompat(year, drive) : null;
  const chip = (on: boolean) => `rounded-full border px-4 py-2 text-sm transition ${on ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-muted-foreground"}`;

  return (
    <>
      <PageHead code="// compatibility" title="Will it work on my car?" sub="Three taps for a quick answer. I always double-check before your session." />
      <section className="mx-auto max-w-3xl space-y-8 px-5">
        <Step n="01" t="Model">{SERIES.map((s) => <button key={s} className={chip(series === s)} onClick={() => setSeries(s)}>{s}</button>)}</Step>
        <Step n="02" t="Year">{YEARS.map((y) => <button key={y} className={chip(year === y)} onClick={() => setYear(y)}>{y}</button>)}<button className={chip(year === 2017)} onClick={() => setYear(2017)}>Older</button></Step>
        <Step n="03" t="iDrive version">{DRIVES.map((d) => <button key={d.v} className={chip(drive === d.v)} onClick={() => setDrive(d.v)}>{d.l}</button>)}</Step>
        {result && (
          <div key={`${series}${year}${drive}`} className={`animate-pop rounded-2xl border p-6 ${result === "likely" ? "border-accent bg-accent/10" : result === "check" ? "border-primary bg-primary/10" : "border-destructive bg-destructive/10"}`}>
            <p className="font-display text-2xl font-bold">
              {result === "likely" ? "✓ Looks compatible!" : result === "check" ? "Let me check this one" : "Probably not supported"}
            </p>
            <p className="mt-2 text-muted-foreground">
              {result === "likely" ? `Your ${year} ${series} should be good to go.` : result === "check" ? "Newer or unknown versions need a quick look at your VIN first." : "Cars before 2019 usually run older systems that this doesn't support."}
            </p>
            {result !== "no" && <Link to="/book" className="mt-4 inline-block rounded-full bg-primary px-5 py-2.5 font-semibold text-primary-foreground">{result === "likely" ? "Book a session" : "Send my details"}</Link>}
          </div>
        )}
      </section>
    </>
  );
}

function Step({ n, t, children }: { n: string; t: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-3 font-mono text-xs text-primary">{n} <span className="text-foreground">— {t}</span></p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ShieldCheck, Wifi, Clock, Sparkles } from "lucide-react";
import { ScreenMock } from "@/components/site/ScreenMock";
import { meta } from "@/components/site/PageHead";
import { PACKAGES } from "@/lib/pricing";

export const Route = createFileRoute("/")({
  head: () => meta("iDriveLabs — Remote BMW Software", "Unlock more from your iDrive. Curated apps and custom enhancements, professionally installed remotely. $75–$150, no shop visit."),
  component: Index,
});

function Index() {
  return (
    <>
      <section className="relative overflow-hidden">
        <div className="grid-bg absolute inset-0 opacity-40" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pb-16 pt-12 md:grid-cols-2 md:pt-24">
          <div className="animate-rise">
            <p className="font-mono text-xs uppercase tracking-[0.32em] text-primary">Remote BMW Software</p>
            <h1 className="mt-5 text-5xl font-bold leading-[1.02] md:text-7xl">
              Unlock more<br /><span className="text-primary">from your iDrive.</span>
            </h1>
            <p className="mt-5 max-w-md text-lg text-muted-foreground">
              Curated apps. Custom enhancements. Professionally installed remotely.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/services" className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground transition hover:gap-3">Explore Enhancements <ArrowRight className="h-4 w-4" /></Link>
              <Link to="/compatibility" className="rounded-full border border-border px-6 py-3 font-semibold transition hover:bg-secondary">Check my car</Link>
            </div>
            <ul className="mt-10 flex flex-wrap gap-x-8 gap-y-3 border-t border-border pt-6">
              {["Remote installation", "Curated applications", "Expert assistance"].map((f) => (
                <li key={f} className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-muted-foreground">
                  <span className="h-1.5 w-1.5 rounded-full bg-accent" />{f}
                </li>
              ))}
            </ul>
          </div>
          <ScreenMock />
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-5 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { i: Wifi, t: "100% remote", d: "You plug in, I do the rest." },
          { i: ShieldCheck, t: "Vetted apps only", d: "Only safe, tested GitHub projects." },
          { i: Clock, t: "Same-week slots", d: "Evenings and weekends too." },
          { i: Sparkles, t: "Reversible", d: "Want stock back? I can restore it." },
        ].map(({ i: Icon, t, d }) => (
          <div key={t} className="lift rounded-2xl border border-border bg-card p-5">
            <Icon className="h-5 w-5 text-primary" />
            <p className="mt-3 font-display font-bold">{t}</p>
            <p className="mt-1 text-sm text-muted-foreground">{d}</p>
          </div>
        ))}
      </section>

      <section className="mx-auto mt-24 max-w-6xl px-5">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-3xl font-bold md:text-4xl">Pick your package</h2>
          <Link to="/services" className="hidden text-sm text-primary sm:block">Build a custom quote →</Link>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {PACKAGES.map((p, k) => (
            <div key={p.id} className={`lift relative rounded-2xl border bg-card p-6 ${k === 1 ? "border-primary" : "border-border"}`}>
              {k === 1 && <span className="absolute -top-3 right-5 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">Most picked</span>}
              <p className="font-mono text-xs text-muted-foreground">{p.tag}</p>
              <p className="mt-2 font-display text-xl font-bold">{p.name}</p>
              <p className="mt-3 font-display text-5xl font-bold">${p.price}</p>
              <ul className="mt-5 space-y-2 text-sm text-muted-foreground">
                {p.features.map((f) => <li key={f} className="flex gap-2"><span className="text-accent">✓</span>{f}</li>)}
              </ul>
              <Link to="/book" search={{ pkg: p.id }} className="mt-6 block rounded-full border border-border py-2.5 text-center text-sm font-semibold transition hover:bg-primary hover:text-primary-foreground">Choose {p.name}</Link>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-24 max-w-6xl px-5">
        <h2 className="text-3xl font-bold md:text-4xl">What drivers say</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            { q: "Had Spotify and Waze on my screen in under an hour. Super easy.", n: "Marcus T.", c: "2020 · ID7" },
            { q: "Explained every step. Felt way safer than a random forum guide.", n: "Priya S.", c: "2021 · ID7" },
            { q: "Booked Friday night, done Saturday morning. Worth it.", n: "Daniel R.", c: "2022 · ID8" },
          ].map((t) => (
            <figure key={t.n} className="rounded-2xl border border-border bg-card p-6">
              <blockquote className="text-lg">“{t.q}”</blockquote>
              <figcaption className="mt-4 font-mono text-xs text-muted-foreground">{t.n} · {t.c}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-24 max-w-6xl px-5">
        <div className="rounded-3xl border border-primary/40 bg-card p-8 text-center shadow-glow md:p-14">
          <h2 className="text-3xl font-bold md:text-5xl">Ready to upgrade your screen?</h2>
          <p className="mx-auto mt-3 max-w-md text-muted-foreground">Send a request and I'll confirm your car and a time within 24 hours.</p>
          <Link to="/book" className="mt-7 inline-flex items-center gap-2 rounded-full bg-primary px-7 py-3 font-semibold text-primary-foreground">Book a session <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </section>
    </>
  );
}

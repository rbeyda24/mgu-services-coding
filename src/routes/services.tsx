import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { PageHead, meta } from "@/components/site/PageHead";
import { APPS, PACKAGES, quote, PRICE_PER_APP, FEATURE_CODING_PRICE, MAX_PRICE } from "@/lib/pricing";

export const Route = createFileRoute("/services")({
  head: () => meta("Services & Pricing — CodeShift Remote", "iDrive app store installs and feature coding from $75 to $150. Build your own quote."),
  component: Services,
});

function Services() {
  const [picked, setPicked] = useState<string[]>(["spotify", "waze"]);
  const [coding, setCoding] = useState(false);
  const total = quote(picked.length, coding);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <>
      <PageHead code="// services" title="Simple, flat pricing." sub="Every session includes the MGU app store install. Add apps and coding as you like — it never goes over $150." />
      <section className="mx-auto grid max-w-6xl gap-4 px-5 md:grid-cols-3">
        {PACKAGES.map((p) => (
          <div key={p.id} className="lift rounded-2xl border border-border bg-card p-6">
            <p className="font-mono text-xs text-muted-foreground">{p.tag}</p>
            <div className="mt-2 flex items-baseline justify-between"><p className="font-display text-xl font-bold">{p.name}</p><p className="font-display text-3xl font-bold text-primary">${p.price}</p></div>
            <ul className="mt-4 space-y-2 text-sm text-muted-foreground">{p.features.map((f) => <li key={f}>✓ {f}</li>)}</ul>
          </div>
        ))}
      </section>

      <section className="mx-auto mt-16 max-w-6xl px-5">
        <div className="grid gap-6 rounded-3xl border border-border bg-card p-6 md:grid-cols-[1fr_300px] md:p-8">
          <div>
            <h2 className="text-2xl font-bold">Build your quote</h2>
            <p className="mt-1 text-sm text-muted-foreground">Tap the apps you want. +${PRICE_PER_APP} each.</p>
            <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {APPS.map((a) => {
                const on = picked.includes(a.id);
                return (
                  <button key={a.id} onClick={() => toggle(a.id)} aria-pressed={on}
                    className={`rounded-xl border p-3 text-left transition-all active:scale-95 ${on ? "border-primary bg-primary/15" : "border-border hover:border-muted-foreground"}`}>
                    <p className="font-semibold">{a.name}</p>
                    <p className="font-mono text-[11px] text-muted-foreground">{a.cat}</p>
                  </button>
                );
              })}
            </div>
            <label className="mt-5 flex cursor-pointer items-center gap-3 rounded-xl border border-border p-4">
              <input type="checkbox" checked={coding} onChange={(e) => setCoding(e.target.checked)} className="h-5 w-5 accent-[var(--primary)]" />
              <span><span className="font-semibold">Add feature coding</span> <span className="text-sm text-muted-foreground">(video in motion, start-up logo, gauge tweaks) +${FEATURE_CODING_PRICE}</span></span>
            </label>
          </div>
          <div className="flex flex-col justify-between rounded-2xl bg-screen p-6">
            <div className="font-mono text-sm text-muted-foreground space-y-1">
              <p>app store ........ $75</p>
              <p>apps × {picked.length} ........ ${picked.length * PRICE_PER_APP}</p>
              {coding && <p>coding ......... ${FEATURE_CODING_PRICE}</p>}
              {total === MAX_PRICE && <p className="text-accent">capped at ${MAX_PRICE} ✓</p>}
            </div>
            <div className="mt-6">
              <p className="font-mono text-xs text-muted-foreground">YOUR TOTAL</p>
              <p key={total} className="animate-pop font-display text-6xl font-bold text-primary">${total}</p>
              <Link to="/book" search={{ pkg: total >= 150 ? "full" : total > 75 ? "plus" : "starter" }} className="mt-4 block rounded-full bg-primary py-3 text-center font-semibold text-primary-foreground">Book this</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

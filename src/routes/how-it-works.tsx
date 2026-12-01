import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { CalendarCheck, Cable, MonitorSmartphone, PartyPopper } from "lucide-react";
import { PageHead, meta } from "@/components/site/PageHead";

export const Route = createFileRoute("/how-it-works")({
  head: () => meta("How Remote iDrive Coding Works — CodeShift Remote", "Book, plug in a laptop, and I handle the coding remotely. Here's what you need."),
  component: How,
});

const STEPS = [
  { i: CalendarCheck, t: "Book", d: "Pick a package and a time. I confirm your car and send a short prep checklist." },
  { i: Cable, t: "Connect", d: "Park somewhere with Wi-Fi, connect a Windows laptop to your car with an ENET cable, and start the remote app I send." },
  { i: MonitorSmartphone, t: "I code it", d: "I take over the laptop and install the app store, apps and coding while we chat. Keep the car on a battery charger if you can." },
  { i: PartyPopper, t: "Enjoy", d: "Quick reboot, a walkthrough of your new apps, and you're done. Support afterwards if anything comes up." },
];

function How() {
  const [active, setActive] = useState(0);
  const S = STEPS[active]!;
  return (
    <>
      <PageHead code="// how it works" title="Four steps. Zero shop visits." sub="Most sessions take 45–90 minutes from start to finish." />
      <section className="mx-auto max-w-6xl px-5">
        <div className="grid grid-cols-4 gap-2">
          {STEPS.map((s, k) => (
            <button key={s.t} onClick={() => setActive(k)} className="text-left">
              <div className="h-1 overflow-hidden rounded-full bg-muted"><div className={`h-full bg-primary transition-all duration-500 ${k <= active ? "w-full" : "w-0"}`} /></div>
              <p className={`mt-2 font-mono text-xs ${k === active ? "text-primary" : "text-muted-foreground"}`}>0{k + 1}</p>
              <p className="hidden font-display font-bold sm:block">{s.t}</p>
            </button>
          ))}
        </div>
        <div key={active} className="mt-8 animate-pop rounded-3xl border border-border bg-card p-8 md:p-12">
          <S.i className="h-10 w-10 text-primary" />
          <h2 className="mt-4 text-3xl font-bold">{S.t}</h2>
          <p className="mt-3 max-w-xl text-lg text-muted-foreground">{S.d}</p>
          <div className="mt-6 flex gap-3">
            {active > 0 && <button onClick={() => setActive(active - 1)} className="rounded-full border border-border px-5 py-2">Back</button>}
            {active < 3 ? <button onClick={() => setActive(active + 1)} className="rounded-full bg-primary px-5 py-2 font-semibold text-primary-foreground">Next step</button>
              : <Link to="/book" className="rounded-full bg-primary px-5 py-2 font-semibold text-primary-foreground">Book now</Link>}
          </div>
        </div>
        <div className="mt-16">
          <h2 className="text-2xl font-bold">What you'll need</h2>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {["Windows laptop (or I can recommend one)", "ENET (Ethernet-to-OBD) cable, ~$15 online", "Stable Wi-Fi near the car", "Battery charger (recommended)"].map((x) => (
              <div key={x} className="rounded-xl border border-border bg-card p-4 text-sm"><span className="mr-2 text-accent">✓</span>{x}</div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

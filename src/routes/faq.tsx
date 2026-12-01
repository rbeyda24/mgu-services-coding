import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus } from "lucide-react";
import { PageHead, meta } from "@/components/site/PageHead";

export const Route = createFileRoute("/faq")({
  head: () => meta("FAQ — CodeShift Remote", "Answers about safety, warranty, reversibility and remote iDrive coding sessions."),
  component: Faq,
});

const QA = [
  ["Is this safe for my car?", "I only install apps and coding I've tested myself, and I back up your settings before changing anything."],
  ["Will it affect my warranty?", "App and feature coding is software only and can be reverted. That said, dealers may treat changes differently, so I'll always restore stock if you ask before a service visit."],
  ["Can it be undone?", "Yes. I can restore your original setup in a follow-up session, free within 30 days."],
  ["How long does it take?", "Usually 45–90 minutes, depending on how many apps and coding items you choose."],
  ["What if something goes wrong?", "I keep a backup and stay on until everything works. If I can't finish for your car, you don't pay."],
  ["Do I need any tech skills?", "Nope. If you can plug in a cable and click a link, you're set. I walk you through everything."],
  ["How do I pay?", "After I confirm your car, I'll send payment details. You pay once the booking is confirmed."],
];

function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <>
      <PageHead code="// faq" title="Questions, answered." sub="Can't find yours? Ask in the booking form." />
      <section className="mx-auto max-w-3xl space-y-3 px-5">
        {QA.map(([q, a], k) => (
          <div key={q} className="rounded-2xl border border-border bg-card">
            <button onClick={() => setOpen(open === k ? null : k)} className="flex w-full items-center justify-between gap-4 p-5 text-left font-display text-lg font-bold" aria-expanded={open === k}>
              {q}<Plus className={`h-5 w-5 shrink-0 text-primary transition-transform ${open === k ? "rotate-45" : ""}`} />
            </button>
            <div className={`grid transition-all duration-300 ${open === k ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
              <p className="overflow-hidden px-5 text-muted-foreground"><span className="block pb-5">{a}</span></p>
            </div>
          </div>
        ))}
      </section>
    </>
  );
}

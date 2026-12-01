import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { PageHead, meta } from "@/components/site/PageHead";
import { PACKAGES, type PackageId } from "@/lib/pricing";
import { SITE } from "@/lib/site";

const searchSchema = z.object({ pkg: z.enum(["starter", "plus", "full"]).optional() });

export const Route = createFileRoute("/book")({
  validateSearch: searchSchema,
  head: () => meta("Book a Session — CodeShift Remote", "Request a remote iDrive coding session. I'll confirm your car and time within 24 hours."),
  component: Book,
});

const formSchema = z.object({
  name: z.string().trim().min(1, "Please enter your name").max(100),
  email: z.string().trim().email("Enter a valid email").max(255),
  car: z.string().trim().min(2, "Tell me your model & year").max(100),
  vin: z.string().trim().max(17, "VIN is 17 characters").optional(),
  time: z.string().trim().max(100).optional(),
  notes: z.string().trim().max(1000).optional(),
});

function Book() {
  const { pkg } = Route.useSearch();
  const [selected, setSelected] = useState<PackageId>(pkg ?? "plus");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState<string | null>(null);

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const r = formSchema.safeParse(data);
    if (!r.success) {
      const errs: Record<string, string> = {};
      for (const i of r.error.issues) errs[String(i.path[0])] = i.message;
      setErrors(errs);
      return;
    }
    setErrors({});
    setDone(r.data.name.split(" ")[0] ?? r.data.name);
  };

  if (done) {
    return (
      <section className="mx-auto max-w-xl px-5 py-24 text-center">
        <div className="mx-auto grid h-16 w-16 animate-pop place-items-center rounded-full bg-accent text-3xl text-accent-foreground">✓</div>
        <h1 className="mt-6 text-4xl font-bold">Thanks, {done}!</h1>
        <p className="mt-3 text-muted-foreground">Your request is in. I'll reply within 24 hours to confirm your car and time. Questions? {SITE.email}</p>
      </section>
    );
  }

  const field = "mt-1.5 w-full rounded-xl border border-input bg-background px-4 py-3 outline-none transition focus:border-primary";
  const Err = ({ k }: { k: string }) => (errors[k] ? <p className="mt-1 text-sm text-destructive">{errors[k]}</p> : null);

  return (
    <>
      <PageHead code="// book" title="Book your session." sub="No payment now. I'll confirm compatibility first." />
      <form onSubmit={submit} noValidate className="mx-auto max-w-3xl space-y-6 px-5">
        <div className="grid gap-3 sm:grid-cols-3">
          {PACKAGES.map((p) => (
            <button type="button" key={p.id} onClick={() => setSelected(p.id)} aria-pressed={selected === p.id}
              className={`rounded-2xl border p-4 text-left transition ${selected === p.id ? "border-primary bg-primary/15" : "border-border bg-card"}`}>
              <p className="font-display font-bold">{p.name}</p><p className="font-display text-2xl font-bold text-primary">${p.price}</p>
            </button>
          ))}
        </div>
        <div className="grid gap-4 rounded-3xl border border-border bg-card p-6 sm:grid-cols-2">
          <label className="text-sm">Name<input name="name" className={field} /><Err k="name" /></label>
          <label className="text-sm">Email<input name="email" type="email" className={field} /><Err k="email" /></label>
          <label className="text-sm">Car model & year<input name="car" placeholder="e.g. 2021 X3" className={field} /><Err k="car" /></label>
          <label className="text-sm">VIN (optional)<input name="vin" maxLength={17} className={`${field} font-mono uppercase`} /><Err k="vin" /></label>
          <label className="text-sm sm:col-span-2">Preferred time<input name="time" placeholder="e.g. weekday evenings" className={field} /></label>
          <label className="text-sm sm:col-span-2">Apps or questions<textarea name="notes" rows={4} className={field} /><Err k="notes" /></label>
        </div>
        <button className="w-full rounded-full bg-primary py-4 font-semibold text-primary-foreground transition hover:opacity-90">Send request · {PACKAGES.find((p) => p.id === selected)?.name}</button>
      </form>
    </>
  );
}

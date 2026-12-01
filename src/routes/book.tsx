import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { PageHead, meta } from "@/components/site/PageHead";
import { PACKAGES, type PackageId } from "@/lib/pricing";
import { SITE } from "@/lib/site";
import { useServerFn } from "@tanstack/react-start";
import { bookingSchema } from "@/lib/booking";
import { submitBooking } from "@/lib/booking.functions";

const searchSchema = z.object({ pkg: z.enum(["starter", "plus", "full"]).optional() });

export const Route = createFileRoute("/book")({
  validateSearch: searchSchema,
  head: () => meta("Book a Session — iDriveLabs", "Request a remote iDrive coding session. I'll confirm your car and time within 24 hours."),
  component: Book,
});

function Book() {
  const { pkg } = Route.useSearch();
  const [selected, setSelected] = useState<PackageId>(pkg ?? "plus");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState<{ name: string; ref: string; email: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const send = useServerFn(submitBooking);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = { ...Object.fromEntries(new FormData(e.currentTarget)), pkg: selected };
    const r = bookingSchema.safeParse(data);
    if (!r.success) {
      const errs: Record<string, string> = {};
      for (const i of r.error.issues) errs[String(i.path[0])] = i.message;
      setErrors(errs);
      return;
    }
    setErrors({}); setFailed(null); setSending(true);
    try {
      const res = await send({ data: r.data });
      if (res.ok) setDone({ name: r.data.name.split(" ")[0] ?? r.data.name, ref: res.ref, email: r.data.email });
      else setFailed(res.error);
    } catch {
      setFailed("Something went wrong. Please try again.");
    } finally { setSending(false); }
  };

  if (done) {
    return (
      <section className="mx-auto max-w-xl px-5 py-24 text-center">
        <div className="mx-auto grid h-16 w-16 animate-pop place-items-center rounded-full bg-accent text-3xl text-accent-foreground">✓</div>
        <h1 className="mt-6 text-4xl font-bold">Request received, {done.name}!</h1>
        <p className="mt-3 text-muted-foreground">Your request is saved. I'll reply to <span className="text-foreground">{done.email}</span> within 24 hours to confirm your car and time.</p>
        <div className="mx-auto mt-6 inline-block rounded-xl border border-border bg-card px-5 py-3 font-mono text-sm">Reference · <span className="text-primary">{done.ref}</span></div>
        <ol className="mx-auto mt-8 max-w-sm space-y-2 text-left text-sm text-muted-foreground">
          <li>1. I check your car's compatibility</li>
          <li>2. I email you a time and prep checklist</li>
          <li>3. We do your remote session</li>
        </ol>
        <p className="mt-8 text-sm text-muted-foreground">Questions? {SITE.email}</p>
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
        {failed && <p role="alert" className="rounded-xl border border-destructive bg-destructive/10 p-3 text-sm">{failed}</p>}
        <button disabled={sending} className="w-full disabled:opacity-60 rounded-full bg-primary py-4 font-semibold text-primary-foreground transition hover:opacity-90">{sending ? "Sending…" : `Send request · ${PACKAGES.find((p) => p.id === selected)?.name}`}</button>
      </form>
    </>
  );
}

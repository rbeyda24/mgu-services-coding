import { Link } from "@tanstack/react-router";
import { Menu, X, Cpu } from "lucide-react";
import { useState } from "react";
import { SITE } from "@/lib/site";

const NAV = [
  { to: "/services", label: "Services" },
  { to: "/compatibility", label: "Compatibility" },
  { to: "/how-it-works", label: "How it works" },
  { to: "/faq", label: "FAQ" },
] as const;

export function Header() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-lg">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link to="/" className="flex items-center gap-2 font-display text-lg font-bold" onClick={() => setOpen(false)}>
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-primary-foreground"><Cpu className="h-4 w-4" /></span>
          {SITE.name}
        </Link>
        <nav className="hidden items-center gap-7 md:flex">
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} className="text-sm text-muted-foreground transition-colors hover:text-foreground" activeProps={{ className: "text-sm text-primary" }}>{n.label}</Link>
          ))}
          <Link to="/book" className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:opacity-90">Book a session</Link>
        </nav>
        <button className="md:hidden" aria-label="Menu" onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
      </div>
      {open && (
        <nav className="flex flex-col gap-1 border-t border-border px-5 py-4 md:hidden">
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 text-base hover:bg-secondary">{n.label}</Link>
          ))}
          <Link to="/book" onClick={() => setOpen(false)} className="mt-2 rounded-full bg-primary px-4 py-3 text-center font-semibold text-primary-foreground">Book a session</Link>
        </nav>
      )}
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-24 border-t border-border">
      <div className="mx-auto grid max-w-6xl gap-6 px-5 py-10 text-sm text-muted-foreground md:grid-cols-3">
        <div>
          <p className="font-display text-base font-bold text-foreground">{SITE.name}</p>
          <p className="mt-2">Remote iDrive coding & app installs, done from my bench to your driveway.</p>
        </div>
        <div className="font-mono text-xs leading-6">
          <p>{SITE.email}</p><p>{SITE.phone}</p>
        </div>
        <p className="text-xs">Independent service. Not affiliated with or endorsed by BMW AG. Brand names belong to their owners.</p>
      </div>
    </footer>
  );
}

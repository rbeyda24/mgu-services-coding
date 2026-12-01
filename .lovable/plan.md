# Remote iDrive Coding Service Website

A polished, interactive marketing site for a remote BMW iDrive coding service (MGU app store installs, safe GitHub apps, feature coding), priced $75–$150.

## Visual direction
- Not BMW blue/white. Dark "workshop terminal" look: deep graphite background, warm amber/copper accent, soft mint for "done/safe" states.
- Display font: Space Grotesk; body: IBM Plex Sans; mono details in JetBrains Mono (code-like labels, part numbers).
- Subtle motion: animated "dashboard screen" mockup, hover-lift cards, step-by-step progress animations.
- Mobile-first (you're viewing on a phone).

## Pages
- **Home** – hero with animated iDrive-style screen, quick price range, "How it works" teaser, featured packages, testimonials placeholder, call to book.
- **Services** – packages with clear prices, e.g.:
  - Starter – $75: MGU app store install
  - Plus – $110: app store + 3 apps of your choice
  - Full – $150: app store + apps + popular feature coding
  - Interactive "app picker": tap apps to add, price updates live.
- **Compatibility** – interactive checker: pick model, year, iDrive version (ID7/ID8/ID8.5) and get "likely compatible / contact me" result.
- **How it works** – 4 steps: book → connect laptop/cable (what you need) → remote session → done. Includes what equipment the customer needs.
- **FAQ** – accordion: safety, warranty, reversibility, session length, what if it fails.
- **Book / Contact** – form: name, email, car model/year/VIN (optional), package, preferred time. Shows confirmation on submit.

## Payments & bookings (later step, optional)
- First version: booking requests only (no online payment).
- Afterwards we can add saved bookings and online checkout/deposits if you want.

## Placeholders I'll use
- Business name "CodeShift Remote" and sample contact details — easy to change.
- Package names and exact prices within your $75–$150 range.

## Technical details
- Separate route files: index, services, compatibility, how-it-works, faq, book; shared header/footer in __root with mobile menu.
- Design tokens in src/styles.css (oklch), fonts via <link> in root head.
- Each route gets its own head() metadata.
- Booking form uses client-side validation (zod) and a success state; no backend yet.

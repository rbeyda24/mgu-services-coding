# Classboard — Canvas student app (`/canvas`)

A home-screen web app (PWA) for iPhone that shows your Canvas courses, grades,
assignments, calendar and announcements. It lives at `/canvas` in this project and
is separate from the iDriveLabs site (it has its own look, no site header/footer,
and is hidden from search engines).

## 1. Add three secrets in Lovable

Project → Settings → Secrets:

| Secret | Value |
| --- | --- |
| `CANVAS_BASE_URL` | Your school's Canvas address, e.g. `https://yourschool.instructure.com` |
| `CANVAS_TOKEN` | Canvas → Account → Settings → **+ New Access Token** (copy it once; Canvas won't show it again) |
| `CANVAS_APP_PASSCODE` | Any passcode you choose. It locks the app so only you can see your grades. |

Optional: `CANVAS_SESSION_SECRET` (any long random string) to sign sessions independently
of the passcode. Changing the passcode or token signs every device out.

The token is only ever used on the server; it is never sent to the phone.

## 2. Install on iPhone

1. Open `https://<your-site>/canvas` in **Safari**.
2. Enter your passcode.
3. Share → **Add to Home Screen** → keep "Open as Web App" on → Add.
4. Open it from the home screen and enter the passcode once more (the home-screen
   app keeps its own sign-in). You stay signed in for 6 months.

## What's in Phase 1

- **Today** – due today / tomorrow / this week, missing work, new grades, course
  rings, announcements. Pull down to refresh.
- **Courses** → course detail with the official Canvas grade, a per-category breakdown
  (weights, drop rules), score trend chart and every assignment.
- **Assignment detail** – status, score, rubric (with your ratings), teacher feedback,
  instructions (sanitized), and a button to submit in Canvas.
- **To-do** – search, filter (Upcoming / Missing / Done / All) and filter by course.
- **Calendar** – month view with course-colored dots.
- **Grades** – average, strongest course, needs-focus course, recently graded.
- Works offline with the last synced data; light and dark mode follow the phone.

## Phase 2 — smart features

- **Do next** (Today) – ranks your next 3 tasks by urgency, points, missing status and
  courses below your goal, and says why each one is there.
- **What if?** (course page) – set a goal grade (A, B+, …), slide hypothetical scores on
  ungraded work, see the projected grade, best/worst range, and the score you need on
  each assignment to hit your goal. Assignment pages show that "you need X" line too.
- **AI coach** (✨ on Today) – "Plan my night", "Prioritize my week", "Raise my lowest
  grade", "Break it down with AI" on any assignment, and free questions. Answers use
  only your Canvas data and render as plain text (no HTML).
- **iPhone extras** (Settings) – app-icon badge with missing + due-today count, and
  "Add deadlines to iPhone Calendar" (subscribes to your Canvas calendar feed).
- **Hide courses** you don't care about (clubs, orientation) from Today, To-do,
  Calendar and Grades; they stay dimmed under Courses so you can show them again.

Goals, hidden courses and the badge setting are saved on the phone only.

### Turning on the AI coach

In Lovable, enable **Lovable AI** for the project. That provides the `LOVABLE_API_KEY`
secret on the server automatically. Optional: `CLASSBOARD_AI_MODEL` to pick a different
gateway model (default `google/gemini-2.5-flash`). When the coach is on, your course
names, grades and due dates are sent to Lovable AI to write each answer.

### Push notifications (not built yet)

True push alerts ("new grade posted", "due in 2 hours") need two things only Lovable
can add: a database table to remember your phone's notification subscription, and a
scheduled job that checks Canvas every ~30 minutes. Until then, use the app-icon badge
and the iPhone Calendar subscription (set a default alert in Settings → Calendar).

## Code map

- `src/lib/canvas/` – Canvas client (server-only), server functions, normalizers,
  grade math, dates, React Query hooks.
- `src/components/classboard/` – UI components.
- `src/routes/canvas.tsx` and `src/routes/canvas/` – the screens.
- `public/classboard/`, `public/classboard-sw.js` – icons, launch screen, manifest,
  service worker.
- Smart features: `whatif.ts`, `focus.ts`, `coach-prompt.ts`, `ai.server.ts`, `prefs.ts`.
- Tests: `src/test/classboard-*.test.ts`.

## Troubleshooting

- **"Canvas rejected the access token"** – the token expired or was deleted. Make a
  new one and update `CANVAS_TOKEN`.
- **No "New Access Token" button in Canvas** – your school disabled student tokens.
  Ask IT for an OAuth developer key; the app would then need a login flow (not in Phase 1).
- **A grade differs slightly from Canvas** – the big number is always Canvas's own;
  the breakdown is calculated locally and can differ when grades are hidden.

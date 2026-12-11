# Career Forge

A free resume builder on the MERN stack (MongoDB, Express, React, Node). Users answer three questions, fill one form and watch the resume build live; admins manage templates, users and the system without touching code. Runs locally, nothing paid.

## Run it

Double-click **`start.bat`**. That is the only file you ever need to run.

First run only: it installs packages, downloads MongoDB (about 800 MB, one time) and creates demo data. Then it opens http://localhost:5173.

Needs Node.js 20+ and Chrome or Edge (PDF and image exports use the browser you already have).

Demo logins are in `DEMO-CREDENTIALS.md` (gitignored). Staff sign in on the normal login page and land in `/admin`.

| Command | What it does |
|---|---|
| `start.bat` | install if needed, start API + website, open the browser |
| `npm run dev` | same, without the installer and browser (any OS) |
| `npm run seed` | reset the database to the demo data (works while the app runs) |
| `npm test` | API and permission tests (uses a throwaway database) |
| `npm run lint` | ESLint |

## What is in it

**Users:** landing and signup, email confirmation, login, forgot and reset password, three-question onboarding, dashboard, template gallery, live editor, cover letters, job tracker, downloads, settings (profile, theme, answers, password, export and delete my data).

**Editor:** form on the left, live preview in the middle, template slider on the right and a slide-out Style panel. Content and layout are stored separately, so templates swap without retyping. Autosave (no save button), undo and redo, version history, phrase library by sector, completeness ring.

**Exports:** PDF, Word (.docx, editable), PNG, JPG, TXT, HTML and JSON. Jobs go through a queue of two at a time, with an animated progress dialog.

**Admin:** overview and analytics (charts draw themselves), users (search, filters, CSV, suspend, ban, delete, role and tier, read-only impersonation), templates (on/off, form builder with live preview, version rollback, upload a Word file), phrase libraries (import and export), feature flags, append-only audit log, site settings (free-plan limit, banner, maintenance mode, onboarding questions).

**Roles:** `support`, `content_admin`, `super_admin`. Enforced on the server in `server/src/mw.js`; the UI only hides what a role cannot use.

## Adding a template without code

Admin > Templates > Upload Word file. Use a `.docx` with placeholders such as `{{name}}`, `{{title}}`, `{{summary}}` and loops like `{{#experience}} ... {{/experience}}` (bullets: `{{#bullets}}{{text}}{{/bullets}}`). To get a ready-made one, run `node server/scripts/make-sample-docx.js`; it writes `samples/faculty-demo-template.docx`. PDFs cannot be turned into templates.

## AI features (optional)

ATS score, job tailoring, bullet rewrite and cover-letter drafting use the free Gemini API. Put your key in `server/.env` (`GEMINI_API_KEY=`) and restart. Without a key those buttons stay hidden. `GEMINI_MODEL` defaults to `gemini-flash-latest`: Google retires named models (`gemini-2.5-flash` already stopped working for new keys), the alias keeps pointing at a live one, and the server falls back to it when a named model is gone or busy.

## Email

Confirmation and reset links are real, single-use tokens. Until a mail provider is wired in, they are printed in the terminal and passed to the page (`DEV_MAIL=true`).

## Project layout

```
start.bat          one-click launcher
shared/            resume schema + the single renderer (used by preview, PDF, images, HTML, gallery)
server/src/        Express API: routes/, models.js, mw.js (auth, roles, audit), exporter.js (queue + formats), seed.js
client/src/        React app: pages/ (public), app/ (user), editor/, admin/
server/uploads/    one folder per user (photos, exports) - gitignored
server/data/       the local MongoDB files - gitignored
```

## Known limits (written down on purpose)

- Image exports (PNG/JPG) slice one continuous layout at page height; fine for one-page resumes.
- Word files built for the five built-in templates share one clean layout; they will not match the PDF pixel for pixel (the export dialog says so).
- Profile links (LinkedIn, GitHub, Portfolio, custom) are clickable in the preview, PDF, HTML and Word. Word shows the bold name without the logo, TXT lists the full address, and PNG/JPG are pictures so they cannot be clicked.
- Uploaded Word templates keep headings, bold, lists and tables, but not columns, text boxes or shapes.
- One embedded MongoDB per computer; it is meant for local use, not for several servers.
- No payments, plans or Google login in this version.

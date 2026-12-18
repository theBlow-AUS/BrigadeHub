# Brigade Hub (Step 1: shell, setup wizard, storage layer)

A static web app for rural fire brigades. No build step, no dependencies.

## Try it
- Locally: run `python3 -m http.server` in this folder and open http://localhost:8000
- GitHub Pages: fork or upload this repo, then Settings > Pages > Source: GitHub Actions. Push to `main` and it deploys.
- The first visit opens the setup wizard. Setup is saved in this browser only (demo mode).

## Important: what this step is not
- Demo mode keeps data in the browser. The PINs are a demo lock, not real security. Real PIN checking, hashing with lockouts, and roles happen server-side in the Google backend (step 2).
- GitHub Pages sites are public. Never commit member data to the repo.

## Layout
- `index.html`, `css/app.css`: shell
- `js/app.js`: boot, routing, hub, PIN gate, settings
- `js/wizard.js`: first-run setup (brigade, roles, appliances, modules, access)
- `js/storage.js`: the storage adapter contract plus a browser-only adapter
- `js/modules.js`: the module registry
- `modules/`: one file per feature
- `data/templates.json`: starter checklist templates

## Add a module
1. Create `modules/my-thing.js` exporting `{id,name,icon,desc,render(el,ctx)}`.
2. Import it in `js/modules.js` and add it to `MODULES`.
`ctx.store` is the storage adapter, `ctx.cfg` the brigade config, `ctx.role` is `admin` or `member`.

## Checklist template schema (`data/templates.json`)
Built from two real styles: brigade page-by-page checklists signed per section by checker and OIC, and district checklists with completion questions, Equipment Officer and Duty DC sign-off, and a weekly flyer check with handover to the incoming operator.
- `style`: `brigade` or `district`; `frequency`; `handover`
- `signoffs`: roles that must sign (`per: section` or once)
- `gate`: completion questions; each has `onYes` with `requireComment` and `notify` roles
- `escalation.onDefect`: role ids notified when an item fails (resolved to people via the roles set in the wizard)
- `sections[]`: `group`, `title`, `note`, `items[]`. An item is a string (tick box) or `{label,type,...}`
  - `type`: `tick` (default), `level` (`threshold`), `reading` (`unit`,`target`), `expiry`, `test`
  - `count` for "x 4" items, `roleOnly` to restrict to a qualification such as `chainsaw-operator`, `optional`

## Roadmap
2. Google Sheet and Apps Script backend with server-side PIN, roles, email and reminders
3. Truck check runner, defects and notifications; template importer
4. Attendance with ACTIV and BIRS importers; members and qualifications (the Import Lab)
5. Asset scanning with BA cylinder preset
6. Crew assignment and onboarding workflows
7. Self-host server option

## Checklist builder and runner (step 1b)
Admins build checklists in the app: appliance > pages > sections (custom headers such as "Locker 1") > items.
- Item types: tick box, quantity (expected and in place), level, reading, expiry date, test, text. Items can be critical or optional.
- Paste a list (one item per line, `4 x 70mm hose` becomes a quantity of 4) to build a section quickly. Sections can be copied, reordered and deleted.
- Each completed check stores a snapshot of the checklist it used, so later edits never change past records.
- Anything not OK (not confirmed, short quantity, expired or unrecorded expiry, a Yes to a completion question) becomes a defect for the roles set on the checklist. Defects move open > acknowledged > resolved, with an Email button that opens a pre-filled message to those roles.
- Export and Import move checklists between browsers or brigades. In demo mode data lives in the browser, so export before clearing it.
- The same engine is intended for assets, onboarding checklists and custom registers.
Real push and email notifications arrive with the backend step.

## Google backend (step 2)
`backend/google/Code.gs` turns a Google Sheet into the shared database. PINs are checked on the server (hashed, locked after 5 wrong tries, admin and member roles), sessions are short-lived tokens, defects email the people holding the notify roles, and a daily trigger emails a digest of open defects. Setup guide: `backend/google/SETUP-GOOGLE.md`. Without a backend the app runs in browser-only demo mode, and Settings can copy demo data across once connected.

## Members and skills (step 3)
Import the membership list and the qualifications export (drop in one or both). People are matched on the RFS Member ID; each person also gets a permanent internal key, so someone without an ID yet, or a changed ID format, never breaks history. Skills are derived from currently valid qualifications by editable rules; expiring qualifications are listed. Only ID, names, rank, positions and qualification codes and dates are stored. Changes to the Google backend: re-paste `Code.gs` and create a new deployment version (it adds a bulk-save action).

## Navigation
Every page after sign-in has a Back button and a Log out button in the bar under the header. Back steps up one level (a person to the roster, a check to the checklist list, any module to the hub) and is greyed out on the hub. Modules set where Back goes with `ctx.setBack(fn)`; with nothing set, Back returns to the hub. Log out clears the session; on the Google backend it also ends the server-side session.

## Attendance (step 4)
Events (training, duty, meetings, incidents) with check-in and check-out from a phone, plus imports. ACTIV responses become availability ("said yes") and its event messages become events; BIRS personnel activity becomes incident attendance with response mode and Code 1, Code 3 and crew leader flags. People are matched by BIRS ID where possible and by name otherwise; anything unmatched is reviewed once and remembered. BIRS and ACTIV incident numbers use different formats, so their incidents stay as separate events and are combined per person in Reports. Backend change: `Code.gs` now lets the member role write events and attendance (re-paste it and create a new deployment version).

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

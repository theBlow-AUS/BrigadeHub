# Connect the Google backend (about 10 minutes)

You need a Google account for the brigade (a shared one, or a Workspace account, is best so it outlives any one person).

1. Create a new Google Sheet and name it "Brigade Hub data".
2. Extensions > Apps Script. Delete the starter code, paste in all of `Code.gs`, and save.
3. Reload the sheet. A **Brigade Hub** menu appears. Choose **Set admin PIN** (the first time, Google asks you to approve the script). Then **Set member PIN** if you want a separate crew PIN.
4. In Apps Script choose Deploy > New deployment > type **Web app**. Execute as **Me**, who has access: **Anyone**. Deploy and approve the permissions. Copy the web app address. (The sheet menu item "Show web app address" shows it again.)
5. Open your Brigade Hub site, Settings, and paste the address under Connect backend. Sign in with the admin PIN and finish the setup wizard.
6. Back in the sheet, choose **Install daily reminders** to get a morning email listing open defects.
7. To use it on other phones, share the link shown under Settings. It contains the address, so it saves a step. You can also commit it to `data/backend.json` as `{ "url": "https://script.google.com/..." }`.

## Things to know
- "Anyone" means anyone with the address can reach the login. They still need a PIN. After 5 wrong tries logins lock for 15 minutes; use the menu item **Unlock logins** to clear it.
- The sheet is your database. Only share the sheet itself with people who should see everything in it.
- After changing Code.gs, use Deploy > Manage deployments > edit > New version.
- Gmail limits apply to emails sent by the script (roughly 100 recipients a day on a free account).
- Sessions last 6 hours, then the PIN is asked again.
- Don't put the web app address in public places such as social media.

## Troubleshooting
- "Setup is not finished": the admin PIN is not saved in the script the web app runs. In Apps Script open Project Settings (gear icon) and look under Script Properties for `pin_admin`. If it is missing, use the sheet menu **Brigade Hub > Set admin PIN**, or run `setAdminPinFromEditor` from the editor (see the comment above that function).
- The **Data** tab only appears after the first successful sign-in and save, so an empty sheet at this stage is normal.
- "Too many wrong attempts": use **Brigade Hub > Unlock logins**.

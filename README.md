# Standby Dashboard

A landscape-first personal dashboard for an old iPhone: analog clock, month context, synchronized tasks, and quiet full-screen reminders. It works locally without setup and uses Firebase for live laptop-to-phone sync.

## What it does

- Numbered analog clock with digital time and date
- Swipeable Now, Tasks, and Month screens
- Different weekday accent color each day
- Per-device screen memory (one phone can show the clock while another shows tasks)
- Phone-friendly task checking; the editor is hidden on small screens
- Desktop task editing, deletion, and reordering
- One-time, daily, and weekly reminders
- Full-screen reminder with one short chime, dismiss, and five-minute snooze
- Installable PWA and cached static interface

## Run locally

This project uses Node 24.12 or newer.

```bash
npm install
npm run dev
```

Without Firebase settings, the app starts in local mode. Data then stays in that browser only.

## Enable sync

1. Create a project at [Firebase Console](https://console.firebase.google.com/).
2. Add a Web app under **Project settings → Your apps**.
3. Open **Authentication → Sign-in method** and enable **Email/Password**.
4. Open **Authentication → Users** and create one personal user. Use that same account on every device.
5. Create a **Realtime Database**. Its location can remain at the default.
6. Replace its rules with the contents of `database.rules.json`, then publish them. The rules only allow an authenticated user to access their own data.
7. Copy `.env.example` to `.env.local` and fill in the Web app values:

```dotenv
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_DATABASE_URL=...
VITE_FIREBASE_APP_ID=...
```

Restart `npm run dev`. The sign-in gate should appear.

Firebase Web configuration values identify the project; they are not secret credentials. Access is protected by Authentication and `database.rules.json`.

## Deploy to GitHub Pages

1. Create an empty GitHub repository and push this project to its `main` branch.
2. In the repository, open **Settings → Secrets and variables → Actions** and add these repository secrets:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_DATABASE_URL`
   - `VITE_FIREBASE_APP_ID`
3. Open **Settings → Pages** and choose **GitHub Actions** as the source.
4. Run the **Deploy to GitHub Pages** workflow, or push to `main`.

The Vite base path is derived from the GitHub repository name automatically.

## Set up the iPhones

1. Open the GitHub Pages URL in Safari.
2. Sign in with the Firebase user created above.
3. Tap **Share → Add to Home Screen**.
4. Launch Standby from the Home Screen and rotate to landscape.
5. Tap the page once after launch to allow the reminder chime.
6. Keep the site visible and use your existing Auto-Lock setting.

The iPhone 6 cannot reliably receive closed-site web notifications, so reminders intentionally trigger only while the dashboard is open. If the device or browser suspends the page, an exact-time reminder cannot run until JavaScript resumes.

## Commands

```bash
npm test       # scheduling and calendar tests
npm run build  # type-check and production bundle
npm run audit  # runtime dependency audit
```

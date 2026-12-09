# Taskly

Taskly is a Firebase-backed task and project management workspace with separate admin, manager, and user experiences. It includes issue tracking, project planning, sprint boards, reports, role management, notifications, and account settings.

## Screenshots

### Sign in

![Taskly sign-in screen](./docs/screenshots/login.png)

### Create an account

![Taskly sign-up screen](./docs/screenshots/signup.png)

### Reset password

![Taskly password recovery screen](./docs/screenshots/forgot-password.png)

## Features

- **Authentication:** public email/password sign-up, sign-in, and password reset with Firebase Authentication. New accounts start with the `user` role.
- **Admin:** manage user roles, groups, projects, view the audit log, and review the role/permission matrix.
- **Manager:** manage projects and project access, plan sprints, and work with backlogs, boards, timelines, and reports.
- **User:** view assigned and recent issues, project boards, filters, notifications, profile settings, and security options.
- **Issues:** create and update tasks, stories, bugs, and epics; track status, priority, assignee, due date, and comments.
- **Firestore security:** role-based and user-scoped access rules are in [`firestore.rules`](./firestore.rules).

The role/permission matrix is currently informational. Role changes are managed from the admin user-management screen.

## Requirements

- Node.js 20.19+ or 22.12+
- A Firebase project with Email/Password Authentication and Cloud Firestore enabled

## Run locally

1. Install dependencies:

   ```sh
   npm install
   ```

2. Copy `.env.example` to `.env.local` and fill in the Firebase web app configuration:

   ```sh
   # PowerShell
   Copy-Item .env.example .env.local
   ```

   Required variables: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, and `VITE_FIREBASE_APP_ID`. `VITE_FIREBASE_MEASUREMENT_ID` is optional.

3. Start the development server:

   ```sh
   npm run dev
   ```

4. Build for production:

   ```sh
   npm run build
   ```

## Firebase setup

1. In Firebase Console, enable **Authentication → Sign-in method → Email/Password**.
2. Create a Firestore database.
3. Deploy the included Firestore rules to your project:

   ```sh
   firebase deploy --only firestore:rules --project YOUR_FIREBASE_PROJECT_ID
   ```

4. Create your first account through the public sign-up page. In Firestore, open `users/{uid}` for that account and change `role` from `user` to `admin`. The account can then manage roles from the Taskly admin screen.
5. Add your local and production app domains under **Authentication → Settings → Authorized domains**.

Do not commit `.env.local` or real credentials. The Firebase web configuration is supplied locally through environment variables.

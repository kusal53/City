# ComplainKendra

Civic complaint app for residents to report ward issues, follow them to resolution and discuss them with neighbours and ward officers.

React + Vite + Tailwind on the front, PHP + MySQL on the back.

## Scope of this version

This is the first version, deliberately kept small. Residents sign in, file a complaint, browse everything reported in their ward, and talk it through in a comment thread.

**There is no map in this version.** You type the street, landmark or block instead of dropping a pin, and the report is filed against the ward on your profile. The typed address is what an officer works from.

Out of scope for now: deleting a report, rating a resolution, the help centre and the separate messages list.

## Setup

MySQL must be running on `localhost:3306`. Database settings live in `api/.env` (copy `api/.env.example` if it is missing).

```
npm install
npm run db:setup     # creates the complainkendra database, tables and starting data
```

When upgrading an existing database, do not run `db:setup` because it resets the data. Apply the new status-history table with `node scripts/php.js database/apply-report-status-history.php`; the operation only creates the table and leaves existing report data intact.

Signing up sends a code by email, so `api/.env` also needs an SMTP server. Any provider
works. For Gmail, turn on 2-Step Verification, create an App Password under Google
Account > Security > App passwords, and use that as `SMTP_PASS`:

```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=you@gmail.com
SMTP_PASS=your-app-password
SMTP_FROM=you@gmail.com
```

Port 465 connects over TLS from the start; any other port is upgraded with STARTTLS,
so the login is never sent in the clear. Without these settings sign-up stops with a
message saying so, because an account that cannot be confirmed is of no use to anyone.

## Run it

From the project root:

```
npm start            # API on :8000 and the app on http://localhost:5173, together
```

Or as two processes in separate terminals, if you want their output apart:

```
npm run api          # PHP API on http://127.0.0.1:8000
npm run dev          # app on http://localhost:5173
```

Both halves have to be up. With `npm run dev` alone every request fails, which shows
first on the signup form: the ward list stays empty and no account can be created.

Vite proxies `/api` to the PHP server, so the browser only ever talks to `localhost:5173`.

PHP does not need to be on your PATH. Both scripts go through `scripts/php.js`, which
checks PATH first and then the usual install folders (XAMPP, WAMP, Laragon).

## Demo account

```
rahul.sharma@email.com / citizen123
```

Every seeded neighbour and ward officer uses the same password. `npm run db:setup` resets everything back to this starting point.

## Structure

```
src/
  lib/storage.js     API client: auth, reports, comments, notifications, settings
  components/        Sidebar, ReportCard, CommentThread, Modal, RequireAuth
  pages/             resident screens and the ward officer workspace
api/
  index.php          front controller and route table
  router.php         entry point for the PHP built-in server
  lib/               config, PDO connection, request helpers, image uploads, SMTP
  routes/            auth, profile, reports, comments, notifications, settings
  uploads/           photos submitted through the app
database/
  schema.sql         tables, keys, indexes and constraints
  migrations/        additive SQL changes for existing databases
  setup.php          applies the schema and loads the starting data
```

## Project report sources

The report-ready documentation set, including the system models, detailed technical description, project analysis, and evaluation material, is in [docs/README.md](docs/README.md).

Routes are declared in `src/App.jsx`. Everything behind `RequireAuth` needs a session, and the PHP side checks the session again on every request.

## Signing up

Creating an account does not sign anyone in. The API stores the account with no
`email_verified_at`, mails a six-digit code and puts the browser on `/verify-email`.
Only the hash of the code is kept, it lasts ten minutes, five wrong guesses use it up
and a new one can be asked for once a minute.

Entering the right code is what activates the account, and the session is created at
that moment. `sign_in()` is the only place a session is made and it refuses an
unconfirmed account, so nothing behind `RequireAuth` can be reached until the address
is confirmed. Someone who closes the tab half way through picks the step up again by
signing in, which returns them to `/verify-email` with a fresh code.

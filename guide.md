# How ComplainKendra works

A plain-language walkthrough of the whole system: what each part does, where the data lives, and what happens step by step when someone uses the app.

---

## 1. The short version

ComplainKendra is a civic complaint app. A resident signs in, files a complaint about their ward (a pothole, no water, a broken street light), follows it while the ward office works on it, and talks to officers and neighbours in a comment thread.

There are three pieces to start: a MySQL database, a PHP API and the React app. `npm run db:setup` prepares the database once, then `npm run api` and `npm run dev` run side by side.

### What this first version does not do

**There is no map.** You type the location instead of dropping a pin. The `reports` table still needs coordinates, so a new report is stamped with its ward centre, but nothing in the app draws them. No Leaflet, no tiles, no geocoding.

Deleting a report, rating a resolution, the help centre and the separate messages list are out of scope. The starting data supplies complaints in all three states so every status renders.

---

## 2. The three layers

| Layer | Job | In this project |
|---|---|---|
| **Frontend** | What you see and click | React pages and components in `src/` |
| **Backend** | The rules. Checks passwords, validates data, decides who may do what | PHP in `api/` |
| **Database** | Long-term memory. Remembers things after you close the app | MySQL, database `complainkendra` |

The browser never talks to MySQL. It calls the PHP API over HTTP, the API runs SQL, and the answer comes back as JSON. That order matters: a rule enforced in the browser is a suggestion, a rule enforced in PHP is a rule.

Two files carry most of the weight:

- `src/lib/storage.js` is the only place the frontend talks to the network. **No page ever calls `fetch` directly.**
- `api/index.php` is the only way into the backend. Every request goes through its route table.

---

## 3. The map of the project

```
src/
  main.jsx              starts React
  App.jsx               the routes, and the session load that runs before anything renders
  index.css             Tailwind

  lib/
    storage.js          THE API CLIENT. Every request to the backend starts here.

  components/
    Sidebar.jsx         left menu on desktop, bottom bar on mobile
    RequireAuth.jsx     the bouncer: blocks pages if you are not signed in
    ReportCard.jsx      one complaint shown as a card
    CommentThread.jsx   the comments box
    Modal.jsx           the popup dialog box

  pages/                one file per screen

api/
  index.php             front controller: session, route table, error handling
  router.php            entry point for `php -S`, also serves uploaded photos
  .env                  database credentials (not committed)
  lib/
    config.php          reads .env
    db.php              the PDO connection and small query helpers
    http.php            sessions, JSON in and out, validation, require_auth()
    uploads.php         turns a submitted photo into a file on disk
    mailer.php          speaks SMTP, sends the verification email
  routes/
    auth.php            sign up, email verification, sign in, two-factor, passwords
    profile.php         wards, profile edit, account deletion
    reports.php         list, filter, read, create, upvote
    comments.php        thread for one report, posting, upvotes
    notifications.php   create event alerts, email delivery, list, live updates, mark read, clear
    settings.php        per-user notification preferences
  uploads/              photos submitted through the app

database/
  schema.sql            tables, keys, indexes, constraints
  setup.php             applies the schema and loads the starting data
```

---

## 4. Where the data actually lives

Ten tables in MySQL. The shape follows the screens.

| Table | Holds |
|---|---|
| `wards` | the wards you can belong to, each with a centre latitude and longitude |
| `users` | accounts, hashed passwords, role (resident or authority), ward |
| `user_settings` | one row per user: the notification toggles |
| `email_verifications` | the pending sign-up code for an account, stored as a hash |
| `reports` | every complaint, its status and its address |
| `report_photos` | the photos on a report |
| `report_upvotes` | one row per person per report |
| `comments` | every comment, replies point at their parent |
| `comment_upvotes` | one row per person per comment |
| `notifications` | your alerts |

Three ideas run through the whole design:

- **Rows point at each other by id.** A comment stores `report_id`, a reply stores `parent_comment_id`, a report stores `user_id` and `ward_id`. Those are real foreign keys, so MySQL refuses to store a comment on a report that does not exist.
- **Counts are counted, not stored.** `upvotes` is `COUNT(*)` over `report_upvotes`, not a number someone could nudge. That is why one person can only ever count once: the primary key is `(report_id, user_id)`.
- **Deleting cascades.** Delete an account and its reports, photos, upvotes, comments and notifications go with it. The database does this itself, no cleanup code required.

You can see all of it in MySQL Workbench: connect to `localhost:3306` as root and open the `complainkendra` schema.

---

## 5. The engine room

### The frontend half: `src/lib/storage.js`

Everything is built on one small function:

```js
async function request(path, { method = "GET", body } = {}) {
  const response = await fetch("/api" + path, { ... , credentials: "same-origin" });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message);
  return data;
}
```

`credentials: "same-origin"` is what carries the session cookie. If the response is not OK, the message the PHP side wrote is thrown as an error, and the page catches it and shows red text. That single rule is why error handling looks the same on every screen.

On top of it sit the functions the screens call, grouped by subject:

- **Auth**: `loadSession`, `signIn`, `verifyPin`, `signUp`, `verifyEmail`, `resendCode`, `signOut`, `resetPassword`, `changePassword`, `setTwoFactorPin`, `getUser`, `getPendingEmail`
- **Profile**: `updateUser`, `deleteAccount`, `getWards`
- **Reports**: `getReports`, `getReportsPage`, `getReport`, resident and authority stats, status history, `addReport`, `toggleReportUpvote`, `updateReportStatus`
- **Comments**: `getComments`, `addComment`, `toggleCommentUpvote`
- **Notifications**: `getNotifications`, `markNotificationsRead`, `clearNotifications`
- **Settings**: `getSettings`, `saveSettings`
- **Odds and ends**: `readImageFile`, `timeAgo`, `formatDate`, `initials`

`getUser()` and `getSettings()` are the two that are not async. They read a copy held in the module, filled in once by `loadSession()` when the app starts, and refreshed whenever you change your profile or preferences. That keeps every page able to ask "who am I" without waiting.

### The backend half: `api/index.php`

The route table is the whole backend in one screen:

```php
'GET /reports'              => 'reports_index',
'POST /reports'             => 'reports_store',
'GET /reports/{id}'         => 'reports_show',
'POST /reports/{id}/upvote' => 'reports_upvote',
```

A request comes in, the path is matched, the function runs, `json_response(...)` writes the answer. Anything that goes wrong calls `fail("message", 422)`, which throws; `index.php` catches it and turns it into a JSON error with the right status code. Nothing else has to think about error formatting.

Every query is a prepared statement:

```php
fetch_one('SELECT id, password_hash FROM users WHERE email = ?', [$email]);
```

Values never get pasted into SQL, so there is nothing for an injection attempt to hook into.

---

## 5b. How creating an account works

Signing up does not let you in. It creates the account switched off and proves you own the address before switching it on.

1. `Signup.jsx` checks the form, then posts to `/api/auth/signup`.
2. PHP validates everything again, writes the account with `email_verified_at` empty, picks a six-digit code with `random_int` (the generator meant for security, not `rand`), and emails it through `lib/mailer.php`.
3. Only the bcrypt hash of the code is stored, the same treatment a password gets. Nobody can read the code back out of the database, and checking it uses `password_verify`.
4. The account and the code are written in one transaction. If the mail server will not take the message the whole sign-up is rolled back, so a sign-up that could not be delivered never leaves an account nobody can reach.
5. No session is created. The browser is put on `/verify-email` with nothing but a cookie, and the account id the code belongs to stays in PHP's session where the browser cannot touch it.
6. `VerifyEmail.jsx` posts the code to `/api/auth/verify-email`. On a match PHP stamps `email_verified_at`, deletes the code so it cannot be used twice, and signs you in. That single moment is the whole activation step.

The limits that make it safe to leave open to the internet:

| Rule | Value | Why |
|---|---|---|
| Code lifetime | 10 minutes | a code lifted from an old email is worthless |
| Wrong guesses | 5 per code | 6 digits is a million combinations, and 5 tries makes guessing hopeless |
| Time between codes | 60 seconds | nobody can use the app to flood a stranger's inbox |
| Codes per window | 5 | the count restarts once the current code expires, so nobody is locked out for good |

**The lock is in one place.** `sign_in()` is the only function that creates a session, and it refuses an account whose address is unconfirmed. Everything behind `require_auth()` needs a session, so there is no path to a protected route that skips this check, whatever the browser is told to do.

---

## 6. How signing in works

1. You type an email and password in `Login.jsx` and press Sign In.
2. The page calls `signIn(email, password, remember)`, which posts to `/api/auth/login`.
3. PHP looks the account up by email and checks the password with `password_verify`. The database stores a bcrypt hash, never the password itself, so nobody can read it back out, including whoever runs the server.
4. If the address on the account was never confirmed, the response is `{ verification_required: true }`, a fresh code goes out by email and the page moves to `/verify-email`. This is how a sign-up that was abandoned half way gets picked up again.
5. If the account has a PIN, the response is `{ two_factor_required: true }` and nothing else. The PIN itself never leaves the server. PHP remembers which account is half way in, the page swaps to the PIN screen, and `/api/auth/verify-pin` finishes the job.
6. On success PHP starts a session, gives it a fresh id, and sets a cookie. The response carries your profile and settings, which the frontend caches.

**"Remember me" is a real switch.** Ticked, the session cookie is given a thirty day expiry and survives closing the browser. Unticked, it is a browser-session cookie and disappears with the tab.

Notice what the browser is given: a cookie with a session id, and a copy of your profile for display. Not your password, not your PIN, and no way to pretend to be someone else, because the id that matters is the one PHP holds in the session.

### Who is allowed where

There are two locks, and you need both.

`App.jsx` waits for `loadSession()` before it renders anything, then wraps every private route in the bouncer:

```jsx
<Route path="/dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
```

That is the front door, and it only decides what to draw. The lock that counts is on the server: every route handler starts with `require_auth()`, which throws a 401 if there is no session. Typing a URL, editing the page in devtools or calling the API with curl all hit the same check.

On top of that the handlers check the record exists before they touch it, and answer with the status code that says why:

```php
if (!$report) fail('This report is no longer available.', 404);
if (!$comment) fail('That comment is no longer there.', 404);
```

Public: `/login`, `/signup`, `/verify-email`, `/forgotPassword`. `/` sends you to the dashboard, the code screen or the sign in screen, depending on what the session load found. Everything else needs a session.

---

## 7. Following one complaint from start to finish

**Filing it** (`NewReport.jsx`)

1. You pick a category, type a title and description, attach up to four photos, and type where the issue is.
2. There is no map on this screen. The address box is prefilled with the area and ward from your profile, and you edit it to the street, landmark or block.
3. You press Submit. The page checks its rules first, then `addReport(...)` posts to `/api/reports`.
4. PHP checks the same rules again, looks up your ward, works out the next ticket number inside a transaction so two people filing at once cannot collide, writes the report at the ward's centre coordinates, saves each photo to `api/uploads/`, and adds your "CK-1078 submitted" notification. If anything fails half way the transaction rolls back and the photos are removed.
5. The page sends you to `/comment/<new id>` to see your report live.

> Because there is no pin to drop, every report in a ward shares that ward's coordinates. Nothing reads them today; they are kept so the columns stay valid and a map could come back later without a migration.

**Watching it** (`Dashboard.jsx`, `MyIssues.jsx`)

The counters come from one query:

```sql
SELECT SUM(status = 'pending'), SUM(status = 'in_progress'), SUM(status = 'resolved')
FROM reports WHERE user_id = ?
```

Search and the status and category filters are part of the SQL too, not a filter applied to a list in the browser, so the dashboard stays quick no matter how many reports the ward has. Status shows as a coloured pill on each card: amber for pending, blue for in progress, green for resolved.

**Discussing it** (`Comment.jsx` + `CommentThread.jsx`)

- The page loads the report and its comments, then hands them to `CommentThread`.
- Posting calls `addComment(...)`, which returns the whole thread again, so the screen never has to guess what the server did.
- The "Official Response" badge is not decoration. It comes from `users.role`, and the department under the name is `users.organisation`.
- Replies work by storing `parent_comment_id`. Upvotes are rows in `comment_upvotes`.
- If you comment on someone else's report, PHP writes them a notification in the same request.

**Closing it**

A resolved report shows the summary the ward office wrote and who signed it off, under the description on the detail page.

Ward authorities have a dedicated Officer Queue. It summarizes the current ward's pending, in-progress, and resolved reports; supports category and text filters with server-side paging; and exposes status controls on each case. Only an authority assigned to that report's ward can change its state. Resolving requires a short completion note. Each new report and later status change is recorded in `report_status_history`, shown on the discussion page, and committed in the same database transaction as its notifications. Historical reports that predate status tracking are not backfilled.

The report detail and discussion APIs permit access to the report owner and signed-in users in the report's ward. Upvotes and comments follow that same access rule. Report creation generates an in-app receipt for the resident and an in-app queue alert for ward authorities. Issue email continues to go only to the verified registered address of the report owner when email updates are enabled.

---

## 8. How the screen stays in step with the data

**Inside one page.** Load in an effect, write, then use what the write returned:

```js
useEffect(() => {
  getReports({ scope: "ward", status, category, q: query }).then(setReports);
}, [status, category, query]);

async function handleUpvote(id) {
  const result = await toggleReportUpvote(id);          // { upvoted, upvotes }
  setReports((prev) => prev.map((r) => (r.id === id ? { ...r, ...result } : r)));
}
```

The screen never guesses what the data became. It uses the server's answer.

**Across pages.** The sidebar shows your initials but is not the page you are editing, so `storage.js` announces every change:

```js
window.dispatchEvent(new Event("ck-change"));
```

and the sidebar listens. Change your name on the Profile page and the sidebar updates on the spot.

---

## 9. Rules, validation and errors

Three checkpoints, in order:

1. **In the input itself.** `maxLength`, `type="email"`, a PIN box that strips out anything that is not a digit.
2. **In the page, before sending.** Plain `if` checks that show a message and stop.
3. **In PHP, which is the one that counts.** The same rules again, plus the ones a browser cannot be trusted with:

   ```php
   if (mb_strlen($title) < 6) fail('The title is too short to be useful to an officer.', 422);
   if (fetch_value('SELECT id FROM users WHERE email = ?', [$email])) fail('An account with this email already exists.', 409);
   ```

   And under those, the database itself: unique emails, unique ticket numbers, coordinates in range, foreign keys that must point at something real.

Errors surface the same way everywhere. PHP answers `{ "message": "..." }`, `request()` throws it, the page catches it and shows small red text next to what failed. Nothing is saved when a check fails, and nothing fails silently.

Empty states matter too. Every list has a real message when it has nothing to show, each with a button that takes you somewhere useful.

---

## 10. Photos

1. `readImageFile()` shrinks the picture in the browser so its longest side is at most 900 pixels (300 for profile photos) and turns it into a compressed JPEG.
2. That is posted to PHP, which checks it really is an image, checks the size, and writes it to `api/uploads/` under a random name.
3. The database stores the path, for example `/api/uploads/7f22ff...png`, and the report carries a list of those paths.

Replacing your profile photo deletes the old file. Deleting your account deletes every file that hung off it. Camera and gallery are two hidden file inputs; the camera one adds `capture="environment"`, which opens the rear camera on a phone.

---

## 11. Notifications and settings

New report, comment/reply and status-change events write notification rows in the same database transaction as the action. Ward officers for the report's ward get new-report alerts; the report owner and reply recipient get comment alerts; report followers get status changes. An actor is not sent their own event.

The app checks the authenticated `/notifications/updates` endpoint every five seconds while visible and every fifteen seconds in a background tab. It updates the notification list and sidebar count and shows an in-app toast. If browser permission is granted and browser alerts are enabled, a background tab also raises an operating-system notification. The app must remain open for browser alerts; this version does not use a service worker or deliver push when the browser is closed.

Email updates are enabled by default per account and can be turned off in Settings. For issue events, the PHP API looks up the report creator through `reports.user_id` and sends creation, status, and other users' comment/reply emails only to that creator's registered, verified email address. The email includes the ticket and report details; status messages include the new status or resolution note, and comment messages include the new comment text. Ward officers and other report followers still get their in-app alerts, but do not receive report emails. These messages use the SMTP settings in `api/.env`. Sending happens after the database commit, and a mail failure is logged without undoing the report, comment, or status change. Existing installations can apply `database/migrations/2026-09-30-enable-email-updates.sql` once; a fresh `npm run db:setup` uses the new default. The account screen labels SMS as unavailable because no SMS provider is configured.

- **Browser notifications** use the browser's permission prompt and the `push_notifications` setting.
- **Email updates** use the `email_updates` setting in `user_settings`.
- **SMS** is not available until an SMS provider is added.
- **Change password** asks for your current one, and PHP verifies it before allowing a new one.
- **Two-factor** stores a hash of your PIN, never the PIN.
- **Default ward** changes which ward a resident sees and which ward their new report is filed against. An authority's assigned ward is fixed through self-service profile settings.

Deleting your account, from the Profile screen, removes the row, and MySQL removes everything that hangs off it.

---

## 12. Screens and URLs

| URL | Screen | Signed in? |
|---|---|---|
| `/` | Straight on to login or dashboard | no |
| `/login` `/signup` `/verify-email` `/forgotPassword` | Getting in | no |
| `/dashboard` | Counters, search, filters, quick report and the ward feed | yes |
| `/my-issues` | Your complaints, filterable by status | yes |
| `/newReport` | File a complaint | yes |
| `/comment/:id` | One complaint and its comment thread | yes |
| `/notifications` | Your alerts | yes |
| `/profile` | Edit your details, delete your account | yes |
| `/accountSetting` | Notification preferences and security | yes |
| anything else | Sent to the dashboard | |

---

## 13. Desktop, tablet and mobile

One `Sidebar.jsx` produces both navigations: the tall left rail above 768px, the fixed bottom bar below it with New Issue as the raised violet circle. Pages add `pb-24 md:pb-6` so the last card is never hidden behind that bar. Grids collapse from four or six columns down to two, and long text truncates rather than pushing the page sideways. Every page has been checked at 390px wide with no sideways scrolling.

---

## 14. Quick reference

**Run it**

```bash
npm install
npm run db:setup   # create and fill the database
npm run api        # PHP API on :8000
npm run dev        # app on :5173
npm run build      # production build
npm run lint       # check the code
```

**Sign in:** rahul.sharma@email.com / citizen123

**Reset everything:** `npm run db:setup` again. It drops the tables and rebuilds them.

**Inspect the data:** MySQL Workbench, `localhost:3306`, schema `complainkendra`.

**If you are adding a feature, in order:**

1. Add the table or column in `database/schema.sql` if the feature needs to remember something new.
2. Add the handler in the right `api/routes/*.php` file and register it in the route table in `api/index.php`. Validation and permission checks go here, never only in a page.
3. Add the function to `src/lib/storage.js`. Pages never call `fetch` themselves.
4. Build the screen in `src/pages/`, reusing `Sidebar`, `ReportCard`, `Modal` and `CommentThread` where they fit.
5. Register the route in `src/App.jsx`, wrapped in `RequireAuth` if it is private.

# System technical description

This chapter describes the implemented architecture, code organization, database, API, security boundaries, and notification pipeline. It is intended as source material for the report's technical design and implementation chapters. Paths are relative to the Smart-city project root unless otherwise stated.

## 1. Repository structure and responsibilities

```text
src/
  main.jsx                         Browser entry point
  App.jsx                          Client routes, session initialization, notification polling
  index.css                        Global Tailwind styling
  lib/storage.js                   Central API client, session/settings cache, data helpers
  components/
    ApiOffline.jsx                 API availability message
    CommentThread.jsx              Report discussion and reply presentation
    LiveNotificationToast.jsx      Toast for newly polled notification
    Modal.jsx                      Reusable dialog
    ReportCard.jsx                 Report summary card
    RequireAuth.jsx                Client-side authenticated-route guard
    Sidebar.jsx                    Navigation and unread indicator
    StatusControl.jsx              Ward-authority status controls
  pages/
    Signup.jsx, VerifyEmail.jsx    Registration and email confirmation
    Login.jsx, ForgotPassword.jsx  Authentication and recovery screens
    Dashboard.jsx                  Ward report feed and summary
    MyIssues.jsx                   Personal report listing
    NewReport.jsx                  Report creation form
    Comment.jsx                    Report detail/discussion and officer controls
    Notifications.jsx              Notification list/read/clear interface
    Profile.jsx                    User profile editing
    AccountSettings.jsx            Notification/privacy/security settings

api/
  index.php                        API route table, session start, exception mapping
  router.php                       PHP built-in server entry; serves local uploaded images
  lib/config.php                   Reads api/.env without publishing it to the client
  lib/db.php                       PDO/MySQL connection and query helpers
  lib/http.php                     Sessions, JSON, validation, common authorization helpers
  lib/uploads.php                  Image validation/storage/deletion helpers
  lib/mailer.php                   SMTP handshake, TLS, message formatting and send errors
  routes/auth.php                  Registration, verification, login and password/PIN flows
  routes/profile.php               Ward list, profile update and account removal
  routes/reports.php               Report list/detail/create/upvote/status change
  routes/comments.php              Comment list/create and comment upvote
  routes/notifications.php         Recipient rules, notification persistence, email, reads/deltas
  routes/settings.php              Per-account notification setting reads/writes
  uploads/                         Image file storage location

database/
  schema.sql                       Tables, keys, indexes, constraints and seed schema
  setup.php                        Database reset/setup and development seed data
  migrations/                      Incremental SQL changes; includes email preference migration

scripts/
  start.js                         Starts local PHP API and Vite processes together
  php.js                           Locates PHP runtime for scripts
```

`README.md` and `guide.md` are useful internal overviews. `package.json` exposes local start/dev/API/database setup and frontend build/lint scripts. `vite.config.js` proxies `/api` to the PHP server in development. The database setup script is destructive to the local `complainkendra` schema because `schema.sql` drops and recreates its tables; it must not be treated as a production migration.

## 2. How a request is handled

1. A page calls a named function in `src/lib/storage.js`; pages do not need to construct backend URLs or handle low-level session credentials themselves.
2. The shared request helper calls `/api...` with same-origin credentials and JSON data. It parses the response and turns a non-success response message into a JavaScript error.
3. Vite forwards `/api` to PHP during development. `api/router.php` routes API paths to `api/index.php` and serves image paths from `api/uploads/`.
4. The front controller starts the PHP session, strips `/api`, matches method and path to a handler, invokes it, and converts expected `ApiError` or unexpected exceptions to JSON responses.
5. Route handlers obtain the caller from the server-side session, validate submitted values, apply role/ward checks, and use the PDO helpers in `api/lib/db.php`.
6. The browser updates from the server response. Shared changes use a `ck-change` browser event; new notification deltas use `ck-notifications`.

The React route guard improves navigation but does not replace the API session and authorization checks. All data access decisions that affect confidentiality or state belong on the server.

## 3. Source-writing patterns visible in the project

- **One subject per module.** Auth, profile, reports, comments, notifications, and settings have separate route files.
- **Central route registration.** `api/index.php` maps an HTTP method/path pair to one handler. The route table is the public API inventory.
- **Central frontend transport.** `storage.js` groups API calls and handles credentials/errors, while pages focus on screen state and user actions.
- **Server-side revalidation.** The client may catch missing input early, but PHP repeats length, enum, authentication, existence, role, and ward checks.
- **Prepared SQL.** Values pass as PDO parameters through `query`, `fetch_one`, `fetch_all`, or `fetch_value`. The few generated SQL fragments should be inspected to ensure user data cannot become an identifier or raw clause.
- **Relational constraints.** Unique keys, foreign keys, composite vote keys, enum columns, and coordinate checks encode important invariants below the API.
- **Transactions around related writes.** Report + photos + in-app events, status + event rows, and comment + report timestamp + event rows are committed together.
- **External mail after commit.** The core user action remains saved if a later notification email fails. Email exceptions are logged per recipient.
- **UI is driven by responses.** Forms display returned records/counts and user-facing errors rather than assuming the server accepted a change.
- **Development seeds support demonstration.** `database/setup.php` seeds multiple wards, residents, authorities, sample reports, comments, votes, and notifications. Seed records are not production data.

## 4. Database dictionary

The authoritative definition is `database/schema.sql`. The following summary keeps the logical purpose and key constraints visible in the report.

| Table | Principal fields and allowed values | Keys / relationships | Purpose and notes |
|---|---|---|---|
| `wards` | `id`, `name`, `city`, `center_lat`, `center_lng` | Primary key `id`; unique ward `name` | Ward catalogue. Report creation looks up the user's ward and uses its centre coordinates as current placeholder coordinates. |
| `users` | `id`, names, unique `email`, `password_hash`, mobile, `role` (`resident`/`authority`), optional `organisation`, bio, area, city, `ward_id`, avatar path, optional PIN hash, verification/password timestamps, created/updated timestamps | Primary key `id`; unique email; ward foreign key with delete restricted | Account, identity, role, ward and authentication metadata. Role is not a separate permission table. |
| `user_settings` | `user_id`, `push_notifications` default true, `email_updates` default true, `sms_alerts` default false, updated timestamp | `user_id` is primary and user foreign key with cascade | One row of channel preferences per user. Browser preference controls browser alerts; email preference controls mail; SMS dispatch is absent. |
| `email_verifications` | `user_id`, `code_hash`, `expires_at`, `attempts`, `sends`, `sent_at`, `created_at` | One row per user; foreign key cascades | Active sign-up confirmation challenge. Stores a hash, not code digits. Row is deleted after confirmation. |
| `reports` | `id`, unique `ticket_id`, author and ward IDs, category (`road`, `water`, `power`, `waste`, `lighting`, `others`), title (80), description (500), location (200), lat/lng, status (`pending`, `in_progress`, `resolved`), optional resolution summary (200), resolver label, resolved time, timestamps | Primary key; unique ticket; FKs to users and wards; index by ward/date, status, category; coordinate checks | Main issue record. Stores current state; historical transitions are stored separately. |
| `report_status_history` | `id`, `report_id`, nullable `from_status`, `to_status`, optional resolution summary, nullable `actor_user_id`, `created_at` | FKs to report (cascade) and actor (set null); indexed by report/time | Append-only record of initial submission and subsequent state transitions. Existing reports are not backfilled. |
| `report_photos` | `id`, `report_id`, image `url`, `position`, `created_at` | Report foreign key cascades; indexed by report and position | One row for each attached image. Actual file is stored under the server upload directory. |
| `report_upvotes` | `report_id`, `user_id`, `created_at` | Composite primary key `(report_id, user_id)`; both foreign keys cascade | Prevents one person voting repeatedly on the same report. Count is calculated from rows. |
| `comments` | `id`, `report_id`, nullable `parent_comment_id`, `user_id`, body (1,000), created timestamp | FKs to report, parent comment, author; indexes on report/time, parent, author | Top-level message or reply. No edit/delete comment endpoint appears in the route table. |
| `comment_upvotes` | `comment_id`, `user_id`, `created_at` | Composite primary key `(comment_id, user_id)`; both FKs cascade | Prevents duplicate comment votes. Count is derived. |
| `notifications` | `id`, `user_id`, `type` (`status`, `comment`, `report`), nullable actor and report IDs, title (160), body (400), read flag, created timestamp | FKs to recipient (cascade), report (cascade), actor (set null); index recipient/time and report | In-app event record and unread/read state. It does not track email-delivery attempts, channel, or error. |

### Important relational behaviors

- Deleting a user cascades through several user-owned records; deleting a ward is restricted while users/reports refer to it.
- Deleting a report cascades to photos, votes, comments, and notifications that refer to it.
- Deleting a comment cascades to replies and comment votes under the schema.
- A notification's `actor_id` becomes null if the actor is deleted, preserving the recipient's event row unless another cascading relation removes it.
- The report row holds the current status and resolution details; each new report and subsequent status transition is also recorded in `report_status_history`. Older reports created before the migration are not backfilled.

## 5. API route catalogue

All routes are prefixed by `/api`. Private routes depend on the server session unless specifically noted. Error response shape is generally `{ "message": "..." }`.

| Method and path | Handler / use | Authorization notes |
|---|---|---|
| `GET /auth/me` | Load current session/account | Session may be absent; used to initialize the client. |
| `POST /auth/signup` | Create pending account and send verification code | Validates account input; no active session until verification. |
| `POST /auth/login` | Validate password and begin sign-in flow | Unverified accounts resume email confirmation; optional PIN can be required. |
| `POST /auth/verify-pin` | Complete optional PIN challenge | Uses pending server-side authentication state. |
| `POST /auth/verify-email` | Verify code and activate account | Uses pending verification session and attempt/expiry rules. |
| `POST /auth/resend-code` | Resend verification code | Resend cooldown and send-count rules apply. |
| `POST /auth/logout` | Clear current session | Current account/session. |
| `POST /auth/forgot-password` | Start password recovery | Sends a recovery message subject to mail configuration. |
| `POST /auth/change-password` | Change password | Authenticated account. |
| `POST /auth/two-factor` | Configure/disable the optional PIN | Authenticated account. |
| `GET /wards` | Return ward options | No session requirement is visible in the handler. |
| `PUT /profile` | Update name, mobile, area, bio, ward, avatar | Authenticated account; residents may change ward; authority accounts cannot self-reassign. |
| `DELETE /profile` | Delete own account and associated files | Authenticated account; clears session. |
| `GET /reports` | List reports with ward/mine scope, filters, search, limit, offset, and matching total | Authenticated; the API scopes by session user. |
| `GET /reports/stats` | Return personal status counts and ward total | Authenticated. |
| `GET /reports/authority-stats` | Return ward-wide status counts and new reports from the last 24 hours | Authenticated ward authority only. |
| `POST /reports` | Create report, photos, initial notification, email attempt | Authenticated; report ward comes from current account. |
| `GET /reports/{id}` | Return report detail | Authenticated. |
| `GET /reports/{id}/history` | Return newest-first status events | Report owner or account in that report's ward. |
| `POST /reports/{id}/upvote` | Toggle report vote | Authenticated. |
| `POST /reports/{id}/status` | Change status and notify followers | Authenticated authority in the same ward; resolution summary required on resolve. |
| `GET /reports/{id}/comments` | Return report thread | Authenticated; report must exist. |
| `POST /reports/{id}/comments` | Add comment/reply and notify relevant people | Authenticated; parent reply must belong to same report. |
| `POST /comments/{id}/upvote` | Toggle comment vote | Authenticated. |
| `GET /notifications` | Return up to 200 user's notifications and unread count | Authenticated and recipient-scoped. |
| `GET /notifications/unread` | Return unread count | Authenticated. |
| `GET /notifications/updates?after={id}` | Return up to 100 new rows, unread count, and cursor | Authenticated; cursor must be numeric; result is current user's only. |
| `POST /notifications/read` | Mark all current user's rows read | Authenticated and recipient-scoped. |
| `POST /notifications/{id}/read` | Mark one current user's row read | Authenticated and recipient-scoped. |
| `DELETE /notifications/{id}` | Delete one current user's notification | Authenticated and recipient-scoped. |
| `DELETE /notifications` | Clear current user's notification rows | Authenticated and recipient-scoped. |
| `GET /settings` | Return current user's settings | Authenticated. |
| `PUT /settings` | Update one or more channel preferences | Authenticated; accepts boolean/0/1 forms only. |

## 6. Notification implementation details

### Persistent event creation

`api/routes/notifications.php` is the single event writer. Its `notify` helper rejects an empty recipient and normally suppresses self-notification, truncates title/body to schema limits, and inserts a notification row. Report creation deliberately writes a system-attributed receipt to the reporter, then alerts authorities in the ward. `notify_many` de-duplicates a set of recipient IDs. `report_followers` combines the report author, commenters, and report upvoters using `UNION`, then limits recipients to people who still have report access and excludes the actor. `ward_officers` selects authority accounts whose `ward_id` matches the report.

### Recipient rules

- **New report:** author gets a ticket receipt in-app; each authority in that ward gets a new-report in-app alert. Email is sent only to the creator's registered account address.
- **Status change:** report owner, commenters, and report upvoters receive an in-app status alert, excluding the acting authority. Email is sent only to the report creator's registered account address.
- **Comment:** report owner gets an in-app alert unless they are the actor. For a reply, the parent comment's author also receives an in-app reply alert. Email is sent only to the report creator when someone else comments or replies, and it includes the comment text.
- **Votes:** no notification event is generated.

### Live delivery behavior

`notifications_updates()` initializes a cursor at the user's current maximum notification ID when no `after` value is given; subsequent requests retrieve IDs greater than that value. The client checks every five seconds while visible and no more frequently than every fifteen seconds while hidden. Newly received items update the toast/event feed and unread badges. When the app is hidden, a desktop browser notification may be raised if the setting is enabled and browser permission is granted. If the app is closed, this JavaScript does not execute.

### Email behavior and operational caveat

All issue-event email recipients are resolved at the final send boundary from the report creator relationship (`reports.user_id` joined to `users.email`); the resolved account ID must match the saved report owner. No address supplied by the browser or an unrelated caller is used as the destination. Ward authorities and other report followers retain their in-app notifications but do not receive report-related emails. The creator's address must be verified and `email_updates` enabled. Email is sent after the data transaction commits. If SMTP is absent, the mail function returns without sending; if a send throws, the failure is logged and caught. This protects report persistence from mail outages, but the API's success response is not a delivery receipt and there is currently no queue, retry, bounce tracking, or delivery audit row.

The email preferences migration `database/migrations/2026-09-30-enable-email-updates.sql` changes the default to enabled and turns on email updates for existing rows when applied. It should be part of the documented database migration history, not silently substituted by a fresh schema reset. Confirm migration state in each environment.

## 7. Review findings: strengths, limits, and priorities

### Sound foundations in the current implementation

- Browser and backend responsibilities are clearly separated.
- The API centralizes route handling and JSON error behavior.
- Account identity comes from a PHP session. Password/PIN/code values use hashing where stored.
- Status changes enforce authority role and same-ward scope in PHP.
- Related report/comment/status data and in-app event rows are written together transactionally.
- Prepared SQL and database keys/foreign keys protect many input and relationship invariants.
- Email is attempted after commit, so SMTP trouble does not erase a valid civic report or status update.
- Email templates escape user-controlled display content, and SMTP authentication is attempted after TLS setup according to the configured port path.

### Gaps to resolve for a dependable operational service

| Priority | Gap | Why it matters | Direction |
|---|---|---|---|
| High | Synchronous best-effort mail with no delivery state/retry | The user may see a created report while the required email failed; many followers can lengthen one API request. | Use a transactional outbox and worker, idempotent event keys, retry/backoff, terminal-failure status, and a restricted operations view. |
| High | Status transitions are recorded, but assignments and other officer actions are not | The report timeline cannot explain ownership changes or internal operational decisions that are not status changes. | Extend the append-only event model only after assignment and internal-action rules are defined. |
| High | No app-level request throttling visible for general sign-in/report/comment routes | Public endpoints can be abused; verification resend has specific limits but that does not protect every action. | Add rate limits and abuse review at the API/reverse proxy, with privacy-conscious logs. |
| High | CSRF defense is not visible in the reviewed request/session flow | Cookie-authenticated state-changing endpoints should be reviewed for cross-site request protection before public deployment. | Add and validate a CSRF token or a reviewed same-site/request-origin strategy; include direct security tests. |
| Medium | One `email_updates` switch covers several event classes | A user cannot choose status email while muting comment email, or vice versa. | Add separate event/channel preferences only if product policy needs them; default and consent wording must be clear. |
| Medium | `sms_alerts` exists without SMS dispatch | A saved “on” value could imply behavior that does not happen. | Hide/disable the control or implement an explicitly consented SMS provider and delivery status. |
| Medium | Map coordinates are ward centres, not issue positions | Spatial queries or map display would be inaccurate. | Keep map functions out of claims until coordinates come from validated user/GPS selection and ward boundary checks. |
| Medium | Current state can jump between any valid statuses | The interface is flexible, but formal operational policy and timeline are not enforced. | Decide transition policy; validate it server-side and record every transition. |
| Medium | Notification endpoints return at most 200 list items and 100 deltas | Older history can disappear from the client list as volume grows; a large delta may require another poll. | Add pagination and a robust cursor/retention policy. |
| Medium | Notification/mail errors have only server-log visibility | Staff cannot easily distinguish email preference/configuration problems from a mail outage. | Add redacted health checks, event/delivery metrics, and an operations report. Never show credentials. |
| Medium | No city-wide admin management for authority accounts, departments, or categories | The Officer Queue is ward-scoped; a production operator still needs safe provisioning and ownership maintenance across wards. | Add a restricted admin workflow or a controlled external onboarding procedure. |
| Low / verify | No dedicated automated test suite is present in the package scripts/file inventory | Regression protection for permission and recipient rules is not represented in source. | Add isolated unit/API tests for high-risk invariants and run them in CI. |

The CSRF, throttling, and deployment observations are review items based on the inspected repository, not proof of an exploitable production service. Recheck after any middleware or hosting layer is included.

## 8. Configuration and safe operational notes

- `api/lib/config.php` reads `api/.env` server-side. Do not commit or reproduce secrets from this file.
- Database configuration uses host, port, name, user, and password values. The default database name in the code is `complainkendra`.
- SMTP configuration uses a host, port, optional username/password, and sender address/name. `APP_URL` is used to build report links in email.
- The SMTP implementation uses port 465 as implicit TLS; other configured ports take the STARTTLS path before authentication.
- For local development both PHP API and Vite must run; Vite by itself cannot serve database/API operations.
- `npm run db:setup` executes destructive schema creation and sample seeding; do not run it against a database containing real user data.


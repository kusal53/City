# Project evaluation, verification and future work

## Purpose of this chapter

This chapter evaluates the implemented ComplainKendra system against its stated objectives, records the verification evidence already available, and separates source-code inspection from runtime testing. It is written as material for the implementation, testing, conclusion, and recommendations chapters of the final report.

## 4.1 Evaluation basis

The evaluation is based on the source tree under src/, the PHP API under api/, the MySQL schema and migrations under database/, the package scripts, and the audit record retained in the earlier project notes. Source inspection can establish which paths and rules are implemented. It cannot prove that a browser workflow succeeds in the target environment, that an email reaches an inbox, or that a municipality uses the workflow.

The package manifest provides build and lint commands but does not define a dedicated automated application-test command. Browser acceptance, full SMTP inbox delivery, cross-account security behavior, and production operations require separate evidence. No fresh runtime or email test was carried out while preparing this documentation set.

## 4.2 Verification record available in the project

The previous audit notes record the following checks on 30 September 2026. These are carried forward as recorded evidence; they were not rerun for this documentation revision.

| Verification activity | Recorded result | What the result establishes |
|---|---|---|
| npm run lint | Passed in the earlier audit record | The static checker reported no findings at that recorded revision |
| npm run build | Passed in the earlier audit record | Vite produced a frontend build at that recorded revision |
| PHP syntax checks | Passed in the earlier audit record | Checked PHP files parsed at that time |
| Report-status-history migration | Applied in the earlier audit record | The local database had the additive history table; existing report data was not backfilled |
| Resident and authority end-to-end browser workflows | Not run in the recorded audit | Successful screen-to-API behavior has not been evidenced by that audit |
| SMTP message delivered to a controlled inbox | Not run in the recorded audit | SMTP inbox delivery and recipient correctness have not been demonstrated by that audit |

Build and syntax checks are useful evidence of code consistency, but they are not substitutes for feature verification. SMTP server acceptance is also different from inbox delivery: the relay can accept a message and a later mail system can still reject or filter it.

## 4.3 Evaluation against the project objectives

| Objective area | Implementation evidence | Evaluation and evidence boundary |
|---|---|---|
| Account creation and access | Auth routes support pending registration, email confirmation, sign-in, session identity, password flows, and optional PIN verification | Implemented in source; successful use with a controlled mailbox and browser session still requires runtime evidence |
| Structured issue intake | Report route validates category and text, assigns a ticket, derives author and ward from the session account, and supports up to four photos | Implemented in source; image handling and failure cleanup should be confirmed on the target runtime |
| Report discovery and discussion | Ward/personal report views, filters, comments, replies, and voting are represented in client pages and API routes | Implemented in source; access-boundary outcomes need browser/API evidence |
| Ward-authority response | Officer Queue, ward statistics, role/ward authorization, resolution summary, and status history are present | Implemented in source; a same-ward success and cross-ward denial should be captured as acceptance evidence |
| In-app notifications | Database events are written for report creation, status changes, and discussion; feed, unread count, cursor, read, and delete routes exist | Implemented in source; live browser appearance depends on an authenticated page polling successfully |
| Email notifications to the report creator | Final mail recipient is resolved from the report's owner relationship and that account's verified registered email; email preference and SMTP configuration gate sending | Implemented in source; receipt at the correct mailbox and status/comment message delivery have not been independently demonstrated here |
| Quality and deployment readiness | Prepared statements, transactions, relational constraints, session checks, and migration files appear in source | Useful foundations; security review, backups, monitoring, rate limits, CSRF review, recovery procedures, and operational service levels remain deployment work |

The evaluation supports a conclusion of functional implementation at source level, not a conclusion of successful production operation.

## 4.4 Review of the report-to-notification path

The report-to-notification process can be evaluated as a series of independently inspectable stages:

1. **Identity:** the report endpoint obtains the user ID from the authenticated PHP session. It does not accept the report owner as a trusted browser field.
2. **Ownership and jurisdiction:** the API loads the user's ward and stores both the session user ID and ward ID on the report.
3. **Persistent event:** the report and related in-app notification rows are written inside a database transaction. Database failure rolls back the write and removes the new upload files handled by the route.
4. **Commit boundary:** the report transaction commits before the SMTP attempt. An email failure therefore does not erase the ticket or ward notification.
5. **Email identity:** the issue email helper resolves the creator from the report's saved user relationship at the send boundary. It requires a verified address and enabled email updates, then passes that account email to the SMTP client.
6. **Live in-app delivery:** a signed-in browser polls for notification IDs beyond its current cursor. This produces near-real-time updates while the browser application runs, subject to the polling interval and network availability.
7. **Delivery observability:** SMTP failure is logged, but message attempts, final provider disposition, bounces, and retries are not persisted as report-delivery records.

This design ensures that an authority or unrelated follower is not substituted as the report email recipient. It does not guarantee inbox placement. A controlled end-to-end check should use a dedicated verified account and confirm both the stored report owner and the address shown in the received message. Do not use a real participant account as a test recipient without consent, and do not include SMTP credentials, session cookies, or verification codes in evidence.

## 4.5 Strengths observed in the implementation

- The browser client, PHP API, database, file storage, and SMTP transport have distinct responsibilities.
- The central API client keeps browser requests and session credentials in one place.
- The server repeats key validation and authorization checks rather than relying only on interface state.
- Prepared statements and database foreign keys protect values and relationships across many write paths.
- Report, photo, notification, status-history, and comment writes use transactions where their consistency is linked.
- Authority status changes are constrained by role and ward, and resolution requires an explanatory note.
- Status history stores the actor, transition, time, and optional resolution summary for new and later events.
- The mailer upgrades SMTP connections to TLS before authenticating on the configured path, and HTML email output escapes user-controlled values.
- SMTP failure does not roll back an already valid report or officer action.

These are implementation characteristics observed in code, not a claim that the system has passed a formal security or operational certification.

## 4.6 Limitations and unresolved evaluation questions

### Notification delivery

In-app delivery uses timed polling. It is not an always-connected push channel and cannot wake a closed browser. Email is synchronous and best-effort, with no outbox, retry schedule, bounce processing, or administrator delivery history. A user may therefore see a successful report even if a later email cannot be delivered.

### Administrative coverage

The current authority workspace is ward-specific. The codebase does not provide a separate system-administrator role for city-wide authority provisioning, ward reassignment, mail delivery review, department management, or global reporting. Those functions must be handled through a controlled operational process or designed as future application work.

### Location and agency routing

The resident types a location, while latitude and longitude are set from the selected ward's centre. The application has no map point, GPS capture, boundary validation, or automatic routing to a government department. These fields should not be used for precise geographic analytics in their current form.

### Workflow and history

The authority may move to any different accepted status, subject to role, ward, and resolution-note validation. The server does not enforce a strict state progression. The history table records status changes, but it is not a complete audit trail of every account, assignment, content edit, or operational action.

### Empirical results

The project files do not provide verified user-study results, municipal adoption, service-response baselines, measured resolution-time improvement, or production availability figures. The final report should not claim those outcomes without a pilot and recorded evidence.

## 4.7 Recommended evaluation evidence for the final report

The following evidence would complete the report's evaluation chapter without treating planned work as completed:

- A dated screenshot of a resident submitting a report and receiving its ticket.
- A sanitized database or API view tying that ticket to its report owner and ward.
- An authority view of the same-ward queue, followed by a status change and visible history entry.
- Evidence that a different-ward authority is denied a status change.
- A new in-app event appearing in the resident's open browser and changing the unread count.
- A controlled-mailbox capture showing the creation email, followed by a status or discussion email, with unrelated personal details redacted.
- The exact source revision, runtime versions, database migration state, date, and browser used for the evidence.

The evidence should state what it proves. A screenshot of an SMTP log proves an attempted or accepted transport step only if that is what the log records; it does not by itself prove that a recipient's inbox received the message.

# Chapter 5 — Conclusion and recommendations

## 5.1 Conclusion

ComplainKendra implements the core information cycle for a ward-based civic report: a resident creates a structured record, an authority can review and update it within its jurisdiction, participants can add discussion, and notification events can keep the creator informed. The inspected design gives reports stable identifiers and keeps related state in a relational model with server-side authorization.

The project's strongest demonstrated result is the implementation itself and the recorded static/build audit. Full browser acceptance, correct-mailbox delivery, operational adoption, and measured service impact require additional evidence. A reliable next version should prioritize durable email delivery, a clearly scoped administrator workflow, precise location handling, and a documented ward operating policy before claiming city-wide readiness.

## 5.2 Future development recommendations

### Priority 1: delivery reliability and observability

Move report-event email into a transactional outbox processed by a worker. Store a unique event key, recipient account ID, attempt count, delivery state, timestamps, and redacted error category. Add bounded retry/backoff and a restricted support view that never exposes SMTP credentials. Keep the report transaction successful when email transport is unavailable.

### Priority 2: complete administrator operations

Define a distinct administrator role and explicit permission model before creating a city-wide console. Add controlled authority provisioning and ward assignment, account lifecycle review, mail transport health, failed-message handling, category management if needed, and auditable operator actions. Preserve ward restrictions for ordinary authorities.

### Priority 3: operational workflow policy

Agree status meanings, allowed transitions, review responsibility, escalation conditions, and expected response time with the participating authority. Enforce approved transitions in the API and record all operational actions needed to explain report history.

### Priority 4: accurate location and routing

Select a mapping/geocoding source and a maintained ward-boundary dataset. Let a user review and correct the location, indicate uncertainty, and validate jurisdiction. Add department or team routing only after authoritative agency ownership and fallback handling have been defined.

### Priority 5: security, accessibility, and resilience

Review CSRF protection and request throttling for cookie-authenticated operations. Define image retention and size limits, backups and restore checks, privacy and deletion policies, accessible interaction patterns, and low-bandwidth use. Add focused automated tests for session, ward, notification-recipient, and state-transition invariants.

### Priority 6: measured pilot

Run a limited pilot only with an agreed operational owner and participant communication. Measure report completeness, notification delivery, acknowledgement time, status-update time, resolution time, duplicate reports, and resident feedback against a baseline. Use the result to decide whether expansion is justified.


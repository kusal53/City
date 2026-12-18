# Project analysis and design rationale

## Purpose of this chapter

This chapter develops the problem and design reasoning behind Smart City / ComplainKendra. It is written as material for the system analysis chapter of the project report. It describes the application that exists in the repository and separates that implementation from capabilities proposed for a later version.

The project concept is titled **Smart City: Where Citizens Shape Where They Live** in the supplied proposal. **ComplainKendra** is the name used by the current application. In the report, introduce both names once and use ComplainKendra when discussing the implemented software.

## 3.1 Service context

Residents regularly notice conditions in shared neighbourhood spaces that need attention: damaged roads, interrupted water supply, poor lighting, waste collection problems, unsafe drainage, and related public-service concerns. Reporting such a condition is only the beginning of a service process. The information must be understandable, associated with a place and responsible jurisdiction, reviewed by an appropriate officer, and followed by a clear response.

Informal channels can make that process hard to follow. A resident may be unsure which office to contact or how to refer to an earlier report. Staff may receive descriptions through separate channels without one shared record of the current state. A follow-up message can be difficult to connect to the original concern. The design problem addressed by this project is therefore a coordination and traceability problem: how to keep an issue, its discussion, its current status, and the communication around it connected in one record.

The application provides a ward-oriented reporting channel. It gives residents a structured form and a ticket for reference, and it gives ward authorities a queue in which to review issues and record status changes. This is a software-supported communication process. It does not itself perform repair work or establish that a municipality has adopted the process.

## 3.2 Problem statement and project rationale

Without a consistent reporting and follow-up channel, the path between a resident's observation and an authority's response can be fragmented. The resident may not know whether the issue was received; the authority may lack a standard record containing the issue type, written location, description, and supporting evidence; and neither party may have an easy way to inspect later updates.

ComplainKendra addresses this problem by giving each report a unique ticket, storing structured issue details, associating the report with the resident's ward, and keeping discussion and status information with the report. The project also treats notifications as part of the service flow. An in-app receipt confirms the report record, authorities in the same ward see that a new report has arrived, and the report creator can receive email when account verification, saved preferences, and SMTP configuration allow it.

The supplied proposal refers to preliminary community feedback, but the copy reviewed does not include a questionnaire, sample size, survey date, or response analysis. That material can explain the motivation for the project, but it is not enough to support statistical claims about residents or the representativeness of a survey. Add the original evidence before stating measured findings.

## 3.3 Aim and objectives

### Aim

To design and develop a ward-based web application through which residents can submit civic issues, authorized ward officers can record progress, and the report creator can follow relevant activity.

### Objectives

1. Provide verified account access, profile maintenance, and notification preferences.
2. Capture reports with an issue category, title, description, written location, and optional photographs.
3. Keep reports discoverable to their author and to authenticated users within the report's ward.
4. Support comments, replies, and votes as supplementary community context.
5. Provide a ward-restricted officer workspace for reviewing reports and recording status changes.
6. Preserve status changes and send relevant in-app and email notifications according to account identity and saved preferences.
7. Evaluate the implemented scope honestly and identify the technical and operational work needed before a wider deployment.

## 3.4 Stakeholders and responsibilities

| Stakeholder | Interest in the system | Role in the current design | Boundary |
|---|---|---|---|
| Resident / report creator | Submit an issue, receive a reference, and understand subsequent progress | Creates a report, adds discussion, follows activity, manages profile and notification settings | The system cannot promise that an authority will complete the requested work |
| Other resident in the same ward | Learn about local issues and add relevant context | Can view ward reports, comment, reply, or vote where permitted | No separate private-follow subscription is implemented |
| Ward authority | See reports within assigned jurisdiction and communicate recorded progress | Uses the Officer Queue, reviews report details, comments, and changes report status | The account is limited to its assigned ward; the software does not assign departments or field teams |
| System operator / account administrator | Maintain users, authority access, runtime configuration, and data | Account and service administration is currently outside a dedicated city-wide admin interface | The repository does not implement a separate administrator role or full admin console |
| SMTP provider | Accept and relay configured email | Provides transport for account verification and selected report-creator notifications | Relay acceptance is not proof of inbox delivery; the application has no bounce tracking |
| Application maintainer | Keep the client, API, database, and runtime configuration compatible | Applies code and database changes and controls deployment | Production operations, retention, backups, and service levels are not defined by the repository |

The distinction between a **ward authority** and a **system administrator** is important in the report. The user interface has an authority workspace, but its role is not a superuser role. Authority accounts are scoped to their assigned ward and cannot change that assignment through their own profile.

## 3.5 Scope of the implemented system

The current system includes a responsive browser client, verified account registration, session-based authentication, profile and account settings, report creation, ward and personal report views, search and filters, photographs, threaded comments, report and comment votes, a ward-scoped Officer Queue, status controls, status history, in-app notifications, browser alerts while the site is running, and SMTP email for selected account and report events.

Reports use a required written location and the ward associated with the signed-in account. The coordinate fields in the database are populated from the centre of that ward. They are placeholders for the current release and do not represent GPS measurements or a resident-selected map point.

The implementation does not include a map interface, GPS location capture, automatic agency routing, department or field-team assignment, a municipal work-order integration, a dedicated city-wide administrator console, SMS delivery, or browser push after the application is closed. These capabilities may be reasonable future extensions, but they must not be described as completed features.

## 3.6 Functional analysis

### Identity and account access

Registration captures identity and contact details together with a ward choice. A confirmation code is sent to the submitted address; an account remains pending until the code is verified. A successful sign-in establishes a server-side session. A user may also enable a separate PIN challenge, change a password, recover access through the available recovery flow, edit profile details, and delete their account.

The account's unique email is the stable address used for sign-in and for report-related email. The profile page does not provide a self-service email-change process. Address correction therefore belongs to a separately verified account-management process, rather than a silent profile edit.

### Report intake and discovery

A resident selects a category and supplies a title, description, and written location. Up to four image attachments may be added. The server uses the authenticated account to determine the report owner and ward, assigns a ticket identifier, and begins the report in the pending state. The resident can inspect their own reports and browse reports visible within the ward.

Search and filters help locate records by report attributes, including current status and category. The issue detail page brings together the report description, current status, comments, photos, votes, and status history. This design keeps follow-up attached to the original issue rather than creating an unrelated message stream.

### Authority review and response

Authority users see a ward-level queue and summary counts. The server checks role and ward when a status change is submitted; hiding an action in the browser is not treated as authorization. A resolution requires a short resolution summary. The current report record shows the latest status, while the separate history table records new submissions and later transitions with their actor and time.

The current rules permit an authority to move a report to any different status in the accepted set, provided the authority is assigned to the report's ward. The application does not enforce a strictly linear pending-to-in-progress-to-resolved sequence. A status policy that better reflects a participating authority's operating rules would need to be agreed and enforced in a future increment.

### Discussion and community input

Authenticated users with report access can add a comment or reply. A reply must refer to a parent comment on the same report. Report and comment votes are stored separately and can be toggled. Voting changes a count but does not currently produce a notification.

Comments add context but are not equivalent to official internal notes. The current model has no separate private staff discussion, moderation queue, comment-edit history, or assignment record.

### Notification and communication

In-app notification rows are written for report creation, status changes, and comments/replies. The report creator receives the initial receipt; ward authorities are alerted to a new report; and relevant report participants are notified about later activity. The actor is omitted from notifications about their own activity.

The browser requests notification deltas every five seconds while visible and every fifteen seconds while hidden. A toast and unread count are updated when a new row arrives. A desktop browser alert is optional and depends on browser support, permission, account preference, and the app still running. This is polling-based near-real-time behavior, not a server push connection or a closed-browser service.

Report email uses the report-owner relationship. At the final send boundary, the API resolves the creator from the report's owner ID and uses that account's verified registered email when email updates are enabled and SMTP is configured. The report creator can receive creation, status, and relevant discussion messages. Ward officers and other followers receive in-app notifications, not report-event email. Email is sent after the primary database action commits; delivery failures do not undo the report or status change. There is no persistent email outbox or retry interface.

## 3.7 End-to-end operating narratives

### A resident submits an issue

The resident signs in and completes a form describing the problem. The browser performs preliminary checks and sends the data using the account session. The API rechecks the session and report fields, derives the resident's ward from the account, stores accepted photographs, and writes the ticket and related notification records as one database transaction. If a database write fails, the transaction is rolled back and newly stored files are removed. After commit, the API attempts a receipt email using the report creator's account record. The browser then opens the saved report and presents its ticket.

This sequence deliberately separates the durability of a report from email delivery. A saved ticket remains available if the SMTP service is unavailable. The user can still inspect the in-app record, while an email problem must be diagnosed through runtime logs and provider delivery information.

### An authority records progress

An authority opens its ward queue and selects a report. When a different status is chosen, the API loads and locks the report, checks that the account has authority role in the same ward, and validates the status. If the new state is resolved, a resolution note is required. The current report state, status-history event, and relevant in-app notifications are committed together. The API then attempts an email to the verified, email-enabled report creator and returns the updated report to the authority's browser.

### A participant comments or replies

The API verifies access to the report and checks that an optional reply parent belongs to the same report. The comment, report update timestamp, and relevant in-app events are written together. After commit, an email may be sent to the report creator if another person commented and the creator's email preferences permit it. The comment author is not notified about their own action.

### A user receives and manages an alert

The first delta request for a signed-in browser establishes a per-user cursor without replaying old items as fresh alerts. Later requests return notification IDs beyond that cursor and the current unread count. The user may open an item, mark all items read, delete one, or clear their list. Each read and delete operation is scoped to the signed-in recipient.

## 3.8 Quality expectations and constraints

### Security and privacy

The API derives identity from a server-side session and repeats critical validation performed by the browser. The officer status path checks both role and ward. Database values are passed through PDO prepared statements, passwords and verification values are hashed where stored, and user text is escaped in HTML email. Before public deployment, the operator still needs a defined CSRF strategy, request throttling, a data-retention policy, image-storage access rules, operational secret management, and a privacy review.

### Reliability

The report, status, and comment records are committed independently of the later email attempt. This prevents a transport outage from erasing the primary event. The trade-off is that SMTP is synchronous, best-effort, and not retried. The browser's polling interval is an expected freshness interval, not a delivery-time service guarantee.

### Usability and accessibility

Issue entry depends on plain descriptions and a useful written address because no map-based point is collected. Labels, validation errors, status explanations, keyboard navigation, screen-reader behavior, contrast, and small-screen behavior should be reviewed with intended users. The repository alone does not establish accessibility conformance or user acceptance.

### Maintainability

The application separates client pages and shared controls from API route modules, shared server libraries, and database schema. Notification decisions are centralized in the notification route. Schema changes are represented by SQL migrations for existing installations. These patterns help review changes, but the repository does not contain a dedicated automated test suite for regressions.

## 3.9 Feasibility assessment

**Technical feasibility.** The prototype uses established browser, server, database, and email technologies. It can run in a local environment where Node.js, PHP with PDO/MySQL support, MySQL, and configured SMTP are available. Additional map routing, external government integration, durable push, and higher-volume notification processing would require new components and data sources.

**Operational feasibility.** A ward-based queue is a plausible small operating unit: residents submit reports and assigned ward officers review them. This depends on correct account provisioning, an officer who monitors the queue, an agreed definition of statuses, and clear expectations for acknowledgement and resolution. No evidence in the repository confirms a municipal office has adopted this workflow.

**Economic feasibility.** Open-source software reduces licensing dependencies in the current prototype, but a deployment cost estimate is not available. Hosting, domain and TLS, database backup, image storage, email volume, support, onboarding, and maintenance all need budgeting. Claims about money saved or faster repairs require a pilot and an agreed comparison baseline.

**Schedule feasibility.** The proposal mentions a project horizon, but a schedule in a proposal is not a completion record. Use dated project plans, commit history, supervisor records, and the actual test log when reporting duration and milestones.

## 3.10 Design decisions and rationale

The ward is the main jurisdiction boundary because report visibility and authority action are scoped to a ward in the implementation. The report ID and ticket provide a stable reference that can be included in the UI and email. The report is kept as the central record, with photos, comments, votes, history, and notifications in related tables so that each type of data can have its own relationships and integrity rules.

Using a server-side session keeps account identity out of client-controlled user-ID parameters. Enforcing authority scope in the PHP API protects the workflow even if a caller bypasses the UI. Persisting in-app notifications makes unread state available across page loads, while polling provides a modest implementation path for updates during an active session. SMTP provides a separate communication channel without making the report transaction depend on an external service.

The current design also leaves deliberate gaps visible. Ward-centre coordinates are not treated as exact report locations; SMTP acceptance is not treated as confirmed delivery; and polling is not described as push. Those distinctions support accurate reporting and give later development a clear basis for requirements.

## 3.11 Proposal direction and current implementation

| Proposal direction | Current implementation | Report treatment |
|---|---|---|
| Citizen access to civic issue reporting | Responsive browser application for residents | Implemented in the reviewed code |
| Ward-oriented authority response | Ward-scoped authority queue and status action | Implemented for authority accounts |
| Email-based communication | SMTP verification and selected report creator notifications | Implemented, conditional and best-effort |
| Location-aware report submission | Required written location and ward association; coordinates use the ward centre | Partial; no GPS or map point |
| Department routing and work assignment | No department/team assignment model or dispatch integration | Proposed future capability |
| Live alerts | Polling, in-app toast, optional browser alert while app runs | Partial; no closed-browser push |
| City-wide administration | No separate super-administrator role or comprehensive admin console | Not implemented |
| Pattern analysis and impact claims | Data records and ward-level totals exist, but coordinates are not precise and no field pilot is documented | Future evaluation, not a current result |

This comparison is important when writing the final report: the proposal explains the desired service direction, while the implementation is the evidence for claims about delivered software.

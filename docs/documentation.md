# Smart City / ComplainKendra project documentation

> **Working title:** Smart City: A Ward-Based Civic Issue Reporting and Follow-Up System  
> **Application name in the codebase:** ComplainKendra  
> **Status:** Original report prose based on the supplied proposal and the inspected implementation. Replace bracketed cover details and verify marked facts before submission.

## Preliminary pages

### Supervisor's recommendation and approval pages

Insert the institution's official supervisor recommendation and project approval pages here if required. These are signed administrative pages; do not recreate signatures or approvals in the report draft.

### Cover page fields

**Smart City: A Ward-Based Civic Issue Reporting and Follow-Up System**  
Project report submitted in partial fulfilment of the requirements for **[qualification/programme]**  
Prepared by: **[student name and ID]**  
Supervised by: **[supervisor name and title]**  
**[department / institution]**  
**[city, country]**  
**[month and year]**

### Abstract

Urban maintenance depends on reliable information about where public problems occur and whether the responsible office has acted on them. This project develops a web-based civic reporting and follow-up application, named ComplainKendra in the codebase, to give residents a structured channel for recording issues in their ward and to let ward authorities respond through a shared report record. A resident can register and verify an email address, create an issue using a category, title, description, typed location and up to four photographs, view reports in their ward or their own submissions, participate in a comment thread, and follow report status. Ward-authority accounts use a ward-scoped Officer Queue to review filtered and paged work, change status, and leave a resolution note. New status transitions are preserved in a visible history.

The application uses a React and Vite browser client, a PHP JSON API, a MySQL relational database, server-side sessions, file storage for uploaded images, and SMTP for selected email events. Notifications are persisted in the database and delivered in the open application through periodic polling; optional desktop alerts use the browser notification API while the application is open. Issue-related emails are addressed only to the report creator's registered account email and are sent after creation, status, or discussion events when that address is verified, email updates are enabled, and SMTP accepts the message. Ward authorities and other followers receive in-app alerts, not report emails. The current implementation does not include map-based location selection, GPS capture, department assignment, native mobile applications, a full audit trail for assignment and administrative actions, or a durable email retry queue. Status transitions are recorded, while older reports are not backfilled. These remaining capabilities are recorded as future work rather than completed features. The project demonstrates a practical foundation for improving the traceability of local issue reports while identifying the operational controls needed before municipal deployment.

**Keywords:** civic technology, issue reporting, ward services, resident participation, notification, PHP, React, MySQL.

### Acknowledgement

I would like to thank **[supervisor name]** for guidance during the planning and development of this project. I also acknowledge **[institution, participants, reviewers, or other contributors]** for their support and feedback. Any survey or usability contribution should be acknowledged only with the participant consent and project records required by the institution.

### Abbreviations

| Term | Meaning |
|---|---|
| API | Application Programming Interface |
| CSS | Cascading Style Sheets |
| DFD | Data Flow Diagram |
| ERD | Entity-Relationship Diagram |
| HTTP | Hypertext Transfer Protocol |
| JSON | JavaScript Object Notation |
| MySQL | Relational database management system used by the application |
| PDO | PHP Data Objects |
| SMTP | Simple Mail Transfer Protocol |
| TLS | Transport Layer Security |
| UI | User Interface |
| URL | Uniform Resource Locator |
| UX | User Experience |

### Suggested lists

Insert the **Table of Contents**, **List of Tables**, and **List of Figures** after the preliminary pages if required by the department. Build the List of Figures from the final exported models in [System modelling source](system_modelling.md). Build the List of Tables from the database dictionary in [System technical source](system_technical.md) and the evaluation summary in [Project evaluation source](project_evaluation.md). Page numbers should be generated after the final Word/PDF layout, not typed into this Markdown draft.

---

# Chapter 1 — Introduction

## 1.1 Background and introduction

Residents encounter defects in shared urban spaces as part of daily life: a damaged road surface, unreliable street lighting, overflowing waste, water supply interruptions, or a drainage problem. These reports are useful to a local authority only when they reach a responsible person with enough detail to locate and understand the problem. Informal phone calls, in-person visits, and messages can be difficult to track consistently. A resident may not know which office handles an issue, and an office may receive incomplete or duplicate reports without a shared status record.

The proposed Smart City project addresses this service communication problem with a digital reporting channel and a continuing record of each issue. The purpose is deliberately practical: residents provide structured local observations; authorized ward staff review them and record progress; and people with a connection to a report receive updates. A digital channel cannot itself repair infrastructure or guarantee that an authority will act. Its value depends on clear ownership, accurate location information, a usable interface, and a dependable operational response from the participating office.

The current application is called ComplainKendra. It implements a responsive browser-based version of the reporting and follow-up idea. It separates the user interface, PHP service rules, and MySQL persistence. Its current location workflow asks for a written place description and associates a report with the resident's ward. Photos can supplement the description. This provides a usable ward-level prototype without claiming that GPS, a map, or external municipal systems are already connected.

## 1.2 Problem statement

When a resident finds a local infrastructure or public-service problem, the path from observation to an acknowledged, trackable request may be fragmented. A report made through an informal channel can be hard for the resident to reference later, hard for an officer to prioritize alongside other reports, and hard for either party to track as its state changes. Lack of shared visibility can weaken trust and can leave responsible staff without a consistent record of community-reported conditions.

The project therefore investigates how a web application can capture a clear, ward-associated report, keep that report available to residents and the relevant ward authority, support public discussion, and communicate important events to people who are following the report. The software can improve the information and communication path; the project does not claim to replace municipal work planning, emergency services, or official case-management systems.

The supplied proposal reports that residents had encountered local problems and that some were not aware of an effective reporting platform. It does not include the survey instrument, sample size, date, or response breakdown in the available file. This report treats that statement as preliminary motivation, not as a statistically established finding. Add the original survey evidence before presenting a numerical or representative claim.

## 1.3 Aim and objectives

### Aim

To design and develop a ward-based web application through which residents can report civic issues, follow changes recorded by authorized ward officers, and receive timely in-app and email updates about relevant activity.

### Objectives

1. Provide account registration, email verification, sign-in, profile maintenance, and notification preferences.
2. Allow a resident to create a report with a defined category, concise title, description, typed location, and supporting photographs.
3. Give authenticated users access to reports scoped to their ward and to a personal view of their own submissions.
4. Support discussion on a report through comments, replies, and community upvotes.
5. Allow an authority account to update reports only within its assigned ward, and require an explanatory summary when a report is marked resolved.
6. Store notification records for report creation, status changes, and comments; provide a notification feed, unread count, read state, and live updates while the application is open.
7. Send issue-related email notifications through configured SMTP only to the report creator's verified registered address when that creator has enabled email updates.
8. Document system boundaries, data relationships, workflows, and testing evidence so that future extension can be evaluated safely.

Objectives concerning map pins, automatic GPS, assignment to municipal teams, map analytics, native mobile clients, or city-wide deployment belong to the proposal's future direction and should not be listed as achieved unless those features are implemented and demonstrated in a later version.

## 1.4 Scope and limitations

### 1.4.1 Implemented scope

The repository supports a responsive web client for resident and authority accounts; email-verified sign-up; session-based sign-in; optional PIN verification; password recovery and change flows; resident ward selection and administrator-managed authority ward assignment; issue creation with one of the configured categories; up to four image attachments; typed location; report listing, search, filters and paging; resident and ward-wide authority statistics; report and comment upvotes; threaded discussion; a ward-scoped officer queue; status changes with a visible history; notifications and notification preferences; SMTP email events; and profile/account removal.

Reports have a unique ticket such as `CK-<number>` and begin in `pending`. The report detail page is also the discussion page. A ward authority can change a report only when the account role is `authority` and the report belongs to the officer's ward. Resolution requires a summary. The data model contains latitude and longitude fields, but report creation currently fills them with the ward-centre coordinates; the application does not let the resident place or confirm a point on a map.

### 1.4.2 Exclusions and limitations

The current release is not a native Android/iOS app and has no GPS or map interface. It does not route a category to a department, assign work to an individual field team, record internal notes, estimate completion time, or provide an escalation timer. New submissions and status transitions are stored in a status history; reports created before that tracking was enabled are not backfilled. Its role model has resident and ward-authority roles plus a ward-scoped officer workspace; it is not a complete municipal identity-management or city-wide administrator console. Browser alerts require the application to be open and permission to be granted. Polling is near-real-time but is not server push. Email processing is synchronous and best-effort after the main database transaction; there is no durable email outbox or automatic retry schedule.

The project has no demonstrated production deployment or municipal integration in the files reviewed. Hosting, privacy/legal review, accessibility evaluation, security review, SMTP provider limits, data retention, disaster recovery, and authority operating procedures need confirmation before real-world use. The seeded database contains example accounts and records for development; it is not live civic evidence.

## 1.5 Development methodology

The project can be described and evaluated as an incremental web application: identity and account setup support access; report records support the central service request; comments and upvotes add community context; authority status controls create a response step; notifications communicate those events; and settings allow individual email/browser preferences. These parts are visible as separate route modules, pages, and relational tables.

For the final report, confirm that this description matches the actual development history. The source tree shows the current composition of the system but cannot establish when each feature was planned, how requirements were collected, what design reviews took place, or what tests were run at each increment. Use dated commits, meeting notes, requirement records, and test results if the report must demonstrate a particular process such as Agile, Scrum, or the Waterfall model. Do not infer sprint schedules or stakeholder interviews from the code alone.

A suitable development cycle for future increments is: identify an actor need; define a small use case and acceptance condition; update the interface, API validation, and database changes together; review authorization and notification side effects; test success and failure paths; then record evidence before release. Database migrations should be applied deliberately and repeatably rather than relying on manual production edits.

## 1.6 Organization of the report

Chapter 1 introduces the civic service problem, objectives, scope, and methodology. Chapter 2 reviews civic reporting and citizen participation, and explains how comparable systems inform this project's boundaries. Chapter 3 analyzes stakeholders, requirements, workflows, feasibility, data, and design. Chapter 4 describes the software stack and implemented modules, then presents test cases and actual verified results. Chapter 5 summarizes outcomes, lessons, limitations, and recommendations. The appendices can hold detailed endpoint tables, data dictionaries, screenshots, sample forms, and test evidence.

---

# Chapter 2 — Background study and literature review

## 2.1 Civic issue reporting as a service process

A civic reporting application is one part of a broader service chain. A resident notices a condition, provides a usable report, the report reaches a responsible organization, staff assess it, work is performed or the report is referred, and the resident receives a meaningful update. A platform can make the observation and communication steps more structured, but the organization still needs clear responsibility and a process for deciding what action to take.

The supplied proposal frames Smart City as a citizen-to-authority channel for common neighbourhood concerns. This framing is consistent with research that analyzes citizen-generated infrastructure reports as an additional source of information for public maintenance. Seto and Sekimoto studied over 40,000 citizen-submitted infrastructure reports in Chiba City and analyzed issue categories and spatial patterns. Their work provides an example of how report data may later support operational understanding; it does not establish that the present project has enough volume, geographic precision, or data quality for city-wide analytics. [1]

## 2.2 Citizen participation and governance context

Smart-city participation is not achieved simply by putting a form online. Sweeting and colleagues analyze citizen involvement in smart-city activity in Mexico City and emphasize that participation is shaped by the institutions and practices around the technology. For ComplainKendra, this suggests two design responsibilities: the interface should make it possible for residents to voice a concern, and the authority workflow should make acknowledgement and progress visible. A populated database without a responsive operating process would not, by itself, establish meaningful participation. [2]

The report should therefore present ComplainKendra as a communication and follow-up mechanism rather than a promise that software alone improves service response. The quality of the result depends on ward staff using the status controls, residents being able to describe a location clearly, and the responsible organization deciding what action follows.

## 2.3 Review of a comparable civic reporting approach

The official FixMyStreet platform description explains a location- and category-based reporting service that directs reports to the organization responsible and makes reported problems visible for public updates and alerts. The project's proposal similarly anticipates location-based authority routing. ComplainKendra's current implementation is narrower: it binds accounts and reports to wards, surfaces ward reports in the application, alerts authority users for a new ward report, and lets a ward authority act on an issue. It does not yet resolve a map point to an agency or send the issue into an external council system. [3]

The comparison is useful as a design reference rather than a claim of equivalence. It highlights the importance of correct jurisdiction, useful report details, visibility of previous reports, and continuing updates. A future geographic-routing feature would require maintained ward boundaries, category-to-department mappings, and verified contact or integration details. The present system's typed location and ward selection do not supply those datasets.

## 2.4 Synthesis and project gap

The reviewed material supports a small but important design conclusion: civic issue reporting must join citizen input with an accountable organizational process. A report identifier, a record of status, a discussion channel, and event notifications can make the exchange easier to follow. The current application supplies those core information-handling features at ward level. Future work should improve location accuracy, assignment and operational workflow, delivery reliability, and accessibility before performance or service-impact claims are made.

## 2.5 References for this chapter

Use the reference style required by the institution. The following entries are written in an author-date style and can be converted to the school's required format.

1. Seto, T., & Sekimoto, Y. (2019). Trends in citizen-generated and collaborative urban infrastructure feedback data: Toward citizen-oriented infrastructure management in Japan. *ISPRS International Journal of Geo-Information, 8*(3), 115. [https://doi.org/10.3390/ijgi8030115](https://doi.org/10.3390/ijgi8030115).
2. Sweeting, D., de Alba-Ulloa, J., Pansera, M., & Marsh, A. (2022). Easier said than done? Involving citizens in the smart city. *Environment and Planning C: Politics and Space, 40*(6), 1365–1381. [https://doi.org/10.1177/23996544221080643](https://doi.org/10.1177/23996544221080643).
3. mySociety. (n.d.). *How does FixMyStreet work?* FixMyStreet Platform. [https://fixmystreet.org/how-it-works/](https://fixmystreet.org/how-it-works/).

---

# Chapter 3 — System analysis and design

## 3.1 System analysis

### 3.1.1 Requirement analysis

The primary actors are residents and ward authorities. Both use authenticated accounts and can view reports in their own ward. Residents create and follow reports, contribute comments, and set notification preferences. Ward authorities receive new-report alerts and can update the status of reports in their ward. The system also depends on an SMTP service for email and a MySQL database for persistent records. The stakeholder, scope, quality, and process analysis is developed in [Project analysis source](project_analysis.md).

Functional requirements for the current release include account verification, report creation, report discovery, status control by ward authorities, report discussion, notification storage and email, and account settings. Important quality requirements include server-side authorization, prepared database queries, clear error responses, consistency between the database and uploads, and the ability to recover from temporary browser/API failures. The repository does not define measurable availability, response-time, retention, or security service levels, so those must be agreed before deployment.

### 3.1.2 Feasibility study

**Technical feasibility.** The current architecture uses common web technologies and a relational database. It can run locally with Node/Vite, PHP, and MySQL and uses SMTP as an external dependency. This is technically feasible for a prototype, subject to the target machine having the necessary runtimes and extensions. Map routing, higher notification volume, and production hosting would require further components and evaluation.

**Operational feasibility.** A ward-based flow can fit a simple operating routine: residents submit reports; an officer reviews the queue and posts status changes or a resolution note; the application informs people connected to the report. Successful operation depends on staff accounts being assigned correctly, officers reviewing incoming work, and residents supplying a sufficiently specific typed address. No evidence in the repository proves that a municipal office has adopted or staffed this workflow.

**Economic feasibility.** The prototype relies on open-source application components, but a complete cost assessment is not present. A deployment budget should include hosting, domain and TLS, database backup, SMTP volume/provider limits, image storage and bandwidth, support, data protection, staff onboarding, and maintenance. Benefits such as faster response or reduced maintenance cost remain hypotheses until a pilot measures them against a baseline.

**Schedule feasibility.** The supplied proposal contains a 14-week planning reference but the extracted schedule does not provide a legible task-by-task baseline or completion record. The final report should use the student's actual dated project plan and completed milestones. Do not treat a proposed schedule as proof of work completed.

### Suggested 14-week planning baseline

This is a planning aid based on the proposal's stated 14-week horizon, not evidence of the work's actual dates or completion. Replace it with the project diary and supervisor-approved schedule before submission.

| Work package | Suggested weeks | Main output |
|---|---:|---|
| Problem framing and stakeholder requirements | 1–2 | Validated problem statement, actor list, initial scope |
| Background study and feasibility | 2–3 | Source review, feasibility assumptions, reference list |
| Requirements and workflow modeling | 3–4 | Functional/non-functional requirements, use cases, process models |
| Data and interface design | 4–5 | ERD, endpoint plan, screen navigation and validation rules |
| Identity, session, profile foundation | 5–6 | Account and ward functions, verification flow |
| Issue reporting and persistence | 6–8 | Ticket creation, image handling, ward feed, search and filters |
| Discussion and authority workflow | 8–9 | Comments/replies, voting, ward-restricted status controls |
| Notification and SMTP workflow | 9–10 | In-app events, preferences, live poll, SMTP messages |
| Integration and error-path review | 10–11 | End-to-end user and officer scenarios |
| Accessibility/usability review and fixes | 11–12 | Review notes and resolved priority issues |
| Functional/security validation | 12–13 | Test records and defect resolution |
| Report, diagrams, and evidence preparation | 13–14 | Final report draft, rendered figures, demonstration evidence |

### 3.1.3 Data modeling

The relational model has eleven tables: wards, users, user settings, email verification challenges, reports, report status history, report photos, report upvotes, comments, comment upvotes, and notifications. Foreign keys connect each report to its author and ward, each comment and vote to its parent record, and each notification to a recipient and optionally a report and actor. Unique keys prevent duplicate email addresses and ticket IDs, while composite keys prevent a user from voting more than once on a report or comment. Full table fields and relationships are documented in [System technical source](system_technical.md), and the ERD appears in [System modelling source](system_modelling.md).

### 3.1.4 Process modeling

The main business process starts with a verified resident account and ends, for an individual report, when an authority records a resolution or another status. Report creation, comment/reply, status update, notification delivery, and email preference flows are described step by step in [Project analysis source](project_analysis.md). The models also show exception paths: invalid data is rejected; an unauthorized authority action is denied; a missing SMTP service does not undo a saved report or status; and an email failure is logged rather than placed in a retry queue.

## 3.2 System design

### 3.2.1 System architecture

The browser renders a React single-page application. Its API calls are centralized through `src/lib/storage.js` and use same-origin session credentials. In local development, Vite proxies `/api` requests to PHP's built-in server. The PHP front controller starts the session, matches the request to a handler, checks authorization and input, performs database work through PDO, and returns JSON. MySQL stores relational records; image files are stored under `api/uploads/`; SMTP is called by the backend for verification and selected notification emails. The application does not expose a direct browser-to-database connection.

The architecture, local run topology, and notification sequence are shown in [System modelling source](system_modelling.md). The development topology should not be presented as a production hosting design; a production deployment still needs a web server, HTTPS, secrets management, backup and restore procedures, monitored SMTP delivery, and an operational plan.

### 3.2.2 Database schema design

The `reports` record is the central entity. It carries a ticket identifier, author, ward, category, title, description, typed location, current status, optional resolution details, and timestamps. Photos are separate rows so a report can contain several images. Comments reference a report and optionally a parent comment to represent replies. Upvotes use join tables with composite primary keys. Notifications record recipient, event type, report, actor, title/body, read flag, and creation time. Status changes are preserved in a separate history table; email delivery attempts are not stored as separate records.

### 3.2.3 Interface design and navigation

The client provides pages for login, signup, email confirmation, password recovery, dashboard, personal issues, new report, report discussion/detail, notifications, profile, and settings. The sidebar links the authenticated experience. A resident sees the report actions available to their account. A ward authority viewing a report in the officer's own ward also sees status controls. The backend repeats the role and ward checks; hiding a control in React is not the security boundary.

Use the project's actual screenshots for the final UI chapter. The source contains no authoritative screen mockup set or user-study results. Screenshots should be taken from the exact revision and database setup used in the report.

### 3.2.4 Data-flow and physical diagrams

The context and level-one data-flow models are included in [System modelling source](system_modelling.md). In the context diagram, the system exchanges issue data and feedback with residents, authority users, and SMTP; persistence and uploaded-file storage are shown as internal stores in the level-one model. In the physical view, distinguish the current local setup (browser, Vite, PHP server, local MySQL, upload directory, external SMTP host) from any production environment that is designed later.

---

# Chapter 4 — Implementation and testing

## 4.1 Implementation

### 4.1.1 Tools and platforms

| Part | Technology evidenced in the repository | Role |
|---|---|---|
| Browser interface | React, React Router, JavaScript/JSX | Pages, reusable controls, route handling, and client state |
| Development/build | Node.js, Vite, Vite React plugin | Local frontend development, proxy, and optimized build |
| Styling | Tailwind CSS through its Vite plugin | Responsive interface styling |
| Icons | lucide-react | UI icons |
| Backend | PHP JSON API | Validation, session authorization, application rules, database operations, mail, and uploads |
| Database access | PDO with MySQL driver | Parameterized SQL and transactions |
| Database | MySQL with `utf8mb4` | Persistent accounts, reports, comments, settings, and notifications |
| Email | Application SMTP client using configured `.env` values | Verification messages and selected report event messages |
| Uploaded images | Browser-side image preparation plus files under `api/uploads/` | Report photos and profile images |

The package manifest identifies the JavaScript dependency families and scripts. Exact runtime versions for PHP and MySQL and the deployment configuration are not recorded in the reviewed project files; collect those from the machine used for the final test. The configuration file `api/.env` is intentionally not included in the report.

### 4.1.2 Implementation details of modules

**Authentication and profile.** `api/routes/auth.php` handles registration, email verification, sign-in, optional PIN checks, and password flows. Verification values are stored as hashes and are time-limited. `profile.php` returns wards, updates profile data, and removes an account. The session cookie is HTTP-only and uses same-site restrictions; production secure-cookie behavior depends on `APP_ENV`.

**Reports.** `api/routes/reports.php` validates category and required text, associates a report with the signed-in resident's ward, prepares and saves photos, writes a unique ticket record, and provides list, detail, search, filter, summary, and upvote operations. It initializes coordinates from the ward centre because no location pin exists. An authority may update a status only when its role and ward match the report. A resolution summary is mandatory when the new status is `resolved`.

**Discussion.** `api/routes/comments.php` saves top-level comments and replies, updates the parent report timestamp, and maintains comment upvotes. A comment notification is sent to the report owner and, where relevant, to the author of the parent comment; an actor is not notified about their own action.

**Notifications and SMTP.** `api/routes/notifications.php` centralizes notification recipient selection and content. Database notifications are created as part of the report/comment/status database transaction. At the final send boundary, the issue email address is looked up from the report's saved creator relationship and must match that creator; the API does not use a recipient address supplied by the browser or another caller. Email requires a verified account, enabled email updates, and configured SMTP. Ward authorities and other participants receive in-app notifications but are not substituted as report-email recipients. Email is attempted after the main write has committed. The SMTP client uses implicit TLS for port 465 and STARTTLS for other configured ports. Send failures are logged and swallowed so an SMTP error does not reverse a valid report or officer action. Email remains best-effort: there is no durable outbox, delivery status, retry worker, or administrator delivery screen.

**Client updates.** `App.jsx` polls the authenticated notification delta endpoint every five seconds while visible and reduces checks to fifteen seconds while the browser tab is hidden. New items trigger a toast, unread count updates, and—when enabled and permitted—a browser notification while the app remains open. This is application polling, not a background push service that can wake a closed browser.

The complete feature and endpoint mapping is in [System technical source](system_technical.md).

## 4.2 Testing

The current project notes record a lint run, frontend build, PHP syntax checks, and an additive status-history migration on 30 September 2026. They also record that resident/officer browser workflows and controlled-mailbox delivery were not run. The evaluation record and its limits are described in [Project evaluation source](project_evaluation.md). Add new results only after recording the tested revision, environment, date, and evidence.

### 4.2.1 Code-level verification

The recorded audit reports successful lint, frontend build, and PHP syntax checks. These provide a baseline check for source consistency, but they do not exercise the complete user workflows. The repository does not define a dedicated automated application-test command. The evaluation chapter records this distinction and lists the evidence still needed before making broader claims.

### 4.2.2 Runtime and integration evaluation

Full browser-to-database workflows and controlled-mailbox delivery are not marked as completed in the available audit record. The code paths separate report persistence from post-commit email and resolve an issue email from the report owner's account. For the final submission, capture the saved report and owner, the in-app receipt, and a controlled inbox message for creation and a later status event. Also record the same-ward authority success and cross-ward denial. Until these observations are made, describe the pathways as implemented in source and the runtime result as unverified.

### 4.2.3 Acceptance evaluation

The repository does not contain recorded acceptance sessions with residents or authorities. If user acceptance is part of the final report, collect it through an agreed, documented method and report participant context, tasks, observations, and consent. Do not claim actual response-time reduction without an operational pilot and baseline data.

---

# Chapter 5 — Conclusion and future recommendations

## 5.1 Outcome and lessons

The repository provides a working architectural foundation for ward-scoped civic issue reporting: browser-based forms and lists communicate with a server-side API; the API persists relational records; authorities can update statuses within their ward; residents can discuss reports; and notifications can be delivered through the application and by configured SMTP. A useful design lesson is that roles and ward boundaries must be enforced at the API, not only expressed as interface choices. Another is that notification behavior is part of each event transaction and audience rule, not merely a bell icon on the page.

The feature boundary also matters. A typed address and a ward-centre coordinate are not equivalent to GPS capture; an email request accepted by an SMTP server is not proof that the message reached the recipient's inbox; and a browser poll is not a closed-device push. These distinctions should be preserved when describing results.

## 5.2 Conclusion

ComplainKendra demonstrates how a web application can organize neighbourhood issue reports and maintain a visible line of communication between residents and ward authorities. It records reports and discussion, protects status changes with server-side role and jurisdiction checks, and can inform people when a report is created or changes. Its current scope is appropriate to a prototype or academic system demonstration. Evidence of production reliability, authority adoption, measured social impact, and universal notification delivery is not present in the reviewed source files and must not be claimed.

## 5.3 Future recommendations

1. Add a durable notification outbox with delivery state, bounded retries, idempotency, and an administrator-visible failure queue. Keep email sending outside long user-facing database requests.
2. Add an action audit table for assignment, corrections, and any administrative actions that extend beyond status transitions.
3. Add GPS/map selection only after choosing a map/geocoding source, ward boundary dataset, privacy policy, and rules for manual correction when positioning is wrong.
4. Add explicit department/assignee records and routing rules before claiming that reports are automatically dispatched to municipal teams.
5. If alerts must work after a browser is closed, design a genuine web-push or native push service with subscription lifecycle, permission handling, key rotation, and opt-out behavior. Retain email as an independent channel.
6. Add rate limits and abuse controls for account creation, resend-code requests, report submission, and comments; review uploaded image content and storage limits for deployment.
7. Define service expectations with a participating authority: first review time, status definitions, escalation responsibility, emergency guidance, moderation, and record retention.
8. Add automated tests for the high-risk permission and notification rules, and create repeatable migrations and backup/restore checks.
9. Conduct accessibility, low-bandwidth, localization, and usability evaluation with varied residents before relying on the service as the only reporting channel.
10. Pilot in one ward and measure receipt delivery, officer acknowledgement, status-update time, resolution time, duplicate reports, and user feedback against a defined baseline before expanding coverage.

## References

1. Seto, T., & Sekimoto, Y. (2019). Trends in citizen-generated and collaborative urban infrastructure feedback data: Toward citizen-oriented infrastructure management in Japan. *ISPRS International Journal of Geo-Information, 8*(3), 115. [https://doi.org/10.3390/ijgi8030115](https://doi.org/10.3390/ijgi8030115).
2. Sweeting, D., de Alba-Ulloa, J., Pansera, M., & Marsh, A. (2022). Easier said than done? Involving citizens in the smart city. *Environment and Planning C: Politics and Space, 40*(6), 1365–1381. [https://doi.org/10.1177/23996544221080643](https://doi.org/10.1177/23996544221080643).
3. mySociety. (n.d.). *How does FixMyStreet work?* FixMyStreet Platform. [https://fixmystreet.org/how-it-works/](https://fixmystreet.org/how-it-works/).
4. Hoffman, P. (2002). *SMTP Service Extension for Secure SMTP over Transport Layer Security (TLS)* (RFC 3207). Internet Engineering Task Force. [https://www.rfc-editor.org/rfc/rfc3207.html](https://www.rfc-editor.org/rfc/rfc3207.html).
5. Klensin, J. (2008). *Simple Mail Transfer Protocol* (RFC 5321). Internet Engineering Task Force. [https://www.rfc-editor.org/rfc/rfc5321.html](https://www.rfc-editor.org/rfc/rfc5321.html).
6. PHP Documentation Group. *PDO prepared statements*. [https://www.php.net/pdo.prepared-statements](https://www.php.net/pdo.prepared-statements).
7. React. *Quick Start*. [https://react.dev/learn](https://react.dev/learn).
8. Supplied project proposal. *KusalProjectProposal.pdf* (project background and proposed direction; the copy supplied with the project files).
9. Supplied report example. *Prime Canteen (Roshik Maharjan).pdf* (format reference only; not a source of Smart City requirements or findings).

## Appendices to prepare

- Appendix A: screenshots of sign-up, issue creation, resident issue detail, notifications, settings, and authority status controls.
- Appendix B: complete API endpoint catalogue and database dictionary from [System technical source](system_technical.md).
- Appendix C: evaluation record and sanitized runtime evidence from [Project evaluation source](project_evaluation.md).
- Appendix D: final rendered DFD, use-case, ERD, architecture, activity, sequence, and state diagrams from [System modelling source](system_modelling.md).
- Appendix E: requirements traceability matrix and the source revision used for the submission.


# System modelling

This chapter provides editable models and the reasoning needed to explain them in the report. The diagrams are written in Mermaid and can be rendered in a Mermaid-enabled editor or exported for a Word/PDF report. Each current-system model follows the inspected implementation; proposed capabilities are identified as future scope and must not be presented as existing behavior.

## Model catalogue

| Model | What it explains |
|---|---|
| Use-case model | Resident, ward-authority, and SMTP interactions with the application |
| Context data-flow diagram | The system boundary and information exchanged with external actors |
| Level-one data-flow diagram | Identity, report, discussion, notification, persistence, upload, and email processes |
| Entity-relationship diagram | Persistent records, ownership, cardinalities, and integrity boundaries |
| Component architecture | Browser, shared client, PHP API, MySQL, file storage, and SMTP in local development |
| Issue-creation activity | Validation, transactional writes, rollback behavior, and post-commit email |
| Creation and status sequences | Cross-component order for resident submission and authority action |
| Report status state model | Permitted status changes and information retained in history |

For an academic report, pair each exported diagram with a short explanation of its boundary, actors, data stores, and important design decisions. The model should be read as a description of this implementation, not as a deployment claim or a promise of a future service.

## 1. Use-case model

Resident and ward-authority roles share the authenticated application functions. Authorities land in a ward-scoped Officer Queue with work counts, filters, paging, inline status controls, and a status history view. The API repeats role and ward checks, and authority accounts cannot change their assigned ward through profile settings.

```mermaid
flowchart LR
    R[Resident]
    A[Ward authority]
    M((ComplainKendra web application))
    SMTP[SMTP email service]

    R --- U1([Register and verify email])
    R --- U2([Sign in and manage profile])
    R --- U3([Create issue report])
    R --- U4([Browse ward reports and own reports])
    R --- U5([Search and filter reports])
    R --- U6([View report and discussion])
    R --- U7([Comment, reply, and upvote])
    R --- U8([Read and manage notifications])
    R --- U9([Set email and browser preferences])

    A --- U2
    A --- U4
    A --- U5
    A --- U6
    A --- U7
    A --- U8
    A --- U9
    A --- U10([Change status in own ward])

    U1 -. verification email .-> SMTP
    U3 -. creator receipt .-> SMTP
    U7 -. report creator activity email .-> SMTP
    U10 -. report creator status email .-> SMTP

    U1 --- M
    U2 --- M
    U3 --- M
    U4 --- M
    U5 --- M
    U6 --- M
    U7 --- M
    U8 --- M
    U9 --- M
    U10 --- M
```

## 2. Context data-flow diagram (Level 0)

This context view treats the application as one process. Report operations and response information are exchanged with residents and authorities. SMTP is external; it receives addressed messages but does not decide report state.

```mermaid
flowchart LR
    RES[Resident]
    AUTH[Ward authority]
    APP((0. ComplainKendra civic reporting system))
    SMTP[SMTP provider]

    RES -->|Registration, verification code, report fields, photos, comments, votes, settings| APP
    APP -->|Session result, report ticket, ward feed, report detail, comments, notifications, validation errors| RES
    AUTH -->|Credentials, status choice, resolution summary, comments| APP
    APP -->|Ward issue list, report detail, follower updates, action result or authorization error| AUTH
    APP -->|Verification code and report-creator event email| SMTP
    SMTP -->|Accepted or rejected transport response| APP
```

### Boundary explanation

- Residents and authorities use the same browser-based application; their API permissions differ.
- The system stores app data in MySQL and uploaded images on the server. Those internal stores are expanded in the Level 1 model.
- Email transport is an external dependency. A successful SMTP response does not guarantee that the recipient's provider places a message in the inbox.
- No data flow to a map/geocoder, city work-order system, mobile push provider, or municipal dispatch system exists in the current implementation.

## 3. Level 1 data-flow diagram

The Level 1 view decomposes major application responsibilities. The notification store is populated by report, comment, and status events; the browser retrieves deltas using the authenticated account. Email is attempted after the related database transaction has committed.

```mermaid
flowchart LR
    RES[Resident]
    AUTH[Ward authority]
    SMTP[SMTP provider]

    P1((1. Identity and profile))
    P2((2. Report management))
    P3((3. Discussion and votes))
    P4((4. Notification selection and persistence))
    P5((5. Notification retrieval and settings))
    P6((6. SMTP message delivery))

    D1[(D1 Users, wards, settings, verification)]
    D2[(D2 Reports and report photos)]
    D3[(D3 Comments and upvotes)]
    D4[(D4 Notification rows)]
    F1[(Server upload directory)]

    RES -->|Credentials, profile, verification| P1
    AUTH -->|Credentials and profile| P1
    P1 <--> D1
    P1 -->|Session and user settings| RES
    P1 -->|Session and user settings| AUTH

    RES -->|Report form and images| P2
    RES -->|Ward feed, own issues, search| P2
    AUTH -->|Ward report list / detail request| P2
    AUTH -->|New status and resolution summary| P2
    P2 <--> D1
    P2 <--> D2
    P2 --> F1
    F1 -->|Image path and file| P2
    P2 -->|Ticket, report view, status response| RES
    P2 -->|Report view and status response| AUTH
    P2 -->|Create or status event with actor/report| P4

    RES -->|Comment, reply, report vote| P3
    AUTH -->|Comment, reply, report vote| P3
    P3 <--> D1
    P3 <--> D2
    P3 <--> D3
    P3 -->|Comment and updated thread| RES
    P3 -->|Comment and updated thread| AUTH
    P3 -->|Comment event and recipient context| P4

    P4 --> D4
    D1 -->|Verified recipients and email preferences| P4
    D2 -->|Report owner and ward scope| P4
    D3 -->|Comment and vote follower IDs| P4
    P4 -->|Eligible recipient, message content| P6
    P5 <--> D4
    P5 <--> D1
    RES -->|Read, delete, clear, preference changes| P5
    AUTH -->|Read, delete, clear, preference changes| P5
    P5 -->|Feed, unread count, delta cursor| RES
    P5 -->|Feed, unread count, delta cursor| AUTH

    P6 -->|SMTP envelope and message| SMTP
    SMTP -->|Accepted / rejected response| P6
```

## 4. Entity-relationship diagram

This is the implemented logical data model. It includes status transition history. It does not contain separate department, team, assignment, push-subscription, or notification-delivery entities.

```mermaid
erDiagram
    WARDS ||--o{ USERS : contains
    USERS ||--o| USER_SETTINGS : configures
    USERS ||--o| EMAIL_VERIFICATIONS : verifies
    USERS ||--o{ REPORTS : submits
    WARDS ||--o{ REPORTS : scopes
    REPORTS ||--o{ REPORT_STATUS_HISTORY : tracks
    USERS o|--o{ REPORT_STATUS_HISTORY : acts
    REPORTS ||--o{ REPORT_PHOTOS : has
    REPORTS ||--o{ REPORT_UPVOTES : receives
    USERS ||--o{ REPORT_UPVOTES : casts
    REPORTS ||--o{ COMMENTS : discusses
    USERS ||--o{ COMMENTS : writes
    COMMENTS o|--o{ COMMENTS : parent_of
    COMMENTS ||--o{ COMMENT_UPVOTES : receives
    USERS ||--o{ COMMENT_UPVOTES : casts
    USERS ||--o{ NOTIFICATIONS : receives
    USERS o|--o{ NOTIFICATIONS : triggers
    REPORTS o|--o{ NOTIFICATIONS : concerns

    WARDS {
        int id PK
        varchar name UK
        varchar city
        decimal center_lat
        decimal center_lng
    }
    USERS {
        int id PK
        varchar email UK
        varchar password_hash
        enum role
        int ward_id FK
        varchar organisation
        datetime email_verified_at
    }
    USER_SETTINGS {
        int user_id PK,FK
        boolean push_notifications
        boolean email_updates
        boolean sms_alerts
    }
    EMAIL_VERIFICATIONS {
        int user_id PK,FK
        varchar code_hash
        datetime expires_at
        tinyint attempts
        tinyint sends
        datetime sent_at
    }
    REPORTS {
        int id PK
        varchar ticket_id UK
        int user_id FK
        int ward_id FK
        enum category
        varchar title
        varchar description
        varchar location
        decimal latitude
        decimal longitude
        enum status
        varchar resolution_summary
        varchar resolved_by
        datetime resolved_at
    }
    REPORT_STATUS_HISTORY {
        int id PK
        int report_id FK
        enum from_status
        enum to_status
        varchar resolution_summary
        int actor_user_id FK
        datetime created_at
    }
    REPORT_PHOTOS {
        int id PK
        int report_id FK
        varchar url
        tinyint position
    }
    REPORT_UPVOTES {
        int report_id PK,FK
        int user_id PK,FK
    }
    COMMENTS {
        int id PK
        int report_id FK
        int parent_comment_id FK
        int user_id FK
        varchar body
        datetime created_at
    }
    COMMENT_UPVOTES {
        int comment_id PK,FK
        int user_id PK,FK
    }
    NOTIFICATIONS {
        int id PK
        int user_id FK
        enum type
        int actor_id FK
        int report_id FK
        varchar title
        varchar body
        boolean is_read
        datetime created_at
    }
```

### Cardinality and integrity interpretation

- A ward may contain many users and reports; each user and report belongs to one ward.
- A report has one author and can have multiple photos, votes, comments, notifications, and status-history records.
- A comment belongs to one report and one author. A reply may reference one parent comment; a parent can have several replies.
- User settings and email verification are keyed by user ID, so each account can have at most one row of each at a time.
- Vote tables have composite primary keys `(report_id, user_id)` and `(comment_id, user_id)`.
- A notification has one recipient, an optional actor, and an optional report reference. Actor deletion sets the actor to null; several other deletion relationships cascade as declared in the schema.
- `reports.status` is the current value. `report_status_history` preserves each new submission state and every later accepted status transition; older records are not backfilled.

## 5. Component and development architecture

```mermaid
flowchart TB
    subgraph Browser[Resident or ward-authority browser]
        UI[React pages and components]
        CLIENT[Central API client: src/lib/storage.js]
        POLL[Notification poller and toast]
        UI --> CLIENT
        POLL --> CLIENT
    end

    subgraph LocalDev[Current local development topology]
        VITE[Vite development server]
        PHP[PHP built-in server and API router]
        MYSQL[(MySQL: complainkendra)]
        FILES[(api/uploads directory)]
        VITE -->|/api proxy| PHP
        PHP --> MYSQL
        PHP --> FILES
    end

    SMTP[Configured external SMTP service]

    CLIENT -->|HTTP JSON with same-origin session cookie| VITE
    PHP -->|TLS SMTP, configured port| SMTP
```

In local development, the browser visits the Vite app and Vite forwards `/api` requests to PHP. The `npm start` helper launches both local services. The built-in PHP server and Vite proxy describe a development environment; they should not be presented as the final production deployment diagram. Production may use a reverse proxy/web server, TLS termination, PHP-FPM or another supported PHP host, managed MySQL, durable file storage, and separate secret/monitoring services after those decisions are actually made.

## 6. Activity model — create an issue

```mermaid
flowchart TD
    S([Start]) --> A[Resident opens new report form]
    A --> B[Enter category, title, description, typed location, optional photos]
    B --> C{Client fields valid?}
    C -- No --> E[Show field error and retain input]
    E --> B
    C -- Yes --> D[POST /api/reports with session cookie]
    D --> F{Authenticated and server validation passes?}
    F -- No --> G[Return API error; no report is committed]
    G --> Z([End])
    F -- Yes --> H[Store image files and begin database transaction]
    H --> I[Insert ticket, report, photos, and in-app alerts]
    I --> J{Database work succeeded?}
    J -- No --> K[Rollback and remove new uploaded files]
    K --> G
    J -- Yes --> L[Commit report and notifications]
    L --> M[Attempt SMTP receipt and ward alerts]
    M --> N{SMTP accepted message?}
    N -- No --> O[Log failure; leave report committed]
    N -- Yes --> P[Continue after SMTP accepts]
    O --> Q[Return created report]
    P --> Q
    Q --> R[Open report detail page]
    R --> T([End])
```

## 7. Sequence model — report creation and notifications

```mermaid
sequenceDiagram
    actor Resident
    participant UI as React browser
    participant API as PHP API / report route
    participant DB as MySQL
    participant Mail as SMTP provider

    Resident->>UI: Submit report form and optional photos
    UI->>API: POST /api/reports with session cookie
    API->>DB: Validate session, load user ward
    API->>API: Validate fields and store image files
    API->>DB: BEGIN; insert report, photos, notification rows
    API->>DB: COMMIT
    API->>DB: Resolve report creator and check verified email preference
    opt SMTP configured and recipients eligible
        API->>Mail: TLS SMTP: detailed issue receipt to creator's registered email
        alt SMTP accepts the message
            Mail-->>API: Accepted response
        else SMTP rejects or transport fails
            Mail-->>API: Error or connection failure
            API->>API: Log creator email failure; do not roll back report
        end
    end
    API-->>UI: 201 created report payload
    UI-->>Resident: Show the new report detail page
    loop While authenticated app remains open
        UI->>API: GET /api/notifications/updates?after=cursor
        API->>DB: Read new rows and unread count for this user
        API-->>UI: New notifications, count, next cursor
        UI-->>Resident: Update badge and display in-app toast
    end
```

## 8. Sequence model — authority status update

```mermaid
sequenceDiagram
    actor Officer as Ward authority
    participant UI as Report detail page
    participant API as PHP API / status route
    participant DB as MySQL
    participant SMTP as SMTP provider
    actor Creator as Report creator
    actor Followers as Report owner and followers

    Officer->>UI: Choose status and optional resolution note
    UI->>API: POST /api/reports/{id}/status
    API->>DB: Load report and officer role/ward
    alt Caller is not an authority for this ward
        API-->>UI: 403 authorization error
    else Caller is authorized
        API->>API: Validate status; require note if resolving
        API->>DB: BEGIN; lock report; update current state; append status event and follower notifications
        API->>DB: COMMIT
        API->>DB: Resolve creator from reports.user_id and check email preference
        opt Creator email verified, updates enabled, SMTP configured
            API->>SMTP: Send status and resolution details to creator's registered email
            SMTP-->>API: Accepted response or transport error
            API-->>Creator: Status email
        end
        API-->>UI: Updated report payload
        UI-->>Officer: Show saved status and confirmation
        UI-->>Followers: Notification appears on their next poll
    end
```

## 9. Report status model

The database has three current values. The UI allows selecting any different value, and the API validates the enum and role/ward, but the server does not enforce a strict forward-only transition. Consequently, the diagram shows the currently permitted transitions rather than assuming that reopening or skipping a state is impossible.

```mermaid
stateDiagram-v2
    [*] --> Pending: report created
    Pending --> InProgress: authority in same ward
    Pending --> Resolved: authority + required summary
    InProgress --> Pending: authority reopens / returns to queue
    InProgress --> Resolved: authority + required summary
    Resolved --> Pending: authority reopens / returns to queue
    Resolved --> InProgress: authority resumes work

    note right of Resolved
      Current summary, resolved_by and resolved_at are stored.
      Leaving Resolved clears those fields.
      Later status transitions are retained in report_status_history with actor and time.
      Records created before tracking was enabled have no backfilled events.
    end note
```

## 10. Future target models to add only when designed

If the project proceeds with the proposal's map and department routing, add a separate model containing the chosen map/geocoding provider, ward boundary polygons, location accuracy/fallback decisions, and the department-routing decision point. If assignment is added, include department/team/assignee records and an assignment history. If durable push is added, include subscription lifecycle and endpoint/token invalidation. If notification retries are added, show an outbox/worker and delivery-state table. These processes are not hidden details of the current app; they are additional system behavior.


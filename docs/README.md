# Smart City / ComplainKendra report source

This folder contains five editable Markdown sources for preparing the project report. The material is written for this civic reporting application and is grounded in the current repository. It distinguishes the proposal's intended direction from functionality present in the code.

## Source documents

1. [documentation.md](documentation.md) — Integrated report draft: preliminary pages, abstract, introduction, background study, and summary material for the later chapters.
2. [system_modelling.md](system_modelling.md) — Detailed current-system models: context and data flow, actors and use cases, data relationships, components, activities, sequences, and status behavior.
3. [system_technical.md](system_technical.md) — Technical reference: architecture, codebase responsibilities, request handling, database dictionary, API, authentication, report operations, notifications, email, configuration, and implementation limitations.
4. [project_analysis.md](project_analysis.md) — Report-ready system analysis: problem context, stakeholders, objectives, scope, functional analysis, end-to-end operating narratives, feasibility, constraints, and design rationale.
5. [project_evaluation.md](project_evaluation.md) — Report-ready evaluation: implementation evidence, recorded verification, objective-to-evidence review, notification-path analysis, limitations, future recommendations, and conclusion.

## Recommended use in the final report

Arrange the report in the sequence required by the department. A practical chapter mapping is:

| Final report section | Source |
|---|---|
| Preliminaries and Chapters 1–2 | documentation.md |
| Chapter 3: system analysis and design | project_analysis.md, then system_modelling.md |
| Chapter 4: technical design and implementation | system_technical.md |
| Chapter 4: evaluation and verification evidence | project_evaluation.md |
| Chapter 5: conclusion and recommendations | project_evaluation.md; use the concise summary in documentation.md where helpful |

The supplied Prime Canteen report was used only as a formatting and chapter-organization reference. Its canteen features, database, diagrams, and findings do not describe Smart City and have not been reused as project content. The supplied project proposal is used to explain the original motivation and future direction. The implemented code is the source of truth for claims about current behavior.

## Model and evidence conventions

- **Implemented** means a corresponding behavior or data structure exists in the inspected source.
- **Recorded verification** means an earlier audit document records a check and date. It is not represented as a new check unless explicitly stated.
- **Not demonstrated** means the repository alone does not prove successful operation, inbox delivery, adoption, or measured impact.
- **Future recommendation** means additional design or development is needed before the capability can be claimed.

The main documentation file includes a report-wide draft. The other four files provide deeper chapter-ready material; use them to expand or replace the shorter corresponding sections in the main draft rather than pasting duplicate passages into the final report. Mermaid diagrams in system_modelling.md are editable source diagrams. Render them with a Mermaid-capable editor or export them as images before inserting them into a Word/PDF report. Recheck numbering and legibility after export.

## Before submission

- Replace personal, institution, programme, supervisor, and submission-date fields in documentation.md.
- Confirm project dates, methodology, runtime versions, and any survey details from original records.
- Add actual browser, authority-access, and controlled-mailbox evidence to the evaluation chapter; do not turn expected behavior into claimed results.
- Use a dedicated test account and redact addresses, tokens, cookies, passwords, SMTP credentials, and verification codes from screenshots or logs.
- Verify current features against the exact submitted revision. Do not run the database setup script against data that must be preserved; it drops and recreates the schema.
- Convert references to the institution's required citation style and verify the final bibliography.

No SMTP secret values from api/.env are included in these documents.

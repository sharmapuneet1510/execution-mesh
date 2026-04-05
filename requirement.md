# AI Delivery Tracker / ExecPlane
## Full Requirements Specification

Version: 1.0  
Status: Draft for implementation  
Document Type: Product Requirements + Functional Specification + AI Execution Contract

---

## 1. Purpose

Build a web-based delivery tracking platform similar to Jira, but designed specifically for AI-assisted software delivery.

This platform is **not** the execution engine.  
It is the **system of record, planning layer, review layer, and execution control plane**.

Execution is performed by **Claude Code**.  
Optional local AI support such as **Ollama** may be used for requirement improvement, story translation, test case suggestions, and quality analysis.

The platform must support:
- requirement intake
- review workflow
- business-to-technical translation
- project / epic / story / task / subtask / bug hierarchy
- dashboard and boards
- bulk story upload
- Claude-driven execution tracking
- status updates from UI and AI
- bug-driven reopening of stories
- API-first interaction for Claude

---

## 2. Product Vision

The application should act as a **control plane for software delivery**, where:

- humans create and review work
- AI helps refine work
- Claude Code picks only approved executable work
- Claude Code plans, decomposes, implements, and updates progress
- the app tracks the complete lifecycle with full auditability

---

## 3. Core Principles

1. **The app does not execute code changes itself**
   - Claude Code executes work externally in repositories, files, and dev environments.
   - The app tracks and governs the work.

2. **Only executable items should be exposed to Claude**
   - Claude must never pick raw, unclear, or unreviewed items.

3. **Every story has two requirement layers**
   - Business Requirement
   - Technical Translation for AI

4. **Bugs are first-class work items**
   - A bug can reopen a story.
   - Claude can pick executable bugs.

5. **The app must be API-first**
   - Claude interacts with the app through APIs.
   - UI and APIs must remain consistent.

6. **All changes must be traceable**
   - Every status change, comment, plan, and closure must be audit logged.

---

## 4. In Scope

### 4.1 Core Modules
- authentication and role-based access
- project management
- epic management
- story management
- task and subtask management
- bug management
- comments and activity log
- dashboards and board views
- bulk upload
- story review workflow
- AI technical translation
- AI recommendations
- AI-generated test case suggestions
- Claude work queue APIs
- claim / release / heartbeat / progress APIs
- completion summary tracking
- attachments and links
- containerized deployment
- PostgreSQL persistence

### 4.2 Optional/Extensible Modules
- notification center
- email alerts
- Slack integration
- GitHub/GitLab link integration
- merge request linkage
- Confluence links
- release/version tracking
- time estimates and reporting
- analytics and SLA metrics

---

## 5. Out of Scope for Initial MVP

- direct code editing inside the app
- repository mutation by backend
- advanced source control workflows
- full CI/CD orchestration
- automated approvals without governance
- enterprise SSO in first cut unless explicitly added
- full test execution platform

---

## 6. Primary Actors

### 6.1 Human Actors
- Admin
- Product Owner / Manager
- Business Analyst / Reviewer
- Developer
- QA
- Viewer

### 6.2 AI Actors
- Claude Code
- Optional local AI helper through Ollama

---

## 7. Work Item Model

The system must support the following item types.

### 7.1 Project
Top-level container for delivery work.

### 7.2 Epic
High-level initiative within a project.

### 7.3 Story
Represents a user/business requirement. Contains business and technical sections.

### 7.4 Task
Executable work unit under a story or epic.

### 7.5 Subtask
Granular work unit under a task or story-generated execution plan.

### 7.6 Bug
Defect item linked to story/task/subtask/release/test case.

---

## 8. Hierarchy Model

Supported hierarchy:

- Project
  - Epic
    - Story
      - Task
        - Subtask

Additionally:
- Bug may link to Story
- Bug may link to Task
- Bug may link to Subtask
- Bug may link to Release/Test Case in future

The UI must expose this hierarchy clearly.

---

## 9. Requirement Model

Every Story must contain two distinct sections.

### 9.1 Part A: Business Requirement
Used by business users, product, BA, QA, managers.

Fields:
- business title
- business summary
- business objective
- business description
- business actor / user persona
- business value
- business acceptance criteria
- business rules
- business notes
- priority
- criticality

### 9.2 Part B: Technical Translation for AI
Used by Claude Code and technical stakeholders.

Fields:
- technical summary
- execution scope
- impacted repositories
- impacted modules
- API impact
- DB impact
- UI impact
- validation rules
- edge cases
- dependencies
- constraints
- non-functional requirements
- test guidance
- suggested subtasks
- Claude execution notes

### 9.3 Requirement Principle
Business users should not need to write AI-ready technical prompts manually.  
The system should help generate and store the technical translation.

---

## 10. Status Model

### 10.1 Story Lifecycle
- Draft
- Uploaded
- Under Review
- Needs Clarification
- Approved
- Ready for Execution
- In Progress
- In Review
- Reopened
- Done
- Cancelled

### 10.2 Bug Lifecycle
- New
- Triaged
- Ready for Execution
- In Progress
- Fixed
- In QA
- Reopened
- Done
- Rejected
- Deferred

### 10.3 Task/Subtask Lifecycle
- Ready for Execution
- Planning
- In Progress
- Blocked
- In Review
- Done
- Cancelled

### 10.4 Core Rule
Claude may pick only items explicitly exposed as:
- Ready for Execution

Not allowed for pickup:
- Draft
- Uploaded
- Under Review
- Needs Clarification
- Approved
- Blocked
- Done
- Cancelled
- Rejected
- Deferred

---

## 11. Story Intake Workflow

### 11.1 Manual Story Creation
1. User creates story in UI
2. Story starts as Draft or Under Review based on user action
3. AI can suggest improvements
4. Reviewer validates completeness
5. Story moves to Approved
6. Reviewer/manager explicitly sets Ready for Execution
7. Claude becomes eligible to pick resulting execution item

### 11.2 Bulk Upload Workflow
Bulk import should support:
- CSV
- Excel
- JSON

Steps:
1. User uploads file
2. System parses rows
3. User maps columns to fields
4. Validation runs
5. Stories created as Uploaded
6. User/reviewer reviews items
7. Status moves through Under Review / Needs Clarification / Approved
8. Eligible items move to Ready for Execution

### 11.3 Intake Review Checks
System should validate:
- missing title
- missing description
- missing acceptance criteria
- duplicate possibility
- missing priority or criticality
- missing module / repo mapping if required
- broad or ambiguous scope
- dependencies not defined
- not testable as written

---

## 12. Review Workflow

### 12.1 Review Objectives
Before execution, the story must be:
- understandable
- scoped
- testable
- dependency-aware
- mapped technically

### 12.2 Reviewer Actions
From UI, reviewer should be able to:
- edit story
- request clarification
- approve
- mark ready for execution
- remove ready for execution
- split story
- convert suggestions to subtasks
- trigger technical translation generation

### 12.3 Quality Scoring
The system may produce a quality score based on:
- clarity
- completeness
- testability
- dependency awareness
- technical readiness

---

## 13. Execution Workflow

### 13.1 High-Level Flow
1. Claude queries next executable item
2. Claude reads full work item details
3. Claude reads business + technical context
4. Claude checks subtasks and dependencies
5. Claude sets item to Planning if decomposition needed
6. Claude writes execution plan
7. Claude creates subtasks if needed
8. Claude updates status to In Progress
9. Claude executes work outside the app
10. Claude posts progress updates
11. Claude closes subtasks
12. Claude adds completion summary
13. Claude marks item Done or In Review depending on policy
14. Claude requests next item

### 13.2 Planning Rule
If work is large, multi-step, or cross-module, Claude must create subtasks first.

### 13.3 Completion Rule
Parent item must not move to Done while required subtasks remain open.

---

## 14. Bug Workflow

### 14.1 Bug Creation Sources
A bug can be created:
- manually by QA
- manually by business/user
- from a story page
- from a task page
- from a subtask page
- from failed validation
- by Claude if a defect is found

### 14.2 Bug Fields
- title / summary
- description
- steps to reproduce
- expected result
- actual result
- severity
- priority
- environment
- linked story/task/subtask
- attachments
- module/repo
- notes
- status

### 14.3 Bug Triage
Bug should move:
- New → Triaged → Ready for Execution

### 14.4 Critical Rule: Bug Reopens Story
When a linked bug moves to Ready for Execution:
- linked parent story must move to Reopened if previously in Done, In Review, or equivalent closed state
- activity entries must be added to both story and bug
- bug becomes available to Claude if executable

### 14.5 After Bug Fix
When bug is fixed and validated:
- story may move to In Review automatically if all linked executable bugs are resolved
- final close remains subject to human/QA validation unless policy states otherwise

---

## 15. Claude Execution Contract

### 15.1 Claude Responsibilities
Claude Code must:
- query next executable work item
- read both business and technical requirement sections
- respect dependencies
- plan before implementation when needed
- create subtasks for large work
- update status throughout execution
- add progress comments
- mark blocked if necessary
- close subtasks
- add completion summary
- mark parent appropriately
- continue with next eligible item

### 15.2 Claude Restrictions
Claude must not:
- pick non-ready items
- close incomplete items
- skip tracker updates
- ignore dependencies
- mark ambiguous work as done
- mark intake items ready for execution unless permitted by policy

### 15.3 Claude on Reopened Story
If a bug linked to a story is Ready for Execution:
- parent story may be Reopened
- Claude should usually execute the bug item as the primary work item
- reopened story provides context and visibility

---

## 16. AI Assistance Features

Optional AI assistance, including Ollama-backed local models, should support:

### 16.1 Story Improvement
- suggest clearer wording
- suggest missing AC
- highlight ambiguity
- suggest edge cases
- suggest risks

### 16.2 Technical Translation Generation
- convert business requirement into AI-ready technical summary
- identify modules, APIs, DB changes, UI changes
- suggest validation rules and dependencies

### 16.3 Test Case Suggestion
- manual cases
- one-line regression cases
- API test ideas
- UI test ideas
- negative scenarios
- edge cases

### 16.4 Subtask Suggestion
- break broad stories into execution-ready chunks

### 16.5 Risk Analysis
- flag broad work
- missing dependencies
- missing testability
- potential cross-team impact

---

## 17. UI Requirements

### 17.1 General UI Principles
The UI must be:
- enterprise-grade
- easy to understand
- hierarchy-aware
- board-friendly
- audit-friendly
- responsive enough for standard desktop usage

### 17.2 Suggested Layout
- Left navigation sidebar
- Top bar with search, create, notifications, profile
- Main content area
- Optional right-side AI/context panel

---

## 18. Required Screens

### 18.1 Dashboard
Must display:
- total open items
- items by status
- critical items
- blocked items
- reopened stories
- bugs by stage
- AI active items
- recent activity
- quality/review metrics

### 18.2 Project List / Project Detail
Must display:
- projects
- summary counts
- related epics
- progress metrics
- execution health

### 18.3 Epic View
Must show:
- linked stories
- linked bugs
- execution progress
- counts by status

### 18.4 Story Intake Board
Columns:
- Draft
- Uploaded
- Under Review
- Needs Clarification
- Approved
- Ready for Execution

### 18.5 Execution Board
Columns:
- Ready for Execution
- In Progress
- Blocked
- In Review
- Done

### 18.6 Bug Board
Columns:
- New
- Triaged
- Ready for Execution
- In Progress
- Fixed
- In QA
- Reopened
- Done

### 18.7 Story Detail Page
Should include tabs or sections:
- Business Requirement
- Technical Translation
- Execution
- Linked Bugs
- Comments
- Activity

Actions:
- Save
- Submit for Review
- Approve
- Mark Ready for Execution
- Remove Ready
- Translate for Claude
- Suggest Test Cases
- Suggest Subtasks
- Link Bug

### 18.8 Bug Detail Page
Should include:
- summary
- repro steps
- expected vs actual
- severity
- linked parent
- status transitions
- technical notes
- attachments
- comments
- activity

### 18.9 Task Detail Page
Should include:
- status
- owner
- priority
- criticality
- plan
- subtasks
- progress
- completion summary

### 18.10 Bulk Upload Page
Should include:
- file upload
- mapping table
- preview
- validation results
- import action
- error download

### 18.11 Review Console
Should support:
- bulk approve
- bulk clarification
- bulk mark ready
- bulk assign
- bulk update priority/criticality

### 18.12 Claude Activity Console
Should show:
- currently claimed items
- latest plans
- progress comments
- blocked reasons
- heartbeat
- completion summaries

---

## 19. UI Actions and Permissions

### 19.1 Status Updates from UI
The UI must allow authorized users to update:
- story status
- bug status
- task status
- subtask status
- ready for execution state

### 19.2 Role Permissions

#### Admin
Full access.

#### Product Owner / Manager
- create/edit/approve stories
- mark ready for execution
- reprioritize
- review completion
- reopen items

#### Reviewer / BA
- review requirements
- request clarification
- approve or reject
- refine business requirements
- refine technical translation

#### Developer
- update progress
- comment
- create technical subtasks
- view requirements
- close assigned work if allowed

#### QA
- create bugs
- triage bugs
- move bug to ready for execution
- validate fixed items
- reopen bugs

#### Viewer
Read-only.

#### Claude Agent
- claim executable items
- read full details
- create plan
- create subtasks
- update progress
- mark blocked
- mark done/in review per workflow

---

## 20. Functional Requirements

### 20.1 Authentication and Access
- login/logout
- role-based authorization
- protected endpoints
- secure session/JWT support

### 20.2 Project Management
- create project
- edit project
- archive project
- list projects
- assign members (future optional)

### 20.3 Epic Management
- create epic
- edit epic
- link to project
- view related stories and bugs

### 20.4 Story Management
- create story
- edit story
- move through review lifecycle
- store business requirement
- store technical translation
- link to epic/project
- link related tasks and bugs

### 20.5 Task/Subtask Management
- create task
- create subtask
- assign parent-child relationship
- update statuses
- comments and plan storage
- completion summary

### 20.6 Bug Management
- create bug
- triage bug
- update bug status
- link to parent
- reopen story when applicable

### 20.7 Commenting
- add comments from UI
- add comments from Claude
- distinguish author type
- timestamp all comments

### 20.8 Activity Logging
Every significant action must produce an activity event, including:
- create
- update
- status change
- claim
- release
- plan creation
- subtask creation
- closure
- bug linkage
- reopen actions

### 20.9 Attachments and Links
Allow storage of:
- file metadata
- screenshots
- document links
- MR/PR links
- repo paths
- external references

### 20.10 Search and Filter
Support search by:
- title
- id
- status
- priority
- criticality
- type
- project
- epic
- assignee
- created by
- linked item

### 20.11 Bulk Operations
Support bulk:
- approve
- mark ready
- assign
- status update
- move to clarification
- reprioritize

---

## 21. API Requirements

The application must expose APIs for both UI and Claude.

### 21.1 Core API Categories
- auth APIs
- project APIs
- epic APIs
- story APIs
- task APIs
- subtask APIs
- bug APIs
- comment APIs
- activity APIs
- attachment APIs
- bulk upload APIs
- AI helper APIs
- Claude agent APIs

### 21.2 Claude Agent APIs
Required capabilities:
- get next executable item
- get current claimed item
- claim item
- release item
- get full item detail
- add plan
- create subtasks
- add comments
- update status
- send heartbeat
- add completion summary

### 21.3 OpenAPI
Backend must expose:
- OpenAPI/Swagger spec
- machine-readable endpoint contract
- clear schemas for request/response

---

## 22. Suggested API Endpoints

### 22.1 Story APIs
- POST /api/stories
- GET /api/stories/{id}
- PATCH /api/stories/{id}
- PATCH /api/stories/{id}/status
- POST /api/stories/{id}/technical-translation/generate
- PATCH /api/stories/{id}/technical-translation

### 22.2 Bulk Upload
- POST /api/stories/bulk-upload
- POST /api/stories/bulk-validate
- POST /api/stories/bulk-promote-ready

### 22.3 Bug APIs
- POST /api/bugs
- GET /api/bugs/{id}
- PATCH /api/bugs/{id}
- PATCH /api/bugs/{id}/status

### 22.4 Task/Subtask APIs
- POST /api/tasks
- GET /api/tasks/{id}
- POST /api/tasks/{id}/subtasks
- PATCH /api/subtasks/{id}/status
- POST /api/tasks/{id}/plan
- POST /api/tasks/{id}/completion-summary

### 22.5 Comments/Activity
- POST /api/work-items/{id}/comments
- GET /api/work-items/{id}/comments
- GET /api/work-items/{id}/activity

### 22.6 Claude APIs
- GET /api/agent/work-items/next
- GET /api/agent/work-items/current
- POST /api/work-items/{id}/claim
- POST /api/work-items/{id}/release
- POST /api/agent/heartbeat
- PATCH /api/work-items/{id}/status
- POST /api/work-items/{id}/comments
- POST /api/work-items/{id}/plan
- POST /api/work-items/{id}/subtasks/bulk
- POST /api/work-items/{id}/completion-summary

---

## 23. Data Model Requirements

### 23.1 Core Entities
- users
- roles
- projects
- epics
- stories
- technical_translations
- tasks
- subtasks
- bugs
- comments
- activities
- attachments
- labels
- dependencies
- claims
- plans
- completion_summaries
- heartbeats

### 23.2 Key Logical Fields
Each work item should support:
- id
- type
- title
- description
- status
- priority
- criticality
- created_by
- updated_by
- created_at
- updated_at

Stories must additionally support:
- business requirement fields
- technical translation fields
- readiness state
- parent epic/project linkage

Bugs must additionally support:
- repro steps
- expected result
- actual result
- severity
- linked parent reference

---

## 24. Containerization Requirements

The full system should be containerized.

### 24.1 Required Containers
- frontend
- backend
- ai-orchestrator (optional but recommended)
- postgres
- adminer or pgadmin for DB viewing

### 24.2 Recommended Compose Services
- app-frontend
- app-backend
- app-orchestrator
- app-postgres
- app-adminer

### 24.3 Persistence
Postgres data must be stored in a named Docker volume.

Example requirement:
- database survives container restart
- app can reconnect on startup
- admin can inspect DB using Adminer or psql

---

## 25. PostgreSQL Visibility Requirement

User must be able to inspect PostgreSQL data using either:
- Adminer web UI
- pgAdmin optional
- psql inside container
- external DB client if port is exposed

The system documentation must include:
- default DB connection details
- how to open Adminer
- how to run psql
- how to inspect tables
- how to back up volume data if needed

---

## 26. Non-Functional Requirements

### 26.1 Auditability
Every important action must be traceable.

### 26.2 Reliability
Status updates must be resilient and safe to retry.

### 26.3 Security
- authenticated access
- role-based permissions
- no unrestricted anonymous write APIs
- secure secret handling

### 26.4 Performance
System should support moderate team scale for MVP, with straightforward scaling later.

### 26.5 Usability
UI must be understandable for business, QA, and technical users.

### 26.6 Maintainability
Clear module boundaries. API-first design.

### 26.7 Extensibility
Design should allow future connectors, MR links, notifications, and analytics.

---

## 27. Acceptance Criteria for the Product

The system will be considered functionally successful when:

1. A user can create a story with both business and technical sections.
2. A user can bulk upload stories and review them in UI.
3. A reviewer can move stories through review states.
4. Only Ready for Execution items are exposed to Claude.
5. Claude can claim an item, create a plan, create subtasks, post progress, and close work through APIs.
6. A bug can be created and linked to a story.
7. When a linked bug becomes Ready for Execution, the parent story automatically moves to Reopened.
8. UI reflects statuses accurately across boards and detail pages.
9. All significant actions are audit logged.
10. System runs in containers with PostgreSQL persistence.
11. User can inspect PostgreSQL data via Adminer or psql.

---

## 28. Suggested MVP Implementation Order

### Phase 1
- auth
- project/epic/story CRUD
- business + technical story model
- review workflow
- dashboard basics
- postgres persistence
- containerization

### Phase 2
- tasks/subtasks
- bug workflow
- reopened story logic
- board views
- comments/activity

### Phase 3
- Claude APIs
- claim/release/heartbeat
- plan/subtask/completion summary
- bulk upload

### Phase 4
- AI helper features through Ollama
- quality scoring
- test case suggestion
- translation assistance

---

## 29. Suggested Project Name Options

Working names:
- ExecPlane
- ExecuTrack AI
- ReqFlow AI
- DeliveryOS
- FlowForge AI

Recommended architecture-oriented product name:
- ExecPlane

---

## 30. Summary Statement

This platform is a Jira-like AI delivery control plane where:
- humans define and review work
- the system stores both business and technical requirement layers
- only explicitly executable work is offered to Claude
- Claude performs planning and execution externally
- the tracker remains the authoritative source for workflow, status, bugs, subtasks, and audit history


# Product Requirements Document — BIKIN PRD DENGAN AI

- Status: Draft for implementation
- Product type: Full-stack web application
- Primary platform: Responsive web, mobile-first
- Hosting target: Vercel
- AI provider: CIORA OpenAI-compatible REST API
- Fixed model: `go/gemini-3.8-flash` (server-side configuration)

## 1. Product overview

BIKIN PRD DENGAN AI helps users convert rough software ideas into structured, editable project plans and agent-ready documentation. Its main workspace combines an AI planning assistant with a node-based workflow canvas inspired by the supplied dark workflow screenshot.

The product is a planning/documentation tool, not an autonomous code execution environment.

## 2. Goals

1. Reduce the effort required to turn an idea into a clear software specification.
2. Keep the plan, workflow, and generated documents consistent.
3. Make project structure understandable through a visual canvas.
4. Export a handoff package suitable for coding agents such as Antigravity.
5. Protect API credentials and user project data.

## 3. Non-goals

- Allowing end users to enter arbitrary API keys or select providers/models.
- Exposing CIORA credentials in client-side code.
- Executing arbitrary shell commands or generated code.
- Automatically pushing to GitHub from the MVP.
- Claiming generated plans are verified implementations.

## 4. Users and permissions

### Anonymous visitor
- Can view landing page and product explanation.
- Must sign in before saving projects or using authenticated AI planning.

### Authenticated user
- Can create, view, edit, and delete only their own projects.
- Can use AI planning subject to server-side rate limits.
- Can edit workflow nodes and generated documents.
- Can export their own project documentation.

### Application server
- Validates sessions and input.
- Enforces ownership and usage limits.
- Calls CIORA using a server-only secret.
- Persists project data through Supabase.

## 5. Core user flows

### Flow A — create a project
1. User signs in.
2. Opens dashboard and selects New Project.
3. Enters project name and rough idea.
4. App creates a project record.
5. User enters the project workspace.

Acceptance:
- Project is associated with the authenticated user.
- Empty/invalid names are rejected with a clear message.
- User cannot access another user's project by changing an ID.

### Flow B — AI planning
1. User submits an idea or answers a planning question.
2. Browser sends the request to the app's `/api/ai/plan` endpoint.
3. Backend validates session, input size, rate limit, and project ownership.
4. Backend sends a structured prompt to CIORA.
5. Backend streams or returns the model response.
6. UI displays the response and allows the user to accept/edit it.
7. Accepted output is saved to the project.

Acceptance:
- Browser never receives the CIORA API key.
- Provider errors are normalized into safe, understandable messages.
- Requests have sensible timeouts and input/output limits.
- User can retry after transient errors without duplicating saved content.

### Flow C — workflow canvas
1. AI proposes phases and tasks from the accepted plan.
2. App converts structured task data into nodes and edges.
3. User can drag nodes, connect/disconnect nodes, rename nodes, edit descriptions, and change phase.
4. User can zoom, pan, and fit the graph to screen.
5. Changes are saved to the project.

Acceptance:
- Nodes have stable IDs.
- Edges cannot reference missing nodes.
- Canvas remains usable on mobile with a compact toolbar and accessible controls.
- Canvas state is persisted and restored.

### Flow D — document generation
1. User selects Generate Documents.
2. Backend receives the current approved project context.
3. AI returns structured document content or the app assembles deterministic templates from validated project data.
4. User previews and edits each document.
5. User exports selected documents or the full package as ZIP.

Required documents:
- `PRD.md`
- `BRIEF.md`
- `AGENTS.md`

Recommended supporting documents:
- `ARCHITECTURE.md`
- `DATA_MODEL.md`
- `SECURITY.md`
- `IMPLEMENTATION_PLAN.md`
- `.env.example` (placeholders only)
- `.gitignore`

Acceptance:
- Exported Markdown is valid UTF-8.
- ZIP contains only selected project documents.
- No environment secrets, session tokens, or private server configuration are included.
- User can inspect files before export.

## 6. Information architecture

- `/` — landing page
- `/login` — sign in
- `/signup` — account creation
- `/dashboard` — project list
- `/projects/[projectId]` — project overview
- `/projects/[projectId]/plan` — AI planning
- `/projects/[projectId]/workflow` — workflow canvas
- `/projects/[projectId]/documents` — document editor and export
- `/settings` — profile and account settings

## 7. UI/UX requirements

### Visual direction
- Dark navy/near-black workspace.
- Subtle dotted canvas grid.
- Muted slate node surfaces, thin connectors, restrained orange phase labels/accent.
- Clear hierarchy and compact node cards.
- Avoid excessive gradients, glassmorphism, glowing borders, and decorative clutter.
- Provide light/dark support only if it does not delay the core MVP; dark is the initial reference theme.

### Workflow canvas
- Full-height canvas area.
- Left/top navigation that does not obscure the graph.
- Node title, short description, phase badge, and status.
- Distinct node types: idea, decision, task, document, milestone.
- Controls: zoom in/out, fit view, minimap optional, undo/redo optional.
- On narrow screens, provide a list/outline fallback for editing nodes.

### Accessibility
- Keyboard-operable menus and dialogs.
- Visible focus indicators.
- Sufficient text contrast.
- Labels for icon-only controls.
- Do not communicate status by color alone.

## 8. Functional requirements

### Projects
- Create/read/update/delete project.
- Store title, description, status, timestamps, and owner.
- Confirm destructive deletion.

### AI planner
- Use fixed server-side provider/model configuration.
- Keep prompt templates versioned in source control.
- Support structured output with schema validation.
- Ask clarifying questions when key requirements are unknown.
- Mark assumptions explicitly rather than inventing facts.
- Keep a record of generated plan revisions.

### Workflow
- Store nodes and edges as validated JSON or normalized rows.
- Support create/update/delete nodes and edges.
- Persist viewport position/zoom.
- Validate graph references before saving.

### Documents
- Generate from approved project data.
- Support Markdown editing and preview.
- Track document version/update time.
- Export ZIP using safe file names.
- Do not include `.env` or secrets in any export.

### Account and data
- Supabase Auth.
- Row Level Security on all user-owned tables.
- Server-side authorization on every mutation and read of private data.
- Sign out and session expiry handling.

## 9. Suggested data model

See `DATA_MODEL.md`. Minimum entities:
- profiles
- projects
- project_messages
- plans
- workflow_nodes
- workflow_edges
- project_documents

## 10. AI integration requirements

- Endpoint: `https://ciora.id/v1/chat/completions`
- Protocol: OpenAI-compatible chat completions.
- Model: `go/gemini-3.8-flash`
- Authentication: `Authorization: Bearer <server-only secret>`
- Content type: `application/json`
- Browser calls the app backend, never CIORA directly.
- Secret variable: `CIORA_API_KEY`.
- Optional server config: `CIORA_BASE_URL`, `CIORA_MODEL`.
- Defaults must be defined server-side and must not be overridable by client input.
- See `AI_INTEGRATION.md`.

## 11. Security and privacy

- Keep all secrets in Vercel Environment Variables and local `.env.local`.
- `.env*` is ignored by Git except the safe `.env.example`.
- Never log authorization headers, API keys, cookies, or full sensitive prompts.
- Validate and limit all user input.
- Rate-limit AI requests per authenticated user.
- Enforce Supabase RLS and server-side ownership checks.
- Use secure session handling and CSRF-safe patterns supported by the chosen framework.
- Sanitize Markdown rendering to prevent unsafe HTML/script injection.
- Do not render raw model HTML as trusted content.
- See `SECURITY.md`.

## 12. Reliability and performance

- Use loading, empty, success, and error states.
- Add request timeout and bounded retries for transient provider failures.
- Avoid automatic retries for non-idempotent writes unless protected by request IDs.
- Lazy-load the workflow editor if it materially improves initial page load.
- Paginate dashboard/project history where needed.
- Keep large document generation bounded and show progress/status honestly.

## 13. Observability

- Record request ID, user ID (internal ID only), route, latency, and normalized error category.
- Never log secrets or raw authorization headers.
- Provide a basic health endpoint that does not reveal environment values.
- Surface provider availability errors without exposing internal stack traces.

## 14. MVP implementation phases

### Phase 0 — foundation
- Next.js, TypeScript, lint/typecheck, Tailwind, app shell.
- Environment validation and `.gitignore`.
- Supabase project setup and authentication.

### Phase 1 — project workspace
- Dashboard and project CRUD.
- Database schema and RLS.
- Responsive navigation and empty states.

### Phase 2 — CIORA integration
- Server-only route handler.
- Fixed model configuration.
- Input validation, rate limiting, timeout, error mapping.
- Planning conversation UI.

### Phase 3 — workflow canvas
- Node/edge types.
- Create/edit/delete and persistence.
- Phase grouping, viewport persistence, mobile fallback.

### Phase 4 — document generator
- Templates and structured generation.
- Markdown preview/editor.
- ZIP export and secret-exclusion tests.

### Phase 5 — hardening and deployment
- Security review, tests, accessibility, performance.
- Vercel deployment and environment variables.
- Smoke test authenticated and unauthenticated flows.

## 15. Definition of done

A feature is done only when:
- Acceptance criteria pass.
- TypeScript and lint checks pass.
- Relevant tests pass.
- Loading/error/empty states exist.
- Authorization and ownership checks are tested.
- No secrets are committed.
- Documentation is updated.
- Agent reports changed files, commands run, and known limitations.

## 16. Open decisions

- Exact branding/logo and final product name.
- Whether to support light theme in MVP.
- Whether to use Supabase Storage for attachments (not required initially).
- Usage quotas appropriate to CIORA account limits.
- Whether GitHub export/integration should be a later phase.

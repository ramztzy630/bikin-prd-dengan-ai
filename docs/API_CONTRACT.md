# API Contract — BIKIN PRD DENGAN AI

- Contract version: `1.1.0`
- Status: Step 2 design only. No route handler, CIORA client, or server code is implemented by this document.
- Audience: frontend (Antigravity) and backend (OpenCode). This file is the single source of truth for the frontend/backend boundary.
- Source of truth for storage: `supabase/migrations/`. Types below use the exact table and column names from those migrations. Do not add columns in client code.

**Changelog v1.x**

- `1.1.0` — Contract amendment aligned with plan-v2 §3, §5, §6, §7, §8: single enforced rate-limit window per route (no burst windows, no `RateLimit-*` headers in v1); non-AI limit and in-flight/per-instance caps deferred; quota counts attempts (recorded before the provider call); stricter workflow edge endpoint validation; export ownership/existence check before quota; `42501` split into `401` vs `404`; last-write-wins version increments with no increment RPC; single provider call per document-generation request; server-side `maxDuration`/provider timeout constants and Fluid Compute requirement. No field names, types, or endpoint paths changed.

---

## 0. Scope and hard security rules

### 0.1 In scope
Authenticated JSON endpoints under `/api` for:

- projects (create, list, get, update, delete)
- project messages (list, send; the assistant reply is generated server-side through CIORA)
- plans (generate, list versions, get a version)
- workflow graph (load, save)
- documents (generate, list, get, update, export as ZIP)

### 0.2 Out of scope in this contract
- Sign-up/sign-in/sign-out UI flows. Those use the Supabase Auth client directly (see §1).
- Profile editing endpoints (no endpoint is defined in v1).
- Streaming AI responses (see §9).
- Billing, quotas beyond rate limits, GitHub export, file attachments.

### 0.3 Non-negotiable security rules

1. **The CIORA API key never reaches the browser.** Only server-only code reads `process.env.CIORA_API_KEY` and only the server calls `https://ciora.id/v1/chat/completions`.
2. **The Supabase `service_role` key is never used in v1.** The server performs **all** database access through the user-bound Supabase client carrying the caller's auth cookies, so RLS is always in effect. There is no service-role bypass. Browser code may only receive the Supabase project URL and a publishable/anon key.
3. The browser **never** sends a provider, model, provider URL, authorization header, or system prompt. The server fixes the model (`go/gemini-3.8-flash`) and base URL from server configuration.
4. The server derives `user_id` from the validated Supabase Auth session. It **must not** trust `user_id`, `project_id` ownership, or `role` values supplied in a request body or query string.
5. No endpoint returns environment values, upstream headers, stack traces, internal prompts, or raw provider error bodies.
6. The browser only calls this application's own `/api` endpoints (plus Supabase Auth for sign-in). It never calls CIORA or the database directly for project data.

---

## 1. Auth and session assumptions

### 1.1 Identity provider
Supabase Auth. The browser signs users in/out with a Supabase client using the project URL and a publishable/anon key. The session is carried to the app as Supabase auth cookies (recommended: `@supabase/ssr` cookie-based session).

### 1.2 What the browser may hold
- Supabase project URL.
- Supabase publishable/anon key (safe for public use; still never a substitute for authorization).
- The signed-in user's own session (access/refresh token in cookies managed by the auth client).
- Its own UI state, including the full project payloads returned by these APIs.

The browser must **not** hold: `CIORA_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, any other server secret, or any non-public server configuration.

### 1.3 How the server identifies the user
For every protected request the route handler must:

1. Build a Supabase server client bound to the incoming request cookies.
2. Call `supabase.auth.getUser()` (server-validated, not just `getSession()`).
3. Reject with `401 UNAUTHORIZED` if there is no valid user.
4. Use the returned `user.id` for all reads/writes and pass it to ownership checks.
5. Additionally rely on RLS as defense in depth; RLS policies already scope rows to `auth.uid()` and parent-project ownership.

The frontend must not send a user ID; if it does, the server ignores it.

All DB reads and writes use this user-bound client. The server never uses the Supabase `service_role` key in v1; there is no privileged bypass path. Workflow saves go through an RLS-enforcing (`security invoker`) RPC. Rate limiting goes through a narrow `security definer` RPC that is bound to `auth.uid()`, validates its inputs, and touches only `public.ai_usage` (see §12 and §13.3).

### 1.4 CSRF / transport
- All mutations require `Content-Type: application/json` (except the ZIP export GET and `DELETE`).
- Cookies must be `SameSite=Lax` or stricter, `Secure` in production.
- No wildcard CORS. Same-origin only.
- All responses are `Cache-Control: no-store`.

### 1.5 Unauthenticated behavior
Any protected endpoint returns `401 UNAUTHORIZED`. The UI should redirect to `/login` and preserve the intended path.

---

## 2. Conventions

### 2.1 Base
All paths are relative to the app origin, e.g. `https://app.example.com/api/projects`.

### 2.2 Content types and encoding
- JSON request/response: UTF-8, `application/json`.
- ZIP export: `application/zip`.
- Timestamps are ISO 8601 UTC strings (Supabase `timestamptz` serialized as `string`).
- IDs are UUID strings.
- Nullable DB columns are typed `T | null`.

### 2.3 Common response headers
- `X-Request-Id: string` — server-generated; include it in bug reports.
- `Cache-Control: no-store`.
- Rate-limited endpoints return a `Retry-After` header on `429` only (equal to the full window). `RateLimit-Limit`, `RateLimit-Remaining`, and `RateLimit-Reset` are **deferred in v1** and are not returned.

### 2.4 Request body size
Maximum JSON request body: **256 KiB** (HTTP `413 PAYLOAD_TOO_LARGE` otherwise). See §11 for field limits.

### 2.5 Success envelope style
Responses are always a JSON object (never a bare array). Collection keys are plural (`projects`, `messages`, `plans`, `nodes`, `edges`, `documents`). Single-resource endpoints use the singular key (`project`, `plan`, `document`).

---

## 3. Shared types

These mirror the schema created by the actual migrations under `supabase/migrations/`: `20261118031219_0001_extensions_helpers.sql`, `20261118031223_0002_core_tables.sql`, `20261118031228_0003_project_content.sql`, `20261118031233_0004_workflow.sql`, `20261118031246_0005_rls_policies.sql`, `20261118082453_api_support.sql`, and `20261118085037_fix_shape_checks.sql`.

```ts
type UUID = string;
type ISODateString = string;

/** public.profiles */
interface Profile {
  id: UUID;
  display_name: string | null;
  created_at: ISODateString;
}

/** Enforced by a DB CHECK constraint (see §13). */
type ProjectStatus = "draft" | "active" | "archived" | "completed";

/** Stored in projects.workflow_viewport (jsonb) or null when never saved. */
interface WorkflowViewport {
  x: number;
  y: number;
  zoom: number;
}

/** public.projects */
interface Project {
  id: UUID;
  user_id: UUID;
  name: string;
  idea: string | null;
  description: string | null;
  status: ProjectStatus;
  workflow_viewport: WorkflowViewport | null;
  created_at: ISODateString;
  updated_at: ISODateString;
}

type MessageRole = "user" | "assistant"; // matches DB CHECK

/** public.project_messages */
interface ProjectMessage {
  id: UUID;
  project_id: UUID;
  user_id: UUID;
  role: MessageRole;
  content: string;
  created_at: ISODateString;
}

/** Enforced by a DB CHECK constraint (see §13). */
type NodeType = "idea" | "decision" | "task" | "document" | "milestone";

/** Stored in workflow_nodes.position (jsonb). Exactly this shape. */
interface NodePosition {
  x: number;
  y: number;
}

/** public.workflow_nodes */
interface WorkflowNode {
  id: UUID;
  project_id: UUID;
  user_id: UUID;
  node_key: string;
  node_type: NodeType;
  title: string;
  description: string | null;
  phase: string | null;
  position: NodePosition;
  data: Record<string, unknown>;
  created_at: ISODateString;
  updated_at: ISODateString;
}

/** public.workflow_edges */
interface WorkflowEdge {
  id: UUID;
  project_id: UUID;
  user_id: UUID;
  edge_key: string;
  source_node_key: string;
  target_node_key: string;
  data: Record<string, unknown>;
  created_at: ISODateString;
}

/** public.plans — content and assumptions are jsonb */
interface Plan {
  id: UUID;
  project_id: UUID;
  user_id: UUID;
  version: number;                 // 1-based, unique per project
  content: PlanContent;
  assumptions: string[];
  created_at: ISODateString;
}

/** public.project_documents — note: no created_at column */
interface ProjectDocument {
  id: UUID;
  project_id: UUID;
  user_id: UUID;
  file_name: string;
  content: string;
  version: number;
  updated_at: ISODateString;
}
```

### 3.1 Plan content shape (contract-level JSON schema)

`plans.content` is `jsonb`. To keep AI output validatable and versionable, the server must validate and return exactly this shape. It is a **contract for the jsonb value**, not new database columns.

```ts
interface PlanContent {
  title: string;
  summary: string;
  goals: string[];
  non_goals: string[];
  target_users: string[];
  features: Array<{
    key: string;                                   // ^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$
    title: string;
    description: string;
    priority: "must" | "should" | "could";
  }>;
  phases: Array<{
    key: string;                                   // same key pattern
    name: string;
    description: string;
    tasks: Array<{
      key: string;                                 // same key pattern
      title: string;
      description: string;
      type: NodeType;
    }>;
  }>;
  open_questions: string[];
}

// plans.assumptions (jsonb) is string[] and stores explicit assumptions,
// separate from PlanContent.open_questions.
```

If the model returns invalid JSON or a shape that fails validation, the server returns `502 AI_INVALID_OUTPUT` and saves nothing.

---

## 4. Projects

All project endpoints require an authenticated Supabase session and ownership (`projects.user_id = auth.uid()`). A project that exists but belongs to another user must return `404 NOT_FOUND` (do not reveal existence).

### 4.1 `GET /api/projects`

List the current user's projects, newest first.

Query params:

```ts
interface ListProjectsQuery {
  limit?: number;   // 1..100, default 50
  offset?: number;  // >= 0, default 0
}
```

Success `200`:

```ts
interface ListProjectsResponse {
  projects: Project[];
  nextOffset: number | null; // null when no more rows
}
```

Errors: `401 UNAUTHORIZED`, `422 VALIDATION_ERROR`.

### 4.2 `POST /api/projects`

Create a project owned by the authenticated user. `user_id` is set server-side.

Request:

```ts
interface CreateProjectRequest {
  name: string;          // required, trimmed, 1..120 chars
  idea?: string | null;  // optional, <= 4000 chars
  description?: string | null; // optional, <= 2000 chars
  status?: ProjectStatus;      // optional, default "draft"
}
```

Success `201` + `Location: /api/projects/{id}`:

```ts
interface CreateProjectResponse {
  project: Project;
}
```

Errors: `401 UNAUTHORIZED`, `422 VALIDATION_ERROR`.

### 4.3 `GET /api/projects/{projectId}`

Success `200`:

```ts
interface GetProjectResponse {
  project: Project;
}
```

Errors: `400 VALIDATION_ERROR` (malformed UUID), `401 UNAUTHORIZED`, `404 NOT_FOUND`.

### 4.4 `PATCH /api/projects/{projectId}`

Partial update. Only supplied fields change. `user_id`, `id`, `created_at`, `updated_at` cannot be set by the client; `updated_at` is maintained by the DB trigger.

Request:

```ts
interface UpdateProjectRequest {
  name?: string;               // 1..120 chars
  idea?: string | null;        // <= 4000 chars
  description?: string | null; // <= 2000 chars
  status?: ProjectStatus;
  workflow_viewport?: WorkflowViewport | null; // {x,y,zoom}; finite x/y in -1e6..1e6, zoom 0.1..4
}
```

At least one field is required. Unknown fields are rejected (`422`).

Success `200`:

```ts
interface UpdateProjectResponse {
  project: Project;
}
```

Errors: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 NOT_FOUND`, `422 VALIDATION_ERROR`.

### 4.5 `DELETE /api/projects/{projectId}`

Hard delete. Child rows (`project_messages`, `plans`, `workflow_nodes`, `workflow_edges`, `project_documents`) are deleted by `ON DELETE CASCADE`.

Success `204` with empty body.

Errors: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 NOT_FOUND`.

---

## 5. Project messages and AI planning conversation

### 5.1 `GET /api/projects/{projectId}/messages`

Return messages in chronological order (`created_at` ascending, then `id` for ties).

Query params:

```ts
interface ListMessagesQuery {
  limit?: number; // 1..500, default 200
}
```

Success `200`:

```ts
interface ListMessagesResponse {
  messages: ProjectMessage[];
}
```

Errors: `401 UNAUTHORIZED`, `404 NOT_FOUND`, `422 VALIDATION_ERROR`.

### 5.2 `POST /api/projects/{projectId}/messages`

Send one user message. The server:

1. Validates session, ownership, body, and rate limit.
2. Stores the user message and generates a reply through CIORA server-side.
3. Persists **both** the user message and the assistant message only after a successful, validated assistant response. On failure nothing is persisted, so a client retry cannot duplicate content.
4. Returns both persisted rows.

Request:

```ts
interface SendMessageRequest {
  content: string; // required, trimmed, 1..8000 chars
}
```

The client cannot send prior messages, plan content, system prompts, model, or provider. The server reconstructs bounded context from the DB (see §11).

Success `201`:

```ts
interface SendMessageResponse {
  userMessage: ProjectMessage;      // role: "user"
  assistantMessage: ProjectMessage; // role: "assistant"
}
```

Errors: `401 UNAUTHORIZED`, `404 NOT_FOUND`, `413 PAYLOAD_TOO_LARGE`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`, `502 AI_PROVIDER_ERROR`, `502 AI_INVALID_OUTPUT`, `504 AI_TIMEOUT`.

The response is **not streamed**; see §9.

**Client failure handling:** because a failed request persists nothing, the frontend must keep the user's typed message in the composer after `POST /messages` fails (any non-2xx, timeout, or network error). Do not clear the input and do not render an optimistic assistant message. The user can retry the same text.

---

## 6. Plans

A plan is an immutable versioned snapshot in `plans`. Versions are per project, 1-based, and unique via `unique (project_id, version)`.

### 6.1 `POST /api/projects/{projectId}/plans/generate`

Generate a new plan version from the project data and prior context. The server assigns `version = max(version) + 1`. It must retry once on a version conflict, then return `409 CONFLICT`.

There is no version-increment RPC and no optimistic concurrency control in v1: concurrent plan writes are **last-write-wins** at the row level. The `unique (project_id, version)` constraint still rejects colliding plan versions with `409 CONFLICT`.

Request:

```ts
interface GeneratePlanRequest {
  instructions?: string; // optional extra guidance, 1..4000 chars
}
```

The server loads project fields, the latest plan (if any), and bounded recent messages itself. The client must not send project content as authoritative input.

Success `201`:

```ts
interface GeneratePlanResponse {
  plan: Plan; // content validated against PlanContent, assumptions as string[]
}
```

Errors: `401 UNAUTHORIZED`, `404 NOT_FOUND`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`, `502 AI_PROVIDER_ERROR`, `502 AI_INVALID_OUTPUT`, `504 AI_TIMEOUT`, `409 CONFLICT`.

Generating a plan does **not** automatically modify workflow nodes or documents. To materialize a plan into the graph, call `POST /api/projects/{projectId}/workflow/from-plan` explicitly (§7.3).

### 6.2 `GET /api/projects/{projectId}/plans`

List plan versions, newest first, without the full `content` payload.

Success `200`:

```ts
interface PlanSummary {
  id: UUID;
  project_id: UUID;
  user_id: UUID;
  version: number;
  created_at: ISODateString;
}

interface ListPlansResponse {
  plans: PlanSummary[];
}
```

Errors: `401 UNAUTHORIZED`, `404 NOT_FOUND`.

### 6.3 `GET /api/projects/{projectId}/plans/{version}`

Get one plan version. `version` is a positive integer path segment (not a UUID).

Success `200`:

```ts
interface GetPlanVersionResponse {
  plan: Plan;
}
```

Errors: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 NOT_FOUND`.

---

## 7. Workflow

### 7.1 `GET /api/projects/{projectId}/workflow`

Load the full graph for the project.

Success `200`:

```ts
interface GetWorkflowResponse {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  viewport: WorkflowViewport | null; // projects.workflow_viewport
}
```

Ordering: `nodes` by `created_at`, then `node_key`; `edges` by `created_at`, then `edge_key`.

Errors: `401 UNAUTHORIZED`, `404 NOT_FOUND`.

### 7.2 `PUT /api/projects/{projectId}/workflow`

Save the full graph as a snapshot for the project. This is **full replacement**, not a merge:

- A node or edge omitted from the payload is deleted.
- The frontend must send the complete current graph.
- The server calls the `public.save_workflow(p_project_id, p_nodes, p_edges)` RPC (`security invoker`, `set search_path = ''`). That single call runs in one transaction: delete removed edges, delete removed nodes, upsert nodes, then upsert edges. This ordering respects the edge foreign keys, and RLS scopes every write to the caller.
- `user_id` is set by the RPC from `auth.uid()`, never from the body.
- At the start the RPC checks that the project exists and belongs to `auth.uid()`; otherwise it raises `P0002` (`NOT_FOUND`), which the API maps to `404 NOT_FOUND`.
- The RPC takes a per-project transaction advisory lock, so concurrent saves of the same project are serialized.
- Each node's `position` must be an object with numeric `x` and `y`; a missing coordinate fails the DB CHECK constraint.
- Deleting a node deletes edges that reference it automatically (`ON DELETE CASCADE`).
- Concurrent saves are last-write-wins. There is no ETag in v1 (see §13).

Request:

```ts
interface WorkflowNodeInput {
  node_key: string;          // required, ^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$
  node_type: NodeType;
  title: string;             // 1..200 chars
  description?: string | null; // <= 2000 chars
  phase?: string | null;     // <= 64 chars
  position: NodePosition;    // {x:number, y:number}, finite numbers, -1_000_000..1_000_000
  data?: Record<string, unknown>; // default {}, serialized <= 8 KiB
}

interface WorkflowEdgeInput {
  edge_key: string;          // required, ^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$
  source_node_key: string;   // must be present as a node in this same payload
  target_node_key: string;   // same; source_node_key !== target_node_key
  data?: Record<string, unknown>; // default {}, serialized <= 8 KiB
}

interface SaveWorkflowRequest {
  nodes: WorkflowNodeInput[];  // max 500
  edges: WorkflowEdgeInput[];  // max 1500
}
```

Rules enforced server-side:

1. `node_key` and `edge_key` are unique within the project and within the request.
2. Every edge endpoint must reference a `node_key` that is **present as a node in the same request payload**. Nodes that already exist in the project but are omitted from the payload do not satisfy an edge reference (the save is a full replacement). Missing endpoints fail validation with `422 VALIDATION_ERROR` before any write. This is stricter than the earlier wording of this section.
3. `source_node_key` and `target_node_key` must differ.
4. `position` must be exactly `{x, y}` with finite numeric values; it is stored as jsonb.
5. `data` must be a JSON object (not an array, string, or primitive) and within size limits.
6. Unknown top-level fields or extra position keys are rejected (`422`).
7. `project_id` and `user_id` are server-assigned and never read from the body.

Success `200`: the persisted graph, same shape as `GET /api/projects/{projectId}/workflow`.

Errors: `401 UNAUTHORIZED`, `404 NOT_FOUND`, `413 PAYLOAD_TOO_LARGE`, `422 VALIDATION_ERROR` (including missing edge endpoints), `409 CONFLICT` (unique key race), `500 INTERNAL_ERROR`.

Viewport persistence: stored separately in `projects.workflow_viewport` (jsonb, nullable), not in the graph payload. Save it with `PATCH /api/projects/{projectId}` and read it from `GetWorkflowResponse.viewport` (or `Project.workflow_viewport`).

### 7.3 `POST /api/projects/{projectId}/workflow/from-plan`

Deterministically build the workflow graph from an existing plan version. **No AI call** is made and the endpoint is idempotent for a given plan version.

Request:

```ts
interface WorkflowFromPlanRequest {
  version: number; // required, positive integer, must exist for this project
}
```

Mapping (deterministic, derived only from `PlanContent`):

- For each `plan.content.phases[i]`, create one node with `node_key = "phase-" + phase.key`, `node_type = "milestone"`, `title = phase.name`, `description = phase.description`, `phase = phase.key`.
- For each `phase.tasks[j]`, create one node with `node_key = "task-" + phase.key + "-" + task.key`, `node_type = task.type`, `title = task.title`, `description = task.description`, `phase = phase.key`.
- Create one edge per task with `edge_key = "edge-" + phase.key + "-" + task.key`, `source_node_key = "phase-" + phase.key`, `target_node_key = "task-" + phase.key + "-" + task.key`.
- `position` is deterministic: `phase-*` at `{x: i * 360, y: 0}`; task `j` of phase `i` at `{x: i * 360, y: 160 + j * 160}`.
- `data` is `{}` unless the mapping adds nothing else.

Behavior:

- Loads the plan by `version` through RLS. Missing plan or version → `404 NOT_FOUND`.
- Validates the plan `content` against `PlanContent` before mapping; invalid stored content → `422 VALIDATION_ERROR`.
- Applies the same node/edge validation rules as `PUT /api/projects/{projectId}/workflow` (key patterns and uniqueness, max 500 nodes / 1500 edges, position shape, `data` object and size, `source_node_key !== target_node_key`). In particular, every edge endpoint must be present as a node in the same generated payload; missing endpoints return `422 VALIDATION_ERROR`.
- **Full replacement**, same semantics and same `public.save_workflow` RPC as `PUT`.
- Does not modify `projects.workflow_viewport`.

Success `200`: same response shape as `GET /api/projects/{projectId}/workflow`.

Task status (`data.status`) is kept for nodes whose key and title did not change.

### 7.4 `PATCH /api/projects/{projectId}/workflow/nodes/{nodeKey}`

Set the status of one task. Other fields and other keys in `data` are untouched.

Request:

```ts
{ status: 'todo' | 'doing' | 'done' | 'failed' }
```

Success `200`: `{ node: WorkflowNode }`. Unknown or unowned nodes return `404 NOT_FOUND`; any other status returns `422 VALIDATION_ERROR`.

Errors: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 NOT_FOUND`, `413 PAYLOAD_TOO_LARGE`, `422 VALIDATION_ERROR`, `500 INTERNAL_ERROR`.

---

## 8. Documents and export

### 8.1 Allowed document files

```ts
type DocumentType =
  | "PRD.md"
  | "BRIEF.md"
  | "AGENTS.md"
  | "ARCHITECTURE.md"
  | "DATA_MODEL.md"
  | "SECURITY.md"
  | "IMPLEMENTATION_PLAN.md"
  | ".env.example"
  | ".gitignore";

const DEFAULT_DOCUMENTS: DocumentType[] = [
  "PRD.md", "BRIEF.md", "AGENTS.md", "ARCHITECTURE.md",
  "DATA_MODEL.md", "SECURITY.md", "IMPLEMENTATION_PLAN.md",
  ".env.example", ".gitignore",
];
```

`file_name` must exactly match one of these. The server rejects paths containing `/`, `\`, `..`, control characters, or a leading dot other than `.env.example`/`.gitignore`.

`.env.example` and `.gitignore` are produced from **fixed server-side templates**, not by AI. They never pass through CIORA and never contain project-specific secrets.

`documents_generate` quota (§12) is charged only when the request includes at least one AI-generated document type (anything other than `.env.example`/`.gitignore`). A request containing only `.env.example` and/or `.gitignore` makes no provider call and consumes no quota.

### 8.2 `POST /api/projects/{projectId}/documents/generate`

Generate or regenerate documents from the approved project context (project fields, latest plan, workflow graph, and recent messages as bounded input).

Request:

```ts
interface GenerateDocumentsRequest {
  types?: DocumentType[]; // optional; default DEFAULT_DOCUMENTS; 1..9 items, unique
}
```

Semantics: for each requested `file_name`, if a document with that `file_name` already exists in the project, the server updates it and increments `version`; otherwise it inserts with `version = 1`. The `(project_id, file_name)` unique constraint (see §13) makes this safe to express as an upsert.

Document generation makes **one provider call per request** covering all requested AI document types, then validates the output and persists all requested types in **one atomic upsert**. `.env.example` and `.gitignore` are generated from the fixed server-side templates and are **never sent to the provider**; they are included in the same upsert. If the provider call or validation fails, nothing is persisted.

Version increments are not performed by any increment RPC in v1; see §8.5 and §13.4.

For `.env.example`, the server must emit **placeholders only**, e.g. lines matching `^[A-Z0-9_]+=` with empty values. The server must reject any generated export that appears to contain a real secret value.

Success `201`:

```ts
interface GenerateDocumentsResponse {
  documents: ProjectDocument[]; // full records for the requested types
}
```

Errors: `401 UNAUTHORIZED`, `404 NOT_FOUND`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`, `502 AI_PROVIDER_ERROR`, `502 AI_INVALID_OUTPUT`, `504 AI_TIMEOUT`.

### 8.3 `GET /api/projects/{projectId}/documents`

List document metadata without `content`.

Success `200`:

```ts
interface DocumentSummary {
  id: UUID;
  project_id: UUID;
  user_id: UUID;
  file_name: string;
  version: number;
  updated_at: ISODateString;
}

interface ListDocumentsResponse {
  documents: DocumentSummary[];
}
```

Ordering: `file_name` ascending.

Errors: `401 UNAUTHORIZED`, `404 NOT_FOUND`.

### 8.4 `GET /api/projects/{projectId}/documents/{documentId}`

Get one full document.

Success `200`:

```ts
interface GetDocumentResponse {
  document: ProjectDocument;
}
```

Errors: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 NOT_FOUND`.

### 8.5 `PATCH /api/projects/{projectId}/documents/{documentId}`

Edit a document. On success the server increments `version` by 1; `updated_at` is maintained by the DB trigger. `user_id`, `project_id`, and `id` are immutable. There is no atomic version-increment RPC in v1: concurrent edits are **last-write-wins**, so the later write replaces the earlier content and version.

Request:

```ts
interface UpdateDocumentRequest {
  content?: string;    // <= 200,000 chars
  file_name?: DocumentType; // optional rename within the allowlist
}
```

At least one field is required. Renaming to a name that already exists in the project returns `409 CONFLICT`.

Success `200`:

```ts
interface UpdateDocumentResponse {
  document: ProjectDocument;
}
```

Errors: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 NOT_FOUND`, `409 CONFLICT`, `413 PAYLOAD_TOO_LARGE`, `422 VALIDATION_ERROR`.

### 8.6 `GET /api/projects/{projectId}/documents/export`

Download a ZIP of Markdown/text files.

Query params:

```ts
interface ExportDocumentsQuery {
  // Comma-separated URL-encoded DocumentType values. Omit to export every
  // document that currently exists for the project.
  fileNames?: string;
}
```

Behavior (order matters):

1. Check project ownership and document existence **before** rate-limit bookkeeping. If the project is not owned by the caller or has zero documents, return `404 NOT_FOUND` and consume **no quota**.
2. Validate requested `fileNames` against the project's stored documents. Unknown names or names not owned by the project return `422 VALIDATION_ERROR` and consume **no quota**.
3. Only after those checks pass, record `documents_export` in `ai_usage` (10 per 10 minutes per user, one window; see §12).
4. If `fileNames` is omitted, zip all stored documents for the project; then build the ZIP and return it.
5. Archive entries use the validated `file_name` at the ZIP root (no directories).
6. ZIP filename: `<sanitized-project-name>-documents.zip`.
7. Exclude anything not in the allowlist. Never include `.env`, `.env.local`, any real key, cookie, token, or server configuration.
8. UTF-8 encoded file contents.

Success `200`:

```
Content-Type: application/zip
Content-Disposition: attachment; filename="<sanitized-project-name>-documents.zip"
Cache-Control: no-store
```

Body: binary ZIP. Empty selection (no documents exist) returns `404 NOT_FOUND`.

Errors: `401 UNAUTHORIZED`, `404 NOT_FOUND`, `422 VALIDATION_ERROR`.

---

## 9. AI response format (streaming decision)

**v1 is non-streaming.** `AI_INTEGRATION.md` requires verifying CIORA's actual streaming behavior before relying on it. Until that is verified and documented:

- `POST /api/projects/{projectId}/messages`, `POST .../plans/generate`, and `POST .../documents/generate` return a single JSON response after the server has validated and persisted the model output.
- The frontend should show a pending state (indeterminate spinner/progress) and must set a client timeout greater than the server timeout.
- Server timeouts and provider timeouts are **server-side constants**, not client-configurable:

  | Route | `maxDuration` | Provider timeout |
  | --- | --- | --- |
  | `POST .../messages` | 60 s | 55 s |
  | `POST .../plans/generate` | 90 s | 85 s |
  | `POST .../documents/generate` | 90 s | 85 s |

  On timeout return `504 AI_TIMEOUT`; the client may retry safely because nothing is persisted on failure (a retry still consumes quota; see §12).
- The response is complete only when the HTTP response body parses and `error` is absent.

If streaming is added later, it will be a new documented contract version using Server-Sent Events with `event:` values `start`, `delta`, `message`, `done`, and `error`, and the same error envelope in the terminal event. It is **not** part of v1; do not build against an assumed stream.

**`maxDuration` guidance:** set the Next.js route segment `maxDuration` explicitly on each AI route to the server-side constants above rather than relying on a platform default. The provider timeout is shorter than `maxDuration` so the route can return `504 AI_TIMEOUT` before the platform kills it. **Fluid Compute must stay enabled on Vercel** for these durations to work; verify against the deployed plan's function duration limit and, if lower, reduce the constants together. Non-AI routes (workflow, projects, documents read/export) do not need an elevated `maxDuration`.

The frontend must never attempt to call CIORA directly and must never display an optimistic assistant message that the server did not persist.

---

## 10. Error format

Every non-2xx JSON response uses this envelope:

```ts
interface ApiError {
  error: {
    code: ApiErrorCode;
    message: string;            // safe, user-presentable, no internals
    requestId: string;
    details?: Array<{ path: string; message: string }>; // validation only
    retryAfterSeconds?: number; // 429 only; deferred in v1 (not returned; use Retry-After)
  };
}

type ApiErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION_ERROR"
  | "CONFLICT"
  | "PAYLOAD_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "RATE_LIMITED"
  | "AI_PROVIDER_ERROR"
  | "AI_TIMEOUT"
  | "AI_INVALID_OUTPUT"
  | "CONFIGURATION_ERROR"
  | "INTERNAL_ERROR";
```

### 10.1 HTTP mapping

| HTTP | `code` | When | UI handling |
| --- | --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Malformed path/query (e.g. bad UUID/version) | Show inline error; do not retry |
| 401 | `UNAUTHORIZED` | Missing/expired session | Redirect to `/login`, preserve return path |
| 403 | `FORBIDDEN` | Authenticated but not allowed (reserved) | Show access-denied state |
| 404 | `NOT_FOUND` | Missing or not owned by user | Show not-found state |
| 409 | `CONFLICT` | Version/key/uniqueness conflict | Refresh data, then retry manually |
| 413 | `PAYLOAD_TOO_LARGE` | Body or field too large | Show limit message; block retry until edited |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Wrong `Content-Type` | Fix request |
| 422 | `VALIDATION_ERROR` | Body/semantic validation failure | Show field errors from `details` |
| 429 | `RATE_LIMITED` | Rate limit exceeded | Disable the action, show countdown from the `Retry-After` header |
| 500 | `INTERNAL_ERROR` | Unexpected server error | Generic error + retry affordance |
| 500 | `CONFIGURATION_ERROR` | Server misconfiguration (e.g. missing key) | Generic "service unavailable"; do not surface details |
| 502 | `AI_PROVIDER_ERROR` | CIORA 4xx/5xx, connection failure, malformed envelope | Show provider-unavailable message; allow manual retry |
| 502 | `AI_INVALID_OUTPUT` | Model output failed schema validation | Show recoverable error; allow retry |
| 504 | `AI_TIMEOUT` | Server/provider timeout | Show timeout; allow manual retry |

Required UI handling: `UNAUTHORIZED`, `NOT_FOUND`, `VALIDATION_ERROR`, `RATE_LIMITED`, `AI_PROVIDER_ERROR` (plus `AI_TIMEOUT` and `AI_INVALID_OUTPUT`).

### 10.2 Rules
- `message` is safe to display and contains no provider body, stack trace, SQL, key, or prompt.
- `details[].path` uses a stable JSON path such as `body.name`, `nodes[3].position.x`.
- `requestId` matches the `X-Request-Id` response header.
- Never return a raw upstream response.
- Postgres `42501` is split by context: **no authenticated session** → `401 UNAUTHORIZED`; **permission or RLS denial on a write** despite a session → `404 NOT_FOUND` (do not reveal existence).
- Other database errors map as: `P0002` → `404 NOT_FOUND`, `23505` → `409 CONFLICT`, `23503` → `422 VALIDATION_ERROR`, `23514` → `422 VALIDATION_ERROR`, `23502` → `422 VALIDATION_ERROR`.

---

## 11. Validation limits summary

| Field | Rule |
| --- | --- |
| `project.name` | trimmed, 1–120 chars |
| `project.idea` | ≤ 4,000 chars or `null` |
| `project.description` | ≤ 2,000 chars or `null` |
| `project.status` | one of `draft`, `active`, `archived`, `completed` (DB CHECK) |
| `message.content` | trimmed, 1–8,000 chars |
| `plan.instructions` | 1–4,000 chars |
| `plan.content.assumptions` | `string[]`, max 50 items, each ≤ 2,000 chars |
| `node.node_key`, `edge.edge_key` | `^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$`, unique per project |
| `node.node_type` | `idea`, `decision`, `task`, `document`, `milestone` (DB CHECK) |
| `node.title` | 1–200 chars |
| `node.description` | ≤ 2,000 chars |
| `node.phase` | ≤ 64 chars |
| `node.position` | `{x: number, y: number}`, finite, −1,000,000…1,000,000 |
| `node.data`, `edge.data` | JSON object, serialized ≤ 8 KiB |
| `project.workflow_viewport` | `{x, y, zoom}`; finite x/y in −1,000,000…1,000,000; zoom 0.1…4 |
| graph size | ≤ 500 nodes, ≤ 1,500 edges |
| `edge.source_node_key` / `target_node_key` | must be present as a node in the same payload; must differ; missing → 422 |
| `document.file_name` | exact `DocumentType` value |
| `document.content` | ≤ 200,000 chars |
| JSON request body | ≤ 256 KiB |
| List `limit` | projects 1–100 (default 50); messages 1–500 (default 200) |

Server-side AI input bounds (not client-controlled):
- At most the 20 most recent project messages, truncated to 12,000 total characters.
- Project fields, latest plan, and workflow graph are summarized/bounded before prompting.
- The system prompt and model name are server constants and never returned.

Markdown rendering: the API returns raw Markdown as JSON. The frontend must sanitize before rendering and must never treat model output as trusted HTML.

---

## 12. Rate limiting and abuse protection

Rate limits are enforced server-side per authenticated user, before any CIORA call, and are independent of client headers. **Only one window is enforced per route in v1; there are no burst windows.** Requests over the limit are rejected with `429 RATE_LIMITED` and a `Retry-After` header equal to the **full window**. `RateLimit-Limit`, `RateLimit-Remaining`, and `RateLimit-Reset` are not returned in v1. `error.retryAfterSeconds` is deferred in v1 (see §10).

Quota is charged per **attempt, not per success**. Usage is recorded **before** the provider call. A `502 AI_PROVIDER_ERROR` or `504 AI_TIMEOUT` returned after a provider call still consumes quota, and any retry after those responses consumes quota again. (Persistence is still all-or-nothing: a failed attempt stores no project data.)

Storage: a Supabase table, `public.ai_usage (id, user_id, route, created_at)`, with RLS enabled, **no policies, and no grants to client roles** (`public`, `anon`, `authenticated`). Clients have zero direct access to the table; only the `public.record_ai_usage_if_allowed(p_route, p_max, p_window)` RPC can read or write it. The server checks and records atomically by calling that RPC, which returns `true` only if a row was recorded. The function is `security definer` with `set search_path = ''`, only acts for `auth.uid()` (raises `42501` when absent; the API maps that to `401 UNAUTHORIZED`), and validates `p_route` against an allowlist (`messages`, `plans_generate`, `documents_generate`, `documents_export`), `0 < p_max <= 1000`, and `0 < p_window <= interval '1 day'`. It lazily deletes the caller's rows older than 1 day before counting, and serializes per `(user_id, route)` with a transaction advisory lock, so concurrent calls cannot both pass the limit. The service-role key is never used.

| Endpoint class | Limit (single window) | Status |
| --- | --- | --- |
| `POST .../messages` (AI) | 20 requests / 10 min per user | Enforced |
| `POST .../plans/generate` | 6 / 15 min per user | Enforced |
| `POST .../documents/generate` | 4 / 15 min per user | Enforced (charged only when at least one AI-generated type is requested; `.env.example`/`.gitignore`-only requests consume no quota) |
| `GET .../documents/export` | 10 / 10 min per user | Enforced (after ownership/existence check; see §8.6) |
| Project/workflow/document read+write (non-AI) | 120 / min per user | **Not enforced in v1** |

Additional protections:
1. ~~At most 1 in-flight AI request per user per project.~~ **Not enforced in v1.**
2. ~~Cap concurrent AI requests per user and per instance.~~ **Not enforced in v1.**
3. Validate auth and ownership before rate-limit bookkeeping to avoid unauthenticated abuse. For export, nonexistent or unowned projects/documents return `404` before any quota is consumed (§8.6).
4. Body/field size checks happen before provider calls.
5. The `ai_usage` table is the shared durable store, so counters survive across serverless instances. The server must fail closed for AI endpoints if the RPC errors (`CONFIGURATION_ERROR` rather than silently removing limits).
6. Do not log prompt content, keys, cookies, or auth headers. Log only request ID, internal user ID, route, latency, and error category.

Exact quotas should be tuned to the CIORA account limits.

---

## 13. Schema support and RPCs

Covered by the migrations that actually exist under `supabase/migrations/`. Base schema comes from `20261118031219_0001_extensions_helpers.sql`, `20261118031223_0002_core_tables.sql`, `20261118031228_0003_project_content.sql`, `20261118031233_0004_workflow.sql`, and `20261118031246_0005_rls_policies.sql`. API support objects come from `20261118082453_api_support.sql`; `20261118085037_fix_shape_checks.sql` tightens the shape CHECK constraints. They are **not applied by this document**; the backend owns applying them.

### 13.1 Migration contents

1. `projects.workflow_viewport jsonb null` — viewport `{x, y, zoom}`, saved via `PATCH /api/projects/{projectId}`.
2. `unique (project_id, file_name)` on `project_documents` — makes document generation/rename races safe and supports upsert.
3. CHECK constraints — `projects.status in ('draft','active','archived','completed')`, `workflow_nodes.node_type in ('idea','decision','task','document','milestone')`, `workflow_edges CHECK (source_node_key <> target_node_key)`, `workflow_nodes.position` is an object with numeric `x` and `y`, `workflow_nodes.data` and `workflow_edges.data` are JSON objects, and `projects.workflow_viewport` is null or an object with numeric `x`, `y`, `zoom`.
4. `public.ai_usage (id, user_id, route, created_at)` with RLS enabled, **no policies, and no grants to client roles**; index on `(user_id, route, created_at)`. Only `record_ai_usage_if_allowed` accesses it.
5. `revoke all` on the new objects from `public`, `anon`, and `authenticated`; `execute` on the functions is revoked from `public`, `anon`, and `service_role`, and granted only to `authenticated`.

### 13.2 `public.save_workflow(p_project_id uuid, p_nodes jsonb, p_edges jsonb)`

- `security invoker`, `set search_path = ''`, returns `void`.
- Sets `user_id` from `auth.uid()`; also explicitly checks that the project exists and belongs to the caller, raising `P0002` (`NOT_FOUND`) otherwise. The API maps that to `404 NOT_FOUND`. RLS remains as defense in depth (never trusts a client `user_id`).
- Takes a per-project transaction advisory lock before mutating, serializing concurrent saves of the same project.
- Requires each node's `position` to be an object with numeric `x` and `y`; a null/missing coordinate fails the position CHECK constraint.
- In one transaction: delete edges omitted from `p_edges`, delete nodes omitted from `p_nodes`, upsert nodes, then upsert edges.
- Used by both `PUT /api/projects/{projectId}/workflow` and `POST /api/projects/{projectId}/workflow/from-plan`. The API re-reads the graph after the call for the response.

### 13.3 `public.record_ai_usage_if_allowed(p_route text, p_max int, p_window interval) returns boolean`

- `security definer`, `set search_path = ''`.
- Bound to `auth.uid()`; raises `42501` if there is no authenticated user. The API maps this case to `401 UNAUTHORIZED` (see §10.2), not to `404`.
- Validates inputs: `p_route` must be one of `messages`, `plans_generate`, `documents_generate`, `documents_export`; `0 < p_max <= 1000`; `0 < p_window <= interval '1 day'`.
- Lazily deletes the caller's rows older than 1 day before counting.
- Returns `true` only when the call is within `p_max` uses of `p_route` for the caller in `p_window`, and records the use.
- Serializes per `(user_id, route)` so concurrent requests cannot both pass. Used by §12.

### 13.4 Deliberately not added in v1

- `project_documents.created_at` — only `updated_at` exists; add later only if the UI needs creation time.
- `projects.workflow_version` — no optimistic-concurrency/ETag; workflow saves are last-write-wins (see §7.2).
- Any plan/document version-increment RPC — no atomic increment function in v1; plan and document writes are last-write-wins (see §6.1, §8.5).

---

## 14. Endpoint index

| Method | Path | Auth | Success |
| --- | --- | --- | --- |
| GET | `/api/projects` | Required | 200 |
| POST | `/api/projects` | Required | 201 |
| GET | `/api/projects/{projectId}` | Required | 200 |
| PATCH | `/api/projects/{projectId}` | Required | 200 |
| DELETE | `/api/projects/{projectId}` | Required | 204 |
| GET | `/api/projects/{projectId}/messages` | Required | 200 |
| POST | `/api/projects/{projectId}/messages` | Required | 201 |
| POST | `/api/projects/{projectId}/plans/generate` | Required | 201 |
| GET | `/api/projects/{projectId}/plans` | Required | 200 |
| GET | `/api/projects/{projectId}/plans/{version}` | Required | 200 |
| GET | `/api/projects/{projectId}/workflow` | Required | 200 |
| PUT | `/api/projects/{projectId}/workflow` | Required | 200 |
| POST | `/api/projects/{projectId}/workflow/from-plan` | Required | 200 |
| POST | `/api/projects/{projectId}/documents/generate` | Required | 201 |
| GET | `/api/projects/{projectId}/documents` | Required | 200 |
| GET | `/api/projects/{projectId}/documents/{documentId}` | Required | 200 |
| PATCH | `/api/projects/{projectId}/documents/{documentId}` | Required | 200 |
| GET | `/api/projects/{projectId}/documents/export` | Required | 200 (ZIP) |

All routes are JSON except the ZIP export. All are `Cache-Control: no-store`.

---

## 15. Resolved decisions (v1)

The former open questions are resolved as follows:

1. **Rate-limit storage.** A Supabase table, `public.ai_usage`, accessed through `record_ai_usage_if_allowed` (§12, §13.3). Not in-memory, not Upstash in v1. One window per route; no burst windows. Quota counts attempts. Quotas remain tunable against the CIORA account.
2. **Status values.** `draft | active | archived | completed`, enforced by a DB CHECK (§13.1).
3. **Node types.** `idea | decision | task | document | milestone`, enforced by a DB CHECK (§13.1).
4. **Viewport persistence.** Stored as `projects.workflow_viewport` (`{x, y, zoom}`, nullable), saved via `PATCH /api/projects/{projectId}`; zoom bounded to `0.1…4` (§3, §4.4).
5. **Document generation determinism.** `.env.example` and `.gitignore` are fixed templates, not AI output. The other document types are AI-generated (§8.1, §8.2).
6. **Plan → workflow materialization.** Never implicit. `POST /api/projects/{projectId}/workflow/from-plan` deterministically builds the graph from a chosen plan version with no AI call (§7.3).
7. **Idempotency for AI POSTs.** Failures persist nothing, so plain retries are safe for data. Retries still consume quota (§12). No `Idempotency-Key` in v1; it becomes required only if partial persistence is introduced.
8. **Streaming.** v1 is non-streaming, per §9. No assumed SSE contract.
9. **Profiles.** No `GET/PATCH /api/profile` endpoint in v1. `/settings` may use Supabase Auth metadata; `profiles` remains readable/writable through RLS for future use.
10. **Delete confirmation UX.** The server deletes immediately (hard delete, cascade). The UI must confirm before calling `DELETE`; there is no soft-delete in v1.
11. **Service-role usage.** None in v1. All DB access uses the user-bound client so RLS applies, except the one narrow `security definer` rate-limit RPC (§0.3, §1.3, §13.3).
12. **`maxDuration`.** Server-side constants per AI route (messages 60 s / 55 s, plans 90 s / 85 s, documents 90 s / 85 s, `maxDuration` / provider timeout), verified against the Vercel plan; Fluid Compute must stay enabled (§9).

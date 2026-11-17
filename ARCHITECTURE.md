# Architecture

## 1. High-level architecture

```text
Browser (Next.js UI)
  |-- Supabase Auth session
  |-- Project/dashboard/document UI
  |-- Workflow canvas (@xyflow/react)
  |
  v
Next.js Route Handlers (Vercel server runtime)
  |-- Session validation
  |-- Project ownership checks
  |-- Input schema validation
  |-- Per-user rate limiting
  |-- Prompt construction
  |-- CIORA request (server-only key)
  |
  +----> Supabase Postgres (RLS)
  |
  +----> CIORA REST API
          https://ciora.id/v1/chat/completions
```

## 2. Frontend

Suggested structure:

```text
src/
  app/
    (marketing)/
    (auth)/
    dashboard/
    projects/[projectId]/
      page.tsx
      plan/page.tsx
      workflow/page.tsx
      documents/page.tsx
    api/
      ai/plan/route.ts
      ai/documents/route.ts
      projects/route.ts
      projects/[projectId]/route.ts
      health/route.ts
  components/
    canvas/
    planner/
    documents/
    layout/
    ui/
  lib/
    ai/
    auth/
    db/
    validation/
    security/
  types/
```

The exact structure can evolve, but keep server-only services separate from client components.

## 3. Backend responsibilities

- Authenticate each request.
- Validate input and enforce maximum payload sizes.
- Verify the signed-in user owns the requested project.
- Apply rate limits and request timeouts.
- Call CIORA only from server-side code.
- Normalize upstream errors.
- Persist approved user content.
- Avoid logging secrets or full sensitive request bodies.

## 4. Database

Use Supabase Postgres for persistence and Supabase Auth for identity. Enable RLS for every user-owned table. See `DATA_MODEL.md`.

## 5. Deployment

- Deploy the Next.js app to Vercel.
- Configure `CIORA_API_KEY`, `SUPABASE_URL`, and `SUPABASE_ANON_KEY` in Vercel project environment settings.
- Configure any server-only Supabase service key only if truly required; prefer user-scoped server clients and RLS.
- Add the same values locally to `.env.local`, never to Git.
- Use separate development and production Supabase projects where practical.

## 6. Important boundary

The browser must never call CIORA directly with a secret. The browser calls `/api/ai/...`; the server calls CIORA. The fixed model and provider are controlled by server configuration, not client request fields.

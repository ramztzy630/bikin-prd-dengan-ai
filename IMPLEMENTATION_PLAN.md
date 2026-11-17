# Implementation Plan

## Phase 0 — project foundation
- [ ] Scaffold Next.js App Router + TypeScript.
- [ ] Configure Tailwind and base design tokens.
- [ ] Add lint, typecheck, and build scripts.
- [ ] Add environment schema validation.
- [ ] Confirm `.gitignore` excludes local secrets.
- [ ] Add basic app shell and responsive navigation.

Exit gate: clean install, lint, typecheck, and production build pass.

## Phase 1 — auth and projects
- [ ] Configure Supabase SSR auth.
- [ ] Add sign-in/sign-up/sign-out.
- [ ] Add database migrations and RLS.
- [ ] Add dashboard and project CRUD.
- [ ] Test cross-user access denial.

Exit gate: authenticated users can manage only their own projects.

## Phase 2 — AI planning
- [ ] Add server-only CIORA service.
- [ ] Add Zod validation and safe error mapping.
- [ ] Add rate limiting and timeout.
- [ ] Add planning conversation UI.
- [ ] Validate and save structured plan revisions.

Exit gate: browser network inspection confirms no CIORA key is exposed.

## Phase 3 — workflow canvas
- [ ] Add node and edge schemas.
- [ ] Add React Flow canvas.
- [ ] Add phase styling and node editor.
- [ ] Persist graph and viewport.
- [ ] Add mobile outline/list fallback.

Exit gate: graph survives refresh and invalid edges are rejected.

## Phase 4 — documents and export
- [ ] Generate PRD, brief, agent instructions, and supporting docs.
- [ ] Add Markdown preview and editing.
- [ ] Add ZIP export.
- [ ] Test ZIP contents and ensure secrets are excluded.

Exit gate: exported package opens correctly and contains no secrets.

## Phase 5 — release hardening
- [ ] Accessibility pass.
- [ ] Error/empty/loading states.
- [ ] Security review.
- [ ] Vercel deployment.
- [ ] End-to-end smoke tests.

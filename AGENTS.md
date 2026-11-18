# AGENTS.md — Instructions for Coding Agents

These instructions apply to Antigravity and any other coding agent working in this repository.

# AGENT RESPONSIBILITY: BIKIN PRD DENGAN AI

Two agents work on this repo. OpenCode owns backend and database. Antigravity (you) owns frontend.

## Antigravity owns (frontend)
- src/app/ page files and layouts (not src/app/api/)
- src/components/ (UI, React components, workflow canvas, node and edge UI)
- src/styles/ and globals.css
- public/ assets
- Responsive layout and frontend state management

## OpenCode owns (backend and database)
- supabase/ (config, migrations, RLS, seed)
- src/app/api/ (all route handlers)
- src/lib/server/ (server-only logic, CIORA client, Supabase server client)
- src/lib/env.ts (handed over from Antigravity; you must not edit it anymore)
- docs/API_CONTRACT.md (frontend-backend contract)
- Backend tests

## Shared (change only with explicit coordination)
- package.json, package-lock.json
- tsconfig.json, next.config.ts, tailwind.config.ts
- src/lib/types/ (shared types; announce changes in the PR description)
- AGENTS.md, IMPLEMENTATION_PLAN.md, README.md

## MANDATORY RULES
1. Never create SQL migrations or database schema. Never create or alter Supabase tables.
2. Never create RLS policies or change Supabase MCP configuration.
3. Never implement backend API logic or call CIORA directly from the browser. Use only endpoints defined in docs/API_CONTRACT.md.
4. If the UI needs an endpoint or field not in docs/API_CONTRACT.md, do not invent it. Write the request in docs/FRONTEND_REQUESTS.md and stop that part.
5. Until OpenCode merges the backend, build UI against the typed contract with mock data, clearly marked as mock.
6. Do not edit files owned by OpenCode unless I approve it in writing.
7. Never read, print, or create .env files. Never commit secrets.
8. Work only on branch feat/frontend-<short-topic>. Never commit directly to main.
9. Before implementing anything, inspect the existing structure and reuse what exists. Do not duplicate components.

## 1. Read first

Before editing, read:
1. `README.md`
2. `BRIEF.md`
3. `PRD.md`
4. `ARCHITECTURE.md`
5. `AI_INTEGRATION.md`
6. `SECURITY.md`

If a task conflicts with these documents, explain the conflict and ask before making a destructive architectural change.

## 2. Product constraints

- This is BIKIN PRD DENGAN AI: an AI project-planning and documentation web app.
- The main visual feature is a connected workflow canvas inspired by the supplied reference.
- AI generates plans and documentation; it does not autonomously execute arbitrary code.
- CIORA is the only configured AI provider for this application.
- The model is configured server-side as `go/gemini-3.8-flash`.
- Do not add a provider/model selector or accept provider/model overrides from the browser.
- Do not replace the requested workflow-canvas experience with a generic chat-only dashboard.

## 3. Security rules — mandatory

- NEVER read, print, copy, upload, commit, or expose the user's `.env`, `.env.local`, or other secret files.
- Do not use commands such as `cat .env`, `printenv`, `env`, or broad recursive searches that may reveal secrets.
- Do not ask the user to paste API keys into chat, source code, issue comments, or commits.
- Never hardcode API keys, Supabase service-role keys, access tokens, passwords, or cookies.
- Use `process.env.CIORA_API_KEY` only in server-side code.
- Never prefix secrets with `NEXT_PUBLIC_`.
- `.env.example` may contain variable names and safe placeholders only.
- Never disable secret scanning or security checks to make a commit pass.
- If a secret is discovered in tracked files or Git history, stop and report it. Do not attempt to conceal it; recommend rotation and a safe cleanup plan.
- Do not change repository visibility, GitHub permissions, deploy keys, or account settings without explicit approval.
- Do not force-push, delete branches, or rewrite shared history without explicit approval.

## 4. Working method

- Inspect repository structure before changing files.
- Check `git status` before starting and before committing.
- Preserve existing user changes. Never reset, clean, or overwrite unrelated work.
- Make small, coherent changes.
- Prefer existing patterns and dependencies over adding new libraries.
- Do not upgrade major dependencies unless the task requires it.
- Avoid placeholder buttons or fake functionality. If a feature is not implemented, label it clearly.
- Do not silently remove working features.
- Keep mobile usability in mind; the user primarily works from Android.

## 5. Architecture rules

- Use Next.js App Router and TypeScript.
- Keep provider calls in server-only route handlers/services.
- Validate environment variables on the server.
- Validate incoming request bodies with a schema library such as Zod.
- Enforce authentication, ownership, and rate limits server-side.
- Use Supabase Row Level Security for user-owned data.
- Do not trust client-supplied user IDs or project ownership.
- Keep workflow graph data validated and versionable.
- Sanitize Markdown preview output; never trust model-generated HTML.

## 6. AI behavior

- Treat model output as untrusted input.
- Validate structured JSON against a schema before saving.
- If output is invalid, handle it gracefully; do not crash the page.
- Clearly distinguish confirmed requirements from assumptions and suggestions.
- Do not invent project requirements the user has not approved.
- Do not expose internal prompts, credentials, or server environment values to clients.
- Use bounded input/output sizes and request timeouts.

## 7. Testing and quality

Before reporting completion, run the available relevant checks, typically:
- `npm run lint`
- `npx tsc --noEmit`
- `npm run test` (if configured)
- `npm run build`

If a command cannot run, state why. Do not claim a test passed if it was not run.

Add tests for:
- API authentication and authorization.
- Project ownership isolation.
- Invalid/missing environment configuration.
- AI provider error handling.
- Workflow node/edge validation.
- ZIP export excluding secret files.

## 8. Git workflow

- Work on a feature branch for substantial changes.
- Use clear commit messages, e.g. `feat: add project workflow canvas`.
- Review `git diff` before committing.
- Never include `.env*` files except `.env.example`.
- Push only the intended branch.
- Open a pull request with a summary, test results, and screenshots when UI changes.
- Never force-push unless explicitly authorized.

## 9. Completion report

At the end of each task, report:
1. What changed.
2. Important files created/modified.
3. Commands/tests run and their actual results.
4. Any remaining bugs or limitations.
5. Whether changes were committed/pushed and the branch/PR URL, if applicable.

Do not say “deployed”, “tested”, “committed”, or “pushed” unless the action actually succeeded.

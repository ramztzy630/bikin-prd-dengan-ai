# BIKIN PRD DENGAN AI

AI-powered project planning workspace. Turn a rough idea into a structured plan, visual workflow, and exportable project documentation.

## Product direction

- Dark, dotted-grid workflow canvas inspired by the supplied reference.
- AI-assisted idea discovery, requirements planning, and PRD generation.
- Export complete Markdown documentation as a ZIP.
- Fixed server-side CIORA provider/model configuration; no user-facing provider/model selector.
- GitHub-first development workflow, designed to be operated from Android Termux and Antigravity.

## Documentation

- `PRD.md` — product requirements and acceptance criteria.
- `BRIEF.md` — product brief, audience, scope, and design direction.
- `AGENTS.md` — instructions for coding agents.
- `ARCHITECTURE.md` — application architecture and security boundaries.
- `AI_INTEGRATION.md` — CIORA API integration contract.
- `DATA_MODEL.md` — suggested Supabase schema and RLS rules.
- `SECURITY.md` — secrets, authentication, and operational security.
- `TERMUX_SETUP.md` — Android/Termux setup from ZIP extraction to GitHub push and PR.
- `.env.example` — variable names only; contains no real credentials.
- `.gitignore` — excludes local secrets, dependencies, and build output.

## Recommended implementation stack

Next.js App Router + TypeScript + Tailwind CSS + `@xyflow/react` + Supabase Auth/Postgres + Vercel Route Handlers.

## Important security note

Never commit `.env`, `.env.local`, real API keys, Supabase service-role keys, access tokens, or credential files. The browser must call the app's own backend; only the backend calls CIORA.

The API key pasted in the planning conversation should be considered exposed. Revoke/rotate it in the CIORA dashboard and create a new key. Do not reuse the exposed key.

## Status

Planning/documentation starter only. It is not a working application yet. The coding agent should implement in small phases and run checks before committing.

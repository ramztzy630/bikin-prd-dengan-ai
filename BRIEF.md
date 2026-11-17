# Product Brief — BIKIN PRD DENGAN AI

## One-line pitch

A visual AI workspace that turns an unstructured app idea into an actionable project plan, connected workflow, and complete Markdown handoff package for coding agents.

## Problem

People often have an app idea but do not know how to turn it into clear requirements, architecture, milestones, and implementation instructions. Planning across separate chat messages and documents also causes context loss and inconsistent specifications.

## Solution

BIKIN PRD DENGAN AI combines an AI planning assistant, a visual workflow canvas, and structured documentation generation in one workspace.

## Primary user journey

1. Create a project and enter a rough idea in ordinary language.
2. AI asks focused follow-up questions when essential information is missing.
3. AI proposes scope, users, features, technical direction, risks, and milestones.
4. User reviews and edits the plan.
5. The app visualizes the plan as connected workflow nodes grouped by phases.
6. AI generates `PRD.md`, `BRIEF.md`, `AGENTS.md`, and relevant supporting documents.
7. User previews, edits, and exports the documents as a ZIP.

## Target audience

- Solo developers and indie builders.
- Students learning software project planning.
- Developers who use coding agents such as Antigravity.
- People who want a clear project handoff before implementation.

## Product principles

- AI assists; the user remains in control.
- Generated requirements must be editable and traceable to the project.
- No fake progress or claims that code has been implemented.
- Secure-by-default handling of credentials.
- Mobile-first usability without sacrificing desktop workflow-canvas functionality.
- Avoid generic AI-dashboard styling; prioritize a purposeful editor.

## MVP scope

- Project dashboard and project CRUD.
- Idea input and AI planning conversation.
- AI-generated structured plan.
- Workflow canvas with draggable nodes, edges, zoom, fit view, and phase grouping.
- Document generation and Markdown preview/editor.
- ZIP export.
- Supabase authentication and per-user data isolation.
- CIORA integration through a server-only API route.

## Out of scope for MVP

- Running arbitrary generated code on the server.
- Deploying users' projects automatically.
- Direct GitHub repository mutation from the web app.
- Multi-agent autonomous coding.
- Billing, subscriptions, and public template marketplace.
- User-configurable AI providers/models.

## Success criteria

A user can create a project from an idea, receive a useful plan, inspect it visually, edit generated documents, and download a complete ZIP without exposing provider credentials.

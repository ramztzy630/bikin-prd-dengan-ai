# Security Checklist

## Secrets

- [ ] Revoke/rotate the CIORA key exposed in the planning conversation.
- [ ] Store the new key as `CIORA_API_KEY` in local `.env.local`.
- [ ] Add the same secret in Vercel Environment Variables.
- [ ] Never put secrets in `.env.example`, source files, screenshots, prompts, issues, or commits.
- [ ] Never use `NEXT_PUBLIC_` for secrets.
- [ ] Keep `.env*` ignored except `.env.example`.
- [ ] Do not print environment variables in logs or terminal output.

## Git

- [ ] Check `git status` before every commit.
- [ ] Review `git diff --cached` before committing.
- [ ] Confirm `.env.local` is not staged.
- [ ] Enable GitHub secret scanning and push protection if available.
- [ ] If a secret is pushed, revoke it immediately. Removing the line in a later commit does not make the key safe.

## API

- [ ] Authenticate requests.
- [ ] Check project ownership on every private operation.
- [ ] Validate input schema and size.
- [ ] Rate-limit per user.
- [ ] Add timeouts and bounded retries.
- [ ] Keep provider URL/model fixed server-side.
- [ ] Never return upstream headers or raw stack traces.
- [ ] Do not log API keys or authorization headers.

## Database

- [ ] Enable RLS on every user-owned table.
- [ ] Test that User A cannot read/update/delete User B's data.
- [ ] Keep service-role credentials server-only.
- [ ] Use migrations and backups.

## UI/content

- [ ] Sanitize Markdown rendering.
- [ ] Treat model output as untrusted.
- [ ] Do not render arbitrary model HTML.
- [ ] Add confirmation for destructive actions.

## Accepted dev-tooling risks

### GHSA-fc5q-39xc-vjpf (picomatch ReDoS)
- **Advisory ID**: GHSA-fc5q-39xc-vjpf
- **Package**: `picomatch`
- **Vulnerable range**: `<= 4.0.7` (no patched version currently available; `first_patched_version` is null)
- **Dependency path**:
  - `tailwindcss@3.4.19` (via `chokidar`, `anymatch`, `readdirp`, `micromatch`)
  - `eslint-config-next` (via `tinyglobby`, `fdir`)
- **Reason for acceptance**:
  - Build and lint tooling only.
  - Glob patterns come strictly from internal project configuration files, not from user input, network request data, or database records.
  - Not bundled into client browser assets or server runtime execution paths.
- **Review date**: 18 Nov 2026
- **Trigger to revisit**:
  - When an upstream patched version of `picomatch` is released and adopted by dependencies.
  - When migrating to Tailwind CSS v4 is planned as its own dedicated phase.

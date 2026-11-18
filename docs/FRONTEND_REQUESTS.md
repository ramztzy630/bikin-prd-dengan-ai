# Frontend Requests for OpenCode (Backend)

## 2026-11-18: Supabase Public Variable Renaming

- **Status**: Resolved. `env.ts` accepts `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. `client.ts` already uses it.
- **Legacy ANON_KEY fallback removed.** No frontend change required.

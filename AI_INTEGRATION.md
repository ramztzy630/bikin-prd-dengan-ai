# CIORA AI Integration

## 1. Fixed provider configuration

- Base URL: `https://ciora.id/v1`
- Chat completions endpoint: `/chat/completions`
- Model: `go/gemini-3.8-flash`
- Protocol: OpenAI-compatible REST request format
- Secret: `CIORA_API_KEY` (server only)

The model and base URL should be fixed in server configuration. Do not accept arbitrary provider URLs or model names from browser input.

## 2. Environment variables

```dotenv
CIORA_API_KEY=replace_with_a_new_rotated_key
CIORA_BASE_URL=https://ciora.id/v1
CIORA_MODEL=go/gemini-3.8-flash
```

The example above is documentation only. Never put a real key in `.env.example` or source control. Rotate the key that was pasted into the planning conversation before configuring the project.

## 3. Request shape

The app server sends a request equivalent to:

```bash
curl -X POST "https://ciora.id/v1/chat/completions" \
  -H "Authorization: Bearer $CIORA_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "go/gemini-3.8-flash",
    "messages": [
      {"role": "system", "content": "You are a careful project planning assistant."},
      {"role": "user", "content": "Help me plan this software project."}
    ]
  }'
```

This is a server-side example. Do not run it with a key embedded in shell history or paste a real key into chat. Use environment variables.

## 4. Server-side implementation requirements

- Read the key only in server-only code.
- Fail fast with a safe configuration error if `CIORA_API_KEY` is missing.
- Use `fetch` from a Next.js Route Handler or server-only service.
- Set a request timeout with `AbortSignal.timeout(...)` or an equivalent supported mechanism.
- Limit message length and request body size.
- Validate the incoming payload with Zod or an equivalent schema.
- Construct the model and endpoint on the server.
- Do not forward arbitrary browser-supplied headers.
- Do not return upstream authorization headers or environment values.
- Normalize 401/403, 429, 5xx, timeout, and malformed-response errors.
- Avoid logging prompt content by default.
- Add per-user rate limiting before calling the provider.

## 5. Streaming

Streaming can be added if CIORA supports OpenAI-style streaming for the selected model. Verify the provider's actual response behavior before implementing. If not verified, implement a normal JSON response first. Do not assume streaming works solely because the endpoint is OpenAI-compatible.

## 6. Model output

Prefer structured JSON for plans and document outlines. Validate output before saving. If the model returns malformed JSON, show a recoverable error and allow retry. Treat generated content as untrusted.

## 7. Client contract

The browser may send:
- project ID
- user prompt
- approved project context
- operation type from a strict allowlist

The browser must not control:
- API key
- provider URL
- model name
- authorization headers
- server-side system prompt

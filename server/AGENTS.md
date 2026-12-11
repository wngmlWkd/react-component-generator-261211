# Server Rules

## Module Context

This folder contains the Bun API that resolves provider credentials, calls Anthropic or Google, and normalizes generated source for the React preview.

## Tech Stack & Constraints

- Use Bun runtime APIs and the existing `fetch`-based provider calls.
- The frontend sends API requests through the Vite proxy to port 3002.

## Implementation Patterns

- Keep pure response normalization in `generator.ts` and model retry behavior in `fallback.ts`. The API entrypoint composes these helpers.
- Preserve provider-specific response parsing and the shared error-to-HTTP response handling in `index.ts`.

## Testing Strategy

- Run server tests with `bun run test` from the repository root.
- Keep normalization cases in `generator.test.ts` and fallback ordering/error cases in `fallback.test.ts`.

## Local Golden Rules

- Do not return environment key values from `GET /api/config`. `index.ts:59-66,147-155` keeps key resolution on the server and returns presence flags only.
- Preserve the Anthropic and Google response parsing paths when editing provider requests. They have different request and response shapes in `index.ts:68-95,98-132`.
- Preserve Google model fallback order and continue on an individual model failure. The configured order is in `index.ts:4-5`, and the retry loop is in `fallback.ts:11-19`.
- Preserve render-call normalization before returning generated code. The API applies it in `index.ts:183-190`, and the helper behavior is tested in `generator.test.ts:20-40`.

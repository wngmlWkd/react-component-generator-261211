# Frontend Rules

## Module Context

This folder contains the React prompt workflow, provider settings, generated component list, and live preview.

## Tech Stack & Constraints

- Use React 19 and TypeScript with the existing Vite entrypoint.
- Generated components execute through `react-live`; their source is supplied by the API and must remain compatible with its runtime contract.

## Implementation Patterns

- Keep API generation state and error handling in `hooks/useComponentGenerator.ts`.
- Keep UI controls in focused components under `components/` and visual styling in `App.css` or `index.css`.

## Testing Strategy

- Frontend tests run with `bun run test` from the repository root.
- The test environment is jsdom with `src/test/setup.ts`, as configured in `vite.config.ts:16-21`.
- Add interaction coverage alongside changes to prompt submission behavior in `components/PromptInput.test.tsx`.

## Local Golden Rules

- Send generation requests to the same-origin `/api/generate` endpoint. `hooks/useComponentGenerator.ts:22-27` relies on the Vite proxy configured at the repository root.
- Keep provider key presence as a boolean frontend setting and never inject server environment key values into browser code. `App.tsx` consumes `envKeys` from `/api/config`, whose server response contains booleans in `server/index.ts:147-155`.
- Preserve the no-import, plain-JavaScript shape required by the live preview when changing frontend preview integration. The source contract is defined in `server/index.ts:7-20`.

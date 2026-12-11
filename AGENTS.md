# Agent Instructions

## Operational Commands

Run these commands from the repository root:

- Install dependencies: `bun install`
- Start the API and Vite servers: `bun run dev`
- Start only the API server: `bun run server`
- Build and type-check: `bun run build`
- Lint: `bun run lint`
- Run all tests: `bun run test`
- Run tests in watch mode: `bun run test:watch`

Use Bun for package installation and project scripts. The lockfile is `bun.lock`.

## Golden Rules

- Keep API credentials on the server. `server/index.ts:59-66` reads environment keys and resolves credentials, while `server/index.ts:147-155` exposes only whether keys are present. Never expose environment key values through frontend configuration or responses.
- Preserve the Vite `/api` proxy to `localhost:3002` when changing local API routing. It is configured in `vite.config.ts:8-14`.
- Keep generated-code normalization compatible with `react-live`'s `noInline` mode. `server/generator.ts:12-23` adds a render call when needed, and `server/index.ts:188` applies normalization before returning code.
- Add focused regression coverage alongside changes to the generator normalization and model fallback helpers. Their behavior is covered in `server/generator.test.ts:4-40` and `server/fallback.test.ts:4-42`. Frontend prompt submission behavior is covered in `src/components/PromptInput.test.tsx:6-29`.
- Keep generated component source in plain JavaScript without imports or TypeScript syntax. These runtime constraints are part of the generation prompt in `server/index.ts:7-20`.

## TDD Rule

> **Rigid — 상황에 맞게 변형하지 마라.**
>
> 하위 디렉토리의 `AGENTS.md`에 별도 TDD 규칙이 있으면 해당 규칙을 우선한다. 이 섹션은 별도 규칙이 없는 영역에 적용하는 **전역 기본값(fallback)**이다.

### 적용 기준

- **TDD 적용 필수:** 비즈니스 로직, API 동작, 유틸리티, 버그 수정.
- **TDD 불필요:** 타입 정의만 변경, 설정 파일 변경, 순수 UI 표현 변경, SQL 작성·변경.
- 불필요 대상도 사용자 동작이나 로직을 바꾸면 해당 변경에는 TDD를 적용한다.

### RED — 실패하는 테스트 작성

- 한 번에 **하나의 동작에 테스트 하나**를 작성한다.
- 프로덕션 코드를 작성하기 전에 테스트를 실행해 실패를 확인한다.
- 실패 이유가 **기능 미구현**인지 확인한다. 테스트 오류나 환경 문제로 실패하면 먼저 바로잡는다.

### GREEN — 최소 구현

- 테스트를 통과시키는 **최소한의 코드만** 작성한다. YAGNI를 적용한다.
- 새 테스트와 기존 테스트를 모두 실행해 통과를 확인한다.

### REFACTOR — 동작 유지

- green 상태를 유지하며 중복 제거, 이름 개선, 헬퍼 추출만 수행한다.
- **새 동작을 추가하지 않는다.**
- 변경 후 테스트를 다시 실행해 green을 확인한다.

### 반복

각 동작을 마칠 때마다 다음 동작의 **RED** 단계로 돌아간다.

### 삭제 강제 규칙

테스트보다 프로덕션 코드를 먼저 작성했다면 해당 프로덕션 코드를 **삭제**하고 RED부터 다시 시작한다. **참고용으로 남기는 것도 금지한다.**

### 변명 차단표

| 변명 | 반론 |
|---|---|
| 너무 단순해서 테스트 불필요 | 필수 적용 대상이면 동작의 크기와 무관하게 먼저 테스트한다. |
| 나중에 추가하겠다 | 구현 전에 테스트를 작성해 RED를 확인한다. |
| 시간이 없다 | 테스트 없이 앞서간 코드를 삭제하고 작은 단위로 사이클을 진행한다. |
| 삭제하면 낭비 | 테스트로 검증되지 않은 선행 구현은 삭제하고 RED부터 다시 시작한다. |
| 프로토타입이다 | 프로토타입에도 필수 적용 대상이면 동일하게 적용한다. |

## Project Context

This app generates self-contained React components from user prompts and provides live previews and source code.

Tech stack: Bun, React 19, TypeScript, Vite, Vitest, react-live.

## Standards & References

- Follow the existing TypeScript and React patterns in the relevant module. See [README.md](./README.md) for setup and product behavior.
- Use commit subjects in `<type>: <한국어 요약>` format, with `feat`, `fix`, `refactor`, or `chore` as appropriate.
- If implementation and these rules diverge, verify the current behavior and propose updating this file or the relevant nested rules.

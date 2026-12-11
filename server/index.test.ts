import { afterEach, beforeAll, expect, it, vi } from 'vitest';

let handleRequest: (request: Request) => Promise<Response>;

beforeAll(async () => {
  vi.stubGlobal('Bun', {
    serve(options: { fetch: (request: Request, server: { timeout: () => void }) => Promise<Response> }) {
      handleRequest = (request) => options.fetch(request, { timeout() {} });
      return { port: 3002 };
    },
  });
  await import('./index');
});

afterEach(() => vi.unstubAllGlobals());

function requestGeneration(provider: 'anthropic' | 'google') {
  return handleRequest(new Request('http://localhost/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson' },
    body: JSON.stringify({ prompt: '테스트', apiKey: 'mock-key', provider }),
  }));
}

it('Claude의 첫 코드 조각을 응답 종료 전에 보내고 마지막에 정규화한 코드를 보낸다', async () => {
  let upstream!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({ start(controller) { upstream = controller; } });
  vi.stubGlobal('fetch', vi.fn(async (_url: string, options: RequestInit) =>
    JSON.parse(String(options.body)).stream ? new Response(body) : new Response(null, { status: 400 }),
  ));

  const response = await requestGeneration('anthropic');
  expect(response.headers.get('Content-Type')).toContain('application/x-ndjson');
  const reader = response.body!.getReader();
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const prefix = '```jsx\nconst Demo = () => ';
  const suffix = '<p>안녕</p>;\n```';
  const send = (event: object) => upstream.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\r\n\r\n`));
  const delta = (text: string) => ({ type: 'content_block_delta', delta: { type: 'text_delta', text } });

  send(delta(prefix));
  expect(JSON.parse(decoder.decode((await reader.read()).value))).toEqual({ type: 'delta', text: prefix });

  send(delta(suffix));
  send({ type: 'message_stop' });
  upstream.close();
  expect(JSON.parse(decoder.decode((await reader.read()).value))).toEqual({ type: 'delta', text: suffix });
  expect(JSON.parse(decoder.decode((await reader.read()).value))).toEqual({
    type: 'done',
    code: 'const Demo = () => <p>안녕</p>;\n\nrender(<Demo />);',
  });
  expect((await reader.read()).done).toBe(true);
});

it('Gemini가 부분 응답 뒤 실패하면 이전 코드를 지우고 다음 모델의 코드로 완료한다', async () => {
  const sse = (events: object[]) => new Response(events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join(''));
  const first = vi.fn(() => sse([
    { candidates: [{ content: { parts: [{ text: '잘린 코드' }] } }] },
    { candidates: [{ finishReason: 'MAX_TOKENS' }] },
  ]));
  const second = vi.fn(() => sse([
    { candidates: [{ content: { parts: [{ text: '모델의 생각', thought: true }] } }] },
    { candidates: [{ content: { parts: [{ text: 'const Card = () => <p>카드</p>;' }] }, finishReason: 'STOP' }] },
  ]));
  vi.stubGlobal('fetch', vi.fn(async (input: string) => {
    const url = new URL(input);
    if (!url.pathname.endsWith(':streamGenerateContent') || url.searchParams.get('alt') !== 'sse') {
      return new Response(null, { status: 400 });
    }
    return url.pathname.includes('gemini-3.1-flash-lite') ? first() : second();
  }));

  const response = await requestGeneration('google');
  const events = (await response.text()).trim().split('\n').map((line) => JSON.parse(line));
  expect(events).toEqual([
    { type: 'delta', text: '잘린 코드' },
    { type: 'reset' },
    { type: 'delta', text: 'const Card = () => <p>카드</p>;' },
    { type: 'done', code: 'const Card = () => <p>카드</p>;\n\nrender(<Card />);' },
  ]);
  expect(first).toHaveBeenCalledTimes(1);
  expect(second).toHaveBeenCalledTimes(1);
});

import { stripCodeFences, ensureRenderCall } from './generator';
import { withModelFallback } from './fallback';
import { GENERATION_STREAM_TYPE, readStreamLines, type GenerationEvent } from '../shared/generationStream';

// 우선순위 순서. 앞 모델이 실패하면 다음 모델로 폴백한다.
const GOOGLE_MODELS = ['gemini-3.1-flash-lite', 'gemini-3.5-flash'];

const SYSTEM_PROMPT = `You are a React component generator. Generate a single React component based on the user's description.

Rules:
- Use inline styles only (no CSS imports, no CSS modules)
- Do NOT use import statements — React is already available in scope as a global
- Define the component as a function, then call render(<ComponentName />) at the end
- Make the component visually appealing with proper styling
- Use React hooks if needed (e.g., React.useState, React.useEffect)
- The component must be completely self-contained
- Respond with ONLY the code block — no explanations, no markdown fences
- Use descriptive variable names and clean formatting
- For colors, prefer modern palettes (gradients, shadows, etc.)
- Ensure the component is interactive where appropriate (hover states, click handlers, etc.)
- Do NOT use TypeScript syntax — no type annotations, no interfaces, no generics, no "as" casts. Write plain JavaScript only.

Example output format:
const GradientButton = () => {
  const [hovered, setHovered] = React.useState(false);

  return (
    <button
      style={{
        background: hovered
          ? 'linear-gradient(135deg, #667eea, #764ba2)'
          : 'linear-gradient(135deg, #764ba2, #667eea)',
        color: 'white',
        border: 'none',
        padding: '12px 24px',
        borderRadius: '8px',
        fontSize: '16px',
        cursor: 'pointer',
        transition: 'all 0.3s ease',
        transform: hovered ? 'scale(1.05)' : 'scale(1)',
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      Click me
    </button>
  );
};

render(<GradientButton />);`;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

type Provider = 'anthropic' | 'google';

const ENV_KEYS: Record<Provider, string | undefined> = {
  anthropic: process.env.ANTHROPIC_API_KEY,
  google: process.env.GOOGLE_API_KEY,
};

function resolveApiKey(provider: Provider, clientKey?: string): string | null {
  return clientKey || ENV_KEYS[provider] || null;
}

const INTERRUPTED_MESSAGE = '코드 생성이 완료되기 전에 연결이 종료되었습니다.';
const TOKEN_LIMIT_MESSAGE = '생성된 코드가 너무 길어 잘렸습니다. 더 간단한 컴포넌트를 요청해주세요.';

async function* readProviderEvents<T>(response: Response) {
  if (!response.body) throw new Error(INTERRUPTED_MESSAGE);

  let data: string[] = [];
  for await (const line of readStreamLines(response.body)) {
    if (line.startsWith('data:')) {
      data.push(line.slice(5).replace(/^ /, ''));
    } else if (line === '' && data.length > 0) {
      const json = data.join('\n');
      data = [];
      if (json) yield JSON.parse(json) as T;
    }
  }
}

type WriteEvent = (event: GenerationEvent) => void;

async function callAnthropic(
  prompt: string,
  apiKey: string,
  signal: AbortSignal,
  write: WriteEvent,
): Promise<string> {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    signal,
    body: JSON.stringify({
      model: 'claude-haiku-4-5-20251001',
      stream: true,
      max_tokens: 4096,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!response.ok) {
    throw new Error(`Claude API error: ${response.status}`);
  }

  let code = '';
  for await (const event of readProviderEvents<{
    type: string;
    content_block?: { type: string; text?: string };
    delta?: { type?: string; text?: string; stop_reason?: string };
    error?: { type?: string };
  }>(response)) {
    if (event.type === 'message_stop') return code;
    if (event.type === 'error') {
      if (event.error?.type === 'overloaded_error') throw new Error('Claude API error: 503');
      if (event.error?.type === 'rate_limit_error') throw new Error('Claude API error: 429');
      throw new Error('Claude API 스트림에서 오류가 발생했습니다.');
    }
    if (event.type === 'message_delta' && event.delta?.stop_reason === 'max_tokens') {
      throw new Error(TOKEN_LIMIT_MESSAGE);
    }

    const block = event.type === 'content_block_delta' ? event.delta : event.content_block;
    if ((block?.type === 'text_delta' || block?.type === 'text') && block.text) {
      code += block.text;
      write({ type: 'delta', text: block.text });
    }
  }
  throw new Error(INTERRUPTED_MESSAGE);
}

async function callGoogleModel(
  prompt: string,
  apiKey: string,
  model: string,
  signal: AbortSignal,
  onText: (text: string) => void,
): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    signal,
    body: JSON.stringify({
      system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { maxOutputTokens: 8192 },
    }),
  });

  if (!response.ok) {
    throw new Error(`Gemini API error: ${response.status}`);
  }

  let code = '';
  for await (const event of readProviderEvents<{
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string; thought?: boolean }> };
      finishReason?: string;
    }>;
    error?: { code?: number };
    promptFeedback?: { blockReason?: string };
  }>(response)) {
    if (event.error) throw new Error(`Gemini API error: ${event.error.code ?? 500}`);
    if (event.promptFeedback?.blockReason) throw new Error('Gemini가 요청을 처리할 수 없습니다.');

    const candidate = event.candidates?.[0];
    const reason = candidate?.finishReason;
    if (reason === 'MAX_TOKENS') throw new Error(TOKEN_LIMIT_MESSAGE);
    if (reason && reason !== 'STOP') throw new Error('Gemini가 코드 생성을 완료하지 못했습니다.');

    const text = candidate?.content?.parts
      ?.filter((part) => !part.thought)
      .map((part) => part.text)
      .join('');
    if (text) {
      code += text;
      onText(text);
    }
    if (reason === 'STOP') {
      if (!stripCodeFences(code)) throw new Error('생성된 코드가 비어 있습니다.');
      return code;
    }
  }
  throw new Error(INTERRUPTED_MESSAGE);
}

async function callGoogle(prompt: string, apiKey: string, signal: AbortSignal, write: WriteEvent) {
  let emitted = false;
  return withModelFallback(GOOGLE_MODELS, (model) => {
    signal.throwIfAborted();
    if (emitted) {
      write({ type: 'reset' });
      emitted = false;
    }
    return callGoogleModel(prompt, apiKey, model, signal, (text) => {
      emitted = true;
      write({ type: 'delta', text });
    });
  });
}

async function generateCode(
  provider: Provider,
  prompt: string,
  key: string,
  signal: AbortSignal,
  write: WriteEvent,
) {
  const text = provider === 'google'
    ? await callGoogle(prompt, key, signal, write)
    : await callAnthropic(prompt, key, signal, write);
  const code = ensureRenderCall(stripCodeFences(text));
  if (!code) throw new Error('생성된 코드가 비어 있습니다.');
  return code;
}

function generationError(err: unknown) {
  const message = err instanceof Error ? err.message : 'Unknown error';
  if (message.includes('503')) {
    return { status: 503, error: 'API 서버가 일시적으로 과부하 상태입니다. 잠시 후 다시 시도해주세요.' };
  }
  if (message.includes('429')) {
    return { status: 429, error: '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.' };
  }
  return { status: 500, error: message };
}

function streamGeneration(provider: Provider, prompt: string, key: string, requestSignal: AbortSignal) {
  const cancellation = new AbortController();
  const signal = AbortSignal.any([requestSignal, cancellation.signal]);
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const write: WriteEvent = (event) => {
        if (!signal.aborted) controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'));
      };

      try {
        const code = await generateCode(provider, prompt, key, signal, write);
        write({ type: 'done', code });
      } catch (err) {
        write({ type: 'error', error: generationError(err).error });
      } finally {
        if (!cancellation.signal.aborted) controller.close();
      }
    },
    cancel() {
      cancellation.abort();
    },
  });

  return new Response(body, {
    headers: {
      ...CORS_HEADERS,
      'Content-Type': `${GENERATION_STREAM_TYPE}; charset=utf-8`,
      'Cache-Control': 'no-cache, no-transform',
    },
  });
}

const server = Bun.serve({
  port: 3002,
  async fetch(req, server) {
    if (req.method === 'OPTIONS') {
      return new Response(null, { headers: CORS_HEADERS });
    }

    const url = new URL(req.url);

    if (req.method === 'GET' && url.pathname === '/api/config') {
      return Response.json(
        {
          envKeys: {
            anthropic: !!ENV_KEYS.anthropic,
            google: !!ENV_KEYS.google,
          },
        },
        { headers: CORS_HEADERS }
      );
    }

    if (req.method === 'POST' && url.pathname === '/api/generate') {
      try {
        const { prompt, apiKey, provider = 'anthropic' } = (await req.json()) as {
          prompt: string;
          apiKey?: string;
          provider?: Provider;
        };

        const resolvedKey = resolveApiKey(provider, apiKey);

        if (!resolvedKey) {
          return Response.json(
            { error: `API key is required. Set ${provider === 'anthropic' ? 'ANTHROPIC_API_KEY' : 'GOOGLE_API_KEY'} in .env or enter it manually.` },
            { status: 400, headers: CORS_HEADERS }
          );
        }

        if (!prompt) {
          return Response.json(
            { error: 'Prompt is required' },
            { status: 400, headers: CORS_HEADERS }
          );
        }

        if (req.headers.get('Accept')?.includes(GENERATION_STREAM_TYPE)) {
          server.timeout(req, 120);
          return streamGeneration(provider, prompt, resolvedKey, req.signal);
        }

        const code = await generateCode(provider, prompt, resolvedKey, req.signal, () => {});
        return Response.json({ code }, { headers: CORS_HEADERS });
      } catch (err) {
        const { status, error } = generationError(err);
        return Response.json({ error }, { status, headers: CORS_HEADERS });
      }
    }

    return Response.json(
      { error: 'Not found' },
      { status: 404, headers: CORS_HEADERS }
    );
  },
});

console.log(`API server running at http://localhost:${server.port}`);

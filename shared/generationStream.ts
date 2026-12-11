export const GENERATION_STREAM_TYPE = 'application/x-ndjson';

export type GenerationEvent =
  | { type: 'delta'; text: string }
  | { type: 'reset' }
  | { type: 'done'; code: string }
  | { type: 'error'; error: string };

export async function* readStreamLines(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let pending = '';
  let finished = false;

  try {
    while (!finished) {
      const { done, value } = await reader.read();
      finished = done;
      pending += decoder.decode(value, { stream: !done });

      const lines = pending.split('\n');
      pending = lines.pop() ?? '';
      for (const line of lines) yield line.replace(/\r$/, '');
    }
    if (pending) yield pending.replace(/\r$/, '');
  } finally {
    if (!finished) await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import App from './App';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('생성 직후 코드 탭에서 스트림을 보고 완료되면 미리보기로 전환한다', async () => {
  const storage = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  });
  let stream!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      stream = controller;
    },
  });
  vi.stubGlobal('fetch', vi.fn(async (url: string) =>
    url === '/api/config'
      ? Response.json({ envKeys: { anthropic: false, google: true } })
      : new Response(body, { headers: { 'Content-Type': 'application/x-ndjson' } }),
  ));

  const user = userEvent.setup();
  const { container } = render(<App />);
  await screen.findByText('.env 키가 연결되어 있습니다.');
  await user.type(screen.getByRole('textbox'), '인사 카드');
  await user.click(screen.getByRole('button', { name: '컴포넌트 생성' }));

  expect(screen.getByRole('button', { name: '코드' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('button', { name: '미리보기' })).toBeDisabled();

  const encoder = new TextEncoder();
  const partial = 'const Greeting = () => <p>안녕';
  const bytes = encoder.encode(JSON.stringify({ type: 'delta', text: partial }) + '\n');
  const split = bytes.indexOf(encoder.encode('안')[0]) + 1;
  await act(async () => stream.enqueue(bytes.slice(0, split)));
  expect(container.querySelector('pre code')).toBeEmptyDOMElement();
  await act(async () => stream.enqueue(bytes.slice(split)));
  expect(container.querySelector('pre code')).toHaveTextContent(partial);
  expect(window.localStorage.getItem('react-component-generator:components')).toBe('[]');

  const code = `${partial}!</p>;\nrender(<Greeting />);`;
  await act(async () => {
    stream.enqueue(encoder.encode(JSON.stringify({ type: 'done', code }) + '\n'));
    stream.close();
  });

  expect(screen.getByRole('button', { name: '미리보기' })).toHaveAttribute('aria-pressed', 'true');
  expect(await screen.findByText('안녕!')).toBeVisible();
});

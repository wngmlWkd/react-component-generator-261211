import { useState, useCallback, useEffect, useRef } from 'react';
import { GENERATION_STREAM_TYPE, readStreamLines, type GenerationEvent } from '../../shared/generationStream';
import type { GeneratedComponent, Provider } from '../types';
import { loadPersistedValue, savePersistedValue } from '../utils/persistence';

const COMPONENTS_STORAGE_KEY = 'react-component-generator:components';

function loadComponents(): GeneratedComponent[] {
  const stored = loadPersistedValue<GeneratedComponent[]>(
    window.localStorage,
    COMPONENTS_STORAGE_KEY,
    [],
  );

  return stored.map((component) => ({
    ...component,
    createdAt: new Date(component.createdAt),
  }));
}

interface UseComponentGeneratorReturn {
  components: GeneratedComponent[];
  pendingComponent: GeneratedComponent | null;
  isLoading: boolean;
  error: string | null;
  generate: (prompt: string, apiKey: string | undefined, provider: Provider) => Promise<void>;
  removeComponent: (id: string) => void;
  clearAll: () => void;
}

export function useComponentGenerator(): UseComponentGeneratorReturn {
  const [components, setComponents] = useState<GeneratedComponent[]>(loadComponents);
  const [pendingComponent, setPendingComponent] = useState<GeneratedComponent | null>(null);
  const generating = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    savePersistedValue(window.localStorage, COMPONENTS_STORAGE_KEY, components);
  }, [components]);

  const generate = useCallback(async (prompt: string, apiKey: string | undefined, provider: Provider) => {
    if (generating.current) return;
    generating.current = true;
    const component: GeneratedComponent = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      prompt,
      code: '',
      createdAt: new Date(),
    };
    setPendingComponent(component);
    setError(null);

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: GENERATION_STREAM_TYPE },
        body: JSON.stringify({ prompt, ...(apiKey && { apiKey }), provider }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to generate component');
      }
      if (!res.body) throw new Error('코드 응답이 비어 있습니다.');

      let code = '';
      for await (const line of readStreamLines(res.body)) {
        if (!line) continue;
        const event = JSON.parse(line) as GenerationEvent;
        switch (event.type) {
          case 'delta':
            code += event.text;
            setPendingComponent({ ...component, code });
            break;
          case 'reset':
            code = '';
            setPendingComponent(component);
            break;
          case 'error':
            throw new Error(event.error);
          case 'done':
            setComponents((prev) => [{ ...component, code: event.code }, ...prev]);
            return;
        }
      }
      throw new Error('코드 생성이 완료되기 전에 연결이 종료되었습니다.');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message);
    } finally {
      generating.current = false;
      setPendingComponent(null);
    }
  }, []);

  const removeComponent = useCallback((id: string) => {
    setComponents((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const clearAll = useCallback(() => {
    setComponents([]);
  }, []);

  return { components, pendingComponent, isLoading: pendingComponent !== null, error, generate, removeComponent, clearAll };
}

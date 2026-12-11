import { useState, useEffect } from 'react';
import { PromptInput } from './components/PromptInput';
import { ComponentCard } from './components/ComponentCard';
import { Icon } from './components/Icon';
import { useComponentGenerator } from './hooks/useComponentGenerator';
import type { Provider } from './types';
import { loadPersistedValue, savePersistedValue } from './utils/persistence';
import './App.css';

const PROVIDER_CONFIG = {
  anthropic: { label: 'Anthropic', placeholder: 'sk-ant-...' },
  google: { label: 'Google', placeholder: 'AIza...' },
} as const;

function App() {
  const [savedSettings, setSavedSettings] = useState(() =>
    loadPersistedValue(window.localStorage, 'react-component-generator:settings', {
      apiKey: '',
      provider: 'google' as Provider,
    }),
  );
  const { apiKey, provider } = savedSettings;
  const [showKey, setShowKey] = useState(false);
  const [envKeys, setEnvKeys] = useState<Record<Provider, boolean>>({
    anthropic: false,
    google: false,
  });
  const { components, pendingComponent, isLoading, error, generate, removeComponent, clearAll } =
    useComponentGenerator();

  useEffect(() => {
    savePersistedValue(window.localStorage, 'react-component-generator:settings', savedSettings);
  }, [savedSettings]);

  useEffect(() => {
    fetch('/api/config')
      .then((res) => res.json())
      .then((data) => setEnvKeys(data.envKeys))
      .catch(() => {});
  }, []);

  const hasEnvKey = envKeys[provider];

  const handleGenerate = (prompt: string) => {
    if (!apiKey.trim() && !hasEnvKey) {
      alert(`${PROVIDER_CONFIG[provider].label} API 키를 입력하거나 .env에 설정해주세요.`);
      return;
    }
    generate(prompt, apiKey || undefined, provider);
  };

  const handleProviderChange = (newProvider: Provider) => {
    setSavedSettings((current) => ({ ...current, provider: newProvider }));
  };

  const activeProvider = PROVIDER_CONFIG[provider].label;

  return (
    <div className="app">
      <header className="app-header">
        <div className="brand">
          <span className="brand-mark"><Icon name="code" /></span>
          <span>React <strong>워크벤치</strong></span>
        </div>
        <span className="provider-badge">
          <span className={hasEnvKey ? 'status-dot status-dot--ready' : 'status-dot'} />
          {activeProvider}
        </span>
      </header>

      <main>
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <h1 id="hero-title">프롬프트로 만드는<br />React 컴포넌트</h1>
            <p>원하는 UI를 설명하고, 결과를 바로 미리보고 코드로 가져가세요.</p>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="art-window">
              <div className="art-toolbar"><i /><i /><i /></div>
              <div className="art-layout">
                <div className="art-tile art-tile--chart">
                  <span className="art-line" />
                  <div className="art-bars"><i /><i /><i /><i /><i /></div>
                </div>
                <div className="art-tile art-tile--list">
                  <span className="art-line" />
                  <i /><i /><i />
                </div>
                <div className="art-tile art-tile--wide"><i /><i /><i /></div>
              </div>
            </div>
            <div className="art-code"><Icon name="code" /></div>
            <Icon name="sparkles" className="art-sparkles" />
          </div>
        </section>

        <div className="workspace">
          <section className="composer-panel" aria-label="컴포넌트 생성">
            <PromptInput onGenerate={handleGenerate} isLoading={isLoading} />
          </section>

          <aside className="settings-panel" aria-label="실행 설정">
            <div className="settings-header">
              <span className="section-icon section-icon--mint"><Icon name="sliders" /></span>
              <h2>실행 설정</h2>
            </div>
            <div className="provider-select">
              <label htmlFor="provider">AI 제공업체</label>
              <select
                id="provider"
                value={provider}
                onChange={(e) => handleProviderChange(e.target.value as Provider)}
              >
                {Object.entries(PROVIDER_CONFIG).map(([key, { label }]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="api-key-input">
              <label htmlFor="api-key">
                API Key
              </label>
              <div className="api-key-field">
                <input
                  id="api-key"
                  type={showKey ? 'text' : 'password'}
                  value={apiKey}
                  onChange={(e) => setSavedSettings((current) => ({ ...current, apiKey: e.target.value }))}
                  placeholder={
                    hasEnvKey
                      ? '서버 키 사용 중'
                      : PROVIDER_CONFIG[provider].placeholder
                  }
                />
                <button
                  className="btn-toggle-key"
                  onClick={() => setShowKey(!showKey)}
                  type="button"
                  aria-label={showKey ? 'API 키 숨기기' : 'API 키 보기'}
                  title={showKey ? 'API 키 숨기기' : 'API 키 보기'}
                >
                  <Icon name={showKey ? 'eyeOff' : 'eye'} />
                </button>
              </div>
              <p className={`key-status ${hasEnvKey ? 'key-status--ready' : ''}`}>
                <Icon name={hasEnvKey ? 'check' : 'alert'} />
                {hasEnvKey ? '.env 키가 연결되어 있습니다.' : '직접 입력하거나 서버 환경변수를 설정하세요.'}
              </p>
            </div>
          </aside>
        </div>

        {error && (
          <div className="error-banner" role="alert">
            <Icon name="alert" />
            <p>{error}</p>
          </div>
        )}

        <section className="results-section" aria-labelledby="results-title">
          <div className="results-header">
            <div className="results-title">
              <span className="section-icon"><Icon name="layers" /></span>
              <h2 id="results-title">생성된 컴포넌트</h2>
              <span className="result-count">{components.length}</span>
            </div>
            {components.length > 0 && (
              <button className="btn-clear" onClick={clearAll}>
                <Icon name="trash" /> 전체 삭제
              </button>
            )}
          </div>

          {components.length === 0 && !isLoading && (
            <div className="empty-state">
              <span className="empty-icon"><Icon name="panel" /></span>
              <h3>첫 컴포넌트를 만들어 보세요</h3>
              <p>생성하면 이곳에서 미리보기를 열고 코드를 복사할 수 있어요.</p>
            </div>
          )}

          {isLoading && (
            <div className="loading-card" role="status">
              <div className="loading-pulse" />
              <p>컴포넌트를 생성하고 있습니다...</p>
            </div>
          )}

          <div className="results-grid">
            {(pendingComponent ? [pendingComponent, ...components] : components).map((component) => (
              <ComponentCard
                key={component.id}
                component={component}
                onRemove={removeComponent}
                onRegenerate={handleGenerate}
                isLoading={isLoading}
                isStreaming={component.id === pendingComponent?.id}
              />
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;

import { useRef, useState, useEffect } from 'react';
import { Icon, type IconName } from './Icon';
import { isPromptWithinLimit, PROMPT_MAX_LENGTH } from '../utils/promptValidation';
import { loadPersistedValue, savePersistedValue } from '../utils/persistence';

const PROMPT_HISTORY_KEY = 'react-component-generator:prompt-history';
const PROMPT_HISTORY_LIMIT = 10;

interface PromptInputProps {
  onGenerate: (prompt: string) => void;
  isLoading: boolean;
}

const EXAMPLES: { label: string; icon: IconName; prompt: string }[] = [
  { label: 'KPI 카드', icon: 'chart', prompt: 'SaaS 관리자용 KPI 카드 3개. 매출, 활성 사용자, 전환율을 비교 가능한 형태로 표시' },
  { label: '알림 설정', icon: 'bell', prompt: '설정 페이지의 알림 토글 패널. 이메일, 슬랙, 주간 리포트 옵션 포함' },
  { label: '검색 필터', icon: 'filter', prompt: '검색 필터 바. 상태, 담당자, 날짜 범위를 선택하고 결과 수를 보여주는 UI' },
  { label: '체크리스트', icon: 'checklist', prompt: '온보딩 체크리스트. 5단계 진행률과 완료/대기 상태를 보여주는 카드' },
  { label: '요금제 비교', icon: 'cards', prompt: '요금제 비교 카드 3개. 추천 플랜을 강조하고 CTA 버튼 포함' },
  { label: '상세 패널', icon: 'panel', prompt: '테이블 행 상세보기 패널. 선택한 고객의 기본 정보와 최근 활동 표시' },
];

export function PromptInput({ onGenerate, isLoading }: PromptInputProps) {
  const [prompt, setPrompt] = useState('');
  const [promptHistory, setPromptHistory] = useState(() =>
    loadPersistedValue<string[]>(window.localStorage, PROMPT_HISTORY_KEY, []),
  );
  const promptField = useRef<HTMLTextAreaElement>(null);
  const isPromptValid = isPromptWithinLimit(prompt);

  useEffect(() => {
    savePersistedValue(window.localStorage, PROMPT_HISTORY_KEY, promptHistory);
  }, [promptHistory]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (prompt.trim() && isPromptValid && !isLoading) {
      setPromptHistory((history) =>
        [prompt.trim(), ...history.filter((item) => item !== prompt.trim())].slice(0, PROMPT_HISTORY_LIMIT),
      );
      onGenerate(prompt.trim());
    }
  };

  const handleExampleClick = (example: string) => {
    setPrompt(example);
    promptField.current?.focus();
  };

  return (
    <div className="prompt-section">
      <div className="prompt-heading">
        <span className="section-icon"><Icon name="sparkles" /></span>
        <h2 id="prompt-title">무엇을 만들까요?</h2>
      </div>
      <form onSubmit={handleSubmit} className="prompt-form">
        <textarea
          ref={promptField}
          aria-labelledby="prompt-title"
          aria-describedby="prompt-length"
          maxLength={PROMPT_MAX_LENGTH}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="예: 고객 목록 테이블 위에 들어갈 검색 필터 바를 만들어줘. 상태, 담당자, 날짜 범위 필터가 필요해."
          className="prompt-textarea"
          rows={3}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              handleSubmit(e);
            }
          }}
        />
        <div className="prompt-actions">
          <span id="prompt-length" aria-live="polite">{prompt.length}/{PROMPT_MAX_LENGTH}</span>
          <span className="keyboard-hint" aria-hidden="true"><kbd>Ctrl / ⌘</kbd><kbd>Enter</kbd></span>
          <button type="submit" className="btn-generate" disabled={!prompt.trim() || !isPromptValid || isLoading}>
            <Icon name="sparkles" />
            {isLoading ? '생성 중...' : '컴포넌트 생성'}
          </button>
        </div>
      </form>
      <div className="prompt-examples">
        {promptHistory.length > 0 && (
          <>
            <span className="examples-label">최근 프롬프트</span>
            {promptHistory.map((item) => (
              <button key={item} className="example-chip" onClick={() => handleExampleClick(item)} type="button">
                {item}
              </button>
            ))}
          </>
        )}
        <span className="examples-label">예시 프롬프트</span>
        {EXAMPLES.map(({ label, icon, prompt }) => (
          <button
            key={label}
            className="example-chip"
            onClick={() => handleExampleClick(prompt)}
            type="button"
          >
            <Icon name={icon} /> {label}
          </button>
        ))}
      </div>
    </div>
  );
}

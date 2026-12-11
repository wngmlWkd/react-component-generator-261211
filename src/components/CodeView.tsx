import { useState } from 'react';
import { Icon } from './Icon';

interface CodeViewProps {
  code: string;
  isStreaming: boolean;
}

export function CodeView({ code, isStreaming }: CodeViewProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="code-panel">
      <div className="panel-header">
        <h3>코드</h3>
        <button className="btn-copy" onClick={handleCopy} disabled={isStreaming}>
          <Icon name={copied ? 'check' : 'copy'} /> {copied ? '복사됨!' : '복사'}
        </button>
      </div>
      <pre className="code-block">
        <code>{code}</code>
      </pre>
    </div>
  );
}

import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface MessageContentProps {
  content: string;
  isStreaming?: boolean;
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Fallback ignored if clipboard access is blocked
    }
  };

  return (
    <div className="folio-glass-subtle my-3 overflow-hidden rounded-2xl">
      <div className="flex items-center justify-between border-b border-slate-900/[0.06] px-4 py-2 dark:border-white/[0.07]">
        <span className="font-mono-code text-[11px] font-medium text-slate-500 dark:text-slate-400">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy code"
          className="inline-flex h-7 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-900/[0.05] hover:text-slate-900 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400 dark:text-slate-300 dark:hover:bg-white/[0.08] dark:hover:text-white"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto px-4 py-3.5 text-[13px] leading-relaxed text-slate-800 dark:text-slate-200">
        <code className="font-mono-code">{code}</code>
      </pre>
    </div>
  );
}

function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-950 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="font-mono-code rounded-md bg-slate-900/[0.055] px-1.5 py-0.5 text-[0.9em] text-slate-800 dark:bg-white/[0.09] dark:text-slate-200"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function renderTextBlocks(block: string, keyPrefix: string, isTailStreaming: boolean) {
  const lines = block.split('\n');
  const elements: React.ReactNode[] = [];
  let listBuffer: string[] = [];

  const flushList = (isEnd: boolean) => {
    if (listBuffer.length === 0) return;
    elements.push(
      <ul
        key={`${keyPrefix}-ul-${elements.length}`}
        className="my-2.5 space-y-1.5 pl-4 text-slate-700 marker:text-slate-400 list-disc dark:text-slate-200/95 dark:marker:text-slate-500"
      >
        {listBuffer.map((item, idx) => {
          const isLastItem = isEnd && idx === listBuffer.length - 1;
          return (
            <li key={idx} className="pl-1 leading-[1.65]">
              {renderInline(item)}
              {isLastItem && isTailStreaming && <StreamingCaret />}
            </li>
          );
        })}
      </ul>
    );
    listBuffer = [];
  };

  let paragraphLines: string[] = [];
  const flushParagraph = (isEnd: boolean) => {
    if (paragraphLines.length === 0) return;
    const text = paragraphLines.join(' ');
    elements.push(
      <p key={`${keyPrefix}-p-${elements.length}`} className="leading-[1.68] text-slate-800 dark:text-[#f5f5f7]">
        {renderInline(text)}
        {isEnd && isTailStreaming && <StreamingCaret />}
      </p>
    );
    paragraphLines = [];
  };

  lines.forEach((rawLine) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(false);
      flushParagraph(false);
      return;
    }
    if (line.startsWith('- ')) {
      flushParagraph(false);
      listBuffer.push(line.slice(2));
    } else {
      flushList(false);
      paragraphLines.push(line);
    }
  });

  flushList(true);
  flushParagraph(true);

  if (elements.length === 0 && isTailStreaming) {
    return [<StreamingCaret key={`${keyPrefix}-caret`} />];
  }

  return elements;
}

function StreamingCaret() {
  return (
    <span
      aria-hidden="true"
      className="animate-caret ml-1 inline-block h-[1.05em] w-[2px] translate-y-[0.16em] rounded-full bg-slate-500 dark:bg-slate-300"
    />
  );
}

export function MessageContent({ content, isStreaming = false }: MessageContentProps) {
  if (!content && isStreaming) {
    return (
      <div className="flex h-6 items-center gap-1.5" aria-label="Generating response">
        <span className="animate-dot-wave h-1.5 w-1.5 rounded-full bg-slate-400 dark:bg-slate-500" />
        <span
          className="animate-dot-wave h-1.5 w-1.5 rounded-full bg-slate-400 dark:bg-slate-500"
          style={{ animationDelay: '150ms' }}
        />
        <span
          className="animate-dot-wave h-1.5 w-1.5 rounded-full bg-slate-400 dark:bg-slate-500"
          style={{ animationDelay: '300ms' }}
        />
      </div>
    );
  }

  const segments: Array<{ type: 'text' | 'code'; value: string; language?: string }> = [];
  const codeRegex = /```([\w-]*)\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = codeRegex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', value: content.slice(lastIndex, match.index) });
    }
    segments.push({ type: 'code', language: match[1], value: match[2].replace(/\n$/, '') });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < content.length) {
    const remaining = content.slice(lastIndex);
    // Handle an unclosed code fence gracefully during streaming
    const openFenceMatch = remaining.match(/```([\w-]*)\n([\s\S]*)$/);
    if (openFenceMatch && openFenceMatch.index !== undefined) {
      if (openFenceMatch.index > 0) {
        segments.push({ type: 'text', value: remaining.slice(0, openFenceMatch.index) });
      }
      segments.push({
        type: 'code',
        language: openFenceMatch[1],
        value: openFenceMatch[2],
      });
    } else {
      segments.push({ type: 'text', value: remaining });
    }
  }

  return (
    <div className="space-y-3 text-[15px] tracking-[0.002em] dark:tracking-[0.01em]">
      {segments.map((segment, index) => {
        const isLast = index === segments.length - 1;
        if (segment.type === 'code') {
          return <CodeBlock key={index} language={segment.language || ''} code={segment.value} />;
        }
        return (
          <div key={index} className="space-y-3">
            {renderTextBlocks(segment.value, `seg-${index}`, isStreaming && isLast)}
          </div>
        );
      })}
    </div>
  );
}

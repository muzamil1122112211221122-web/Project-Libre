import { useState } from 'react';
import { Check, Copy, Paperclip, Pencil, RotateCcw } from 'lucide-react';
import type { ChatMessageItem } from '../types/chat';
import { MessageContent } from './MessageContent';
import { formatTinyClock, UnifiedSentBubble } from './UnifiedBubble';

interface ChatMessageProps {
  message: ChatMessageItem;
  isLatestAssistant: boolean;
  isStreamingAny: boolean;
  onCopy: (content: string) => Promise<void> | void;
  onRegenerate: () => void;
  onEdit: (message: ChatMessageItem) => void;
}

export function ChatMessage({
  message,
  isLatestAssistant,
  isStreamingAny,
  onCopy,
  onRegenerate,
  onEdit,
}: ChatMessageProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await onCopy(message.content);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  if (message.role === 'user') {
    return (
      <div className="animate-msg-pop-sent group flex flex-col items-end">
        {message.attachmentName && (
          <div className="mb-1 mr-3 inline-flex max-w-[80%] items-center gap-1.5 text-[11px] text-neutral-500 dark:text-neutral-400">
            <Paperclip className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="truncate">{message.attachmentName}</span>
          </div>
        )}

        <UnifiedSentBubble
          withTail
          className="mr-2.5 w-fit max-w-[78vw] px-3.5 py-2 text-sm leading-relaxed break-words text-[#2B241B] sm:max-w-[460px] dark:text-[#F3ECE1]"
        >
          <p className="whitespace-pre-wrap break-words">{message.content}</p>
        </UnifiedSentBubble>

        <div className="mt-1 flex items-center gap-1.5 pr-3.5">
          <span className="text-[10px] tabular-nums text-neutral-400">
            {formatTinyClock(message.createdAt)}
          </span>
          <div className="flex items-center gap-0.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-60">
            <button
              type="button"
              onClick={handleCopy}
              aria-label="Copy message"
              className="inline-flex h-6 w-6 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-black/[0.06] hover:text-black active:scale-95 dark:text-neutral-400 dark:hover:bg-white/[0.1] dark:hover:text-white"
            >
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            </button>
            <button
              type="button"
              onClick={() => onEdit(message)}
              disabled={isStreamingAny}
              aria-label="Edit message"
              className="inline-flex h-6 w-6 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-black/[0.06] hover:text-black active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 dark:text-neutral-400 dark:hover:bg-white/[0.1] dark:hover:text-white"
            >
              <Pencil className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-msg-pop-received group flex w-full flex-col items-start">
      {/* Open borderless AI reply with full-width clean reading flow */}
      <div className="w-full px-1 text-[15px] leading-relaxed text-black dark:text-white">
        <MessageContent content={message.content} isStreaming={message.isStreaming} />
      </div>

      {!message.isStreaming && message.content && (
        <div className="mt-2 flex items-center gap-1.5 px-1">
          <span className="text-[10px] tabular-nums text-neutral-400">
            {message.wasStopped ? 'Stopped · ' : ''}
            {formatTinyClock(message.createdAt)}
          </span>
          <div
            className={`flex items-center gap-1 transition-opacity duration-150 ${
              isLatestAssistant
                ? 'opacity-80 group-hover:opacity-100'
                : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-65'
            }`}
          >
            <button
              type="button"
              onClick={handleCopy}
              aria-label="Copy response"
              className="folio-glass-pill inline-flex h-6 items-center gap-1 rounded-full px-2 text-[10.5px] font-medium text-neutral-700 transition-transform hover:text-black active:scale-95 dark:text-neutral-200 dark:hover:text-white"
            >
              {copied ? (
                <>
                  <Check className="h-2.5 w-2.5" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-2.5 w-2.5" aria-hidden="true" />
                  <span>Copy</span>
                </>
              )}
            </button>

            {isLatestAssistant && (
              <button
                type="button"
                onClick={onRegenerate}
                disabled={isStreamingAny}
                aria-label="Regenerate response"
                className="folio-glass-pill inline-flex h-6 items-center gap-1 rounded-full px-2 text-[10.5px] font-medium text-neutral-700 transition-transform hover:text-black active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 dark:text-neutral-200 dark:hover:text-white"
              >
                <RotateCcw className="h-2.5 w-2.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

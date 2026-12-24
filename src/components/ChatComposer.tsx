import React, { useEffect, useRef, useState } from 'react';
import { Paperclip, Plus, Send, Square, X } from 'lucide-react';
import { useLiquidHoldPhysics } from '../hooks/useLiquidHoldPhysics';

const IDLE_PLACEHOLDERS = [
  'Message AI…',
  'Ask anything on your mind…',
  'Summarize a long note…',
  'Brainstorm fresh ideas…',
  'Explain something simply…',
  'Draft a quick reply…',
  'Plan your day in 3 steps…',
  'Polish a rough email…',
  'Outline a new project…',
  'Translate a short phrase…',
  'Break down a tough topic…',
  'Compare two options clearly…',
  'Write a catchy headline…',
  'Turn bullet points into prose…',
  'Debug a tricky snippet…',
  'Suggest a weekend plan…',
  'Rewrite this in a warmer tone…',
  'List pros and cons…',
  'Generate five creative names…',
  'Map out a learning path…',
  'Shorten a long paragraph…',
  'Spot flaws in an argument…',
  'Draft a friendly follow-up…',
  'Turn ideas into a checklist…',
  'Prep questions for a meeting…',
  'Make a quick grocery list…',
  'Find a simpler way to say it…',
  'Write a clean function…',
  'Plan a focused study block…',
  'Give feedback on a draft…',
  'Think through a hard choice…',
  'Suggest a book to read next…',
  'Draft a crisp bio…',
  'Explain this like I’m new…',
  'Turn notes into action items…',
  'Build a simple workout plan…',
  'Write a thoughtful apology…',
  'Explore a curious question…',
  'Sketch a product tagline…',
  'Review a presentation flow…',
  'Plan a calm evening routine…',
  'Help write a birthday note…',
  'Clarify a confusing concept…',
  'Organize scattered thoughts…',
  'Draft a polite decline…',
  'Suggest quick dinner ideas…',
  'Turn a goal into weekly steps…',
  'Check tone before sending…',
  'Spark a story opening…',
  'Start with a single question…',
];

interface ChatComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onStop: () => void;
  isStreaming: boolean;
  hasMessages: boolean;
  editingLabel: string | null;
  onCancelEdit: () => void;
  attachmentName: string | null;
  onAttachFile: (fileName: string) => void;
  onRemoveAttachment: () => void;
  onInputFocus?: () => void;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
}

export function ChatComposer({
  value,
  onChange,
  onSend,
  onStop,
  isStreaming,
  hasMessages,
  editingLabel,
  onCancelEdit,
  attachmentName,
  onAttachFile,
  onRemoveAttachment,
  onInputFocus,
  inputRef,
}: ChatComposerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [composerHeight, setComposerHeight] = useState(40);
  const [sendPulse, setSendPulse] = useState(false);
  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [typedLength, setTypedLength] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [placeholderDismissed, setPlaceholderDismissed] = useState(false);

  // Strong crisp pop on small buttons; subtle elastic lift on wide message bar
  const attachHold = useLiquidHoldPhysics({
    baseScaleX: 1.36,
    baseScaleY: 1.36,
    maxStretchX: 0.56,
    maxStretchY: 0.56,
    holdDelayMs: 155,
    dragEngageThreshold: 3,
    suppressClickDragThreshold: 9,
    preventDefaultOnDown: true,
    capturePointer: true,
  });

  const msgBarHold = useLiquidHoldPhysics({
    mode: 'bar',
    baseScaleX: 1.037,
    baseScaleY: 1.047,
    maxStretchX: composerHeight <= 56 ? 0.14 : 0.09,
    maxStretchY: composerHeight <= 56 ? 0.14 : 0.09,
    holdDelayMs: 145,
    dragEngageThreshold: 4,
    suppressClickDragThreshold: 7,
    captureOnHold: true,
    liftShadow: true,
  });

  const sendHold = useLiquidHoldPhysics({
    baseScaleX: 1.36,
    baseScaleY: 1.36,
    maxStretchX: 0.56,
    maxStretchY: 0.56,
    holdDelayMs: 155,
    dragEngageThreshold: 3,
    suppressClickDragThreshold: 9,
    preventDefaultOnDown: true,
    capturePointer: true,
  });

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const next = Math.min(Math.max(el.scrollHeight, 40), 132);
    el.style.height = `${next}px`;
    setComposerHeight(next);
  }, [value, inputRef]);

  const showAnimatedPlaceholder =
    !hasMessages &&
    !value &&
    !attachmentName &&
    !isInputFocused &&
    !placeholderDismissed;

  useEffect(() => {
    if (!showAnimatedPlaceholder) return;

    const currentPrompt = IDLE_PLACEHOLDERS[placeholderIndex];
    let delay = 50;

    if (!isDeleting && typedLength < currentPrompt.length) {
      const nextChar = currentPrompt[typedLength];
      delay = nextChar === ' ' ? 32 : 46 + Math.floor(Math.random() * 18);
      const timer = window.setTimeout(() => {
        setTypedLength((prev) => prev + 1);
      }, delay);
      return () => window.clearTimeout(timer);
    }

    if (!isDeleting && typedLength >= currentPrompt.length) {
      const timer = window.setTimeout(() => {
        setIsDeleting(true);
      }, 1600);
      return () => window.clearTimeout(timer);
    }

    if (isDeleting && typedLength > 0) {
      delay = 26;
      const timer = window.setTimeout(() => {
        setTypedLength((prev) => prev - 1);
      }, delay);
      return () => window.clearTimeout(timer);
    }

    const timer = window.setTimeout(() => {
      setIsDeleting(false);
      setPlaceholderIndex((prev) => (prev + 1) % IDLE_PLACEHOLDERS.length);
    }, 260);
    return () => window.clearTimeout(timer);
  }, [showAnimatedPlaceholder, placeholderIndex, typedLength, isDeleting]);

  useEffect(() => {
    if (hasMessages) {
      setPlaceholderDismissed(false);
    }
  }, [hasMessages]);

  const canSend = (value.trim().length > 0 || Boolean(attachmentName)) && !isStreaming;

  const triggerSend = () => {
    if (!canSend) return;
    setSendPulse(true);
    window.setTimeout(() => setSendPulse(false), 300);
    onSend();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      triggerSend();
    } else if (event.key === 'Escape') {
      if (isStreaming) {
        event.preventDefault();
        onStop();
      } else if (editingLabel) {
        event.preventDefault();
        onCancelEdit();
      }
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      onAttachFile(file.name);
    }
    event.target.value = '';
  };

  const sendActionRef = useRef<() => void>(() => {});
  sendActionRef.current = () => {
    if (isStreaming) {
      onStop();
    } else {
      triggerSend();
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (sendHold.shouldSuppressClick()) return;
        sendHold.runAfterAnimation(() => {
          sendActionRef.current();
        });
      }}
      className="w-full"
    >
      {(editingLabel || attachmentName) && (
        <div className="animate-folio-enter mb-2 flex flex-wrap items-center gap-2 pl-12">
          {editingLabel && (
            <span className="folio-glass-pill inline-flex items-center gap-1.5 rounded-full py-1 pl-3 pr-1.5 text-[11.5px] font-medium text-neutral-800 dark:text-neutral-100">
              <span>Editing message</span>
              <button
                type="button"
                onClick={onCancelEdit}
                aria-label="Cancel edit"
                className="inline-flex h-5 w-5 items-center justify-center rounded-full hover:bg-black/[0.08] dark:hover:bg-white/[0.12]"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          )}

          {attachmentName && (
            <span className="folio-glass-pill inline-flex max-w-full items-center gap-1.5 rounded-full py-1 pl-3 pr-1.5 text-[11.5px] font-medium text-neutral-800 dark:text-neutral-100">
              <Paperclip className="h-3 w-3 shrink-0 opacity-70" aria-hidden="true" />
              <span className="max-w-[180px] truncate">{attachmentName}</span>
              <button
                type="button"
                onClick={onRemoveAttachment}
                aria-label="Remove attachment"
                className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-neutral-500 hover:bg-black/[0.08] hover:text-black dark:text-neutral-400 dark:hover:bg-white/[0.12] dark:hover:text-white"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          )}
        </div>
      )}

      {/* Exact Folio composer bar with full liquid hold physics on every control */}
      <div className="flex w-full items-end gap-2">
        <input
          ref={fileInputRef}
          type="file"
          onChange={handleFileChange}
          className="sr-only"
          aria-hidden="true"
          tabIndex={-1}
        />

        <button
          type="button"
          {...attachHold.handlers}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            if (attachHold.shouldSuppressClick()) return;
            attachHold.runAfterAnimation(() => {
              fileInputRef.current?.click();
            });
          }}
          style={attachHold.style}
          disabled={isStreaming}
          title="Attach file"
          aria-label="Attach file"
          className={`folio-glass-yellow relative flex h-10 w-10 shrink-0 touch-none select-none items-center justify-center rounded-full disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c2ae92] ${
            attachHold.lifting ? 'z-30' : 'z-10'
          }`}
        >
          <Plus
            className={`pointer-events-none h-4 w-4 transition-transform duration-200 ${
              attachmentName ? 'opacity-100' : 'opacity-85'
            }`}
          />
        </button>

        <div
          {...msgBarHold.handlers}
          style={msgBarHold.style}
          onClick={() => {
            if (msgBarHold.shouldSuppressClick()) return;
            if (!hasMessages) {
              setPlaceholderDismissed(true);
            }
            if (document.activeElement !== inputRef.current) {
              msgBarHold.runAfterAnimation(() => {
                inputRef.current?.focus();
              });
            }
          }}
          className={`relative flex min-w-0 flex-1 rounded-[20px] ${
            msgBarHold.lifting ? 'z-30' : 'z-10'
          } ${
            msgBarHold.held || msgBarHold.dragging
              ? 'folio-no-select select-none touch-none'
              : composerHeight < 132
                ? 'touch-none'
                : 'touch-pan-y'
          }`}
        >
          {!hasMessages && !value && !attachmentName && (
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute inset-y-0 left-4 right-4 z-10 flex items-center overflow-hidden text-sm leading-[22px] text-neutral-400 transition-opacity duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isInputFocused || placeholderDismissed ? 'opacity-0' : 'opacity-100'
              }`}
            >
              <span className="truncate">
                {IDLE_PLACEHOLDERS[placeholderIndex].slice(0, typedLength)}
              </span>
              <span
                aria-hidden="true"
                className="animate-caret ml-[1px] inline-block h-[16px] w-[1.5px] shrink-0 rounded-full bg-[#b59d7e]/85 dark:bg-[#d8c4a6]/85"
              />
            </span>
          )}
          <textarea
            ref={inputRef}
            rows={1}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={() => {
              setIsInputFocused(true);
              setPlaceholderDismissed(true);
              onInputFocus?.();
            }}
            onBlur={() => {
              setIsInputFocused(false);
              if (!value.trim() && !attachmentName) {
                setPlaceholderDismissed(false);
              }
            }}
            onMouseDown={(e) => {
              if (document.activeElement !== inputRef.current) {
                e.preventDefault();
              }
            }}
            onDragStart={(e) => e.preventDefault()}
            draggable={false}
            maxLength={2000}
            placeholder={
              hasMessages
                ? 'Ask follow up'
                : isInputFocused || placeholderDismissed
                  ? 'Start typing…'
                  : ''
            }
            aria-label="Message input"
            className={`folio-glass-subtle min-h-10 max-h-[132px] w-full resize-none rounded-[20px] px-4 py-[8px] text-sm leading-[22px] text-black caret-[#b59d7e] placeholder:text-neutral-400 transition-[height,box-shadow,border-color] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] focus:outline-none focus:ring-2 focus:ring-[#c2ae92]/50 dark:text-white dark:caret-[#d8c4a6] dark:focus:ring-[#d4be9e]/35 ${
              msgBarHold.held || msgBarHold.dragging
                ? 'folio-no-select pointer-events-none select-none touch-none'
                : composerHeight < 132
                  ? 'touch-none overflow-hidden'
                  : 'touch-pan-y overflow-y-auto no-scrollbar'
            }`}
          />
        </div>

        <button
          type="submit"
          {...sendHold.handlers}
          onMouseDown={(e) => e.preventDefault()}
          style={sendHold.style}
          aria-disabled={!canSend && !isStreaming}
          aria-label={isStreaming ? 'Stop generating' : 'Send message'}
          title={isStreaming ? 'Stop' : 'Send'}
          className={`folio-glass-yellow relative flex h-10 w-10 shrink-0 touch-none select-none items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c2ae92] ${
            sendHold.lifting ? 'z-30' : 'z-10'
          } ${sendPulse && !sendHold.lifting ? 'animate-send-pulse' : ''}`}
        >
          {isStreaming ? (
            <Square className="pointer-events-none h-3.5 w-3.5 fill-current" aria-hidden="true" />
          ) : (
            <Send
              className={`pointer-events-none h-4 w-4 transition-opacity ${
                canSend ? 'opacity-100' : 'opacity-45'
              }`}
              aria-hidden="true"
            />
          )}
        </button>
      </div>
    </form>
  );
}

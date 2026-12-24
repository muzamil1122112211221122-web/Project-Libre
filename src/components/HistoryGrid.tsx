import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Plus, Search, Trash2, X } from 'lucide-react';
import { useLiquidHoldPhysics } from '../hooks/useLiquidHoldPhysics';
import type { ChatThread } from '../types/chat';

const PERSONA_PRESETS = [
  { label: 'Concise', value: 'Reply briefly and directly in 2–3 crisp sentences.' },
  { label: 'Teacher', value: 'Explain step by step like a patient, clear tutor.' },
  { label: 'Friendly', value: 'Keep the tone warm, natural, and conversational.' },
  { label: 'Coder', value: 'Respond like a senior engineer with clean code examples.' },
];

interface HistoryGridProps {
  threads: ChatThread[];
  activeThreadId: string | null;
  onSelectThread: (threadId: string) => void;
  onNewChat: () => void;
  onUpdateThread: (threadId: string, patch: { title?: string; persona?: string }) => void;
  onDeleteThread: (threadId: string) => void;
  className?: string;
}

export function HistoryGrid({
  threads,
  activeThreadId,
  onSelectThread,
  onNewChat,
  onUpdateThread,
  onDeleteThread,
  className = '',
}: HistoryGridProps) {
  const [query, setQuery] = useState('');
  const [menuThreadId, setMenuThreadId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftPersona, setDraftPersona] = useState('');
  const [holdingId, setHoldingId] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const holdTimerRef = useRef<number | null>(null);
  const holdStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const suppressSelectUntilRef = useRef(0);

  const inboxSearchHold = useLiquidHoldPhysics({
    mode: 'bar',
    baseScaleX: 1.04,
    baseScaleY: 1.047,
    maxStretchX: 0.14,
    maxStretchY: 0.14,
    holdDelayMs: 120,
    dragEngageThreshold: 3,
    suppressClickDragThreshold: 6,
    captureOnHold: true,
    liftShadow: true,
  });

  useEffect(() => {
    if (inboxSearchHold.held || inboxSearchHold.dragging) {
      searchInputRef.current?.blur();
    }
  }, [inboxSearchHold.held, inboxSearchHold.dragging]);

  const newChatHold = useLiquidHoldPhysics({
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

  const menuThread = useMemo(
    () => threads.find((t) => t.id === menuThreadId) ?? null,
    [threads, menuThreadId]
  );

  const clearHoldTimer = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setHoldingId(null);
  };

  useEffect(() => {
    return () => {
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
      }
    };
  }, []);

  const openChatSettings = (thread: ChatThread) => {
    setMenuThreadId(thread.id);
    setDraftTitle(thread.title);
    setDraftPersona(thread.persona ?? '');
    suppressSelectUntilRef.current = Date.now() + 450;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(12);
      } catch {
        // Ignore unsupported vibrate
      }
    }
    window.requestAnimationFrame(() => titleInputRef.current?.focus());
  };

  useEffect(() => {
    if (!menuThreadId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuThreadId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuThreadId]);

  const startHold = (e: React.PointerEvent<HTMLButtonElement>, thread: ChatThread) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    clearHoldTimer();
    holdStartRef.current = { x: e.clientX, y: e.clientY };
    setHoldingId(thread.id);
    holdTimerRef.current = window.setTimeout(() => {
      holdTimerRef.current = null;
      setHoldingId(null);
      openChatSettings(thread);
    }, 380);
  };

  const moveHold = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (holdTimerRef.current === null) return;
    const dist = Math.hypot(
      e.clientX - holdStartRef.current.x,
      e.clientY - holdStartRef.current.y
    );
    if (dist > 10) {
      clearHoldTimer();
    }
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (!menuThread) return;
    const cleanTitle = draftTitle.trim() || menuThread.title;
    onUpdateThread(menuThread.id, {
      title: cleanTitle,
      persona: draftPersona.trim(),
    });
    setMenuThreadId(null);
  };

  const handleDeleteFromMenu = () => {
    if (!menuThread) return;
    onDeleteThread(menuThread.id);
    setMenuThreadId(null);
  };

  const filteredThreads = useMemo(() => {
    const nonEmpty = threads.filter((t) => Array.isArray(t.messages) && t.messages.length > 0);
    const q = query.trim().toLowerCase();
    if (!q) return nonEmpty;
    return nonEmpty.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.preview.toLowerCase().includes(q) ||
        t.dateLabel.toLowerCase().includes(q) ||
        (t.persona && t.persona.toLowerCase().includes(q))
    );
  }, [threads, query]);

  return (
    <aside
      className={`relative flex h-full min-h-0 flex-col bg-white pt-[max(0.75rem,env(safe-area-inset-top))] sm:pt-4 md:border-r md:border-black/5 dark:bg-[#0B0B0B] dark:md:border-white/10 ${className}`}
    >
      {/* Simplified header: just the minimal frosted search pill */}
      <div className="px-3.5 pt-1 pb-2.5">
        <div
          {...inboxSearchHold.handlers}
          style={inboxSearchHold.style}
          onClick={() => {
            if (inboxSearchHold.shouldSuppressClick()) return;
            if (document.activeElement !== searchInputRef.current) {
              inboxSearchHold.runAfterAnimation(() => {
                searchInputRef.current?.focus();
              });
            }
          }}
          className={`relative w-full touch-none rounded-full ${
            inboxSearchHold.lifting ? 'z-30' : 'z-10'
          } ${inboxSearchHold.held || inboxSearchHold.dragging ? 'folio-no-select select-none' : ''}`}
        >
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500 dark:text-neutral-400"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onMouseDown={(e) => {
              if (document.activeElement !== searchInputRef.current) {
                e.preventDefault();
              }
            }}
            onDragStart={(e) => e.preventDefault()}
            draggable={false}
            placeholder="Search chats"
            aria-label="Search chats"
            className={`folio-glass-subtle w-full touch-none rounded-full py-2 pl-9 pr-4 text-xs text-black caret-[#b59d7e] placeholder:text-neutral-400 transition-[box-shadow,border-color] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] focus:outline-none focus:ring-2 focus:ring-[#c2ae92]/50 dark:text-white dark:caret-[#d8c4a6] dark:focus:ring-[#d4be9e]/35 ${
              inboxSearchHold.held || inboxSearchHold.dragging
                ? 'folio-no-select pointer-events-none select-none'
                : ''
            }`}
          />
        </div>
      </div>

      {/* Minimal conversation list with top/bottom fade scrims */}
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-10 h-5 bg-gradient-to-b from-white via-white/80 to-transparent dark:from-[#0B0B0B] dark:via-[#0B0B0B]/80 dark:to-transparent"
        />

        <div className="no-scrollbar flex-1 space-y-1 overflow-y-auto px-2.5 pt-2 pb-24">
          {filteredThreads.length === 0 ? (
            <div className="px-4 py-12 text-center text-xs text-neutral-500 dark:text-neutral-400">
              {query.trim() ? 'No matching chats.' : 'No chats yet.'}
            </div>
          ) : (
            filteredThreads.map((thread) => {
              const isActive = thread.id === activeThreadId;
              const isHeld = thread.id === holdingId;
              return (
                <button
                  key={thread.id}
                  type="button"
                  onPointerDown={(e) => startHold(e, thread)}
                  onPointerMove={moveHold}
                  onPointerUp={clearHoldTimer}
                  onPointerCancel={clearHoldTimer}
                  onPointerLeave={clearHoldTimer}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    clearHoldTimer();
                    openChatSettings(thread);
                  }}
                  onClick={() => {
                    if (Date.now() < suppressSelectUntilRef.current) return;
                    onSelectThread(thread.id);
                  }}
                  className={`block w-full select-none rounded-2xl px-3.5 py-2.5 text-left transition-[transform,background-color] duration-150 focus-visible:outline-none ${
                    isHeld ? 'scale-[0.97]' : 'scale-100'
                  } ${
                    isActive
                      ? 'folio-glass-subtle'
                      : 'hover:bg-black/[0.03] active:bg-black/[0.045] dark:hover:bg-white/[0.04] dark:active:bg-white/[0.06]'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[13.5px] font-semibold text-black dark:text-white">
                      {thread.title}
                    </span>
                    <span className="shrink-0 text-[10.5px] tabular-nums text-neutral-400 dark:text-neutral-500">
                      {thread.dateLabel}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[12px] text-neutral-500 dark:text-neutral-400">
                    {thread.preview}
                  </p>
                  {thread.persona?.trim() && (
                    <p className="mt-0.5 truncate text-[10.5px] font-medium text-[#9f8869] dark:text-[#cbb593]">
                      Persona: {thread.persona.trim()}
                    </p>
                  )}
                </button>
              );
            })
          )}
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-16 bg-gradient-to-t from-white via-white/80 to-transparent dark:from-[#0B0B0B] dark:via-[#0B0B0B]/80 dark:to-transparent"
        />

        {/* Floating bottom-right sand New Chat button */}
        <button
          type="button"
          {...newChatHold.handlers}
          onMouseDown={(e) => e.preventDefault()}
          style={newChatHold.style}
          onClick={() => {
            if (newChatHold.shouldSuppressClick()) return;
            newChatHold.runAfterAnimation(() => {
              onNewChat();
            });
          }}
          aria-label="New chat"
          title="New chat"
          className={`folio-glass-yellow absolute right-4 bottom-[max(1.25rem,env(safe-area-inset-bottom))] flex h-12 w-12 touch-none select-none items-center justify-center rounded-full shadow-lg ${
            newChatHold.lifting ? 'z-30' : 'z-20'
          }`}
        >
          <Plus className="pointer-events-none h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Per-chat long-press Settings popup (portaled so it centers across the entire viewport) */}
      {menuThread &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Chat settings"
            onClick={() => setMenuThreadId(null)}
            className="animate-folio-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/25 px-4 backdrop-blur-[4px] dark:bg-black/50"
          >
            <form
              onSubmit={handleSaveSettings}
              onClick={(e) => e.stopPropagation()}
              className="folio-glass animate-folio-popup w-full max-w-xs rounded-[24px] p-4"
            >
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-[14px] font-semibold text-black dark:text-white">
                  Chat settings
                </h2>
                <button
                  type="button"
                  onClick={() => setMenuThreadId(null)}
                  aria-label="Close chat settings"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-black/[0.06] hover:text-black dark:text-neutral-400 dark:hover:bg-white/[0.1] dark:hover:text-white"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="space-y-3">
                <label className="block">
                  <span className="mb-1 block text-[11.5px] font-medium text-neutral-500 dark:text-neutral-400">
                    Chat name
                  </span>
                  <input
                    ref={titleInputRef}
                    type="text"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    maxLength={80}
                    placeholder="Enter chat name"
                    className="folio-glass-subtle w-full rounded-xl px-3 py-2 text-[13px] text-black caret-[#b59d7e] placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#c2ae92]/50 dark:text-white dark:caret-[#d8c4a6] dark:focus:ring-[#d4be9e]/35"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-[11.5px] font-medium text-neutral-500 dark:text-neutral-400">
                    AI persona
                  </span>
                  <textarea
                    rows={2}
                    value={draftPersona}
                    onChange={(e) => setDraftPersona(e.target.value)}
                    maxLength={240}
                    placeholder="Optional instructions for this chat…"
                    className="folio-glass-subtle w-full resize-none rounded-xl px-3 py-2 text-[13px] leading-snug text-black caret-[#b59d7e] placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#c2ae92]/50 dark:text-white dark:caret-[#d8c4a6] dark:focus:ring-[#d4be9e]/35"
                  />
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {PERSONA_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setDraftPersona(preset.value)}
                        className="rounded-lg bg-black/[0.04] px-2 py-1 text-[11px] font-medium text-neutral-600 transition-colors hover:bg-black/[0.08] hover:text-black dark:bg-white/[0.06] dark:text-neutral-300 dark:hover:bg-white/[0.12] dark:hover:text-white"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </label>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleDeleteFromMenu}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[12.5px] font-medium text-red-600 transition-colors hover:bg-red-500/10 dark:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Delete</span>
                </button>

                <button
                  type="submit"
                  className="folio-glass-yellow relative rounded-xl px-4 py-2 text-[12.5px] font-semibold"
                >
                  Save
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
    </aside>
  );
}

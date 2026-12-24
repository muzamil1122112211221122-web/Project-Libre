import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, Moon, Plus, Settings, Sun, Volume2, VolumeX } from 'lucide-react';
import { ChatComposer } from './components/ChatComposer';
import { ChatMessage } from './components/ChatMessage';
import { HistoryGrid } from './components/HistoryGrid';
import { useLiquidHoldPhysics } from './hooks/useLiquidHoldPhysics';
import type { ChatMessageItem, ChatThread } from './types/chat';
import {
  buildPreviewResponse,
  deriveThreadPreview,
  deriveThreadTitle,
} from './utils/previewResponses';
import { playMessageSendSound, playPaperClick } from './utils/sound';

const THEME_STORAGE_KEY = 'clair-theme';
const SOUND_STORAGE_KEY = 'clair-sound';
const THREADS_STORAGE_KEY = 'clair-threads-v1';

const WELCOME_HEADLINES = [
  'What’s on your mind?',
  'Where should we start?',
  'Ready when you are.',
  'What are we thinking through?',
  'Got a question or an idea?',
  'Let’s figure it out together.',
  'What would you like to explore?',
  'Need a fresh perspective?',
  'What’s next on your list?',
  'Say the word.',
];

function pickNextWelcomeIndex(current: number): number {
  if (WELCOME_HEADLINES.length <= 1) return 0;
  let next = Math.floor(Math.random() * WELCOME_HEADLINES.length);
  if (next === current) {
    next = (current + 1 + Math.floor(Math.random() * (WELCOME_HEADLINES.length - 1))) % WELCOME_HEADLINES.length;
  }
  return next;
}

function createId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function loadThreads(): ChatThread[] {
  try {
    const raw = localStorage.getItem(THREADS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (t) =>
          t &&
          typeof t.id === 'string' &&
          !t.id.startsWith('seed-') &&
          Array.isArray(t.messages) &&
          t.messages.length > 0
      );
    }
  } catch {
    // Fallback to empty chat history
  }
  return [];
}

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false;
    return document.documentElement.classList.contains('dark');
  });
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem(SOUND_STORAGE_KEY);
      return raw === null ? true : raw === 'true';
    } catch {
      return true;
    }
  });
  const [mobileShowList, setMobileShowList] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [threads, setThreads] = useState<ChatThread[]>(loadThreads);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [input, setInput] = useState('');
  const [attachmentName, setAttachmentName] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [toastText, setToastText] = useState<string | null>(null);
  const [welcomeIndex, setWelcomeIndex] = useState<number>(() =>
    Math.floor(Math.random() * WELCOME_HEADLINES.length)
  );
  const [chatTransitionKey, setChatTransitionKey] = useState(0);

  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const bottomAnchorRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLElement>(null);
  const scrollBtnWrapRef = useRef<HTMLDivElement>(null);
  const settingsWrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const lastKbOffsetRef = useRef(0);
  const streamTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const activeStreamIdRef = useRef<string | null>(null);
  const activeThreadIdRef = useRef<string | null>(null);
  const regenerateCountRef = useRef<Record<string, number>>({});
  const shouldStickToBottomRef = useRef(true);

  // Strong crisp pop on small circular header buttons with damped spring bounce
  const backHold = useLiquidHoldPhysics({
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

  const settingsHold = useLiquidHoldPhysics({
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
    if (!settingsOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (settingsWrapRef.current && !settingsWrapRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSettingsOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [settingsOpen]);

  const showToast = useCallback((text: string) => {
    setToastText(text);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastText(null);
      toastTimerRef.current = null;
    }, 1500);
  }, []);

  useEffect(() => {
    activeThreadIdRef.current = activeThreadId;
  }, [activeThreadId]);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  useEffect(() => {
    try {
      localStorage.setItem(SOUND_STORAGE_KEY, String(soundEnabled));
    } catch {
      // Ignore storage errors
    }
  }, [soundEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem(THREADS_STORAGE_KEY, JSON.stringify(threads));
    } catch {
      // Ignore storage quota errors
    }
  }, [threads]);

  const syncThread = useCallback((threadId: string, nextMessages: ChatMessageItem[]) => {
    if (nextMessages.length === 0) return;
    const firstUser = nextMessages.find((m) => m.role === 'user');
    const lastAssistant = [...nextMessages].reverse().find((m) => m.role === 'assistant' && m.content);
    const title = firstUser ? deriveThreadTitle(firstUser.content) : 'New Conversation';
    const preview = lastAssistant
      ? deriveThreadPreview(lastAssistant.content)
      : firstUser
        ? deriveThreadPreview(firstUser.content)
        : '';

    const cleanMessages = nextMessages.map((m) => ({ ...m, isStreaming: false }));

    setThreads((prev) => {
      const existing = prev.find((t) => t.id === threadId);
      const updated: ChatThread = {
        id: threadId,
        title:
          existing && (existing.customTitle || existing.id.startsWith('seed-'))
            ? existing.title
            : title,
        customTitle: existing?.customTitle,
        persona: existing?.persona,
        dateLabel: 'Today',
        preview,
        updatedAt: Date.now(),
        messages: cleanMessages,
      };
      const rest = prev.filter((t) => t.id !== threadId);
      return [updated, ...rest];
    });
  }, []);

  const clearStreamTimer = useCallback(() => {
    if (streamTimerRef.current !== null) {
      window.clearTimeout(streamTimerRef.current);
      streamTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearStreamTimer();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [clearStreamTimer]);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const el = scrollAreaRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
  }, []);

  const handleScroll = useCallback(() => {
    const el = scrollAreaRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 96;
    shouldStickToBottomRef.current = nearBottom;
    setShowScrollButton(!nearBottom && messages.length > 0);
  }, [messages.length]);

  useEffect(() => {
    if (shouldStickToBottomRef.current && messages.length > 0) {
      scrollToBottom(isStreaming ? 'auto' : 'smooth');
    }
  }, [messages, isStreaming, scrollToBottom]);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;

    let rafId: number | null = null;
    const syncViewport = () => {
      rafId = null;
      const raw = window.innerHeight - (vv.height + vv.offsetTop);
      const next = raw > 40 ? Math.round(raw) : 0;
      const prev = lastKbOffsetRef.current;
      if (next === prev) return;
      lastKbOffsetRef.current = next;

      // Direct 1:1 transform sync (no CSS transition lag) so composer moves in lockstep with the OS keyboard
      const transform = next > 0 ? `translate3d(0, -${next}px, 0)` : '';
      if (footerRef.current) {
        footerRef.current.style.transform = transform;
      }
      if (scrollBtnWrapRef.current) {
        scrollBtnWrapRef.current.style.transform = transform;
      }
      if (scrollAreaRef.current) {
        scrollAreaRef.current.style.paddingBottom = next > 0 ? `${next + 128}px` : '';
        if (next > prev && shouldStickToBottomRef.current) {
          scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
        }
      }
    };

    const scheduleSync = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(syncViewport);
    };

    vv.addEventListener('resize', scheduleSync);
    vv.addEventListener('scroll', scheduleSync);
    syncViewport();
    return () => {
      vv.removeEventListener('resize', scheduleSync);
      vv.removeEventListener('scroll', scheduleSync);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, []);

  useEffect(() => {
    if (showScrollButton && scrollBtnWrapRef.current) {
      const kb = lastKbOffsetRef.current;
      scrollBtnWrapRef.current.style.transform = kb > 0 ? `translate3d(0, -${kb}px, 0)` : '';
    }
  }, [showScrollButton]);

  const stopStreaming = useCallback(() => {
    clearStreamTimer();
    const activeId = activeStreamIdRef.current;
    activeStreamIdRef.current = null;
    setIsStreaming(false);
    if (activeId) {
      setMessages((prev) => {
        const next = prev.map((msg) =>
          msg.id === activeId ? { ...msg, isStreaming: false, wasStopped: true } : msg
        );
        if (activeThreadIdRef.current) {
          syncThread(activeThreadIdRef.current, next);
        }
        return next;
      });
    }
  }, [clearStreamTimer, syncThread]);

  const streamAssistantReply = useCallback(
    (
      promptText: string,
      threadId: string,
      baseMessages: ChatMessageItem[],
      variantIndex = 0,
      fileLabel?: string,
      persona?: string
    ) => {
      clearStreamTimer();

      const assistantId = createId();
      const fullReply = buildPreviewResponse(promptText, variantIndex, fileLabel, persona);
      const tokens = fullReply.match(/\S+\s*|\n+/g) ?? [fullReply];

      activeStreamIdRef.current = assistantId;
      setIsStreaming(true);
      shouldStickToBottomRef.current = true;

      const initialAssistant: ChatMessageItem = {
        id: assistantId,
        role: 'assistant',
        content: '',
        createdAt: Date.now(),
        isStreaming: true,
      };

      setMessages([...baseMessages, initialAssistant]);

      let cursor = 0;

      const tick = () => {
        if (activeStreamIdRef.current !== assistantId) return;

        const step = Math.random() > 0.65 ? 2 : 1;
        cursor = Math.min(cursor + step, tokens.length);
        const partial = tokens.slice(0, cursor).join('');
        const finished = cursor >= tokens.length;

        const updatedAssistant: ChatMessageItem = {
          ...initialAssistant,
          content: partial,
          isStreaming: !finished,
        };

        const nextList = [...baseMessages, updatedAssistant];
        setMessages(nextList);

        if (finished) {
          activeStreamIdRef.current = null;
          setIsStreaming(false);
          streamTimerRef.current = null;
          syncThread(threadId, nextList);
          return;
        }

        const delay = 20 + Math.floor(Math.random() * 24);
        streamTimerRef.current = window.setTimeout(tick, delay);
      };

      streamTimerRef.current = window.setTimeout(tick, 240);
    },
    [clearStreamTimer, syncThread]
  );

  const sendText = useCallback(
    (rawText: string) => {
      const trimmed = rawText.trim();
      const fileLabel = attachmentName ?? undefined;
      if ((!trimmed && !fileLabel) || isStreaming) return;

      playMessageSendSound(soundEnabled);

      const effectivePrompt = trimmed || `Attached ${fileLabel}`;
      const threadId = activeThreadId ?? createId();
      if (!activeThreadId) {
        setActiveThreadId(threadId);
        activeThreadIdRef.current = threadId;
      }

      const activePersona = threads.find((t) => t.id === threadId)?.persona;

      if (editingMessageId) {
        const targetIndex = messages.findIndex((msg) => msg.id === editingMessageId);
        if (targetIndex !== -1) {
          const updatedUserMessage: ChatMessageItem = {
            ...messages[targetIndex],
            content: effectivePrompt,
            attachmentName: fileLabel ?? messages[targetIndex].attachmentName,
            createdAt: Date.now(),
          };
          const base = [...messages.slice(0, targetIndex), updatedUserMessage];
          setEditingMessageId(null);
          setInput('');
          setAttachmentName(null);
          streamAssistantReply(effectivePrompt, threadId, base, 0, fileLabel, activePersona);
          return;
        }
        setEditingMessageId(null);
      }

      const userMessage: ChatMessageItem = {
        id: createId(),
        role: 'user',
        content: effectivePrompt,
        attachmentName: fileLabel,
        createdAt: Date.now(),
      };

      const base = [...messages, userMessage];
      shouldStickToBottomRef.current = true;
      setInput('');
      setAttachmentName(null);
      setMobileShowList(false);
      streamAssistantReply(effectivePrompt, threadId, base, 0, fileLabel, activePersona);
    },
    [
      activeThreadId,
      attachmentName,
      editingMessageId,
      isStreaming,
      messages,
      soundEnabled,
      streamAssistantReply,
      threads,
    ]
  );

  const handleRegenerate = useCallback(() => {
    if (isStreaming || messages.length === 0 || !activeThreadId) return;

    const lastUserIndex = [...messages].reverse().findIndex((m) => m.role === 'user');
    if (lastUserIndex === -1) return;
    const actualUserIndex = messages.length - 1 - lastUserIndex;
    const userMessage = messages[actualUserIndex];

    playMessageSendSound(soundEnabled);
    const nextCount = (regenerateCountRef.current[userMessage.id] ?? 0) + 1;
    regenerateCountRef.current[userMessage.id] = nextCount;

    const base = messages.slice(0, actualUserIndex + 1);
    const activePersona = threads.find((t) => t.id === activeThreadId)?.persona;
    streamAssistantReply(
      userMessage.content,
      activeThreadId,
      base,
      nextCount,
      userMessage.attachmentName,
      activePersona
    );
  }, [activeThreadId, isStreaming, messages, soundEnabled, streamAssistantReply, threads]);

  const handleEdit = useCallback(
    (message: ChatMessageItem) => {
      if (isStreaming) return;
      setEditingMessageId(message.id);
      setInput(message.content);
      setAttachmentName(message.attachmentName ?? null);
      requestAnimationFrame(() => inputRef.current?.focus());
    },
    [isStreaming]
  );

  const handleCancelEdit = useCallback(() => {
    setEditingMessageId(null);
    setInput('');
    setAttachmentName(null);
    inputRef.current?.focus();
  }, []);

  const handleNewChat = useCallback(() => {
    playPaperClick(soundEnabled);
    clearStreamTimer();
    activeStreamIdRef.current = null;
    setIsStreaming(false);
    setEditingMessageId(null);
    setActiveThreadId(null);
    activeThreadIdRef.current = null;
    setMessages([]);
    setInput('');
    setAttachmentName(null);
    setShowScrollButton(false);
    shouldStickToBottomRef.current = true;
    setWelcomeIndex((prev) => pickNextWelcomeIndex(prev));
    setChatTransitionKey((prev) => prev + 1);
    setMobileShowList(false);
    inputRef.current?.blur();
  }, [clearStreamTimer, soundEnabled]);

  const handleSelectThread = useCallback(
    (threadId: string) => {
      const target = threads.find((t) => t.id === threadId);
      if (!target) return;
      playPaperClick(soundEnabled);
      clearStreamTimer();
      activeStreamIdRef.current = null;
      setIsStreaming(false);
      setEditingMessageId(null);
      setAttachmentName(null);
      setInput('');
      setActiveThreadId(target.id);
      activeThreadIdRef.current = target.id;
      setMessages(target.messages);
      shouldStickToBottomRef.current = true;
      setMobileShowList(false);
    },
    [clearStreamTimer, soundEnabled, threads]
  );

  const handleUpdateThread = useCallback(
    (threadId: string, patch: { title?: string; persona?: string }) => {
      setThreads((prev) =>
        prev.map((t) =>
          t.id === threadId
            ? {
                ...t,
                title: patch.title !== undefined ? patch.title : t.title,
                customTitle: patch.title !== undefined ? true : t.customTitle,
                persona: patch.persona !== undefined ? patch.persona : t.persona,
              }
            : t
        )
      );
      showToast('Chat updated');
    },
    [showToast]
  );

  const handleDeleteThread = useCallback(
    (threadId: string) => {
      setThreads((prev) => prev.filter((t) => t.id !== threadId));
      if (activeThreadId === threadId) {
        setActiveThreadId(null);
        activeThreadIdRef.current = null;
        setMessages([]);
      }
      showToast('Chat deleted');
    },
    [activeThreadId, showToast]
  );

  const handleCopy = useCallback(
    async (content: string) => {
      try {
        await navigator.clipboard.writeText(content);
        showToast('Copied');
      } catch {
        // Clipboard unavailable
      }
    },
    [showToast]
  );

  const latestAssistantId = [...messages].reverse().find((m) => m.role === 'assistant')?.id;
  const isEmpty = messages.length === 0;

  return (
    <div className="animate-folio-enter fixed inset-0 flex h-[100dvh] w-full flex-col bg-white text-black dark:bg-[#0B0B0B] dark:text-white">
      <div className="relative flex h-full w-full overflow-hidden">
        {/* Smoothly animated All Chats panel (full-screen slide-in on mobile, collapsible sidebar on desktop) */}
        <div
          aria-hidden={!mobileShowList && !desktopSidebarOpen}
          className={`fixed inset-0 z-40 transition-[transform,opacity,visibility] duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] md:static md:z-auto md:h-full md:shrink-0 md:overflow-hidden md:transition-[width,transform,opacity,visibility] md:duration-[300ms] md:ease-[cubic-bezier(0.22,1,0.36,1)] ${
            mobileShowList
              ? 'visible pointer-events-auto translate-x-0 opacity-100'
              : 'invisible pointer-events-none -translate-x-8 opacity-0'
          } ${
            desktopSidebarOpen
              ? 'md:visible md:pointer-events-auto md:w-[300px] md:translate-x-0 md:opacity-100'
              : 'md:invisible md:pointer-events-none md:w-0 md:-translate-x-4 md:opacity-0'
          }`}
        >
          <div className="h-full w-full md:w-[300px]">
            <HistoryGrid
              threads={threads}
              activeThreadId={activeThreadId}
              onSelectThread={handleSelectThread}
              onNewChat={handleNewChat}
              onUpdateThread={handleUpdateThread}
              onDeleteThread={handleDeleteThread}
            />
          </div>
        </div>

        {/* Right Active AI Chat Pane */}
        <section
          className={`relative flex min-h-0 flex-1 flex-col bg-white transition-[transform,opacity] duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] md:transform-none md:opacity-100 dark:bg-[#0B0B0B] ${
            mobileShowList ? 'scale-[0.97] opacity-60' : ''
          }`}
        >
          {/* Compact top-left frosted pill bar with Back & Settings */}
          <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex justify-start px-3 pt-[max(0.6rem,env(safe-area-inset-top))] sm:px-4 sm:pt-3.5">
            <div ref={settingsWrapRef} className="pointer-events-auto relative">
              <div className="folio-header-capsule relative flex w-fit items-center gap-1 rounded-full p-1">
                <div
                  aria-hidden="true"
                  className="folio-glass pointer-events-none absolute inset-0 z-0 rounded-full"
                />

                <button
                  type="button"
                  {...backHold.handlers}
                  onMouseDown={(e) => e.preventDefault()}
                  style={backHold.style}
                  onClick={() => {
                    if (backHold.shouldSuppressClick()) return;
                    backHold.runAfterAnimation(() => {
                      setSettingsOpen(false);
                      playPaperClick(soundEnabled);
                      if (window.matchMedia('(min-width: 768px)').matches) {
                        setDesktopSidebarOpen((prev) => !prev);
                      } else {
                        if (isStreaming) stopStreaming();
                        setMobileShowList(true);
                      }
                    });
                  }}
                  aria-label="Back to chats"
                  title="Chats"
                  className={`folio-glass-yellow relative flex h-8 w-8 shrink-0 touch-none select-none items-center justify-center rounded-full ${
                    backHold.lifting ? 'z-30' : 'z-10'
                  }`}
                >
                  <ArrowLeft className="pointer-events-none h-4 w-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  {...settingsHold.handlers}
                  onMouseDown={(e) => e.preventDefault()}
                  style={settingsHold.style}
                  onClick={() => {
                    if (settingsHold.shouldSuppressClick()) return;
                    settingsHold.runAfterAnimation(() => {
                      playPaperClick(soundEnabled);
                      setSettingsOpen((prev) => !prev);
                    });
                  }}
                  aria-label="Settings"
                  aria-expanded={settingsOpen}
                  aria-haspopup="menu"
                  title="Settings"
                  className={`folio-glass-pill relative flex h-8 w-8 shrink-0 touch-none select-none items-center justify-center rounded-full text-neutral-700 dark:text-neutral-200 ${
                    settingsHold.lifting ? 'z-30' : 'z-10'
                  }`}
                >
                  <Settings
                    className={`pointer-events-none h-4 w-4 transition-transform duration-200 ${
                      settingsOpen ? 'rotate-45' : 'rotate-0'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              </div>

              {settingsOpen && (
                <div
                  role="menu"
                  aria-label="Settings"
                  className="folio-glass animate-folio-popup absolute top-full left-0 z-40 mt-2 w-52 rounded-2xl p-1.5"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsDark((prev) => !prev);
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-[13px] font-medium text-neutral-800 transition-colors hover:bg-black/[0.05] dark:text-neutral-100 dark:hover:bg-white/[0.08]"
                  >
                    <span className="flex items-center gap-2.5">
                      {isDark ? (
                        <Sun className="h-4 w-4 opacity-80" aria-hidden="true" />
                      ) : (
                        <Moon className="h-4 w-4 opacity-80" aria-hidden="true" />
                      )}
                      <span>Theme</span>
                    </span>
                    <span className="text-[11.5px] font-normal text-neutral-500 dark:text-neutral-400">
                      {isDark ? 'Dark' : 'Light'}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setSoundEnabled((prev) => {
                        const next = !prev;
                        if (next) playMessageSendSound(true);
                        showToast(next ? 'Sound on' : 'Sound muted');
                        return next;
                      });
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-[13px] font-medium text-neutral-800 transition-colors hover:bg-black/[0.05] dark:text-neutral-100 dark:hover:bg-white/[0.08]"
                  >
                    <span className="flex items-center gap-2.5">
                      {soundEnabled ? (
                        <Volume2 className="h-4 w-4 opacity-80" aria-hidden="true" />
                      ) : (
                        <VolumeX className="h-4 w-4 opacity-60" aria-hidden="true" />
                      )}
                      <span>Sound</span>
                    </span>
                    <span className="text-[11.5px] font-normal text-neutral-500 dark:text-neutral-400">
                      {soundEnabled ? 'On' : 'Muted'}
                    </span>
                  </button>

                  <div className="my-1 border-t border-black/[0.06] dark:border-white/[0.08]" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setSettingsOpen(false);
                      handleNewChat();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-neutral-800 transition-colors hover:bg-black/[0.05] dark:text-neutral-100 dark:hover:bg-white/[0.08]"
                  >
                    <Plus className="h-4 w-4 opacity-80" aria-hidden="true" />
                    <span>New chat</span>
                  </button>
                </div>
              )}
            </div>
          </header>

          {/* Folio top toast */}
          {toastText && (
            <div className="folio-glass-pill animate-folio-enter pointer-events-none fixed top-16 left-1/2 z-[60] -translate-x-1/2 rounded-full px-3.5 py-1.5 text-xs font-medium text-black dark:text-white">
              {toastText}
            </div>
          )}

          {/* Soft top edge fade */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 z-10 h-16 bg-gradient-to-b from-white via-white/75 to-transparent dark:from-[#0B0B0B] dark:via-[#0B0B0B]/75 dark:to-transparent"
          />

          {/* Scrollable message stream */}
          <main
            ref={scrollAreaRef}
            onScroll={handleScroll}
            className="no-scrollbar flex-1 overflow-y-auto px-3 pt-20 pb-28 sm:px-6 sm:pt-22 sm:pb-32"
          >
            {isEmpty ? (
              <div
                key={`welcome-${chatTransitionKey}`}
                className="animate-new-chat pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center"
              >
                <h1 className="text-balance text-[clamp(1.75rem,3.5vw,2.4rem)] font-semibold tracking-[-0.025em] text-black dark:text-white">
                  {WELCOME_HEADLINES[welcomeIndex]}
                </h1>
                <p className="mt-2 max-w-md text-sm text-neutral-500 dark:text-neutral-400">
                  Start a conversation below.
                </p>
              </div>
            ) : (
              <div key={`thread-${activeThreadId ?? chatTransitionKey}`} className="animate-folio-enter mx-auto w-full max-w-2xl">
                <div className="space-y-4" role="log" aria-live="polite" aria-label="Conversation">
                  {messages.map((message) => (
                    <ChatMessage
                      key={message.id}
                      message={message}
                      isLatestAssistant={message.id === latestAssistantId}
                      isStreamingAny={isStreaming}
                      onCopy={handleCopy}
                      onRegenerate={handleRegenerate}
                      onEdit={handleEdit}
                    />
                  ))}
                  <div ref={bottomAnchorRef} className="h-2" />
                </div>
              </div>
            )}
          </main>

          {/* Floating scroll-to-bottom button */}
          {showScrollButton && (
            <div
              ref={scrollBtnWrapRef}
              className="pointer-events-none absolute inset-x-0 bottom-24 z-20 flex justify-center"
            >
              <button
                type="button"
                onClick={() => {
                  shouldStickToBottomRef.current = true;
                  scrollToBottom('smooth');
                }}
                aria-label="Scroll to latest message"
                className="folio-glass-pill animate-folio-enter pointer-events-auto inline-flex h-9 w-9 items-center justify-center rounded-full text-neutral-800 active:scale-95 dark:text-white"
              >
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Soft bottom gradient fade + Folio frosted glass message bar */}
          <footer
            ref={footerRef}
            className="pointer-events-none absolute inset-x-0 bottom-0 z-20 px-4 pt-8 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-5"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-t from-white via-white/90 to-transparent dark:from-[#0B0B0B] dark:via-[#0B0B0B]/90"
            />
            <div className="pointer-events-auto relative z-10 mx-auto max-w-2xl">
              <ChatComposer
                value={input}
                onChange={setInput}
                onSend={() => sendText(input)}
                onStop={stopStreaming}
                isStreaming={isStreaming}
                hasMessages={!isEmpty}
                editingLabel={editingMessageId}
                onCancelEdit={handleCancelEdit}
                attachmentName={attachmentName}
                onAttachFile={(name) => setAttachmentName(name)}
                onRemoveAttachment={() => setAttachmentName(null)}
                onInputFocus={() => {
                  if (shouldStickToBottomRef.current && messages.length > 0) {
                    window.requestAnimationFrame(() => scrollToBottom('smooth'));
                  }
                }}
                inputRef={inputRef}
              />
            </div>
          </footer>
        </section>
      </div>
    </div>
  );
}

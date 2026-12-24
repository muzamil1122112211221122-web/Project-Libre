export type MessageRole = 'user' | 'assistant';

export interface ChatMessageItem {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: number;
  attachmentName?: string;
  reactions?: string[];
  isStreaming?: boolean;
  wasStopped?: boolean;
}

export interface ChatThread {
  id: string;
  title: string;
  customTitle?: boolean;
  persona?: string;
  dateLabel: string;
  preview: string;
  updatedAt: number;
  messages: ChatMessageItem[];
}

export interface StarterPrompt {
  id: string;
  label: string;
  prompt: string;
}

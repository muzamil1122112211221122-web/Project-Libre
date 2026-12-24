import type { ChatThread, StarterPrompt } from '../types/chat';

export const STARTER_PROMPTS: StarterPrompt[] = [
  {
    id: 'hq',
    label: 'Where is Apple headquarters?',
    prompt: 'Where is Apple headquarters?',
  },
  {
    id: 'css',
    label: 'Frosted glass CSS snippet',
    prompt: 'Give me a simple CSS recipe for a crisp frosted glass bar in light and dark mode.',
  },
  {
    id: 'focus',
    label: 'Plan a two-hour focus block',
    prompt: 'Help me structure a focused two-hour work session without overcomplicating it.',
  },
];

export const INITIAL_THREADS: ChatThread[] = [
  {
    id: 'seed-apple-hq',
    title: 'Apple Park Headquarters',
    dateLabel: 'Today',
    preview:
      'Apple Park, also known as Apple Campus 2, is the corporate headquarters of Apple Inc., located in Cupertino, California.',
    updatedAt: Date.now() - 1000 * 60 * 15,
    messages: [
      {
        id: 'seed-m1',
        role: 'user',
        content: 'Where is Apple headquarters?',
        createdAt: Date.now() - 1000 * 60 * 16,
      },
      {
        id: 'seed-m2',
        role: 'assistant',
        content:
          'Apple Park, also known as Apple Campus 2, is the corporate headquarters of Apple Inc., located in Cupertino, California, United States. It was opened to employees in April 2017, while construction was still underway. It replaced Apple Campus as the company’s corporate headquarters.\n\nIts ring-shaped main building spans roughly 2.8 million square feet and is surrounded by landscaped parkland and walking paths.',
        createdAt: Date.now() - 1000 * 60 * 15,
      },
    ],
  },
  {
    id: 'seed-amalfi',
    title: 'Top Hotels on the Amalfi Coast',
    dateLabel: 'Today',
    preview:
      'Le Sirenuse, Santa Caterina and Il San Pietro have dramatic cliffside views overlooking the water.',
    updatedAt: Date.now() - 1000 * 60 * 120,
    messages: [
      {
        id: 'seed-m3',
        role: 'user',
        content: 'Top hotels on the Amalfi Coast?',
        createdAt: Date.now() - 1000 * 60 * 121,
      },
      {
        id: 'seed-m4',
        role: 'assistant',
        content:
          'Le Sirenuse, Santa Caterina and Il San Pietro have dramatic cliffside views and quiet coastal terraces.\n\n- **Le Sirenuse** — Classic Positano charm overlooking the sea.\n- **Santa Caterina** — Lush private gardens and a lift straight to the water.\n- **Il San Pietro** — Secluded headland setting just outside town.',
        createdAt: Date.now() - 1000 * 60 * 120,
      },
    ],
  },
  {
    id: 'seed-cupertino',
    title: 'Where to Eat Near Apple Park',
    dateLabel: 'Yesterday',
    preview:
      'Locals love BJ’s Restaurant & Brewhouse, Ramen Nagi and Ettan for relaxed lunches and dinners.',
    updatedAt: Date.now() - 1000 * 60 * 60 * 24,
    messages: [
      {
        id: 'seed-m5',
        role: 'user',
        content: 'Where to eat near Apple Park in Cupertino?',
        createdAt: Date.now() - 1000 * 60 * 60 * 24 - 1000,
      },
      {
        id: 'seed-m6',
        role: 'assistant',
        content:
          'Locals love BJ’s Restaurant & Brewhouse, Ramen Nagi and Ettan.\n\n- **Ramen Nagi** — Fast, customizable bowls right around the corner.\n- **Ettan** — Cal-Indian plates ideal for dinner with a small group.\n- **BJ’s Brewhouse** — Easy patio seating and casual favorites.',
        createdAt: Date.now() - 1000 * 60 * 60 * 24,
      },
    ],
  },
  {
    id: 'seed-glass',
    title: 'Frosted Glass UI Recipe',
    dateLabel: 'Yesterday',
    preview:
      'Pairing subtle translucency with blur, saturation, and a crisp specular rim keeps glass controls legible.',
    updatedAt: Date.now() - 1000 * 60 * 60 * 28,
    messages: [
      {
        id: 'seed-m7',
        role: 'user',
        content: 'Give me a simple CSS recipe for a crisp frosted glass bar.',
        createdAt: Date.now() - 1000 * 60 * 60 * 28 - 1000,
      },
      {
        id: 'seed-m8',
        role: 'assistant',
        content:
          'Pairing subtle translucency with a crisp specular inner highlight keeps glass surfaces sharp on both dark and light canvases:\n\n```css\n.liquid-glass {\n  background: rgba(255, 255, 255, 0.08);\n  backdrop-filter: blur(28px) saturate(180%);\n  border: 0.75px solid rgba(255, 255, 255, 0.16);\n  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.28);\n}\n```',
        createdAt: Date.now() - 1000 * 60 * 60 * 28,
      },
    ],
  },
  {
    id: 'seed-tokyo-sushi',
    title: 'Best Sushi Spots in Tokyo',
    dateLabel: '05/11/2026',
    preview:
      'Sukiyabashi Jiro, Sushi Saito and Umi top the list for focused omakase counters and seasonal fish.',
    updatedAt: Date.now() - 1000 * 60 * 60 * 72,
    messages: [
      {
        id: 'seed-m9',
        role: 'user',
        content: 'Best sushi spots in Tokyo for first-time visitors?',
        createdAt: Date.now() - 1000 * 60 * 60 * 72 - 1000,
      },
      {
        id: 'seed-m10',
        role: 'assistant',
        content:
          'Sukiyabashi Jiro, Sushi Saito and Umi top the list. For easier walk-in visits, standing counters near Toyosu or Shibuya serve crisp seasonal fish without needing a months-long reservation.',
        createdAt: Date.now() - 1000 * 60 * 60 * 72,
      },
    ],
  },
  {
    id: 'seed-focus',
    title: 'Two-Hour Deep Work Block',
    dateLabel: '05/10/2026',
    preview:
      'Write down one clear outcome, mute notifications for ninety minutes, then leave a one-line note.',
    updatedAt: Date.now() - 1000 * 60 * 60 * 96,
    messages: [
      {
        id: 'seed-m11',
        role: 'user',
        content: 'Help me structure a focused two-hour work session.',
        createdAt: Date.now() - 1000 * 60 * 60 * 96 - 1000,
      },
      {
        id: 'seed-m12',
        role: 'assistant',
        content:
          'A simple two-hour focus block works best with three beats:\n\n- **00–10 min:** Write down the single outcome you want finished.\n- **10–105 min:** Work quietly with notifications muted.\n- **105–120 min:** Polish rough edges and leave a one-line note for tomorrow.',
        createdAt: Date.now() - 1000 * 60 * 60 * 96,
      },
    ],
  },
];

const VARIANT_TEMPLATES = [
  (prompt: string) =>
    `Here is a calm, concise preview response for "${prompt.trim()}".\n\nEvery detail stays direct and readable directly against the open canvas—no heavy cards or extra clutter.\n\n- Frosted bubble rhythm inspired by iMessage\n- Crisp contrast in both dark and light mode\n- Smooth, responsive streaming and actions`,
  (prompt: string) =>
    `A simple way to approach "${prompt.trim()}":\n\nKeep the message direct, lead with the clear answer in one sentence, and trim anything unnecessary. Try copying this response, editing your bubble, or switching themes to feel the glass edges.`,
  (prompt: string) =>
    `Quick take on "${prompt.trim()}":\n\n- Focus on one clear idea per message\n- Use whitespace and light contrast instead of extra borders\n- Keep controls subtle and right where your thumb expects them`,
];

export function buildPreviewResponse(
  prompt: string,
  attemptIndex = 0,
  attachmentName?: string,
  persona?: string
): string {
  const lower = prompt.toLowerCase();
  const cleanPersona = persona?.trim();
  const personaPrefix = cleanPersona ? `*(Persona: ${cleanPersona})*\n\n` : '';

  if (attachmentName) {
    return `${personaPrefix}Received **${attachmentName}** alongside "${prompt.trim()}".\n\nIn this front-end UI preview, attached files stay completely local in your browser and aren’t uploaded anywhere. You can remove or replace the attachment before sending another message.`;
  }

  if (lower.includes('headquarter') || lower.includes('apple park') || (lower.includes('apple') && lower.includes('where'))) {
    return `${personaPrefix}Apple Park, also known as Apple Campus 2, is the corporate headquarters of Apple Inc., located in Cupertino, California, United States. It was opened to employees in April 2017, while construction was still underway. It replaced Apple Campus as the company’s corporate headquarters.\n\nIts ring-shaped main building spans roughly 2.8 million square feet and is surrounded by landscaped parkland and walking paths.`;
  }

  if (
    lower.includes('css') ||
    lower.includes('glass') ||
    lower.includes('code') ||
    lower.includes('snippet') ||
    lower.includes('react') ||
    lower.includes('tailwind')
  ) {
    return `${personaPrefix}Here is a minimal frosted-glass surface recipe that stays crisp in both light and dark mode:\n\n\`\`\`css\n.liquid-glass {\n  background: rgba(255, 255, 255, 0.08);\n  backdrop-filter: blur(28px) saturate(180%);\n  border: 0.75px solid rgba(255, 255, 255, 0.16);\n  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.28);\n}\n\`\`\`\n\nPairing soft translucency with a thin inner highlight gives the bar depth without adding heavy shadows.`;
  }

  if (lower.includes('work') || lower.includes('session') || lower.includes('focus') || lower.includes('plan')) {
    return `${personaPrefix}A simple two-hour focus block works best with only three beats:\n\n- **00–10 min:** Write down the single outcome you want finished when the timer ends.\n- **10–105 min:** Work on that one task in a quiet stretch with notifications muted.\n- **105–120 min:** Step back, polish rough edges, and leave a one-line note for tomorrow.`;
  }

  const template = VARIANT_TEMPLATES[attemptIndex % VARIANT_TEMPLATES.length];
  return `${personaPrefix}${template(prompt)}`;
}

export function deriveThreadTitle(text: string): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'New Conversation';
  const words = cleaned.split(' ').slice(0, 6).join(' ');
  const trimmed = words.replace(/[?.!,;:]+$/, '');
  return trimmed.length < cleaned.length ? `${trimmed}…` : trimmed;
}

export function deriveThreadPreview(text: string): string {
  const cleaned = text
    .replace(/```[\s\S]*?```/g, '')
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'No preview available yet.';
  return cleaned.length > 130 ? `${cleaned.slice(0, 128).trim()}…` : cleaned;
}

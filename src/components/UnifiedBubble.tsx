import React, { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';

export function formatTinyClock(ms: number): string {
  const d = new Date(ms);
  const h = d.getHours() % 12 || 12;
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function buildUnifiedBubblePath(
  w: number,
  h: number,
  side: 'sent' | 'received',
  withTail: boolean
): string {
  const maxR = h > 68 ? 16 : 20;
  const r = Math.max(8, Math.min(maxR, h * 0.5, w * 0.48, Math.max(10, w - 16)));
  const ox = side === 'received' && withTail ? 7 : 0;

  if (!withTail) {
    return (
      `M ${ox + r} 0 ` +
      `L ${ox + w - r} 0 ` +
      `A ${r} ${r} 0 0 1 ${ox + w} ${r} ` +
      `L ${ox + w} ${h - r} ` +
      `A ${r} ${r} 0 0 1 ${ox + w - r} ${h} ` +
      `L ${ox + r} ${h} ` +
      `A ${r} ${r} 0 0 1 ${ox} ${h - r} ` +
      `L ${ox} ${r} ` +
      `A ${r} ${r} 0 0 1 ${ox + r} 0 Z`
    );
  }

  const tailStartY = Math.max(r, h - 15);

  if (side === 'sent') {
    const tailJoinX = Math.max(r + 1, w - 14);
    const tuckX = Math.max(tailJoinX + 3, w - 4.8);
    const tuckQCtrlX = (tailJoinX + tuckX) * 0.5;
    const tipX = w + 6.5;

    return (
      `M ${r} 0 ` +
      `L ${w - r} 0 ` +
      `A ${r} ${r} 0 0 1 ${w} ${r} ` +
      `L ${w} ${tailStartY} ` +
      `C ${w} ${h - 5.5}, ${w + 2} ${h - 1.5}, ${tipX} ${h} ` +
      `C ${w + 2} ${h}, ${w - 2.2} ${h - 0.8}, ${tuckX} ${h - 3.2} ` +
      `Q ${tuckQCtrlX} ${h}, ${tailJoinX} ${h} ` +
      `L ${r} ${h} ` +
      `A ${r} ${r} 0 0 1 0 ${h - r} ` +
      `L 0 ${r} ` +
      `A ${r} ${r} 0 0 1 ${r} 0 Z`
    );
  }

  const tailJoinLocal = Math.min(w - r - 1, 14);
  const tuckLocal = Math.min(tailJoinLocal - 3, 4.8);
  const tailJoinX = ox + tailJoinLocal;
  const tuckX = ox + tuckLocal;
  const tuckQCtrlX = (tailJoinX + tuckX) * 0.5;
  const tipX = ox - 6.5;

  return (
    `M ${ox + r} 0 ` +
    `L ${ox + w - r} 0 ` +
    `A ${r} ${r} 0 0 1 ${ox + w} ${r} ` +
    `L ${ox + w} ${h - r} ` +
    `A ${r} ${r} 0 0 1 ${ox + w - r} ${h} ` +
    `L ${tailJoinX} ${h} ` +
    `Q ${tuckQCtrlX} ${h}, ${tuckX} ${h - 3.2} ` +
    `C ${ox + 2.2} ${h - 0.8}, ${ox - 2} ${h}, ${tipX} ${h} ` +
    `C ${ox - 2} ${h - 1.5}, ${ox} ${h - 5.5}, ${ox} ${tailStartY} ` +
    `L ${ox} ${r} ` +
    `A ${r} ${r} 0 0 1 ${ox + r} 0 Z`
  );
}

interface UnifiedBubbleProps {
  side: 'sent' | 'received';
  withTail?: boolean;
  className?: string;
  children: React.ReactNode;
}

const UnifiedBubble: React.FC<UnifiedBubbleProps> = ({
  side,
  withTail = true,
  className = '',
  children,
}) => {
  const clipUid = useId().replace(/:/g, '');
  const hostRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  useLayoutEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const update = () => {
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      setSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const bubblePath = useMemo(() => {
    if (size.w <= 0 || size.h <= 0) return '';
    return buildUnifiedBubblePath(size.w, size.h, side, withTail);
  }, [size.w, size.h, side, withTail]);

  const isSent = side === 'sent';
  const fallbackClass =
    size.w === 0
      ? isSent
        ? 'folio-glass-yellow rounded-3xl rounded-br-[4px]'
        : 'folio-glass-subtle rounded-3xl rounded-bl-[4px]'
      : '';

  const leftOffset = !isSent && withTail ? -7 : 0;
  const fillWidth = withTail ? size.w + 7 : size.w;
  const svgWidth = size.w + (withTail ? 9 : 2);

  return (
    <div ref={hostRef} className={`relative ${fallbackClass} ${className}`}>
      {bubblePath && size.w > 0 && size.h > 0 && (
        <>
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute top-0 backdrop-blur-lg ${
              isSent ? 'folio-glass-yellow-fill' : 'folio-glass-neutral-fill'
            }`}
            style={{
              left: leftOffset,
              width: fillWidth,
              height: size.h,
              clipPath: `path('${bubblePath}')`,
              WebkitClipPath: `path('${bubblePath}')`,
            }}
          />
          <svg
            aria-hidden="true"
            width={svgWidth}
            height={size.h + 2}
            viewBox={`-1 -1 ${svgWidth} ${size.h + 2}`}
            style={{ left: leftOffset - 1 }}
            className={`pointer-events-none absolute -top-[1px] overflow-visible ${
              isSent ? 'folio-sent-svg-shadow' : 'folio-received-svg-shadow'
            }`}
          >
            <defs>
              <clipPath id={clipUid}>
                <path d={bubblePath} />
              </clipPath>
            </defs>
            <path
              d={bubblePath}
              fill="none"
              strokeWidth="2.2"
              clipPath={`url(#${clipUid})`}
              className={isSent ? 'folio-glass-yellow-inner-rim' : 'folio-glass-neutral-inner-rim'}
            />
            <path
              d={bubblePath}
              fill="none"
              strokeWidth="1"
              className={isSent ? 'folio-glass-yellow-border' : 'folio-glass-neutral-border'}
            />
          </svg>
        </>
      )}
      <div className="relative z-10">{children}</div>
    </div>
  );
};

export interface UnifiedSideBubbleProps {
  withTail?: boolean;
  className?: string;
  children: React.ReactNode;
}

export const UnifiedSentBubble: React.FC<UnifiedSideBubbleProps> = (props) => (
  <UnifiedBubble side="sent" {...props} />
);

export const UnifiedReceivedBubble: React.FC<UnifiedSideBubbleProps> = (props) => (
  <UnifiedBubble side="received" {...props} />
);

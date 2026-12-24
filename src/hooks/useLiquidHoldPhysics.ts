import React, { useEffect, useRef, useState } from 'react';

function rubberBand(delta: number, maxOffset: number): number {
  if (delta === 0) return 0;
  const sign = delta < 0 ? -1 : 1;
  const abs = Math.abs(delta);
  return sign * maxOffset * (1 - Math.exp(-abs / (maxOffset * 2.3)));
}

export interface LiquidHoldOptions {
  mode?: 'circle' | 'bar';
  baseScaleX: number;
  baseScaleY: number;
  maxStretchX?: number;
  maxStretchY?: number;
  holdDelayMs?: number;
  dragEngageThreshold?: number;
  suppressClickDragThreshold?: number;
  preventDefaultOnDown?: boolean;
  capturePointer?: boolean;
  captureOnHold?: boolean;
  liftShadow?: boolean;
  requireHoldToDrag?: boolean;
}

interface SpringState {
  tx: number;
  ty: number;
  sx: number;
  sy: number;
  vtx: number;
  vty: number;
  vsx: number;
  vsy: number;
}

interface SpringTarget {
  tx: number;
  ty: number;
  sx: number;
  sy: number;
}

const REST_TARGET: SpringTarget = { tx: 0, ty: 0, sx: 1, sy: 1 };

function makeRestState(): SpringState {
  return {
    tx: 0,
    ty: 0,
    sx: 1,
    sy: 1,
    vtx: 0,
    vty: 0,
    vsx: 0,
    vsy: 0,
  };
}

function stepScalar(
  value: number,
  velocity: number,
  target: number,
  stiffness: number,
  damping: number,
  dt: number
): [number, number] {
  const force = (target - value) * stiffness - velocity * damping;
  const nextVel = velocity + force * dt;
  const nextVal = value + nextVel * dt;
  return [nextVal, nextVel];
}

function isAtRest(s: SpringState, t: SpringTarget): boolean {
  return (
    Math.abs(s.tx - t.tx) < 0.08 &&
    Math.abs(s.ty - t.ty) < 0.08 &&
    Math.abs(s.sx - t.sx) < 0.002 &&
    Math.abs(s.sy - t.sy) < 0.002 &&
    Math.abs(s.vtx) < 0.4 &&
    Math.abs(s.vty) < 0.4 &&
    Math.abs(s.vsx) < 0.02 &&
    Math.abs(s.vsy) < 0.02
  );
}

function isActionReady(s: SpringState, mode: 'circle' | 'bar', releaseElapsedSec: number): boolean {
  if (mode === 'bar') {
    if (releaseElapsedSec >= 0.19) return true;
    return (
      releaseElapsedSec >= 0.09 &&
      Math.abs(s.tx) < 0.7 &&
      Math.abs(s.ty) < 0.7 &&
      Math.abs(s.sx - 1) < 0.012 &&
      Math.abs(s.sy - 1) < 0.012 &&
      Math.abs(s.vsx) < 0.22 &&
      Math.abs(s.vsy) < 0.22
    );
  }
  if (releaseElapsedSec >= 0.28) return true;
  return (
    releaseElapsedSec >= 0.13 &&
    Math.abs(s.tx) < 1.2 &&
    Math.abs(s.ty) < 1.2 &&
    Math.abs(s.sx - 1) < 0.026 &&
    Math.abs(s.sy - 1) < 0.026 &&
    Math.abs(s.vsx) < 0.38 &&
    Math.abs(s.vsy) < 0.38
  );
}

function blurActiveInside(container: HTMLElement | null) {
  if (!container) return;
  const active = document.activeElement;
  if (active instanceof HTMLElement && container.contains(active) && active !== container) {
    active.blur();
  }
}

export function useLiquidHoldPhysics({
  mode = 'circle',
  baseScaleX,
  baseScaleY,
  maxStretchX = 0.3,
  maxStretchY = 0.3,
  holdDelayMs = 155,
  dragEngageThreshold = 3,
  suppressClickDragThreshold = 9,
  preventDefaultOnDown = false,
  capturePointer = false,
  captureOnHold = false,
  requireHoldToDrag = false,
}: LiquidHoldOptions) {
  const [flags, setFlags] = useState({
    pressing: false,
    held: false,
    dragging: false,
  });

  const optsRef = useRef({
    mode,
    baseScaleX,
    baseScaleY,
    maxStretchX,
    maxStretchY,
    holdDelayMs,
    dragEngageThreshold,
    suppressClickDragThreshold,
    captureOnHold,
    requireHoldToDrag,
  });

  optsRef.current = {
    mode,
    baseScaleX,
    baseScaleY,
    maxStretchX,
    maxStretchY,
    holdDelayMs,
    dragEngageThreshold,
    suppressClickDragThreshold,
    captureOnHold,
    requireHoldToDrag,
  };

  const domElRef = useRef<HTMLElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const capturedElRef = useRef<HTMLElement | null>(null);
  const elSizeRef = useRef<{ w: number; h: number }>({ w: 40, h: 40 });
  const startRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const downAtRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);

  const springRef = useRef<SpringState>(makeRestState());
  const targetRef = useRef<SpringTarget>({ ...REST_TARGET });
  const phaseRef = useRef<'idle' | 'press' | 'drag' | 'release'>('idle');
  const releaseStartRef = useRef(0);
  const peakPullRef = useRef(0);
  const releaseDampingRef = useRef(18);

  const engagedRef = useRef(false);
  const dragStartedRef = useRef(false);
  const didDragRef = useRef(false);
  const suppressUntilRef = useRef(0);
  const pendingActionRef = useRef<(() => void) | null>(null);
  const cleanupListenersRef = useRef<(() => void) | null>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const stopRaf = () => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastFrameRef.current = 0;
  };

  const applyTransform = () => {
    const el = domElRef.current;
    if (!el) return;
    const s = springRef.current;
    el.style.transform = `translate3d(${s.tx.toFixed(2)}px, ${s.ty.toFixed(2)}px, 0) scale(${s.sx.toFixed(4)}, ${s.sy.toFixed(4)})`;
  };

  const clearTransform = () => {
    const el = domElRef.current;
    if (el) {
      el.style.transform = '';
      el.style.willChange = '';
    }
  };

  const runSpringLoop = () => {
    if (rafRef.current !== null) return;
    const el = domElRef.current;
    if (el) {
      el.style.willChange = 'transform';
    }
    lastFrameRef.current = performance.now();

    const tick = (now: number) => {
      rafRef.current = null;
      const rawDt = Math.min(Math.max((now - lastFrameRef.current) / 1000, 0.001), 0.04);
      lastFrameRef.current = now;

      const phase = phaseRef.current;
      const cur = optsRef.current;
      const s = springRef.current;
      const t = targetRef.current;

      // Subtle intensity build on firm sustained hold
      if (phase === 'press' && cur.mode === 'circle' && downAtRef.current > 0) {
        const heldMs = now - downAtRef.current;
        const holdBoost = Math.min(Math.max((heldMs - 140) / 480, 0), 1) * 0.045;
        targetRef.current.sx = cur.baseScaleX + holdBoost;
        targetRef.current.sy = cur.baseScaleY + holdBoost;
      }

      let stiffness = 360;
      let damping = 22;

      if (phase === 'drag') {
        stiffness = cur.mode === 'bar' ? 780 : 900;
        damping = cur.mode === 'bar' ? 38 : 42;
      } else if (phase === 'press') {
        stiffness = cur.mode === 'bar' ? 500 : 520;
        damping = cur.mode === 'bar' ? 24 : 24;
      } else {
        stiffness = cur.mode === 'bar' ? 420 : 420;
        damping = releaseDampingRef.current;
      }

      const steps = rawDt > 0.018 ? 2 : 1;
      const dt = rawDt / steps;
      for (let i = 0; i < steps; i++) {
        [s.tx, s.vtx] = stepScalar(s.tx, s.vtx, t.tx, stiffness, damping, dt);
        [s.ty, s.vty] = stepScalar(s.ty, s.vty, t.ty, stiffness, damping, dt);
        [s.sx, s.vsx] = stepScalar(s.sx, s.vsx, t.sx, stiffness, damping, dt);
        [s.sy, s.vsy] = stepScalar(s.sy, s.vsy, t.sy, stiffness, damping, dt);
      }

      // Fire pending action the exact moment the main bounce lands — zero dead post-animation lag
      if (phase === 'release' && pendingActionRef.current) {
        const releaseElapsedSec = Math.max(0, (now - releaseStartRef.current) / 1000);
        if (isActionReady(s, cur.mode, releaseElapsedSec)) {
          const pending = pendingActionRef.current;
          pendingActionRef.current = null;
          pending();
        }
      }

      if (phase === 'release' && isAtRest(s, REST_TARGET)) {
        springRef.current = makeRestState();
        phaseRef.current = 'idle';
        clearTransform();
        const pending = pendingActionRef.current;
        pendingActionRef.current = null;
        if (pending) {
          pending();
        }
        return;
      }

      applyTransform();
      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
  };

  const setFlagsIfChanged = (next: { pressing: boolean; held: boolean; dragging: boolean }) => {
    setFlags((prev) =>
      prev.pressing === next.pressing && prev.held === next.held && prev.dragging === next.dragging
        ? prev
        : next
    );
  };

  const endSession = (immediate = false) => {
    clearTimer();
    if (cleanupListenersRef.current) {
      cleanupListenersRef.current();
      cleanupListenersRef.current = null;
    }

    const ptrId = activePointerIdRef.current;
    const capEl = capturedElRef.current;
    if (ptrId !== null && capEl) {
      try {
        if (capEl.hasPointerCapture?.(ptrId)) {
          capEl.releasePointerCapture(ptrId);
        }
      } catch {
        // Ignore release errors
      }
    }

    capturedElRef.current = null;
    activePointerIdRef.current = null;

    const wasHeldOrDragged = engagedRef.current || didDragRef.current;
    if (wasHeldOrDragged) {
      suppressUntilRef.current = Date.now() + 340;
    }
    const hadDrag = dragStartedRef.current || didDragRef.current;
    const peakPull = peakPullRef.current;
    const heldMs = downAtRef.current > 0 ? performance.now() - downAtRef.current : 200;
    engagedRef.current = false;
    dragStartedRef.current = false;
    didDragRef.current = false;
    peakPullRef.current = 0;

    setFlagsIfChanged({ pressing: false, held: false, dragging: false });

    if (immediate) {
      stopRaf();
      springRef.current = makeRestState();
      targetRef.current = { ...REST_TARGET };
      phaseRef.current = 'idle';
      clearTransform();
      return;
    }

    const cur = optsRef.current;
    const s = springRef.current;

    // Intensity-based pop: quick taps still get a crisp visible pop; holds/strong pulls rebound richer
    if (!hadDrag && cur.mode === 'circle') {
      const targetPeak = cur.baseScaleX;
      const reachedRatio = (s.sx - 1) / Math.max(targetPeak - 1, 0.01);
      if (reachedRatio < 0.72) {
        const minTapBoost = heldMs < 75 ? 3.8 : 4.4;
        s.vsx = Math.max(s.vsx, minTapBoost);
        s.vsy = Math.max(s.vsy, minTapBoost);
      }
      const holdIntensity = Math.min(Math.max(heldMs / 240, 0), 1);
      releaseDampingRef.current = 19.5 - holdIntensity * 3.5;
    } else if (!hadDrag && cur.mode === 'bar') {
      const targetPeakX = cur.baseScaleX;
      const targetPeakY = cur.baseScaleY;
      if (s.sx - 1 < (targetPeakX - 1) * 0.65) {
        s.vsx = Math.max(s.vsx, 0.85);
      }
      if (s.sy - 1 < (targetPeakY - 1) * 0.65) {
        s.vsy = Math.max(s.vsy, 0.95);
      }
      releaseDampingRef.current = 19.5;
    } else if (cur.mode === 'bar') {
      releaseDampingRef.current = 19.0 - peakPull * 2.8;
    } else {
      releaseDampingRef.current = 18.5 - peakPull * 3.4;
    }

    targetRef.current = { ...REST_TARGET };
    releaseStartRef.current = performance.now();
    phaseRef.current = 'release';
    runSpringLoop();
  };

  useEffect(() => {
    return () => {
      clearTimer();
      stopRaf();
      pendingActionRef.current = null;
      if (cleanupListenersRef.current) {
        cleanupListenersRef.current();
        cleanupListenersRef.current = null;
      }
    };
  }, []);

  const engageHoldLock = (fromLongPress: boolean) => {
    const ptrId = activePointerIdRef.current;
    if (ptrId === null) return;
    const cur = optsRef.current;
    const el = domElRef.current;
    if (cur.captureOnHold && el && !capturedElRef.current) {
      try {
        el.setPointerCapture?.(ptrId);
        capturedElRef.current = el;
      } catch {
        // Ignore unsupported pointer capture
      }
    }
    if (!engagedRef.current) {
      engagedRef.current = true;
      try {
        window.getSelection()?.removeAllRanges();
      } catch {
        // Ignore selection errors
      }
      if (fromLongPress && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(10);
        } catch {
          // Ignore unsupported vibrate
        }
      }
    }
  };

  const onPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (preventDefaultOnDown) {
      e.preventDefault();
    }

    clearTimer();
    pendingActionRef.current = null;
    if (cleanupListenersRef.current) {
      cleanupListenersRef.current();
      cleanupListenersRef.current = null;
    }

    const el = e.currentTarget;
    domElRef.current = el;
    downAtRef.current = performance.now();
    activePointerIdRef.current = e.pointerId;
    elSizeRef.current = {
      w: el.offsetWidth || 40,
      h: el.offsetHeight || 40,
    };
    startRef.current = { x: e.clientX, y: e.clientY };
    engagedRef.current = false;
    dragStartedRef.current = false;
    didDragRef.current = false;
    peakPullRef.current = 0;

    if (capturePointer && !optsRef.current.requireHoldToDrag) {
      try {
        el.setPointerCapture?.(e.pointerId);
        capturedElRef.current = el;
      } catch {
        // Ignore unsupported pointer capture
      }
    }

    const opts = optsRef.current;
    if (!opts.requireHoldToDrag) {
      targetRef.current = {
        tx: 0,
        ty: 0,
        sx: opts.baseScaleX,
        sy: opts.baseScaleY,
      };
      phaseRef.current = 'press';
      setFlagsIfChanged({ pressing: true, held: false, dragging: false });
      runSpringLoop();
    }

    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      if (activePointerIdRef.current === null) return;
      engageHoldLock(true);
      suppressUntilRef.current = Date.now() + 600;
      const cur = optsRef.current;
      if (cur.mode === 'bar') {
        blurActiveInside(domElRef.current);
      }
      if (phaseRef.current !== 'drag') {
        targetRef.current = {
          tx: 0,
          ty: 0,
          sx: cur.baseScaleX,
          sy: cur.baseScaleY,
        };
        phaseRef.current = 'press';
        runSpringLoop();
      }
      setFlagsIfChanged({ pressing: true, held: true, dragging: phaseRef.current === 'drag' });
    }, opts.holdDelayMs);

    const onWinTouchMove = (ev: TouchEvent) => {
      if (engagedRef.current || dragStartedRef.current) {
        ev.preventDefault();
      }
    };

    const onWinMove = (ev: PointerEvent) => {
      if (ev.pointerId !== activePointerIdRef.current) return;
      const dx = ev.clientX - startRef.current.x;
      const dy = ev.clientY - startRef.current.y;
      const dist = Math.hypot(dx, dy);
      const cur = optsRef.current;

      if (cur.requireHoldToDrag && !engagedRef.current) {
        if (dist >= 8) {
          endSession(true);
        }
        return;
      }

      if (dist < cur.dragEngageThreshold && !dragStartedRef.current && !engagedRef.current) {
        return;
      }

      if (!dragStartedRef.current && dist >= cur.dragEngageThreshold) {
        dragStartedRef.current = true;
        clearTimer();
        if (cur.mode === 'bar') {
          blurActiveInside(domElRef.current);
        }
        try {
          window.getSelection()?.removeAllRanges();
        } catch {
          // Ignore selection errors
        }
        if (cur.captureOnHold && domElRef.current && !capturedElRef.current) {
          try {
            domElRef.current.setPointerCapture?.(ev.pointerId);
            capturedElRef.current = domElRef.current;
          } catch {
            // Ignore pointer capture errors
          }
        }
        setFlagsIfChanged({ pressing: true, held: false, dragging: true });
      }

      if (dist >= cur.suppressClickDragThreshold) {
        didDragRef.current = true;
        engageHoldLock(false);
        setFlagsIfChanged({ pressing: true, held: true, dragging: true });
      }

      const { w, h } = elSizeRef.current;

      if (cur.mode === 'bar') {
        // Anchored elastic pull for wide bars: stretches & slims gently without shifting location
        const pullPxX = rubberBand(Math.abs(dx), 16);
        const pullPxY = rubberBand(Math.abs(dy), 9);
        const normX = pullPxX / 16;
        const normY = pullPxY / 9;
        peakPullRef.current = Math.max(peakPullRef.current, Math.min(1, Math.hypot(normX, normY)));

        const baseX = Math.max(cur.baseScaleX, 1.015);
        const baseY = Math.max(cur.baseScaleY, 1.015);

        const sx = Math.max(0.96, baseX + pullPxX / Math.max(w, 120) - normY * 0.025);
        const sy = Math.max(0.89, baseY + (pullPxY / Math.max(h, 38)) * 0.85 - normX * 0.11);

        // Stay anchored in place (tiny 2.5px lean only)
        const tx = rubberBand(dx, 2.5);
        const ty = rubberBand(dy, 2);

        targetRef.current = { tx, ty, sx, sy };
      } else {
        // Clean axis-aligned pull-based elastic squish (no tilting/skewing)
        const normX = rubberBand(Math.abs(dx), 56) / 56;
        const normY = rubberBand(Math.abs(dy), 56) / 56;
        const pull = Math.min(1, Math.hypot(normX, normY));
        peakPullRef.current = Math.max(peakPullRef.current, pull);

        // Core tightens slightly on pull so sides visibly slim instead of ballooning
        const core = 1.25 - pull * 0.04;
        const stretchX = normX * 0.2 - normY * 0.22;
        const stretchY = normY * 0.2 - normX * 0.22;

        const sx = Math.min(1.44, Math.max(0.94, core + stretchX));
        const sy = Math.min(1.44, Math.max(0.94, core + stretchY));

        const tx = rubberBand(dx, 9);
        const ty = rubberBand(dy, 9);

        targetRef.current = { tx, ty, sx, sy };
      }

      phaseRef.current = 'drag';
      runSpringLoop();
    };

    const onWinUpOrCancel = (ev: PointerEvent) => {
      if (ev.pointerId !== activePointerIdRef.current) return;
      endSession(false);
    };

    window.addEventListener('touchmove', onWinTouchMove, { passive: false });
    window.addEventListener('pointermove', onWinMove, { passive: true });
    window.addEventListener('pointerup', onWinUpOrCancel);
    window.addEventListener('pointercancel', onWinUpOrCancel);
    cleanupListenersRef.current = () => {
      window.removeEventListener('touchmove', onWinTouchMove);
      window.removeEventListener('pointermove', onWinMove);
      window.removeEventListener('pointerup', onWinUpOrCancel);
      window.removeEventListener('pointercancel', onWinUpOrCancel);
    };
  };

  const onContextMenu = (e: React.MouseEvent<HTMLElement>) => {
    if (engagedRef.current || didDragRef.current || flags.held || Date.now() < suppressUntilRef.current) {
      e.preventDefault();
    }
  };

  const onDragStart = (e: React.DragEvent<HTMLElement>) => {
    e.preventDefault();
  };

  const shouldSuppressClick = () =>
    engagedRef.current || didDragRef.current || Date.now() < suppressUntilRef.current;

  const runAfterAnimation = (action: () => void) => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || phaseRef.current === 'idle') {
      pendingActionRef.current = null;
      action();
      return;
    }
    if (phaseRef.current === 'release') {
      const releaseElapsedSec = Math.max(0, (performance.now() - releaseStartRef.current) / 1000);
      if (isActionReady(springRef.current, optsRef.current.mode, releaseElapsedSec)) {
        pendingActionRef.current = null;
        action();
        return;
      }
    }
    pendingActionRef.current = action;
    runSpringLoop();
  };

  const lifting = flags.pressing || flags.held || flags.dragging;

  const style: React.CSSProperties = {};

  return {
    held: flags.held,
    pressing: flags.pressing,
    dragging: flags.dragging,
    lifting,
    handlers: {
      onPointerDown,
      onContextMenu,
      onDragStart,
    },
    style,
    shouldSuppressClick,
    runAfterAnimation,
  };
}

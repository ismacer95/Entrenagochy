import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import {
  getPlayVariantFamily,
  PlayPlayerPos,
  PlayStep,
  TeamPlayData,
} from '../game/teamPlays';
import { TacticalVisualConfig, TeamPlayId } from '../game/types';

interface TacticalBoardPreviewProps {
  play: TeamPlayData;
  allPlays?: Record<TeamPlayId, TeamPlayData> | null;
  config: TacticalVisualConfig;
  answered: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Rotates horizontal Pizarra Táctica coordinates (0..100, 0..100) into a vertical
 * futsal whiteboard where our team ALWAYS attacks UPWARD (↑):
 * - 'full' & 'goal' (originally attacking Right +x): 90° CCW -> vx = y, vy = 100 - x
 *   (left wing stays on the LEFT, right wing stays on the RIGHT, goal is at TOP).
 * - 'half' (originally attacking Left -x toward Zona 2): 90° CW -> vx = 100 - y, vy = x
 *   (home goal is at BOTTOM, Zona 2 midfield is at TOP, left/right wings stay accurate).
 */
function rotateToVertical(
  xPct: number,
  yPct: number,
  courtView: 'full' | 'half' | 'goal'
): { vx: number; vy: number } {
  if (courtView === 'half') {
    return {
      vx: clamp(100 - yPct, 0, 100),
      vy: clamp(xPct, 0, 100),
    };
  }
  return {
    vx: clamp(yPct, 0, 100),
    vy: clamp(100 - xPct, 0, 100),
  };
}

function mapVerticalCoord(
  xPct: number,
  yPct: number,
  w: number,
  h: number,
  courtView: 'full' | 'half' | 'goal'
): { x: number; y: number } {
  const { vx, vy } = rotateToVertical(xPct, yPct, courtView);
  const padX = w * 0.06;
  const padY = h * 0.03;
  return {
    x: padX + (vx / 100) * (w - padX * 2),
    y: padY + (vy / 100) * (h - padY * 2),
  };
}

function drawDirectionHint(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  text: string
) {
  ctx.save();
  ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.fillText(text, cx, cy);
  ctx.restore();
}

function drawGoalNetVertical(
  ctx: CanvasRenderingContext2D,
  cx: number,
  lineY: number,
  goalW: number,
  goalD: number,
  direction: 'up' | 'down'
) {
  const x0 = cx - goalW / 2;
  const y0 = direction === 'up' ? lineY - goalD : lineY;

  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.6;
  ctx.fillRect(x0, y0, goalW, goalD);
  ctx.strokeRect(x0, y0, goalW, goalD);

  // Net mesh lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.lineWidth = 1;
  for (let nx = x0 + 9; nx < x0 + goalW; nx += 9) {
    ctx.beginPath();
    ctx.moveTo(nx, y0);
    ctx.lineTo(nx, y0 + goalD);
    ctx.stroke();
  }
  ctx.restore();
}

function drawVerticalCourt(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  courtView: 'full' | 'half' | 'goal'
) {
  // Deep indoor 40x20 blue futsal floor
  ctx.fillStyle = '#14588A';
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal parquet/court bands
  ctx.fillStyle = 'rgba(255, 255, 255, 0.038)';
  const bands = 8;
  const bh = h / bands;
  for (let i = 0; i < bands; i += 2) {
    ctx.fillRect(0, i * bh, w, bh);
  }

  const leftLine = w * 0.06;
  const rightLine = w * 0.94;
  const pitchW = rightLine - leftLine;
  const midX = (leftLine + rightLine) / 2;

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.lineWidth = 2.2;

  if (courtView === 'full') {
    const topLine = h * 0.055;
    const bottomLine = h * 0.945;
    const pitchH = bottomLine - topLine;
    const midY = (topLine + bottomLine) / 2;

    // Outer boundary
    ctx.strokeRect(leftLine, topLine, pitchW, pitchH);

    // Center line & circle
    ctx.beginPath();
    ctx.moveTo(leftLine, midY);
    ctx.lineTo(rightLine, midY);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(midX, midY, pitchW * 0.17, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(midX, midY, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // 6m Penalty D-arcs (top attacking goal & bottom defending goal)
    const arcR = pitchW * 0.28;
    ctx.beginPath();
    ctx.arc(midX, topLine, arcR, 0, Math.PI);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(midX, bottomLine, arcR, Math.PI, Math.PI * 2);
    ctx.stroke();

    // 6m & 10m spots
    const drawSpot = (y: number) => {
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.beginPath();
      ctx.arc(midX, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    };
    drawSpot(topLine + pitchH * 0.15);
    drawSpot(topLine + pitchH * 0.25);
    drawSpot(bottomLine - pitchH * 0.15);
    drawSpot(bottomLine - pitchH * 0.25);

    // Goals (top & bottom)
    const goalW = pitchW * 0.24;
    const goalD = h * 0.036;
    drawGoalNetVertical(ctx, midX, topLine, goalW, goalD, 'up');
    drawGoalNetVertical(ctx, midX, bottomLine, goalW, goalD, 'down');

    drawDirectionHint(ctx, midX, topLine + arcR + 15, '↑ Ataque');
  } else if (courtView === 'half') {
    const topLine = h * 0.04;
    const bottomLine = h * 0.93;
    const pitchH = bottomLine - topLine;

    // Outer half-court (top = midfield/Zona 2, bottom = home goal line)
    ctx.strokeRect(leftLine, topLine, pitchW, pitchH);

    // Half center circle at TOP edge (Zona 2 midfield)
    ctx.beginPath();
    ctx.arc(midX, topLine, pitchW * 0.19, 0, Math.PI);
    ctx.stroke();

    // Home goal 6m penalty D-arc at BOTTOM
    const arcR = pitchW * 0.31;
    ctx.beginPath();
    ctx.arc(midX, bottomLine, arcR, Math.PI, Math.PI * 2);
    ctx.stroke();

    // 6m & 10m spots
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.beginPath();
    ctx.arc(midX, bottomLine - pitchH * 0.26, 2.8, 0, Math.PI * 2);
    ctx.arc(midX, bottomLine - pitchH * 0.44, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Home goal at bottom
    const goalW = pitchW * 0.25;
    const goalD = h * 0.042;
    drawGoalNetVertical(ctx, midX, bottomLine, goalW, goalD, 'down');

    drawDirectionHint(ctx, midX, topLine + 16, '↑ Salida a Zona 2');
  } else {
    // 'goal' view (KIWI corner kick attacking TOP goal around vy = 12%)
    const topLine = h * 0.14;
    const bottomLine = h * 0.965;
    const pitchH = bottomLine - topLine;

    // Court boundary
    ctx.strokeRect(leftLine, topLine, pitchW, pitchH);

    // Top-left & top-right corner arcs
    ctx.beginPath();
    ctx.arc(leftLine, topLine, 14, 0, Math.PI / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rightLine, topLine, 14, Math.PI / 2, Math.PI);
    ctx.stroke();

    // Large attacking 6m D-arc curving downward from top goal line
    const arcR = pitchW * 0.34;
    ctx.beginPath();
    ctx.arc(midX, topLine, arcR, 0, Math.PI);
    ctx.stroke();

    // 6m & 10m marks
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.beginPath();
    ctx.arc(midX, topLine + pitchH * 0.27, 2.8, 0, Math.PI * 2);
    ctx.arc(midX, topLine + pitchH * 0.46, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Attacking goal net at top
    const goalW = pitchW * 0.28;
    const goalD = h * 0.072;
    drawGoalNetVertical(ctx, midX, topLine, goalW, goalD, 'up');

    drawDirectionHint(ctx, midX, bottomLine - 16, '↑ Estrategia ofensiva');
  }
}

function isOffCourtDummy(p: PlayPlayerPos): boolean {
  return p.x === 0 && p.y === 0;
}

function drawPlayerToken(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  jersey: number,
  color: string,
  isGK: boolean,
  isHighlighted: boolean,
  showQuestionMark: boolean,
  pulsePhase: number,
  baseRadius: number
) {
  const radius = isHighlighted ? baseRadius + 1.5 : baseRadius;

  // Golden focus halo for target player
  if (isHighlighted) {
    const pulse = 1 + Math.sin(pulsePhase * 5) * 0.08;
    ctx.save();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(x, y, (radius + 4.5) * pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
    ctx.beginPath();
    ctx.arc(x, y, (radius + 4.5) * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Contact shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
  ctx.beginPath();
  ctx.ellipse(
    x,
    y + radius * 0.88,
    radius * 0.84,
    radius * 0.32,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  // Circle fill
  ctx.fillStyle = isGK ? '#1F2937' : color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();

  // Crisp outer rim
  ctx.strokeStyle = isHighlighted ? '#FDE047' : '#FFFFFF';
  ctx.lineWidth = isHighlighted ? 2.2 : 1.6;
  ctx.stroke();

  // Jersey number
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 ${Math.max(9, Math.round(radius * 1.02))}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(jersey), x, y + 0.5);

  // "?" decision badge when paused before the player's move
  if (showQuestionMark && isHighlighted) {
    ctx.save();
    const qx = x + radius + 4.5;
    const qy = y - radius - 3;
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#1F242D';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(qx, qy, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1F242D';
    ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', qx, qy + 0.5);
    ctx.restore();
  }
}

function drawFutsalBall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number
) {
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.95, r, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export const TacticalBoardPreview: React.FC<TacticalBoardPreviewProps> = ({
  play,
  allPlays,
  config,
  answered,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sizeRef = useRef<{ w: number; h: number; dpr: number }>({
    w: 320,
    h: 400,
    dpr: 1,
  });
  const [sizeVersion, setSizeVersion] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [replayNonce, setReplayNonce] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<TeamPlayId>(play.id);

  // Reset selected variant whenever question play changes
  useEffect(() => {
    setSelectedVariantId(play.id);
  }, [play.id]);

  const variantFamily = useMemo(() => getPlayVariantFamily(play.id), [play.id]);
  const showVariantTabs = answered && variantFamily.length > 1 && Boolean(allPlays);
  const activePlay =
    showVariantTabs && allPlays && allPlays[selectedVariantId]
      ? allPlays[selectedVariantId]
      : play;
  const isViewingSiblingVariant = activePlay.id !== play.id;

  const maxStepIdx = activePlay.steps.length - 1;
  const startIdx = isViewingSiblingVariant
    ? 0
    : clamp(config.startStep - 1, 0, maxStepIdx);
  const activeEndIdx = isViewingSiblingVariant
    ? maxStepIdx
    : clamp(
        (answered ? config.revealEndStep : config.endStep) - 1,
        startIdx,
        maxStepIdx
      );

  const [displayStep, setDisplayStep] = useState<number>(startIdx + 1);
  const elapsedRef = useRef(0);
  const pulseClockRef = useRef(0);

  // Reset playback cleanly whenever question, variant or answered state changes
  useEffect(() => {
    elapsedRef.current = 0;
    setIsPlaying(true);
    setReplayNonce((n) => n + 1);
  }, [
    activePlay.id,
    config.startStep,
    config.endStep,
    config.revealEndStep,
    answered,
  ]);

  const currentStepNote = useMemo(() => {
    if (!answered) return '';
    const step = activePlay.steps[clamp(displayStep - 1, 0, maxStepIdx)];
    return step?.note?.trim() || '';
  }, [answered, activePlay.steps, displayStep, maxStepIdx]);

  // Measure & resize canvas ONLY when container actually changes (>= 2px), never inside rAF
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const applySize = () => {
      const cssW = Math.max(240, Math.round(container.clientWidth));
      const cssH = Math.max(300, Math.round(container.clientHeight));
      const maxDpr = window.innerWidth < 768 ? 1.5 : 2;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);

      const prev = sizeRef.current;
      if (
        Math.abs(cssW - prev.w) < 2 &&
        Math.abs(cssH - prev.h) < 2 &&
        dpr === prev.dpr &&
        canvas.width > 0
      ) {
        return;
      }

      sizeRef.current = { w: cssW, h: cssH, dpr };
      const targetW = Math.max(1, Math.round(cssW * dpr));
      const targetH = Math.max(1, Math.round(cssH * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      setSizeVersion((v) => v + 1);
    };

    applySize();
    const ro = new ResizeObserver(applySize);
    ro.observe(container);
    return () => ro.disconnect();
  }, []);

  // Release GPU backing buffer cleanly on unmount (critical for mobile Safari memory)
  useEffect(() => {
    return () => {
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
    };
  }, []);

  // Keep mobile screen awake while actively watching a tactical animation (progressive enhancement)
  useEffect(() => {
    if (!isPlaying) return;
    const nav = navigator as Navigator & {
      wakeLock?: {
        request: (type: 'screen') => Promise<{ release: () => Promise<void> }>;
      };
    };
    if (!nav.wakeLock) return;

    let sentinel: { release: () => Promise<void> } | null = null;
    let cancelled = false;

    const requestLock = () => {
      if (cancelled || document.hidden) return;
      nav.wakeLock
        ?.request('screen')
        .then((lock) => {
          if (cancelled) {
            lock.release().catch(() => {});
          } else {
            sentinel = lock;
          }
        })
        .catch(() => {
          // Ignore silently if blocked by iframe policy or battery saver
        });
    };

    requestLock();

    const onVisibility = () => {
      if (!document.hidden) {
        requestLock();
      } else if (sentinel) {
        sentinel.release().catch(() => {});
        sentinel = null;
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      if (sentinel) {
        sentinel.release().catch(() => {});
        sentinel = null;
      }
    };
  }, [isPlaying]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const animStartIdx =
      answered && config.endStep < config.revealEndStep
        ? clamp(config.endStep - 1, 0, maxStepIdx)
        : startIdx;
    const animEndIdx = activeEndIdx;
    const totalSegments = Math.max(0, animEndIdx - animStartIdx);

    const STEP_DURATION_SEC = 1.1;
    const END_HOLD_SEC = 1.3;
    const shouldPauseAtEnd = !answered && Boolean(config.pauseAtEndStep);
    const cycleDuration =
      totalSegments > 0 ? totalSegments * STEP_DURATION_SEC + END_HOLD_SEC : 1;

    let lastTime = performance.now();
    let lastDrawTime = 0;
    let lastReportedStep = -1;
    let rafId = 0;
    let isDisposed = false;

    // Mobile touch devices target ~30fps to cut GPU/battery load in half while staying smooth
    const minFrameMs = window.innerWidth < 768 ? 32 : 16;

    const drawCurrentState = () => {
      const { w: cssW, h: cssH, dpr } = sizeRef.current;
      if (canvas.width === 0 || canvas.height === 0) return;

      const elapsed = elapsedRef.current;
      const pulseClock = pulseClockRef.current;

      let segIndex = 0;
      let segT = 0;
      if (totalSegments > 0) {
        const clampedTime = Math.min(elapsed, totalSegments * STEP_DURATION_SEC);
        segIndex = Math.min(
          totalSegments - 1,
          Math.floor(clampedTime / STEP_DURATION_SEC)
        );
        const rawT =
          clampedTime >= totalSegments * STEP_DURATION_SEC
            ? 1
            : (clampedTime - segIndex * STEP_DURATION_SEC) / STEP_DURATION_SEC;
        segT = easeInOutCubic(clamp(rawT, 0, 1));
      }

      const idxA = clamp(animStartIdx + segIndex, 0, maxStepIdx);
      const idxB = clamp(
        animStartIdx + segIndex + (totalSegments > 0 ? 1 : 0),
        0,
        maxStepIdx
      );
      const stepA: PlayStep = activePlay.steps[idxA];
      const stepB: PlayStep = activePlay.steps[idxB];

      const visibleStepNum = segT > 0.55 ? idxB + 1 : idxA + 1;
      if (visibleStepNum !== lastReportedStep) {
        lastReportedStep = visibleStepNum;
        setDisplayStep(visibleStepNum);
      }

      const playerBaseR = clamp(cssW * 0.031, 9.5, 12.5);
      const ballR = clamp(cssW * 0.016, 5, 6.5);

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 1. Vertical futsal court
      drawVerticalCourt(ctx, cssW, cssH, activePlay.courtView);

      // 2. Highlighted player's dashed movement trail
      if (config.highlightPlayer) {
        const trailEnd = answered ? animEndIdx : idxA;
        if (trailEnd > startIdx || (answered && animEndIdx > startIdx)) {
          const pts: Array<{ x: number; y: number }> = [];
          const fromTrail = startIdx;
          const toTrail = answered ? Math.min(idxB, animEndIdx) : idxA;
          for (let s = fromTrail; s <= toTrail; s++) {
            const p = activePlay.steps[s]?.home.find(
              (hp) => hp.number === config.highlightPlayer
            );
            if (p) pts.push(mapVerticalCoord(p.x, p.y, cssW, cssH, activePlay.courtView));
          }
          const pA = stepA.home.find((hp) => hp.number === config.highlightPlayer);
          const pB = stepB.home.find((hp) => hp.number === config.highlightPlayer);
          if (pA && pB) {
            pts.push(
              mapVerticalCoord(
                lerp(pA.x, pB.x, segT),
                lerp(pA.y, pB.y, segT),
                cssW,
                cssH,
                activePlay.courtView
              )
            );
          }

          if (pts.length >= 2) {
            ctx.save();
            ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)';
            ctx.lineWidth = 2.4;
            ctx.setLineDash([6, 5]);
            ctx.beginPath();
            ctx.moveTo(pts[0].x, pts[0].y);
            for (let i = 1; i < pts.length; i++) {
              ctx.lineTo(pts[i].x, pts[i].y);
            }
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // 3. Dashed pass indicator when ball travels between players
      const bStart = mapVerticalCoord(
        stepA.ball.x,
        stepA.ball.y,
        cssW,
        cssH,
        activePlay.courtView
      );
      const bEnd = mapVerticalCoord(
        stepB.ball.x,
        stepB.ball.y,
        cssW,
        cssH,
        activePlay.courtView
      );
      const ballDist = Math.hypot(bEnd.x - bStart.x, bEnd.y - bStart.y);
      if (ballDist > 14 && segT > 0.02 && segT < 0.98) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(bStart.x, bStart.y);
        ctx.lineTo(bEnd.x, bEnd.y);
        ctx.stroke();
        ctx.restore();
      }

      // 4. Away team (red)
      for (const aStart of stepA.away) {
        if (activePlay.courtView === 'half' && aStart.role === 'GK') continue;
        const aEnd =
          stepB.away.find((p) => p.number === aStart.number) || aStart;
        if (isOffCourtDummy(aStart) && isOffCourtDummy(aEnd)) continue;
        const pos = mapVerticalCoord(
          lerp(aStart.x, aEnd.x, segT),
          lerp(aStart.y, aEnd.y, segT),
          cssW,
          cssH,
          activePlay.courtView
        );
        drawPlayerToken(
          ctx,
          pos.x,
          pos.y,
          aStart.number,
          activePlay.teamColors.away || '#BF1523',
          aStart.role === 'GK',
          false,
          false,
          pulseClock,
          playerBaseR
        );
      }

      // 5. Home team (purple)
      const isPausedForDecision =
        shouldPauseAtEnd &&
        elapsed >= totalSegments * STEP_DURATION_SEC - 0.05;
      for (const hStart of stepA.home) {
        if (activePlay.courtView === 'goal' && hStart.role === 'GK') continue;
        const hEnd =
          stepB.home.find((p) => p.number === hStart.number) || hStart;
        const pos = mapVerticalCoord(
          lerp(hStart.x, hEnd.x, segT),
          lerp(hStart.y, hEnd.y, segT),
          cssW,
          cssH,
          activePlay.courtView
        );
        const isTarget = config.highlightPlayer === hStart.number;
        drawPlayerToken(
          ctx,
          pos.x,
          pos.y,
          hStart.number,
          activePlay.teamColors.home || '#573E8C',
          hStart.role === 'GK',
          isTarget,
          isPausedForDecision || (totalSegments === 0 && !answered),
          pulseClock,
          playerBaseR
        );
      }

      // 6. Futsal ball on top
      const ballPos = mapVerticalCoord(
        lerp(stepA.ball.x, stepB.ball.x, segT),
        lerp(stepA.ball.y, stepB.ball.y, segT),
        cssW,
        cssH,
        activePlay.courtView
      );
      drawFutsalBall(ctx, ballPos.x, ballPos.y, ballR);

      ctx.restore();
    };

    // Draw immediately so paused or single-frame states render with zero delay
    drawCurrentState();

    // If user paused, or page is hidden, do not spin rAF at all
    if (!isPlaying) {
      return;
    }

    const renderFrame = (now: number) => {
      if (isDisposed) return;

      if (document.hidden) {
        lastTime = now;
        rafId = 0;
        return;
      }

      if (now - lastDrawTime >= minFrameMs) {
        const dt = Math.min(0.08, Math.max(0, (now - lastTime) / 1000));
        lastTime = now;
        lastDrawTime = now;
        pulseClockRef.current += dt;

        if (totalSegments > 0) {
          elapsedRef.current += dt;
          if (shouldPauseAtEnd) {
            if (elapsedRef.current >= totalSegments * STEP_DURATION_SEC) {
              elapsedRef.current = totalSegments * STEP_DURATION_SEC;
            }
          } else if (elapsedRef.current >= cycleDuration) {
            elapsedRef.current = elapsedRef.current % cycleDuration;
          }
        }

        drawCurrentState();

        // Once settled on a pauseAtEndStep decision frame with no highlight pulse needed, keep light 10fps or stop
        if (
          shouldPauseAtEnd &&
          elapsedRef.current >= totalSegments * STEP_DURATION_SEC &&
          !config.highlightPlayer
        ) {
          rafId = 0;
          return;
        }
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    const onVisibilityChange = () => {
      if (!document.hidden && !isDisposed && rafId === 0) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      isDisposed = true;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [
    activePlay,
    config.highlightPlayer,
    config.pauseAtEndStep,
    config.endStep,
    config.revealEndStep,
    startIdx,
    activeEndIdx,
    maxStepIdx,
    answered,
    replayNonce,
    isPlaying,
    sizeVersion,
  ]);

  const showTitle = answered || !config.hideTitleBeforeAnswer;
  const playLabel = showTitle
    ? `Jugada: ${activePlay.metadata.name}`
    : 'Jugada oculta';

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border-2 border-[#1F242D]/20 bg-[#0F3D62]">
      {/* Board top bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 bg-[#0B2E4A] px-3 py-2 text-xs text-white/90">
        <div className="flex items-center gap-2 font-semibold">
          <span>{playLabel}</span>
          {config.highlightPlayer && (
            <>
              <span aria-hidden="true" className="text-white/40">
                ·
              </span>
              <span className="text-[#FDE047]">
                Foco: J{config.highlightPlayer}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="font-mono-num text-[11px] text-white/80">
            Paso {displayStep}/{activeEndIdx + 1}
          </span>
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="flex h-7 w-7 items-center justify-center rounded-md border border-white/20 bg-white/10 text-white hover:bg-white/20"
            aria-label={isPlaying ? 'Pausar pizarra' : 'Reproducir pizarra'}
            title={isPlaying ? 'Pausar' : 'Reproducir'}
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => {
              elapsedRef.current = 0;
              setIsPlaying(true);
              setReplayNonce((n) => n + 1);
            }}
            className="flex h-7 w-7 items-center justify-center rounded-md border border-white/20 bg-white/10 text-white hover:bg-white/20"
            aria-label="Repetir animación de la jugada"
            title="Repetir jugada"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Variant switcher pills once answered (when play has multiple variants) */}
      {showVariantTabs && (
        <div className="flex flex-wrap items-center gap-1 border-b border-white/15 bg-[#113D61] px-2.5 py-1.5">
          {variantFamily.map((v) => {
            const active = activePlay.id === v.id;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => {
                  elapsedRef.current = 0;
                  setSelectedVariantId(v.id);
                  setIsPlaying(true);
                  setReplayNonce((n) => n + 1);
                }}
                className={`rounded-md border px-2 py-0.5 text-[10px] font-bold transition-colors ${
                  active
                    ? 'border-[#FDE047] bg-[#FDE047] text-[#1F242D]'
                    : 'border-white/20 bg-white/10 text-white/85 hover:bg-white/20'
                }`}
              >
                {v.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Large Vertical Futsal Tactical Court */}
      <div
        ref={containerRef}
        className="relative h-[380px] w-full flex-1 sm:h-[440px] md:h-[500px]"
      >
        <canvas
          ref={canvasRef}
          className="block h-full w-full"
          aria-label={`Pizarra táctica vertical de ${showTitle ? activePlay.metadata.name : 'la jugada'}`}
        />
      </div>

      {/* Footer legend & coach note */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/15 bg-[#0B2E4A] px-3 py-2 text-[11px] text-white/85">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full border border-white"
              style={{ backgroundColor: activePlay.teamColors.home || '#573E8C' }}
            />
            Equipo
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full border border-white"
              style={{ backgroundColor: activePlay.teamColors.away || '#BF1523' }}
            />
            Rival
          </span>
        </div>
        {answered && currentStepNote ? (
          <span className="font-medium text-[#FDE047]">
            Nota: {currentStepNote}
          </span>
        ) : (
          <span className="text-white/65">
            {answered
              ? 'Resolución completa'
              : config.pauseAtEndStep
                ? 'Pausa en el momento clave'
                : 'Animación en bucle'}
          </span>
        )}
      </div>
    </div>
  );
};

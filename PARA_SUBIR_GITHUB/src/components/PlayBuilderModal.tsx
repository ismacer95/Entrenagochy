import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  Gamepad2,
  Heart,
  Lightbulb,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import { MOOD_META } from '../game/constants';
import {
  CompiledPlaySequence,
  compilePlaySequence,
  evaluateBallDragAction,
  evaluatePlayerMoveAction,
  getClosestHomePlayer,
  getCompletedSubStepsCount,
  getNextExpectedHint,
  getTargetInteractiveStepsCount,
  getVariantShortLabel,
  PLAY_FAMILIES,
  PlayFamilyDef,
  PlayPracticeMode,
  VariantCursor,
} from '../game/playBuilderEngine';
import {
  clamp,
  drawArrowLine,
  drawFutsalBall,
  drawPlayerToken,
  drawVerticalCourt,
  easeInOutCubic,
  getAttackingGoalRect,
  isOffCourtDummy,
  lerp,
  mapVerticalCoord,
  unmapVerticalCoord,
} from '../game/tacticalBoardRenderer';
import {
  getCachedTeamPlays,
  loadAllTeamPlays,
  mirrorPlayHorizontally,
  PlayPlayerPos,
  PlayStep,
  TeamPlayData,
} from '../game/teamPlays';
import { MoodState, SpriteSet, TeamPlayId } from '../game/types';

export interface PlayCompletionSummary {
  playId: TeamPlayId;
  playName: string;
  variantLabel: string;
  stepsCount: number;
  hadMistakes: boolean;
  mistakesCount: number;
}

export interface PlayCompletionRewardResult {
  funGain: number;
  xpEarned: number;
  earnedMoney: number;
  newFun: number;
}

interface PlayBuilderModalProps {
  fun: number;
  mood: MoodState;
  sprites: SpriteSet | null;
  onPlayCompleted: (summary: PlayCompletionSummary) => PlayCompletionRewardResult;
  onClose: () => void;
}

interface BoardMotionAnim {
  from: PlayStep;
  to: PlayStep;
  startedAt: number;
  durationMs: number;
  arrow?: {
    fromPx: { x: number; y: number };
    toPx: { x: number; y: number };
    dashed: boolean;
    color: string;
  };
  onDone: () => void;
}

interface ErrorFlashState {
  expiresAt: number;
  arrow?: {
    fromLogic: { x: number; y: number };
    toLogic: { x: number; y: number };
    dashed: boolean;
  };
}

interface DragGestureState {
  pointerId: number;
  startPx: { x: number; y: number };
  currPx: { x: number; y: number };
  hitPlayer: number | null;
  hitBallOrHolder: boolean;
  isDraggingBall: boolean;
}

function clonePlayStep(step: PlayStep): PlayStep {
  return {
    stepNumber: step.stepNumber,
    note: step.note,
    ball: { x: step.ball.x, y: step.ball.y },
    home: step.home.map((p) => ({ ...p })),
    away: step.away.map((p) => ({ ...p })),
  };
}

function interpolatePlayStep(from: PlayStep, to: PlayStep, t: number): PlayStep {
  return {
    stepNumber: to.stepNumber,
    note: to.note,
    ball: {
      x: lerp(from.ball.x, to.ball.x, t),
      y: lerp(from.ball.y, to.ball.y, t),
    },
    home: from.home.map((pA) => {
      const pB = to.home.find((hp) => hp.number === pA.number) ?? pA;
      return {
        number: pA.number,
        role: pA.role,
        x: lerp(pA.x, pB.x, t),
        y: lerp(pA.y, pB.y, t),
      };
    }),
    away: from.away.map((aA) => {
      const aB = to.away.find((ap) => ap.number === aA.number) ?? aA;
      return {
        number: aA.number,
        role: aA.role,
        x: lerp(aA.x, aB.x, t),
        y: lerp(aA.y, aB.y, t),
      };
    }),
  };
}

const MAX_MISTAKES_PER_PLAY = 3;

export const PlayBuilderModal: React.FC<PlayBuilderModalProps> = ({
  fun,
  mood,
  sprites,
  onPlayCompleted,
  onClose,
}) => {
  const [teamPlays, setTeamPlays] = useState<Record<TeamPlayId, TeamPlayData> | null>(
    () => getCachedTeamPlays()
  );
  const [loadError, setLoadError] = useState<string>('');

  const [selectedFamilyKey, setSelectedFamilyKey] = useState<string>(() => {
    const idx = Math.floor(Math.random() * PLAY_FAMILIES.length);
    return PLAY_FAMILIES[idx].key;
  });
  const [flankSide, setFlankSide] = useState<'left' | 'right'>(() =>
    Math.random() < 0.5 ? 'left' : 'right'
  );
  // 'auto' allows any compatible variant of the selected family; a TeamPlayId locks that variant
  const [variantMode, setVariantMode] = useState<'auto' | TeamPlayId>('auto');
  const practiceMode: PlayPracticeMode = 'full';

  const [cursors, setCursors] = useState<VariantCursor[]>([]);
  const [boardState, setBoardState] = useState<PlayStep | null>(null);
  const [selectedPlayer, setSelectedPlayer] = useState<number | null>(null);
  const [isAnimating, setIsAnimating] = useState<boolean>(false);
  const [autoPlayStepInfo, setAutoPlayStepInfo] = useState<{
    current: number;
    total: number;
    note?: string;
  } | null>(null);
  const [mistakes, setMistakes] = useState<number>(0);
  const [failedByMistakes, setFailedByMistakes] = useState<boolean>(false);
  const [reviewReplayDone, setReviewReplayDone] = useState<boolean>(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{
    type: 'error' | 'info' | 'success';
    text: string;
  } | null>(null);
  const [isErrorShaking, setIsErrorShaking] = useState<boolean>(false);
  const [hintUntil, setHintUntil] = useState<number>(0);
  const [completedReward, setCompletedReward] = useState<{
    summary: PlayCompletionSummary;
    reward: PlayCompletionRewardResult;
  } | null>(null);
  const [playMenuOpen, setPlayMenuOpen] = useState<boolean>(false);
  const [variantMenuOpen, setVariantMenuOpen] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const playMenuRef = useRef<HTMLDivElement | null>(null);
  const variantMenuRef = useRef<HTMLDivElement | null>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const sizeRef = useRef<{ w: number; h: number; dpr: number }>({
    w: 320,
    h: 420,
    dpr: 1,
  });
  const [sizeVersion, setSizeVersion] = useState(0);

  const animRef = useRef<BoardMotionAnim | null>(null);
  const errorFlashRef = useRef<ErrorFlashState | null>(null);
  const gestureRef = useRef<DragGestureState | null>(null);
  const pulseClockRef = useRef<number>(0);
  const autoSeqTokenRef = useRef<number>(0);
  const [dragRenderNonce, setDragRenderNonce] = useState(0);

  // Load plays if not cached yet
  useEffect(() => {
    if (teamPlays) return;
    let active = true;
    loadAllTeamPlays()
      .then((data) => {
        if (active) setTeamPlays(data);
      })
      .catch(() => {
        if (active) {
          setLoadError('No se pudieron cargar las jugadas de la pizarra.');
        }
      });
    return () => {
      active = false;
    };
  }, [teamPlays]);

  const currentFamily: PlayFamilyDef = useMemo(
    () =>
      PLAY_FAMILIES.find((f) => f.key === selectedFamilyKey) ?? PLAY_FAMILIES[0],
    [selectedFamilyKey]
  );

  const isMirrored = Boolean(
    currentFamily.supportsMirror &&
      currentFamily.naturalSide &&
      flankSide !== currentFamily.naturalSide
  );
  const sideLabel = currentFamily.supportsMirror
    ? flankSide === 'left'
      ? 'Izquierda'
      : 'Derecha'
    : '';
  const playHeadingLabel = sideLabel
    ? `${currentFamily.title} · ${sideLabel}`
    : currentFamily.title;

  // Pre-compile all 18 plays once loaded (mirroring corner/sideline plays when switched to opposite flank)
  const compiledMap = useMemo(() => {
    if (!teamPlays) return null;
    const out = {} as Record<TeamPlayId, CompiledPlaySequence>;
    (Object.keys(teamPlays) as TeamPlayId[]).forEach((id) => {
      const rawPlay = teamPlays[id];
      const effectivePlay =
        isMirrored && currentFamily.playIds.includes(id)
          ? mirrorPlayHorizontally(rawPlay)
          : rawPlay;
      out[id] = compilePlaySequence(effectivePlay);
    });
    return out;
  }, [teamPlays, isMirrored, currentFamily]);

  // Initialize or reset the board state when family, variantMode, or plays change
  const resetCurrentPlay = useCallback(
    (fam: PlayFamilyDef, mode: 'auto' | TeamPlayId) => {
      if (!compiledMap) return;
      const targetIds = mode === 'auto' ? fam.playIds : [mode];
      const primaryId = targetIds[0];
      const primarySeq = compiledMap[primaryId];
      if (!primarySeq || primarySeq.effectiveSteps.length === 0) return;

      autoSeqTokenRef.current += 1;
      animRef.current = null;
      errorFlashRef.current = null;
      gestureRef.current = null;

      setCursors(
        targetIds.map((id) => ({
          playId: id,
          trIdx: 0,
          completedPreMoves: [],
        }))
      );
      setBoardState(clonePlayStep(primarySeq.effectiveSteps[0]));
      setSelectedPlayer(null);
      setIsAnimating(false);
      setAutoPlayStepInfo(null);
      setMistakes(0);
      setFailedByMistakes(false);
      setReviewReplayDone(false);
      setFeedbackMsg(null);
      setHintUntil(0);
      setCompletedReward(null);
    },
    [compiledMap]
  );

  useEffect(() => {
    if (!compiledMap) return;
    const validMode =
      variantMode !== 'auto' && !currentFamily.playIds.includes(variantMode)
        ? 'auto'
        : variantMode;
    if (validMode !== variantMode) {
      setVariantMode(validMode);
      return;
    }
    resetCurrentPlay(currentFamily, validMode);
  }, [compiledMap, currentFamily, variantMode, resetCurrentPlay]);

  // Active play & cursor tracking
  const primaryCursor = cursors[0] ?? null;
  const activePlayId =
    primaryCursor?.playId ??
    (variantMode === 'auto' ? currentFamily.playIds[0] : variantMode);
  const activeCompiled = compiledMap ? compiledMap[activePlayId] : null;
  const activePlay = activeCompiled?.play ?? null;

  const totalSteps = activeCompiled
    ? getTargetInteractiveStepsCount(activeCompiled, practiceMode)
    : 1;
  const completedSteps =
    activeCompiled && primaryCursor
      ? Math.min(
          totalSteps,
          getCompletedSubStepsCount(
            activeCompiled,
            primaryCursor.trIdx,
            primaryCursor.completedPreMoves,
            practiceMode
          )
        )
      : 0;
  const currentStepNumber = completedReward || autoPlayStepInfo
    ? totalSteps
    : Math.min(totalSteps, completedSteps + 1);

  const activeHint = useMemo(() => {
    if (
      !activeCompiled ||
      !primaryCursor ||
      completedReward ||
      autoPlayStepInfo ||
      failedByMistakes
    ) {
      return null;
    }
    return getNextExpectedHint(
      activeCompiled,
      primaryCursor.trIdx,
      primaryCursor.completedPreMoves
    );
  }, [activeCompiled, primaryCursor, completedReward, autoPlayStepInfo, failedByMistakes]);

  const currentGestureHintText = useMemo(() => {
    if (completedReward) return '¡Jugada completada!';
    if (failedByMistakes && !autoPlayStepInfo) {
      return 'Has alcanzado 3 errores. Repite la jugada para completarla.';
    }
    if (autoPlayStepInfo) {
      return autoPlayStepInfo.note
        ? `Animando (${autoPlayStepInfo.current}/${autoPlayStepInfo.total}): ${autoPlayStepInfo.note}`
        : `Animando repaso de la jugada (${autoPlayStepInfo.current}/${autoPlayStepInfo.total})…`;
    }
    if (!activeHint) return 'Construye el siguiente paso en la pista';
    if (activeHint.kind === 'move') {
      return 'Sin balón: toca una jugadora y luego su zona';
    }
    if (activeHint.kind === 'dribble') {
      return 'Conducción: toca poseedora + destino (o arrástrala)';
    }
    if (activeHint.kind === 'shoot') {
      return 'Finalización: arrastra el balón hacia la portería';
    }
    return 'Pase: arrastra desde el balón hacia una compañera';
  }, [activeHint, completedReward, autoPlayStepInfo]);

  const activeHolderNumber = useMemo(() => {
    if (!boardState) return null;
    return getClosestHomePlayer(boardState.home, boardState.ball).number;
  }, [boardState]);

  useEffect(() => {
    if (!playMenuOpen && !variantMenuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        playMenuOpen &&
        playMenuRef.current &&
        !playMenuRef.current.contains(target)
      ) {
        setPlayMenuOpen(false);
      }
      if (
        variantMenuOpen &&
        variantMenuRef.current &&
        !variantMenuRef.current.contains(target)
      ) {
        setVariantMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPlayMenuOpen(false);
        setVariantMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [playMenuOpen, variantMenuOpen]);

  const handleSelectFamily = useCallback((famKey: string) => {
    soundEngine.playUiClick();
    const target = PLAY_FAMILIES.find((f) => f.key === famKey);
    setSelectedFamilyKey(famKey);
    setVariantMode('auto');
    setPlayMenuOpen(false);
    setVariantMenuOpen(false);
    if (target?.naturalSide) {
      setFlankSide(target.naturalSide);
    }
  }, []);

  const handleSelectRandomPlay = useCallback(() => {
    soundEngine.playUiClick();
    const others = PLAY_FAMILIES.filter((f) => f.key !== selectedFamilyKey);
    const pool = others.length > 0 ? others : PLAY_FAMILIES;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    setSelectedFamilyKey(picked.key);
    setVariantMode('auto');
    setPlayMenuOpen(false);
    setVariantMenuOpen(false);
    if (picked.supportsMirror) {
      setFlankSide(Math.random() < 0.5 ? 'left' : 'right');
    }
  }, [selectedFamilyKey]);

  const handleTriggerHint = useCallback(() => {
    if (completedReward || failedByMistakes || !activeHint) return;
    soundEngine.playUiClick();
    setHintUntil(performance.now() + 2600);
    setFeedbackMsg({
      type: 'info',
      text: `Pista: ${activeHint.description}`,
    });
  }, [completedReward, failedByMistakes, activeHint]);

  // Measure & resize canvas cleanly (depends on boardState presence so canvasRef is mounted)
  const hasBoard = Boolean(activePlay && boardState);
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas || !hasBoard) return;

    const applySize = () => {
      const cssW = Math.max(240, Math.round(container.clientWidth));
      const cssH = Math.max(320, Math.round(container.clientHeight));
      const maxDpr = window.innerWidth < 768 ? 1.5 : 2;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);

      const prev = sizeRef.current;
      const targetW = Math.max(1, Math.round(cssW * dpr));
      const targetH = Math.max(1, Math.round(cssH * dpr));
      if (
        Math.abs(cssW - prev.w) < 2 &&
        Math.abs(cssH - prev.h) < 2 &&
        dpr === prev.dpr &&
        canvas.width === targetW &&
        canvas.height === targetH
      ) {
        return;
      }

      sizeRef.current = { w: cssW, h: cssH, dpr };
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
  }, [hasBoard]);

  // Prevent browser touch scrolling / bounce specifically inside canvas via non-passive listeners
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !hasBoard) return;
    const blockTouchScroll = (e: TouchEvent) => {
      e.preventDefault();
    };
    canvas.addEventListener('touchstart', blockTouchScroll, { passive: false });
    canvas.addEventListener('touchmove', blockTouchScroll, { passive: false });
    return () => {
      canvas.removeEventListener('touchstart', blockTouchScroll);
      canvas.removeEventListener('touchmove', blockTouchScroll);
    };
  }, [hasBoard]);

  // Release canvas GPU buffer & timer on unmount
  useEffect(() => {
    return () => {
      autoSeqTokenRef.current += 1;
      if (shakeTimerRef.current) {
        window.clearTimeout(shakeTimerRef.current);
      }
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
    };
  }, []);

  // Main render loop for the interactive tactical board
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !activePlay || !boardState) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let isDisposed = false;
    let lastTime = performance.now();

    const drawFrame = (now: number) => {
      if (isDisposed) return;
      const dt = Math.min(0.06, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      pulseClockRef.current += dt;
      const pulse = pulseClockRef.current;

      const { w: cssW, h: cssH, dpr } = sizeRef.current;
      if (canvas.width === 0 || canvas.height === 0) {
        rafId = window.requestAnimationFrame(drawFrame);
        return;
      }

      // Compute current step snapshot (interpolated if animating)
      let renderStep = boardState;
      const anim = animRef.current;
      if (anim) {
        const rawT = clamp((now - anim.startedAt) / anim.durationMs, 0, 1);
        const eased = easeInOutCubic(rawT);
        renderStep = interpolatePlayStep(anim.from, anim.to, eased);
        if (rawT >= 1) {
          const doneCb = anim.onDone;
          animRef.current = null;
          doneCb();
        }
      }

      const courtView = activePlay.courtView;
      const playerBaseR = clamp(cssW * 0.035, 11, 14);
      const ballR = clamp(cssW * 0.018, 5.5, 7.5);
      const goalRect = getAttackingGoalRect(cssW, cssH, courtView);

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 1. Court background
      drawVerticalCourt(ctx, cssW, cssH, courtView);

      // 2. Hint highlight overlay (when Pista button is active)
      const hintActive = now < hintUntil && activeHint && !anim && !completedReward;
      if (hintActive && activeHint) {
        const hPulse = 0.55 + 0.45 * Math.sin(pulse * 7);
        if (activeHint.targetZone) {
          const targetPx =
            activeHint.kind === 'shoot' && goalRect
              ? { x: goalRect.cx, y: goalRect.cy }
              : mapVerticalCoord(
                  activeHint.targetZone.x,
                  activeHint.targetZone.y,
                  cssW,
                  cssH,
                  courtView
                );
          const srcPlayer = renderStep.home.find(
            (p) => p.number === activeHint.playerNumber
          );
          if (srcPlayer) {
            const srcPx = mapVerticalCoord(
              srcPlayer.x,
              srcPlayer.y,
              cssW,
              cssH,
              courtView
            );
            drawArrowLine(ctx, srcPx.x, srcPx.y, targetPx.x, targetPx.y, {
              color: '#FDE047',
              dashed: activeHint.kind === 'move' || activeHint.kind === 'dribble',
              lineWidth: 2.6,
              alpha: 0.45 + 0.35 * hPulse,
            });
          }

          if (activeHint.kind === 'shoot' && goalRect) {
            ctx.save();
            ctx.strokeStyle = '#FACC15';
            ctx.lineWidth = 3.5;
            ctx.globalAlpha = 0.55 + 0.45 * hPulse;
            ctx.strokeRect(
              goalRect.x - 4,
              goalRect.y - 4,
              goalRect.w + 8,
              goalRect.h + 8
            );
            ctx.restore();
          } else {
            ctx.save();
            ctx.strokeStyle = '#FACC15';
            ctx.fillStyle = 'rgba(250, 204, 21, 0.2)';
            ctx.lineWidth = 2.4;
            ctx.setLineDash([5, 4]);
            ctx.globalAlpha = 0.55 + 0.45 * hPulse;
            ctx.beginPath();
            ctx.arc(targetPx.x, targetPx.y, playerBaseR + 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
        } else if (activeHint.kind === 'pass' && activeHint.toPlayerNumber) {
          const fromP = renderStep.home.find(
            (p) => p.number === activeHint.playerNumber
          );
          const toP = renderStep.home.find(
            (p) => p.number === activeHint.toPlayerNumber
          );
          if (fromP && toP) {
            const fp = mapVerticalCoord(fromP.x, fromP.y, cssW, cssH, courtView);
            const tp = mapVerticalCoord(toP.x, toP.y, cssW, cssH, courtView);
            drawArrowLine(ctx, fp.x, fp.y, tp.x, tp.y, {
              color: '#FDE047',
              dashed: false,
              lineWidth: 2.8,
              alpha: 0.5 + 0.4 * hPulse,
            });
          }
        }
      }

      // 3. Active animation arrow or brief error flash
      if (anim?.arrow) {
        drawArrowLine(ctx, anim.arrow.fromPx.x, anim.arrow.fromPx.y, anim.arrow.toPx.x, anim.arrow.toPx.y, {
          color: anim.arrow.color,
          dashed: anim.arrow.dashed,
          lineWidth: 3.2,
          alpha: 0.9,
        });
      }

      const errFlash = errorFlashRef.current;
      if (errFlash) {
        if (now >= errFlash.expiresAt) {
          errorFlashRef.current = null;
        } else {
          const remain = (errFlash.expiresAt - now) / 480;
          ctx.save();
          ctx.fillStyle = `rgba(220, 38, 38, ${0.22 * remain})`;
          ctx.fillRect(0, 0, cssW, cssH);
          ctx.restore();

          if (errFlash.arrow) {
            const fPx = mapVerticalCoord(
              errFlash.arrow.fromLogic.x,
              errFlash.arrow.fromLogic.y,
              cssW,
              cssH,
              courtView
            );
            const tPx = mapVerticalCoord(
              errFlash.arrow.toLogic.x,
              errFlash.arrow.toLogic.y,
              cssW,
              cssH,
              courtView
            );
            drawArrowLine(ctx, fPx.x, fPx.y, tPx.x, tPx.y, {
              color: '#EF4444',
              dashed: errFlash.arrow.dashed,
              lineWidth: 3.4,
              alpha: clamp(remain * 1.2, 0, 1),
            });
          }
        }
      }

      // 4. Live finger drag continuous arrow (Pass / Shoot / Dribble)
      const gesture = gestureRef.current;
      let snapReceiverNum: number | null = null;
      let snapGoal = false;

      if (gesture?.isDraggingBall && !anim && !completedReward) {
        const holderNum = activeHolderNumber;
        const holderPos = renderStep.home.find((p) => p.number === holderNum);
        const originPx = holderPos
          ? mapVerticalCoord(holderPos.x, holderPos.y, cssW, cssH, courtView)
          : mapVerticalCoord(renderStep.ball.x, renderStep.ball.y, cssW, cssH, courtView);

        // Check generous snap onto teammate or attacking goal
        if (goalRect) {
          const inGoalX =
            gesture.currPx.x >= goalRect.x - 28 &&
            gesture.currPx.x <= goalRect.x + goalRect.w + 28;
          const inGoalY =
            gesture.currPx.y >= goalRect.y - 28 &&
            gesture.currPx.y <= goalRect.lineY + 28;
          if (inGoalX && inGoalY) {
            snapGoal = true;
          }
        }

        if (!snapGoal) {
          let bestDist = 38;
          for (const hp of renderStep.home) {
            if (hp.number === holderNum) continue;
            if (courtView === 'goal' && hp.role === 'GK') continue;
            const hpPx = mapVerticalCoord(hp.x, hp.y, cssW, cssH, courtView);
            const d = Math.hypot(gesture.currPx.x - hpPx.x, gesture.currPx.y - hpPx.y);
            if (d <= bestDist) {
              bestDist = d;
              snapReceiverNum = hp.number;
            }
          }
        }

        let endPx = gesture.currPx;
        if (snapGoal && goalRect) {
          endPx = { x: goalRect.cx, y: goalRect.cy };
        } else if (snapReceiverNum !== null) {
          const rec = renderStep.home.find((p) => p.number === snapReceiverNum);
          if (rec) {
            endPx = mapVerticalCoord(rec.x, rec.y, cssW, cssH, courtView);
          }
        }

        if (snapGoal && goalRect) {
          ctx.save();
          ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 3;
          ctx.fillRect(goalRect.x - 4, goalRect.y - 4, goalRect.w + 8, goalRect.h + 8);
          ctx.strokeRect(goalRect.x - 4, goalRect.y - 4, goalRect.w + 8, goalRect.h + 8);
          ctx.restore();
        }

        drawArrowLine(ctx, originPx.x, originPx.y, endPx.x, endPx.y, {
          color: snapGoal || snapReceiverNum !== null ? '#FDE047' : '#FFFFFF',
          dashed: false,
          lineWidth: 3.4,
          headSize: 13,
        });
      }

      // 5. Away team (red)
      for (const aPos of renderStep.away) {
        if (courtView === 'half' && aPos.role === 'GK') continue;
        if (isOffCourtDummy(aPos)) continue;
        const pos = mapVerticalCoord(aPos.x, aPos.y, cssW, cssH, courtView);
        drawPlayerToken(
          ctx,
          pos.x,
          pos.y,
          aPos.number,
          activePlay.teamColors.away || '#BF1523',
          aPos.role === 'GK',
          false,
          false,
          pulse,
          playerBaseR
        );
      }

      // 6. Home team (purple)
      for (const hPos of renderStep.home) {
        if (courtView === 'goal' && hPos.role === 'GK') continue;
        const pos = mapVerticalCoord(hPos.x, hPos.y, cssW, cssH, courtView);

        const isSelected = selectedPlayer === hPos.number && !anim && !completedReward;
        const isSnapReceiver = snapReceiverNum === hPos.number;
        const isHintSource = Boolean(
          hintActive &&
            (activeHint?.playerNumber === hPos.number ||
              activeHint?.alternativePlayers?.includes(hPos.number))
        );
        const isHintReceiver = Boolean(
          hintActive && activeHint?.toPlayerNumber === hPos.number
        );
        const hasBall = activeHolderNumber === hPos.number && !anim;

        const highlighted =
          isSelected || isSnapReceiver || isHintSource || isHintReceiver;
        let highlightColor = '#FACC15';
        let highlightFill = 'rgba(250, 204, 21, 0.24)';

        if (isSelected) {
          highlightColor = '#38BDF8';
          highlightFill = 'rgba(56, 189, 248, 0.28)';
        } else if (isSnapReceiver) {
          highlightColor = '#4ADE80';
          highlightFill = 'rgba(74, 222, 128, 0.28)';
        }

        // Subtle white ring around current ball holder so player knows who can drag-pass
        if (hasBall && !highlighted && !completedReward) {
          ctx.save();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, playerBaseR + 4.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        drawPlayerToken(
          ctx,
          pos.x,
          pos.y,
          hPos.number,
          activePlay.teamColors.home || '#573E8C',
          hPos.role === 'GK',
          highlighted,
          false,
          pulse,
          playerBaseR,
          { highlightColor, highlightFill }
        );
      }

      // 7. Futsal ball
      const ballPos = mapVerticalCoord(
        renderStep.ball.x,
        renderStep.ball.y,
        cssW,
        cssH,
        courtView
      );
      drawFutsalBall(ctx, ballPos.x, ballPos.y, ballR);

      ctx.restore();
      rafId = window.requestAnimationFrame(drawFrame);
    };

    rafId = window.requestAnimationFrame(drawFrame);
    return () => {
      isDisposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [
    activePlay,
    boardState,
    selectedPlayer,
    hintUntil,
    activeHint,
    completedReward,
    activeHolderNumber,
    sizeVersion,
    dragRenderNonce,
  ]);

  // Automatically animates the remaining transitions of a play after the user completes
  // the opening (1st move + 1st pass), then shows the victory summary and rewards Fun.
  const runAutoCompletionSequence = useCallback(
    (
      playIdToFinish: TeamPlayId,
      fromTransitionIdx: number,
      startingBoard: PlayStep,
      hadMistakesFlag: boolean,
      existingReward: PlayCompletionRewardResult | null,
      mistakesCountSnapshot = mistakes
    ) => {
      if (!compiledMap) return;
      const finalSeq = compiledMap[playIdToFinish];
      if (!finalSeq) return;

      const finishNow = () => {
        setAutoPlayStepInfo(null);
        setIsAnimating(false);
        if (existingReward === null) {
          // Review replay after failing 3 mistakes: do not grant reward
          setReviewReplayDone(true);
          setFeedbackMsg({
            type: 'info',
            text: 'Repaso terminado. ¡Ahora inténtala desde el principio!',
          });
          return;
        }
        soundEngine.playCashReward();
        const baseName = finalSeq.play.metadata.name || currentFamily.title;
        const summary: PlayCompletionSummary = {
          playId: playIdToFinish,
          playName: sideLabel ? `${baseName} · ${sideLabel}` : baseName,
          variantLabel: getVariantShortLabel(playIdToFinish),
          stepsCount: finalSeq.totalInteractiveSteps,
          hadMistakes: hadMistakesFlag,
          mistakesCount: mistakesCountSnapshot,
        };
        setCompletedReward({ summary, reward: existingReward });
        setFeedbackMsg({
          type: 'success',
          text: '¡Jugada completada al completo!',
        });
      };

      const remaining = finalSeq.transitions.slice(fromTransitionIdx);
      if (remaining.length === 0) {
        finishNow();
        return;
      }

      const token = ++autoSeqTokenRef.current;
      const totalDisplaySteps = finalSeq.effectiveSteps.length;

      const playStepAt = (relIdx: number, currentSnapshot: PlayStep) => {
        if (autoSeqTokenRef.current !== token) return;
        if (relIdx >= remaining.length) {
          finishNow();
          return;
        }

        const tr = remaining[relIdx];
        const nextSnap = clonePlayStep(tr.toStep);
        const { w: cssW, h: cssH } = sizeRef.current;
        const cv = finalSeq.play.courtView;
        const fromPx = mapVerticalCoord(
          currentSnapshot.ball.x,
          currentSnapshot.ball.y,
          cssW,
          cssH,
          cv
        );
        const toPx = mapVerticalCoord(
          nextSnap.ball.x,
          nextSnap.ball.y,
          cssW,
          cssH,
          cv
        );
        const ballMoved = Math.hypot(toPx.x - fromPx.x, toPx.y - fromPx.y) > 12;

        setIsAnimating(true);
        setAutoPlayStepInfo({
          current: tr.toStepIndex + 1,
          total: totalDisplaySteps,
          note: tr.toStep.note?.trim() || undefined,
        });
        setFeedbackMsg({
          type: 'info',
          text:
            tr.toStep.note?.trim() ||
            `Completando jugada (paso ${tr.toStepIndex + 1}/${totalDisplaySteps})…`,
        });

        animRef.current = {
          from: clonePlayStep(currentSnapshot),
          to: nextSnap,
          startedAt: performance.now(),
          durationMs: 760,
          arrow: ballMoved
            ? {
                fromPx,
                toPx,
                dashed: tr.mainAction.kind === 'dribble',
                color: '#FDE047',
              }
            : undefined,
          onDone: () => {
            if (autoSeqTokenRef.current !== token) return;
            setBoardState(nextSnap);
            playStepAt(relIdx + 1, nextSnap);
          },
        };
      };

      playStepAt(0, startingBoard);
    },
    [compiledMap, currentFamily.title, mistakes, sideLabel]
  );

  // Execute a validated move or drag result with smooth animation
  const applyValidationResult = useCallback(
    (
      result: ReturnType<typeof evaluatePlayerMoveAction>,
      arrowMeta: {
        fromLogic: { x: number; y: number };
        toLogic: { x: number; y: number };
        dashed: boolean;
      }
    ) => {
      if (!boardState || !activePlay || !compiledMap) return;

      if (!result.matched) {
        soundEngine.playWrongBuzzer();
        const nextMistakes = mistakes + 1;
        setMistakes(nextMistakes);
        setIsErrorShaking(true);
        if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
        shakeTimerRef.current = window.setTimeout(() => {
          setIsErrorShaking(false);
        }, 460);
        errorFlashRef.current = {
          expiresAt: performance.now() + 480,
          arrow: arrowMeta,
        };

        if (nextMistakes >= MAX_MISTAKES_PER_PLAY) {
          window.setTimeout(() => soundEngine.playCoachWhistleAngry(), 180);
          setSelectedPlayer(null);
          setHintUntil(0);
          setFailedByMistakes(true);
          setReviewReplayDone(false);
          setFeedbackMsg({
            type: 'error',
            text: '¡3 errores! Toca repetir la jugada desde el inicio.',
          });
          return;
        }

        const left = MAX_MISTAKES_PER_PLAY - nextMistakes;
        setFeedbackMsg({
          type: 'error',
          text: `${
            result.errorReason || 'Movimiento incorrecto para este paso.'
          } (${left} ${left === 1 ? 'intento' : 'intentos'} restante${left === 1 ? '' : 's'})`,
        });
        return;
      }

      // Matched! Prepare target snapshot and smooth animation
      const { w: cssW, h: cssH } = sizeRef.current;
      const courtView = activePlay.courtView;

      let targetStep: PlayStep;
      if (result.animationTarget?.fullStep) {
        targetStep = clonePlayStep(result.animationTarget.fullStep);
      } else if (result.animationTarget?.singlePlayerMove) {
        const mv = result.animationTarget.singlePlayerMove;
        targetStep = clonePlayStep(boardState);
        const p = targetStep.home.find((hp) => hp.number === mv.playerNumber);
        if (p) {
          p.x = mv.to.x;
          p.y = mv.to.y;
        }
        if (mv.defenderUpdates && mv.defenderUpdates.length > 0) {
          for (const du of mv.defenderUpdates) {
            const def = targetStep.away.find((ap) => ap.number === du.number);
            if (def) {
              def.x = du.to.x;
              def.y = du.to.y;
            }
          }
        }
      } else {
        targetStep = clonePlayStep(boardState);
      }

      const fromPx = mapVerticalCoord(
        arrowMeta.fromLogic.x,
        arrowMeta.fromLogic.y,
        cssW,
        cssH,
        courtView
      );
      const toPx = mapVerticalCoord(
        arrowMeta.toLogic.x,
        arrowMeta.toLogic.y,
        cssW,
        cssH,
        courtView
      );

      if (result.playCompleted) {
        soundEngine.playCashReward();
      } else if (arrowMeta.dashed) {
        soundEngine.playUiClick();
      } else {
        soundEngine.playThrowFood();
      }

      setSelectedPlayer(null);
      setHintUntil(0);
      setCursors(result.nextCursors);
      setIsAnimating(true);

      const branchNote =
        variantMode === 'auto' &&
        result.nextCursors.length === 1 &&
        currentFamily.playIds.length > 1
          ? getVariantShortLabel(result.primaryPlayId)
          : '';

      if (branchNote && !result.playCompleted) {
        setFeedbackMsg({
          type: 'info',
          text: `¡Bien! Siguiendo ${branchNote}`,
        });
      } else if (!result.playCompleted) {
        setFeedbackMsg({
          type: 'success',
          text: arrowMeta.dashed
            ? '¡Buen movimiento! Ahora da el pase o mueve otra jugadora'
            : '¡Paso correcto!',
        });
      }

      const prevSnapshot = clonePlayStep(boardState);
      animRef.current = {
        from: prevSnapshot,
        to: targetStep,
        startedAt: performance.now(),
        durationMs: 520,
        arrow: {
          fromPx,
          toPx,
          dashed: arrowMeta.dashed,
          color: '#4ADE80',
        },
        onDone: () => {
          setBoardState(targetStep);
          setIsAnimating(false);

          if (result.playCompleted) {
            const finalSeq = compiledMap[result.primaryPlayId];
            const baseName = finalSeq?.play.metadata.name || currentFamily.title;
            const summary: PlayCompletionSummary = {
              playId: result.primaryPlayId,
              playName: sideLabel ? `${baseName} · ${sideLabel}` : baseName,
              variantLabel: getVariantShortLabel(result.primaryPlayId),
              stepsCount: finalSeq?.totalInteractiveSteps ?? totalSteps,
              hadMistakes: mistakes > 0,
              mistakesCount: mistakes,
            };
            const reward = onPlayCompleted(summary);
            setCompletedReward({ summary, reward });
            setFeedbackMsg({
              type: 'success',
              text: '¡Jugada completada al completo!',
            });
          }
        },
      };
    },
    [
      boardState,
      activePlay,
      compiledMap,
      variantMode,
      currentFamily,
      sideLabel,
      totalSteps,
      mistakes,
      onPlayCompleted,
    ]
  );

  // Hit-testing helpers in CSS pixels
  const getCanvasLocalCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const findNearestHomePlayer = useCallback(
    (
      px: number,
      py: number,
      maxRadiusPx: number,
      excludeNumber?: number
    ): PlayPlayerPos | null => {
      if (!boardState || !activePlay) return null;
      const { w: cssW, h: cssH } = sizeRef.current;
      let best: PlayPlayerPos | null = null;
      let bestDist = maxRadiusPx;
      for (const hp of boardState.home) {
        if (excludeNumber !== undefined && hp.number === excludeNumber) continue;
        if (activePlay.courtView === 'goal' && hp.role === 'GK') continue;
        const hpPx = mapVerticalCoord(
          hp.x,
          hp.y,
          cssW,
          cssH,
          activePlay.courtView
        );
        const d = Math.hypot(px - hpPx.x, py - hpPx.y);
        if (d <= bestDist) {
          bestDist = d;
          best = hp;
        }
      }
      return best;
    },
    [boardState, activePlay]
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      e.preventDefault();
      if (isAnimating || completedReward || failedByMistakes || !boardState || !activePlay) {
        return;
      }

      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unsupported
      }

      const pt = getCanvasLocalCoords(e);
      const { w: cssW, h: cssH } = sizeRef.current;
      const hitRadius = cssW < 500 ? 35 : 32;

      const hitP = findNearestHomePlayer(pt.x, pt.y, hitRadius);
      const ballPx = mapVerticalCoord(
        boardState.ball.x,
        boardState.ball.y,
        cssW,
        cssH,
        activePlay.courtView
      );
      const distBall = Math.hypot(pt.x - ballPx.x, pt.y - ballPx.y);
      const hitBallOrHolder =
        distBall <= hitRadius ||
        (hitP !== null && hitP.number === activeHolderNumber);

      gestureRef.current = {
        pointerId: e.pointerId,
        startPx: pt,
        currPx: pt,
        hitPlayer: hitP?.number ?? null,
        hitBallOrHolder,
        isDraggingBall: false,
      };
    },
    [
      isAnimating,
      completedReward,
      boardState,
      activePlay,
      findNearestHomePlayer,
      activeHolderNumber,
    ]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const g = gestureRef.current;
      if (!g || g.pointerId !== e.pointerId) return;
      e.preventDefault();

      const pt = getCanvasLocalCoords(e);
      g.currPx = pt;
      const moved = Math.hypot(pt.x - g.startPx.x, pt.y - g.startPx.y);

      if (!g.isDraggingBall && g.hitBallOrHolder && moved >= 13) {
        g.isDraggingBall = true;
        setSelectedPlayer(null);
        setDragRenderNonce((n) => n + 1);
      }
    },
    []
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const g = gestureRef.current;
      if (!g || g.pointerId !== e.pointerId) return;
      e.preventDefault();
      gestureRef.current = null;

      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }

      if (
        isAnimating ||
        completedReward ||
        failedByMistakes ||
        !boardState ||
        !activePlay ||
        !compiledMap ||
        cursors.length === 0
      ) {
        return;
      }

      const pt = getCanvasLocalCoords(e);
      const { w: cssW, h: cssH } = sizeRef.current;
      const courtView = activePlay.courtView;
      const strictMode = variantMode !== 'auto';

      // Case A: Drag gesture from ball / ball carrier -> Pass, Shoot, or Dribble drag
      if (g.isDraggingBall && activeHolderNumber !== null) {
        const holder = boardState.home.find(
          (p) => p.number === activeHolderNumber
        );
        const fromLogic = holder
          ? { x: holder.x, y: holder.y }
          : { x: boardState.ball.x, y: boardState.ball.y };

        const goalRect = getAttackingGoalRect(cssW, cssH, courtView);
        const hitGoal =
          goalRect !== null &&
          pt.x >= goalRect.x - 28 &&
          pt.x <= goalRect.x + goalRect.w + 28 &&
          pt.y >= goalRect.y - 28 &&
          pt.y <= goalRect.lineY + 28;

        if (hitGoal && goalRect) {
          const res = evaluateBallDragAction(
            compiledMap,
            cursors,
            currentFamily.playIds,
            strictMode,
            { kind: 'shoot', fromPlayer: activeHolderNumber },
            practiceMode
          );
          const goalLogic = unmapVerticalCoord(
            goalRect.cx,
            goalRect.cy,
            cssW,
            cssH,
            courtView
          );
          applyValidationResult(res, {
            fromLogic,
            toLogic: goalLogic,
            dashed: false,
          });
          return;
        }

        const receiver = findNearestHomePlayer(
          pt.x,
          pt.y,
          38,
          activeHolderNumber
        );
        if (receiver) {
          const res = evaluateBallDragAction(
            compiledMap,
            cursors,
            currentFamily.playIds,
            strictMode,
            {
              kind: 'pass',
              fromPlayer: activeHolderNumber,
              toPlayer: receiver.number,
            },
            practiceMode
          );
          applyValidationResult(res, {
            fromLogic,
            toLogic: { x: receiver.x, y: receiver.y },
            dashed: false,
          });
          return;
        }

        // Dropped on free court zone: check if it's a dribble step
        const distFromStart = Math.hypot(
          pt.x - g.startPx.x,
          pt.y - g.startPx.y
        );
        if (distFromStart >= 18) {
          const destLogic = unmapVerticalCoord(
            pt.x,
            pt.y,
            cssW,
            cssH,
            courtView
          );
          const res = evaluateBallDragAction(
            compiledMap,
            cursors,
            currentFamily.playIds,
            strictMode,
            {
              kind: 'dribble',
              fromPlayer: activeHolderNumber,
              dest: destLogic,
            },
            practiceMode
          );
          applyValidationResult(res, {
            fromLogic,
            toLogic: destLogic,
            dashed: false,
          });
        }
        return;
      }

      // Case B: Tap gesture -> 1) Select / switch / deselect player, or 2) Second tap on court to move
      const hitRadius = cssW < 500 ? 35 : 32;
      const tappedPlayer = findNearestHomePlayer(pt.x, pt.y, hitRadius);

      if (tappedPlayer) {
        soundEngine.playUiClick();
        setSelectedPlayer((prev) =>
          prev === tappedPlayer.number ? null : tappedPlayer.number
        );
        setFeedbackMsg(null);
        return;
      }

      if (selectedPlayer !== null) {
        const selPos = boardState.home.find((p) => p.number === selectedPlayer);
        if (!selPos) return;
        const selPx = mapVerticalCoord(
          selPos.x,
          selPos.y,
          cssW,
          cssH,
          courtView
        );
        if (Math.hypot(pt.x - selPx.x, pt.y - selPx.y) < 14) {
          setSelectedPlayer(null);
          return;
        }

        const destLogic = unmapVerticalCoord(pt.x, pt.y, cssW, cssH, courtView);
        const res = evaluatePlayerMoveAction(
          compiledMap,
          cursors,
          currentFamily.playIds,
          strictMode,
          selectedPlayer,
          destLogic,
          practiceMode
        );
        applyValidationResult(res, {
          fromLogic: { x: selPos.x, y: selPos.y },
          toLogic: destLogic,
          dashed: true,
        });
      }
    },
    [
      isAnimating,
      completedReward,
      failedByMistakes,
      boardState,
      activePlay,
      compiledMap,
      cursors,
      variantMode,
      practiceMode,
      activeHolderNumber,
      currentFamily,
      findNearestHomePlayer,
      selectedPlayer,
      applyValidationResult,
    ]
  );

  const handlePointerCancel = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (gestureRef.current?.pointerId === e.pointerId) {
        gestureRef.current = null;
      }
    },
    []
  );

  const reactionMood: MoodState = completedReward
    ? 'contento'
    : feedbackMsg?.type === 'error'
      ? 'enfadado'
      : mood === 'muerto'
        ? 'neutro'
        : mood;
  const portrait = sprites?.dataUrls[reactionMood];
  const reactionMeta = MOOD_META[reactionMood];
  const funInt = Math.ceil(fun);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#1F242D]/55 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="play-builder-title"
      onClick={onClose}
    >
      <div
        className="tactile-panel flex max-h-[96dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar (with clean collapsible Play Selector Dropdown) */}
        <div
          ref={playMenuRef}
          className="relative z-30 flex items-center justify-between gap-2 border-b border-[#1F242D]/10 bg-[#14532D] px-3 py-2 text-white sm:px-5 sm:py-2.5"
        >
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/15 sm:h-9 sm:w-9">
              <Gamepad2 className="h-4 w-4 text-[#FDE047] sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <h2
                  id="play-builder-title"
                  className="font-display shrink-0 text-sm font-bold sm:text-lg"
                >
                  Jugar
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiClick();
                    setVariantMenuOpen(false);
                    setPlayMenuOpen((v) => !v);
                  }}
                  aria-expanded={playMenuOpen}
                  aria-haspopup="menu"
                  title="Elegir otra jugada del equipo"
                  className="inline-flex min-w-0 max-w-full items-center gap-1 rounded-lg border border-[#FDE047]/80 bg-[#FACC15] px-2.5 py-0.5 font-display text-xs font-extrabold text-[#1F242D] shadow-sm transition-colors hover:bg-[#FDE047] sm:text-sm"
                >
                  <span className="truncate">{playHeadingLabel}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                      playMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-white/85 sm:text-xs">
                <span className="font-mono-num font-bold text-[#FDE047]">
                  Diversión {funInt}%
                </span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{currentFamily.category}</span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={handleSelectRandomPlay}
              className="flex h-8 items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-2.5 text-xs font-bold text-white hover:bg-white/20 sm:h-9 sm:px-3"
              title="Cambiar a otra jugada aleatoria"
              aria-label="Jugada aleatoria"
            >
              <Shuffle className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Aleatoria</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white hover:bg-white/20 sm:h-9 sm:w-9"
              aria-label="Cerrar minijuego Jugar"
            >
              <X className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
          </div>

          {playMenuOpen && (
            <div
              role="menu"
              aria-label="Seleccionar jugada"
              className="absolute top-full right-2.5 left-2.5 z-40 mt-1.5 max-h-[65dvh] overflow-y-auto rounded-2xl border-2 border-[#1F242D] bg-[#FAF6EE] p-2.5 text-[#1F242D] shadow-2xl sm:right-auto sm:left-5 sm:w-[460px] sm:p-3"
            >
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="font-display text-xs font-bold uppercase tracking-wide text-[#475060]">
                  Jugadas del equipo ({PLAY_FAMILIES.length})
                </span>
                <span className="text-[11px] font-medium text-[#5B6474]">
                  Toca para cambiar
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {PLAY_FAMILIES.map((fam) => {
                  const active = fam.key === currentFamily.key;
                  return (
                    <button
                      key={fam.key}
                      type="button"
                      role="menuitemradio"
                      aria-checked={active}
                      onClick={() => handleSelectFamily(fam.key)}
                      className={`flex flex-col items-start rounded-xl border px-2.5 py-2 text-left transition-colors ${
                        active
                          ? 'border-[#1F242D] bg-[#2B6CB0] text-white shadow-[0_2px_0_#1F242D]'
                          : 'border-[#1F242D]/15 bg-white text-[#1F242D] hover:bg-[#EFE7DA]'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-1">
                        <span className="truncate text-xs font-bold">
                          {fam.title}
                        </span>
                        {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                      </div>
                      <span
                        className={`mt-0.5 truncate text-[10px] ${
                          active ? 'text-white/80' : 'text-[#5B6474]'
                        }`}
                      >
                        {fam.category}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Main Content */}
        <div className="flex flex-1 flex-col overflow-y-auto md:flex-row">
          {/* Left / Main Interactive Tactical Board */}
          <div className="flex flex-1 flex-col bg-[#0B2E4A]/5 p-2 sm:p-4">
            <div
              className={`flex flex-col rounded-xl border-2 bg-[#0F3D62] ${
                isErrorShaking ? 'animate-coach-angry ' : ''
              }${
                feedbackMsg?.type === 'error'
                  ? 'border-[#EF4444]'
                  : 'border-[#1F242D]/20'
              }`}
            >
              {/* Single Clean Board Toolbar: Step + Lives | Side + Variant Menu + Hint + Reset */}
              <div className="relative z-20 flex flex-wrap items-center justify-between gap-1.5 rounded-t-[10px] border-b border-white/15 bg-[#0B2E4A] px-2.5 py-1.5 text-xs text-white sm:px-3 sm:py-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono-num rounded-md bg-white/12 px-2 py-0.5 text-[11px] font-bold text-[#FDE047]">
                    <span className="hidden sm:inline">
                      {autoPlayStepInfo ? 'Repaso ' : 'Paso '}
                    </span>
                    {autoPlayStepInfo
                      ? `${autoPlayStepInfo.current}/${autoPlayStepInfo.total}`
                      : `${currentStepNumber}/${totalSteps}`}
                  </span>
                  <div
                    className="flex items-center gap-0.5"
                    title={`Errores permitidos por jugada: ${mistakes} de ${MAX_MISTAKES_PER_PLAY}`}
                    aria-label={`Vidas restantes: ${MAX_MISTAKES_PER_PLAY - mistakes} de ${MAX_MISTAKES_PER_PLAY}`}
                  >
                    {[0, 1, 2].map((idx) => {
                      const alive = idx < MAX_MISTAKES_PER_PLAY - mistakes;
                      return (
                        <Heart
                          key={idx}
                          className={`h-3.5 w-3.5 transition-colors ${
                            alive
                              ? 'fill-[#F87171] text-[#FCA5A5]'
                              : 'fill-transparent text-white/25'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-1 sm:gap-1.5">
                  {currentFamily.supportsMirror && (
                    <div
                      className="inline-flex overflow-hidden rounded-lg border border-white/20 bg-white/10"
                      role="group"
                      aria-label="Lado de ejecución"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playUiClick();
                          setFlankSide('left');
                        }}
                        className={`px-2 py-1 text-[10px] font-bold transition-colors ${
                          flankSide === 'left'
                            ? 'bg-[#38BDF8] text-[#0F172A]'
                            : 'text-white/85 hover:bg-white/15'
                        }`}
                        title="Ejecutar desde el lado izquierdo"
                      >
                        ← Izq
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playUiClick();
                          setFlankSide('right');
                        }}
                        className={`border-l border-white/15 px-2 py-1 text-[10px] font-bold transition-colors ${
                          flankSide === 'right'
                            ? 'bg-[#38BDF8] text-[#0F172A]'
                            : 'text-white/85 hover:bg-white/15'
                        }`}
                        title="Ejecutar desde el lado derecho"
                      >
                        Der →
                      </button>
                    </div>
                  )}

                  {currentFamily.playIds.length > 1 && (
                    <div ref={variantMenuRef} className="relative">
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playUiClick();
                          setPlayMenuOpen(false);
                          setVariantMenuOpen((v) => !v);
                        }}
                        aria-expanded={variantMenuOpen}
                        aria-haspopup="menu"
                        className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[11px] font-bold transition-colors ${
                          variantMode === 'auto'
                            ? 'border-white/20 bg-white/10 text-white hover:bg-white/20'
                            : 'border-[#4ADE80]/60 bg-[#4ADE80]/20 text-[#86EFAC]'
                        }`}
                        title="Elegir variante específica o practicar todas"
                      >
                        <span className="max-w-[82px] truncate">
                          {variantMode === 'auto'
                            ? `Var. (${currentFamily.playIds.length})`
                            : (getVariantShortLabel(variantMode) || variantMode).split(' · ')[0]}
                        </span>
                        <ChevronDown
                          className={`h-3 w-3 shrink-0 transition-transform ${
                            variantMenuOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {variantMenuOpen && (
                        <div
                          role="menu"
                          aria-label="Variantes de la jugada"
                          className="absolute top-full right-0 z-40 mt-1 w-52 rounded-xl border border-[#1F242D]/30 bg-[#0B2E4A] p-1.5 text-white shadow-xl"
                        >
                          <button
                            type="button"
                            role="menuitemradio"
                            aria-checked={variantMode === 'auto'}
                            onClick={() => {
                              soundEngine.playUiClick();
                              setVariantMode('auto');
                              setVariantMenuOpen(false);
                            }}
                            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[11px] font-bold transition-colors ${
                              variantMode === 'auto'
                                ? 'bg-[#FDE047] text-[#1F242D]'
                                : 'text-white/90 hover:bg-white/10'
                            }`}
                          >
                            <span>Todas ({currentFamily.playIds.length} var.)</span>
                            {variantMode === 'auto' && <Check className="h-3.5 w-3.5" />}
                          </button>
                          <div className="my-1 border-t border-white/10" />
                          {currentFamily.playIds.map((vid) => {
                            const active = variantMode === vid;
                            const inAuto =
                              variantMode === 'auto' &&
                              cursors.length === 1 &&
                              cursors[0].playId === vid;
                            return (
                              <button
                                key={vid}
                                type="button"
                                role="menuitemradio"
                                aria-checked={active}
                                onClick={() => {
                                  soundEngine.playUiClick();
                                  setVariantMode(vid);
                                  setVariantMenuOpen(false);
                                }}
                                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[11px] font-semibold transition-colors ${
                                  active
                                    ? 'bg-[#4ADE80] font-bold text-[#14532D]'
                                    : inAuto
                                      ? 'bg-[#FDE047]/15 text-[#FDE047] hover:bg-white/10'
                                      : 'text-white/85 hover:bg-white/10'
                                }`}
                              >
                                <span className="truncate">
                                  {getVariantShortLabel(vid) || vid}
                                </span>
                                {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={
                      Boolean(completedReward) ||
                      Boolean(autoPlayStepInfo) ||
                      failedByMistakes ||
                      !activeHint
                    }
                    onClick={handleTriggerHint}
                    className="tactile-btn inline-flex h-7 items-center gap-1 rounded-lg border border-[#FACC15]/50 bg-[#FACC15]/15 px-2 text-[11px] font-bold text-[#FDE047] hover:bg-[#FACC15]/25 disabled:opacity-45 sm:h-8 sm:px-2.5 sm:text-xs"
                    title="Ilumina qué jugadora o zona toca mover"
                  >
                    <Lightbulb className="h-3.5 w-3.5" />
                    <span>Pista</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUiClick();
                      resetCurrentPlay(currentFamily, variantMode);
                    }}
                    className="tactile-btn inline-flex h-7 items-center justify-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2 text-[11px] font-bold text-white hover:bg-white/20 sm:h-8 sm:px-2.5 sm:text-xs"
                    title="Reiniciar la jugada desde el principio"
                    aria-label="Reiniciar jugada"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span className="hidden md:inline">Reiniciar</span>
                  </button>
                </div>
              </div>

              {/* Interactive Vertical Futsal Canvas */}
              <div
                ref={containerRef}
                className="relative h-[380px] w-full shrink-0 select-none overflow-hidden sm:h-[440px] md:h-[480px]"
              >
                {loadError ? (
                  <div className="flex h-full items-center justify-center p-4 text-center text-xs font-medium text-[#FCA5A5]">
                    {loadError}
                  </div>
                ) : !activePlay || !boardState ? (
                  <div className="flex h-full items-center justify-center text-xs font-medium text-white/80">
                    Cargando jugadas del equipo…
                  </div>
                ) : (
                  <canvas
                    ref={canvasRef}
                    style={{ touchAction: 'none' }}
                    className="block h-full w-full touch-none select-none"
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerCancel}
                    aria-label={`Pista interactiva para construir ${currentFamily.title}`}
                  />
                )}

                {/* 3-Mistake Failure Overlay */}
                {failedByMistakes && !autoPlayStepInfo && !completedReward && (
                  <div className="absolute inset-0 flex items-center justify-center bg-[#450A0A]/75 p-4 backdrop-blur-[2px]">
                    <div className="tactile-panel w-full max-w-xs rounded-2xl border-2 border-[#DC2626] p-4 text-center sm:p-5">
                      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#1F242D] bg-[#FEE2E2] shadow-[0_3px_0_#1F242D]">
                        <AlertCircle className="h-6 w-6 text-[#DC2626]" />
                      </div>
                      <h3 className="mt-3 font-display text-lg font-bold text-[#1F242D]">
                        {reviewReplayDone
                          ? '¿Lista para intentarlo?'
                          : '¡3 errores en esta jugada!'}
                      </h3>
                      <p className="mt-1 text-xs text-[#475060]">
                        {reviewReplayDone
                          ? 'Ya has visto el repaso completo de la jugada. Inténtala de nuevo desde el inicio.'
                          : 'Se acabaron los 3 intentos para esta jugada. Puedes reintentarla o ver cómo se ejecuta.'}
                      </p>

                      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playUiClick();
                            const seq = compiledMap?.[activePlayId];
                            if (!seq) return;
                            const startSnap = clonePlayStep(seq.effectiveSteps[0]);
                            setBoardState(startSnap);
                            setReviewReplayDone(false);
                            runAutoCompletionSequence(
                              activePlayId,
                              0,
                              startSnap,
                              true,
                              null
                            );
                          }}
                          className="tactile-btn inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-[#1F242D] bg-white px-3 py-2 text-xs font-bold text-[#1F242D] hover:bg-[#F5EFE6]"
                        >
                          <Play className="h-3.5 w-3.5" />
                          Ver repaso
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playUiClick();
                            resetCurrentPlay(currentFamily, variantMode);
                          }}
                          className="tactile-btn inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-[#1F242D] bg-[#E85D3F] px-3 py-2 text-xs font-bold text-white shadow-[0_2px_0_#1F242D] hover:bg-[#D94E30]"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Reintentar
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Victory Overlay inside the board once play completes */}
                {completedReward && (
                  <div className="absolute inset-0 flex items-center justify-center bg-[#0B2E4A]/72 p-4 backdrop-blur-[2px]">
                    <div className="tactile-panel w-full max-w-xs rounded-2xl p-4 text-center sm:p-5">
                      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#1F242D] bg-[#FACC15] shadow-[0_3px_0_#1F242D]">
                        <Trophy className="h-6 w-6 text-[#1F242D]" />
                      </div>
                      <h3 className="mt-3 font-display text-lg font-bold text-[#1F242D]">
                        ¡Jugada clavada!
                      </h3>
                      <p className="mt-0.5 text-xs font-semibold text-[#475060]">
                        {completedReward.summary.playName}
                        {completedReward.summary.variantLabel
                          ? ` · ${completedReward.summary.variantLabel}`
                          : ''}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs font-bold">
                        <span className="rounded-lg border border-[#E85D3F]/30 bg-[#FFF6F2] px-2.5 py-1 text-[#C2410C]">
                          {completedReward.reward.funGain > 0
                            ? `+${completedReward.reward.funGain}% Diversión`
                            : 'Diversión 100%'}
                        </span>
                        <span className="rounded-lg border border-[#2B6CB0]/30 bg-[#EFF6FF] px-2.5 py-1 text-[#1D4ED8]">
                          +{completedReward.reward.xpEarned} XP
                        </span>
                        <span className="rounded-lg border border-[#1E9E63]/30 bg-[#ECFDF5] px-2.5 py-1 text-[#15803D]">
                          +{completedReward.reward.earnedMoney} €
                        </span>
                      </div>

                      {currentFamily.playIds.length > 1 && compiledMap && (
                        <div className="mt-3 border-t border-[#1F242D]/10 pt-2.5">
                          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#5B6474]">
                            Ver variantes animadas
                          </p>
                          <div className="flex flex-wrap justify-center gap-1">
                            {currentFamily.playIds.map((vid) => {
                              const activeV =
                                completedReward.summary.playId === vid;
                              return (
                                <button
                                  key={vid}
                                  type="button"
                                  onClick={() => {
                                    const seq = compiledMap[vid];
                                    if (!seq) return;
                                    soundEngine.playUiClick();
                                    const preservedReward = completedReward.reward;
                                    setCompletedReward(null);
                                    const startSnap = clonePlayStep(
                                      seq.effectiveSteps[0]
                                    );
                                    setBoardState(startSnap);
                                    runAutoCompletionSequence(
                                      vid,
                                      0,
                                      startSnap,
                                      mistakes > 0,
                                      preservedReward
                                    );
                                  }}
                                  className={`rounded-md border px-2 py-0.5 text-[10px] font-bold transition-colors ${
                                    activeV
                                      ? 'border-[#1F242D] bg-[#FACC15] text-[#1F242D]'
                                      : 'border-[#1F242D]/20 bg-[#F8F4EC] text-[#1F242D] hover:bg-[#EFE7DA]'
                                  }`}
                                >
                                  {getVariantShortLabel(vid) || vid}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <div className="mt-4 flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playUiClick();
                            resetCurrentPlay(currentFamily, variantMode);
                          }}
                          className="tactile-btn flex-1 rounded-xl border-2 border-[#1F242D] bg-white px-3 py-2 text-xs font-bold text-[#1F242D] hover:bg-[#F5EFE6]"
                        >
                          Repetir
                        </button>
                        <button
                          type="button"
                          onClick={handleSelectRandomPlay}
                          className="tactile-btn flex-1 rounded-xl border-2 border-[#1F242D] bg-[#1E9E63] px-3 py-2 text-xs font-bold text-white shadow-[0_2px_0_#1F242D] hover:bg-[#178854]"
                        >
                          Otra jugada
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Board Footer Gesture Guide / Feedback */}
              <div
                className={`flex items-center justify-between gap-2 rounded-b-[10px] border-t px-3 py-2 text-xs font-semibold ${
                  feedbackMsg?.type === 'error'
                    ? 'border-[#DC2626]/40 bg-[#991B1B] text-white'
                    : feedbackMsg?.type === 'success'
                      ? 'border-[#1E9E63]/40 bg-[#14532D] text-[#ECFDF5]'
                      : 'border-white/15 bg-[#0B2E4A] text-white/90'
                }`}
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  {feedbackMsg?.type === 'error' ? (
                    <AlertCircle className="h-4 w-4 shrink-0 text-[#FCA5A5]" />
                  ) : feedbackMsg?.type === 'success' ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4ADE80]" />
                  ) : (
                    <Sparkles className="h-4 w-4 shrink-0 text-[#FDE047]" />
                  )}
                  <span className="truncate">
                    {feedbackMsg ? feedbackMsg.text : currentGestureHintText}
                  </span>
                </div>
                {selectedPlayer !== null && !completedReward && (
                  <span className="shrink-0 rounded bg-[#38BDF8]/25 px-1.5 py-0.5 text-[11px] font-bold text-[#7DD3FC]">
                    J{selectedPlayer} selecc.
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Coach Monitor + Controls Guide */}
          <aside className="flex shrink-0 flex-col justify-between gap-3 border-t border-[#1F242D]/10 bg-[#FAF6EE] p-3.5 md:w-72 md:border-t-0 md:border-l md:p-4">
            <div className="space-y-3">
              {/* Coach Reaction Strip */}
              <div
                className={`flex items-center gap-3 rounded-xl border border-[#1F242D]/12 px-3 py-2.5 transition-colors ${
                  feedbackMsg?.type === 'error'
                    ? 'bg-[#FEE2E2]'
                    : completedReward || feedbackMsg?.type === 'success'
                      ? 'bg-[#DCFCE7]'
                      : 'bg-[#E9F2FA]'
                }`}
              >
                <div className="relative flex h-14 w-14 shrink-0 flex-col items-center justify-end overflow-hidden rounded-xl border border-[#1F242D]/20 bg-[#F5F2EB]">
                  <div
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-[44%] bg-[#1E6FA8]"
                    aria-hidden="true"
                  />
                  {portrait ? (
                    <img
                      src={portrait}
                      alt={`Entrenagochy ${reactionMeta.label}`}
                      referrerPolicy="no-referrer"
                      className="relative z-10 mb-0.5 h-12 w-12 object-contain"
                    />
                  ) : (
                    <Gamepad2 className="relative z-10 mb-2 h-6 w-6 text-[#1F242D]" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold leading-snug text-[#1F242D]">
                    {completedReward
                      ? '“¡Pizarra ejecutada de diez! Qué diversión.”'
                      : feedbackMsg?.type === 'error'
                        ? '“¡Ojo! Repasa la jugada y prueba ese paso.”'
                        : '“Construye la jugada paso a paso sobre la pista.”'}
                  </div>
                  <div className="mt-0.5 text-[11px] font-semibold text-[#475060]">
                    Diversión:{' '}
                    <span className="font-mono-num text-[#15803D]">
                      {funInt}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Compact Touch Controls Legend */}
              <div className="rounded-xl border border-[#1F242D]/12 bg-white p-3 text-xs">
                <h3 className="font-display text-xs font-bold uppercase tracking-wide text-[#1F242D]">
                  Cómo jugar
                </h3>
                <ul className="mt-2 space-y-2 text-[11px] leading-snug text-[#475060]">
                  <li className="flex items-start gap-2">
                    <span className="mt-0.5 inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-[#38BDF8]" />
                    <span>
                      <strong className="text-[#1F242D]">Sin balón (2 toques):</strong>{' '}
                      toca una jugadora para seleccionarla y toca la zona destino (flecha discontinua).
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-0.5 inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-[#FACC15]" />
                    <span>
                      <strong className="text-[#1F242D]">Pase o tiro (arrastre):</strong>{' '}
                      pulsa en el balón/poseedora y arrastra hacia una compañera o portería (flecha continua).
                    </span>
                  </li>
                </ul>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="tactile-btn hidden min-h-[42px] w-full items-center justify-center rounded-xl border border-[#1F242D]/20 bg-white px-4 py-2 text-xs font-bold text-[#1F242D] hover:bg-[#F5EFE6] md:inline-flex"
            >
              Volver con el míster
            </button>
          </aside>
        </div>
      </div>
    </div>
  );
};

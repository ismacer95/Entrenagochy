import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Coins,
  Flame,
  Shuffle,
  X,
  XCircle,
} from 'lucide-react';
import { MOOD_META } from '../game/constants';
import {
  FUTSAL_QUESTIONS,
  TEAM_PLAY_QUESTIONS,
  WRONG_ANSWER_SHOUTS,
} from '../game/futsalQuestions';
import {
  getCachedTeamPlays,
  loadAllTeamPlays,
  TeamPlayData,
} from '../game/teamPlays';
import { FutsalQuestion, MoodState, SpriteSet, TeamPlayId } from '../game/types';
import { TacticalBoardPreview } from './TacticalBoardPreview';

interface FutsalQuizModalProps {
  money: number;
  streak: number;
  mood: MoodState;
  sprites: SpriteSet | null;
  onCorrectAnswer: (question: FutsalQuestion) => void;
  onWrongAnswer: (shout: string) => void;
  onClose: () => void;
}

const QUIZ_DECK_STORAGE_KEY = 'entrenagochy_quiz_deck_v2';

const ALL_QUESTIONS: FutsalQuestion[] = [
  ...TEAM_PLAY_QUESTIONS,
  ...FUTSAL_QUESTIONS,
];

const ALL_QUESTIONS_BY_ID: Record<string, FutsalQuestion> = Object.fromEntries(
  ALL_QUESTIONS.map((q) => [q.id, q])
);

const ALL_QUESTION_IDS: string[] = ALL_QUESTIONS.map((q) => q.id);

function fisherYates<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Interleaves shuffled Team questions (plays + custom concepts) and General Futsal / Rules
 * questions with jitter so the player always experiences a rich, truly random mix without
 * long streaks of only one pool, and never gets a repeat until every question has appeared.
 */
function buildBalancedShuffledDeck(): string[] {
  const teamIds = fisherYates(TEAM_PLAY_QUESTIONS.map((q) => q.id));
  const generalIds = fisherYates(FUTSAL_QUESTIONS.map((q) => q.id));

  const merged: string[] = [];
  let ti = 0;
  let gi = 0;
  let pickTeamNext = Math.random() < 0.55;

  while (ti < teamIds.length || gi < generalIds.length) {
    if (ti < teamIds.length && (gi >= generalIds.length || pickTeamNext)) {
      merged.push(teamIds[ti++]);
    } else if (gi < generalIds.length) {
      merged.push(generalIds[gi++]);
    }
    // Slight random flip so cadence feels organic rather than rigidly alternating
    pickTeamNext = Math.random() < 0.5 ? !pickTeamNext : Math.random() < 0.5;
  }

  return merged;
}

interface PersistedQuizDeck {
  queue: string[];
  knownIds: string[];
}

function loadOrInitQuizQueue(): string[] {
  const validSet = new Set(ALL_QUESTION_IDS);
  try {
    const raw = window.localStorage.getItem(QUIZ_DECK_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedQuizDeck>;
      const prevQueue = Array.isArray(parsed.queue)
        ? parsed.queue.filter((id): id is string => typeof id === 'string' && validSet.has(id))
        : [];
      const knownSet = new Set(
        Array.isArray(parsed.knownIds)
          ? parsed.knownIds.filter((id): id is string => typeof id === 'string')
          : []
      );

      // Any newly added questions that weren't in the bank before get shuffled near the front!
      const newlyAdded = fisherYates(
        ALL_QUESTION_IDS.filter((id) => !knownSet.has(id) && !prevQueue.includes(id))
      );

      if (prevQueue.length > 0 || newlyAdded.length > 0) {
        let nextQueue: string[];
        if (newlyAdded.length > 0) {
          // Mix newly added questions randomly into the first ~12 slots so they appear soon
          const headCount = Math.min(prevQueue.length, Math.max(6, newlyAdded.length));
          const frontMix = fisherYates([...newlyAdded, ...prevQueue.slice(0, headCount)]);
          nextQueue = [...frontMix, ...prevQueue.slice(headCount)];
        } else {
          nextQueue = prevQueue;
        }
        saveQuizQueue(nextQueue);
        return nextQueue;
      }
    }
  } catch {
    // Fallback to fresh balanced shuffle
  }

  const fresh = buildBalancedShuffledDeck();
  saveQuizQueue(fresh);
  return fresh;
}

function saveQuizQueue(queue: string[]): void {
  try {
    const payload: PersistedQuizDeck = {
      queue,
      knownIds: ALL_QUESTION_IDS,
    };
    window.localStorage.setItem(QUIZ_DECK_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage errors in sandboxed iframes
  }
}

function getCorrectIndices(question: FutsalQuestion): number[] {
  if (question.correctIndices && question.correctIndices.length > 0) {
    return Array.from(new Set(question.correctIndices)).sort((a, b) => a - b);
  }
  if (typeof question.correctIndex === 'number') {
    return [question.correctIndex];
  }
  return [];
}

function sameSelection(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  const sa = [...a].sort((x, y) => x - y);
  const sb = [...b].sort((x, y) => x - y);
  return sa.every((val, i) => val === sb[i]);
}

export const FutsalQuizModal: React.FC<FutsalQuizModalProps> = ({
  money,
  streak,
  mood,
  sprites,
  onCorrectAnswer,
  onWrongAnswer,
  onClose,
}) => {
  const [queue, setQueue] = useState<string[]>(() => loadOrInitQuizQueue());
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [answered, setAnswered] = useState<boolean>(false);
  const [lastShout, setLastShout] = useState<string>('');
  const [reactionTick, setReactionTick] = useState<number>(0);

  const [teamPlays, setTeamPlays] = useState<Record<TeamPlayId, TeamPlayData> | null>(
    () => getCachedTeamPlays()
  );
  const [playsError, setPlaysError] = useState<string>('');

  useEffect(() => {
    if (teamPlays) return;
    let active = true;
    loadAllTeamPlays()
      .then((data) => {
        if (active) setTeamPlays(data);
      })
      .catch(() => {
        if (active) setPlaysError('No se pudieron cargar las jugadas de la pizarra.');
      });
    return () => {
      active = false;
    };
  }, [teamPlays]);

  const currentQuestion = useMemo(() => {
    const id = queue[0];
    return (id && ALL_QUESTIONS_BY_ID[id]) || ALL_QUESTIONS[0];
  }, [queue]);

  const remainingCount = queue.length;
  const answeredInCycle = Math.max(0, ALL_QUESTIONS.length - remainingCount);

  const correctIndices = useMemo(
    () => getCorrectIndices(currentQuestion),
    [currentQuestion]
  );
  const isMultiSelect = correctIndices.length > 1;
  const isCorrect =
    answered && sameSelection(selectedIndices, correctIndices);

  // Persist removal of the answered question immediately so closing & reopening never repeats it
  const persistConsumedFront = useCallback(() => {
    const rest = queue.slice(1);
    const nextToStore = rest.length > 0 ? rest : buildBalancedShuffledDeck();
    saveQuizQueue(nextToStore);
  }, [queue]);

  const evaluateSelection = useCallback(
    (chosen: number[]) => {
      setAnswered(true);
      setReactionTick((t) => t + 1);
      persistConsumedFront();
      if (sameSelection(chosen, correctIndices)) {
        setLastShout(
          currentQuestion.tacticalVisual
            ? '¡Jugada clavada en la pizarra! Toma tu prima.'
            : '¡Bien leído en el 40×20! Toma tu prima.'
        );
        onCorrectAnswer(currentQuestion);
      } else {
        const shout =
          WRONG_ANSWER_SHOUTS[
            Math.floor(Math.random() * WRONG_ANSWER_SHOUTS.length)
          ];
        setLastShout(shout);
        onWrongAnswer(shout);
      }
    },
    [
      correctIndices,
      currentQuestion,
      onCorrectAnswer,
      onWrongAnswer,
      persistConsumedFront,
    ]
  );

  const handleOptionClick = useCallback(
    (optionIndex: number) => {
      if (answered) return;
      if (isMultiSelect) {
        setSelectedIndices((prev) =>
          prev.includes(optionIndex)
            ? prev.filter((i) => i !== optionIndex)
            : [...prev, optionIndex]
        );
      } else {
        const nextSelection = [optionIndex];
        setSelectedIndices(nextSelection);
        evaluateSelection(nextSelection);
      }
    },
    [answered, isMultiSelect, evaluateSelection]
  );

  const handleConfirmMulti = useCallback(() => {
    if (answered || !isMultiSelect || selectedIndices.length === 0) return;
    evaluateSelection(selectedIndices);
  }, [answered, isMultiSelect, selectedIndices, evaluateSelection]);

  const handleNext = useCallback(() => {
    setSelectedIndices([]);
    setAnswered(false);
    setLastShout('');
    setQueue((prev) => {
      const rest = prev.slice(1);
      const nextQueue = rest.length > 0 ? rest : buildBalancedShuffledDeck();
      saveQuizQueue(nextQueue);
      return nextQueue;
    });
  }, []);

  const handleReshuffle = useCallback(() => {
    setSelectedIndices([]);
    setAnswered(false);
    setLastShout('');
    setQueue((prev) => {
      // Shuffle remaining unasked pool (or full deck if almost empty) and ensure question changes
      const basePool = prev.length > 2 ? prev : buildBalancedShuffledDeck();
      let shuffled = fisherYates(basePool);
      if (shuffled[0] === prev[0] && shuffled.length > 1) {
        const swapIdx = 1 + Math.floor(Math.random() * (shuffled.length - 1));
        [shuffled[0], shuffled[swapIdx]] = [shuffled[swapIdx], shuffled[0]];
      }
      saveQuizQueue(shuffled);
      return shuffled;
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (answered && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        handleNext();
        return;
      }
      if (!answered) {
        if (isMultiSelect && e.key === 'Enter' && selectedIndices.length > 0) {
          e.preventDefault();
          handleConfirmMulti();
          return;
        }
        const num = Number(e.key);
        if (num >= 1 && num <= 4) {
          e.preventDefault();
          handleOptionClick(num - 1);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    answered,
    isMultiSelect,
    selectedIndices.length,
    handleNext,
    handleConfirmMulti,
    handleOptionClick,
  ]);

  // Live coach reaction state inside the mini coach monitor
  const reactionMood: MoodState = answered
    ? isCorrect
      ? 'contento'
      : 'muy_enfadado'
    : mood === 'muerto'
      ? 'neutro'
      : mood;
  const portrait = sprites?.dataUrls[reactionMood];
  const reactionMeta = MOOD_META[reactionMood];

  const coachAnimClass = answered
    ? isCorrect
      ? 'animate-coach-happy'
      : 'animate-coach-angry'
    : 'animate-coach-idle';

  const coachSpeech = answered
    ? lastShout
    : isMultiSelect
      ? 'Ojo: aquí hay varias salidas buenas, márcalas todas…'
      : currentQuestion.tacticalVisual
        ? 'Mira bien nuestra pizarra y dime qué toca…'
        : 'A ver si te sabes esta jugada, míster…';

  const activePlay =
    currentQuestion.tacticalVisual && teamPlays
      ? teamPlays[currentQuestion.tacticalVisual.playId]
      : null;
  const hasTacticalBoard = Boolean(currentQuestion.tacticalVisual);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#1F242D]/55 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="futsal-quiz-title"
      onClick={onClose}
    >
      <div
        className={`tactile-panel flex max-h-[95dvh] w-full flex-col overflow-hidden rounded-2xl ${
          hasTacticalBoard ? 'max-w-5xl' : 'max-w-3xl'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-3 border-b border-[#1F242D]/10 bg-[#14532D] px-4 py-3 text-white sm:px-5">
          <div className="min-w-0">
            <h2
              id="futsal-quiz-title"
              className="font-display truncate text-base font-bold sm:text-xl"
            >
              Pizarra Táctica de Fútbol Sala
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-white/80">
              <span className="font-mono-num font-bold text-[#FDE047]">
                Caja: {money} €
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">
                Racha: {streak} {streak >= 3 ? '(+3 € extra)' : ''}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num text-white/80">
                Sin repetir: {answeredInCycle + 1}/{ALL_QUESTIONS.length}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={handleReshuffle}
              className="flex h-10 items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-2.5 text-xs font-bold text-white hover:bg-white/20 sm:px-3"
              title="Aleatorizar el orden de las preguntas pendientes"
              aria-label="Aleatorizar preguntas"
            >
              <Shuffle className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Mezclar</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white hover:bg-white/20"
              aria-label="Cerrar preguntas de fútbol sala"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="flex flex-1 flex-col overflow-y-auto md:flex-row">
          {hasTacticalBoard ? (
            /* LARGE Vertical Tactical Board Stage (Primary Focal Anchor) */
            <div className="w-full shrink-0 border-b border-[#1F242D]/10 bg-[#0B2E4A]/5 p-3 sm:p-4 md:w-[390px] md:border-r md:border-b-0 lg:w-[440px]">
              {activePlay && currentQuestion.tacticalVisual ? (
                <TacticalBoardPreview
                  play={activePlay}
                  allPlays={teamPlays}
                  config={currentQuestion.tacticalVisual}
                  answered={answered}
                />
              ) : playsError ? (
                <div className="flex h-[380px] items-center justify-center rounded-xl border border-[#DC2626]/30 bg-[#FEF2F2] p-4 text-center text-xs text-[#991B1B]">
                  {playsError}
                </div>
              ) : (
                <div className="flex h-[380px] items-center justify-center rounded-xl border border-[#1F242D]/15 bg-[#14588A]/10 text-xs font-medium text-[#475060]">
                  Cargando pizarra táctica del equipo…
                </div>
              )}
            </div>
          ) : (
            /* Classic Left Mini Coach Reaction Window for General Questions */
            <aside
              className={`flex shrink-0 flex-row items-center gap-3 border-b border-[#1F242D]/10 px-4 py-3 transition-colors md:w-52 md:flex-col md:justify-center md:border-r md:border-b-0 md:px-4 md:py-5 ${
                answered && !isCorrect
                  ? 'bg-[#FEE2E2]'
                  : answered && isCorrect
                    ? 'bg-[#DCFCE7]'
                    : 'bg-[#E9F2FA]'
              }`}
            >
              <div className="relative flex h-24 w-24 shrink-0 flex-col items-center justify-end overflow-hidden rounded-2xl border-2 border-[#1F242D]/20 bg-[#F5F2EB] shadow-inner md:h-36 md:w-40">
                <div
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-[48%] bg-[#1E6FA8]"
                  aria-hidden="true"
                />
                <div
                  className="pointer-events-none absolute inset-x-0 top-[52%] h-[2px] bg-white/85"
                  aria-hidden="true"
                />
                <div
                  className="pointer-events-none absolute top-[52%] left-1/2 h-8 w-20 -translate-x-1/2 rounded-b-full border-2 border-t-0 border-white/75"
                  aria-hidden="true"
                />
                <div
                  className="pointer-events-none absolute bottom-2.5 h-2.5 w-14 rounded-full bg-[#0F2A44]/30"
                  aria-hidden="true"
                />
                <div
                  key={`${reactionMood}-${reactionTick}`}
                  className={`relative z-10 mb-2.5 flex items-center justify-center ${coachAnimClass}`}
                >
                  {portrait ? (
                    <img
                      src={portrait}
                      alt={`Entrenagochy ${reactionMeta.label}`}
                      referrerPolicy="no-referrer"
                      className="h-18 w-18 object-contain drop-shadow-sm md:h-26 md:w-26"
                    />
                  ) : (
                    <Coins className="h-10 w-10 text-[#1F242D]" />
                  )}
                </div>
              </div>

              <div className="flex min-w-0 flex-1 flex-col md:w-full md:flex-none md:items-center md:text-center">
                <div
                  className={`rounded-xl border px-3 py-2 text-xs font-bold leading-snug ${
                    answered && !isCorrect
                      ? 'border-[#DC2626]/40 bg-white text-[#991B1B]'
                      : answered && isCorrect
                        ? 'border-[#1E9E63]/40 bg-white text-[#065F46]'
                        : 'border-[#1F242D]/15 bg-white text-[#1F242D]'
                  }`}
                >
                  “{coachSpeech}”
                </div>
                <div className="mt-1.5 text-[11px] font-semibold text-[#475060]">
                  Míster:{' '}
                  <span style={{ color: reactionMeta.color }}>
                    {reactionMeta.label}
                  </span>
                </div>
              </div>
            </aside>
          )}

          {/* Right Column: Compact Coach Strip (when board is shown) + Question & Options */}
          <div className="flex flex-1 flex-col justify-between px-4 py-3.5 sm:px-6 sm:py-5">
            <div>
              {hasTacticalBoard && (
                <div
                  className={`mb-3.5 flex items-center gap-3 rounded-xl border border-[#1F242D]/12 px-3 py-2.5 transition-colors ${
                    answered && !isCorrect
                      ? 'bg-[#FEE2E2]'
                      : answered && isCorrect
                        ? 'bg-[#DCFCE7]'
                        : 'bg-[#E9F2FA]'
                  }`}
                >
                  <div className="relative flex h-14 w-14 shrink-0 flex-col items-center justify-end overflow-hidden rounded-xl border border-[#1F242D]/20 bg-[#F5F2EB]">
                    <div
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-[44%] bg-[#1E6FA8]"
                      aria-hidden="true"
                    />
                    <div
                      key={`${reactionMood}-${reactionTick}`}
                      className={`relative z-10 mb-0.5 flex items-center justify-center ${coachAnimClass}`}
                    >
                      {portrait ? (
                        <img
                          src={portrait}
                          alt={`Entrenagochy ${reactionMeta.label}`}
                          referrerPolicy="no-referrer"
                          className="h-12 w-12 object-contain"
                        />
                      ) : (
                        <Coins className="h-6 w-6 text-[#1F242D]" />
                      )}
                    </div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold leading-snug text-[#1F242D]">
                      “{coachSpeech}”
                    </div>
                    <div className="mt-0.5 text-[11px] font-semibold text-[#475060]">
                      Míster:{' '}
                      <span style={{ color: reactionMeta.color }}>
                        {reactionMeta.label}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[#5B6474]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span>Nivel {currentQuestion.difficulty}</span>
                  {isMultiSelect && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#B45309]">
                        Selección múltiple ({correctIndices.length} opciones válidas)
                      </span>
                    </>
                  )}
                </div>
                <div className="font-mono-num font-bold text-[#15803D]">
                  +{currentQuestion.rewardMoney} € · +{currentQuestion.rewardXp} XP
                </div>
              </div>

              <h3 className="mt-2.5 text-balance font-display text-base font-bold leading-snug text-[#1F242D] sm:text-lg">
                {currentQuestion.question}
              </h3>

              {/* 4 Options */}
              <div className="mt-3.5 space-y-2.5">
                {currentQuestion.options.map((opt, idx) => {
                  const letters = ['A', 'B', 'C', 'D'];
                  const isSelected = selectedIndices.includes(idx);
                  const isRightOption = correctIndices.includes(idx);

                  let btnStyle =
                    'border-[#1F242D]/15 bg-[#FFFDF9] text-[#1F242D] hover:border-[#14532D] hover:bg-[#F3FAF5]';
                  if (!answered && isMultiSelect && isSelected) {
                    btnStyle =
                      'border-[#14532D] bg-[#ECFDF5] text-[#065F46] font-semibold';
                  } else if (answered) {
                    if (isRightOption && isSelected) {
                      btnStyle =
                        'border-[#1E9E63] bg-[#ECFDF5] text-[#065F46] font-semibold';
                    } else if (isRightOption && !isSelected) {
                      btnStyle =
                        'border-dashed border-[#1E9E63] bg-[#ECFDF5]/70 text-[#065F46] font-semibold';
                    } else if (isSelected && !isRightOption) {
                      btnStyle =
                        'border-[#DC2626] bg-[#FEF2F2] text-[#991B1B] font-semibold';
                    } else {
                      btnStyle =
                        'border-[#1F242D]/10 bg-[#F8F5EF] text-[#64748B] opacity-70';
                    }
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={answered}
                      aria-pressed={isMultiSelect ? isSelected : undefined}
                      onClick={() => handleOptionClick(idx)}
                      className={`tactile-btn flex min-h-[48px] w-full items-center gap-3 rounded-xl border-2 px-3.5 py-2.5 text-left text-sm transition-colors ${btnStyle}`}
                    >
                      <span
                        className={`font-mono-num flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-xs font-bold ${
                          !answered && isMultiSelect && isSelected
                            ? 'border-[#14532D] bg-[#14532D] text-white'
                            : 'border-current/20 bg-black/5'
                        }`}
                      >
                        {!answered && isMultiSelect && isSelected ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          letters[idx]
                        )}
                      </span>
                      <span className="flex-1 leading-snug">{opt}</span>
                      {answered && isRightOption && (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-[#1E9E63]" />
                      )}
                      {answered && isSelected && !isRightOption && (
                        <XCircle className="h-5 w-5 shrink-0 text-[#DC2626]" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Multi-select Confirm Action */}
              {!answered && isMultiSelect && (
                <div className="mt-3.5 flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-[#5B6474]">
                    Marcadas: {selectedIndices.length} de {correctIndices.length}
                  </span>
                  <button
                    type="button"
                    disabled={selectedIndices.length === 0}
                    onClick={handleConfirmMulti}
                    className={`tactile-btn inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-xl border-2 px-4 py-2 text-xs font-bold sm:text-sm ${
                      selectedIndices.length > 0
                        ? 'border-[#1F242D] bg-[#14532D] text-white shadow-[0_3px_0_#1F242D] hover:bg-[#166534]'
                        : 'cursor-not-allowed border-[#1F242D]/15 bg-[#E7E2D8] text-[#7A8291]'
                    }`}
                  >
                    Confirmar respuesta
                    <Check className="h-4 w-4" />
                  </button>
                </div>
              )}

              {/* Feedback & Tactical Explanation */}
              {answered && (
                <div
                  className={`mt-4 rounded-xl border p-3.5 ${
                    isCorrect
                      ? 'border-[#1E9E63]/35 bg-[#ECFDF5]'
                      : 'border-[#DC2626]/35 bg-[#FEF2F2]'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-bold sm:text-sm">
                    {isCorrect ? (
                      <>
                        <Coins className="h-4 w-4 shrink-0 text-[#15803D]" />
                        <span className="text-[#065F46]">
                          ¡Correcto! +
                          {currentQuestion.rewardMoney + (streak >= 3 ? 3 : 0)} € ganados
                        </span>
                      </>
                    ) : (
                      <>
                        <Flame className="h-4 w-4 shrink-0 text-[#DC2626]" />
                        <span className="text-[#991B1B]">
                          ¡Fallo táctico! Entrenagochy se ha enfadado
                        </span>
                      </>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#3B4252]">
                    <strong className="text-[#1F242D]">Pizarra:</strong>{' '}
                    {currentQuestion.explanation}
                  </p>

                  <div className="mt-3 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={onClose}
                      className="min-h-[38px] whitespace-nowrap rounded-lg border border-[#1F242D]/20 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1F242D] hover:bg-[#F5EFE6]"
                    >
                      Volver ({money} €)
                    </button>
                    <button
                      type="button"
                      onClick={handleNext}
                      className="tactile-btn inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border-2 border-[#1F242D] bg-[#E85D3F] px-4 py-1.5 text-xs font-bold text-white shadow-[0_3px_0_#1F242D] hover:bg-[#D94E30] sm:text-sm"
                    >
                      Siguiente
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {!answered && (
              <p className="mt-4 hidden text-center text-[11px] text-[#64748B] sm:block">
                {isMultiSelect
                  ? 'Marca todas las opciones válidas y confirma · Teclas 1–4 y Enter'
                  : 'Acierta para ganar € · Si fallas, el míster se enfada · Teclas 1–4'}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

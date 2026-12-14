import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Crown,
  Loader2,
  Pencil,
  RefreshCw,
  Send,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { getCharacterById } from '../game/constants';
import {
  MVP_CANDIDATES,
  MVP_QUESTIONS,
  MvpQuestionId,
  MvpStateResult,
} from '../game/mvp';
import { CharacterId } from '../game/types';

interface MvpModalProps {
  username: string;
  mvpState: MvpStateResult | null;
  loading: boolean;
  submitting: boolean;
  onRefresh: () => void;
  onSubmitVote: (
    answers: Record<MvpQuestionId, CharacterId>
  ) => Promise<{ ok: boolean; error?: string }>;
  onEditUsername: () => void;
  onClose: () => void;
}

export const MvpModal: React.FC<MvpModalProps> = ({
  username,
  mvpState,
  loading,
  submitting,
  onRefresh,
  onSubmitVote,
  onEditUsername,
  onClose,
}) => {
  const [tab, setTab] = useState<'vote' | 'results'>(() =>
    mvpState?.hasVoted ? 'results' : 'vote'
  );
  const [answers, setAnswers] = useState<
    Partial<Record<MvpQuestionId, CharacterId>>
  >(() => mvpState?.myBallot?.answers ?? {});
  const [feedback, setFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (mvpState?.myBallot?.answers) {
      setAnswers(mvpState.myBallot.answers);
    }
  }, [mvpState?.myBallot]);

  const answeredCount = useMemo(
    () => MVP_QUESTIONS.filter((q) => Boolean(answers[q.id])).length,
    [answers]
  );
  const allAnswered = answeredCount === MVP_QUESTIONS.length;

  const summary = mvpState?.summary;
  const totalVoters = summary?.totalVoters ?? 0;
  const maxPoints = summary?.leaderboard[0]?.points || 1;

  const handleSelect = (qId: MvpQuestionId, playerId: CharacterId) => {
    setAnswers((prev) => ({ ...prev, [qId]: playerId }));
    if (feedback) setFeedback(null);
  };

  const handleSend = async () => {
    if (!allAnswered || submitting) return;
    setFeedback(null);
    const res = await onSubmitVote(
      answers as Record<MvpQuestionId, CharacterId>
    );
    if (res.ok) {
      setFeedback({
        type: 'ok',
        text: '¡Votación registrada! Ya puedes ver los resultados del equipo.',
      });
      setTab('results');
    } else {
      setFeedback({
        type: 'err',
        text: res.error || 'No se pudo enviar tu votación. Inténtalo de nuevo.',
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#1F242D]/55 p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mvp-modal-title"
      onClick={onClose}
    >
      <div
        className="tactile-panel flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#1F242D]/10 bg-[#F8F4EC] px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[#1F242D] bg-[#FACC15] text-[#1F242D] shadow-[0_2px_0_#1F242D]">
                <Trophy className="h-5 w-5" />
              </div>
              <div>
                <h2
                  id="mvp-modal-title"
                  className="font-display text-lg font-extrabold text-[#1F242D] sm:text-xl"
                >
                  MVP de la semana
                </h2>
                <p className="text-[11px] font-medium text-[#5B6474] sm:text-xs">
                  {summary?.weekLabel || 'Votación semanal del equipo'}
                </p>
              </div>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#1F242D]/15 bg-white px-2.5 py-1 font-bold text-[#1F242D]">
                <Users className="h-3.5 w-3.5 text-[#573E8C]" />
                <span className="font-mono-num">{totalVoters}</span>{' '}
                {totalVoters === 1 ? 'persona ha votado' : 'personas han votado'}
              </span>

              <button
                type="button"
                onClick={onEditUsername}
                className="inline-flex items-center gap-1 rounded-lg border border-[#1F242D]/15 bg-white px-2.5 py-1 font-semibold text-[#475060] hover:bg-[#EFE7DA]"
                title="Cambiar tu nombre de usuario"
              >
                <span>
                  Eres: <strong className="text-[#1F242D]">{username}</strong>
                </span>
                <Pencil className="h-3 w-3 text-[#573E8C]" />
              </button>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#1F242D]/15 bg-white text-[#1F242D] hover:bg-[#EFE7DA] disabled:opacity-60"
              aria-label="Actualizar resultados"
              title="Actualizar resultados"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
              />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#1F242D]/15 bg-white text-[#1F242D] hover:bg-[#EFE7DA]"
              aria-label="Cerrar votación MVP"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 gap-2 border-b border-[#1F242D]/10 bg-[#FFFDF9] px-4 py-2.5 sm:px-6">
          <button
            type="button"
            onClick={() => setTab('vote')}
            className={`tactile-btn flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-xs font-bold transition-colors sm:text-sm ${
              tab === 'vote'
                ? 'border-[#1F242D] bg-[#573E8C] text-white shadow-[0_2px_0_#1F242D]'
                : 'border-[#1F242D]/15 bg-[#F8F4EC] text-[#1F242D] hover:bg-[#EFE7DA]'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            {mvpState?.hasVoted ? 'Mi voto (editar)' : 'Votar (6 preguntas)'}
          </button>

          <button
            type="button"
            onClick={() => setTab('results')}
            className={`tactile-btn flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-xs font-bold transition-colors sm:text-sm ${
              tab === 'results'
                ? 'border-[#1F242D] bg-[#FACC15] text-[#1F242D] shadow-[0_2px_0_#1F242D]'
                : 'border-[#1F242D]/15 bg-[#F8F4EC] text-[#1F242D] hover:bg-[#EFE7DA]'
            }`}
          >
            <Trophy className="h-4 w-4" />
            Resultados ({totalVoters})
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">
          {feedback && (
            <div
              className={`mb-4 flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                feedback.type === 'ok'
                  ? 'border-[#1E9E63] bg-[#E9F7F0] text-[#14532D]'
                  : 'border-[#DC2626] bg-[#FEF2F2] text-[#991B1B]'
              }`}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{feedback.text}</span>
            </div>
          )}

          {tab === 'vote' ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#1F242D]/10 bg-[#F8F4EC] px-3.5 py-2.5 text-xs text-[#475060]">
                Elige a una jugadora en cada pregunta. Las 5 primeras suman{' '}
                <strong className="text-[#1F242D]">1 punto</strong> y la pregunta
                final de MVP suma{' '}
                <strong className="text-[#92400E]">3 puntos</strong>.
              </div>

              {MVP_QUESTIONS.map((q, index) => {
                const selectedId = answers[q.id];
                return (
                  <div
                    key={q.id}
                    className={`rounded-2xl border-2 p-3.5 ${
                      q.highlight
                        ? 'border-[#F59E0B] bg-[#FFFBEB]'
                        : 'border-[#1F242D]/12 bg-white'
                    }`}
                  >
                    <div className="mb-2.5 flex items-start justify-between gap-2">
                      <div className="text-sm font-extrabold text-[#1F242D]">
                        <span className="font-mono-num mr-1.5 text-[#573E8C]">
                          {index + 1}.
                        </span>
                        {q.prompt}
                      </div>
                      <span
                        className={`shrink-0 rounded-lg px-2 py-0.5 font-mono-num text-[11px] font-bold ${
                          q.highlight
                            ? 'border border-[#1F242D] bg-[#FACC15] text-[#1F242D]'
                            : 'bg-[#F1F5F9] text-[#475569]'
                        }`}
                      >
                        {q.highlight ? `★ ${q.points} pts` : `${q.points} pt`}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                      {MVP_CANDIDATES.map((player) => {
                        const active = selectedId === player.id;
                        return (
                          <button
                            key={player.id}
                            type="button"
                            onClick={() => handleSelect(q.id, player.id)}
                            className={`flex min-h-[38px] flex-col items-center justify-center rounded-xl border px-1.5 py-1.5 text-center transition-all ${
                              active
                                ? q.highlight
                                  ? 'border-2 border-[#1F242D] bg-[#FACC15] text-[#1F242D] shadow-[0_2px_0_#1F242D]'
                                  : 'border-2 border-[#1F242D] bg-[#573E8C] text-white shadow-[0_2px_0_#1F242D]'
                                : 'border-[#1F242D]/15 bg-[#FFFDF9] text-[#1F242D] hover:border-[#573E8C]/60 hover:bg-[#F5F0FF]'
                            }`}
                          >
                            <span className="truncate text-xs font-bold leading-tight">
                              {player.name}
                            </span>
                            {player.dorsal !== undefined && (
                              <span
                                className={`font-mono-num text-[10px] font-semibold ${
                                  active
                                    ? q.highlight
                                      ? 'text-[#1F242D]/80'
                                      : 'text-white/85'
                                    : 'text-[#64748B]'
                                }`}
                              >
                                #{player.dorsal}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-4">
              {loading && !summary ? (
                <div className="flex flex-col items-center justify-center py-10 text-sm text-[#5B6474]">
                  <Loader2 className="mb-2 h-6 w-6 animate-spin text-[#573E8C]" />
                  Cargando resultados de la semana...
                </div>
              ) : !summary || summary.totalVoters === 0 ? (
                <div className="rounded-2xl border-2 border-dashed border-[#1F242D]/20 bg-[#F8F4EC] p-6 text-center">
                  <Trophy className="mx-auto h-10 w-10 text-[#D98A16]" />
                  <h3 className="mt-2 font-display text-base font-bold text-[#1F242D]">
                    Todavía no hay votos esta semana
                  </h3>
                  <p className="mt-1 text-xs text-[#5B6474]">
                    Sé la primera en votar para inaugurar el marcador del partido.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab('vote')}
                    className="tactile-btn mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border-2 border-[#1F242D] bg-[#573E8C] px-4 py-2 text-xs font-bold text-white shadow-[0_2px_0_#1F242D]"
                  >
                    <Sparkles className="h-4 w-4" />
                    Ir a votar ahora
                  </button>
                </div>
              ) : (
                <>
                  {/* MVP Winner Spotlight */}
                  <div className="rounded-2xl border-2 border-[#1F242D] bg-gradient-to-br from-[#FEF9C3] via-[#FFFBEB] to-[#FDE68A] p-4 shadow-[0_3px_0_#1F242D]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#1F242D] px-2.5 py-1 text-[11px] font-bold text-[#FACC15]">
                        <Crown className="h-3.5 w-3.5" />
                        {summary.winnerIds.length > 1
                          ? 'EMPATE EN EL MVP DEL PARTIDO'
                          : 'MVP DEL PARTIDO'}
                      </span>
                      <span className="font-mono-num text-sm font-extrabold text-[#92400E]">
                        {summary.winnerPoints} pts
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2.5">
                      {summary.winnerIds.map((id) => {
                        const player = getCharacterById(id);
                        return (
                          <div
                            key={id}
                            className="flex items-center gap-2 rounded-xl border border-[#1F242D]/20 bg-white/90 px-3 py-2"
                          >
                            <Award className="h-5 w-5 text-[#D97706]" />
                            <div>
                              <div className="font-display text-base font-extrabold text-[#1F242D]">
                                {player.name}
                                {player.dorsal !== undefined && (
                                  <span className="font-mono-num ml-1.5 text-xs font-bold text-[#573E8C]">
                                    #{player.dorsal}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-[#5B6474]">
                                {player.fullName} · {player.role}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <p className="mt-3 text-[11px] font-medium text-[#78350F]">
                      Votación secreta ·{' '}
                      <span className="font-bold">
                        {summary.totalVoters}{' '}
                        {summary.totalVoters === 1
                          ? 'voto registrado'
                          : 'votos registrados'}
                      </span>
                    </p>
                  </div>

                  {/* General Leaderboard */}
                  <div className="rounded-2xl border border-[#1F242D]/15 bg-white p-3.5">
                    <h3 className="font-display text-sm font-bold text-[#1F242D]">
                      Clasificación de la semana
                    </h3>
                    <div className="mt-2.5 space-y-2">
                      {summary.leaderboard.slice(0, 8).map((row, idx) => {
                        const player = getCharacterById(row.playerId);
                        const pct = Math.max(
                          8,
                          Math.round((row.points / maxPoints) * 100)
                        );
                        return (
                          <div key={row.playerId} className="space-y-1">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <div className="flex items-center gap-2 font-bold text-[#1F242D]">
                                <span className="font-mono-num flex h-5 w-5 items-center justify-center rounded-md bg-[#F1F5F9] text-[11px] text-[#475569]">
                                  {idx + 1}
                                </span>
                                <span>{player.name}</span>
                                {row.mvpVotes > 0 && (
                                  <span className="rounded-md bg-[#FEF3C7] px-1.5 py-0.5 text-[10px] font-bold text-[#92400E]">
                                    ★ {row.mvpVotes} MVP
                                  </span>
                                )}
                              </div>
                              <span className="font-mono-num font-bold text-[#573E8C]">
                                {row.points} pts
                              </span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-[#1F242D]/10">
                              <div
                                className={`h-full rounded-full ${
                                  idx === 0 ? 'bg-[#EAB308]' : 'bg-[#573E8C]'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Category Leaders */}
                  <div className="rounded-2xl border border-[#1F242D]/15 bg-[#F8F4EC] p-3.5">
                    <h3 className="font-display text-sm font-bold text-[#1F242D]">
                      Destacadas por categoría
                    </h3>
                    <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {summary.categoryLeaders.map((cat) => (
                        <div
                          key={cat.questionId}
                          className="rounded-xl border border-[#1F242D]/10 bg-white px-3 py-2"
                        >
                          <div className="text-[11px] font-semibold text-[#5B6474]">
                            {cat.shortLabel}
                          </div>
                          <div className="mt-0.5 flex items-baseline justify-between gap-2">
                            <span className="truncate text-xs font-extrabold text-[#1F242D]">
                              {cat.playerIds.length > 0
                                ? cat.playerIds
                                    .map((id) => getCharacterById(id).name)
                                    .join(' / ')
                                : '—'}
                            </span>
                            {cat.votes > 0 && (
                              <span className="font-mono-num shrink-0 text-[10px] font-bold text-[#573E8C]">
                                {cat.votes}{' '}
                                {cat.votes === 1 ? 'voto' : 'votos'}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1F242D]/10 bg-[#F8F4EC] px-4 py-3 sm:px-6">
          <span className="text-[11px] font-medium text-[#5B6474]">
            {mvpState?.source === 'local'
              ? 'Modo local · En la nube los votos se comparten con todo el equipo'
              : 'Sincronizado en vivo en la nube para todo el equipo'}
          </span>

          {tab === 'vote' && (
            <button
              type="button"
              disabled={!allAnswered || submitting}
              onClick={handleSend}
              className="tactile-btn inline-flex min-h-[42px] items-center gap-2 rounded-xl border-2 border-[#1F242D] bg-[#1E9E63] px-4 py-2 text-xs font-bold text-white shadow-[0_2px_0_#1F242D] hover:bg-[#178854] disabled:cursor-not-allowed disabled:opacity-55 sm:text-sm"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              {submitting
                ? 'Enviando...'
                : allAnswered
                  ? mvpState?.hasVoted
                    ? 'Actualizar mi voto'
                    : 'Enviar mi votación'
                  : `Faltan ${MVP_QUESTIONS.length - answeredCount} preguntas`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

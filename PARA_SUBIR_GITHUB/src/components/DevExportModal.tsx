import React, { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Check,
  Cloud,
  Copy,
  Download,
  Eye,
  EyeOff,
  HardDrive,
  KeyRound,
  Lock,
  RefreshCw,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  DevExportPayload,
  requestDevExport,
  TelemetryStatsSnapshot,
} from '../game/devTelemetry';

interface DevExportModalProps {
  username: string;
  currentStats: TelemetryStatsSnapshot;
  onClose: () => void;
}

type PreviewTab = 'access' | 'voting' | 'stats' | 'logs';

function formatShortDate(isoMadrid: string | null | undefined): string {
  if (!isoMadrid) return '—';
  // 2026-12-10T17:05:12 -> 10/12 17:05
  const m = isoMadrid.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})/);
  if (!m) return isoMadrid;
  return `${m[3]}/${m[2]} ${m[4]}`;
}

export const DevExportModal: React.FC<DevExportModalProps> = ({
  username,
  currentStats,
  onClose,
}) => {
  const [password, setPassword] = useState('');
  const [unlockedPassword, setUnlockedPassword] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exportData, setExportData] = useState<DevExportPayload | null>(null);
  const [activeTab, setActiveTab] = useState<PreviewTab>('access');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const loadWithPassword = async (pwd: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await requestDevExport(pwd, username, currentStats);
      if (!res.ok || !res.data) {
        setError(res.error || 'No se pudo acceder a los datos.');
        return;
      }
      setUnlockedPassword(pwd.trim());
      setExportData(res.data);
    } finally {
      setLoading(false);
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    await loadWithPassword(password);
  };

  const handleDownloadJson = () => {
    if (!exportData) return;
    const jsonText = JSON.stringify(exportData, null, 2);
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const stamp = exportData.generatedAtMadrid
      .replace(/:/g, '-')
      .replace('T', '_')
      .slice(0, 16);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `entrenagochy-dev-logs-${stamp}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCopyJson = async () => {
    if (!exportData) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(exportData, null, 2));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F242D]/60 p-3 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dev-export-title"
      onClick={onClose}
    >
      <div
        className="tactile-panel flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#1F242D]/10 bg-[#1F242D] px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-[#FACC15] text-[#1F242D]">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="dev-export-title"
                className="font-display text-lg font-bold tracking-tight"
              >
                Panel Desarrollador
              </h2>
              <p className="text-[11px] text-white/75">
                Exportación JSON de entradas, votos MVP y estadísticas
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white hover:bg-white/20"
            aria-label="Cerrar panel desarrollador"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Locked View */}
        {!exportData ? (
          <form onSubmit={handleUnlock} className="space-y-4 p-5 sm:p-6">
            <div className="flex items-center gap-2.5 rounded-xl border border-[#1F242D]/10 bg-[#F8F4EC] px-3.5 py-2.5 text-xs text-[#475060]">
              <Lock className="h-4 w-4 shrink-0 text-[#573E8C]" />
              <span>
                Introduce la contraseña de desarrollador para consultar y
                descargar los logs completos en JSON.
              </span>
            </div>

            <div>
              <label
                htmlFor="dev-password-input"
                className="block text-xs font-bold text-[#1F242D]"
              >
                Contraseña
              </label>
              <div className="relative mt-1.5">
                <input
                  id="dev-password-input"
                  type={showPassword ? 'text' : 'password'}
                  autoFocus
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Contraseña de desarrollador"
                  className="w-full rounded-xl border-2 border-[#1F242D]/20 bg-white py-2.5 pr-11 pl-3.5 text-sm font-semibold text-[#1F242D] outline-none transition-colors focus:border-[#573E8C]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1.5 text-[#5B6474] hover:bg-[#F8F4EC] hover:text-[#1F242D]"
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {error && (
                <p className="mt-1.5 text-xs font-semibold text-[#DC2626]">
                  {error}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading || !password.trim()}
              className="tactile-btn flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border-2 border-[#1F242D] bg-[#573E8C] px-4 py-2.5 font-display text-sm font-bold text-white shadow-[0_3px_0_#1F242D] hover:bg-[#49327A] disabled:opacity-60"
            >
              <KeyRound className="h-4 w-4" />
              {loading ? 'Verificando y cargando...' : 'Desbloquear datos'}
            </button>
          </form>
        ) : (
          /* Unlocked View */
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {/* Source & Export Actions Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#1F242D]/10 bg-[#F8F4EC] px-5 py-3">
              <div className="flex items-center gap-2 text-xs">
                <span
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-bold ${
                    exportData.source === 'cloudflare-d1' || exportData.source === 'netlify-cloud'
                      ? 'border-[#1E9E63]/30 bg-[#ECFDF5] text-[#15803D]'
                      : 'border-[#D97706]/30 bg-[#FFFBEB] text-[#B45309]'
                  }`}
                >
                  {exportData.source === 'cloudflare-d1' || exportData.source === 'netlify-cloud' ? (
                    <Cloud className="h-3.5 w-3.5" />
                  ) : (
                    <HardDrive className="h-3.5 w-3.5" />
                  )}
                  {exportData.source === 'cloudflare-d1'
                    ? 'Cloudflare D1'
                    : exportData.source === 'netlify-cloud'
                      ? 'Netlify Cloud'
                      : 'Offline Local'}
                </span>
                <span className="font-mono-num text-[11px] text-[#5B6474]">
                  {formatShortDate(exportData.generatedAtMadrid)}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() =>
                    unlockedPassword && loadWithPassword(unlockedPassword)
                  }
                  className="tactile-btn inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#1F242D]/20 bg-white px-2.5 py-1 text-xs font-semibold text-[#1F242D] hover:bg-[#EFE7DA] disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
                  />
                  Actualizar
                </button>

                <button
                  type="button"
                  onClick={handleCopyJson}
                  className="tactile-btn inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#1F242D]/20 bg-white px-2.5 py-1 text-xs font-semibold text-[#1F242D] hover:bg-[#EFE7DA]"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-[#1E9E63]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copied ? 'Copiado' : 'Copiar'}
                </button>

                <button
                  type="button"
                  onClick={handleDownloadJson}
                  className="tactile-btn inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border-2 border-[#1F242D] bg-[#1E9E63] px-3.5 py-1.5 text-xs font-extrabold text-white shadow-[0_2px_0_#1F242D] hover:bg-[#178452]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Descargar JSON
                </button>
              </div>
            </div>

            {exportData.offlineFallbackNote && (
              <div className="border-b border-[#D97706]/20 bg-[#FFFBEB] px-5 py-2 text-[11px] text-[#92400E]">
                {exportData.offlineFallbackNote}
              </div>
            )}

            {/* KPI Strip */}
            <div className="grid grid-cols-2 gap-2 border-b border-[#1F242D]/10 bg-white px-5 py-3 sm:grid-cols-4">
              <div className="rounded-xl border border-[#1F242D]/10 bg-[#F8F4EC] px-3 py-2">
                <div className="text-[10px] font-semibold uppercase text-[#5B6474]">
                  Entradas / Usuarios
                </div>
                <div className="font-mono-num mt-0.5 text-base font-extrabold text-[#1F242D]">
                  {exportData.summary.access.totalUsers}{' '}
                  <span className="text-[11px] font-semibold text-[#1E9E63]">
                    ({exportData.summary.access.totalSessions} ses.)
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-[#1F242D]/10 bg-[#F8F4EC] px-3 py-2">
                <div className="text-[10px] font-semibold uppercase text-[#5B6474]">
                  Votos MVP
                </div>
                <div className="font-mono-num mt-0.5 text-base font-extrabold text-[#573E8C]">
                  {exportData.summary.voting.currentWeekTotalVoters}{' '}
                  <span className="text-[11px] font-semibold text-[#5B6474]">
                    sem · {exportData.summary.voting.totalBallotsAllWeeks} tot
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-[#1F242D]/10 bg-[#F8F4EC] px-3 py-2">
                <div className="text-[10px] font-semibold uppercase text-[#5B6474]">
                  Quiz (% acierto)
                </div>
                <div className="font-mono-num mt-0.5 text-base font-extrabold text-[#2B6CB0]">
                  {exportData.summary.gameplay.totalQuestionsRight}{' '}
                  <span className="text-[11px] font-semibold text-[#5B6474]">
                    ({exportData.summary.gameplay.globalQuizAccuracyPct}%)
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-[#1F242D]/10 bg-[#F8F4EC] px-3 py-2">
                <div className="text-[10px] font-semibold uppercase text-[#5B6474]">
                  Jugadas · Putadas
                </div>
                <div className="font-mono-num mt-0.5 text-base font-extrabold text-[#E85D3F]">
                  {exportData.summary.gameplay.totalPlaysCompleted}{' '}
                  <span className="text-[11px] font-semibold text-[#5B6474]">
                    · {exportData.summary.gameplay.totalPranksPulled} put.
                  </span>
                </div>
              </div>
            </div>

            {/* Preview Tabs */}
            <div className="flex gap-1.5 border-b border-[#1F242D]/10 bg-[#F8F4EC] px-5 py-2">
              <button
                type="button"
                onClick={() => setActiveTab('access')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors ${
                  activeTab === 'access'
                    ? 'bg-[#1F242D] text-white'
                    : 'text-[#475060] hover:bg-white'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                Entradas ({exportData.users.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('voting')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors ${
                  activeTab === 'voting'
                    ? 'bg-[#573E8C] text-white'
                    : 'text-[#475060] hover:bg-white'
                }`}
              >
                <Trophy className="h-3.5 w-3.5" />
                MVP ({exportData.mvpWeeks.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('stats')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors ${
                  activeTab === 'stats'
                    ? 'bg-[#2B6CB0] text-white'
                    : 'text-[#475060] hover:bg-white'
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                Estadísticas
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('logs')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors ${
                  activeTab === 'logs'
                    ? 'bg-[#E85D3F] text-white'
                    : 'text-[#475060] hover:bg-white'
                }`}
              >
                <Activity className="h-3.5 w-3.5" />
                Logs ({exportData.accessAndActivityLogs.length})
              </button>
            </div>

            {/* Scrollable Preview Body */}
            <div className="min-h-0 flex-1 overflow-y-auto bg-white p-5 text-xs">
              {activeTab === 'access' && (
                <div className="space-y-2">
                  {exportData.users.length === 0 ? (
                    <p className="text-[#5B6474]">
                      Aún no hay entradas registradas.
                    </p>
                  ) : (
                    exportData.users.map((u) => (
                      <div
                        key={u.userKey}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1F242D]/10 bg-[#F8F4EC] px-3.5 py-2.5"
                      >
                        <div>
                          <div className="flex items-center gap-2 font-bold text-[#1F242D]">
                            <span>{u.displayName}</span>
                            {u.mvpVotesCount > 0 && (
                              <span className="rounded bg-[#573E8C] px-1.5 py-0.5 text-[10px] text-white">
                                Votó MVP ({u.mvpVotesCount})
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#5B6474]">
                            1ª vez: {formatShortDate(u.firstSeenMadrid)} · Últ.:{' '}
                            {formatShortDate(u.lastSeenMadrid)}
                          </div>
                        </div>
                        <div className="font-mono-num text-right text-[11px] font-semibold text-[#1F242D]">
                          <div>{u.sessionsCount} entradas</div>
                          <div className="text-[#5B6474]">
                            Últ. evento: {u.lastEventType}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeTab === 'voting' && (
                <div className="space-y-3">
                  {exportData.mvpWeeks.length === 0 ? (
                    <p className="text-[#5B6474]">
                      Todavía no hay votaciones MVP registradas.
                    </p>
                  ) : (
                    exportData.mvpWeeks.map((wk) => (
                      <div
                        key={wk.weekId}
                        className="rounded-xl border border-[#1F242D]/12 bg-[#F8F4EC] p-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="font-bold text-[#1F242D]">
                            {wk.weekLabel} ({wk.weekId})
                          </div>
                          <span className="font-mono-num rounded-md bg-[#573E8C] px-2 py-0.5 text-[11px] font-bold text-white">
                            {wk.totalVoters} votos · Líder:{' '}
                            {wk.winnerNames.join(', ') || '—'} ({wk.winnerPoints} pts)
                          </span>
                        </div>
                        <div className="mt-2 space-y-1.5">
                          {wk.ballots.map((b) => (
                            <div
                              key={b.voterKey}
                              className="rounded-lg border border-[#1F242D]/10 bg-white px-3 py-2"
                            >
                              <div className="flex items-center justify-between font-semibold text-[#1F242D]">
                                <span>{b.voterName}</span>
                                <span className="font-mono-num text-[10px] text-[#5B6474]">
                                  {formatShortDate(b.submittedAtMadrid)}
                                </span>
                              </div>
                              <div className="mt-1 text-[11px] text-[#475060]">
                                {Object.entries(b.answersNamed)
                                  .map(([cat, player]) => `${cat}: ${player}`)
                                  .join(' · ')}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeTab === 'stats' && (
                <div className="space-y-2">
                  {exportData.users.filter((u) => u.stats).length === 0 ? (
                    <p className="text-[#5B6474]">
                      Sin estadísticas individuales guardadas todavía.
                    </p>
                  ) : (
                    exportData.users
                      .filter((u) => u.stats)
                      .map((u) => {
                        const s = u.stats!;
                        return (
                          <div
                            key={u.userKey}
                            className="rounded-xl border border-[#1F242D]/10 bg-[#F8F4EC] px-3.5 py-2.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-[#1F242D]">
                                {u.displayName} · Niv. {s.level} (
                                {s.equippedCharacterName || s.equippedCharacter})
                              </span>
                              <span className="font-mono-num text-[11px] font-bold text-[#15803D]">
                                {s.money} € · E:{Math.round(s.hunger)}% · D:
                                {Math.round(s.fun)}%
                              </span>
                            </div>
                            <div className="font-mono-num mt-1 text-[11px] text-[#475060]">
                              Quiz: {s.questionsRight}✓ / {s.questionsWrong}✗ (
                              {s.quizAccuracyPct}%) · Jugadas: {s.playsCompleted} ·
                              Toques: {s.bestHeaders} · Putadas: {s.pranksPulled} ·
                              Comidas: {s.mealsFed}
                            </div>
                          </div>
                        );
                      })
                  )}
                </div>
              )}

              {activeTab === 'logs' && (
                <div className="space-y-1.5">
                  {exportData.accessAndActivityLogs.length === 0 ? (
                    <p className="text-[#5B6474]">
                      Sin eventos cronológicos todavía.
                    </p>
                  ) : (
                    exportData.accessAndActivityLogs.slice(0, 80).map((ev) => (
                      <div
                        key={ev.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[#1F242D]/10 bg-[#F8F4EC] px-3 py-1.5"
                      >
                        <div className="min-w-0 truncate">
                          <span className="font-mono-num mr-2 rounded bg-[#1F242D] px-1.5 py-0.5 text-[10px] font-bold text-white">
                            {ev.type}
                          </span>
                          <span className="font-semibold text-[#1F242D]">
                            {ev.displayName}
                          </span>
                        </div>
                        <span className="font-mono-num shrink-0 text-[10px] text-[#5B6474]">
                          {formatShortDate(ev.isoMadrid)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

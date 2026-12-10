import React from 'react';
import {
  Bell,
  BellRing,
  CalendarClock,
  CheckCircle2,
  Gauge,
  Smartphone,
  Volume2,
  X,
} from 'lucide-react';
import { BrowserNotifPermission, DailyPushStatus } from '../game/notifications';
import { AlertItem, SimSpeed } from '../game/types';

interface AlertsPanelProps {
  alerts: AlertItem[];
  browserPermission: BrowserNotifPermission;
  browserNotifsEnabled: boolean;
  soundAlertsEnabled: boolean;
  simSpeed: SimSpeed;
  dailyPushStatus: DailyPushStatus | null;
  dailyPushBusy: boolean;
  dailyPushFeedback: string | null;
  onRequestBrowserPermission: () => void;
  onToggleBrowserNotifs: () => void;
  onToggleSoundAlerts: () => void;
  onChangeSimSpeed: (speed: SimSpeed) => void;
  onSendTestHungerAlert: () => void;
  onEnableDailyPush: () => void;
  onDisableDailyPush: () => void;
  onSendTestDailyPush: () => void;
  onClearAlerts: () => void;
  onClose: () => void;
}

function formatClockTime(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export const AlertsPanel: React.FC<AlertsPanelProps> = ({
  alerts,
  browserPermission,
  browserNotifsEnabled,
  soundAlertsEnabled,
  simSpeed,
  dailyPushStatus,
  dailyPushBusy,
  dailyPushFeedback,
  onRequestBrowserPermission,
  onToggleBrowserNotifs,
  onToggleSoundAlerts,
  onChangeSimSpeed,
  onSendTestHungerAlert,
  onEnableDailyPush,
  onDisableDailyPush,
  onSendTestDailyPush,
  onClearAlerts,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#1F242D]/45 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="alerts-panel-title"
      onClick={onClose}
    >
      <div
        className="tactile-panel flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#1F242D]/10 px-6 py-4">
          <div>
            <h2
              id="alerts-panel-title"
              className="font-display text-xl font-bold text-[#1F242D]"
            >
              Sistema de notificaciones
            </h2>
            <p className="text-xs text-[#5B6474]">
              Avisos automáticos de energía, diversión y evolución de Entrenagochy.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#1F242D]/15 bg-[#F8F4EC] text-[#1F242D] hover:bg-[#EFE7DA]"
            aria-label="Cerrar notificaciones"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Controls */}
        <div className="space-y-3 border-b border-[#1F242D]/10 bg-[#F8F4EC] px-6 py-4">
          {/* Browser Notification row */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Bell className="h-4 w-4 text-[#E85D3F]" />
              <div className="text-xs">
                <div className="font-semibold text-[#1F242D]">
                  Notificaciones del navegador
                </div>
                <div className="text-[#5B6474]">
                  {browserPermission === 'granted'
                    ? browserNotifsEnabled
                      ? 'Activas en escritorio y pestaña'
                      : 'Permiso concedido · Pausadas'
                    : browserPermission === 'denied'
                      ? 'Bloqueadas en el navegador (se usarán avisos en pantalla)'
                      : browserPermission === 'unsupported'
                        ? 'No compatible aquí (avisos en pantalla activos)'
                        : 'Permite avisos incluso si cambias de pestaña'}
                </div>
              </div>
            </div>

            {browserPermission === 'granted' ? (
              <button
                type="button"
                onClick={onToggleBrowserNotifs}
                className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  browserNotifsEnabled
                    ? 'border-[#1E9E63] bg-[#1E9E63] text-white'
                    : 'border-[#1F242D]/20 bg-white text-[#1F242D]'
                }`}
              >
                {browserNotifsEnabled ? 'Activadas' : 'Activar'}
              </button>
            ) : browserPermission === 'default' ? (
              <button
                type="button"
                onClick={onRequestBrowserPermission}
                className="min-h-[36px] shrink-0 whitespace-nowrap rounded-lg border border-[#1F242D] bg-[#E85D3F] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#D94E30]"
              >
                Permitir
              </button>
            ) : (
              <span className="shrink-0 text-xs font-medium text-[#5B6474]">
                Solo en app
              </span>
            )}
          </div>

          {/* Sound Alerts row */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Volume2 className="h-4 w-4 text-[#2B6CB0]" />
              <div className="text-xs">
                <div className="font-semibold text-[#1F242D]">
                  Timbre sonoro de energía
                </div>
                <div className="text-[#5B6474]">
                  Pitido estilo Tamagotchi al bajar la energía (45% / 25%) o la diversión (&lt;35%)
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleSoundAlerts}
              className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                soundAlertsEnabled
                  ? 'border-[#2B6CB0] bg-[#2B6CB0] text-white'
                  : 'border-[#1F242D]/20 bg-white text-[#1F242D]'
              }`}
            >
              {soundAlertsEnabled ? 'Activo' : 'Silenciado'}
            </button>
          </div>

          {/* Simulation pace */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Gauge className="h-4 w-4 text-[#1E9E63]" />
              <div className="text-xs">
                <div className="font-semibold text-[#1F242D]">
                  Ritmo de energía, diversión y evolución
                </div>
                <div className="text-[#5B6474]">
                  Acelera el tiempo para entrenar y probar alertas más rápido
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1 rounded-lg border border-[#1F242D]/15 bg-white p-0.5">
              <button
                type="button"
                onClick={() => onChangeSimSpeed(1)}
                className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                  simSpeed === 1
                    ? 'bg-[#1F242D] text-white'
                    : 'text-[#475060] hover:text-[#1F242D]'
                }`}
              >
                Normal 1×
              </button>
              <button
                type="button"
                onClick={() => onChangeSimSpeed(3)}
                className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                  simSpeed === 3
                    ? 'bg-[#E85D3F] text-white'
                    : 'text-[#475060] hover:text-[#1F242D]'
                }`}
              >
                Rápido 3×
              </button>
            </div>
          </div>

          {/* Daily Push Reminder (22h after last visit, once per day) */}
          <div className="rounded-xl border border-[#1F242D]/12 bg-white p-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CalendarClock className="h-4 w-4 shrink-0 text-[#573E8C]" />
                <div className="text-xs">
                  <div className="font-semibold text-[#1F242D]">
                    Recordatorio diario (22 h sin entrar)
                  </div>
                  <div className="text-[#5B6474]">
                    {dailyPushStatus?.needsIosInstall
                      ? 'En iPhone requiere añadir el juego a pantalla de inicio'
                      : dailyPushStatus?.subscribed
                        ? 'Activo: 1 aviso al día a las 22 h de tu última visita'
                        : 'Avisa una vez al día cuando lleves 22 h sin entrar'}
                  </div>
                </div>
              </div>

              {!dailyPushStatus?.needsIosInstall && (
                <button
                  type="button"
                  disabled={dailyPushBusy || !dailyPushStatus?.supported}
                  onClick={
                    dailyPushStatus?.subscribed
                      ? onDisableDailyPush
                      : onEnableDailyPush
                  }
                  className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60 ${
                    dailyPushStatus?.subscribed
                      ? 'border-[#1E9E63] bg-[#1E9E63] text-white'
                      : 'border-[#1F242D] bg-[#573E8C] text-white hover:bg-[#49327A]'
                  }`}
                >
                  {dailyPushBusy
                    ? 'Guardando…'
                    : dailyPushStatus?.subscribed
                      ? 'Activo'
                      : 'Activar'}
                </button>
              )}
            </div>

            {dailyPushStatus?.needsIosInstall && (
              <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-[#2B6CB0]/25 bg-[#EFF6FF] p-2.5 text-[11px] leading-snug text-[#1E3A5F]">
                <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-[#2B6CB0]" />
                <span>
                  En <strong>iPhone</strong>: pulsa{' '}
                  <strong>Compartir (□↑)</strong> en Safari y elige{' '}
                  <strong>«Añadir a pantalla de inicio»</strong>. Al abrir la
                  app desde tu pantalla de inicio ya podrás activar el aviso a
                  las 22 h de tu última entrada.
                </span>
              </div>
            )}

            {dailyPushStatus?.subscribed && (
              <div className="mt-2 flex items-center justify-between gap-2 border-t border-[#1F242D]/10 pt-2">
                <span className="text-[11px] text-[#15803D]">
                  1 aviso/día · 22 h tras tu última entrada
                </span>
                <button
                  type="button"
                  disabled={dailyPushBusy}
                  onClick={onSendTestDailyPush}
                  className="rounded-md border border-[#1F242D]/20 bg-[#F8F4EC] px-2.5 py-1 text-[11px] font-semibold text-[#1F242D] hover:bg-[#EFE7DA] disabled:opacity-60"
                >
                  Probar Push real
                </button>
              </div>
            )}

            {dailyPushFeedback && (
              <p className="mt-2 text-[11px] font-medium text-[#B45309]">
                {dailyPushFeedback}
              </p>
            )}
          </div>

          {/* Test Hunger Notification Action */}
          <div className="pt-1">
            <button
              type="button"
              onClick={onSendTestHungerAlert}
              className="tactile-btn inline-flex min-h-[40px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#1F242D]/20 bg-white px-4 py-2 text-xs font-semibold text-[#1F242D] hover:bg-[#EFE7DA]"
            >
              <BellRing className="h-4 w-4 text-[#E85D3F]" />
              Probar alerta de energía ahora
            </button>
          </div>
        </div>

        {/* History List */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-semibold text-[#475060]">
              Historial reciente ({alerts.length})
            </h3>
            {alerts.length > 0 && (
              <button
                type="button"
                onClick={onClearAlerts}
                className="text-xs font-medium text-[#5B6474] underline-offset-2 hover:text-[#1F242D] hover:underline"
              >
                Limpiar historial
              </button>
            )}
          </div>

          {alerts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <CheckCircle2 className="h-7 w-7 text-[#1E9E63]" />
              <p className="mt-2 text-sm font-medium text-[#1F242D]">
                Todo bajo control
              </p>
              <p className="text-xs text-[#5B6474]">
                Aquí aparecerán los avisos de hambre y logros de evolución.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#1F242D]/10">
              {alerts.map((item) => {
                const labelColor =
                  item.severity === 'critical'
                    ? 'text-[#DC2626]'
                    : item.severity === 'warning'
                      ? 'text-[#D97706]'
                      : item.severity === 'evolution'
                        ? 'text-[#2B6CB0]'
                        : 'text-[#1E9E63]';
                const tagText =
                  item.severity === 'critical'
                    ? 'Urgente'
                    : item.severity === 'warning'
                      ? 'Hambre'
                      : item.severity === 'evolution'
                        ? 'Evolución'
                        : 'Aviso';

                return (
                  <li key={item.id} className="py-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-semibold text-[#1F242D]">
                        {item.title}{' '}
                        <span className={`font-medium ${labelColor}`}>
                          · {tagText}
                        </span>
                      </span>
                      <span className="font-mono-num shrink-0 text-[11px] text-[#64748B]">
                        {formatClockTime(item.timestamp)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#5B6474]">
                      {item.message}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

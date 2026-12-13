import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Coins,
  Flame,
  Gamepad2,
  Menu,
  ShoppingBag,
  Smile,
  Sparkles,
  Trophy,
  Utensils,
  X,
  Zap,
} from 'lucide-react';
import { AlertsPanel } from './components/AlertsPanel';
import { DevExportModal } from './components/DevExportModal';
import { EvolutionModal } from './components/EvolutionModal';
import { FoodIcon } from './components/FoodIcon';
import {
  FutsalMatchModal,
  FutsalMatchResultPayload,
} from './components/FutsalMatchModal';
import { FutsalQuizModal } from './components/FutsalQuizModal';
import { GameOverModal } from './components/GameOverModal';
import { GymCanvas, JuggleHudState } from './components/GymCanvas';
import { MigrationModal } from './components/MigrationModal';
import {
  HeadJuggleSummaryData,
  HeadJuggleSummaryModal,
} from './components/HeadJuggleSummaryModal';
import { MvpModal } from './components/MvpModal';
import { PauseModal } from './components/PauseModal';
import {
  PlayBuilderModal,
  PlayCompletionSummary,
} from './components/PlayBuilderModal';
import { PlayHubModal, PlayHubModeId } from './components/PlayHubModal';
import { ShopModal } from './components/ShopModal';
import { TitleOverlay } from './components/TitleOverlay';
import { UserIdentityModal } from './components/UserIdentityModal';
import { soundEngine } from './game/audio';
import {
  FOOD_CATALOG,
  getCharacterById,
  getEnergyDrainMultiplierFromFun,
  getEvolutionStage,
  getMoodFromState,
  getXpForNextLevel,
  INITIAL_PET_STATE,
  MIN_FUN_THRESHOLD,
  MOOD_META,
} from './game/constants';
import {
  buildStatsSnapshot,
  getOrCreateDeviceId,
  TelemetryEventType,
  trackSessionEntryOnce,
  trackTelemetryEvent,
} from './game/devTelemetry';
import { COACH_PRANKS } from './game/futsalQuestions';
import {
  consumeMigrationFromWindowUrl,
  MigrationPayloadV1,
} from './game/migration';
import {
  fetchMvpState,
  hasSeenMondayMvpNotice,
  loadSavedUsername,
  markMondayMvpNoticeSeen,
  MvpQuestionId,
  MvpStateResult,
  saveUsername,
  submitMvpVote,
} from './game/mvp';
import {
  BrowserNotifPermission,
  DailyPushStatus,
  getBrowserNotificationPermission,
  getDailyPushStatus,
  pingPushHeartbeat,
  registerPwaServiceWorker,
  requestBrowserNotificationPermission,
  sendBrowserHungerNotification,
  sendTestDailyPush,
  subscribeToDailyPushReminders,
  syncDocumentTitleAlert,
  unsubscribeFromDailyPushReminders,
} from './game/notifications';
import {
  clearSavedGame,
  fetchCloudSave,
  hasMeaningfulProgress,
  loadSavedGame,
  pushCloudSave,
  restoreLocalQuizDeck,
  saveGameBundle,
  SavedGameBundle,
  shouldPreferCloudSave,
} from './game/persistence';
import {
  applyFeedAction,
  applyFutsalMatchReward,
  applyFutsalMatchWagerStart,
  applyHeadJuggleReward,
  applyPlayCompletedReward,
  applyPrankAction,
  applyQuizCorrect,
  applyQuizWrong,
  MATCH_WAGER_EUR,
  tickPetSimulation,
} from './game/simulation';
import { loadCharacterSprites } from './game/spriteExtractor';
import {
  AlertItem,
  AlertSeverity,
  BallSkinId,
  CanvasCommand,
  CharacterId,
  FaceAccessoryId,
  FoodId,
  FoodItem,
  FutsalQuestion,
  GamePhase,
  HeadAccessoryId,
  PetState,
  ShopItem,
  SimSpeed,
  SpriteSet,
} from './game/types';

type ActiveModal =
  | 'none'
  | 'evolution'
  | 'play_hub'
  | 'futsal_match'
  | 'quiz'
  | 'play'
  | 'alerts'
  | 'shop'
  | 'mvp'
  | 'migration'
  | 'dev';

export default function App() {
  const bootState = useMemo(() => {
    const localSave = loadSavedGame();
    const localUsername = loadSavedUsername();
    const localHasProgress = Boolean(
      localSave && hasMeaningfulProgress(localSave.pet)
    );
    const urlMigration = consumeMigrationFromWindowUrl();

    if (urlMigration && urlMigration.ok && !localHasProgress) {
      const imported = urlMigration.data;
      const effectiveUser =
        imported.username.length >= 2 ? imported.username : localUsername;
      return {
        initialSave: imported.save,
        initialUsername: effectiveUser,
        autoImported: imported as MigrationPayloadV1 | null,
        pendingImport: null as MigrationPayloadV1 | null,
        importError: null as string | null,
      };
    }

    if (urlMigration && urlMigration.ok && localHasProgress) {
      return {
        initialSave: localSave,
        initialUsername: localUsername,
        autoImported: null as MigrationPayloadV1 | null,
        pendingImport: urlMigration.data as MigrationPayloadV1 | null,
        importError: null as string | null,
      };
    }

    if (urlMigration && !urlMigration.ok) {
      return {
        initialSave: localSave,
        initialUsername: localUsername,
        autoImported: null as MigrationPayloadV1 | null,
        pendingImport: null as MigrationPayloadV1 | null,
        importError: urlMigration.error,
      };
    }

    return {
      initialSave: localSave,
      initialUsername: localUsername,
      autoImported: null as MigrationPayloadV1 | null,
      pendingImport: null as MigrationPayloadV1 | null,
      importError: null as string | null,
    };
  }, []);

  const initialSave = bootState.initialSave;

  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [pet, setPet] = useState<PetState>(
    () => initialSave?.pet ?? INITIAL_PET_STATE()
  );
  const [hasSavedProgress, setHasSavedProgress] = useState<boolean>(() =>
    Boolean(initialSave && hasMeaningfulProgress(initialSave.pet))
  );
  const [sprites, setSprites] = useState<SpriteSet | null>(null);

  const [activeModal, setActiveModal] = useState<ActiveModal>(() =>
    bootState.pendingImport || bootState.importError ? 'migration' : 'none'
  );
  const [pendingMigrationImport, setPendingMigrationImport] =
    useState<MigrationPayloadV1 | null>(bootState.pendingImport);
  const [migrationInitError, setMigrationInitError] = useState<string | null>(
    bootState.importError
  );
  const [username, setUsername] = useState<string>(
    () => bootState.initialUsername
  );
  const [identityModalOpen, setIdentityModalOpen] = useState<boolean>(() =>
    Boolean(
      !bootState.initialUsername &&
        !bootState.pendingImport &&
        !bootState.importError
    )
  );
  const [mvpState, setMvpState] = useState<MvpStateResult | null>(null);
  const [mvpLoading, setMvpLoading] = useState<boolean>(false);
  const [mvpSubmitting, setMvpSubmitting] = useState<boolean>(false);
  const [foodTrayOpen, setFoodTrayOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 640 : true
  );
  const [muted, setMuted] = useState<boolean>(false);
  const [simSpeed, setSimSpeed] = useState<SimSpeed>(
    () => initialSave?.simSpeed ?? 1
  );

  // Notification state
  const [alerts, setAlerts] = useState<AlertItem[]>(
    () => initialSave?.alerts ?? []
  );
  const [activeToast, setActiveToast] = useState<AlertItem | null>(null);
  const [browserPermission, setBrowserPermission] =
    useState<BrowserNotifPermission>(() => getBrowserNotificationPermission());
  const [browserNotifsEnabled, setBrowserNotifsEnabled] = useState<boolean>(
    () => initialSave?.browserNotifsEnabled ?? false
  );
  const [soundAlertsEnabled, setSoundAlertsEnabled] = useState<boolean>(
    () => initialSave?.soundAlertsEnabled ?? true
  );
  const [dailyPushStatus, setDailyPushStatus] =
    useState<DailyPushStatus | null>(null);
  const [dailyPushBusy, setDailyPushBusy] = useState(false);
  const [dailyPushFeedback, setDailyPushFeedback] = useState<string | null>(
    null
  );

  const [foodCooldowns, setFoodCooldowns] = useState<Record<FoodId, number>>({
    manzana: 0,
    cocacola: 0,
    aguacate: 0,
    hamburguesa: 0,
    pollo: 0,
  });
  const [prankCooldown, setPrankCooldown] = useState<number>(0);
  const [triggerJuggleSeq, setTriggerJuggleSeq] = useState<number>(0);
  const [exitJuggleSeq, setExitJuggleSeq] = useState<number>(0);
  const [juggleState, setJuggleState] = useState<JuggleHudState>({
    active: false,
    score: 0,
    level: 1,
  });
  const [juggleSummary, setJuggleSummary] =
    useState<HeadJuggleSummaryData | null>(null);
  const [pendingMatchRoom, setPendingMatchRoom] = useState<string | null>(() => {
    try {
      const url = new URL(window.location.href);
      const code = (url.searchParams.get('matchRoom') || '').trim().toUpperCase();
      if (code) {
        url.searchParams.delete('matchRoom');
        window.history.replaceState({}, '', url.pathname + url.search);
        return code;
      }
    } catch {
      // ignore invalid URL
    }
    return null;
  });
  const [activeMatchRoom, setActiveMatchRoom] = useState<string | null>(null);
  const [command, setCommand] = useState<CanvasCommand | null>(null);

  const commandSeqRef = useRef(1);
  const lastPrankIdxRef = useRef(-1);
  const lastTelemetrySyncRef = useRef(0);
  const cloudSaveTimerRef = useRef<number | null>(null);
  const cloudSyncSeqRef = useRef(0);
  const lastCloudSyncedUserRef = useRef<string>(
    bootState.autoImported && bootState.initialUsername.length >= 2
      ? bootState.initialUsername
      : ''
  );
  const bootAutoImportHandledRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);
  const petRef = useRef<PetState>(pet);
  petRef.current = pet;
  const alertsRef = useRef<AlertItem[]>(alerts);
  alertsRef.current = alerts;
  const usernameRef = useRef<string>(username);
  usernameRef.current = username;
  const notifsConfigRef = useRef({
    browserNotifsEnabled,
    soundAlertsEnabled,
    simSpeed,
    phase,
  });
  notifsConfigRef.current = {
    browserNotifsEnabled,
    soundAlertsEnabled,
    simSpeed,
    phase,
  };

  const alertFlagsRef = useRef({
    warned45: pet.hunger < 45,
    warned25: pet.hunger < 25,
    warned10: pet.hunger < 10,
    warnedFun35: pet.fun < MIN_FUN_THRESHOLD,
    lastCriticalReminderAt: 0,
  });

  useEffect(() => {
    let mounted = true;
    loadCharacterSprites(pet.equippedCharacter).then((set) => {
      if (mounted) setSprites(set);
    });
    return () => {
      mounted = false;
    };
  }, [pet.equippedCharacter]);

  const refreshDailyPushStatus = useCallback(async () => {
    const status = await getDailyPushStatus();
    setDailyPushStatus(status);
  }, []);

  const refreshMvpState = useCallback(async (voter?: string) => {
    const nameToUse = (voter ?? username).trim();
    setMvpLoading(true);
    try {
      const state = await fetchMvpState(nameToUse);
      setMvpState(state);
    } finally {
      setMvpLoading(false);
    }
  }, [username]);

  useEffect(() => {
    refreshMvpState(username);
  }, [username, refreshMvpState]);

  useEffect(() => {
    registerPwaServiceWorker().then(() => {
      refreshDailyPushStatus();
      pingPushHeartbeat();
    });

    const unlockAudio = () => {
      soundEngine.unlock();
    };
    window.addEventListener('pointerdown', unlockAudio, { once: true, passive: true });
    window.addEventListener('touchstart', unlockAudio, { once: true, passive: true });

    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('touchstart', unlockAudio);
    };
  }, [refreshDailyPushStatus]);

  const issueCommand = useCallback((cmd: Omit<CanvasCommand, 'id'>) => {
    commandSeqRef.current += 1;
    setCommand({ ...cmd, id: commandSeqRef.current });
  }, []);

  const pushAlert = useCallback(
    (
      title: string,
      message: string,
      severity: AlertSeverity,
      opts?: { sendBrowser?: boolean; playSound?: boolean; urgentSound?: boolean }
    ) => {
      const item: AlertItem = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: Date.now(),
        title,
        message,
        severity,
        read: false,
      };
      setAlerts((prev) => [item, ...prev].slice(0, 25));
      setActiveToast(item);

      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(
        () => {
          setActiveToast((curr) => (curr?.id === item.id ? null : curr));
        },
        severity === 'critical' ? 8000 : 5000
      );

      if (opts?.playSound && soundAlertsEnabled && !soundEngine.isMuted()) {
        soundEngine.playHungerAlert(Boolean(opts.urgentSound));
      }

      if (opts?.sendBrowser && browserNotifsEnabled) {
        const iconUrl =
          severity === 'critical'
            ? sprites?.dataUrls.muy_enfadado
            : severity === 'warning'
              ? sprites?.dataUrls.enfadado
              : sprites?.dataUrls.contento;
        sendBrowserHungerNotification(title, message, iconUrl);
      }
    },
    [browserNotifsEnabled, soundAlertsEnabled, sprites]
  );

  const buildCurrentBundle = useCallback(
    (): SavedGameBundle => ({
      pet: petRef.current,
      alerts: alertsRef.current,
      browserNotifsEnabled: notifsConfigRef.current.browserNotifsEnabled,
      soundAlertsEnabled: notifsConfigRef.current.soundAlertsEnabled,
      simSpeed: notifsConfigRef.current.simSpeed,
    }),
    []
  );

  const applySavedBundle = useCallback(
    (bundle: SavedGameBundle, quizDeck?: unknown) => {
      petRef.current = bundle.pet;
      setPet(bundle.pet);
      alertsRef.current = bundle.alerts;
      setAlerts(bundle.alerts);
      setBrowserNotifsEnabled(bundle.browserNotifsEnabled);
      setSoundAlertsEnabled(bundle.soundAlertsEnabled);
      setSimSpeed(bundle.simSpeed);
      setHasSavedProgress(hasMeaningfulProgress(bundle.pet));
      alertFlagsRef.current = {
        warned45: bundle.pet.hunger < 45,
        warned25: bundle.pet.hunger < 25,
        warned10: bundle.pet.hunger < 10,
        warnedFun35: bundle.pet.fun < MIN_FUN_THRESHOLD,
        lastCriticalReminderAt: 0,
      };
      saveGameBundle(bundle);
      if (quizDeck) {
        restoreLocalQuizDeck(quizDeck);
      }
    },
    []
  );

  const syncWithCloudSave = useCallback(
    async (
      targetUsername: string,
      options?: { isIdentityChange?: boolean }
    ) => {
      const cleaned = targetUsername.trim();
      if (cleaned.length < 2) return;

      const seq = ++cloudSyncSeqRef.current;
      const localBundle = loadSavedGame() ?? buildCurrentBundle();
      const cloudRes = await fetchCloudSave(cleaned);
      if (seq !== cloudSyncSeqRef.current || !cloudRes.ok) return;

      if (cloudRes.found && cloudRes.bundle) {
        if (
          shouldPreferCloudSave(
            localBundle,
            cloudRes.bundle,
            cloudRes.updatedAt ?? 0,
            options
          )
        ) {
          applySavedBundle(cloudRes.bundle, cloudRes.quizDeck);
          if (hasMeaningfulProgress(cloudRes.bundle.pet)) {
            pushAlert(
              'Progreso recuperado de la nube',
              `Nivel ${cloudRes.bundle.pet.level} · ${cloudRes.bundle.pet.money} € cargados para ${cleaned}.`,
              'info',
              { sendBrowser: false, playSound: false }
            );
          }
          return;
        }
      }

      if (hasMeaningfulProgress(localBundle.pet)) {
        const pushRes = await pushCloudSave(cleaned, localBundle, {
          deviceId: getOrCreateDeviceId(),
        });
        if (
          seq === cloudSyncSeqRef.current &&
          pushRes.preservedExisting &&
          pushRes.restoredBundle
        ) {
          applySavedBundle(pushRes.restoredBundle, pushRes.restoredQuizDeck);
        }
      }
    },
    [applySavedBundle, buildCurrentBundle, pushAlert]
  );

  useEffect(() => {
    const cleaned = username.trim();
    if (cleaned.length < 2) return;
    if (lastCloudSyncedUserRef.current === cleaned) return;
    lastCloudSyncedUserRef.current = cleaned;
    void syncWithCloudSave(cleaned);
  }, [username, syncWithCloudSave]);

  const emitTelemetry = useCallback(
    (
      eventType: TelemetryEventType,
      targetPet: PetState = petRef.current,
      detail?: Record<string, unknown>,
      overrideUsername?: string
    ) => {
      const currentMood = getMoodFromState(
        targetPet.hunger,
        targetPet.anger,
        targetPet.fun
      );
      trackTelemetryEvent(eventType, {
        username: overrideUsername !== undefined ? overrideUsername : username,
        stats: buildStatsSnapshot(targetPet, currentMood, simSpeed),
        detail,
      });
    },
    [username, simSpeed]
  );

  const applyImportedMigration = useCallback(
    (imported: MigrationPayloadV1) => {
      const freshSave: SavedGameBundle = {
        ...imported.save,
        pet: {
          ...imported.save.pet,
          lastSavedAt: Date.now(),
        },
      };
      applySavedBundle(freshSave, imported.quizDeck);

      const candidateName =
        imported.username.trim().length >= 2
          ? imported.username.trim()
          : usernameRef.current.trim();
      const savedUser =
        candidateName.length >= 2 ? saveUsername(candidateName) : '';

      if (savedUser.length >= 2) {
        lastCloudSyncedUserRef.current = savedUser;
        usernameRef.current = savedUser;
        setUsername(savedUser);
        setIdentityModalOpen(false);
        void pushCloudSave(savedUser, freshSave, {
          deviceId: getOrCreateDeviceId(),
          forceReset: true,
        });
        emitTelemetry(
          'identify',
          freshSave.pet,
          { migratedFrom: 'netlify' },
          savedUser
        );
      } else {
        setIdentityModalOpen(true);
      }

      setPendingMigrationImport(null);
      setMigrationInitError(null);
      setActiveModal('none');
      pushAlert(
        'Partida migrada desde Netlify',
        `Nivel ${freshSave.pet.level} · ${freshSave.pet.money} € recuperados en Cloudflare.`,
        'info',
        { sendBrowser: false, playSound: false }
      );
    },
    [applySavedBundle, emitTelemetry, pushAlert]
  );

  useEffect(() => {
    if (bootAutoImportHandledRef.current || !bootState.autoImported) return;
    bootAutoImportHandledRef.current = true;
    applyImportedMigration(bootState.autoImported);
  }, [bootState.autoImported, applyImportedMigration]);

  // Track initial session entry & sync stats when leaving/hiding tab
  useEffect(() => {
    const currentMood = getMoodFromState(
      petRef.current.hunger,
      petRef.current.anger,
      petRef.current.fun
    );
    trackSessionEntryOnce(
      username,
      buildStatsSnapshot(petRef.current, currentMood, simSpeed)
    );
  }, [username, simSpeed]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        emitTelemetry('stats_sync');
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () =>
      document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [emitTelemetry]);

  const handleGrowthEvents = useCallback(
    (outcome: {
      leveledUp: boolean;
      evolved: boolean;
      newLevel: number;
      newStageName: string;
      newStageTier: number;
    }) => {
      if (outcome.evolved) {
        soundEngine.playEvolution();
        issueCommand({
          type: 'EVOLVE',
          label: `¡Ascenso! ${outcome.newStageName}`,
          tier: outcome.newStageTier,
        });
        pushAlert(
          `¡Ascenso de categoría: ${outcome.newStageName}!`,
          `Entrenagochy llegó al nivel ${outcome.newLevel} y mejoró su pabellón 40×20.`,
          'evolution',
          { sendBrowser: true, playSound: false }
        );
        emitTelemetry('evolution', petRef.current, {
          newLevel: outcome.newLevel,
          stageName: outcome.newStageName,
        });
      } else if (outcome.leveledUp) {
        soundEngine.playLevelUp();
        issueCommand({
          type: 'LEVEL_UP',
          label: `¡Nivel ${outcome.newLevel}!`,
        });
        emitTelemetry('level_up', petRef.current, {
          newLevel: outcome.newLevel,
        });
      }
    },
    [issueCommand, pushAlert, emitTelemetry]
  );

  // Core simulation tick (4x/sec while PLAYING; paused inside Quiz, Play, Shop and MVP modals)
  useEffect(() => {
    if (
      phase !== 'PLAYING' ||
      activeModal === 'play_hub' ||
      activeModal === 'futsal_match' ||
      activeModal === 'quiz' ||
      activeModal === 'play' ||
      activeModal === 'shop' ||
      activeModal === 'mvp' ||
      Boolean(juggleSummary)
    ) {
      return;
    }

    let lastTickAt = Date.now();

    const stepSimulation = () => {
      const current = petRef.current;
      if (current.hunger <= 0) {
        lastTickAt = Date.now();
        return;
      }

      const now = Date.now();
      const dtSec = Math.min(48 * 3600, Math.max(0, (now - lastTickAt) / 1000));
      if (dtSec < 0.05) return;
      lastTickAt = now;

      const outcome = tickPetSimulation(current, dtSec, simSpeed);
      petRef.current = outcome.pet;
      setPet(outcome.pet);

      const nextHunger = outcome.pet.hunger;
      const nextFun = outcome.pet.fun;
      const flags = alertFlagsRef.current;

      if (nextHunger >= 49) flags.warned45 = false;
      if (nextHunger >= 29) flags.warned25 = false;
      if (nextHunger >= 14) flags.warned10 = false;
      if (nextFun >= MIN_FUN_THRESHOLD + 5) flags.warnedFun35 = false;

      if (outcome.died) {
        soundEngine.playGameOver();
        setPhase('GAME_OVER');
        setActiveModal('none');
        emitTelemetry('game_over', outcome.pet);
        pushAlert(
          'El míster se quedó sin energía',
          'La energía llegó al 0%. Puedes revivirlo cuando quieras.',
          'critical',
          { sendBrowser: true, playSound: false }
        );
        return;
      }

      if (nextFun < MIN_FUN_THRESHOLD && !flags.warnedFun35) {
        flags.warnedFun35 = true;
        pushAlert(
          '¡Entrenagochy necesita diversión!',
          'Su diversión bajó del mínimo (35%) y ahora la energía cae más rápido. ¡Pulsa Jugar!',
          'warning',
          { sendBrowser: false, playSound: true, urgentSound: false }
        );
      }

      if (nextHunger < 10 && !flags.warned10) {
        flags.warned10 = true;
        flags.warned25 = true;
        flags.warned45 = true;
        flags.lastCriticalReminderAt = now;
        issueCommand({
          type: 'HUNGER_PING',
          label: '¡¡ME QUEDO SIN ENERGÍA!!',
        });
        pushAlert(
          '¡Último aviso de energía!',
          'Entrenagochy bajó del 10% de energía. ¡Compra comida ya!',
          'critical',
          { sendBrowser: true, playSound: true, urgentSound: true }
        );
      } else if (nextHunger < 25 && !flags.warned25) {
        flags.warned25 = true;
        flags.warned45 = true;
        flags.lastCriticalReminderAt = now;
        issueCommand({
          type: 'HUNGER_PING',
          label: '¡¡NECESITO ENERGÍA YA!!',
        });
        pushAlert(
          '¡Energía muy baja!',
          'Su energía bajó del 25%. Necesita comida urgente.',
          'critical',
          { sendBrowser: true, playSound: true, urgentSound: true }
        );
      } else if (nextHunger < 45 && !flags.warned45) {
        flags.warned45 = true;
        issueCommand({
          type: 'HUNGER_PING',
          label: '¡Oye, me falta energía!',
        });
        pushAlert(
          'Entrenagochy tiene poca energía',
          'Bajó del 45% de energía. Dale de comer o juega al Quiz / Toques para ganar €.',
          'warning',
          { sendBrowser: true, playSound: true, urgentSound: false }
        );
      } else if (
        nextHunger < 25 &&
        now - flags.lastCriticalReminderAt > 25000
      ) {
        flags.lastCriticalReminderAt = now;
        issueCommand({
          type: 'HUNGER_PING',
          label: '¡Sigo esperando comida!',
        });
        pushAlert(
          'Recordatorio de energía crítica',
          `Entrenagochy está al ${Math.ceil(nextHunger)}% de energía. ¡Aliméntalo antes de que llegue a 0%!`,
          'critical',
          { sendBrowser: true, playSound: true, urgentSound: true }
        );
      }

      if (outcome.leveledUp || outcome.evolved) {
        handleGrowthEvents(outcome);
      }
    };

    const timer = window.setInterval(stepSimulation, 250);
    const onResumeVisibility = () => {
      if (!document.hidden) {
        stepSimulation();
      }
    };
    document.addEventListener('visibilitychange', onResumeVisibility);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onResumeVisibility);
    };
  }, [phase, activeModal, simSpeed, handleGrowthEvents, issueCommand, pushAlert]);

  // Cooldown decay ticker (100ms)
  useEffect(() => {
    const id = window.setInterval(() => {
      setFoodCooldowns((prev) => {
        let changed = false;
        const next = { ...prev };
        (Object.keys(prev) as FoodId[]).forEach((k) => {
          if (prev[k] > 0) {
            next[k] = Math.max(0, prev[k] - 0.1);
            changed = true;
          }
        });
        return changed ? next : prev;
      });
      setPrankCooldown((prev) => (prev > 0 ? Math.max(0, prev - 0.1) : 0));
    }, 100);
    return () => window.clearInterval(id);
  }, []);

  // Persist progress (localStorage immediately + debounced Cloudflare D1 sync)
  useEffect(() => {
    if (phase === 'TITLE_MENU') return;
    const bundle: SavedGameBundle = {
      pet,
      alerts,
      browserNotifsEnabled,
      soundAlertsEnabled,
      simSpeed,
    };
    saveGameBundle(bundle);
    setHasSavedProgress(hasMeaningfulProgress(pet));
    const now = Date.now();
    if (now - lastTelemetrySyncRef.current >= 20000) {
      lastTelemetrySyncRef.current = now;
      emitTelemetry('stats_sync', pet);
    }

    const activeUser = username.trim();
    if (activeUser.length >= 2) {
      if (cloudSaveTimerRef.current) {
        window.clearTimeout(cloudSaveTimerRef.current);
      }
      cloudSaveTimerRef.current = window.setTimeout(() => {
        void pushCloudSave(activeUser, buildCurrentBundle(), {
          deviceId: getOrCreateDeviceId(),
        }).then((res) => {
          if (res.preservedExisting && res.restoredBundle) {
            applySavedBundle(res.restoredBundle, res.restoredQuizDeck);
          }
        });
      }, 3000);
    }

    return () => {
      if (cloudSaveTimerRef.current) {
        window.clearTimeout(cloudSaveTimerRef.current);
      }
    };
  }, [
    pet.level,
    pet.xp,
    pet.totalXp,
    pet.money,
    pet.mealsFed,
    pet.petsGiven,
    pet.questionsRight,
    pet.questionsWrong,
    pet.bestHeaders,
    pet.playsCompleted,
    pet.pranksPulled,
    pet.evolutionCount,
    pet.ownedItems.length,
    pet.equippedCharacter,
    pet.equippedHead,
    pet.equippedFace,
    pet.equippedBall,
    Math.floor(pet.hunger / 5),
    Math.floor(pet.fun / 5),
    alerts.length,
    browserNotifsEnabled,
    soundAlertsEnabled,
    simSpeed,
    phase,
    username,
    emitTelemetry,
    buildCurrentBundle,
    applySavedBundle,
  ]);

  useEffect(() => {
    syncDocumentTitleAlert(pet.hunger, phase === 'PLAYING');
  }, [Math.floor(pet.hunger), phase]);

  // Automatic Monday MVP voting reminder (once per week when user hasn't voted yet)
  useEffect(() => {
    if (phase !== 'PLAYING' || !mvpState || !username) return;
    const { isMonday, hasVoted, summary } = mvpState;
    if (isMonday && !hasVoted && !hasSeenMondayMvpNotice(summary.weekId)) {
      markMondayMvpNoticeSeen(summary.weekId);
      pushAlert(
        '🏆 ¡Lunes de votación MVP!',
        'Vota las 6 preguntas del partido y descubre quién lidera el MVP de la semana.',
        'evolution',
        { sendBrowser: true, playSound: false }
      );
    }
  }, [phase, mvpState, username, pushAlert]);

  // Deep-link from Monday Push notification (/?open=mvp)
  useEffect(() => {
    if (phase !== 'PLAYING' || !username) return;
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get('open') === 'mvp') {
        url.searchParams.delete('open');
        window.history.replaceState({}, '', url.pathname + url.search);
        setActiveModal('mvp');
        refreshMvpState(username);
      }
    } catch {
      // ignore invalid URL
    }
  }, [phase, username, refreshMvpState]);

  // Direct invite link to 1v1 Futsal match (/?matchRoom=XXXX)
  useEffect(() => {
    if (!pendingMatchRoom || !username) return;
    if (phase === 'TITLE_MENU') {
      setPhase('PLAYING');
    }
    setActiveMatchRoom(pendingMatchRoom);
    setPendingMatchRoom(null);
    setActiveModal('futsal_match');
  }, [pendingMatchRoom, username, phase]);

  const handleSaveUsername = useCallback(
    (name: string) => {
      soundEngine.playUiClick();
      const prevUsername = usernameRef.current.trim();
      const saved = saveUsername(name);
      if (
        prevUsername.length >= 2 &&
        prevUsername !== saved &&
        hasMeaningfulProgress(petRef.current)
      ) {
        void pushCloudSave(prevUsername, buildCurrentBundle(), {
          deviceId: getOrCreateDeviceId(),
        });
      }
      lastCloudSyncedUserRef.current = saved;
      setUsername(saved);
      setIdentityModalOpen(false);
      refreshMvpState(saved);
      emitTelemetry('identify', petRef.current, { savedName: saved }, saved);
      void syncWithCloudSave(saved, {
        isIdentityChange: Boolean(prevUsername && prevUsername !== saved),
      });
    },
    [refreshMvpState, emitTelemetry, syncWithCloudSave, buildCurrentBundle]
  );

  const handleOpenMvpModal = useCallback(() => {
    soundEngine.playUiClick();
    if (!username) {
      setIdentityModalOpen(true);
      return;
    }
    setActiveModal('mvp');
    refreshMvpState(username);
  }, [username, refreshMvpState]);

  const handleSubmitMvpVote = useCallback(
    async (answers: Record<MvpQuestionId, CharacterId>) => {
      if (!username) {
        setIdentityModalOpen(true);
        return { ok: false, error: 'Primero indica tu nombre de usuario.' };
      }
      setMvpSubmitting(true);
      try {
        const res = await submitMvpVote(
          username,
          answers,
          getOrCreateDeviceId()
        );
        setMvpState(res);
        if (res.ok) {
          soundEngine.playCashReward();
          if (res.source === 'local') {
            emitTelemetry('mvp_vote', petRef.current, {
              weekId: res.summary.weekId,
              source: 'local',
              answers,
            });
          }
          return { ok: true };
        }
        return { ok: false, error: res.error };
      } finally {
        setMvpSubmitting(false);
      }
    },
    [username, emitTelemetry]
  );

  // Flush localStorage & cloud save immediately when mobile browser backgrounds or closes the tab/PWA
  useEffect(() => {
    const flushSave = () => {
      pingPushHeartbeat();
      const cfg = notifsConfigRef.current;
      if (cfg.phase === 'TITLE_MENU') return;
      const bundle: SavedGameBundle = {
        pet: petRef.current,
        alerts: alertsRef.current,
        browserNotifsEnabled: cfg.browserNotifsEnabled,
        soundAlertsEnabled: cfg.soundAlertsEnabled,
        simSpeed: cfg.simSpeed,
      };
      saveGameBundle(bundle);
      const activeUser = usernameRef.current.trim();
      if (activeUser.length >= 2) {
        void pushCloudSave(activeUser, bundle, {
          deviceId: getOrCreateDeviceId(),
          keepalive: true,
        });
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        flushSave();
      } else {
        pingPushHeartbeat();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', flushSave);
    window.addEventListener('beforeunload', flushSave);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', flushSave);
      window.removeEventListener('beforeunload', flushSave);
    };
  }, []);

  // Buy & toss food
  const triggerFeed = useCallback(
    (food: FoodItem) => {
      if (phase !== 'PLAYING' || petRef.current.hunger <= 0) return;
      if (foodCooldowns[food.id] > 0) return;

      if (petRef.current.money < food.price) {
        soundEngine.playWrongBuzzer();
        pushAlert(
          `Sin saldo suficiente (${food.price} €)`,
          `Tienes ${petRef.current.money} €. Juega al Quiz táctico o a Toques de cabeza para ganar dinero.`,
          'info',
          { sendBrowser: false, playSound: false }
        );
        return;
      }

      const afterBuy: PetState = {
        ...petRef.current,
        money: petRef.current.money - food.price,
      };
      petRef.current = afterBuy;
      setPet(afterBuy);

      soundEngine.playThrowFood();
      setFoodCooldowns((prev) => ({ ...prev, [food.id]: food.cooldownSec }));
      issueCommand({ type: 'FEED', food });
    },
    [phase, foodCooldowns, issueCommand, pushAlert]
  );

  const handleFoodConsumed = useCallback(
    (food: FoodItem) => {
      soundEngine.playEatCrunch();
      const outcome = applyFeedAction(petRef.current, food);
      petRef.current = outcome.pet;
      setPet(outcome.pet);
      emitTelemetry('feed', outcome.pet, { foodId: food.id });

      if (outcome.pet.hunger >= 45) {
        setActiveToast((curr) =>
          curr && (curr.severity === 'warning' || curr.severity === 'critical')
            ? null
            : curr
        );
      }
      if (outcome.leveledUp || outcome.evolved) {
        handleGrowthEvents(outcome);
      }
    },
    [handleGrowthEvents, emitTelemetry]
  );

  // Futsal Quiz outcomes
  const handleQuizCorrect = useCallback(
    (question: FutsalQuestion) => {
      soundEngine.playCashReward();
      const outcome = applyQuizCorrect(petRef.current, question);
      petRef.current = outcome.pet;
      setPet(outcome.pet);
      emitTelemetry('quiz_correct', outcome.pet, { questionId: question.id });

      issueCommand({
        type: 'QUIZ_CORRECT',
        label: '¡Eso es leer el 40×20!',
        sublabel: `+${outcome.earnedMoney ?? question.rewardMoney} € · +${question.rewardXp} XP`,
      });

      if (outcome.leveledUp || outcome.evolved) {
        handleGrowthEvents(outcome);
      }
    },
    [issueCommand, handleGrowthEvents, emitTelemetry]
  );

  const handleQuizWrong = useCallback(
    (shout: string) => {
      soundEngine.playWrongBuzzer();
      window.setTimeout(() => soundEngine.playCoachWhistleAngry(), 180);

      const angered = applyQuizWrong(petRef.current);
      petRef.current = angered;
      setPet(angered);
      emitTelemetry('quiz_wrong', angered);

      issueCommand({
        type: 'QUIZ_WRONG',
        label: shout,
      });
    },
    [issueCommand, emitTelemetry]
  );

  // Head Juggling Mini-game reward outcome
  const handleHeadJuggleFinished = useCallback(
    (
      headers: number,
      meta?: { reason: 'drop' | 'hazard' | 'exit'; hazardKind?: 'cone' | 'shoe' }
    ) => {
      const outcome = applyHeadJuggleReward(petRef.current, headers);
      petRef.current = outcome.pet;
      setPet(outcome.pet);
      if (outcome.isNewRecord) {
        emitTelemetry('header_record', outcome.pet, { headers });
      } else if (headers > 0) {
        emitTelemetry('stats_sync', outcome.pet);
      }

      const earnedMoney = outcome.earnedMoney ?? 0;
      if (earnedMoney > 0) {
        soundEngine.playCashReward();
        issueCommand({
          type: 'HEADER_REWARD',
          label: outcome.isNewRecord
            ? `¡Nuevo récord: ${headers} toques!`
            : `¡${headers} toques de cabeza!`,
          sublabel: `+${earnedMoney} € · -${outcome.fatigueCost}% energía`,
        });
      }

      if (outcome.leveledUp || outcome.evolved) {
        handleGrowthEvents(outcome);
      }

      if (meta && (meta.reason === 'drop' || meta.reason === 'hazard')) {
        setJuggleSummary({
          score: headers,
          bestHeaders: outcome.pet.bestHeaders,
          isNewRecord: outcome.isNewRecord,
          earnedMoney,
          xpEarned: outcome.xpEarned,
          fatigueCost: outcome.fatigueCost,
          funGain: outcome.funGain,
          reason: meta.reason,
          hazardKind: meta.hazardKind,
        });
      }

      return {
        earnedMoney,
        xpEarned: outcome.xpEarned,
        isNewRecord: outcome.isNewRecord,
        fatigueCost: outcome.fatigueCost,
        funGain: outcome.funGain,
      };
    },
    [issueCommand, handleGrowthEvents, emitTelemetry]
  );

  // Tactical Play Builder ("Jugar") completion reward
  const handlePlayCompleted = useCallback(
    (summary: PlayCompletionSummary) => {
      const outcome = applyPlayCompletedReward(petRef.current, {
        stepsCount: summary.stepsCount,
        hadMistakes: summary.hadMistakes,
        mistakesCount: summary.mistakesCount,
      });
      petRef.current = outcome.pet;
      setPet(outcome.pet);
      emitTelemetry('play_completed', outcome.pet, {
        playName: summary.playName,
        hadMistakes: summary.hadMistakes,
      });

      if (outcome.pet.fun >= MIN_FUN_THRESHOLD) {
        alertFlagsRef.current.warnedFun35 = false;
        setActiveToast((curr) =>
          curr && curr.title.includes('diversión') ? null : curr
        );
      }

      const earnedMoney = outcome.earnedMoney ?? 0;
      issueCommand({
        type: 'PLAY_REWARD',
        label: `¡Jugada ${summary.playName} clavada!`,
        sublabel:
          outcome.funGain > 0
            ? `+${outcome.funGain}% Diversión · +${earnedMoney} €`
            : `Diversión 100% · +${earnedMoney} €`,
      });

      if (outcome.leveledUp || outcome.evolved) {
        handleGrowthEvents(outcome);
      }

      return {
        funGain: outcome.funGain,
        xpEarned: outcome.xpEarned,
        earnedMoney,
        newFun: outcome.pet.fun,
      };
    },
    [issueCommand, handleGrowthEvents, emitTelemetry]
  );

  // Embedded Partido Futsal 40x20 online wager start (-20€)
  const handleFutsalMatchStarted = useCallback(() => {
    const wagerOutcome = applyFutsalMatchWagerStart(petRef.current);
    if (!wagerOutcome.ok) {
      soundEngine.playWrongBuzzer();
      pushAlert(
        `Necesitas ${MATCH_WAGER_EUR} € para el partido online`,
        `Tienes ${petRef.current.money} €. Responde preguntas en el Quiz o completa jugadas en la Pizarra para reunir ${MATCH_WAGER_EUR} €.`,
        'info',
        { sendBrowser: false, playSound: false }
      );
      return { ok: false, money: petRef.current.money };
    }
    petRef.current = wagerOutcome.pet;
    setPet(wagerOutcome.pet);
    return { ok: true, money: wagerOutcome.pet.money };
  }, [pushAlert]);

  // Embedded Partido Futsal 40x20 completion reward
  const handleFutsalMatchFinished = useCallback(
    (payload: FutsalMatchResultPayload) => {
      const isOnlineWager = payload.mode === 'online';
      const outcome = applyFutsalMatchReward(
        petRef.current,
        payload.result,
        isOnlineWager
      );
      petRef.current = outcome.pet;
      setPet(outcome.pet);
      emitTelemetry('play_completed', outcome.pet, {
        mode: 'futsal_match',
        matchType: isOnlineWager ? 'online_wager' : 'ai_free',
        result: payload.result,
        score: `${payload.myScore}-${payload.oppScore}`,
      });

      if (outcome.pet.fun >= MIN_FUN_THRESHOLD) {
        alertFlagsRef.current.warnedFun35 = false;
        setActiveToast((curr) =>
          curr && curr.title.includes('diversión') ? null : curr
        );
      }

      const earnedMoney = outcome.earnedMoney ?? 0;
      const resultHeading =
        payload.result === 'win'
          ? `¡Victoria ${payload.myScore}-${payload.oppScore}!`
          : payload.result === 'draw'
            ? `¡Empate ${payload.myScore}-${payload.oppScore}!`
            : `Buen partido (${payload.myScore}-${payload.oppScore})`;

      const moneyText = isOnlineWager
        ? payload.result === 'win'
          ? `+${earnedMoney} € (+${earnedMoney - MATCH_WAGER_EUR} € neto)`
          : payload.result === 'draw'
            ? `Recuperas ${earnedMoney} €`
            : `Apuesta -${MATCH_WAGER_EUR} €`
        : `+${earnedMoney} €`;

      issueCommand({
        type: 'PLAY_REWARD',
        label: resultHeading,
        sublabel:
          outcome.funGain > 0
            ? `+${outcome.funGain}% Diversión · ${moneyText}`
            : `${moneyText} · +${outcome.xpEarned} XP`,
      });

      if (outcome.leveledUp || outcome.evolved) {
        handleGrowthEvents(outcome);
      }

      return {
        funGain: outcome.funGain,
        xpEarned: outcome.xpEarned,
        earnedMoney,
      };
    },
    [issueCommand, handleGrowthEvents, emitTelemetry]
  );

  // Compact always-visible prank button handler
  const handlePullPrank = useCallback(() => {
    if (phase !== 'PLAYING' || petRef.current.hunger <= 0) return;
    if (prankCooldown > 0) return;

    let idx = Math.floor(Math.random() * COACH_PRANKS.length);
    if (idx === lastPrankIdxRef.current) {
      idx = (idx + 1) % COACH_PRANKS.length;
    }
    lastPrankIdxRef.current = idx;
    const prank = COACH_PRANKS[idx];

    soundEngine.playCoachWhistleAngry();
    setPrankCooldown(1.1);

    const prevFun = petRef.current.fun;
    const updated = applyPrankAction(petRef.current, prank);
    const funDrop = Math.max(0, Math.round(prevFun - updated.fun));
    petRef.current = updated;
    setPet(updated);
    emitTelemetry('prank', updated, { prankId: prank.id, funDrop });

    issueCommand({
      type: 'PRANK',
      prankVisual: prank.visual,
      label: prank.coachShout,
      sublabel:
        funDrop > 0
          ? `-${funDrop}% Diversión · ${prank.title}`
          : `Putada #${updated.pranksPulled}: ${prank.title}`,
    });
  }, [phase, prankCooldown, issueCommand, emitTelemetry]);

  // Buy or equip coach/ball customization item
  const handleBuyOrEquipItem = useCallback(
    (item: ShopItem) => {
      const current = petRef.current;
      const alreadyOwned =
        current.ownedItems.includes(item.id) || item.price === 0;

      if (!alreadyOwned && current.money < item.price) {
        soundEngine.playWrongBuzzer();
        pushAlert(
          `Te faltan ${item.price - current.money} € para ${item.name}`,
          'Responde preguntas en el Quiz o haz toques de cabeza para ganar más dinero.',
          'info',
          { sendBrowser: false, playSound: false }
        );
        return;
      }

      const nextOwned = alreadyOwned
        ? current.ownedItems
        : [...current.ownedItems, item.id];
      const nextMoney = alreadyOwned
        ? current.money
        : current.money - item.price;

      const updated: PetState = {
        ...current,
        money: nextMoney,
        ownedItems: nextOwned,
        equippedCharacter:
          item.category === 'character'
            ? (item.id as CharacterId)
            : current.equippedCharacter,
        equippedHead:
          item.category === 'head'
            ? (item.id as HeadAccessoryId)
            : current.equippedHead,
        equippedFace:
          item.category === 'face'
            ? (item.id as FaceAccessoryId)
            : current.equippedFace,
        equippedBall:
          item.category === 'ball'
            ? (item.id as BallSkinId)
            : current.equippedBall,
      };

      petRef.current = updated;
      setPet(updated);

      if (alreadyOwned) {
        soundEngine.playUiClick();
        if (item.category === 'character') {
          const ch = getCharacterById(item.id as CharacterId);
          issueCommand({
            type: 'PET',
            label: `¡${ch.name} salta a la pista!`,
          });
        }
      } else {
        soundEngine.playCashReward();
        issueCommand({
          type: 'PET',
          label:
            item.category === 'character'
              ? `¡Fichaje desbloqueado: ${item.name}!`
              : `¡Nuevo look: ${item.name}!`,
        });
      }
    },
    [issueCommand, pushAlert]
  );

  const handleStartContinue = useCallback(() => {
    soundEngine.playUiClick();
    if (petRef.current.hunger <= 0) {
      const fresh = INITIAL_PET_STATE();
      petRef.current = fresh;
      setPet(fresh);
      alertFlagsRef.current = {
        warned45: false,
        warned25: false,
        warned10: false,
        warnedFun35: false,
        lastCriticalReminderAt: 0,
      };
    }
    setPhase('PLAYING');
  }, []);

  const handleResetGame = useCallback(() => {
    soundEngine.playUiClick();
    clearSavedGame();
    const fresh = INITIAL_PET_STATE();
    petRef.current = fresh;
    setPet(fresh);
    setAlerts([]);
    setActiveToast(null);
    setActiveModal('none');
    setHasSavedProgress(false);
    alertFlagsRef.current = {
      warned45: false,
      warned25: false,
      warned10: false,
      warnedFun35: false,
      lastCriticalReminderAt: 0,
    };
    setPhase('PLAYING');
    issueCommand({ type: 'PET', label: '¡A calentar al 40×20!' });
    emitTelemetry('reset', fresh);
    const activeUser = usernameRef.current.trim();
    if (activeUser.length >= 2) {
      void pushCloudSave(
        activeUser,
        {
          pet: fresh,
          alerts: [],
          browserNotifsEnabled: notifsConfigRef.current.browserNotifsEnabled,
          soundAlertsEnabled: notifsConfigRef.current.soundAlertsEnabled,
          simSpeed: notifsConfigRef.current.simSpeed,
        },
        {
          deviceId: getOrCreateDeviceId(),
          forceReset: true,
        }
      );
    }
  }, [issueCommand, emitTelemetry]);

  const handleToggleMute = useCallback(() => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
    if (!next) soundEngine.playUiClick();
  }, [muted]);

  const handleRequestBrowserPermission = useCallback(async () => {
    soundEngine.playUiClick();
    const perm = await requestBrowserNotificationPermission();
    setBrowserPermission(perm);
    if (perm === 'granted') {
      setBrowserNotifsEnabled(true);
      sendBrowserHungerNotification(
        'Alertas de Entrenagochy activadas',
        'Te avisaremos en cuanto el míster necesite comida.',
        sprites?.dataUrls.contento
      );
    }
  }, [sprites]);

  const handleSendTestHungerAlert = useCallback(() => {
    issueCommand({
      type: 'HUNGER_PING',
      label: '¡Prueba de alerta: tengo hambre!',
    });
    pushAlert(
      'Alerta de prueba: Entrenagochy tiene hambre',
      'Así recibirás el aviso en pantalla, con timbre y en el navegador cuando necesite comida.',
      'warning',
      { sendBrowser: true, playSound: true, urgentSound: false }
    );
  }, [issueCommand, pushAlert]);

  const openModal = useCallback(
    (modal: ActiveModal) => {
      soundEngine.playUiClick();
      setActiveModal((curr) => (curr === modal ? 'none' : modal));
      if (modal === 'alerts') {
        setAlerts((prev) => prev.map((a) => ({ ...a, read: true })));
        setDailyPushFeedback(null);
        refreshDailyPushStatus();
      }
    },
    [refreshDailyPushStatus]
  );

  const handleEnableDailyPush = useCallback(async () => {
    soundEngine.playUiClick();
    setDailyPushBusy(true);
    setDailyPushFeedback(null);
    const res = await subscribeToDailyPushReminders();
    if (res.permission) {
      setBrowserPermission(res.permission);
      if (res.permission === 'granted') {
        setBrowserNotifsEnabled(true);
      }
    }
    if (!res.ok) {
      setDailyPushFeedback(res.error || 'No se pudieron activar los avisos.');
    } else {
      setDailyPushFeedback('¡Listo! Te avisará una vez al día cuando pasen 22 h sin entrar.');
    }
    await refreshDailyPushStatus();
    setDailyPushBusy(false);
  }, [refreshDailyPushStatus]);

  const handleDisableDailyPush = useCallback(async () => {
    soundEngine.playUiClick();
    setDailyPushBusy(true);
    setDailyPushFeedback(null);
    await unsubscribeFromDailyPushReminders();
    await refreshDailyPushStatus();
    setDailyPushFeedback('Recordatorios diarios desactivados en este dispositivo.');
    setDailyPushBusy(false);
  }, [refreshDailyPushStatus]);

  const handleSendTestDailyPush = useCallback(async () => {
    soundEngine.playUiClick();
    setDailyPushBusy(true);
    setDailyPushFeedback(null);
    const res = await sendTestDailyPush();
    setDailyPushFeedback(
      res.ok
        ? 'Push enviado. Debería aparecer en tu barra de notificaciones.'
        : res.error || 'No se pudo enviar la prueba.'
    );
    setDailyPushBusy(false);
  }, []);

  const handleToastQuickAction = useCallback(() => {
    if (activeToast?.title.includes('diversión')) {
      setActiveToast(null);
      openModal('play');
      return;
    }
    const affordable = [...FOOD_CATALOG]
      .reverse()
      .find((f) => f.price <= petRef.current.money && foodCooldowns[f.id] <= 0);
    if (affordable) {
      triggerFeed(affordable);
    } else {
      setActiveToast(null);
      openModal('quiz');
    }
  }, [activeToast, foodCooldowns, triggerFeed, openModal]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (phase === 'TITLE_MENU') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleStartContinue();
        }
        return;
      }

      if (e.key === 'm' || e.key === 'M') {
        handleToggleMute();
        return;
      }

      if (e.key === 'Escape') {
        if (activeModal !== 'none') {
          setActiveModal('none');
        } else if (phase === 'PLAYING') {
          setPhase('PAUSED');
        } else if (phase === 'PAUSED') {
          setPhase('PLAYING');
        }
        return;
      }

      if (e.key === 'p' || e.key === 'P') {
        if (phase === 'PLAYING' && activeModal === 'none') {
          setPhase('PAUSED');
        } else if (phase === 'PAUSED') {
          setPhase('PLAYING');
        }
        return;
      }

      if (phase === 'PLAYING' && activeModal === 'none') {
        if (e.key === 'j' || e.key === 'J') {
          openModal('play_hub');
          return;
        }
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < FOOD_CATALOG.length) {
          triggerFeed(FOOD_CATALOG[idx]);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    phase,
    activeModal,
    handleStartContinue,
    handleToggleMute,
    openModal,
    triggerFeed,
  ]);

  // Derived view values
  const mood = getMoodFromState(pet.hunger, pet.anger, pet.fun);
  const moodMeta = MOOD_META[mood];
  const stage = getEvolutionStage(pet.level);
  const xpNeeded = getXpForNextLevel(pet.level);
  const xpPct = Math.min(100, Math.round((pet.xp / xpNeeded) * 100));
  const hungerInt = Math.ceil(pet.hunger);
  const funInt = Math.ceil(pet.fun);
  const energyDrainMultiplier = getEnergyDrainMultiplierFromFun(pet.fun);
  const isLowFun = pet.hunger > 0 && pet.fun < MIN_FUN_THRESHOLD;
  const unreadCount = alerts.filter((a) => !a.read).length;
  const isHungry = pet.hunger > 0 && pet.hunger < 45;
  const isCritical = pet.hunger > 0 && pet.hunger < 25;
  const isAngryFromMistakeOrPrank = pet.anger >= 30 && pet.hunger >= 45;

  const hungerBarColor =
    pet.hunger < 25
      ? '#DC2626'
      : pet.hunger < 45
        ? '#D97706'
        : pet.hunger < 70
          ? '#2B6CB0'
          : '#1E9E63';

  const funBarColor =
    pet.fun < 15
      ? '#DC2626'
      : pet.fun < MIN_FUN_THRESHOLD
        ? '#D97706'
        : pet.fun < 70
          ? '#7C54BA'
          : '#EC4899';

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#103B5E] select-none">
      {/* Full-viewport 60fps Futsal Court Canvas with Live Head Juggling */}
      <GymCanvas
        sprites={sprites}
        mood={phase === 'TITLE_MENU' ? 'contento' : mood}
        hunger={phase === 'TITLE_MENU' ? 95 : pet.hunger}
        anger={phase === 'TITLE_MENU' ? 0 : pet.anger}
        level={pet.level}
        bestHeaders={pet.bestHeaders}
        equippedHead={pet.equippedHead}
        equippedFace={pet.equippedFace}
        equippedBall={pet.equippedBall}
        phase={phase}
        command={command}
        suspended={
          activeModal === 'play_hub' ||
          activeModal === 'futsal_match' ||
          activeModal === 'quiz' ||
          activeModal === 'play' ||
          activeModal === 'shop' ||
          activeModal === 'mvp' ||
          activeModal === 'migration' ||
          Boolean(juggleSummary) ||
          identityModalOpen
        }
        triggerJuggleSeq={triggerJuggleSeq}
        exitJuggleSeq={exitJuggleSeq}
        onJuggleStateChange={setJuggleState}
        onHeadJuggleFinished={handleHeadJuggleFinished}
        onFoodConsumed={handleFoodConsumed}
      />

      {/* Title Screen Shell */}
      {phase === 'TITLE_MENU' && (
        <TitleOverlay
          hasSavedProgress={hasSavedProgress}
          savedPet={pet}
          onStart={handleStartContinue}
          onNewGame={handleResetGame}
          onOpenMigration={() => {
            soundEngine.playUiClick();
            setPendingMigrationImport(null);
            setMigrationInitError(null);
            setActiveModal('migration');
          }}
        />
      )}

      {/* Minimalist Full-Court HUD while Head-Juggling */}
      {phase === 'PLAYING' && juggleState.active && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-between pt-[max(0.65rem,env(safe-area-inset-top))] pb-[max(0.65rem,env(safe-area-inset-bottom))] px-3 sm:py-4">
          <div className="pointer-events-auto flex w-full max-w-md items-center justify-between gap-2">
            <div className="tactile-panel flex flex-1 items-center justify-between gap-3 rounded-2xl px-3.5 py-2">
              <div className="flex items-center gap-2">
                <span className="rounded-lg border border-[#1F242D] bg-[#FACC15] px-2 py-0.5 font-display text-[11px] font-extrabold text-[#1F242D]">
                  NV. {juggleState.level}
                </span>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wide text-[#5B6474]">
                    Toques
                  </div>
                  <div className="font-mono-num text-xl font-extrabold leading-none text-[#1F242D]">
                    {juggleState.score}
                  </div>
                </div>
              </div>

              <div className="h-7 w-[1.5px] bg-[#1F242D]/10" />

              <div className="text-right">
                <div className="text-[10px] font-bold uppercase tracking-wide text-[#5B6474]">
                  Récord
                </div>
                <div className="font-mono-num text-base font-extrabold leading-none text-[#573E8C]">
                  {Math.max(pet.bestHeaders, juggleState.score)}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playUiClick();
                setExitJuggleSeq((n) => n + 1);
              }}
              className="tactile-panel tactile-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-[#1F242D] hover:bg-[#FAF5EC]"
              aria-label="Salir de toques de cabeza"
              title="Salir (Esc)"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="rounded-full bg-[#103B5E]/85 px-3.5 py-1 text-center text-[11px] font-semibold text-white/95 shadow-sm backdrop-blur-[2px]">
            ← → o desliza · Toca/Espacio para saltar · Esquiva zapatillas y conos
          </div>
        </div>
      )}

      {/* Active Playing HUD */}
      {phase !== 'TITLE_MENU' && !juggleState.active && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(3.75rem,calc(env(safe-area-inset-bottom)+3.25rem))] pr-[max(0.5rem,env(safe-area-inset-right))] pl-[max(0.5rem,env(safe-area-inset-left))] sm:px-4 sm:pt-4 sm:pb-14">
          {/* Top Perimeter Bar — Strictly single row on mobile vertical screens */}
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-nowrap items-center justify-between gap-1 sm:items-start sm:gap-2.5">
              {/* Top-Left: Coaching Level + Wallet (€) */}
              <div className="pointer-events-auto flex min-w-0 flex-1 items-center gap-1 sm:flex-none sm:items-start sm:gap-2">
                <button
                  type="button"
                  onClick={() => openModal('evolution')}
                  className="tactile-panel tactile-btn flex min-w-0 flex-1 flex-col gap-1 rounded-xl px-2 py-1.5 text-left hover:bg-[#FAF5EC] sm:min-w-[180px] sm:max-w-[240px] sm:flex-none sm:gap-1.5 sm:rounded-2xl sm:px-3.5 sm:py-2.5"
                  aria-label="Abrir carrera de evolución constante"
                >
                  <div className="flex items-baseline justify-between gap-1 sm:gap-2">
                    <span className="font-display hidden truncate text-sm font-bold text-[#1F242D] sm:inline">
                      {getCharacterById(pet.equippedCharacter).name} · {stage.name}
                    </span>
                    <span className="font-mono-num shrink-0 text-[11px] font-bold text-[#2B6CB0] sm:text-xs">
                      Niv. {pet.level}
                    </span>
                    <span className="font-mono-num truncate text-[10px] text-[#5B6474] sm:hidden">
                      {xpPct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1F242D]/10 sm:h-2">
                    <div
                      className="h-full rounded-full bg-[#2B6CB0] transition-[width] duration-200"
                      style={{ width: `${xpPct}%` }}
                    />
                  </div>
                  <div className="hidden items-center justify-between gap-2 text-[11px] text-[#5B6474] sm:flex">
                    <span className="font-mono-num">
                      {Math.floor(pet.xp)}/{xpNeeded} XP
                    </span>
                    <span className="truncate font-medium text-[#1E9E63]">
                      {pet.hunger >= 45 &&
                      pet.fun >= MIN_FUN_THRESHOLD &&
                      pet.anger < 50
                        ? 'En forma'
                        : isAngryFromMistakeOrPrank
                          ? 'Enfadado'
                          : isLowFun
                            ? 'Aburrido'
                            : 'Sin energía'}
                    </span>
                  </div>
                </button>

                {/* Money Balance Wallet */}
                <button
                  type="button"
                  onClick={() => openModal('quiz')}
                  className="tactile-panel tactile-btn flex h-[36px] shrink-0 items-center gap-1 rounded-xl px-2 py-1 text-left hover:bg-[#F3FAF5] sm:h-auto sm:min-h-[68px] sm:flex-col sm:items-start sm:justify-center sm:gap-0 sm:rounded-2xl sm:px-3.5 sm:py-2"
                  title="Gana dinero con el Quiz táctico"
                >
                  <div className="flex items-center gap-1 text-[11px] font-semibold text-[#5B6474]">
                    <Coins className="h-3.5 w-3.5 shrink-0 text-[#D98A16]" />
                    <span className="hidden sm:inline">Dinero</span>
                  </div>
                  <div className="font-mono-num text-xs font-bold leading-tight text-[#15803D] sm:text-lg">
                    {pet.money}€
                  </div>
                  <div className="hidden text-[10px] font-semibold text-[#14532D] sm:block">
                    Quiz (+€)
                  </div>
                </button>
              </div>

              {/* Top-Right: Energy & Fun Dual Gauges + Utility Menu */}
              <div className="pointer-events-auto flex min-w-0 flex-1 items-center justify-end gap-1 sm:flex-none sm:items-start sm:gap-2">
                <div
                  className={`tactile-panel flex min-w-0 flex-1 flex-col gap-1 rounded-xl px-2 py-1.5 sm:min-w-[214px] sm:flex-none sm:gap-1.5 sm:rounded-2xl sm:px-3.5 sm:py-2 ${
                    isCritical || pet.anger >= 65
                      ? 'border-[#DC2626]'
                      : isLowFun
                        ? 'border-[#D97706]'
                        : ''
                  }`}
                >
                  {/* Barra 1: Energía */}
                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center justify-between gap-1">
                      <span className="flex items-center gap-1 truncate text-[10px] font-bold text-[#1F242D] sm:text-xs">
                        {isHungry ? (
                          <AlertTriangle
                            className="h-3 w-3 shrink-0"
                            style={{ color: hungerBarColor }}
                          />
                        ) : (
                          <Zap
                            className="h-3 w-3 shrink-0"
                            style={{ color: hungerBarColor }}
                          />
                        )}
                        <span className="hidden sm:inline">Energía</span>
                        <span className="sm:hidden">Energ.</span>
                        {energyDrainMultiplier > 1 && (
                          <span
                            className="font-mono-num rounded bg-[#FEE2E2] px-1 text-[9px] font-extrabold text-[#DC2626]"
                            title="Por falta de diversión, la energía decae más rápido"
                          >
                            ×{energyDrainMultiplier}
                          </span>
                        )}
                      </span>
                      <span
                        className="font-mono-num shrink-0 text-[10px] font-bold sm:text-xs"
                        style={{ color: hungerBarColor }}
                      >
                        {hungerInt}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1F242D]/10">
                      <div
                        className="h-full rounded-full transition-[width] duration-200"
                        style={{
                          width: `${hungerInt}%`,
                          backgroundColor: hungerBarColor,
                        }}
                      />
                    </div>
                  </div>

                  {/* Barra 2: Diversión (tocar para ir a Jugar) */}
                  <button
                    type="button"
                    onClick={() => openModal('play')}
                    className="flex w-full flex-col gap-0.5 text-left transition-opacity hover:opacity-85"
                    title="Pulsa para abrir Jugar y subir la diversión"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="flex items-center gap-1 truncate text-[10px] font-bold text-[#1F242D] sm:text-xs">
                        <Smile
                          className="h-3 w-3 shrink-0"
                          style={{ color: funBarColor }}
                        />
                        <span className="hidden sm:inline">Diversión</span>
                        <span className="sm:hidden">Diver.</span>
                      </span>
                      <span
                        className="font-mono-num shrink-0 text-[10px] font-bold sm:text-xs"
                        style={{ color: funBarColor }}
                      >
                        {funInt}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1F242D]/10">
                      <div
                        className="h-full rounded-full transition-[width] duration-200"
                        style={{
                          width: `${funInt}%`,
                          backgroundColor: funBarColor,
                        }}
                      />
                    </div>
                  </button>

                  <div className="hidden items-center justify-between text-[10px] sm:flex">
                    <span
                      className="font-semibold"
                      style={{ color: moodMeta.color }}
                    >
                      {moodMeta.label}
                    </span>
                    <span className="text-[#5B6474]">
                      {isLowFun
                        ? 'Poca diversión (Energía rápido)'
                        : isAngryFromMistakeOrPrank
                          ? 'Picado'
                          : `${pet.playsCompleted} jugadas`}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiClick();
                    setPhase(phase === 'PAUSED' ? 'PLAYING' : 'PAUSED');
                  }}
                  className={`tactile-panel tactile-btn relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#1F242D] hover:bg-[#FAF5EC] sm:h-11 sm:w-11 ${
                    isHungry ? 'border-[#E85D3F] text-[#E85D3F]' : ''
                  }`}
                  aria-label="Abrir menú (volumen, evolución y ajustes)"
                  title="Menú (P)"
                >
                  <Menu className="h-4 w-4 sm:h-5 sm:w-5" />
                  {unreadCount > 0 && (
                    <span className="font-mono-num absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-md bg-[#E85D3F] px-1 text-[9px] font-bold text-white sm:-top-1.5 sm:-right-1.5 sm:h-5 sm:min-w-[20px] sm:text-[10px]">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Compact Always-Visible MVP & Prank Buttons tucked neatly below top-right */}
            {phase === 'PLAYING' && pet.hunger > 0 && (
              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={handleOpenMvpModal}
                  aria-label="Votación MVP de la semana y resultados del equipo"
                  title="Votar MVP de la semana y ver resultados"
                  className="tactile-btn pointer-events-auto relative inline-flex min-h-[26px] items-center gap-1 whitespace-nowrap rounded-lg border-2 border-[#1F242D] bg-[#573E8C] px-2 py-0.5 text-[10px] font-extrabold text-white shadow-[0_2px_0_#1F242D] hover:bg-[#49327A] sm:min-h-[32px] sm:gap-1.5 sm:px-2.5 sm:py-1 sm:text-[11px]"
                >
                  <Trophy className="h-3 w-3 shrink-0 text-[#FACC15] sm:h-3.5 sm:w-3.5" />
                  <span>MVP</span>
                  {(mvpState?.summary.totalVoters ?? 0) > 0 && (
                    <span className="font-mono-num text-[10px] font-bold text-[#FDE047]">
                      · {mvpState?.summary.totalVoters}
                    </span>
                  )}
                  {mvpState?.isMonday && !mvpState.hasVoted && (
                    <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full border border-[#1F242D] bg-[#EF4444]" />
                  )}
                </button>

                <div className="pointer-events-auto group relative">
                  <button
                    type="button"
                    disabled={prankCooldown > 0}
                    onClick={handlePullPrank}
                    aria-label="Hacer putadas al Entrenagochy ahora para no hacérselas en el entrenamiento"
                    title="Hacer putadas al Entrenagochy ahora para no hacérselas en el entrenamiento"
                    className="tactile-btn inline-flex min-h-[26px] items-center gap-1 whitespace-nowrap rounded-lg border-2 border-[#1F242D] bg-[#FACC15] px-2 py-0.5 text-[10px] font-extrabold text-[#1F242D] shadow-[0_2px_0_#1F242D] hover:bg-[#FDE047] disabled:opacity-70 sm:min-h-[32px] sm:gap-1.5 sm:px-2.5 sm:py-1 sm:text-[11px]"
                  >
                    <Flame className="h-3 w-3 shrink-0 text-[#DC2626] sm:h-3.5 sm:w-3.5" />
                    <span>Putada</span>
                    {pet.pranksPulled > 0 && (
                      <span className="font-mono-num text-[10px] font-bold text-[#991B1B]">
                        · {pet.pranksPulled}
                      </span>
                    )}
                  </button>
                  <div
                    role="tooltip"
                    className="pointer-events-none absolute top-full right-0 z-30 mt-1.5 hidden w-52 rounded-xl border border-[#1F242D]/20 bg-[#1F242D] px-3 py-2 text-[11px] font-medium leading-snug text-white opacity-0 shadow-lg transition-opacity duration-150 sm:block sm:group-hover:opacity-100"
                  >
                    Hacer putadas al Entrenagochy ahora para no hacérselas en el entrenamiento
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Floating In-App Toast Banner */}
          {activeToast && phase === 'PLAYING' && (
            <div className="pointer-events-none fixed top-14 left-1/2 z-30 w-[calc(100%-20px)] max-w-md -translate-x-1/2 sm:top-4">
              <div
                role="status"
                aria-live="polite"
                className={`tactile-panel pointer-events-auto flex items-center justify-between gap-3 rounded-2xl px-4 py-3 ${
                  activeToast.severity === 'critical'
                    ? 'border-[#DC2626] bg-[#FEF2F2]'
                    : activeToast.severity === 'warning'
                      ? 'border-[#D97706] bg-[#FFFBEB]'
                      : activeToast.severity === 'info'
                        ? 'border-[#14532D] bg-[#F0FDF4]'
                        : 'border-[#2B6CB0] bg-[#EFF6FF]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#1F242D]">
                    {activeToast.severity === 'evolution' ? (
                      <Sparkles className="h-4 w-4 shrink-0 text-[#2B6CB0]" />
                    ) : activeToast.severity === 'info' ? (
                      <Coins className="h-4 w-4 shrink-0 text-[#15803D]" />
                    ) : (
                      <AlertTriangle
                        className={`h-4 w-4 shrink-0 ${
                          activeToast.severity === 'critical'
                            ? 'text-[#DC2626]'
                            : 'text-[#D97706]'
                        }`}
                      />
                    )}
                    <span className="truncate">{activeToast.title}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#475060]">
                    {activeToast.message}
                  </p>
                </div>

                {activeToast.severity === 'evolution' &&
                  activeToast.title.includes('MVP') && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveToast(null);
                        handleOpenMvpModal();
                      }}
                      className="tactile-btn min-h-[36px] shrink-0 whitespace-nowrap rounded-lg border border-[#1F242D] bg-[#573E8C] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#49327A]"
                    >
                      Votar MVP
                    </button>
                  )}

                {activeToast.severity === 'info' && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveToast(null);
                      openModal('quiz');
                    }}
                    className="tactile-btn min-h-[36px] shrink-0 whitespace-nowrap rounded-lg border border-[#1F242D] bg-[#14532D] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#166534]"
                  >
                    Ganar €
                  </button>
                )}

                {(activeToast.severity === 'warning' ||
                  activeToast.severity === 'critical') &&
                  pet.hunger > 0 && (
                    <button
                      type="button"
                      onClick={handleToastQuickAction}
                      className="tactile-btn min-h-[36px] shrink-0 whitespace-nowrap rounded-lg border border-[#1F242D] bg-[#E85D3F] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#D94E30]"
                    >
                      {activeToast.title.includes('diversión')
                        ? 'Jugar'
                        : pet.money >= 8
                          ? 'Dar comida'
                          : 'Ganar €'}
                    </button>
                  )}

                <button
                  type="button"
                  onClick={() => setActiveToast(null)}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#5B6474] hover:bg-black/5 hover:text-[#1F242D]"
                  aria-label="Descartar aviso"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* Bottom Controls Area: Paid Food Store + Single-Row Primary Action Dock */}
          <div className="flex flex-col items-center gap-1.5 sm:gap-2">
            {/* Inline Paid Food Shop Tray */}
            {foodTrayOpen && phase === 'PLAYING' && (
              <div className="tactile-panel pointer-events-auto flex max-w-full items-center gap-1.5 overflow-x-auto rounded-xl p-1.5 sm:gap-2 sm:rounded-2xl sm:p-2">
                {FOOD_CATALOG.map((food) => {
                  const cd = foodCooldowns[food.id];
                  const canAfford = pet.money >= food.price;
                  const onCooldown = cd > 0 || pet.hunger <= 0;
                  return (
                    <button
                      key={food.id}
                      type="button"
                      disabled={onCooldown}
                      onClick={() => triggerFeed(food)}
                      className={`tactile-btn relative flex min-h-[46px] min-w-[92px] shrink-0 items-center gap-1.5 rounded-lg border px-2 py-1 text-left transition-colors sm:min-h-[58px] sm:min-w-[126px] sm:gap-2 sm:rounded-xl sm:px-2.5 sm:py-2 ${
                        onCooldown
                          ? 'cursor-not-allowed border-[#1F242D]/10 bg-[#F4F0E8] opacity-60'
                          : canAfford
                            ? 'border-[#1F242D]/15 bg-[#FFFDF9] hover:border-[#E85D3F] hover:bg-[#FFF6F2]'
                            : 'border-[#DC2626]/25 bg-[#FEF2F2]/75 hover:border-[#DC2626]'
                      }`}
                    >
                      <FoodIcon foodId={food.id} size={22} className="shrink-0 sm:h-7 sm:w-7" />
                      <div className="min-w-0">
                        <div className="truncate text-[11px] font-bold text-[#1F242D] sm:text-xs">
                          {food.name}
                        </div>
                        <div className="font-mono-num flex items-center gap-1 text-[10px] font-bold sm:gap-1.5">
                          <span
                            className={
                              canAfford ? 'text-[#15803D]' : 'text-[#DC2626]'
                            }
                          >
                            {food.price}€
                          </span>
                          <span className="text-[#64748B]">
                            +{food.hungerGain}E
                          </span>
                        </div>
                      </div>
                      <span className="font-mono-num hidden sm:inline absolute top-1 right-1.5 text-[10px] font-semibold text-[#94A3B8]">
                        {cd > 0 ? `${cd.toFixed(1)}s` : food.keyHint}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Primary Action Dock — Compact single row on vertical mobile */}
            <div className="tactile-panel pointer-events-auto flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-xl p-1 sm:gap-1.5 sm:rounded-2xl sm:p-1.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  setFoodTrayOpen((v) => !v);
                }}
                className={`tactile-btn inline-flex min-h-[38px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-[11px] font-bold transition-colors sm:min-h-[44px] sm:gap-1.5 sm:rounded-xl sm:px-3.5 sm:py-2 sm:text-sm ${
                  foodTrayOpen
                    ? 'border-2 border-[#1F242D] bg-[#E85D3F] text-white shadow-[0_2px_0_#1F242D]'
                    : 'text-[#1F242D] hover:bg-[#F5EFE6]'
                }`}
              >
                <Utensils className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                Alimentar
              </button>

              <button
                type="button"
                onClick={() => openModal('play_hub')}
                className={`tactile-btn inline-flex min-h-[38px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors sm:min-h-[44px] sm:gap-1.5 sm:rounded-xl sm:px-4 sm:py-2 sm:text-sm ${
                  activeModal === 'play_hub' ||
                  activeModal === 'futsal_match' ||
                  activeModal === 'play' ||
                  activeModal === 'quiz'
                    ? 'border-2 border-[#1F242D] bg-[#1E40AF] text-white'
                    : 'border-2 border-[#1F242D] bg-[#2B6CB0] text-white shadow-[0_2px_0_#1F242D] hover:bg-[#1E5AA0]'
                }`}
                aria-label="Abrir modos de juego: Pizarra táctica, Quiz, Partido Futsal y Toques"
              >
                <Gamepad2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                Jugar
              </button>

              <button
                type="button"
                onClick={() => openModal('shop')}
                className={`tactile-btn inline-flex min-h-[38px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-[11px] font-bold transition-colors sm:min-h-[44px] sm:gap-1.5 sm:rounded-xl sm:px-3.5 sm:py-2 sm:text-sm ${
                  activeModal === 'shop'
                    ? 'border-2 border-[#1F242D] bg-[#3B256B] text-white'
                    : 'border-2 border-[#1F242D] bg-[#573E8C] text-white shadow-[0_2px_0_#1F242D] hover:bg-[#49327A]'
                }`}
                aria-label="Abrir tienda para personalizar al míster y el balón"
              >
                <ShoppingBag className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                Tienda
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      {activeModal === 'play_hub' && (
        <PlayHubModal
          fun={pet.fun}
          hunger={pet.hunger}
          money={pet.money}
          quizStreak={pet.quizStreak}
          bestHeaders={pet.bestHeaders}
          playsCompleted={pet.playsCompleted}
          mood={mood}
          sprites={sprites}
          onSelectMode={(mode: PlayHubModeId) => {
            if (mode === 'play_builder') {
              openModal('play');
            } else if (mode === 'quiz') {
              openModal('quiz');
            } else if (mode === 'futsal_match') {
              openModal('futsal_match');
            } else {
              soundEngine.playUiClick();
              setActiveModal('none');
              setFoodTrayOpen(false);
              setTriggerJuggleSeq((n) => n + 1);
            }
          }}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'futsal_match' && (
        <FutsalMatchModal
          teamName={username || getCharacterById(pet.equippedCharacter).name}
          ballSkin={pet.equippedBall}
          money={pet.money}
          extraPlayerNames={mvpState?.summary.voterNames ?? []}
          initialRoomCode={activeMatchRoom}
          onOnlineMatchStarted={handleFutsalMatchStarted}
          onMatchFinished={handleFutsalMatchFinished}
          onClose={() => {
            setActiveMatchRoom(null);
            setActiveModal('none');
          }}
        />
      )}

      {juggleSummary && (
        <HeadJuggleSummaryModal
          summary={juggleSummary}
          currentHunger={pet.hunger}
          onBack={() => {
            soundEngine.playUiClick();
            setJuggleSummary(null);
          }}
          onRestart={() => {
            soundEngine.playUiClick();
            setJuggleSummary(null);
            setFoodTrayOpen(false);
            setTriggerJuggleSeq((n) => n + 1);
          }}
        />
      )}

      {activeModal === 'play' && (
        <PlayBuilderModal
          fun={pet.fun}
          mood={mood}
          sprites={sprites}
          onPlayCompleted={handlePlayCompleted}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'quiz' && (
        <FutsalQuizModal
          money={pet.money}
          streak={pet.quizStreak}
          mood={mood}
          sprites={sprites}
          onCorrectAnswer={handleQuizCorrect}
          onWrongAnswer={handleQuizWrong}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'shop' && (
        <ShopModal
          money={pet.money}
          mood={mood}
          sprites={sprites}
          ownedItems={pet.ownedItems}
          equippedCharacter={pet.equippedCharacter}
          equippedHead={pet.equippedHead}
          equippedFace={pet.equippedFace}
          equippedBall={pet.equippedBall}
          onBuyOrEquip={handleBuyOrEquipItem}
          onOpenQuiz={() => openModal('quiz')}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'evolution' && (
        <EvolutionModal
          pet={pet}
          portraitUrl={sprites?.dataUrls[mood]}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'alerts' && (
        <AlertsPanel
          alerts={alerts}
          browserPermission={browserPermission}
          browserNotifsEnabled={browserNotifsEnabled}
          soundAlertsEnabled={soundAlertsEnabled}
          simSpeed={simSpeed}
          dailyPushStatus={dailyPushStatus}
          dailyPushBusy={dailyPushBusy}
          dailyPushFeedback={dailyPushFeedback}
          onRequestBrowserPermission={handleRequestBrowserPermission}
          onToggleBrowserNotifs={() => {
            soundEngine.playUiClick();
            setBrowserNotifsEnabled((v) => !v);
          }}
          onToggleSoundAlerts={() => {
            soundEngine.playUiClick();
            setSoundAlertsEnabled((v) => !v);
          }}
          onChangeSimSpeed={(s) => {
            soundEngine.playUiClick();
            setSimSpeed(s);
          }}
          onSendTestHungerAlert={handleSendTestHungerAlert}
          onEnableDailyPush={handleEnableDailyPush}
          onDisableDailyPush={handleDisableDailyPush}
          onSendTestDailyPush={handleSendTestDailyPush}
          onClearAlerts={() => {
            soundEngine.playUiClick();
            setAlerts([]);
          }}
          onClose={() => setActiveModal('none')}
        />
      )}

      {phase === 'PAUSED' && activeModal === 'none' && (
        <PauseModal
          simSpeed={simSpeed}
          muted={muted}
          level={pet.level}
          stageName={stage.name}
          unreadCount={unreadCount}
          onResume={() => {
            soundEngine.playUiClick();
            setPhase('PLAYING');
          }}
          onToggleMute={handleToggleMute}
          onChangeSimSpeed={(s) => {
            soundEngine.playUiClick();
            setSimSpeed(s);
          }}
          onOpenEvolution={() => openModal('evolution')}
          onOpenAlerts={() => openModal('alerts')}
          onOpenMigration={() => {
            setPendingMigrationImport(null);
            setMigrationInitError(null);
            openModal('migration');
          }}
          onOpenDevTools={() => openModal('dev')}
          onRestart={handleResetGame}
        />
      )}

      {activeModal === 'migration' && (
        <MigrationModal
          username={username}
          currentBundle={buildCurrentBundle()}
          initialPendingImport={pendingMigrationImport}
          initialError={migrationInitError}
          onImportConfirm={applyImportedMigration}
          onClose={() => {
            setPendingMigrationImport(null);
            setMigrationInitError(null);
            setActiveModal('none');
            if (!usernameRef.current.trim()) {
              setIdentityModalOpen(true);
            }
          }}
        />
      )}

      {activeModal === 'dev' && (
        <DevExportModal
          username={username}
          currentStats={buildStatsSnapshot(pet, mood, simSpeed)}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'mvp' && (
        <MvpModal
          username={username || 'Jugadora'}
          mvpState={mvpState}
          loading={mvpLoading}
          submitting={mvpSubmitting}
          onRefresh={() => refreshMvpState(username)}
          onSubmitVote={handleSubmitMvpVote}
          onEditUsername={() => setIdentityModalOpen(true)}
          onClose={() => setActiveModal('none')}
        />
      )}

      {identityModalOpen && (
        <UserIdentityModal
          initialName={username}
          allowCancel={Boolean(username)}
          onSave={handleSaveUsername}
          onCancel={() => setIdentityModalOpen(false)}
          onOpenMigration={() => {
            soundEngine.playUiClick();
            setIdentityModalOpen(false);
            setPendingMigrationImport(null);
            setMigrationInitError(null);
            setActiveModal('migration');
          }}
        />
      )}

      {phase === 'GAME_OVER' && (
        <GameOverModal
          pet={pet}
          deadPortraitUrl={sprites?.dataUrls.muerto}
          onRestart={handleResetGame}
        />
      )}
    </main>
  );
}

export type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type MoodState =
  | 'contento'
  | 'neutro'
  | 'enfadado'
  | 'muy_enfadado'
  | 'muerto';

export type SimSpeed = 1 | 3;

export type FoodId = 'manzana' | 'cocacola' | 'aguacate' | 'hamburguesa' | 'pollo';

export type PrankVisualType = 'cone' | 'ball' | 'bib' | 'whistle' | 'chalk';

export interface FoodItem {
  id: FoodId;
  keyHint: string;
  name: string;
  shortDesc: string;
  price: number;
  hungerGain: number;
  xpGain: number;
  energyGain: number;
  cooldownSec: number;
  accentColor: string;
  secondaryColor: string;
}

export type TeamPlayId =
  | 'play_pos1'
  | 'play_pos2'
  | 'play_pos3'
  | 'play_kiwi'
  | 'play_0'
  | 'play_pepsi'
  | 'play_pepsi_v2'
  | 'play_pepsi_v3'
  | 'play_limpia'
  | 'play_limpia_v2'
  | 'play_limpia_v3'
  | 'play_num_izq'
  | 'play_num_izq_v2'
  | 'play_num_der'
  | 'play_num_der_v2'
  | 'play_1v1'
  | 'play_1v2'
  | 'play_2';

export interface TacticalVisualConfig {
  playId: TeamPlayId;
  /** 1-indexed starting step to show before the user answers */
  startStep: number;
  /** 1-indexed ending step to loop/pause at before the user answers */
  endStep: number;
  /** 1-indexed ending step to reveal & animate after the user answers */
  revealEndStep: number;
  /** Home player jersey number (1-5) to highlight with a focus ring */
  highlightPlayer?: number;
  /** Whether to pause on the final pre-answer step instead of looping continuously */
  pauseAtEndStep?: boolean;
  /** Hide the play title before answering (for "¿Cómo se llama esta jugada?" questions) */
  hideTitleBeforeAnswer?: boolean;
}

export interface FutsalQuestion {
  id: string;
  category?:
    | 'Siguiente pase'
    | 'Nombre de la jugada'
    | 'Colocación inicial'
    | 'Movimiento sin balón'
    | 'Pierna hábil'
    | 'Saque de portera'
    | 'Táctica'
    | 'Sistemas'
    | 'Defensa'
    | 'Reglamento'
    | 'Estrategia';
  difficulty: 'Fácil' | 'Media' | 'Pro';
  rewardMoney: number;
  rewardXp: number;
  question: string;
  options: [string, string, string, string];
  /** Índice único de respuesta correcta (0=A, 1=B, 2=C, 3=D) */
  correctIndex?: number;
  /** Varios índices correctos a la vez (activa selección múltiple en el Quiz) */
  correctIndices?: number[];
  explanation: string;
  tacticalVisual?: TacticalVisualConfig;
}

export interface PrankItem {
  id: string;
  title: string;
  coachShout: string;
  visual: PrankVisualType;
  angerGain: number;
}

export interface EvolutionStage {
  tier: number;
  minLevel: number;
  name: string;
  subtitle: string;
  accessoryDesc: string;
  roomUnlock: string;
  accentColor: string;
  auraColor: string;
}

export type AlertSeverity = 'info' | 'warning' | 'critical' | 'evolution';

export interface AlertItem {
  id: string;
  timestamp: number;
  title: string;
  message: string;
  severity: AlertSeverity;
  read: boolean;
}

export type CharacterId =
  | 'char_mister'
  | 'char_miguel'
  | 'char_nuria'
  | 'char_valentina'
  | 'char_alexandra'
  | 'char_senent'
  | 'char_vivo'
  | 'char_nerea'
  | 'char_andrea'
  | 'char_aroa'
  | 'char_sara_l'
  | 'char_liliam'
  | 'char_anai'
  | 'char_fora'
  | 'char_sara_c'
  | 'char_albiuss'
  | 'char_asensi';

export interface CharacterFallbackAppearance {
  skinColor: string;
  hairColor: string;
  eyeColor: string;
  hairStyle:
    | 'short_fringe'
    | 'curly_short'
    | 'top_bun'
    | 'low_bun'
    | 'wavy_bob'
    | 'long_straight'
    | 'long_side_bangs'
    | 'long_wavy'
    | 'asym_bob'
    | 'ponytail'
    | 'headband_long';
  glasses?: boolean;
  hoops?: boolean;
  lipPiercing?: boolean;
  septum?: boolean;
}

export interface CharacterDef {
  id: CharacterId;
  name: string;
  fullName: string;
  role: string;
  dorsal?: number;
  age?: number;
  isCaptain?: boolean;
  isCoach?: boolean;
  price: number;
  spriteSheetPath: string;
  hasBottomLabels?: boolean;
  swatchPrimary: string;
  swatchSecondary: string;
  fallback: CharacterFallbackAppearance;
}

export type HeadAccessoryId =
  | 'head_none'
  | 'head_calva'
  | 'head_pelo_largo'
  | 'head_gorra'
  | 'head_boina'
  | 'head_vaquero'
  | 'head_sombrero'
  | 'head_corona';

export type FaceAccessoryId =
  | 'face_none'
  | 'face_bigote'
  | 'face_bigote_manillar'
  | 'face_gafas'
  | 'face_barba';

export type BallSkinId =
  | 'ball_classic'
  | 'ball_morado'
  | 'ball_neon'
  | 'ball_rojo'
  | 'ball_azul'
  | 'ball_rosa'
  | 'ball_dorado';

export type ShopCategory = 'character' | 'head' | 'face' | 'ball';

export interface ShopItem {
  id: CharacterId | HeadAccessoryId | FaceAccessoryId | BallSkinId;
  category: ShopCategory;
  name: string;
  shortDesc: string;
  price: number;
  swatchPrimary: string;
  swatchSecondary: string;
  badge?: string;
}

export interface BallSkinPalette {
  base: string;
  panels: string;
  stroke: string;
  highlight: string;
}

export interface PetState {
  hunger: number; // 0 to 100 (Energía del personaje: 100 = al máximo, 0 = sin energía)
  fun: number; // 0 to 100 (Diversión del personaje: por debajo del mínimo acelera la pérdida de energía)
  anger: number; // 0 to 100 (0 = calmado, >=30 enfadado, >=65 muy enfadado)
  money: number; // Euros ganados respondiendo preguntas tácticas de futsal
  level: number; // 1..infinity
  xp: number; // XP within current level
  totalXp: number;
  mealsFed: number;
  petsGiven: number;
  questionsRight: number;
  questionsWrong: number;
  quizStreak: number;
  bestHeaders: number;
  playsCompleted: number;
  pranksPulled: number;
  careStreakSec: number;
  bestStreakSec: number;
  aliveSec: number;
  lastSavedAt: number;
  evolutionCount: number;
  ownedItems: string[];
  equippedCharacter: CharacterId;
  equippedHead: HeadAccessoryId;
  equippedFace: FaceAccessoryId;
  equippedBall: BallSkinId;
}

export interface SpriteSet {
  canvases: Record<MoodState, HTMLCanvasElement>;
  dataUrls: Record<MoodState, string>;
  loadedFromSheet: boolean;
}

export interface CanvasCommand {
  id: number;
  type:
    | 'FEED'
    | 'PET'
    | 'EVOLVE'
    | 'LEVEL_UP'
    | 'HUNGER_PING'
    | 'PRANK'
    | 'QUIZ_CORRECT'
    | 'QUIZ_WRONG'
    | 'HEADER_REWARD'
    | 'PLAY_REWARD';
  food?: FoodItem;
  label?: string;
  sublabel?: string;
  prankVisual?: PrankVisualType;
  tier?: number;
}

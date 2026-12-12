import {
  BASE_FUN_DRAIN_PER_SEC,
  BASE_HUNGER_DRAIN_PER_SEC,
  getEnergyDrainMultiplierFromFun,
  getEvolutionStage,
  getXpForNextLevel,
  MIN_FUN_THRESHOLD,
} from './constants';
import {
  FoodItem,
  FutsalQuestion,
  PetState,
  PrankItem,
  SimSpeed,
} from './types';

export interface StepOutcome {
  pet: PetState;
  leveledUp: boolean;
  evolved: boolean;
  newLevel: number;
  newStageName: string;
  newStageTier: number;
  died: boolean;
  earnedMoney?: number;
}

function applyXpAndEvolution(
  pet: PetState,
  gainedXp: number,
  earnedMoney?: number
): StepOutcome {
  const prevStage = getEvolutionStage(pet.level);
  let level = pet.level;
  let xp = pet.xp + gainedXp;
  const totalXp = pet.totalXp + gainedXp;
  let leveledUp = false;
  let evolutionCount = pet.evolutionCount;

  while (xp >= getXpForNextLevel(level)) {
    xp -= getXpForNextLevel(level);
    level += 1;
    leveledUp = true;
  }

  const nextStage = getEvolutionStage(level);
  const evolved = nextStage.tier > prevStage.tier;
  if (evolved) {
    evolutionCount += 1;
  }

  return {
    pet: {
      ...pet,
      level,
      xp,
      totalXp,
      evolutionCount,
    },
    leveledUp,
    evolved,
    newLevel: level,
    newStageName: nextStage.name,
    newStageTier: nextStage.tier,
    died: false,
    earnedMoney,
  };
}

export function tickPetSimulation(
  pet: PetState,
  dtSec: number,
  speed: SimSpeed
): StepOutcome {
  if (pet.hunger <= 0) {
    const stage = getEvolutionStage(pet.level);
    return {
      pet,
      leveledUp: false,
      evolved: false,
      newLevel: pet.level,
      newStageName: stage.name,
      newStageTier: stage.tier,
      died: false,
    };
  }

  const scaledDt = dtSec * speed;
  const stage = getEvolutionStage(pet.level);

  // Higher futsal coaching tiers resist hunger drain slightly better;
  // low fun causes energy to decay significantly faster.
  const resilience = Math.max(0.7, 1 - (stage.tier - 1) * 0.035);
  const nextFun = Math.max(0, pet.fun - BASE_FUN_DRAIN_PER_SEC * scaledDt);
  const funDrainMultiplier = getEnergyDrainMultiplierFromFun(nextFun);
  const baseDrainPerSec =
    BASE_HUNGER_DRAIN_PER_SEC * resilience * funDrainMultiplier;
  const nextHunger = Math.max(0, pet.hunger - baseDrainPerSec * scaledDt);

  // Coach anger slowly cools down over time so pranks/mistakes stay expressive then recover
  const nextAnger = Math.max(0, pet.anger - 2.1 * dtSec);

  const isHealthy =
    nextHunger >= 50 && nextFun >= MIN_FUN_THRESHOLD && nextAnger < 30;
  const careStreakSec = isHealthy ? pet.careStreakSec + dtSec : 0;
  const bestStreakSec = Math.max(pet.bestStreakSec, careStreakSec);
  const aliveSec = pet.aliveSec + dtSec;

  const updatedBase: PetState = {
    ...pet,
    hunger: nextHunger,
    fun: nextFun,
    anger: nextAnger,
    careStreakSec,
    bestStreakSec,
    aliveSec,
  };

  if (nextHunger <= 0) {
    return {
      pet: updatedBase,
      leveledUp: false,
      evolved: false,
      newLevel: pet.level,
      newStageName: stage.name,
      newStageTier: stage.tier,
      died: true,
    };
  }

  return {
    pet: updatedBase,
    leveledUp: false,
    evolved: false,
    newLevel: pet.level,
    newStageName: stage.name,
    newStageTier: stage.tier,
    died: false,
  };
}

export function applyFeedAction(pet: PetState, food: FoodItem): StepOutcome {
  if (pet.hunger <= 0) {
    const stage = getEvolutionStage(pet.level);
    return {
      pet,
      leveledUp: false,
      evolved: false,
      newLevel: pet.level,
      newStageName: stage.name,
      newStageTier: stage.tier,
      died: false,
    };
  }

  const streakMultiplier = 1 + Math.min(0.25, (pet.careStreakSec / 180) * 0.25);
  const xpEarned = Math.round(food.xpGain * streakMultiplier);
  const nextHunger = Math.min(100, pet.hunger + food.hungerGain);
  // Good food helps calm down an angry futsal coach!
  const angerDrop = food.id === 'hamburguesa' ? 35 : 22;
  const nextAnger = Math.max(0, pet.anger - angerDrop);

  const updatedBase: PetState = {
    ...pet,
    hunger: nextHunger,
    anger: nextAnger,
    mealsFed: pet.mealsFed + 1,
  };

  return applyXpAndEvolution(updatedBase, xpEarned);
}

export function applyPetAction(pet: PetState): StepOutcome {
  if (pet.hunger <= 0) {
    const stage = getEvolutionStage(pet.level);
    return {
      pet,
      leveledUp: false,
      evolved: false,
      newLevel: pet.level,
      newStageName: stage.name,
      newStageTier: stage.tier,
      died: false,
    };
  }

  const updatedBase: PetState = {
    ...pet,
    anger: Math.max(0, pet.anger - 12),
    petsGiven: pet.petsGiven + 1,
  };
  return applyXpAndEvolution(updatedBase, 6);
}

export function applyQuizCorrect(
  pet: PetState,
  question: FutsalQuestion
): StepOutcome {
  const nextStreak = pet.quizStreak + 1;
  const streakBonus = nextStreak >= 3 ? 3 : 0;
  const totalReward = question.rewardMoney + streakBonus;

  const updatedBase: PetState = {
    ...pet,
    money: pet.money + totalReward,
    fun: Math.min(100, pet.fun + 4),
    anger: Math.max(0, pet.anger - 24),
    questionsRight: pet.questionsRight + 1,
    quizStreak: nextStreak,
  };

  return applyXpAndEvolution(updatedBase, question.rewardXp, totalReward);
}

export const MATCH_WAGER_EUR = 20;

export function applyPlayCompletedReward(
  pet: PetState,
  opts: { stepsCount: number; hadMistakes: boolean; mistakesCount?: number }
): StepOutcome & { funGain: number; xpEarned: number } {
  const mistakes = opts.mistakesCount ?? (opts.hadMistakes ? 1 : 0);
  const baseFunGain =
    mistakes > 0 ? 28 : Math.min(40, 32 + Math.floor(opts.stepsCount / 2));
  const nextFun = Math.min(100, pet.fun + baseFunGain);
  const funGain = Math.max(0, Math.round(nextFun - pet.fun));
  const bonusMoney = mistakes <= 0 ? 10 : mistakes === 1 ? 8 : 6;
  const xpEarned = 16 + (mistakes <= 0 ? 6 : 0);
  const nextAnger = Math.max(0, pet.anger - (mistakes > 0 ? 14 : 22));

  const updatedBase: PetState = {
    ...pet,
    fun: nextFun,
    money: pet.money + bonusMoney,
    anger: nextAnger,
    playsCompleted: pet.playsCompleted + 1,
  };

  const outcome = applyXpAndEvolution(updatedBase, xpEarned, bonusMoney);
  return { ...outcome, funGain, xpEarned };
}

export function applyHeadJuggleReward(
  pet: PetState,
  headers: number
): StepOutcome & {
  isNewRecord: boolean;
  xpEarned: number;
  fatigueCost: number;
  funGain: number;
} {
  const isNewRecord = headers > pet.bestHeaders && headers > 0;
  // Balanced so money earned roughly offsets the food cost of the energy burned (~0.56 €/1% energía),
  // making the tactical Quiz necessary to earn real surplus money.
  const baseMoney = Math.min(10, Math.floor(headers / 2));
  const recordBonus = isNewRecord && headers >= 3 ? 2 : 0;
  const totalMoney = Math.min(12, baseMoney + recordBonus);
  const xpEarned = Math.min(28, headers + (isNewRecord ? 5 : 0));

  // Physical exercise tires Entrenagochy out (drains hunger/energy, never below 4% so it won't insta-kill mid-rally)
  const rawFatigue = Math.min(22, 4 + Math.round(headers * 0.75));
  const nextHunger = Math.max(4, pet.hunger - rawFatigue);
  const actualFatigue = Math.max(0, Math.round(pet.hunger - nextHunger));

  const rawFunGain = headers > 0 ? Math.min(10, Math.max(2, Math.floor(headers / 2))) : 0;
  const nextFun = Math.min(100, pet.fun + rawFunGain);
  const actualFunGain = Math.max(0, Math.round(nextFun - pet.fun));

  const updatedBase: PetState = {
    ...pet,
    hunger: nextHunger,
    fun: nextFun,
    money: pet.money + totalMoney,
    anger: Math.max(0, pet.anger - Math.min(26, headers * 2)),
    bestHeaders: Math.max(pet.bestHeaders, headers),
  };

  const outcome = applyXpAndEvolution(updatedBase, xpEarned, totalMoney);
  return {
    ...outcome,
    isNewRecord,
    xpEarned,
    fatigueCost: actualFatigue,
    funGain: actualFunGain,
  };
}

const MATCH_ONLINE_REWARD_BY_RESULT: Record<
  'win' | 'draw' | 'loss',
  { funGain: number; money: number; xp: number; angerDrop: number }
> = {
  win: { funGain: 30, money: 40, xp: 28, angerDrop: 24 },
  draw: { funGain: 22, money: 20, xp: 18, angerDrop: 16 },
  loss: { funGain: 15, money: 0, xp: 12, angerDrop: 10 },
};

const MATCH_AI_REWARD_BY_RESULT: Record<
  'win' | 'draw' | 'loss',
  { funGain: number; money: number; xp: number; angerDrop: number }
> = {
  win: { funGain: 26, money: 12, xp: 22, angerDrop: 20 },
  draw: { funGain: 18, money: 7, xp: 15, angerDrop: 14 },
  loss: { funGain: 12, money: 4, xp: 10, angerDrop: 8 },
};

export function applyFutsalMatchWagerStart(pet: PetState): {
  ok: boolean;
  pet: PetState;
} {
  if (pet.money < MATCH_WAGER_EUR) {
    return { ok: false, pet };
  }
  return {
    ok: true,
    pet: {
      ...pet,
      money: pet.money - MATCH_WAGER_EUR,
    },
  };
}

export function applyFutsalMatchReward(
  pet: PetState,
  result: 'win' | 'draw' | 'loss',
  isOnlineWager = false
): StepOutcome & { funGain: number; xpEarned: number } {
  const table = isOnlineWager
    ? MATCH_ONLINE_REWARD_BY_RESULT
    : MATCH_AI_REWARD_BY_RESULT;
  const cfg = table[result] ?? table.draw;
  const nextFun = Math.min(100, pet.fun + cfg.funGain);
  const funGain = Math.max(0, Math.round(nextFun - pet.fun));

  const updatedBase: PetState = {
    ...pet,
    fun: nextFun,
    money: pet.money + cfg.money,
    anger: Math.max(0, pet.anger - cfg.angerDrop),
    playsCompleted: pet.playsCompleted + 1,
  };

  const outcome = applyXpAndEvolution(updatedBase, cfg.xp, cfg.money);
  return { ...outcome, funGain, xpEarned: cfg.xp };
}

export function applyQuizWrong(pet: PetState): PetState {
  // Getting a futsal tactical question wrong angers the coach!
  const nextAnger = Math.min(100, Math.max(38, pet.anger + 36));
  return {
    ...pet,
    anger: nextAnger,
    questionsWrong: pet.questionsWrong + 1,
    quizStreak: 0,
  };
}

export function applyPrankAction(pet: PetState, prank: PrankItem): PetState {
  if (pet.hunger <= 0) return pet;
  const nextAnger = Math.min(100, Math.max(42, pet.anger + prank.angerGain));
  const rawFunDrop = Math.max(8, Math.round(prank.angerGain * 0.35));
  const nextFun = Math.max(0, pet.fun - rawFunDrop);
  return {
    ...pet,
    fun: nextFun,
    anger: nextAnger,
    pranksPulled: pet.pranksPulled + 1,
  };
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const m = mins % 60;
    return `${hrs}h ${m}m`;
  }
  return `${mins}m ${rem.toString().padStart(2, '0')}s`;
}

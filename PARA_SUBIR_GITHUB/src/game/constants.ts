import {
  BallSkinId,
  BallSkinPalette,
  CharacterDef,
  CharacterId,
  EvolutionStage,
  FoodItem,
  MoodState,
  PetState,
  ShopItem,
} from './types';

export const SPRITE_SHEET_PATH = '/assets/aistudio/1796635149449_fc3daabf.jpg';

export const CHARACTER_CATALOG: CharacterDef[] = [
  {
    id: 'char_mister',
    name: 'Isma',
    fullName: 'Isma',
    role: '1er Entrenador',
    isCoach: true,
    price: 0,
    spriteSheetPath: SPRITE_SHEET_PATH,
    hasBottomLabels: true,
    swatchPrimary: '#573E8C',
    swatchSecondary: '#E85D3F',
    fallback: {
      skinColor: '#FFC07A',
      hairColor: '#8B6240',
      eyeColor: '#5C3A21',
      hairStyle: 'short_fringe',
    },
  },
  {
    id: 'char_miguel',
    name: 'Miguel',
    fullName: 'Miguel Santolaria Martínez',
    role: '2º Entrenador',
    age: 28,
    isCoach: true,
    price: 0,
    spriteSheetPath: '/assets/characters/miguel.jpg',
    swatchPrimary: '#1E6FA8',
    swatchSecondary: '#573E8C',
    fallback: {
      skinColor: '#F9BE8F',
      hairColor: '#6D4428',
      eyeColor: '#2E7D87',
      hairStyle: 'curly_short',
    },
  },
  {
    id: 'char_nuria',
    name: 'Nuria',
    fullName: 'Nuria Urbea Zamora',
    role: 'Cierre',
    dorsal: 3,
    age: 12,
    price: 50,
    spriteSheetPath: '/assets/characters/nuria.jpg',
    swatchPrimary: '#C89B63',
    swatchSecondary: '#573E8C',
    fallback: {
      skinColor: '#FAD1AC',
      hairColor: '#A97848',
      eyeColor: '#6B4423',
      hairStyle: 'long_straight',
    },
  },
  {
    id: 'char_valentina',
    name: 'Valentina',
    fullName: 'Valentina Villalba Casanova',
    role: 'Alas',
    dorsal: 2,
    age: 12,
    price: 50,
    spriteSheetPath: '/assets/characters/valentina.jpg',
    swatchPrimary: '#5A3825',
    swatchSecondary: '#FACC15',
    fallback: {
      skinColor: '#F5C49B',
      hairColor: '#4B2E1E',
      eyeColor: '#4A2F1D',
      hairStyle: 'long_wavy',
    },
  },
  {
    id: 'char_alexandra',
    name: 'Alexandra',
    fullName: 'Alexandra Roa Hernández',
    role: 'Portera',
    dorsal: 13,
    age: 19,
    price: 90,
    spriteSheetPath: '/assets/characters/alexandra.jpg',
    swatchPrimary: '#10B981',
    swatchSecondary: '#065F46',
    fallback: {
      skinColor: '#F4BC90',
      hairColor: '#2B1E19',
      eyeColor: '#432818',
      hairStyle: 'wavy_bob',
      hoops: true,
    },
  },
  {
    id: 'char_senent',
    name: 'Senent',
    fullName: 'Carla Senent Sanchis',
    role: 'Alas',
    dorsal: 8,
    age: 20,
    price: 115,
    spriteSheetPath: '/assets/characters/senent.jpg',
    swatchPrimary: '#27272A',
    swatchSecondary: '#DC2626',
    fallback: {
      skinColor: '#F8C8A0',
      hairColor: '#231F20',
      eyeColor: '#4B3621',
      hairStyle: 'short_fringe',
    },
  },
  {
    id: 'char_vivo',
    name: 'Vivó',
    fullName: 'Marta Vivó Benlloch',
    role: 'Alas',
    dorsal: 23,
    age: 23,
    price: 150,
    spriteSheetPath: '/assets/characters/vivo.jpg',
    swatchPrimary: '#4A2C1D',
    swatchSecondary: '#F59E0B',
    fallback: {
      skinColor: '#F9CBA6',
      hairColor: '#3B2316',
      eyeColor: '#4A2E1B',
      hairStyle: 'long_wavy',
      hoops: true,
    },
  },
  {
    id: 'char_nerea',
    name: 'Nerea',
    fullName: 'Nerea Gluskova Folgado',
    role: 'Jugadora',
    dorsal: 29,
    age: 25,
    price: 185,
    spriteSheetPath: '/assets/characters/nerea.jpg',
    swatchPrimary: '#F3E3B8',
    swatchSecondary: '#573E8C',
    fallback: {
      skinColor: '#FCE0C8',
      hairColor: '#EAD7A7',
      eyeColor: '#523A28',
      hairStyle: 'long_side_bangs',
      glasses: true,
    },
  },
  {
    id: 'char_andrea',
    name: 'Andrea',
    fullName: 'Andrea Honrubia Romay',
    role: 'Alas',
    dorsal: 17,
    age: 26,
    price: 210,
    spriteSheetPath: '/assets/characters/andrea.jpg',
    swatchPrimary: '#8A5E3B',
    swatchSecondary: '#573E8C',
    fallback: {
      skinColor: '#FAD1AD',
      hairColor: '#7C5333',
      eyeColor: '#5C3D24',
      hairStyle: 'long_straight',
      glasses: true,
    },
  },
  {
    id: 'char_aroa',
    name: 'Aroa',
    fullName: 'Aroa Bernard Santomé',
    role: 'Portera',
    dorsal: 11,
    age: 28,
    price: 250,
    spriteSheetPath: '/assets/characters/aroa.jpg',
    swatchPrimary: '#10B981',
    swatchSecondary: '#1E3A5F',
    fallback: {
      skinColor: '#F8C9A3',
      hairColor: '#4A2F1D',
      eyeColor: '#52341E',
      hairStyle: 'low_bun',
    },
  },
  {
    id: 'char_sara_l',
    name: 'Sara L',
    fullName: 'Sara López Herrero',
    role: 'Alas',
    dorsal: 9,
    age: 31,
    price: 300,
    spriteSheetPath: '/assets/characters/sara_l.jpg',
    swatchPrimary: '#573E8C',
    swatchSecondary: '#7C54BA',
    fallback: {
      skinColor: '#F6C299',
      hairColor: '#3E271B',
      eyeColor: '#4A2E1B',
      hairStyle: 'ponytail',
    },
  },
  {
    id: 'char_liliam',
    name: 'Liliam',
    fullName: 'Liliam Jiménez Bonilla',
    role: 'Jugadora',
    age: 32,
    price: 330,
    spriteSheetPath: '/assets/characters/liliam.jpg',
    swatchPrimary: '#18181B',
    swatchSecondary: '#7F1D1D',
    fallback: {
      skinColor: '#F8CBA6',
      hairColor: '#1E1B1A',
      eyeColor: '#3F2A1D',
      hairStyle: 'asym_bob',
    },
  },
  {
    id: 'char_anai',
    name: 'Anai',
    fullName: 'Ana Elizabeth Martínez Serra',
    role: 'Alas',
    dorsal: 18,
    age: 37,
    price: 370,
    spriteSheetPath: '/assets/characters/anai.jpg',
    swatchPrimary: '#784D2F',
    swatchSecondary: '#573E8C',
    fallback: {
      skinColor: '#F7C69E',
      hairColor: '#6E472B',
      eyeColor: '#5A3A22',
      hairStyle: 'long_side_bangs',
      lipPiercing: true,
    },
  },
  {
    id: 'char_fora',
    name: 'Fora',
    fullName: 'Jessica Sáez Hernández',
    role: 'Alas',
    dorsal: 7,
    age: 40,
    price: 410,
    spriteSheetPath: '/assets/characters/fora.jpg',
    swatchPrimary: '#29221F',
    swatchSecondary: '#573E8C',
    fallback: {
      skinColor: '#F9CAA3',
      hairColor: '#2A211D',
      eyeColor: '#7A6330',
      hairStyle: 'long_wavy',
      septum: true,
    },
  },
  {
    id: 'char_sara_c',
    name: 'Sara C',
    fullName: 'Sara Coll Torres',
    role: 'Cierre',
    dorsal: 28,
    age: 26,
    isCaptain: true,
    price: 500,
    spriteSheetPath: '/assets/characters/sara_c.jpg',
    swatchPrimary: '#FACC15',
    swatchSecondary: '#573E8C',
    fallback: {
      skinColor: '#FAD0AC',
      hairColor: '#3B2518',
      eyeColor: '#4A2F1D',
      hairStyle: 'headband_long',
    },
  },
  {
    id: 'char_albiuss',
    name: 'Albiuss',
    fullName: 'Alba Díaz Martín',
    role: 'Alas',
    dorsal: 2,
    age: 29,
    isCaptain: true,
    price: 500,
    spriteSheetPath: '/assets/characters/albiuss.jpg',
    swatchPrimary: '#FACC15',
    swatchSecondary: '#573E8C',
    fallback: {
      skinColor: '#F7C49A',
      hairColor: '#4A2F1D',
      eyeColor: '#51341F',
      hairStyle: 'top_bun',
    },
  },
  {
    id: 'char_asensi',
    name: 'Asensi',
    fullName: 'Marta Asensi Peiró',
    role: 'Pívot',
    dorsal: 6,
    age: 31,
    isCaptain: true,
    price: 500,
    spriteSheetPath: '/assets/characters/asensi.jpg',
    swatchPrimary: '#FACC15',
    swatchSecondary: '#573E8C',
    fallback: {
      skinColor: '#F6C39B',
      hairColor: '#221C1A',
      eyeColor: '#41291A',
      hairStyle: 'long_wavy',
      hoops: true,
    },
  },
];

export const CHARACTER_BY_ID: Record<CharacterId, CharacterDef> = Object.fromEntries(
  CHARACTER_CATALOG.map((c) => [c.id, c])
) as Record<CharacterId, CharacterDef>;

export function getCharacterById(id: CharacterId): CharacterDef {
  return CHARACTER_BY_ID[id] ?? CHARACTER_BY_ID.char_mister;
}

export const FOOD_CATALOG: FoodItem[] = [
  {
    id: 'manzana',
    keyHint: '1',
    name: 'Manzana',
    shortDesc: 'Bocado rápido en el descanso',
    price: 8,
    hungerGain: 15,
    xpGain: 10,
    energyGain: 8,
    cooldownSec: 1.0,
    accentColor: '#DC3B3B',
    secondaryColor: '#3B9E52',
  },
  {
    id: 'cocacola',
    keyHint: '2',
    name: 'Coca-Cola',
    shortDesc: 'Chispa bien fría en el banquillo',
    price: 12,
    hungerGain: 18,
    xpGain: 24,
    energyGain: 18,
    cooldownSec: 1.4,
    accentColor: '#D91E2A',
    secondaryColor: '#FFFFFF',
  },
  {
    id: 'aguacate',
    keyHint: '3',
    name: 'Tostada Fit',
    shortDesc: 'Energía para el entrenamiento',
    price: 15,
    hungerGain: 26,
    xpGain: 18,
    energyGain: 14,
    cooldownSec: 1.6,
    accentColor: '#5B9A3A',
    secondaryColor: '#C89B54',
  },
  {
    id: 'hamburguesa',
    keyHint: '4',
    name: 'Hamburguesa Quality',
    shortDesc: 'Sacia mucho y calma al míster',
    price: 22,
    hungerGain: 40,
    xpGain: 28,
    energyGain: 16,
    cooldownSec: 2.1,
    accentColor: '#D97724',
    secondaryColor: '#F59E0B',
  },
  {
    id: 'pollo',
    keyHint: '5',
    name: 'Pollo y Arroz',
    shortDesc: 'Menú de entrenador de élite',
    price: 28,
    hungerGain: 50,
    xpGain: 34,
    energyGain: 25,
    cooldownSec: 2.5,
    accentColor: '#D97B29',
    secondaryColor: '#F5E6C8',
  },
];

export const EVOLUTION_STAGES: EvolutionStage[] = [
  {
    tier: 1,
    minLevel: 1,
    name: 'Míster de Patio',
    subtitle: 'Primeros entrenamientos',
    accessoryDesc: 'Silbato clásico y pizarra básica',
    roomUnlock: 'Pista 40×20 de entrenamiento',
    accentColor: '#64748B',
    auraColor: 'rgba(100, 116, 139, 0.16)',
  },
  {
    tier: 2,
    minLevel: 3,
    name: 'Técnico de Regional',
    subtitle: 'Orden en el 3-1 y 4-0',
    accessoryDesc: 'Cinta deportiva roja de intensidad',
    roomUnlock: 'Conos y setas tácticas en pista',
    accentColor: '#E85D3F',
    auraColor: 'rgba(245, 158, 11, 0.20)',
  },
  {
    tier: 3,
    minLevel: 5,
    name: 'Míster de Tercera',
    subtitle: 'Dominio del balón parado',
    accessoryDesc: 'Cinta dorada de categoría',
    roomUnlock: 'Pizarra táctica avanzada',
    accentColor: '#2B6CB0',
    auraColor: 'rgba(43, 108, 176, 0.24)',
  },
  {
    tier: 4,
    minLevel: 8,
    name: 'Entrenador de Segunda',
    subtitle: 'Presión alta y portero-jugador',
    accessoryDesc: 'Banda de campeón + chispas tácticas',
    roomUnlock: 'Pizarra luminosa de jugadas',
    accentColor: '#1E9E63',
    auraColor: 'rgba(30, 158, 99, 0.24)',
  },
  {
    tier: 5,
    minLevel: 11,
    name: 'Míster de Primera',
    subtitle: 'Élite del fútbol sala nacional',
    accessoryDesc: 'Capa de entrenador + emblema de oro',
    roomUnlock: 'Vitrina de copas en el pabellón',
    accentColor: '#C97A10',
    auraColor: 'rgba(201, 122, 16, 0.28)',
  },
  {
    tier: 6,
    minLevel: 15,
    name: 'Leyenda del 40×20',
    subtitle: 'Campeón continental',
    accessoryDesc: 'Corona dorada + anillo táctico orbital',
    roomUnlock: 'Estandarte de campeón de Futsal',
    accentColor: '#B8860B',
    auraColor: 'rgba(217, 154, 22, 0.32)',
  },
];

export function getXpForNextLevel(level: number): number {
  return Math.round(65 + (level - 1) * 28 + Math.pow(level - 1, 1.25) * 8);
}

export function getEvolutionStage(level: number): EvolutionStage {
  if (level >= 20) {
    const ascension = Math.floor((level - 20) / 3) + 1;
    const palettes = [
      { accent: '#C2410C', aura: 'rgba(234, 88, 12, 0.32)' },
      { accent: '#0F766E', aura: 'rgba(13, 148, 136, 0.32)' },
      { accent: '#1D4ED8', aura: 'rgba(37, 99, 235, 0.32)' },
      { accent: '#B45309', aura: 'rgba(217, 119, 6, 0.34)' },
    ];
    const palette = palettes[(ascension - 1) % palettes.length];
    return {
      tier: 6 + ascension,
      minLevel: 20 + (ascension - 1) * 3,
      name: `Ascensión 40×20 ${toRoman(ascension)}`,
      subtitle: 'Evolución constante infinita',
      accessoryDesc: `Corona suprema + ${ascension} estrella${ascension > 1 ? 's' : ''} de campeón`,
      roomUnlock: 'Pabellón Legendario al máximo',
      accentColor: palette.accent,
      auraColor: palette.aura,
    };
  }

  let current = EVOLUTION_STAGES[0];
  for (const stage of EVOLUTION_STAGES) {
    if (level >= stage.minLevel) {
      current = stage;
    }
  }
  return current;
}

export function getNextEvolutionStage(level: number): EvolutionStage {
  for (const stage of EVOLUTION_STAGES) {
    if (stage.minLevel > level) {
      return stage;
    }
  }
  const nextAscensionLevel =
    level < 20 ? 20 : 20 + (Math.floor((level - 20) / 3) + 1) * 3;
  return getEvolutionStage(nextAscensionLevel);
}

export function toRoman(num: number): string {
  const map: Array<[number, string]> = [
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let n = num;
  let res = '';
  for (const [val, sym] of map) {
    while (n >= val) {
      res += sym;
      n -= val;
    }
  }
  return res || 'I';
}

export function getMoodFromState(
  hunger: number,
  anger = 0,
  fun = 100
): MoodState {
  if (hunger <= 0) return 'muerto';
  if (anger >= 65 || hunger < 25) return 'muy_enfadado';
  if (anger >= 30 || hunger < 45 || fun < CRITICAL_FUN_THRESHOLD) return 'enfadado';
  if (anger >= 12 || hunger < 70 || fun < MIN_FUN_THRESHOLD) return 'neutro';
  return 'contento';
}

export const MOOD_META: Record<
  MoodState,
  {
    label: string;
    hungerStatus: string;
    color: string;
    bgTint: string;
    phrases: string[];
    angerPhrases?: string[];
  }
> = {
  contento: {
    label: 'Contento',
    hungerStatus: 'Saciado',
    color: '#1E9E63',
    bgTint: '#E9F7F0',
    phrases: [
      '¡Buena intensidad en el 40×20!',
      '¡Ese sistema 4-0 pinta de lujo!',
      '¡Así se gana el partido!',
      '¡A tope con la pizarra!',
    ],
  },
  neutro: {
    label: 'Neutro',
    hungerStatus: 'Bien',
    color: '#2B6CB0',
    bgTint: '#EBF3FB',
    phrases: [
      'Repasando los saques de banda...',
      'Pronto me entrará hambre, míster.',
      'Manteniendo la concentración.',
    ],
  },
  enfadado: {
    label: 'Enfadado',
    hungerStatus: 'Con hambre',
    color: '#D97706',
    bgTint: '#FEF3C7',
    phrases: [
      'OSTIA! OTRA VEZ DE CHARRETA!?',
      'Me voy a quedar calvo! Aún más, digo!',
      '¡Oye, que tengo hambre!',
      '¡Con el estómago vacío no dirijo!',
      '¡Haz preguntas tácticas y tráeme comida!',
    ],
    angerPhrases: [
      'OSTIA! OTRA VEZ DE CHARRETA!?',
      'Me voy a quedar calvo! Aún más, digo!',
      '¡Menos cachondeo y más intensidad en el 40×20!',
      '¡Concéntrate en la pizarra de una vez!',
    ],
  },
  muy_enfadado: {
    label: 'Muy enfadado',
    hungerStatus: 'Hambre crítica',
    color: '#DC2626',
    bgTint: '#FEE2E2',
    phrases: [
      'OSTIA! OTRA VEZ DE CHARRETA!?',
      'Me voy a quedar calvo! Aún más, digo!',
      '¡¡DAME DE COMER YA!!',
      '¡¡A CORRER VUELTAS A LA PISTA!!',
      '¡¡ME ESTÁIS SACANDO DE QUICIO!!',
    ],
    angerPhrases: [
      'OSTIA! OTRA VEZ DE CHARRETA!?',
      'Me voy a quedar calvo! Aún más, digo!',
      '¡¡A CORRER VUELTAS A LA PISTA!!',
      '¡¡ME ESTÁIS SACANDO DE QUICIO!!',
      '¡COMO SIGAS ASÍ, FÍSICO SIN BALÓN TODO EL ENTRENE!',
    ],
  },
  muerto: {
    label: 'Muerto',
    hungerStatus: 'Sin energía',
    color: '#52525B',
    bgTint: '#F4F4F5',
    phrases: ['Necesito revivir...'],
  },
};

export const RANDOM_COACH_PHRASES: string[] = [
  'Soy un cabezón, por eso este juego',
  'Magic pass!',
  'El 2-0 es el resultado más engañoso del deporte',
  '¡Chilenaa!',
  '¡Chuchiii dame un beso!',
];

export const BALL_SKINS: Record<BallSkinId, BallSkinPalette> = {
  ball_classic: {
    base: '#FFFFFF',
    panels: '#1F242D',
    stroke: '#1F242D',
    highlight: 'rgba(255,255,255,0.65)',
  },
  ball_morado: {
    base: '#7C54BA',
    panels: '#F8FAFC',
    stroke: '#2E1065',
    highlight: 'rgba(255,255,255,0.45)',
  },
  ball_neon: {
    base: '#BEF264',
    panels: '#14532D',
    stroke: '#14532D',
    highlight: 'rgba(255,255,255,0.55)',
  },
  ball_rojo: {
    base: '#EF4444',
    panels: '#FFF5F5',
    stroke: '#7F1D1D',
    highlight: 'rgba(255,255,255,0.42)',
  },
  ball_azul: {
    base: '#38BDF8',
    panels: '#0F172A',
    stroke: '#0C4A6E',
    highlight: 'rgba(255,255,255,0.48)',
  },
  ball_rosa: {
    base: '#F472B6',
    panels: '#500724',
    stroke: '#831843',
    highlight: 'rgba(255,255,255,0.45)',
  },
  ball_dorado: {
    base: '#FACC15',
    panels: '#78350F',
    stroke: '#713F12',
    highlight: 'rgba(255,255,255,0.6)',
  },
};

const CHARACTER_SHOP_ITEMS: ShopItem[] = CHARACTER_CATALOG.map((c) => {
  const parts: string[] = [];
  if (c.dorsal !== undefined) parts.push(`#${c.dorsal}`);
  parts.push(c.role);
  if (c.age !== undefined) parts.push(`${c.age} años`);

  return {
    id: c.id,
    category: 'character',
    name: c.name,
    shortDesc: parts.join(' · '),
    price: c.price,
    swatchPrimary: c.swatchPrimary,
    swatchSecondary: c.swatchSecondary,
    badge: c.isCaptain
      ? 'CAPITANA'
      : c.isCoach
        ? 'STAFF'
        : undefined,
  };
});

export const SHOP_ITEMS: ShopItem[] = [
  ...CHARACTER_SHOP_ITEMS,

  // Cabeza / Sombreros / Pelo
  {
    id: 'head_none',
    category: 'head',
    name: 'Estilo Original',
    shortDesc: 'El cabezón del míster tal cual',
    price: 0,
    swatchPrimary: '#E2E8F0',
    swatchSecondary: '#64748B',
  },
  {
    id: 'head_calva',
    category: 'head',
    name: 'Calva Reluciente',
    shortDesc: 'Brillo cegador de pizarra táctica',
    price: 14,
    swatchPrimary: '#F7C9A5',
    swatchSecondary: '#FFFBEB',
  },
  {
    id: 'head_boina',
    category: 'head',
    name: 'Boina Clásica',
    shortDesc: 'Toque elegante de banquillo',
    price: 16,
    swatchPrimary: '#1E3A5F',
    swatchSecondary: '#E85D3F',
  },
  {
    id: 'head_gorra',
    category: 'head',
    name: 'Gorra Morada',
    shortDesc: 'Gorra oficial con los colores del equipo',
    price: 18,
    swatchPrimary: '#573E8C',
    swatchSecondary: '#F8FAFC',
  },
  {
    id: 'head_pelo_largo',
    category: 'head',
    name: 'Pelo Largo',
    shortDesc: 'Melenaza al viento en el 40×20',
    price: 20,
    swatchPrimary: '#4A2C1D',
    swatchSecondary: '#7C4A2F',
  },
  {
    id: 'head_vaquero',
    category: 'head',
    name: 'Sombrero Vaquero',
    shortDesc: 'Sheriff del área y las transiciones',
    price: 24,
    swatchPrimary: '#92400E',
    swatchSecondary: '#F59E0B',
  },
  {
    id: 'head_sombrero',
    category: 'head',
    name: 'Sombrero de Copa',
    shortDesc: 'Máxima etiqueta en partidos de gala',
    price: 28,
    swatchPrimary: '#18181B',
    swatchSecondary: '#FACC15',
  },
  {
    id: 'head_corona',
    category: 'head',
    name: 'Corona del 40×20',
    shortDesc: 'Solo para campeones de liga',
    price: 40,
    swatchPrimary: '#FACC15',
    swatchSecondary: '#DC2626',
  },

  // Cara / Bigotes / Gafas
  {
    id: 'face_none',
    category: 'face',
    name: 'Cara Limpia',
    shortDesc: 'Sin accesorios faciales',
    price: 0,
    swatchPrimary: '#E2E8F0',
    swatchSecondary: '#64748B',
  },
  {
    id: 'face_bigote',
    category: 'face',
    name: 'Bigote Clásico',
    shortDesc: 'Bigote de míster de la vieja escuela',
    price: 12,
    swatchPrimary: '#3B2314',
    swatchSecondary: '#6B4226',
  },
  {
    id: 'face_bigote_manillar',
    category: 'face',
    name: 'Bigote Señorial',
    shortDesc: 'Puntas rizadas con mucho estilo',
    price: 18,
    swatchPrimary: '#1F1612',
    swatchSecondary: '#574136',
  },
  {
    id: 'face_gafas',
    category: 'face',
    name: 'Gafas de Míster',
    shortDesc: 'Actitud fría en los tiempos muertos',
    price: 22,
    swatchPrimary: '#111827',
    swatchSecondary: '#38BDF8',
  },
  {
    id: 'face_barba',
    category: 'face',
    name: 'Barba de Playoff',
    shortDesc: 'No se afeita hasta levantar copa',
    price: 25,
    swatchPrimary: '#3F2719',
    swatchSecondary: '#6D452E',
  },

  // Colores del balón
  {
    id: 'ball_classic',
    category: 'ball',
    name: 'Clásico Blanco',
    shortDesc: 'El cuero tradicional de fútbol sala',
    price: 0,
    swatchPrimary: '#FFFFFF',
    swatchSecondary: '#1F242D',
  },
  {
    id: 'ball_morado',
    category: 'ball',
    name: 'Morado Equipo',
    shortDesc: 'Balón con el color oficial del vestuario',
    price: 12,
    swatchPrimary: '#7C54BA',
    swatchSecondary: '#F8FAFC',
  },
  {
    id: 'ball_rojo',
    category: 'ball',
    name: 'Rojo Pasión',
    shortDesc: 'Alta visibilidad en pista azul',
    price: 15,
    swatchPrimary: '#EF4444',
    swatchSecondary: '#FFF5F5',
  },
  {
    id: 'ball_azul',
    category: 'ball',
    name: 'Azul Eléctrico',
    shortDesc: 'Estilo profesional de campeonato',
    price: 15,
    swatchPrimary: '#38BDF8',
    swatchSecondary: '#0F172A',
  },
  {
    id: 'ball_neon',
    category: 'ball',
    name: 'Neón 40×20',
    shortDesc: 'Lima flúor imposible de perder de vista',
    price: 16,
    swatchPrimary: '#BEF264',
    swatchSecondary: '#14532D',
  },
  {
    id: 'ball_rosa',
    category: 'ball',
    name: 'Rosa Flúor',
    shortDesc: 'Brilla en cada toque de cabeza',
    price: 18,
    swatchPrimary: '#F472B6',
    swatchSecondary: '#500724',
  },
  {
    id: 'ball_dorado',
    category: 'ball',
    name: 'Balón de Oro',
    shortDesc: 'Edición dorada para récords de toques',
    price: 26,
    swatchPrimary: '#FACC15',
    swatchSecondary: '#78350F',
  },
];

export const DEFAULT_OWNED_ITEMS: string[] = [
  'char_mister',
  'char_miguel',
  'head_none',
  'face_none',
  'ball_classic',
];

export const ENERGY_DURATION_SEC = 24 * 60 * 60;
export const BASE_HUNGER_DRAIN_PER_SEC = 100 / ENERGY_DURATION_SEC;

export const FUN_DURATION_SEC = 18 * 60 * 60;
export const BASE_FUN_DRAIN_PER_SEC = 100 / FUN_DURATION_SEC;
export const MIN_FUN_THRESHOLD = 35;
export const CRITICAL_FUN_THRESHOLD = 15;

export function getEnergyDrainMultiplierFromFun(fun: number): number {
  if (fun < CRITICAL_FUN_THRESHOLD) return 2.5;
  if (fun < MIN_FUN_THRESHOLD) return 1.75;
  return 1;
}

export const INITIAL_PET_STATE = (): PetState => ({
  hunger: 82,
  fun: 82,
  anger: 0,
  money: 15,
  level: 1,
  xp: 0,
  totalXp: 0,
  mealsFed: 0,
  petsGiven: 0,
  questionsRight: 0,
  questionsWrong: 0,
  quizStreak: 0,
  bestHeaders: 0,
  playsCompleted: 0,
  pranksPulled: 0,
  careStreakSec: 0,
  bestStreakSec: 0,
  aliveSec: 0,
  lastSavedAt: Date.now(),
  evolutionCount: 0,
  ownedItems: [...DEFAULT_OWNED_ITEMS],
  equippedCharacter: 'char_mister',
  equippedHead: 'head_none',
  equippedFace: 'face_none',
  equippedBall: 'ball_classic',
});

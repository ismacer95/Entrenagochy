import { FutsalQuestion } from './types';

/**
 * ============================================================================
 * PREGUNTAS PERSONALIZADAS DEL EQUIPO — ENTRENAGOCHY
 * ============================================================================
 * Archivo editable por el entrenador/a para adaptar el Quiz a su equipo.
 *
 * REGLAS OFICIALES DE PREGUNTAS DEL EQUIPO (4 categorías):
 *   1. 'Nombre de la jugada' -> ¿Cómo se llama esta jugada?
 *   2. 'Siguiente pase'      -> ¿A qué jugadora va el siguiente pase (Nº)?
 *   3. 'Pierna hábil'        -> ¿Qué pierna debe tener la jugadora nº (x)?
 *   4. 'Saque de portera'    -> ¿Dónde sacará la portera (Salida presión portería)?
 *
 * CÓMO EDITAR O AÑADIR UNA PREGUNTA:
 * - playId disponibles (los 18 JSON cargados en src/game/teamPlays.ts):
 *     'play_pos1'       -> Ataque posicional (opción 2º palo J3)
 *     'play_pos2'       -> Ataque posicional (opción cambio a derecha y 2º palo J2)
 *     'play_pos3'       -> Ataque posicional (opción inicio izquierda J3, cambio a J4 y 2º palo J5)
 *     'play_kiwi'       -> KIWI (córner desde izquierda)
 *     'play_pepsi'      -> Pepsi (córner desde derecha - disparo J3)
 *     'play_pepsi_v2'   -> Pepsi v2 (córner desde derecha - disparo directo J4)
 *     'play_pepsi_v3'   -> Pepsi v3 (córner desde derecha - pase de J3 a J5 en área)
 *     'play_limpia'     -> Limpia (banda ofensiva izquierda - directo a J3)
 *     'play_limpia_v2'  -> Limpia v2 (banda ofensiva izquierda - apoyo atrás J4 y pared a J2)
 *     'play_limpia_v3'  -> Limpia v3 (banda ofensiva izquierda - primer palo J5 y descarga a J2)
 *     'play_0'          -> 0 (Salida presión portería)
 *     'play_1v1'        -> 1 (Salida presión portería - opción larga a J5)
 *     'play_1v2'        -> 1 (Salida presión portería - opción corta a J3)
 *     'play_2'          -> 2 (Salida presión portería)
 *     'play_num_izq'    -> Número izquierda (paralela a J4 y descarga a J2)
 *     'play_num_izq_v2' -> Número izquierda v2 (cambio a J2 en derecha y pared con J5)
 *     'play_num_der'    -> Número derecha (pared por derecha con J5 y 2º palo J4)
 *     'play_num_der_v2' -> Número derecha v2 (diagonal a J4 y 2º palo derecho J2)
 *
 * - Campos clave de cada pregunta:
 *     options        -> Siempre 4 opciones [A, B, C, D] de longitud parecida.
 *     correctIndex   -> Si solo hay UNA respuesta correcta: 0=A, 1=B, 2=C, 3=D.
 *     correctIndices -> Si hay VARIAS opciones válidas a la vez (selección múltiple),
 *                       usa una lista, por ejemplo: correctIndices: [1, 3] (B y D).
 *                       El jugador tendrá que marcar todas las opciones válidas y confirmar.
 *     startStep      -> Paso inicial de la animación (empieza en 1).
 *     endStep        -> Paso hasta donde se anima antes de responder.
 *     revealEndStep  -> Paso hasta donde se muestra la resolución al contestar.
 *     highlightPlayer       -> Dorsal (1..5) rodeado en amarillo en la pizarra.
 *     pauseAtEndStep        -> true para pausar justo antes del pase/saque.
 *     hideTitleBeforeAnswer -> true para ocultar el nombre antes de responder.
 * ============================================================================
 */

export const TEAM_PLAY_QUESTIONS: FutsalQuestion[] = [
  // ==========================================================================
  // 1. ¿CÓMO SE LLAMA ESTA JUGADA? (9 preguntas)
  // ==========================================================================
  {
    id: 'eq_nom_kiwi',
    category: 'Nombre de la jugada',
    difficulty: 'Fácil',
    rewardMoney: 8,
    rewardXp: 15,
    question: 'Observa la pizarra animada: ¿cómo se llama esta jugada?',
    options: ['Pepsi', 'KIWI', 'Limpia', 'Jugada 0'],
    correctIndex: 1,
    explanation:
      'Es KIWI: córner desde banda izquierda con bloqueos profundos de J3 y J4, pase a J5, descarga de J4 y golpeo directo de J2.',
    tacticalVisual: {
      playId: 'play_kiwi',
      startStep: 1,
      endStep: 5,
      revealEndStep: 6,
      hideTitleBeforeAnswer: true,
    },
  },
  {
    id: 'eq_nom_pepsi',
    category: 'Nombre de la jugada',
    difficulty: 'Fácil',
    rewardMoney: 8,
    rewardXp: 15,
    question: 'Mira este córner desde banda derecha: ¿cómo se llama esta jugada?',
    options: ['KIWI', 'Limpia', 'Pepsi', 'Jugada 2'],
    correctIndex: 2,
    explanation:
      'Es Pepsi: saque de esquina desde la derecha hacia J4 en frontal y conducción hacia dentro para finalizar directo (v2), ceder a J3 para disparo (v1) o conectar con J5 en el área (v3).',
    tacticalVisual: {
      playId: 'play_pepsi',
      startStep: 1,
      endStep: 5,
      revealEndStep: 6,
      hideTitleBeforeAnswer: true,
    },
  },
  {
    id: 'eq_nom_limpia',
    category: 'Nombre de la jugada',
    difficulty: 'Fácil',
    rewardMoney: 8,
    rewardXp: 15,
    question: 'Fíjate en esta banda ofensiva: ¿cómo se llama esta jugada?',
    options: ['Limpia', 'KIWI', 'Pepsi', 'Jugada 1'],
    correctIndex: 0,
    explanation:
      'Es Limpia: J5 arrastra su marca al primer palo para limpiar el centro y abrir tres salidas al saque de J2: ruptura directa de J3 (v1), apoyo atrás con J4 (v2) o descarga de cara de J5 (v3).',
    tacticalVisual: {
      playId: 'play_limpia',
      startStep: 1,
      endStep: 3,
      revealEndStep: 4,
      hideTitleBeforeAnswer: true,
    },
  },
  {
    id: 'eq_nom_0',
    category: 'Nombre de la jugada',
    difficulty: 'Fácil',
    rewardMoney: 8,
    rewardXp: 15,
    question: 'Observa esta salida de presión desde portería: ¿cómo se llama esta jugada?',
    options: ['Jugada 2', 'Jugada 1', 'Limpia', 'Jugada 0'],
    correctIndex: 3,
    explanation:
      'Es la Jugada 0 (Salida presión portería): movimientos sin balón para fijar marcas, salida con J2, cruce de J4 y apoyo hacia Zona 2.',
    tacticalVisual: {
      playId: 'play_0',
      startStep: 1,
      endStep: 6,
      revealEndStep: 7,
      hideTitleBeforeAnswer: true,
    },
  },
  {
    id: 'eq_nom_1',
    category: 'Nombre de la jugada',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question: 'La portera avanza con balón a su derecha: ¿cómo se llama esta jugada?',
    options: ['Jugada 0', 'Jugada 1', 'Jugada 2', 'Pepsi'],
    correctIndex: 1,
    explanation:
      'Es la Jugada 1 (Salida presión portería): la portera gana unos metros hacia la derecha para abrir salida larga a J5 en banda o corta a J3.',
    tacticalVisual: {
      playId: 'play_1v1',
      startStep: 1,
      endStep: 5,
      revealEndStep: 6,
      hideTitleBeforeAnswer: true,
    },
  },
  {
    id: 'eq_nom_2',
    category: 'Nombre de la jugada',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question: 'Mira el saque inicial a banda izquierda y el cambio a derecha: ¿cómo se llama esta jugada?',
    options: ['Jugada 2', 'Jugada 0', 'Jugada 1', 'KIWI'],
    correctIndex: 0,
    explanation:
      'Es la Jugada 2 (Salida presión portería): la portera saca a J3 en ala izquierda, se cambia rápido a J2 en banda derecha y se progresa con J5.',
    tacticalVisual: {
      playId: 'play_2',
      startStep: 1,
      endStep: 6,
      revealEndStep: 7,
      hideTitleBeforeAnswer: true,
    },
  },
  {
    id: 'eq_nom_num_izq',
    category: 'Nombre de la jugada',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question: 'Fíjate en este saque de banda en pista propia: ¿cómo se llama esta jugada?',
    options: [
      'Número derecha',
      'Ataque posicional',
      'Número izquierda',
      'Salida presión 2',
    ],
    correctIndex: 2,
    explanation:
      'Es Número izquierda: saque de banda desde la izquierda con J3 pudiendo conectar en paralela con J4 (v1) o cambiar de orientación a J2 en banda derecha para pared con J5 (v2).',
    tacticalVisual: {
      playId: 'play_num_izq',
      startStep: 1,
      endStep: 5,
      revealEndStep: 6,
      hideTitleBeforeAnswer: true,
    },
  },
  {
    id: 'eq_nom_num_der',
    category: 'Nombre de la jugada',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question: 'Observa este saque de banda por el costado derecho: ¿cómo se llama esta jugada?',
    options: [
      'Número izquierda',
      'Ataque posicional',
      'Salida presión 1',
      'Número derecha',
    ],
    correctIndex: 3,
    explanation:
      'Es Número derecha: saque en banda derecha hacia J2 con dos salidas: pared por fuera con J5 y 2º palo a J4 (v1), o diagonal directa a J4 para cruzar al 2º palo a J2 (v2).',
    tacticalVisual: {
      playId: 'play_num_der',
      startStep: 1,
      endStep: 5,
      revealEndStep: 6,
      hideTitleBeforeAnswer: true,
    },
  },
  {
    id: 'eq_nom_posicional',
    category: 'Nombre de la jugada',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question: 'Observa la circulación de balón y llegada al segundo palo: ¿cómo se llama esta jugada?',
    options: [
      'Ataque posicional',
      'Número izquierda',
      'Número derecha',
      'Salida presión 0',
    ],
    correctIndex: 0,
    explanation:
      'Es nuestro Ataque posicional: circulación pautada para mover a la defensa, conectar con la pívot J5 y finalizar al segundo palo.',
    tacticalVisual: {
      playId: 'play_pos1',
      startStep: 5,
      endStep: 11,
      revealEndStep: 12,
      hideTitleBeforeAnswer: true,
    },
  },

  // ==========================================================================
  // 2. ¿A QUÉ JUGADORA VA EL SIGUIENTE PASE (Nº)? (19 preguntas)
  // ==========================================================================
  {
    id: 'eq_pase_kiwi_1',
    category: 'Siguiente pase',
    difficulty: 'Fácil',
    rewardMoney: 8,
    rewardXp: 15,
    question:
      'En KIWI, la jugadora 5 acaba de recibir del córner. ¿A qué jugadora va el siguiente pase (Nº)?',
    options: ['Jugadora 2', 'Jugadora 3', 'Jugadora 4', 'Jugadora 5'],
    correctIndex: 2,
    explanation:
      'Tras su bloqueo profundo, la jugadora 4 vuelve a aparecer de cara para recibir el pase de J5 y preparar la descarga.',
    tacticalVisual: {
      playId: 'play_kiwi',
      startStep: 1,
      endStep: 2,
      revealEndStep: 3,
      highlightPlayer: 5,
      pauseAtEndStep: true,
    },
  },
  {
    id: 'eq_pase_kiwi_2',
    category: 'Siguiente pase',
    difficulty: 'Fácil',
    rewardMoney: 8,
    rewardXp: 15,
    question:
      'En KIWI, la jugadora 4 recibe de J5 en la frontal. ¿A qué jugadora va el siguiente pase (Nº)?',
    options: ['Jugadora 2', 'Jugadora 3', 'Jugadora 4', 'Jugadora 5'],
    correctIndex: 0,
    explanation:
      'J4 pisa y descarga de frente para la entrada en carrera de la jugadora 2, que arma el golpeo directo a portería.',
    tacticalVisual: {
      playId: 'play_kiwi',
      startStep: 2,
      endStep: 3,
      revealEndStep: 5,
      highlightPlayer: 4,
      pauseAtEndStep: true,
    },
  },
  {
    id: 'eq_pase_pepsi',
    category: 'Siguiente pase',
    difficulty: 'Media',
    rewardMoney: 12,
    rewardXp: 22,
    question:
      'En Pepsi, la jugadora 4 conduce desde la derecha hacia el centro. Según nuestras variantes, ¿qué dos opciones tiene?',
    options: [
      'Pasar a la jugadora 3 en frontal izquierda',
      'Disparar directamente a portería',
      'Devolver el balón al córner a la jugadora 2',
      'Reiniciar atrás hacia la portera J1',
    ],
    correctIndices: [0, 1],
    explanation:
      'Al conducir hacia el carril central en Pepsi, J4 puede elegir entre disparar directamente a portería (v2) o ceder lateralmente a la jugadora 3 en frontal izquierda (v1 y v3).',
    tacticalVisual: {
      playId: 'play_pepsi',
      startStep: 1,
      endStep: 3,
      revealEndStep: 5,
      highlightPlayer: 4,
      pauseAtEndStep: true,
    },
  },
  {
    id: 'eq_pase_pepsi_v3',
    category: 'Siguiente pase',
    difficulty: 'Media',
    rewardMoney: 12,
    rewardXp: 22,
    question:
      'En Pepsi, la jugadora 3 recibe de J4 en frontal izquierda. Según nuestras variantes (v1 y v3), ¿qué dos opciones tiene?',
    options: [
      'Disparar directamente a portería',
      'Pasar al área a la jugadora 5',
      'Devolver el balón al córner a J2',
      'Pisar hacia atrás hacia la portera',
    ],
    correctIndices: [0, 1],
    explanation:
      'Cuando J3 recibe en frontal izquierda en Pepsi, puede armar el disparo directo a puerta (v1) o filtrar el pase interior al área para que finalice J5 (v3).',
    tacticalVisual: {
      playId: 'play_pepsi_v3',
      startStep: 2,
      endStep: 4,
      revealEndStep: 6,
      highlightPlayer: 3,
      pauseAtEndStep: true,
    },
  },
  {
    id: 'eq_pase_limpia',
    category: 'Siguiente pase',
    difficulty: 'Media',
    rewardMoney: 12,
    rewardXp: 22,
    question:
      'En Limpia, la jugadora 2 saca de banda izquierda mientras J5 limpia el centro. Según nuestras 3 variantes, ¿a qué jugadoras puede pasar (Nº)?',
    options: [
      'Jugadora 2 (conducción directa)',
      'Jugadora 3 (ruptura al centro)',
      'Jugadora 4 (apoyo atrás)',
      'Jugadora 5 (primer palo izquierdo)',
    ],
    correctIndices: [1, 2, 3],
    explanation:
      'En el saque de Limpia, J2 tiene tres opciones según la defensa: pase directo al hueco central para J3 (v1), apoyo atrás a J4 para pared (v2) o pase al primer palo a J5 para descarga de cara (v3).',
    tacticalVisual: {
      playId: 'play_limpia',
      startStep: 1,
      endStep: 1,
      revealEndStep: 3,
      highlightPlayer: 2,
      pauseAtEndStep: true,
    },
  },
  {
    id: 'eq_pase_limpia_v2',
    category: 'Siguiente pase',
    difficulty: 'Fácil',
    rewardMoney: 8,
    rewardXp: 15,
    question:
      'En Limpia (variante 2), J4 recibe el saque atrás de J2. ¿A qué jugadora va el siguiente pase (Nº)?',
    options: ['Jugadora 2', 'Jugadora 3', 'Jugadora 4', 'Jugadora 5'],
    correctIndex: 0,
    explanation:
      'Tras recibir el saque atrás en Limpia v2, J4 devuelve la pared a la entrada de la jugadora 2 desde banda izquierda para que arme el disparo a gol.',
    tacticalVisual: {
      playId: 'play_limpia_v2',
      startStep: 1,
      endStep: 2,
      revealEndStep: 4,
      highlightPlayer: 4,
      pauseAtEndStep: true,
    },
  },
  {
    id: 'eq_pase_limpia_v3',
    category: 'Siguiente pase',
    difficulty: 'Fácil',
    rewardMoney: 8,
    rewardXp: 15,
    question:
      'En Limpia (variante 3), J5 recibe el saque de J2 en el primer palo izquierdo. ¿A qué jugadora va el siguiente pase (Nº)?',
    options: ['Jugadora 2', 'Jugadora 3', 'Jugadora 4', 'Jugadora 5'],
    correctIndex: 0,
    explanation:
      'En Limpia v3, J5 fija en el primer palo izquierdo y descarga de cara hacia la frontal izquierda para el golpeo directo de la jugadora 2.',
    tacticalVisual: {
      playId: 'play_limpia_v3',
      startStep: 1,
      endStep: 2,
      revealEndStep: 4,
      highlightPlayer: 5,
      pauseAtEndStep: true,
    },
  },
  {
    id: 'eq_pase_pos_inicio',
    category: 'Siguiente pase',
    difficulty: 'Media',
    rewardMoney: 12,
    rewardXp: 22,
    question:
      'Al iniciar Ataque posicional, el cierre J2 tiene el balón en el centro. Según nuestras 3 variantes, ¿a qué dos alas puede dar el primer pase (Nº)?',
    options: [
      'Jugadora 1 (portera atrás)',
      'Jugadora 3 (ala izquierda)',
      'Jugadora 4 (ala derecha)',
      'Jugadora 5 (pívot directo)',
    ],
    correctIndices: [1, 2],
    explanation:
      'En el inicio de Ataque posicional, J2 puede abrir hacia el ala derecha con J4 (variantes 1 y 2) o directamente hacia el ala izquierda con J3 (variante 3).',
    tacticalVisual: {
      playId: 'play_pos3',
      startStep: 1,
      endStep: 1,
      revealEndStep: 2,
      highlightPlayer: 2,
      pauseAtEndStep: true,
    },
  },
  {
    id: 'eq_pase_pos1',
    category: 'Siguiente pase',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question:
      'En Ataque posicional, J4 recibe la descarga de la pívot J5. ¿A qué jugadora va el siguiente pase (Nº)?',
    options: ['Jugadora 2', 'Jugadora 3', 'Jugadora 4', 'Jugadora 5'],
    correctIndex: 1,
    explanation:
      'Con J2 guardando el balance atrás, la jugadora 4 sirve el pase tenso al segundo palo para que empuje la jugadora 3.',
    tacticalVisual: {
      playId: 'play_pos1',
      startStep: 7,
      endStep: 9,
      revealEndStep: 11,
      highlightPlayer: 4,
      pauseAtEndStep: true,
    },
  },
  {
    id: 'eq_pase_pos_opciones',
    category: 'Siguiente pase',
    difficulty: 'Media',
    rewardMoney: 12,
    rewardXp: 22,
    question:
      'En Ataque posicional, J4 recibe en ala izquierda tras el paso 6. ¿Qué opciones de pase existen en nuestras variantes?',
    options: [
      'Jugadora 2 (cambio a derecha)',
      'Jugadora 3 (apoyo hacia atrás)',
      'Portera J1 (reinicio en área)',
      'Jugadora 5 (pase a la pívot)',
    ],
    correctIndices: [0, 3],
    explanation:
      'Desde ala izquierda en Ataque posicional tenemos dos salidas: filtrar interior a la pívot J5 o cambiar de banda hacia J2 en el costado derecho.',
    tacticalVisual: {
      playId: 'play_pos1',
      startStep: 5,
      endStep: 7,
      revealEndStep: 8,
      highlightPlayer: 4,
      pauseAtEndStep: true,
    },
  },
  {
    id: 'eq_pase_pos2',
    category: 'Siguiente pase',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question:
      'En Ataque posicional, J4 llega a línea de fondo derecha tras pared con J5. ¿A qué jugadora va el siguiente pase (Nº)?',
    options: ['Jugadora 2', 'Jugadora 3', 'Jugadora 4', 'Jugadora 5'],
    correctIndex: 0,
    explanation:
      'J4 cruza el pase raso desde la banda derecha hacia el segundo palo izquierdo donde entra sola la jugadora 2.',
    tacticalVisual: {
      playId: 'play_pos2',
      startStep: 8,
      endStep: 11,
      revealEndStep: 13,
      highlightPlayer: 4,
      pauseAtEndStep: true,
    },
  },
  {
    id: 'eq_pase_pos3_1',
    category: 'Siguiente pase',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question:
      'En Ataque posicional (variante 3), J3 conduce desde ala izquierda hacia el centro con apoyo de J2. ¿A qué jugadora va el siguiente pase (Nº)?',
    options: ['Jugadora 2', 'Jugadora 3', 'Jugadora 4', 'Jugadora 5'],
    correctIndex: 2,
    explanation:
      'Tras ganar el carril central desde la izquierda, J3 cambia la orientación en diagonal hacia la jugadora 4, que espera abierta en banda derecha.',
    tacticalVisual: {
      playId: 'play_pos3',
      startStep: 1,
      endStep: 3,
      revealEndStep: 4,
      highlightPlayer: 3,
      pauseAtEndStep: true,
    },
  },
  {
    id: 'eq_pase_pos3_2',
    category: 'Siguiente pase',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question:
      'En Ataque posicional (variante 3), J4 apura banda derecha tras recibir el cambio de J3. ¿A qué jugadora va el siguiente pase (Nº)?',
    options: ['Jugadora 2', 'Jugadora 3', 'Jugadora 4', 'Jugadora 5'],
    correctIndex: 3,
    explanation:
      'Al ganar profundidad por banda derecha, la jugadora 4 sirve el pase tenso al segundo palo izquierdo para que la pívot J5 empuje a gol.',
    tacticalVisual: {
      playId: 'play_pos3',
      startStep: 3,
      endStep: 5,
      revealEndStep: 7,
      highlightPlayer: 4,
      pauseAtEndStep: true,
    },
  },
  {
    id: 'eq_pase_num_izq',
    category: 'Siguiente pase',
    difficulty: 'Media',
    rewardMoney: 12,
    rewardXp: 22,
    question:
      'En Número izquierda, J3 tiene el balón en el saque de banda tras el movimiento inicial. Según nuestras variantes (v1 y v2), ¿a qué dos jugadoras puede pasar (Nº)?',
    options: [
      'Jugadora 2 (cambio a banda derecha)',
      'Jugadora 3 (conducción interior)',
      'Jugadora 4 (paralela por izquierda)',
      'Jugadora 5 (pase largo al área)',
    ],
    correctIndices: [0, 2],
    explanation:
      'En Número izquierda, J3 puede jugar la paralela por banda izquierda a J4 (v1) o cambiar de orientación en diagonal hacia J2 en banda derecha (v2).',
    tacticalVisual: {
      playId: 'play_num_izq',
      startStep: 1,
      endStep: 2,
      revealEndStep: 4,
      highlightPlayer: 3,
      pauseAtEndStep: true,
    },
  },
  {
    id: 'eq_pase_num_izq_v2_1',
    category: 'Siguiente pase',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question:
      'En Número izquierda (variante 2), J2 recibe en banda derecha el cambio de J3. ¿A qué jugadora va el siguiente pase (Nº)?',
    options: ['Jugadora 2', 'Jugadora 3', 'Jugadora 4', 'Jugadora 5'],
    correctIndex: 3,
    explanation:
      'Tras recibir en banda derecha en Número izquierda v2, J2 juega la paralela por fuera a la jugadora 5 y dobla inmediatamente por la banda.',
    tacticalVisual: {
      playId: 'play_num_izq_v2',
      startStep: 1,
      endStep: 2,
      revealEndStep: 4,
      highlightPlayer: 2,
      pauseAtEndStep: true,
    },
  },
  {
    id: 'eq_pase_num_izq_v2_2',
    category: 'Siguiente pase',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question:
      'En Número izquierda (variante 2), J5 recibe la paralela de J2 en banda derecha. ¿A qué jugadora va el siguiente pase (Nº)?',
    options: ['Jugadora 2', 'Jugadora 3', 'Jugadora 4', 'Jugadora 5'],
    correctIndex: 0,
    explanation:
      'J5 devuelve la pared por la línea de banda derecha hacia la ruptura en velocidad de la jugadora 2.',
    tacticalVisual: {
      playId: 'play_num_izq_v2',
      startStep: 2,
      endStep: 3,
      revealEndStep: 5,
      highlightPlayer: 5,
      pauseAtEndStep: true,
    },
  },
  {
    id: 'eq_pase_num_der_opciones',
    category: 'Siguiente pase',
    difficulty: 'Media',
    rewardMoney: 12,
    rewardXp: 22,
    question:
      'En Número derecha, J2 recibe en banda derecha el saque de J4. Según nuestras variantes (v1 y v2), ¿a qué dos jugadoras puede pasar (Nº)?',
    options: [
      'Jugadora 2 (conducción atrás)',
      'Jugadora 3 (apoyo en banda izquierda)',
      'Jugadora 4 (diagonal al carril central)',
      'Jugadora 5 (paralela por banda derecha)',
    ],
    correctIndices: [2, 3],
    explanation:
      'En Número derecha, J2 puede jugar en paralela por banda derecha con J5 para hacer pared (v1) o lanzar la diagonal directa hacia J4 en el carril central-izquierdo (v2).',
    tacticalVisual: {
      playId: 'play_num_der_v2',
      startStep: 1,
      endStep: 2,
      revealEndStep: 3,
      highlightPlayer: 2,
      pauseAtEndStep: true,
    },
  },
  {
    id: 'eq_pase_num_der',
    category: 'Siguiente pase',
    difficulty: 'Pro',
    rewardMoney: 12,
    rewardXp: 22,
    question:
      'En Número derecha (variante 1), J2 recibe la pared de J5 en banda derecha. ¿A qué jugadora va el siguiente pase (Nº)?',
    options: ['Jugadora 2', 'Jugadora 3', 'Jugadora 4', 'Jugadora 5'],
    correctIndex: 2,
    explanation:
      'Tras doblar por banda derecha con J5, la jugadora 2 cruza el balón al segundo palo izquierdo hacia la llegada de la jugadora 4.',
    tacticalVisual: {
      playId: 'play_num_der',
      startStep: 2,
      endStep: 4,
      revealEndStep: 5,
      highlightPlayer: 2,
      pauseAtEndStep: true,
    },
  },
  {
    id: 'eq_pase_num_der_v2',
    category: 'Siguiente pase',
    difficulty: 'Pro',
    rewardMoney: 12,
    rewardXp: 22,
    question:
      'En Número derecha (variante 2), J4 recibe la diagonal de J2 y avanza hacia el área. ¿A qué jugadora va el siguiente pase (Nº)?',
    options: ['Jugadora 2', 'Jugadora 3', 'Jugadora 4', 'Jugadora 5'],
    correctIndex: 0,
    explanation:
      'Tras ganar metros por el carril central-izquierdo, la jugadora 4 cruza el pase al segundo palo derecho donde llega sola la jugadora 2 para empujar a gol.',
    tacticalVisual: {
      playId: 'play_num_der_v2',
      startStep: 2,
      endStep: 4,
      revealEndStep: 6,
      highlightPlayer: 4,
      pauseAtEndStep: true,
    },
  },

  // Nota: las preguntas de pase en Salida de Presión (0, 1, 2) que dependen de
  // variantes aún no subidas se han omitido para no dar respuestas erróneas.

  // ==========================================================================
  // 3. ¿QUÉ PIERNA DEBE TENER LA JUGADORA Nº (X)? (10 preguntas)
  // ==========================================================================
  {
    id: 'eq_pierna_kiwi_2',
    category: 'Pierna hábil',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question:
      'En KIWI, ¿qué pierna debe tener la jugadora nº 2 para armar el golpeo directo desde la pisada de J4?',
    options: [
      'Pierna izquierda (perfil natural)',
      'Pierna derecha (pierna cambiada)',
      'Pierna izquierda (pierna cambiada)',
      'Pierna derecha (perfil natural)',
    ],
    correctIndex: 1,
    explanation:
      'Al entrar desde la izquierda hacia la frontal sobre la pisada de J4, una jugadora diestra (pierna cambiada en banda izquierda) encuentra el perfil limpio de disparo.',
    tacticalVisual: {
      playId: 'play_kiwi',
      startStep: 2,
      endStep: 5,
      revealEndStep: 6,
      highlightPlayer: 2,
    },
  },
  {
    id: 'eq_pierna_pepsi_3',
    category: 'Pierna hábil',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question:
      'En Pepsi, ¿qué pierna debe tener la jugadora nº 3 para finalizar de primeras desde frontal izquierda?',
    options: [
      'Pierna derecha (pierna cambiada)',
      'Pierna izquierda (perfil natural)',
      'Pierna izquierda (pierna cambiada)',
      'Pierna derecha (perfil natural)',
    ],
    correctIndex: 0,
    explanation:
      'El pase llega desde la derecha hacia la frontal izquierda: una jugadora diestra (a pierna cambiada en ese perfil) golpea de primeras buscando el palo largo.',
    tacticalVisual: {
      playId: 'play_pepsi',
      startStep: 3,
      endStep: 5,
      revealEndStep: 6,
      highlightPlayer: 3,
    },
  },
  {
    id: 'eq_pierna_pos1_4',
    category: 'Pierna hábil',
    difficulty: 'Pro',
    rewardMoney: 12,
    rewardXp: 22,
    question:
      'En Ataque posicional, ¿qué pierna debe tener la jugadora nº 4 para recibir en ala izquierda y conducir hacia dentro?',
    options: [
      'Pierna izquierda (perfil natural)',
      'Pierna derecha (perfil natural)',
      'Pierna derecha (pierna cambiada)',
      'Pierna izquierda (pierna cambiada)',
    ],
    correctIndex: 2,
    explanation:
      'Al jugar en banda izquierda a pierna cambiada (diestra), J4 conduce hacia dentro con el balón protegido y el ángulo abierto para filtrar a la pívot J5.',
    tacticalVisual: {
      playId: 'play_pos1',
      startStep: 6,
      endStep: 8,
      revealEndStep: 10,
      highlightPlayer: 4,
    },
  },
  {
    id: 'eq_pierna_pos2_2',
    category: 'Pierna hábil',
    difficulty: 'Pro',
    rewardMoney: 12,
    rewardXp: 22,
    question:
      'En Ataque posicional, ¿qué pierna debe tener la jugadora nº 2 para empujar el pase cruzado en el 2º palo izquierdo?',
    options: [
      'Pierna derecha (pierna cambiada)',
      'Pierna derecha (perfil natural)',
      'Pierna izquierda (pierna cambiada)',
      'Pierna izquierda (perfil natural)',
    ],
    correctIndex: 3,
    explanation:
      'Atacando el segundo palo izquierdo sobre pase tenso desde banda derecha, la pierna izquierda (perfil natural) cierra el ángulo y empuja de primeras.',
    tacticalVisual: {
      playId: 'play_pos2',
      startStep: 10,
      endStep: 13,
      revealEndStep: 14,
      highlightPlayer: 2,
    },
  },
  {
    id: 'eq_pierna_num_izq_4',
    category: 'Pierna hábil',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question:
      'En Número izquierda, ¿qué pierna debe tener la jugadora nº 4 al recibir la paralela pegada a banda izquierda?',
    options: [
      'Pierna izquierda (perfil natural)',
      'Pierna derecha (perfil natural)',
      'Pierna derecha (pierna cambiada)',
      'Pierna izquierda (pierna cambiada)',
    ],
    correctIndex: 0,
    explanation:
      'Recibiendo la paralela pegada a banda izquierda con la defensora por dentro, pisar con pierna izquierda (perfil natural) protege el balón y facilita descargar a J2.',
    tacticalVisual: {
      playId: 'play_num_izq',
      startStep: 2,
      endStep: 4,
      revealEndStep: 5,
      highlightPlayer: 4,
    },
  },
  {
    id: 'eq_pierna_num_der_2',
    category: 'Pierna hábil',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question:
      'En Número derecha, ¿qué pierna debe tener la jugadora nº 2 al doblar por banda derecha y cruzar a J4?',
    options: [
      'Pierna izquierda (perfil natural)',
      'Pierna derecha (pierna cambiada)',
      'Pierna derecha (perfil natural)',
      'Pierna izquierda (pierna cambiada)',
    ],
    correctIndex: 2,
    explanation:
      'Al romper por banda derecha tras la pared con J5, la pierna derecha (perfil natural) permite meter el pase tenso y raso al segundo palo sin frenarse.',
    tacticalVisual: {
      playId: 'play_num_der',
      startStep: 3,
      endStep: 5,
      revealEndStep: 6,
      highlightPlayer: 2,
    },
  },
  {
    id: 'eq_pierna_pepsi_v2_4',
    category: 'Pierna hábil',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question:
      'En Pepsi (variante 2), ¿qué pierna debe tener la jugadora nº 4 para conducir desde la derecha hacia el centro y disparar directo a puerta?',
    options: [
      'Pierna derecha (perfil natural)',
      'Pierna izquierda (pierna cambiada)',
      'Pierna izquierda (perfil natural)',
      'Pierna derecha (pierna cambiada)',
    ],
    correctIndex: 1,
    explanation:
      'Al recibir en el costado derecho y conducir hacia el carril central, una jugadora zurda (a pierna cambiada en banda derecha) queda perfilada para disparar directamente a portería.',
    tacticalVisual: {
      playId: 'play_pepsi_v2',
      startStep: 2,
      endStep: 3,
      revealEndStep: 4,
      highlightPlayer: 4,
    },
  },
  {
    id: 'eq_pierna_limpia_v3_2',
    category: 'Pierna hábil',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question:
      'En Limpia (variantes 2 y 3), ¿qué pierna debe tener la jugadora nº 2 para entrar desde banda izquierda y rematar de primeras la descarga?',
    options: [
      'Pierna izquierda (perfil natural)',
      'Pierna derecha (perfil natural)',
      'Pierna izquierda (pierna cambiada)',
      'Pierna derecha (pierna cambiada)',
    ],
    correctIndex: 3,
    explanation:
      'Entrando desde el perfil izquierdo hacia la frontal sobre la descarga de J4 (v2) o J5 (v3), una jugadora diestra (pierna cambiada en izquierda) encuentra el ángulo limpio hacia portería.',
    tacticalVisual: {
      playId: 'play_limpia_v3',
      startStep: 2,
      endStep: 3,
      revealEndStep: 4,
      highlightPlayer: 2,
    },
  },
  {
    id: 'eq_pierna_pos3_4',
    category: 'Pierna hábil',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question:
      'En Ataque posicional (variante 3), ¿qué pierna debe tener la jugadora nº 4 para romper por banda derecha y cruzar el pase tenso a J5?',
    options: [
      'Pierna derecha (perfil natural)',
      'Pierna izquierda (pierna cambiada)',
      'Pierna izquierda (perfil natural)',
      'Pierna derecha (pierna cambiada)',
    ],
    correctIndex: 0,
    explanation:
      'Al desbordar por banda derecha tras el cambio de orientación de J3, la pierna derecha (perfil natural) permite meter el pase tenso al segundo palo sin frenar la carrera.',
    tacticalVisual: {
      playId: 'play_pos3',
      startStep: 4,
      endStep: 6,
      revealEndStep: 7,
      highlightPlayer: 4,
    },
  },
  {
    id: 'eq_pierna_num_der_v2_2',
    category: 'Pierna hábil',
    difficulty: 'Pro',
    rewardMoney: 12,
    rewardXp: 22,
    question:
      'En Número derecha (variante 2), ¿qué pierna debe tener la jugadora nº 2 para empujar al primer toque el pase cruzado de J4 en el 2º palo derecho?',
    options: [
      'Pierna izquierda (perfil natural)',
      'Pierna derecha (pierna cambiada)',
      'Pierna derecha (perfil natural)',
      'Pierna izquierda (pierna cambiada)',
    ],
    correctIndex: 2,
    explanation:
      'Atacando el segundo palo derecho sobre el pase cruzado de J4 desde el perfil izquierdo, la pierna derecha (perfil natural) cierra el ángulo y empuja de primeras a gol.',
    tacticalVisual: {
      playId: 'play_num_der_v2',
      startStep: 4,
      endStep: 6,
      revealEndStep: 7,
      highlightPlayer: 2,
    },
  },

  // ==========================================================================
  // 4. ¿DÓNDE SACARÁ LA PORTERA (SALIDA PRESIÓN PORTERÍA)?
  // Nota para el entrenador: solo preguntamos opciones de saque en jugadas
  // cuyas variantes ya están representadas en la pizarra (como Jugada 1: v1 y v2).
  // Cuando añadas el resto de variantes de Jugada 0 o Jugada 2, puedes añadirlas
  // aquí usando correctIndices: [idx1, idx2, ...].
  // ==========================================================================
  {
    id: 'eq_portera_1',
    category: 'Saque de portera',
    difficulty: 'Media',
    rewardMoney: 12,
    rewardXp: 22,
    question:
      'Salida presión portería (Jugada 1): según las dos variantes cargadas (v1 y v2), ¿a qué dos jugadoras puede sacar la portera?',
    options: [
      'Jugadora 2 (corto en el centro)',
      'Jugadora 3 (corto por izquierda)',
      'Jugadora 4 (diagonal al medio)',
      'Jugadora 5 (largo banda derecha)',
    ],
    correctIndices: [1, 3],
    explanation:
      'En las dos variantes cargadas de la Jugada 1 (1-v1 y 1-v2), la portera avanza a la derecha para sacar largo en banda derecha a J5 o corto seguro hacia J3 por la izquierda.',
    tacticalVisual: {
      playId: 'play_1v1',
      startStep: 1,
      endStep: 2,
      revealEndStep: 4,
      highlightPlayer: 1,
      pauseAtEndStep: true,
    },
  },

  // ==========================================================================
  // 5. PREGUNTAS Y CONCEPTOS DEL EQUIPO (9 preguntas)
  // ==========================================================================
  {
    id: 'eq_concepto_cambios_defensa',
    category: 'Defensa',
    difficulty: 'Fácil',
    rewardMoney: 8,
    rewardXp: 15,
    question: 'Hacer cambios en defensa es para:',
    options: [
      'Correr menos',
      'Esperar replegadas en el área',
      'Mantener la altura defensiva',
      'Evitar tarjetas en medio campo',
    ],
    correctIndex: 2,
    explanation:
      'Los cambios defensivos permiten no hundirnos y mantener siempre la altura defensiva sin regalar metros al rival.',
  },
  {
    id: 'eq_concepto_pantalla_bloqueo',
    category: 'Defensa',
    difficulty: 'Fácil',
    rewardMoney: 8,
    rewardXp: 15,
    question: 'Tras una pantalla o bloqueo hacemos...',
    options: [
      'Salto defensivo',
      'Repliegue al área',
      'Falta táctica rápida',
      'Cambio de portera',
    ],
    correctIndex: 0,
    explanation:
      'Ante una pantalla o bloqueo hay que ejecutar el salto defensivo rápido para que no reciban con ventaja.',
  },
  {
    id: 'eq_concepto_foto_chuchi',
    category: 'Estrategia',
    difficulty: 'Fácil',
    rewardMoney: 8,
    rewardXp: 15,
    question: 'Si nos hacemos una foto:',
    options: [
      'Salimos mirando a la pizarra',
      'Aparece la ¡Chuchiiiii!',
      'Nos ponen multa de vestuario',
      'Toca repetir el calentamiento',
    ],
    correctIndex: 1,
    explanation:
      'Regla sagrada del vestuario: foto de equipo que se hace, ¡aparece la Chuchiiiii!',
  },
  {
    id: 'eq_concepto_ganar_tiempo',
    category: 'Táctica',
    difficulty: 'Fácil',
    rewardMoney: 8,
    rewardXp: 15,
    question: 'La mejor forma/espacio de ganar tiempo en ataque es...:',
    options: [
      'Parar el balón quieta',
      'Pisar atrás al área',
      'Hacer fintas',
      'Esperar sin desmarque',
    ],
    correctIndex: 2,
    explanation:
      'Hacer fintas descoloca a la defensora y nos regala ese segundo clave para decidir o atacar el espacio.',
  },
  {
    id: 'eq_concepto_pase_pivot',
    category: 'Táctica',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question: 'Cuando doy un pase a pívot debo:',
    options: [
      'Quedarme de seguridad',
      'Dejar que la pívot se crezca',
      'Retroceder hasta nuestra área por si la perdemos',
      'Correr para hacer entradas buscando descargas',
    ],
    correctIndex: 3,
    explanation:
      'Tras conectar con la pívot hay que acompañarla en carrera buscando sus descargas de cara para generar peligro real.',
  },
  {
    id: 'eq_concepto_competir',
    category: 'Estrategia',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question: 'Para competir hace falta:',
    options: [
      'Hacerlo espectacular para quedar de máquina',
      'Minimizar errores',
      'Hacer magic pass',
      'Correr mucho',
    ],
    correctIndex: 1,
    explanation:
      'En fútbol sala los partidos se deciden por detalles: competir de verdad significa minimizar errores propios.',
  },
  {
    id: 'eq_concepto_transicion_3v2',
    category: 'Táctica',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question: 'Atacando una transición 3v2 el balón va...:',
    options: [
      'Que lo tenga la más buena',
      'Siempre pegado a la línea de banda derecha',
      'A ser posible en el carril central',
      'En largo directo hacia nuestra área propia',
    ],
    correctIndex: 2,
    explanation:
      'Conducir el 3v2 por el carril central fija a las dos defensoras y deja abiertas las dos bandas para elegir la mejor opción.',
  },
  {
    id: 'eq_concepto_defensa_2v1',
    category: 'Defensa',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question: 'En una defensa 2v1...:',
    options: [
      'Temporizar, dividir y actuar',
      'Robar lo más rápido posible',
      'Ir directa al balón sin mirar al segundo palo',
      'Quedarse quieta en el área junto a la portera',
    ],
    correctIndex: 0,
    explanation:
      'En inferioridad 2v1 hay que temporizar para que lleguen ayudas, dividir entre balón y línea de pase y actuar en el momento justo.',
  },
  {
    id: 'eq_concepto_antes_recibir',
    category: 'Táctica',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question: 'Cuando me va a llegar el balón a los pies...:',
    options: [
      'Lo controlo en parado y busco opciones',
      'Espero a recibir para levantar la cabeza y pensar',
      'Se la devuelvo rápido a la portera sin mirar',
      'Ya he visto de antes lo que tengo que hacer',
    ],
    correctIndex: 3,
    explanation:
      'Mirar antes de recibir nos permite jugar a un ritmo más alto y decidir con ventaja antes de que salte la presión.',
  },
];

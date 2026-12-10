import { FutsalQuestion } from './types';

/**
 * ============================================================================
 * PREGUNTAS PERSONALIZADAS DEL EQUIPO — ENTRENAGOCHY
 * ============================================================================
 * Archivo editable por el entrenador/a para adaptar el Quiz a su equipo.
 *
 * REGLAS OFICIALES DE PREGUNTAS DEL EQUIPO (6 categorías):
 *   1. 'Nombre de la jugada'    -> ¿Cómo se llama esta jugada?
 *   2. 'Colocación inicial'     -> ¿Cómo y por qué nos colocamos así al empezar?
 *   3. 'Movimiento sin balón'   -> ¿Cómo nos movemos y hacia qué espacio para crear?
 *   4. 'Siguiente pase'         -> ¿A qué jugadora va el pase de creación (Nº)?
 *   5. 'Pierna hábil'           -> ¿Qué pierna dominante facilita crear / recibir / 2º palo?
 *   6. 'Saque de portera'       -> ¿Dónde sacará la portera (Salida presión portería)?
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

const ALL_TEAM_PLAY_QUESTIONS: FutsalQuestion[] = [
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
      'Es KIWI: córner simétrico (ejecutable desde banda izquierda o derecha) con bloqueos profundos de J3 y J4, pase a J5, descarga de J4 y golpeo directo de J2.',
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
    question: 'Observa este córner ofensivo en la pizarra: ¿cómo se llama esta jugada?',
    options: ['KIWI', 'Limpia', 'Pepsi', 'Jugada 2'],
    correctIndex: 2,
    explanation:
      'Es Pepsi: saque de esquina simétrico (izquierdo o derecho) hacia J4 en frontal y conducción hacia dentro para finalizar directo (v2), ceder a J3 en el lado contrario para disparo (v1) o conectar con J5 en el área (v3).',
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
      'Es Limpia: banda ofensiva simétrica (desde banda izquierda o derecha) donde J5 arrastra su marca al primer palo para limpiar el centro y abrir tres salidas al saque de J2: ruptura directa de J3 (v1), apoyo atrás con J4 (v2) o descarga de cara de J5 (v3).',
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
      'Es la Jugada 0 (Salida presión portería): cruces iniciales para desajustar, salida con J2, apertura a banda con J4 y paralela a la pívot J5 con entradas.',
    tacticalVisual: {
      playId: 'play_0',
      startStep: 1,
      endStep: 5,
      revealEndStep: 6,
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
      'Limpia',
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
      'Pepsi',
      'Salida presión 1',
      'Número derecha',
    ],
    correctIndex: 3,
    explanation:
      'Es Número derecha: J4 deja el balón plantado en banda derecha y cruza en diagonal mientras J2 recoge el balón para jugar pared con J5 al 2º palo (v1) o diagonal a J4 hacia el 2º palo de J2 (v2).',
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
  // 2. COLOCACIÓN INICIAL Y ESPACIOS (4 preguntas)
  // ==========================================================================
  {
    id: 'eq_coloc_limpia',
    category: 'Colocación inicial',
    difficulty: 'Fácil',
    rewardMoney: 8,
    rewardXp: 15,
    question:
      'En la colocación inicial de Limpia, ¿por qué se sitúa la jugadora nº 5 abierta en el lado contrario al saque antes de moverse?',
    options: [
      'Para arrastrar a su marca hacia el primer palo y limpiar el eje',
      'Para esperar quieta un balón largo al segundo palo',
      'Para bajar a nuestra área a recibir de espalda',
      'Para bloquear a la portera rival en el borde del área',
    ],
    correctIndex: 0,
    explanation:
      'Colocarse en el costado opuesto da amplitud real y permite a J5 cruzar arrastrando a su defensora hasta el primer palo para limpiar todo el centro (y al revés en simétrico).',
    tacticalVisual: {
      playId: 'play_limpia',
      startStep: 1,
      endStep: 1,
      revealEndStep: 2,
      highlightPlayer: 5,
      pauseAtEndStep: true,
    },
  },
  {
    id: 'eq_coloc_pepsi',
    category: 'Colocación inicial',
    difficulty: 'Fácil',
    rewardMoney: 8,
    rewardXp: 15,
    question:
      'En la colocación inicial de Pepsi (córner), ¿por qué la jugadora nº 3 se abre pegada a la banda contraria?',
    options: [
      'Para pedir el balón en corto junto al córner',
      'Para dar amplitud, estirar la defensa y abrir el lado opuesto',
      'Para quedarse de cierre defendiendo nuestra portería',
      'Para correr hacia la banda del saque antes del pitido',
    ],
    correctIndex: 1,
    explanation:
      'Abrir a J3 pegada a la banda contraria obliga a su par a alejarse del centro, creando espacio útil para la conducción de J4 y una recepción amplia si llega el cambio.',
    tacticalVisual: {
      playId: 'play_pepsi',
      startStep: 1,
      endStep: 1,
      revealEndStep: 3,
      highlightPlayer: 3,
      pauseAtEndStep: true,
    },
  },
  {
    id: 'eq_coloc_kiwi',
    category: 'Colocación inicial',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question:
      'En la colocación inicial de KIWI antes del saque de esquina, ¿para qué se sitúan J3 y J4 en zona intermedia con J5 atrás?',
    options: [
      'Para recibir ambas pegadas a la línea de banda',
      'Para bajar juntas a bloquear cerca del área mientras J5 viene al apoyo',
      'Para esperar un saque directo dentro del área pequeña',
      'Para dejar a J5 sola arriba presionando a la portera',
    ],
    correctIndex: 1,
    explanation:
      'Desde zona intermedia, J3 y J4 pueden atacar hacia abajo para fijar bloqueos profundos y liberar el apoyo atrás de J5 (en cualquiera de los dos córners simétricos).',
    tacticalVisual: {
      playId: 'play_kiwi',
      startStep: 1,
      endStep: 1,
      revealEndStep: 2,
      highlightPlayer: 3,
      pauseAtEndStep: true,
    },
  },
  {
    id: 'eq_coloc_salidas_amplitud',
    category: 'Colocación inicial',
    difficulty: 'Fácil',
    rewardMoney: 8,
    rewardXp: 15,
    question:
      'En la colocación inicial 3-1 de nuestras salidas de presión (0, 1 y 2), ¿dónde deben situarse las alas J3 y J4?',
    options: [
      'Muy cerradas en el carril central para tocar en corto',
      'Metidas dentro de nuestra área junto a la portera',
      'Bien abiertas pisando ambas líneas de banda',
      'Pegadas a la pívot rival lejos de la pelota',
    ],
    correctIndex: 2,
    explanation:
      'Pisar las dos bandas desde el inicio da la amplitud necesaria en fútbol sala para estirar la presión rival y crear pasillos interiores.',
    tacticalVisual: {
      playId: 'play_1v1',
      startStep: 1,
      endStep: 1,
      revealEndStep: 2,
      highlightPlayer: 3,
      pauseAtEndStep: true,
    },
  },

  // ==========================================================================
  // 3. MOVIMIENTO SIN BALÓN Y CREACIÓN DE ESPACIOS (6 preguntas)
  // ==========================================================================
  {
    id: 'eq_mov_limpia_arrastre',
    category: 'Movimiento sin balón',
    difficulty: 'Fácil',
    rewardMoney: 8,
    rewardXp: 15,
    question:
      'En Limpia, ¿cómo y adónde se mueve la jugadora nº 5 sin balón al saque de J2 para crear la jugada?',
    options: [
      'Cae atrás hacia J4 para ofrecer apoyo fuera del área',
      'Se queda parada en el segundo palo fijando en banda',
      'Cruza hacia el primer palo arrastrando su marca y limpiando el centro',
      'Corre pegada a la banda donde saca J2 para pedir al pie',
    ],
    correctIndex: 2,
    explanation:
      'Ese arrastre diagonal de J5 hacia el primer palo vacía el eje central para que rompa J3 (v1), reciba atrás J4 (v2) o descargue la propia J5 (v3).',
    tacticalVisual: {
      playId: 'play_limpia',
      startStep: 1,
      endStep: 1,
      revealEndStep: 2,
      highlightPlayer: 5,
      pauseAtEndStep: true,
    },
  },
  {
    id: 'eq_mov_pepsi_espacio',
    category: 'Movimiento sin balón',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question:
      'En Pepsi (desde córner derecho en la pizarra), ¿hacia dónde se mueve J5 sin balón tras el saque a J4 y para qué?',
    options: [
      'Sale hacia la banda izquierda ocupando la zona de J3',
      'Retrocede detrás de J4 para devolverla al córner',
      'Se queda quieta en el centro tapando el pasillo interior',
      'Cae al carril del lado del saque abriendo el eje central a J4',
    ],
    correctIndex: 3,
    explanation:
      'El desmarque de J5 hacia el lado del córner arrastra marcas y abre el pasillo central para que J4 pueda conducir mirando toda la pista (igual en simétrico desde la izquierda).',
    tacticalVisual: {
      playId: 'play_pepsi',
      startStep: 1,
      endStep: 1,
      revealEndStep: 3,
      highlightPlayer: 5,
      pauseAtEndStep: true,
    },
  },
  {
    id: 'eq_mov_kiwi_creacion',
    category: 'Movimiento sin balón',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question:
      'En KIWI, tras bajar a bloquear en el área mientras recibe J5 atrás, ¿cómo se mueve J4 para dar continuidad a la creación?',
    options: [
      'Se queda fija en el área de espalda a la jugada',
      'Sale del bloqueo hacia la frontal ofreciendo línea de pase de cara',
      'Corre hasta la esquina contraria lejos de J5',
      'Baja detrás de la portera propia en apoyo largo',
    ],
    correctIndex: 1,
    explanation:
      'Tras fijar el bloqueo profundo, J4 se desmarca saliendo hacia la frontal para ofrecer un apoyo limpio de cara a J5 y continuar con J2.',
    tacticalVisual: {
      playId: 'play_kiwi',
      startStep: 1,
      endStep: 2,
      revealEndStep: 3,
      highlightPlayer: 4,
      pauseAtEndStep: true,
    },
  },
  {
    id: 'eq_mov_num_izq_inicio',
    category: 'Movimiento sin balón',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question:
      'En Número izquierda, antes de que saque J3 desde banda izquierda, ¿qué doble movimiento sin balón crea nuestras opciones?',
    options: [
      'J4 corta hacia perfil izquierdo y J2 se abre en banda derecha',
      'Las cuatro jugadoras bajan al área propia a esperar',
      'J5 viene corriendo hasta el lugar donde saca J3',
      'Todas permanecen inmóviles hasta después del primer toque',
    ],
    correctIndex: 0,
    explanation:
      'Ese movimiento simultáneo genera las dos salidas de creación: la paralela en banda izquierda con J4 o el cambio de orientación hacia J2 en banda derecha.',
    tacticalVisual: {
      playId: 'play_num_izq',
      startStep: 1,
      endStep: 1,
      revealEndStep: 3,
      highlightPlayer: 4,
      pauseAtEndStep: true,
    },
  },
  {
    id: 'eq_mov_num_der_corte',
    category: 'Movimiento sin balón',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question:
      'En Número derecha, ¿cuál es el primer movimiento real de J4 al iniciar la jugada desde la banda?',
    options: [
      'Sacar rápido en largo buscando el segundo palo',
      'Dejar la pelota plantada en banda y correr en diagonal al centro-izquierda',
      'Conducir pegada a la línea de banda derecha hacia el córner',
      'Pasar atrás hacia nuestra portera antes de moverse',
    ],
    correctIndex: 1,
    explanation:
      'El primer movimiento en Número derecha no es un pase: J4 deja la pelota plantada en banda derecha y sale corriendo en diagonal al lado contrario mientras J2 entra al balón y J5 abre banda.',
    tacticalVisual: {
      playId: 'play_num_der',
      startStep: 1,
      endStep: 1,
      revealEndStep: 3,
      highlightPlayer: 4,
      pauseAtEndStep: true,
    },
  },
  {
    id: 'eq_mov_presion_0_inicio',
    category: 'Movimiento sin balón',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question:
      'En Salida presión portería (Jugada 0), ¿qué movimiento inicial sin balón desajusta la presión para poder sacar desde atrás?',
    options: [
      'J2 baja al apoyo en el centro mientras J3 y J4 permutan bandas',
      'Nadie se mueve del 3-1 inicial hasta que la portera patee largo',
      'La pívot J5 baja hasta nuestra línea de fondo para pedir en corto',
      'J3 y J4 corren juntas al córner rival abandonando la salida',
    ],
    correctIndex: 0,
    explanation:
      'El descenso de J2 al apoyo unido a los cruces y rotaciones de las alas J3 y J4 desorienta las marcas individuales y abre líneas claras de salida.',
    tacticalVisual: {
      playId: 'play_0',
      startStep: 1,
      endStep: 1,
      revealEndStep: 3,
      highlightPlayer: 2,
      pauseAtEndStep: true,
    },
  },

  // ==========================================================================
  // 4. SIGUIENTE PASE EN CREACIÓN Y SALIDA (7 activas)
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
    id: 'eq_pase_pepsi',
    category: 'Siguiente pase',
    difficulty: 'Media',
    rewardMoney: 12,
    rewardXp: 22,
    question:
      'En Pepsi (ejecutada aquí desde la derecha), J4 recibe el saque y conduce hacia el centro. Según nuestras variantes, ¿qué dos opciones tiene?',
    options: [
      'Cambiar el balón a la jugadora 3 en banda contraria',
      'Amenazar y disparar directamente a portería',
      'Devolver el balón atrás hacia la sacadora J2',
      'Reiniciar largo hacia nuestra portera J1',
    ],
    correctIndices: [0, 1],
    explanation:
      'Al conducir hacia el eje central en Pepsi, J4 fija a la defensa para elegir entre soltar a la banda contraria hacia J3 (v1 y v3) o armar el tiro directo (v2), igual en ambos córners.',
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
    id: 'eq_pase_limpia',
    category: 'Siguiente pase',
    difficulty: 'Media',
    rewardMoney: 12,
    rewardXp: 22,
    question:
      'En Limpia (ejecutada aquí desde banda izquierda), la jugadora 2 saca de banda mientras J5 limpia el centro. Según nuestras 3 variantes, ¿a qué jugadoras puede pasar (Nº)?',
    options: [
      'Jugadora 2 (conducción directa)',
      'Jugadora 3 (ruptura al centro)',
      'Jugadora 4 (apoyo atrás)',
      'Jugadora 5 (primer palo)',
    ],
    correctIndices: [1, 2, 3],
    explanation:
      'En Limpia (ejecutable en ambas bandas de forma simétrica), J2 tiene tres salidas según la defensa: pase al hueco central para J3 (v1), apoyo atrás a J4 para pared (v2) o pase al primer palo a J5 para descarga de cara (v3).',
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
    id: 'eq_pase_num_der_opciones',
    category: 'Siguiente pase',
    difficulty: 'Media',
    rewardMoney: 12,
    rewardXp: 22,
    question:
      'En Número derecha, J2 acude a banda derecha para recoger el balón que dejó plantado J4. Según nuestras variantes (v1 y v2), ¿a qué dos jugadoras puede pasar (Nº)?',
    options: [
      'Jugadora 2 (conducción atrás)',
      'Jugadora 3 (apoyo en banda izquierda)',
      'Jugadora 4 (diagonal al carril central)',
      'Jugadora 5 (paralela por banda derecha)',
    ],
    correctIndices: [2, 3],
    explanation:
      'Cuando J2 llega al balón plantado en banda derecha en Número derecha, puede jugar en paralela por banda con J5 para hacer pared (v1) o lanzar diagonal directa hacia J4 en el carril central-izquierdo (v2).',
    tacticalVisual: {
      playId: 'play_num_der_v2',
      startStep: 2,
      endStep: 2,
      revealEndStep: 3,
      highlightPlayer: 2,
      pauseAtEndStep: true,
    },
  },

  // ==========================================================================
  // 5. PIERNA DOMINANTE, ORIENTACIÓN CORPORAL Y 2º PALO (7 activas)
  // ==========================================================================
  {
    id: 'eq_pierna_kiwi_recepcion',
    category: 'Pierna hábil',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question:
      'En KIWI (desde córner izquierdo en pizarra), ¿qué pierna dominante permite a J5 recibir abierta en izquierda orientada hacia el centro para conectar con J4?',
    options: [
      'Pierna izquierda (perfil natural)',
      'Pierna derecha (pierna cambiada)',
      'Pierna izquierda (pierna cambiada)',
      'Pierna derecha (perfil natural)',
    ],
    correctIndex: 1,
    explanation:
      'Al recibir el córner izquierdo orientada hacia el interior para filtrar o apoyar de cara hacia J4, jugar a pierna cambiada (diestra en izquierda; zurda si el córner es desde derecha) deja todo el campo por delante.',
    tacticalVisual: {
      playId: 'play_kiwi',
      startStep: 1,
      endStep: 2,
      revealEndStep: 3,
      highlightPlayer: 5,
    },
  },
  {
    id: 'eq_pierna_pepsi_3',
    category: 'Pierna hábil',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question:
      'En Pepsi (desde córner derecho en pizarra), ¿qué pierna dominante permite a J3 orientarse desde el costado izquierdo mirando al juego interior y portería al recibir de J4?',
    options: [
      'Pierna derecha (pierna cambiada)',
      'Pierna izquierda (perfil natural)',
      'Pierna izquierda (pierna cambiada)',
      'Pierna derecha (perfil natural)',
    ],
    correctIndex: 0,
    explanation:
      'El cambio de J4 llega desde el eje hacia el perfil izquierdo: recibir a pierna cambiada (diestra en izquierda; zurda si se saca desde la izquierda) permite orientarse mirando dentro para filtrar a J5 o amenazar.',
    tacticalVisual: {
      playId: 'play_pepsi',
      startStep: 2,
      endStep: 4,
      revealEndStep: 5,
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
      'En Ataque posicional, ¿qué pierna debe tener la jugadora nº 2 en el 2º palo izquierdo según su orientación corporal?',
    options: [
      'Pierna derecha (pierna cambiada)',
      'Pierna derecha (perfil natural)',
      'Pierna izquierda (pierna cambiada)',
      'Pierna izquierda (perfil natural)',
    ],
    correctIndex: 0,
    explanation:
      'Al atacar el segundo palo izquierdo mirando hacia el centro de donde viene el pase cruzado, la orientación corporal favorece finalizar con pierna derecha (pierna cambiada).',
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
      'En Pepsi (desde córner derecho en pizarra), ¿qué pierna dominante facilita a J4 recibir en derecha y conducir hacia el centro viendo toda la pista?',
    options: [
      'Pierna derecha (perfil natural)',
      'Pierna izquierda (pierna cambiada)',
      'Pierna izquierda (perfil natural)',
      'Pierna derecha (pierna cambiada)',
    ],
    correctIndex: 1,
    explanation:
      'Al recibir en banda derecha y conducir hacia el carril central, llevar el balón con la izquierda (pierna cambiada) protege el balón de la marca interior y abre visión para decidir entre pasar a J3, J5 o finalizar (si el córner es izquierdo sería diestra).',
    tacticalVisual: {
      playId: 'play_pepsi_v2',
      startStep: 1,
      endStep: 3,
      revealEndStep: 4,
      highlightPlayer: 4,
    },
  },
  {
    id: 'eq_pierna_num_izq_v2_2',
    category: 'Pierna hábil',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question:
      'En Número izquierda (variante 2), ¿qué pierna dominante facilita a J2 controlar en banda derecha tras el cambio de J3 para jugar la paralela a J5?',
    options: [
      'Pierna izquierda (perfil natural)',
      'Pierna derecha (pierna cambiada)',
      'Pierna izquierda (pierna cambiada)',
      'Pierna derecha (perfil natural)',
    ],
    correctIndex: 3,
    explanation:
      'Al recibir pegada a banda derecha el cambio desde el lado izquierdo, orientar el control con la pierna derecha (perfil natural) protege la línea y permite lanzar rápido la paralela a J5.',
    tacticalVisual: {
      playId: 'play_num_izq_v2',
      startStep: 1,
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
      'En Número derecha (variante 2), J2 llega al 2º palo derecho sobre el pase cruzado desde el centro. Según su orientación corporal, ¿con qué pierna debe finalizar?',
    options: [
      'Pierna izquierda (perfil natural)',
      'Pierna derecha (pierna cambiada)',
      'Pierna derecha (perfil natural)',
      'Pierna izquierda (pierna cambiada)',
    ],
    correctIndex: 3,
    explanation:
      'Al llegar al segundo palo sobre un pase cruzado, tu orientación corporal mira hacia el centro del campo esperando el balón; por eso en el segundo palo derecho se finaliza con pierna izquierda (pierna cambiada).',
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
  // ==========================================================================
  {
    id: 'eq_portera_0',
    category: 'Saque de portera',
    difficulty: 'Fácil',
    rewardMoney: 8,
    rewardXp: 15,
    question:
      'Salida presión portería (Jugada 0): tras el movimiento inicial sin balón para fijar marcas, ¿a qué jugadora saca la portera (J1)?',
    options: [
      'Jugadora 2 (al apoyo en el centro)',
      'Jugadora 3 (banda izquierda)',
      'Jugadora 4 (banda derecha)',
      'Jugadora 5 (en largo a Zona 2)',
    ],
    correctIndex: 0,
    explanation:
      'En el arranque de la Jugada 0, J2 baja al apoyo tras el movimiento sin balón y recibe el primer pase de la portera J1 para iniciar la salida.',
    tacticalVisual: {
      playId: 'play_0',
      startStep: 1,
      endStep: 1,
      revealEndStep: 3,
      highlightPlayer: 1,
      pauseAtEndStep: true,
    },
  },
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
  {
    id: 'eq_portera_2',
    category: 'Saque de portera',
    difficulty: 'Fácil',
    rewardMoney: 8,
    rewardXp: 15,
    question:
      'Salida presión portería (Jugada 2): ¿a qué jugadora y banda saca de inicio la portera (J1)?',
    options: [
      'Jugadora 2 (banda derecha)',
      'Jugadora 3 (ala izquierda)',
      'Jugadora 4 (carril central)',
      'Jugadora 5 (en largo arriba)',
    ],
    correctIndex: 1,
    explanation:
      'El arranque de la Jugada 2 empieza con saque corto de la portera J1 hacia la jugadora 3 en el ala izquierda.',
    tacticalVisual: {
      playId: 'play_2',
      startStep: 1,
      endStep: 1,
      revealEndStep: 3,
      highlightPlayer: 1,
      pauseAtEndStep: true,
    },
  },
  {
    id: 'eq_pase_2_cambio',
    category: 'Siguiente pase',
    difficulty: 'Media',
    rewardMoney: 10,
    rewardXp: 18,
    question:
      'En Salida presión portería (Jugada 2), J3 recibe de la portera en banda izquierda. ¿A qué jugadora va el siguiente cambio de orientación?',
    options: ['Jugadora 1', 'Jugadora 2', 'Jugadora 4', 'Jugadora 5'],
    correctIndex: 1,
    explanation:
      'Tras atraer la presión en banda izquierda, J3 cambia rápido hacia la jugadora 2 abierta en el costado derecho para progresar.',
    tacticalVisual: {
      playId: 'play_2',
      startStep: 1,
      endStep: 2,
      revealEndStep: 4,
      highlightPlayer: 3,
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

// Retiramos temporalmente Ataque posicional del juego activo sin perder sus preguntas
const PAUSED_TEAM_PLAY_IDS = new Set(['play_pos1', 'play_pos2', 'play_pos3']);

export const TEAM_PLAY_QUESTIONS: FutsalQuestion[] = ALL_TEAM_PLAY_QUESTIONS.filter(
  (q) => !q.tacticalVisual || !PAUSED_TEAM_PLAY_IDS.has(q.tacticalVisual.playId)
);

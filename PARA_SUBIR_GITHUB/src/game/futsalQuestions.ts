import { FutsalQuestion, PrankItem } from './types';

// Las preguntas personalizadas del equipo se editan en: src/game/preguntasEquipo.ts
export { TEAM_PLAY_QUESTIONS } from './preguntasEquipo';

export const FUTSAL_QUESTIONS: FutsalQuestion[] = [
  {
    id: 'q1',
    category: 'Sistemas',
    difficulty: 'Fácil',
    rewardMoney: 6,
    rewardXp: 12,
    question:
      'En el sistema 3-1 clásico de fútbol sala, ¿qué función principal cumple el pívot?',
    options: [
      'Recibir de espaldas arriba para girar o descargar',
      'Bajar junto al portero para iniciar siempre en corto',
      'Cubrir la banda débil sin pisar nunca el área rival',
      'Ejecutar todos los saques de esquina desde la banda',
    ],
    correctIndex: 0,
    explanation:
      'El pívot da profundidad al 3-1: fija al cierre rival, descarga a los alas que llegan de cara o busca el giro a portería.',
  },
  {
    id: 'q2',
    category: 'Táctica',
    difficulty: 'Fácil',
    rewardMoney: 6,
    rewardXp: 12,
    question:
      '¿Qué es una "paralela" en el juego ofensivo de fútbol sala?',
    options: [
      'Un pase raso hacia atrás buscando al portero propio',
      'Un pase vertical por banda al desmarque de un compañero',
      'Un saque de esquina bombeado hacia el punto de penalti',
      'Un cambio defensivo coordinado entre los dos cierres',
    ],
    correctIndex: 1,
    explanation:
      'La paralela supera la presión en banda mediante un pase vertical por el pasillo exterior a la espalda del defensor.',
  },
  {
    id: 'q3',
    category: 'Reglamento',
    difficulty: 'Fácil',
    rewardMoney: 6,
    rewardXp: 12,
    question:
      '¿De cuántos segundos dispone un jugador para sacar de banda, córner o falta?',
    options: ['6 segundos', '5 segundos', '4 segundos', '8 segundos'],
    correctIndex: 2,
    explanation:
      'La regla de los 4 segundos mantiene el ritmo vertiginoso del 40×20. Si se agota el tiempo, la posesión pasa al rival.',
  },
  {
    id: 'q4',
    category: 'Reglamento',
    difficulty: 'Fácil',
    rewardMoney: 6,
    rewardXp: 12,
    question:
      '¿Desde qué falta acumulativa en una parte se lanza tiro libre sin barrera desde 10 m?',
    options: [
      'Desde la 4ª falta',
      'Desde la 5ª falta',
      'Desde la 6ª falta',
      'Desde la 7ª falta',
    ],
    correctIndex: 2,
    explanation:
      'Las 5 primeras faltas son acumulables; desde la 6ª en adelante se castiga con tiro libre directo sin barrera desde los 10 m.',
  },
  {
    id: 'q6',
    category: 'Táctica',
    difficulty: 'Media',
    rewardMoney: 9,
    rewardXp: 16,
    question:
      'Un compañero hace pantalla para liberar al pasador y luego corta hacia portería. ¿Cómo se llama?',
    options: [
      'Bloqueo y continuación',
      'Basculación en rombo',
      'Repliegue intensivo',
      'Cobertura inversa',
    ],
    correctIndex: 0,
    explanation:
      'El bloqueo y continuación obliga a la defensa a decidir entre seguir la marca o cambiar, creando ventajas 2 contra 1 o tiros claros.',
  },
  {
    id: 'q7',
    category: 'Defensa',
    difficulty: 'Media',
    rewardMoney: 9,
    rewardXp: 16,
    question:
      'En defensa individual, ¿en qué consiste realizar una "permuta"?',
    options: [
      'Sacar al portero-jugador en los últimos dos minutos',
      'Cambiar el cuarteto completo durante una jugada parada',
      'Presionar al rival únicamente cuando cruza medio campo',
      'Ocupar el puesto del compañero que salió a tu cobertura',
    ],
    correctIndex: 3,
    explanation:
      'Cuando un defensor es superado y un compañero sale a la cobertura, el rebasado realiza la permuta para cubrir al atacante libre.',
  },
  {
    id: 'q10',
    category: 'Defensa',
    difficulty: 'Media',
    rewardMoney: 9,
    rewardXp: 16,
    question:
      '¿Qué implica "apretar líneas de pase" durante la presión alta?',
    options: [
      'Esperar en área propia sin saltar sobre el poseedor',
      'Perfilarse para interceptar el pase hacia tu marca',
      'Mirar solo al balón sin controlar al atacante cercano',
      'Cometer falta táctica rápida tras cada saque de banda',
    ],
    correctIndex: 1,
    explanation:
      'Apretar líneas de pase cierra pasillos interiores y paralelas, provocando robos o pases precipitados del rival.',
  },
  {
    id: 'q11',
    category: 'Reglamento',
    difficulty: 'Media',
    rewardMoney: 9,
    rewardXp: 16,
    question:
      'Si el portero ya jugó el balón en pista propia, ¿cuándo puede volver a recibirlo en su campo?',
    options: [
      'Tras pasar 4 segundos de posesión continua del equipo',
      'Solo después de que el balón lo toque un adversario',
      'Siempre que el pase atrás se golpee con el exterior',
      'Nunca más hasta que se ejecute un saque de esquina',
    ],
    correctIndex: 1,
    explanation:
      'En pista propia el portero solo puede jugar una vez por posesión (máx. 4 s); no puede recibir cesión de nuevo salvo toque rival.',
  },
  {
    id: 'q12',
    category: 'Táctica',
    difficulty: 'Pro',
    rewardMoney: 12,
    rewardXp: 22,
    question:
      '¿En qué consiste ejecutar una "falsa paralela" en el juego de bandas?',
    options: [
      'Amagar la carrera por banda y girar al pasillo central',
      'Devolver el balón directo al jugador que sacó de banda',
      'Conducir pegado a la línea hasta llegar al córner rival',
      'Cambiar de banda caminando para enfriar el ritmo rival',
    ],
    correctIndex: 0,
    explanation:
      'La falsa paralela engaña al defensor que salta a tapar la banda: el receptor cambia de dirección al centro para recibir con ventaja.',
  },
  {
    id: 'q13',
    category: 'Táctica',
    difficulty: 'Pro',
    rewardMoney: 12,
    rewardXp: 22,
    question:
      '¿Qué define a una "dualidad" ofensiva en fútbol sala?',
    options: [
      'Utilizar dos porteros-jugadores en la misma jugada',
      'Mantener dos zonas defensivas fijas sin permutar',
      'Acción coordinada de dos atacantes para liberar espacio',
      'Empatar a dos tantos antes del tiempo muerto rival',
    ],
    correctIndex: 2,
    explanation:
      'La dualidad (pase y va, paralela, pared o aclarado de dos) rompe marcas individuales aprovechando la coordinación entre dos atacantes.',
  },
  {
    id: 'q14',
    category: 'Defensa',
    difficulty: 'Pro',
    rewardMoney: 12,
    rewardXp: 22,
    question:
      'Ante un 3-1 con un pívot muy dominante, ¿qué ajuste defensivo es prioritario?',
    options: [
      'Dejarle controlar cómodo y esperar su giro en el área',
      'Subir los cuatro a presionar al portero sin vigilancia',
      'Colocar al cierre pegado detrás de su propio portero',
      'Anticipar al pívot y proteger el eje con alas',
    ],
    correctIndex: 3,
    explanation:
      'Proteger el eje entre alas ("cerrar el embudo") y anticipar al pívot evita que reciba de cara o gire con comodidad.',
  },
  {
    id: 'q17',
    category: 'Defensa',
    difficulty: 'Fácil',
    rewardMoney: 6,
    rewardXp: 12,
    question:
      '¿Qué significa "bascular" en la defensa de fútbol sala?',
    options: [
      'Mover todo el bloque hacia el lado del balón',
      'Saltar los cuatro a la vez en cada disparo rival',
      'Cambiar al portero en cada transición defensiva',
      'Tirarse a ras de pista en cada duelo individual',
    ],
    correctIndex: 0,
    explanation:
      'La basculación concentra defensores en lado fuerte y mantiene coberturas en lado débil para no dejar huecos por el centro.',
  },
  {
    id: 'q18',
    category: 'Reglamento',
    difficulty: 'Media',
    rewardMoney: 9,
    rewardXp: 16,
    question:
      '¿Cómo debe ejecutarse un saque de banda reglamentario en fútbol sala?',
    options: [
      'Lanzado con ambas manos por encima de la cabeza',
      'Con el balón rodando suavemente hacia la pista',
      'Con el balón quieto en la línea y golpeado con el pie',
      'Colocando el balón un metro dentro del campo rival',
    ],
    correctIndex: 2,
    explanation:
      'En futsal el saque de banda es siempre con el pie, con el balón detenido sobre la línea (o hasta 25 cm fuera) dentro de los 4 s.',
  },
  {
    id: 'q19',
    category: 'Táctica',
    difficulty: 'Pro',
    rewardMoney: 12,
    rewardXp: 22,
    question:
      '¿Por qué es clave "fijar" al defensor antes de pasar en un 2 contra 1?',
    options: [
      'Para consumir segundos del marcador antes del descanso',
      'Para obligarle a saltar y liberar el pase al compañero',
      'Para evitar rematar con la pierna menos hábil en carrera',
      'Para forzar un saque de esquina cerca de la portería',
    ],
    correctIndex: 1,
    explanation:
      'Conducir directo hacia el defensor reduce su margen: si salta, el pase deja solo al compañero; si recula, se abre el tiro.',
  },
  // ==========================================================================
  // NORMATIVA GENERAL DE FÚTBOL SALA (13 preguntas)
  // ==========================================================================
  {
    id: 'reg_2',
    category: 'Reglamento',
    difficulty: 'Fácil',
    rewardMoney: 6,
    rewardXp: 12,
    question:
      '¿A qué distancia mínima deben colocarse los rivales en un saque de banda, córner o falta?',
    options: [
      'A 3 metros',
      'A 4 metros',
      'A 5 metros',
      'A 6 metros',
    ],
    correctIndex: 2,
    explanation:
      'En todos los saques de banda, córner y tiros libres, los adversarios deben respetar una distancia mínima de 5 metros respecto al balón.',
  },
  {
    id: 'reg_3',
    category: 'Reglamento',
    difficulty: 'Fácil',
    rewardMoney: 6,
    rewardXp: 12,
    question:
      '¿Para qué se utiliza el tiempo muerto...?',
    options: [
      'Para corregir aspectos clave del juego',
      'Para descansar un poco',
      'Para comentar jugadas',
      'Para beber agua si hace calor',
    ],
    correctIndex: 0,
    explanation:
      'El tiempo muerto sirve para frenar la dinámica del partido y corregir aspectos clave del juego de forma rápida y directa.',
  },
  {
    id: 'reg_4',
    category: 'Reglamento',
    difficulty: 'Fácil',
    rewardMoney: 6,
    rewardXp: 12,
    question:
      'Tras una tarjeta roja, ¿cuánto tiempo máximo juega el equipo sancionado en inferioridad?',
    options: [
      'Hasta el descanso de esa mitad',
      'Durante 5 minutos efectivos',
      'Durante 1 minuto efectivo',
      'Durante 2 minutos o hasta gol rival',
    ],
    correctIndex: 3,
    explanation:
      'La jugadora expulsada no vuelve a jugar, pero su equipo recupera la igualdad numérica tras 2 minutos efectivos o antes si encaja un gol.',
  },
  {
    id: 'reg_7',
    category: 'Reglamento',
    difficulty: 'Fácil',
    rewardMoney: 6,
    rewardXp: 12,
    question:
      '¿Es válido un gol directo desde un saque de banda sin que nadie toque el balón?',
    options: [
      'Sí, siempre que salga desde campo rival',
      'Sí, si entra raso sin botar antes',
      'No, se reanuda con saque de meta rival',
      'No, se repite el saque desde el córner',
    ],
    correctIndex: 2,
    explanation:
      'No se puede anotar gol directo de saque de banda. Si entra directamente en portería rival se concede saque de meta; si entra en propia puerta, córner.',
  },
  {
    id: 'reg_8',
    category: 'Reglamento',
    difficulty: 'Fácil',
    rewardMoney: 6,
    rewardXp: 12,
    question:
      '¿Es válido un gol directo ejecutado desde un saque de esquina (córner)?',
    options: [
      'Sí, si entra en la portería contraria',
      'No, siempre debe tocarlo otra jugadora',
      'Solo si bota primero fuera del área',
      'Solo en los últimos dos minutos',
    ],
    correctIndex: 0,
    explanation:
      'Se puede marcar gol directamente desde un saque de esquina, pero únicamente en la portería del equipo adversario.',
  },
  {
    id: 'reg_10',
    category: 'Reglamento',
    difficulty: 'Fácil',
    rewardMoney: 6,
    rewardXp: 12,
    question:
      '¿Desde qué distancia exacta se lanza un tiro penal (penalti) en fútbol sala?',
    options: [
      'Desde los 6 metros',
      'Desde los 8 metros',
      'Desde los 9 metros',
      'Desde los 10 metros',
    ],
    correctIndex: 0,
    explanation:
      'El punto de penalti está situado a 6 metros de la línea de gol, coincidiendo con el borde del área penal; el de 10 m es el doble penalti.',
  },
  {
    id: 'reg_11',
    category: 'Reglamento',
    difficulty: 'Fácil',
    rewardMoney: 6,
    rewardXp: 12,
    question:
      '¿Cuántas sustituciones permite el reglamento de fútbol sala durante un partido?',
    options: [
      'Un máximo de cinco cambios por parte',
      'Ilimitadas y sin detener el juego',
      'Solo siete cambios con el balón parado',
      'Doce sustituciones en total por encuentro',
    ],
    correctIndex: 1,
    explanation:
      'Las sustituciones en fútbol sala son volantes e ilimitadas; las jugadoras pueden entrar y salir cuantas veces sea necesario por su zona.',
  },
  {
    id: 'reg_14',
    category: 'Reglamento',
    difficulty: 'Media',
    rewardMoney: 9,
    rewardXp: 16,
    question:
      '¿Es válido un gol marcado directamente desde el saque de centro?',
    options: [
      'Sí, si entra en la portería rival',
      'No, es siempre libre indirecto',
      'Solo tras rebotar en el larguero',
      'No, debe tocar antes a otra compañera',
    ],
    correctIndex: 0,
    explanation:
      'Según las Reglas de Juego FIFA de Futsal vigentes, se puede conseguir un gol directamente desde el saque inicial en la portería contraria.',
  },
  {
    id: 'reg_15',
    category: 'Reglamento',
    difficulty: 'Media',
    rewardMoney: 9,
    rewardXp: 16,
    question:
      '¿Qué ocurre con el límite de 4 segundos cuando la portera controla el balón en campo rival?',
    options: [
      'Se reduce a solo 2 segundos de control',
      'Se mantiene exactamente igual en 4 segundos',
      'No se aplica el límite de 4 segundos',
      'Solo puede dar un toque antes de pasar',
    ],
    correctIndex: 2,
    explanation:
      'La restricción de 4 segundos y la prohibición de repetir cesión solo rigen en la propia mitad de pista; en campo rival juega sin ese límite.',
  },
  {
    id: 'reg_16',
    category: 'Reglamento',
    difficulty: 'Media',
    rewardMoney: 9,
    rewardXp: 16,
    question:
      '¿Qué sanción corresponde si la portera toca con la mano un pase voluntario con el pie de una compañera?',
    options: [
      'Penalti directo desde los 6 metros',
      'Tiro libre indirecto en la línea del área',
      'Saque de esquina a favor del rival',
      'Tarjeta roja directa y doble penalti',
    ],
    correctIndex: 1,
    explanation:
      'Si la portera recoge con la mano una cesión voluntaria con el pie (o de saque de banda), se señala tiro libre indirecto sobre la línea del área más cercana.',
  },
  {
    id: 'reg_17',
    category: 'Reglamento',
    difficulty: 'Media',
    rewardMoney: 9,
    rewardXp: 16,
    question:
      'En un tiro libre sin barrera desde 10 m (6ª falta), ¿hasta dónde puede adelantarse la portera defensora?',
    options: [
      'Debe quedarse pegada sobre la línea de gol',
      'Puede salir hasta el punto de 6 metros',
      'Dentro del área y al menos a 5 m del balón',
      'Hasta 2 metros delante del balón lanzado',
    ],
    correctIndex: 2,
    explanation:
      'En el doble penalti desde 10 m, la portera defensora puede colocarse dentro de su área siempre que guarde al menos 5 metros de distancia al balón.',
  },
  {
    id: 'reg_18',
    category: 'Reglamento',
    difficulty: 'Pro',
    rewardMoney: 12,
    rewardXp: 22,
    question:
      'Si la 6ª falta acumulable ocurre a 8 metros de portería (fuera del área), ¿dónde puede elegir lanzar el atacante?',
    options: [
      'Obligatoriamente desde el punto de 10 m',
      'Desde el lugar de la falta o desde 10 m',
      'Siempre desde el punto de penalti (6 m)',
      'Desde el borde lateral más cercano del área',
    ],
    correctIndex: 1,
    explanation:
      'Cuando la 6ª falta o posterior se comete más cerca de la línea de meta que los 10 metros, la lanzadora elige entre patear desde la falta o desde los 10 m.',
  },
  {
    id: 'reg_20',
    category: 'Reglamento',
    difficulty: 'Media',
    rewardMoney: 9,
    rewardXp: 16,
    question:
      'Si un equipo está con 3 jugadoras frente a 4 tras una roja y encaja gol, ¿qué ocurre?',
    options: [
      'Puede completar inmediatamente con una 4ª',
      'Debe aguantar los 2 minutos completos igual',
      'Vuelve a pista la misma jugadora expulsada',
      'El rival pierde una jugadora por equilibrio',
    ],
    correctIndex: 0,
    explanation:
      'Si el equipo en inferioridad encaja un gol, puede incorporar de inmediato a una jugadora sustituta para recuperar la igualdad numérica.',
  },
];

export const COACH_PRANKS: PrankItem[] = [
  {
    id: 'pachanga',
    title: 'Pedir pachanga en vez de táctico',
    coachShout: '¡¡NI PACHANGA NI NADA, FÍSICO SIN BALÓN!!',
    visual: 'whistle',
    angerGain: 40,
  },
  {
    id: 'conos',
    title: 'Chutar los conos del circuito',
    coachShout: '¡¡DEJA DE PATEAR LOS CONOS, QUE ME COSTÓ COLOCARLOS!!',
    visual: 'cone',
    angerGain: 34,
  },
  {
    id: 'pizarra',
    title: 'Borrarle el saque de banda de la pizarra',
    coachShout: '¡¡ME HAS BORRADO LA JUGADA DEL CÓRNER!!',
    visual: 'chalk',
    angerGain: 38,
  },
  {
    id: 'petos',
    title: 'Esconder los petos limpios',
    coachShout: '¡¿DÓNDE HABÉIS METIDO LOS PETOS OTRA VEZ?!',
    visual: 'bib',
    angerGain: 32,
  },
  {
    id: 'balon',
    title: 'Desinflar los balones de futsal',
    coachShout: '¡ESTOS BALONES NO BOTAN NI EN PARQUÉ!',
    visual: 'ball',
    angerGain: 34,
  },
  {
    id: 'cano',
    title: 'Tirarle un caño al míster en el rondo',
    coachShout: '¡HAZ ESE CAÑO EN PARTIDO, VALIENTE! ¡20 FLEXIONES!',
    visual: 'ball',
    angerGain: 36,
  },
  {
    id: 'tarde',
    title: 'Llegar 10 minutos tarde al calentamiento',
    coachShout: '¡TARDE OTRA VEZ! ¡A DAR VUELTAS AL 40×20!',
    visual: 'whistle',
    angerGain: 35,
  },
  {
    id: 'silbato',
    title: 'Robarle el silbato y pitarle fuera de juego',
    coachShout: '¡EN FÚTBOL SALA NO HAY FUERA DE JUEGO! ¡DAME EL SILBATO!',
    visual: 'whistle',
    angerGain: 38,
  },
  {
    id: 'botas',
    title: 'Atarte las botas mientras explica el 4-0',
    coachShout: '¡¡MIRA A LA PIZARRA QUE ESTOY EXPLICANDO EL 4-0!!',
    visual: 'chalk',
    angerGain: 32,
  },
  {
    id: 'larguero',
    title: 'Chutar al techo del pabellón en la charla',
    coachShout: '¡¡DEJA EL BALÓN QUIETO CUANDO HABLO!!',
    visual: 'ball',
    angerGain: 36,
  },
  {
    id: 'desahogo',
    title: 'Vacilar al míster antes del entreno',
    coachShout: 'Espero que te hayas desahogado aquí...',
    visual: 'whistle',
    angerGain: 34,
  },
  {
    id: 'multa',
    title: 'Saltarse las normas del vestuario',
    coachShout: '¡MULTA!',
    visual: 'whistle',
    angerGain: 38,
  },
];

export const WRONG_ANSWER_SHOUTS: string[] = [
  'OSTIA! OTRA VEZ DE CHARRETA!?',
  'Me voy a quedar calvo! Aún más, digo!',
  '¡¡ESO NO SE ENTRENA ASÍ!!',
  '¡A REPASAR LA PIZARRA DEL 40×20!',
  '¡CONCENTRACIÓN! ¡ASÍ NO SUBIMOS DE DIVISIÓN!',
  '¡10 VUELTAS A LA PISTA POR ESE FALLO!',
  '¡¿PERO TÚ ME ESCUCHAS EN LOS ENTRENAMIENTOS?!',
];

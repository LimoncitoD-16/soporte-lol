// Guías básicas de juego (contenido propio de Soporte LoL)
window.GUIDES = [
  {
    id: 'oleadas', cat: 'Línea', level: 'Básico', icon: 'build', title: 'Control de oleadas: empujar, congelar y acumular',
    intro: 'Quién controla las oleadas controla la línea: decide dónde se pelea, cuándo puedes regresar y cuándo puedes rotar.',
    sections: [
      { h: 'Empuje rápido (fast push)', p: ['Mata la oleada lo más rápido posible con habilidades y ataques.', 'Úsalo antes de regresar a base, antes de rotar a un objetivo o cuando quieres que tu rival pierda súbditos bajo su torre.'] },
      { h: 'Congelar (freeze)', p: ['Mantén la oleada cerca de TU torre dejando que haya 3-4 súbditos rivales más que tuyos.', 'Solo da el último golpe: no ataques súbditos de más.', 'Tu rival tiene que acercarse mucho para farmear y queda expuesto a tu jungla.', 'Funciona mejor cuando vas ganando o cuando el rival no tiene visión y su jungla está lejos.'] },
      { h: 'Empuje lento (slow push)', p: ['Mata solo los súbditos a distancia (los de atrás) y deja vivos a los de cuerpo a cuerpo.', 'La oleada crece poco a poco y llega a la torre rival muy grande.', 'Úsalo antes de que aparezca un objetivo o antes de ir a ganquear otra línea: tu rival tendrá que elegir entre perder la oleada o seguirte.'] },
      { h: 'Reiniciar la oleada', p: ['Si la oleada está en mala posición para ti, empújala hacia la torre rival para que se "reinicie" en el centro.', 'Es la forma más segura de regresar a base sin perder oro.'] }
    ]
  },
  {
    id: 'jungla', cat: 'Rol', level: 'Básico', icon: 'users', title: 'Cómo ser buen jungla',
    intro: 'El jungla gana partidas cuando está en el lugar correcto en el momento correcto, no cuando gankea más.',
    sections: [
      { h: 'Antes de salir', p: ['Mira qué líneas tienen ventaja: ganquea donde tu aliado tenga control (aturdimientos, ralentizaciones) y el rival no tenga escapes.', 'Planea tu ruta hacia el lado donde quieres estar a los 3:30 (ganks) o el lado del primer objetivo.'] },
      { h: 'Rastrea al jungla rival', p: ['Fíjate dónde empezó: si apareció en bot a los 1:30, a los 3:15 probablemente estará en top.', 'Cuando lo veas en un lado, invade o gankea el lado contrario.'] },
      { h: 'Elige bien los ganks', p: ['Buen gank: la oleada del rival está empujada hacia tu lado, no tiene Destello o su tirador está sin visión.', 'Mal gank: el rival está bajo su torre con la oleada a favor y su jungla cerca.', 'Si el gank no está claro, farmea: un campamento perdido es oro perdido.'] },
      { h: 'Objetivos primero', p: ['Revisa los tiempos de Dragón, Larvas y Heraldo. Llega con 30-60 segundos de margen.', 'Guarda Castigo para el objetivo: no lo gastes en un campamento si el dragón está por aparecer.'] },
      { h: 'Ritmo', p: ['Un jungla que farmea, gankea y vuelve a farmear sin pausas termina con más oro que el rival.', 'Nunca te quedes parado en un arbusto esperando: si nadie se acerca en 15 segundos, sigue tu ruta.'] }
    ]
  },
  {
    id: 'dragon', cat: 'Objetivos', level: 'Medio', icon: 'timer', title: '¿Cuándo conviene pelear el Dragón (y cuándo no)?',
    intro: 'Un dragón robado o una pelea perdida por él puede costar la partida. Antes de ir, hazte estas preguntas.',
    sections: [
      { h: 'Sí conviene', p: ['Tu bot y tu mid tienen prioridad (sus oleadas están empujadas hacia el rival).', 'Tienes visión en el río y el jungla rival fue visto en el otro lado del mapa.', 'Tu equipo tiene más vida, más definitivas listas o más oro.', 'Es el 3.er o 4.º dragón (alma): vale arriesgar más.'] },
      { h: 'No conviene', p: ['Tus líneas están empujadas hacia tu torre: el rival llega antes al río.', 'No sabes dónde está el jungla rival y su Castigo está listo.', 'Te faltan 1-2 aliados (muertos o en base).', 'El rival tiene más peleadores fuertes en ese momento (por ejemplo, picos de objetos).'] },
      { h: 'Si no puedes pelearlo', p: ['Cámbialo: si el rival hace dragón, tú toma Larvas, Heraldo, una torre o la jungla rival al otro lado.', 'No regales muertes por "tocarlo": un dragón cuesta menos que 2 muertes y una torre.'] },
      { h: 'Detalles que ganan el dragón', p: ['Pon visión en los arbustos del río 60 segundos antes.', 'Quita la visión rival con la lente.', 'No empieces a pegarle si el rival tiene más gente cerca: espera y pelea primero contra los rivales.'] }
    ]
  },
  {
    id: 'baron', cat: 'Objetivos', level: 'Medio', icon: 'timer', title: 'Barón, Heraldo y Larvas',
    intro: 'Los objetivos neutrales grandes cambian el ritmo de la partida. Úsalos para algo concreto, no solo por tomarlos.',
    sections: [
      { h: 'Cuándo sale cada uno (temporada 2026)', p: ['Primer dragón 5:00 · Larvas 8:00 · Heraldo 15:00 · Barón 20:00.', 'Las Larvas y el Heraldo salen una sola vez. El Dragón reaparece a los 5 minutos; el Barón y el Dragón Ancestral, a los 6.', 'Atakhan ya no existe en el juego. La app cuenta estos tiempos sola en el overlay.'] },
      { h: 'Larvas del Vacío y Heraldo', p: ['Las Larvas ayudan a derribar torres; tómalas si tus líneas de top y jungla tienen prioridad.', 'El Heraldo es mejor usarlo en una línea donde tu equipo pueda aprovechar las placas de torre.'] },
      { h: 'Barón Nashor', p: ['Hazlo después de ganar una pelea o de matar a 2 o más rivales (especialmente al jungla).', 'Antes de hacerlo, empuja las oleadas laterales para que el rival tenga que elegir.', 'Con el buff, empuja con oleadas en dos líneas a la vez; no entres a la base sin oleada.'] },
      { h: 'Regla de oro', p: ['Objetivo después de una ventaja (muertes, rival en base). Si nadie del rival ha muerto, piensa dos veces antes de arriesgar.'] }
    ]
  },
  {
    id: 'tradeo', cat: 'Línea', level: 'Básico', icon: 'sword', title: 'Intercambios (trades) en línea',
    intro: 'Ganar la línea no es solo matar: es hacer que el rival pierda vida, súbditos y experiencia.',
    sections: [
      { h: 'Cuándo atacar', p: ['Cuando el rival va a dar el último golpe a un súbdito: no puede pegarte y farmear a la vez.', 'Cuando usó su habilidad principal (escape o daño) y está en enfriamiento.', 'Cuando tienes más súbditos que él cerca (los súbditos te ayudan a pegar).'] },
      { h: 'Cuándo no', p: ['Si tu oleada es más chica: los súbditos rivales te harán mucho daño.', 'Si no sabes dónde está el jungla rival.', 'Si te faltan tus habilidades clave.'] },
      { h: 'El intercambio corto', p: ['Entra, usa tu combo fácil y sal antes de que el rival responda.', 'Mira la vida de los dos al terminar: si perdiste más vida que él, cambia el plan.'] }
    ]
  },
  {
    id: 'vision', cat: 'Macro', level: 'Básico', icon: 'eye', title: 'Visión: dónde y cuándo poner guardias',
    intro: 'La visión es información. Con información decides mejor que el rival.',
    sections: [
      { h: 'Lo mínimo por partida', p: ['Usa la baratija siempre que esté lista.', 'Compra una Guardia de control en cada regreso (si eres support, dos).', 'Cambia a la lente (barrido) cuando tu rol sea jungla o support a mitad de partida.'] },
      { h: 'Lugares clave', p: ['Línea: tribush y entradas del río a tu lado.', 'Antes de un objetivo: arbustos del río y entradas a la jungla rival cercanas al objetivo.', 'Ganando: dentro de la jungla rival, para ver a su jungla.', 'Perdiendo: dentro de tu propia jungla, para evitar emboscadas.'] },
      { h: 'Timing', p: ['Pon visión 60-90 segundos ANTES del objetivo, no cuando ya está empezando la pelea.'] }
    ]
  },
  {
    id: 'regreso', cat: 'Línea', level: 'Básico', icon: 'timer', title: 'Cuándo regresar a base',
    intro: 'Un buen regreso te deja comprar a tiempo sin perder súbditos ni experiencia.',
    sections: [
      { h: 'Buenos momentos', p: ['Justo después de empujar la oleada contra la torre rival.', 'Cuando tienes el oro exacto para un componente importante.', 'Después de una pelea ganada, si tienes poca vida o maná.'] },
      { h: 'Malos momentos', p: ['Cuando una oleada grande viene hacia tu torre: la perderás toda.', 'Justo antes de que aparezca un objetivo que tu equipo va a pelear.'] }
    ]
  },
  {
    id: 'roam', cat: 'Macro', level: 'Medio', icon: 'live', title: 'Rotaciones y roaming (mid y support)',
    intro: 'Moverse a otras líneas da ventajas a todo el equipo, pero solo si no pierdes demasiado en la tuya.',
    sections: [
      { h: 'Antes de rotar', p: ['Empuja tu oleada: así el rival pierde súbditos si te sigue.', 'Avisa con ping a la línea a la que vas.'] },
      { h: 'A dónde ir', p: ['A la línea donde el rival está más adelantado y sin Destello.', 'Al río para acompañar a tu jungla en un objetivo o en un counter-gank.'] },
      { h: 'Si no sale', p: ['Vuelve a tu línea o toma un campamento; no te quedes esperando en un arbusto.'] }
    ]
  },
  {
    id: 'peleas', cat: 'Peleas', level: 'Medio', icon: 'users', title: 'Peleas en equipo según tu rol',
    intro: 'Cada rol tiene un trabajo en la pelea. Si todos hacen el suyo, se gana aunque haya menos oro.',
    sections: [
      { h: 'Tanque / iniciador', p: ['Entra cuando tu equipo esté cerca y los rivales hayan gastado controles.', 'Busca atrapar a 2 o más rivales o al tirador rival.'] },
      { h: 'Tirador / mago de daño', p: ['Ataca al objetivo más cercano y seguro. No persigas al que está detrás de todos.', 'Tu posición importa más que tu daño: si mueres primero, la pelea se pierde.'] },
      { h: 'Asesino', p: ['Espera a que el rival use sus controles y entra por un costado a un objetivo frágil.'] },
      { h: 'Encantador', p: ['Protege al aliado que más daño hace. Guarda tus controles para los asesinos rivales.'] }
    ]
  },
  {
    id: 'split', cat: 'Macro', level: 'Avanzado', icon: 'sword', title: 'Dividir la presión (split push)',
    intro: 'Empujar una línea lateral sola obliga al rival a mandar gente, y tu equipo aprovecha la diferencia.',
    sections: [
      { h: 'Cuándo funciona', p: ['Tu campeón gana el 1 contra 1 contra quien vaya a defender.', 'Tu equipo puede defenderse o retrasar la pelea en el centro.', 'Hay visión en la jungla cercana para no ser emboscado.'] },
      { h: 'Reglas', p: ['Si 2 rivales vienen hacia ti, tu equipo debe atacar un objetivo al otro lado.', 'Si no ves a 3 o más rivales en el mapa, retrocede.', 'Ten Teleport listo para unirte a la pelea si el rival la fuerza.'] }
    ]
  },
  {
    id: 'adc', cat: 'Rol', level: 'Básico', icon: 'sword', title: 'Consejos para ADC',
    intro: 'El ADC hace el mayor daño sostenido del equipo; su prioridad es farmear y sobrevivir.',
    sections: [
      { h: 'En línea', p: ['Cada súbdito cuenta: farmear bien vale más que arriesgar por una muerte.', 'Juega al ritmo de tu support: si él se adelanta para atrapar, acompáñalo.'] },
      { h: 'Medio juego', p: ['No vayas solo a líneas laterales sin visión.', 'Acompaña al grupo para los objetivos.'] },
      { h: 'Peleas', p: ['Ataca lo que tengas al alcance sin adelantarte. Mantente detrás de tu frontline.'] }
    ]
  },
  {
    id: 'support', cat: 'Rol', level: 'Básico', icon: 'shield', title: 'Consejos para Support',
    intro: 'El support crea ventajas para todo el mapa, no solo para su tirador.',
    sections: [
      { h: 'Primeros minutos', p: ['Pon visión en el tribush a 1:30 y protege al tirador mientras farmea.', 'Mejora tu objeto de support cuanto antes.'] },
      { h: 'Roaming', p: ['Cuando tu tirador regrese a base, acompaña a tu jungla o a mid.', 'Pon visión alrededor del dragón antes de que aparezca.'] },
      { h: 'Peleas', p: ['Iniciador: busca al tirador rival. Encantador: protege al tuyo.'] }
    ]
  },
  {
    id: 'top', cat: 'Rol', level: 'Básico', icon: 'shield', title: 'Consejos para Top',
    intro: 'Top es la línea más aislada: ganar el 1 contra 1 y saber usar Teleport es lo más importante.',
    sections: [
      { h: 'En línea', p: ['Controla la oleada cerca de tu torre si vas perdiendo; congela si vas ganando.', 'Cuidado con los ganks: pon visión en el tribush y en el río.'] },
      { h: 'Teleport', p: ['Úsalo para pelear por dragón o barón, no solo para volver a la línea.'] }
    ]
  },
  {
    id: 'mid', cat: 'Rol', level: 'Básico', icon: 'build', title: 'Consejos para Mid',
    intro: 'Mid tiene acceso rápido a ambos lados del mapa: la prioridad de línea es clave.',
    sections: [
      { h: 'En línea', p: ['Empuja antes de que aparezcan los objetivos para llegar primero al río.', 'Avisa siempre cuando tu rival desaparezca.'] },
      { h: 'Medio juego', p: ['Rota hacia la línea lateral donde haya oportunidad o acompaña a tu jungla.'] }
    ]
  },
  {
    id: 'mental', cat: 'Mentalidad', level: 'Básico', icon: 'user', title: 'Mentalidad para subir de rango',
    intro: 'Subir de rango es jugar bien muchas partidas, no ganar una sola.',
    sections: [
      { h: 'Hábitos', p: ['Después de 2 derrotas seguidas, descansa.', 'Silencia el chat si te afecta.', 'Revisa una repetición por semana: busca 1 error tuyo, no de tus aliados.'] },
      { h: 'En partida', p: ['Juega para lo que tú controlas: tu farmeo, tu visión y tus decisiones.', 'Un error del rival vale más que uno tuyo: espera, no fuerces.'] }
    ]
  }
];

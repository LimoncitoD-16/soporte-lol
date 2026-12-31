# Soporte LoL

Asistente de escritorio para **League of Legends** en Windows: draft de picks y bans, builds y runas verificadas con los datos oficiales del parche, timers de objetivos, overlay encima del juego, retroalimentación de tus partidas y scouting de jugadores.

**No necesitas API key.** Con el cliente de LoL abierto, la app lee tu perfil, tu historial, la selección de campeones y la partida en vivo directamente de tu PC, igual que Porofessor, Blitz o U.GG.

**Descarga:** ve a [Releases](https://github.com/LimoncitoD-16/soporte-lol/releases/latest), baja el archivo `Soporte-LoL-x.y.z.zip`, descomprímelo y abre `Instalar`. Las siguientes versiones llegan solas: la app avisa cuando hay una nueva y se actualiza con un clic.

---

## 1. Cómo instalarla

Todo está en una sola carpeta, **Soporte LoL**. Es la misma que puedes pasar a tus amigos (por USB, Drive o comprimida en .zip).

| Archivo | Para qué sirve |
|---|---|
| `Instalar` | Instala la app en tu usuario (`%LOCALAPPDATA%\Programs\Soporte LoL`), crea el acceso directo en el Escritorio y en el menú Inicio, y la abre. No pide permisos de administrador. |
| `Desinstalar` | Cierra la app y la quita por completo (programa, accesos directos, inicio con Windows). Te pregunta si también quieres borrar tus datos. También aparece en *Configuración → Aplicaciones*. |
| `Crear acceso directo` | Vuelve a poner el acceso directo "Soporte LoL" en el Escritorio, por si lo borraste. |
| `SoporteLoL.exe` | La app en un solo archivo. Si no quieres instalar, doble clic y listo (la primera vez tarda unos segundos). |
| `LEEME.txt` | Instrucciones cortas. |
| `Código fuente/` | Opcional, solo para modificar la app. |

**Para actualizar:** abre `Instalar` de la carpeta nueva; reemplaza la versión anterior y conserva tus datos.

**Al cerrar la ventana la app se cierra por completo** (overlay incluido). Si prefieres que se quede en la bandeja del sistema, actívalo en *Ajustes*.

Tus datos (ajustes, notas, partidas manuales) se guardan en `%APPDATA%\SoporteLoL-Hextech`. Si algo falla, ahí está el archivo `soporte-lol.log` con el detalle.

### Si Windows muestra "Windows protegió su PC" (SmartScreen)
Sale porque la app no tiene una firma digital comercial (cuesta dinero y es para empresas). No es un virus.
1. Haz clic en **Más información**.
2. Haz clic en **Ejecutar de todas formas**.

Solo pasa la primera vez.

---

## 2. Configura LoL para ver el overlay

En LoL: **Opciones → Video → Modo de ventana → "Sin bordes"** (o "Ventana").

En **pantalla completa** exclusiva, Windows dibuja el juego encima de todo y ningún overlay (ni este ni el de otras apps) se puede ver.

---

## 3. Uso del overlay

| Atajo (por defecto) | Qué hace |
|---|---|
| **Ctrl + Shift + L** | Muestra u oculta el overlay |
| **Ctrl + Shift + X** | Activa o desactiva los "clics a través": el panel deja pasar el mouse al juego para que no estorbe |

- Los atajos funcionan aunque LoL tenga el foco.
- Si otra app ya usa Ctrl+Shift+L o Ctrl+Shift+X (algunas apps de LoL lo hacen), Soporte LoL elige sola una combinación libre (por ejemplo **Alt+Shift+L** / **Alt+Shift+X**) y te avisa. La que esté activa siempre se ve en **Inicio** y en **Ajustes**.
- Arrastra el overlay desde su barra superior para moverlo. Recuerda su posición. La opacidad se ajusta en Ajustes.
- Muestra: campeón, runas, hechizos, build, timers activos y tu nota rápida.
- Se llena solo cuando eliges campeón en el cliente. También puedes mandar cualquier build desde **Builds y runas → Enviar al overlay**.
- Al cerrar la ventana la app se cierra por completo. Mientras está abierta tiene un ícono en la **bandeja del sistema** (junto al reloj) con accesos rápidos.

### Cambiar los atajos
**Ajustes → Atajos globales → Cambiar**, y presiona la combinación que quieras. La app te avisa si choca con una tecla de LoL (Q, W, E, R, D, F, Ctrl+Q, Shift+Q, etc.). No deja usar combinaciones de Windows como Ctrl+C o Ctrl+V (romperían copiar y pegar). Para comprobar que funcionan, presiónalos con Ajustes abierto: la fila se ilumina en verde. La app detecta los atajos de dos formas a la vez, así que funcionan aunque LoL tenga el foco u otra app use la misma combinación. Si algo falla, el botón **Restablecer** los regresa a los de fábrica.

---

## 4. Funciones

**Pestañas (v1.9):** Inicio · Draft · Campeones (Builds y runas, Randomizer, Guías y Notas) · Progreso · Jugadores · Ajustes. Ya no hay pestaña "En partida": durante el juego todo está en el overlay, y en la app aparece arriba de *Jugadores* como **Tu partida actual** (los 10 jugadores, tu rival de línea, peleas y timers).

- **Versión 2.0.0:**
  - *Draft:* ya no se congela cuando alguien no banea a nadie.
  - *Ninguna partida se pierde:* cada partida se anota al cargar y se guarda al terminar aunque busques otra enseguida o cierres la app. Las que faltaban se recuperan solas del cliente si todavía las tiene.
  - *Objetivo por partida:* el resultado ya queda registrado en tu racha.
  - *Rol y rival correctos:* se toman de la partida en vivo o se calculan con los 10 jugadores. Las partidas de práctica, personalizadas y ARAM ya no cuentan en tus estadísticas.
  - *Builds comprables:* nunca junta dos objetos del mismo grupo (por ejemplo Recuerdos de Lord Dominik y Recordatorio Mortal). En ADC son 6 objetos más las botas. Nueva opción *La que más ganas* y tarjeta *Con qué ganas más*, con tus propios resultados.
  - *Lo que usan los mejores:* junta hasta 600 jugadores, sigue donde se quedó y también avanza mientras buscas partida.
  - *Pantalla de carga:* los recuadros quedan encima del nombre del aspecto, sin tapar runas ni hechizos; solo se ven con LoL al frente, y el historial de tu rival llega primero.
  - *Modo mini nuevo:* nombre del siguiente objeto y cuánto oro falta, tu objetivo, tu rival y el siguiente timer. Los avisos salen debajo.
  - *Timers de primera aparición:* dragón 5:00, larvas 8:00, heraldo 15:00 y Barón 20:00, y el Dragón Ancestral después del 4.º dragón de un equipo.
  - *Progreso:* resumen semanal, tus duplas y campeones aliados con los que más ganas. Al perder contra un rival, el resumen sugiere una nota que puedes editar y guardar.
  - *Más espacio:* portada grande solo en Inicio; *Mis campeones* se llena con los que más juegas si no marcaste ninguno.
  - *Seguridad:* respaldo diario de tus datos (los últimos 7), comprobación de cada actualización descargada y botón *Copiar diagnóstico* en *Ajustes → Sistema*.
  - *Se quitaron* los timers de hechizos rivales, el aviso de objeto completado del rival y el de nivel 6, para cuidar tu cuenta (ver *Reglas de Riot*). También Atakhan, que ya no existe en el juego.
- **Gráficas sin estirar (v1.9.14):** las gráficas de Progreso (tu progreso, LP y el resumen de partida) se dibujan al tamaño real de la ventana, sin texto ni puntos deformados.
- **Historial por rival (v1.9.13):** en Progreso ves contra qué campeones ganas y pierdes, cómo te fue en la línea (oro a los 15 min y muertes entre ustedes) y con qué campeón jugaste cada vez. La app completa sola tus partidas guardadas en segundo plano (nunca durante una partida). En la pantalla de carga, la tarjeta de tu rival dice cómo vas contra él.
- **Resumen contra tu rival (v1.9.13):** al terminar la partida, además del resumen general, ves tu línea contra tu rival: diferencia de oro y súbditos a los 10 y 15 min, quién mató a quién, y KDA, súbditos, daño y oro de los dos.
- **Runas y hechizos contra el rival (v1.9.13):** la build "Contra {rival}" sugiere runas secundarias y un hechizo según el rival; son opcionales y se activan con un botón.
- **Aviso "Comprar ahora" (v1.9.13):** el overlay avisa cuando ya te alcanza el siguiente objeto, contando los componentes que ya tienes. Se puede apagar en Ajustes → Overlay.
- **Pantalla de carga (v1.9.13):** espera a que el juego esté en pantalla antes de mostrarse, la captura "limpia" se toma solo de la ventana del juego, y a los demás jugadores ya no les sale 100 % de victorias (el cliente no da sus derrotas).
- **Más ligera en partida (v1.9.13):** la partida en vivo se manda por partes (solo lo que cambió) a cada ventana, y el cliente se revisa cada 5 s durante la partida.
- **Build contra tu rival de línea (v1.9.12):** en cada partida aparece la opción "Contra {rival}" (botas, objeto defensivo, antisanación, penetración y objeto inicial según el campeón que tienes enfrente). El overlay la usa sola; en Builds puedes elegir "Contra un rival…" para armarla fuera de partida.
- **Pantalla de carga más confiable (v1.9.12):** se queda hasta que el reloj de la partida empieza a correr, primero muestra los rangos de los 10 (en 1-2 s) y luego el historial, las tarjetas siguen el orden de LoL (Top, Jungla, Mid, ADC, Support) y la posición por defecto se midió sobre una pantalla de carga real.
- **Sin datos de la partida anterior (v1.9.12):** al buscar partida o entrar a una nueva selección se borran el rival, el objetivo, la build del overlay y los jugadores de la partida pasada.
- **La build que eliges se respeta (v1.9.12):** si mandas una build al overlay (o eliges una opción del campeón que estás jugando), ya no se cambia sola por la automática.
- **Draft en tiempo real (v1.9.11):** la app escucha los eventos del cliente (WebSocket local) y recalcula al instante cada pick, ban o cambio de campeón, tanto en la ventana como en el overlay. Si ese canal falla, sigue revisando cada segundo como respaldo.
- **Actualizaciones corregidas (v1.9.10):** al actualizar, la versión nueva reemplaza a `SoporteLoL.exe` (el que abren los accesos directos), así ya no regresa la versión anterior al cerrar y volver a abrir. Al iniciar, la app también limpia versiones viejas que ya no se usan.
- **Acomodar la pantalla de carga (v1.9.9):** la app toma una captura de cada pantalla de carga (una limpia y otra con los recuadros) y la guarda en la carpeta de datos → `capturas` (solo las últimas 3). En *Ajustes → Partida → Pantalla de carga → Acomodar recuadros* se abre la capa encima de todo con tu última pantalla de carga de fondo y barras para mover las filas, el ancho y la separación hasta que queden justo sobre las tarjetas. Esc para salir.
- **Opciones de build (v1.9.8):** cada campeón tiene al menos 3 builds para elegir: la *Recomendada*, *Tu build* (los objetos que más compras con ese campeón según tus partidas, por ejemplo Teemo con Navaja de Statikk), *De los mejores* (cuando ya hay partidas de élite) y los estilos que mejor le quedan, como el nuevo *Al golpear (on-hit)*. La que elijas es la que se importa y se manda al overlay.
- **Diseño Cristal (v1.9.6):** la ventana principal usa el arte del campeón grande de fondo, paneles de vidrio esmerilado, el nombre del campeón en letras enormes y tarjetas a un costado con tus estadísticas, runas y objetos. En partida, el modo rendimiento apaga el desenfoque y las animaciones. Fuentes incluidas: Manrope, Cinzel y Anton (licencia OFL, en `src/renderer/fonts`).
- **Pantalla de carga (v1.9.5):** mientras ves la pantalla de carga aparece encima de la tarjeta de cada jugador su rango y LP, su % de victorias reciente y de la temporada, cómo le va con su campeón y una fortaleza (aliados) o debilidad (rivales). Tu tarjeta y la de tu rival de línea van marcadas. Se quita sola al empezar la partida, no estorba al mouse y, mientras está, el overlay normal se aparta. Se puede apagar en *Ajustes → Partida* (entonces los jugadores vuelven al overlay), y ahí mismo hay un botón para ver un ejemplo.
- **Lo mejor de tu pool (v1.9.5):** en el Draft y en el overlay, entre los campeones que juegas: el mejor contra tu rival de línea, el mejor contra el equipo rival completo y el mejor para ambas cosas (que además lo juegues bien).
- **Sinergia de línea inferior (v1.9.3):** si tú o tu pareja de bot ya eligió (o tiene campeón en hover), la app muestra las 3 mejores parejas para ese campeón. Si fuiste tú, hay un botón *Copiar para el chat* para pasárselas a tu compañero. Si nadie ha elegido, muestra 3 duplas fuertes que siguen libres.
- **Importar runas sin espacio (v1.9.1):** si ya no tienes espacio para otra página de runas, la app sobrescribe la página que tienes seleccionada (o la suya, si ya existe) en vez de pedirte que borres una. Los hechizos siempre reemplazan los que tengas puestos.
- **Bienvenida (v1.9):** la primera vez que abres la app, una guía de 1 minuto: tu rol, cómo poner LoL en *Sin bordes*, probar el atajo del overlay y elegir qué funciones quieres. Se puede volver a ver en *Ajustes → Sistema*.
- **Objetivo por partida (opcional, v1.9):** antes de cada partida te pone una sola meta sacada de tu punto más flojo (muertes, CS por minuto, visión o participación), con una cifra alcanzable entre tu promedio y la referencia de tu rol. Sale en el Draft, en el overlay con tu avance en vivo y en el resumen al terminar (cumplido o no). En *Progreso* ves tu racha; el botón *Otro* cambia la meta.
- **Tu pool ideal (opcional, v1.9):** en *Progreso*, 2 o 3 campeones por rol con los que más ganas (y, si te faltan, los que mejor van entre los mejores jugadores, marcados "probar"), más los que te cuestan. En la selección te avisa si estás por elegir un campeón con el que llevas 5 o más partidas y menos de 45% de victorias, y te sugiere alternativas de tu pool.
- **Consejos contra tu rival de línea (v1.9):** quién suele ganar la línea, cuánto tarda su definitiva, si te pega de lejos o de cerca, tu récord contra él y los consejos oficiales de Riot en español para jugar contra ese campeón. Salen al fijar tu campeón (Draft), al cargar la partida (Jugadores) y los primeros 4 minutos en el overlay.
- **Ajustes por secciones (v1.9):** Atajos y overlay · Partida · Coach · Cuenta · Sistema, con filtro arriba.
- **Draft:** arriba te dice qué hacer en ese momento ("¡Es tu turno! Banea a…" / "Elige a…") con un botón para marcarlo en el cliente; tú solo confirmas en LoL. Los bans traen prioridad (alta, media, opcional) y la razón en una línea: si le gana a tu campeón, si ya perdiste contra él o si es un ban popular de tu rol. Los picks dicen si ganas, empatas o pierdes la línea contra tu rival, con ✓ ventajas y ✕ riesgos, y puedes filtrar por Mis campeones o Counters. También avisa lo que le falta a tu equipo (daño mágico, tanque, iniciación). Durante la selección se abre solo y el overlay muestra el ban y el pick sugeridos.
- **Builds y runas:** por campeón y rol, con runas, hechizos, inicio, orden de compra y alternativas según el rival. Cada ítem, runa y hechizo se comprueba contra Data Dragon (CDN oficial de Riot) del parche vigente; si algo ya no existe, se cambia por un equivalente que sí existe y la app te lo indica.
- **Tu partida actual (en Jugadores):** timers de Dragón, Barón, Heraldo, etc. (se cuentan solos con los eventos de la partida), checklist por rol y notas guardables (en *Campeones → Notas*). Sonido opcional.
- **Progreso:** con el cliente abierto, tu rango, maestrías e historial con retroalimentación por partida (KDA, CS/min, visión, participación, daño, muertes, duración, resultado y consejos). Sin cliente, puedes registrar partidas a mano o pegar texto del historial.
- **Jugadores:** busca a cualquier jugador por Riot ID (`nombre#tag`) y ve su rango SoloQ/Flex, nivel, maestrías, últimas 10 partidas y sus fortalezas y debilidades. **Partida en vivo** muestra los dos equipos con campeones y baneos; toca a cualquiera para ver su perfil.
- **Builds por estilo:** en *Builds y runas* elige "¿Cómo te lo quieres llevar?": Full Letalidad, Crítico, Velocidad de ataque, Poder de habilidad, Vida/Tanque, Resistencias, Luchador, Aceleración, Robo de vida, Velocidad de movimiento o Encantador. Todos los objetos empujan en la misma dirección (nunca mezcla daño físico y mágico), las runas acompañan al estilo y la app te dice si el estilo encaja alto, medio o bajo con ese campeón.
- **Randomizer:** campeón, posición, runas, fragmentos, hechizos e ítems totalmente al azar, con animación. Puedes fijar el campeón o la posición. La opción "Reglas mínimas" solo asegura Castigo en jungla y objeto de support; todo lo demás es azar puro.
- **Importar con un clic:** en cualquier build (recomendada, por estilo o del Randomizer) tienes **Importar runas**, **Hechizos** (durante la selección de campeones) e **Ítems a la tienda** (quedan como set de objetos en la tienda del juego). La página se guarda como "SL <campeón>": si ya existe se reemplaza; si no tienes espacio, la app te pregunta antes de tocar una de tus páginas. También hay un botón en el overlay y en la tarjeta de selección de campeones de *Inicio*, y en *Ajustes* puedes activar que se importen solas al fijar campeón.
- **Habilidades y combos:** en cada build (y en *Guías → Combos por campeón*) ves las habilidades del campeón, un combo fácil, uno medio y uno difícil, y el orden para subir habilidades nivel por nivel. El orden se ajusta a la partida: si tu rival de línea te castiga a distancia o es fuerte temprano, te dice qué habilidad de supervivencia subir antes. En partida, el overlay te indica **qué habilidad subir ahora** según tu nivel y si vas ganando o perdiendo. Los campeones más nuevos tienen una guía generada a partir de sus habilidades oficiales (se marca así).
- **Plan de mejora:** en *Progreso* y al consultar a otro jugador, además de fortalezas y debilidades verás pasos concretos para mejorar cada punto débil. Si consultas a un rival, también aparece cómo aprovechar sus debilidades.
- **Guías:** pestaña con guías básicas (control de oleadas, congelar, cómo ser buen jungla, cuándo pelear el dragón, Barón y otros objetivos, visión, regresos, rotaciones, peleas, split push, consejos por rol y mentalidad), con buscador y categorías.
- **Modo rendimiento:** mientras juegas, la app apaga sola la aurora, las partículas y los efectos de cristal para no quitarle FPS a LoL (también puedes dejarlo siempre o nunca, en Ajustes).
- **Overlay a tu medida:** tamaño compacto, normal o grande (botón ⤢ en el overlay o en Ajustes) y eliges qué secciones mostrar.
- **Abrir junto con LoL:** la app inicia con Windows escondida en la bandeja y, cuando abres el cliente de LoL, se muestra sola (o solo enciende el overlay al empezar la partida, como prefieras). Se puede apagar en Ajustes.
- **Sinergia ADC + support:** si juegas ADC o support, el Draft te dice qué campeón combina mejor con el que ya eligió tu pareja (parejas clásicas como Lucian + Nami o Xayah + Rakan, y por estilo: agresivos con supports que inician, los que escalan con encantadores). Si tu pareja aún no elige, muestra las mejores duplas libres.
- **Hechizos con un clic:** en el Draft, durante la selección, pones Destello + Ignición, Barrera, Curación, Teleport, etc. con un botón, o eliges cualquier par. Destello se queda en la tecla donde lo tienes (D o F).
- **Jugadores en la pantalla de carga:** al cargar la partida la app revisa a los 10 jugadores: rango, % de victorias, rachas, si es main de su campeón o si no lo ha jugado, fortalezas, debilidades y cómo aprovechar a cada rival. Sale en *Jugadores → Tu partida actual* y en el overlay (se oculta solo a los 3 minutos).
- **Peleas en equipo:** durante la partida (en *Jugadores → Tu partida actual* y en el overlay) te dice a quién darle prioridad según tu campeón (asesino, tirador, mago, tanque, support o luchador), a quién proteger si eres tanque o support, y quién va fed según el marcador (asesinatos, muertes, nivel y oro en ítems). También sugiere qué comprar contra el rival que va fed (por ejemplo Zhonya contra un Zed fed si eres mago, o antisanación contra un Vladimir fed). Se actualiza solo cuando cambia el marcador.
- **Diseño "Atlas Hextech" (v1.6):** cada página tiene una portada grande con el arte del campeón (tu main, el campeón de la build, tu campeón en partida…), el fondo toma los colores de ese arte, tipografías Cinzel y Manrope incluidas en la app (licencia OFL), navegación tipo cliente con subrayado dorado y tarjetas de tus campeones con su arte de pantalla de carga. El overlay no cambió.
- **Overlay nuevo (v1.7):** cambia solo según el momento: en la selección muestra el ban/pick sugerido y tu campeón; en la pantalla de carga, los jugadores; en partida, prioridad, tu build, habilidad y timers; si mueres, la cuenta para reaparecer y qué comprar al revivir. Arriba siempre ves el minuto y el siguiente objetivo (por ejemplo "Dragón 1:29"). La build marca con ✓ lo que ya compraste, resalta el siguiente ítem y te dice cuánto oro te falta; si un rival va fed, te sugiere comprar antes el ítem que lo contrarresta. Cada sección se pliega tocando su título (la app lo recuerda) y el botón ▭ activa el **modo mini**, una sola franja. Si prefieres el de antes: *Ajustes → Overlay → Estilo: Clásico*.
- **Lo que usan los mejores (sin API key):** la app usa el propio cliente de LoL para ver la clasificación de Retador, Gran Maestro y Maestro de tu región y el historial de esos jugadores. Poco a poco y en segundo plano (nunca en selección ni en partida) junta sus partidas clasificatorias (desde v1.9: hasta 600 jugadores y 60 partidas de cada uno, cada 12 horas solo suma lo nuevo; las del parche anterior también cuentan, a la mitad) y calcula qué runas, ítems y hechizos usan más por campeón y posición, con su % de victorias. En *Builds* aparece la tarjeta "Lo que usan los mejores" con un botón para usar esa build e importarla, y el Draft sube a los campeones que más juegan y ganan los mejores. Se puede apagar en Ajustes.
- **Aceptar partida automáticamente:** acepta la cola después de unos segundos si no la aceptaste o rechazaste tú (Ajustes).
- **Análisis después de la partida:** tu oro, súbditos y nivel al minuto 10 y 15 contra tu rival de línea, la gráfica de oro de tu equipo minuto a minuto y en qué momento se perdió o se ganó la ventaja.
- **Registro de LP:** en *Progreso*, cuánto LP ganaste hoy y en la semana, tu racha, gráfica y el LP de tus últimas partidas (Solo/Dúo y Flex).
- **Avisos por voz (apagados por defecto):** "Dragón en treinta segundos", "Zed va fed, considera comprar Zhonya", "Al revivir compra…" y, si quieres, los recordatorios. Usa las voces de Windows; puedes elegir la voz y la velocidad en Ajustes.
- **Aviso de racha mala:** si pierdes varias seguidas (3 por defecto), te sugiere un descanso. Se puede apagar o silenciar por el día.
- **Mis campeones:** marca tus campeones por rol con ★. Salen primero al elegir campeón, el draft les da prioridad (y nunca te sugiere banearlos) y aparecen en Inicio para abrir su build con un clic.
- **Tus estadísticas por campeón y por rival:** en *Progreso*, tu récord con cada campeón (victorias, KDA, CS/min), contra qué rivales de línea te va mejor o peor y qué campeones rivales te ganan más (buenos para banear). En cada build ves tu récord con ese campeón.
- **Recordatorios como sugerencias:** los avisos del overlay están redactados como sugerencias ("podrías…"), no como órdenes, y cada uno se puede apagar.
- **Actualización constante:** consulta el parche más reciente en cada arranque y cada 6 horas. Los campeones nuevos se clasifican solos con sus etiquetas oficiales.

---

## 5. API key de Riot (opcional)

Solo hace falta para **buscar jugadores con el cliente de LoL cerrado** o ver la partida en curso de tu cuenta desde otro lado.

1. Entra a <https://developer.riotgames.com/> con tu cuenta de Riot.
2. Copia la **Development API Key** (empieza con `RGAPI-`).
3. En la app: **Ajustes → Cuenta de Riot**: pon tu Riot ID, tu servidor (LAN = `la1`) y pega la key. Pulsa **Probar key**.

Las keys de desarrollo **caducan cada 24 horas**. Si ves "key inválida o caducada", genera otra y pégala. La app también avisa si el jugador no existe o si hiciste demasiadas peticiones (error 429) y sigue funcionando sin key.

---

## 6. Tabla de meta (opcional)

Riot no publica winrates oficiales por parche. Si quieres darle prioridad a ciertos campeones en el draft: **Ajustes → Editar tabla de meta**. Se abre `meta.json`; agrega por ejemplo:

```json
{ "tiers": { "Ahri": "S", "MonkeyKing": "A", "Yasuo": "C" } }
```

Usa el id de Data Dragon (Wukong = `MonkeyKing`). Guarda y pulsa **Recargar meta**.

---

## 7. Reglas de Riot

- La app usa solo APIs oficiales: el cliente local (LCU), la Live Client Data API (`127.0.0.1:2999`) y Data Dragon. No lee ni modifica la memoria del juego.
- No incluye timers de definitivas ni de hechizos de invocador rivales, ni avisos de "pico de poder" del rival: las reglas para apps de terceros no los permiten.

*Soporte LoL no está respaldado por Riot Games y no refleja las opiniones de Riot Games ni de nadie involucrado oficialmente en producir o administrar las propiedades de Riot Games. Riot Games y todas las propiedades asociadas son marcas comerciales o registradas de Riot Games, Inc.*

---

## 8. Compilar desde el código fuente

Requisitos: Node.js 20 o más reciente. Para el .exe de un solo archivo también se necesita Go 1.22+ (compila el lanzador de `build/launcher/`).

```bash
npm install
node node_modules/electron/install.js   # solo si Electron no se descargó solo
npm start          # abre la app en modo desarrollo
npm test           # pruebas rápidas y una partida completa contra un cliente de LoL simulado
npm run dist       # genera dist/win-unpacked/ y dist/SoporteLoL-x.y.z-portable.exe
```

Estructura:

```
soporte-lol/
  src/main/          proceso principal (ventanas, overlay, bandeja, atajos)
    ddragon.js       datos del parche (Data Dragon, con copia local)
    lcu.js           conexión con el cliente de LoL (sin key)
    liveclient.js    partida en vivo (127.0.0.1:2999)
    riotapi.js       API web de Riot (opcional, con key)
    services.js      lógica que une todo
    knowledge/       draft, builds, análisis de partidas y datos de campeones
  src/renderer/      interfaz (index.html, overlay.html, estilos y scripts)
  assets/            icono (SVG, PNG, ICO)
  tests/             pruebas y cliente de LoL simulado
  build/             iconos, hook que pone el icono al .exe y lanzador portable (Go)
```

Para agregar campeones o roles a mano, edita `src/main/knowledge/champions.js`. No es obligatorio: los campeones nuevos se detectan solos.


**Pruebas:** `npm test` abre la app de verdad contra un cliente de LoL simulado y recorre selección, pantalla de carga, partida, fin y resumen. Necesita `openssl` (viene con Git para Windows) y que LoL esté cerrado, porque usa el mismo puerto que la partida en vivo. No toca tus datos.

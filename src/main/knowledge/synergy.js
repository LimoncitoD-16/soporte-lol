// Sinergia de línea inferior (ADC + support). Parejas clásicas conocidas por la comunidad y,
// para el resto, una regla por estilo: los tiradores de "todo o nada" quieren supports que inicien,
// los que escalan quieren encantadores que los protejan y los de poke quieren supports de poke.
const C = require('./champions');

// Parejas famosas: [adc, support, razón]
const PAIRS = [
  ['Xayah', 'Rakan', 'Pareja de historia: entran y salen juntos de las peleas'],
  ['Lucian', 'Nami', 'Las burbujas y la E de Nami multiplican el daño de Lucian'],
  ['Lucian', 'Braum', 'Lucian aplica rápido la pasiva de Braum: aturde muy seguido'],
  ['Kalista', 'Thresh', 'La definitiva de Kalista lanza a Thresh encima del rival'],
  ['Kalista', 'Alistar', 'Kalista lanza a Alistar para que inicie con su combo'],
  ['Kalista', 'Taric', 'Kalista lanza a Taric y su aturdimiento llega seguro'],
  ['Draven', 'Leona', 'Control largo para que Draven remate con sus hachas'],
  ['Draven', 'Nautilus', 'Gancho + control: Draven mata muy temprano'],
  ['Draven', 'Pyke', 'Línea muy agresiva desde el nivel 2'],
  ['Samira', 'Nautilus', 'El control de Nautilus le da a Samira tiempo para su combo'],
  ['Samira', 'Leona', 'Leona inicia y Samira entra a hacer su definitiva'],
  ['Samira', 'Rell', 'Rell junta a todos y Samira limpia la pelea'],
  ['Samira', 'Alistar', 'Lanzamiento al aire: Samira completa su estilo rápido'],
  ['Jinx', 'Lulu', 'Lulu protege a Jinx y la vuelve casi imparable al final'],
  ['Jinx', 'Janna', 'Janna aleja a quien quiera matar a Jinx'],
  ['Jinx', 'Thresh', 'Gancho para iniciar y linterna para salvarla'],
  ['KogMaw', 'Lulu', 'La combinación clásica de "proteger al tirador"'],
  ['KogMaw', 'Braum', 'Braum bloquea el daño mientras Kog\'Maw dispara'],
  ['Twitch', 'Lulu', 'Escudos, velocidad y polimorfia para un Twitch que derrite equipos'],
  ['Twitch', 'Yuumi', 'Llegan invisibles y con mucha curación'],
  ['Vayne', 'Lulu', 'Lulu le da el tiempo que Vayne necesita para escalar'],
  ['Vayne', 'Taric', 'Invulnerabilidad de Taric + daño de Vayne en peleas'],
  ['Caitlyn', 'Lux', 'Trampas + atadura de Lux: tiro a la cabeza garantizado'],
  ['Caitlyn', 'Morgana', 'Atadura larga de Morgana para colocar trampas encima'],
  ['Caitlyn', 'Karma', 'Mucho poke a distancia: dominan la línea'],
  ['Ezreal', 'Karma', 'Poke y velocidad de movimiento todo el tiempo'],
  ['Ezreal', 'Yuumi', 'Ezreal pega desde lejos y Yuumi lo mantiene sano'],
  ['Jhin', 'Zyra', 'El control de Zyra deja a todos quietos para la W de Jhin'],
  ['Jhin', 'Morgana', 'Atadura de Morgana = W de Jhin segura'],
  ['Jhin', 'Xerath', 'Poke extremo a larga distancia'],
  ['MissFortune', 'Leona', 'Leona deja quietos a todos para la definitiva de MF'],
  ['MissFortune', 'Sona', 'Sona aturde a varios y MF usa su definitiva'],
  ['MissFortune', 'Amumu', 'Definitiva de Amumu + definitiva de MF: gana peleas solas'],
  ['Ashe', 'Brand', 'La lentitud de Ashe deja a los rivales listos para Brand'],
  ['Ashe', 'Zyra', 'Control y lentitud por todos lados'],
  ['Ashe', 'Leona', 'La flecha de Ashe y el inicio de Leona encadenan control'],
  ['Sivir', 'Karma', 'Las dos dan velocidad: perfectas para entrar o huir'],
  ['Sivir', 'Lulu', 'Velocidad y escudos para pelear en grupo'],
  ['Varus', 'Thresh', 'Ganchos y ataduras encadenados'],
  ['Varus', 'Lux', 'Poke a distancia y ataduras'],
  ['Aphelios', 'Thresh', 'Thresh lo protege y le da peleas fáciles'],
  ['Aphelios', 'Lulu', 'Lulu protege a un tirador sin escapes'],
  ['Kaisa', 'Nautilus', 'El control de Nautilus carga la pasiva de Kai\'Sa'],
  ['Kaisa', 'Rakan', 'Rakan inicia y Kai\'Sa salta con su definitiva'],
  ['Tristana', 'Leona', 'Línea agresiva: entran juntas y rematan rápido'],
  ['Tristana', 'Nautilus', 'Gancho y Tristana salta a terminar'],
  ['Zeri', 'Yuumi', 'Zeri corre por todos lados con Yuumi encima'],
  ['Zeri', 'Lulu', 'Velocidad y escudos para Zeri'],
  ['Nilah', 'Taric', 'Nilah comparte y potencia las curas y escudos de Taric'],
  ['Nilah', 'Soraka', 'Nilah aprovecha muchísimo las curas de Soraka'],
  ['Smolder', 'Karma', 'Karma protege a Smolder mientras acumula cargas'],
  ['Smolder', 'Milio', 'Milio mantiene vivo a Smolder hasta que escala']
];

const ALLIN = new Set('Draven Lucian Samira Tristana Kalista Nilah Kaisa MissFortune'.split(' '));
const HYPER = new Set('Jinx KogMaw Twitch Vayne Aphelios Smolder Zeri Kaisa Yunara Corki'.split(' '));
const POKE = new Set('Ezreal Caitlyn Varus Jhin Ashe Sivir Senna'.split(' '));
const ENGAGE_S = new Set('Leona Nautilus Alistar Rell Thresh Pyke Blitzcrank Rakan Maokai Braum Amumu'.split(' '));
const ENCHANT_S = new Set('Lulu Janna Nami Yuumi Soraka Milio Karma Sona Taric Renata Seraphine'.split(' '));
const POKE_S = new Set('Lux Xerath Velkoz Brand Zyra Morgana Karma Zilean Hwei Mel'.split(' '));

function pair(adcId, supId) {
  const p = PAIRS.find(([a, s]) => a === adcId && s === supId);
  if (p) return { score: 4, reason: p[2], classic: true };
  let score = 0; let reason = '';
  if (ALLIN.has(adcId) && ENGAGE_S.has(supId)) { score = 2.5; reason = 'Los dos quieren pelear temprano: línea muy agresiva'; }
  else if (HYPER.has(adcId) && ENCHANT_S.has(supId)) { score = 2.5; reason = 'Clásico "proteger al tirador": aguanta hasta que el ADC escala'; }
  else if (POKE.has(adcId) && POKE_S.has(supId)) { score = 2; reason = 'Los dos pegan desde lejos: ganan con poke'; }
  else if (HYPER.has(adcId) && ENGAGE_S.has(supId) && ['Thresh', 'Braum'].includes(supId)) { score = 1.5; reason = 'Inicia peleas y también sabe proteger'; }
  else if (ALLIN.has(adcId) && ENCHANT_S.has(supId)) { score = 0.5; reason = 'Funciona, pero la línea será menos agresiva'; }
  else if (HYPER.has(adcId) && POKE_S.has(supId)) { score = 0; reason = 'Poca protección para un tirador que necesita escalar'; }
  return { score, reason, classic: false };
}

// Mejores parejas para un campeón ya elegido (partner) o dupla general
function bestFor(dd, partnerId, partnerRole, taken, min = 0.5) {
  const wantRole = partnerRole === 'UTILITY' ? 'BOTTOM' : 'UTILITY';
  const out = [];
  for (const c of Object.values(dd.champions)) {
    if (taken.has(c.id) || !C.rolesOf(c).includes(wantRole)) continue;
    const r = wantRole === 'BOTTOM' ? pair(c.id, partnerId) : pair(partnerId, c.id);
    if (r.score > min) out.push({ id: c.id, name: c.name, score: r.score, reason: r.reason, classic: r.classic });
  }
  return out.sort((a, b) => b.score - a.score);
}

function topDuos(dd, taken, limit = 5) {
  const out = [];
  for (const [a, s, why] of PAIRS) {
    if (taken.has(a) || taken.has(s) || !dd.champions[a] || !dd.champions[s]) continue;
    out.push({ adc: { id: a, name: dd.champions[a].name }, sup: { id: s, name: dd.champions[s].name }, reason: why });
  }
  // variedad: no repetir el mismo ADC muchas veces
  const seen = {}; return out.filter(d => (seen[d.adc.id] = (seen[d.adc.id] || 0) + 1) <= 1).slice(0, limit);
}

module.exports = { pair, bestFor, topDuos, PAIRS };

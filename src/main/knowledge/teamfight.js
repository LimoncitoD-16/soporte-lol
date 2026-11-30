// Peleas en equipo: a quién darle prioridad, a quién proteger y qué comprar contra el rival
// que va más fuerte ("fed"). Usa lo que la partida en vivo muestra en el marcador:
// asesinatos, muertes, asistencias, nivel y el oro de los ítems que ya compró cada uno.
const C = require('./champions');
const B = require('./builds');

const cls = (c) => (c && c.tags && c.tags[0]) || 'Fighter';
const CARRY = new Set(['Marksman', 'Mage', 'Assassin']);
const AUTOATTACK = new Set('MasterYi Tryndamere Jax Fiora Yasuo Yone Belveth Kayle Gwen Irelia Warwick Udyr Nilah Briar Viego'.split(' '));

function itemGold(dd, items) {
  return (items || []).reduce((a, i) => { const it = dd.items[String(i.id)]; return a + (it && it.gold ? it.gold.total : 0); }, 0);
}

// "Amenaza": oro en ítems + nivel + KDA. Un jugador va fed si destaca claramente sobre los demás.
// "Fed" solo cuando de verdad destaca: al inicio todos van parejos (las compras se adelantan unos segundos
// y eso no es ir fed). Necesita asesinatos reales, no solo oro, y nunca antes del minuto 5.
function threatOf(dd, p, avgGold, gameTime = 0) {
  const [k, d, a] = (p.kda || '0/0/0').split('/').map(Number);
  const gold = itemGold(dd, p.items);
  const min = gameTime / 60;
  const score = gold / 1000 + (p.level || 1) * 0.35 + k * 0.6 + a * 0.2 - d * 0.45;
  const lead = gold - avgGold;
  const fed = min >= 5 && (
    (k >= 3 && k - d >= 3) ||
    (k >= 5 && k >= d * 2 + 1) ||
    (min >= 12 && lead >= Math.max(1500, avgGold * 0.4) && k >= d + 2)
  );
  const behind = min >= 6 && d >= 4 && d - k >= 3;
  return { k, d, a, gold, score, fed, behind };
}

function pick(dd, ids) { return ids.filter(id => B.validItem(dd, id)).map(id => B.itemLite(dd, id)).filter(Boolean).slice(0, 3); }
function owned(me, id) { return (me.items || []).some(i => String(i.id) === String(id)); }

// Qué comprar contra un rival concreto, según su tipo y el tuyo
function itemsVs(dd, enemy, myChamp, me) {
  const e = enemy.c; const ec = cls(e); const eAP = C.damageType(e) === 'AP';
  const mc = cls(myChamp); const myAP = C.damageType(myChamp) === 'AP';
  const tank = mc === 'Tank' || (mc === 'Support' && C.isFrontline(myChamp));
  const adc = mc === 'Marksman';
  let ids = []; let why = '';
  if (C.has('heal', e) && enemy.t.fed) { ids = myAP ? [3165, 3916] : tank ? [3075, 6609] : [3033, 3123]; why = 'se cura mucho: antisanación'; }
  else if (eAP) {
    why = 'hace daño mágico';
    ids = tank ? [4401, 3065, 2504, 3111] : myAP ? [3102, 3157, 3111] : adc ? [3156, 3026, 3111] : [3156, 3065, 3111, 3091];
  } else if (ec === 'Marksman' || AUTOATTACK.has(e.id)) {
    why = 'pega con ataques básicos';
    ids = tank ? [3143, 3110, 3047, 3075] : myAP ? [3157, 3047] : adc ? [3026, 3047, 6333] : [6333, 3143, 3047];
  } else if (C.isFrontline(e)) {
    why = 'es muy resistente: penetración';
    ids = myAP ? [3135, 6653, 3137] : [3036, 3071, 3153, 6694];
  } else {
    why = 'hace mucho daño físico de golpe';
    ids = tank ? [3047, 3143, 3110] : myAP ? [3157, 3047] : adc ? [3026, 6333, 3047] : [6333, 3053, 3047];
  }
  const hasBoots = (me.items || []).some(i => B.isBoots(dd.items[String(i.id)]));
  ids = ids.filter(id => !owned(me, id) && !(hasBoots && B.isBoots(dd.items[String(id)])));
  return { why, items: pick(dd, ids) };
}

function analyze(dd, players, champOf, gameTime = 0) {
  const me = players.find(p => p.isMe); if (!me) return null;
  const myChamp = champOf(me); if (!myChamp) return null;
  const all = players.map(p => ({ p, c: champOf(p) })).filter(x => x.c);
  const avgGold = all.length ? all.reduce((a, x) => a + itemGold(dd, x.p.items), 0) / all.length : 0;
  all.forEach(x => { x.t = threatOf(dd, x.p, avgGold, gameTime); });
  const enemies = all.filter(x => !x.p.ally).sort((a, b) => b.t.score - a.t.score);
  const allies = all.filter(x => x.p.ally && !x.p.isMe).sort((a, b) => b.t.score - a.t.score);
  if (!enemies.length) return null;
  const mc = cls(myChamp);
  const label = (x) => x.c.name + ' (' + x.p.kda + ')';
  const fedEnemies = enemies.filter(x => x.t.fed);
  const squishyCarries = enemies.filter(x => CARRY.has(cls(x.c)) && !C.isFrontline(x.c));
  const bestSquishy = squishyCarries[0] || null;

  // ¿A quién atacar primero?
  let focus = null; let protect = null; let tip = '';
  if (['Assassin'].includes(mc) || (mc === 'Fighter' && C.has('engage', myChamp) === false && myChamp.info && myChamp.info.attack >= 7)) {
    const t = bestSquishy || enemies[0];
    focus = { id: t.c.id, name: t.c.name, why: (t.t.fed ? 'Va fed ' + t.p.kda + ' y es frágil' : 'Es su carry más frágil') + ': entra por ' + (t.c.name) + ' cuando haya usado sus hechizos o escapes.' };
    tip = 'Espera a que empiece la pelea; no entres primero.';
  } else if (mc === 'Tank' || (mc === 'Support' && (C.has('engage', myChamp) || C.isFrontline(myChamp)))) {
    const diver = enemies.find(x => x.t.fed && ['Assassin', 'Fighter'].includes(cls(x.c)));
    const carry = allies.find(x => CARRY.has(cls(x.c)));
    if (diver && carry) { protect = { id: carry.c.id, name: carry.c.name, from: diver.c.name, why: diver.c.name + ' va fed ' + diver.p.kda + ': guarda tu control para cuando salte sobre ' + carry.c.name + '.' }; }
    const t = bestSquishy || enemies[0];
    focus = { id: t.c.id, name: t.c.name, why: 'Inicia sobre ' + t.c.name + (t.t.fed ? ' (va fed ' + t.p.kda + ')' : '') + ' solo si tu equipo está cerca para seguirte.' };
    tip = 'Tu trabajo: abrir la pelea o proteger al que más daño hace de tu equipo.';
  } else if (mc === 'Support') {
    const diver = enemies.find(x => ['Assassin', 'Fighter'].includes(cls(x.c)));
    const carry = allies.find(x => CARRY.has(cls(x.c))) || allies[0];
    if (carry) protect = { id: carry.c.id, name: carry.c.name, from: diver ? diver.c.name : null, why: 'Quédate junto a ' + carry.c.name + (diver ? ' y guarda tus escudos/control para ' + diver.c.name : '') + '.' };
    const t = fedEnemies[0] || enemies[0];
    focus = { id: t.c.id, name: t.c.name, why: 'Usa tu control sobre ' + t.c.name + ' cuando entre.' };
    tip = 'No te adelantes: tu valor es mantener vivo a tu carry.';
  } else if (['Marksman', 'Mage'].includes(mc)) {
    const front = enemies.find(x => C.isFrontline(x.c));
    const t = bestSquishy || enemies[0];
    focus = { id: t.c.id, name: t.c.name, why: 'Dale a ' + t.c.name + (t.t.fed ? ' (va fed ' + t.p.kda + ')' : '') + ' si lo tienes a tu alcance sin acercarte de más; si no, pega a lo que tengas más cerca' + (front ? ' (aunque sea ' + front.c.name + ')' : '') + '.' };
    const danger = enemies.find(x => x.t.fed && ['Assassin', 'Fighter'].includes(cls(x.c)));
    if (danger) tip = 'Cuidado con ' + danger.c.name + ' (' + danger.p.kda + '): pelea desde atrás y guarda tu escape para cuando salte.';
    else tip = 'Pega desde el máximo de distancia; quedar vivo es hacer daño.';
  } else {
    const t = bestSquishy || enemies[0];
    focus = { id: t.c.id, name: t.c.name, why: 'Busca a ' + t.c.name + (t.t.fed ? ' (va fed ' + t.p.kda + ')' : '') + '; si no llegas, presiona a su frontline para que tus carries peguen.' };
    tip = 'Si su carry está muy protegido, divide la línea y obliga a que vengan por ti.';
  }

  // Qué comprar contra el más peligroso (y contra el segundo si también va fed)
  const threats = enemies.slice(0, 3).map(x => ({ id: x.c.id, name: x.c.name, kda: x.p.kda, fed: x.t.fed, behind: x.t.behind, gold: x.t.gold, level: x.p.level }));
  const items = [];
  // Compras: contra quien va fed; si nadie va fed, a partir del minuto 18 contra el más peligroso
  const targets = fedEnemies.length ? fedEnemies.slice(0, 2) : (gameTime >= 18 * 60 ? enemies.slice(0, 1) : []);
  for (const t of targets) {
    const r = itemsVs(dd, t, myChamp, me);
    if (r.items.length) items.push({ vs: t.c.name, vsId: t.c.id, kda: t.p.kda, fed: t.t.fed, why: t.c.name + (t.t.fed ? ' ' : ' (el más peligroso) ') + r.why, items: r.items });
  }
  const summary = gameTime < 5 * 60 ? 'Inicio de partida: todos van parejos' : fedEnemies.length ? 'Va fed: ' + fedEnemies.slice(0, 2).map(label).join(', ') : 'Nadie va muy adelantado en el equipo rival';
  return { focus, protect, tip, threats, items, summary, myClass: mc };
}

module.exports = { analyze, threatOf };

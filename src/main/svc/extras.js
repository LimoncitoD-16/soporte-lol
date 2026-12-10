// Servicios: extras
const { dd, lcu, riot, S, emit, champById } = require('./core');

// ------------- Estadísticas de los mejores (sin API key) -------------
const META = require('../meta');
META.init({ dd: () => dd.state, riot, getSettings: () => require('../store').get().settings, canRun: () => S.lcu.connected && ['None', 'Lobby', 'EndOfGame', 'WaitingForStats', 'PreEndOfGame'].includes(S.lcu.phase), onUpdate: (st) => emit('metaStatus', st) });
setInterval(() => { if (require('../store').get().settings.proStats !== false && S.lcu.connected && dd.state.version) META.refresh().catch(() => {}); }, 90 * 1000);
function proBuildFor(champId, role) { const c = champById(champId); if (!c) throw new Error('Campeón no encontrado.'); const r = role || require('../knowledge/champions').rolesOf(c)[0] || 'MIDDLE'; return META.proBuild(c, r); }

// ------------- Aceptar partida automáticamente -------------
async function autoAccept() {
  const cfg = require('../store').get().settings;
  if (!cfg.autoAccept) return;
  const rc = await lcu.request('/lol-matchmaking/v1/ready-check').catch(() => null);
  if (!rc || rc.state !== 'InProgress' || rc.playerResponse !== 'None') return;
  const key = 'rc' + Math.round((Date.now() / 1000) - (rc.timer || 0));
  if (S._accepting === key) return; S._accepting = key;
  const delay = Math.max(0, Math.min(8, Number(cfg.autoAcceptDelay) || 2)) * 1000;
  setTimeout(async () => {
    const again = await lcu.request('/lol-matchmaking/v1/ready-check').catch(() => null);
    if (!again || again.state !== 'InProgress' || again.playerResponse !== 'None') return; // la aceptaste o rechazaste tú
    try { await lcu.request('/lol-matchmaking/v1/ready-check/accept', 'POST'); require('../log').log('Partida aceptada automáticamente'); emit('notice', { text: 'Partida aceptada automáticamente.' }); speak('Partida aceptada', 'accept'); }
    catch (e) { require('../log').log('No se pudo aceptar la partida:', e.message); }
  }, delay);
}

// ------------- Avisos por voz -------------
function speak(text, kind) {
  const v = require('../store').get().settings.voice || {};
  if (!v.on) return;
  const map = { objetivo: 'objectives', hechizo: 'spells', fed: 'fed', death: 'death', reminder: 'reminders', tilt: 'reminders', accept: 'reminders' };
  const k = map[kind] || kind; if (v[k] === false) return;
  emit('speak', { text, voice: v.voiceName || '', rate: v.rate || 1, volume: v.volume == null ? 1 : v.volume });
}
function voiceTick() {
  const v = require('../store').get().settings.voice || {};
  if (!v.on) return;
  const now = Date.now(); const V = S._voice || (S._voice = { said: {}, fed: {}, dead: false });
  for (const t of S.timers) {
    const left = (t.endsAt - now) / 1000;
    const isSpell = t.kind === 'hechizo' || /destello|flash/i.test(t.label);
    if (!isSpell) {
      if (left <= 60 && left > 57 && !V.said[t.id + 60]) { V.said[t.id + 60] = 1; speak(t.label + ' en un minuto', 'objetivo'); }
      if (left <= 30 && left > 27 && !V.said[t.id + 30]) { V.said[t.id + 30] = 1; speak(t.label + ' en treinta segundos', 'objetivo'); }
    }
    if (left <= 0 && left > -3 && !V.said[t.id + 0]) { V.said[t.id + 0] = 1; speak(isSpell ? t.label.replace(' · ', ' ya tiene ') : t.label + ' disponible', isSpell ? 'hechizo' : 'objetivo'); }
  }
  const lg = S.liveGame; if (!lg) { V.dead = false; return; }
  const f = lg.fight;
  if (f && f.items) for (const x of f.items) { if (x.fed && !V.fed[x.vs] && x.items[0]) { V.fed[x.vs] = 1; speak(x.vs + ' va fed. Considera comprar ' + x.items[0].name, 'fed'); } }
  const me = lg.players.find(p => p.isMe);
  if (me && me.dead && !V.dead) {
    V.dead = true;
    const b = S.overlayBuild; const owned = new Set((me.items || []).map(i => String(i.id)));
    const fedItem = f && f.items && f.items.find(x => x.fed);
    const buy = (fedItem && fedItem.items.find(i => !owned.has(String(i.id)))) || (b && b.core.find(i => !owned.has(String(i.id))));
    if (buy) speak('Al revivir, compra ' + buy.name, 'death');
  } else if (me && !me.dead) V.dead = false;
}
setInterval(() => { try { voiceTick(); } catch { /* nada */ } }, 1000);

// ------------- Notas por matchup -------------
function matchupNotes() { return require('../store').get().matchupNotes || []; }
function saveMatchupNotes(list) { const st = require('../store'); st.get().matchupNotes = list; st.save(); emit('matchupNotes', list); refreshActiveNotes(); return list; }
function notesFor(myChampId, enemyIds) {
  const set = new Set(enemyIds || []);
  return matchupNotes().filter(n => set.has(n.enemy) && (!n.mine || n.mine === myChampId));
}
function refreshActiveNotes() {
  let mine = null; let enemies = [];
  if (S.liveGame) { const me = S.liveGame.players.find(p => p.isMe); mine = me && me.champion && me.champion.id; enemies = S.liveGame.players.filter(p => !p.ally && p.champion).map(p => p.champion.id); }
  else if (S.champSelect) { mine = S.champSelect.myChampion && S.champSelect.myChampion.id; enemies = S.champSelect.theirTeam.map(p => p.champion).filter(Boolean).map(c => c.id); }
  const list = notesFor(mine, enemies);
  const sig = JSON.stringify(list.map(n => n.id));
  if (sig !== S._notesSig) { S._notesSig = sig; S.activeNotes = list; emit('activeNotes', list); }
}

module.exports = { META, proBuildFor, autoAccept, speak, voiceTick, matchupNotes, saveMatchupNotes, notesFor, refreshActiveNotes };

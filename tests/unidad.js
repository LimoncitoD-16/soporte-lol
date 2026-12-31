// Pruebas rápidas de la lógica (sin abrir la app): node tests/unidad.js
const assert = require('assert'); const fs = require('fs'); const os = require('os'); const path = require('path'); const crypto = require('crypto');
const Module = require('module'); const root = path.join(__dirname, '..', 'src', 'main');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sl-unidad-'));
// Electron no corre aquí: se sustituye por lo mínimo
const load = Module._load; Module._load = function (n, ...a) { return n === 'electron' ? { app: { getPath: () => tmp, getVersion: () => '0', on() {} }, BrowserWindow: { getAllWindows: () => [] }, dialog: {}, shell: {}, clipboard: {}, ipcMain: { handle() {} }, screen: {} } : load.call(this, n, ...a); };
const A = require(root + '/knowledge/analysis'); const B = require(root + '/knowledge/builds'); const fake = require('./cliente-falso');
let bad = 0; const jobs = [];
const test = (n, f) => jobs.push([n, f]);

test('Reparte los 5 roles aunque el cliente no diga el carril', () => {
  const r = A.gameRoles(fake.makeGame(1)); assert.deepStrictEqual([1, 2, 3, 4, 5].map(i => r[i]).slice(1, 2), ['JUNGLE']); assert.strictEqual(new Set([1, 2, 3, 4, 5].map(i => r[i])).size, 5); assert.strictEqual(r[5], 'UTILITY');
});
test('Lo que se vio en la partida manda sobre lo deducido', () => { const g = A.fromLcu(fake.makeGame(1), fake.ME, { role: 'MIDDLE', opp: '238' }); assert.strictEqual(g.role, 'MIDDLE'); assert.strictEqual(String(g.laneOpponent), '238'); });
test('Práctica, ARAM y bots no cuentan', () => { for (const q of [3140, 0, 450, 830]) assert.ok(!A.counts({ queueId: q, source: 'cliente' }), 'cola ' + q); assert.ok(A.counts({ queueId: 420, source: 'cliente' })); });
test('Nunca dos objetos del mismo grupo', () => { assert.deepStrictEqual(B.legal([3036, 3033, 3031, 3071, 3031]), [3036, 3031]); assert.ok(B.clash(3302, 3135)); assert.ok(!B.clash(3031, 3036)); });
test('Bot tiene 7 espacios; los demás 6', () => { assert.strictEqual(B.slotsFor('BOTTOM'), 7); assert.strictEqual(B.slotsFor('TOP'), 6); });
test('El oro que falta descuenta los componentes que ya tienes', () => {
  const dd = { items: { 1: { gold: { total: 3000, base: 800 }, from: ['2', '3'] }, 2: { gold: { total: 1000 } }, 3: { gold: { total: 1200 } } } };
  assert.strictEqual(B.remainingCost(dd, 1, []), 3000); assert.strictEqual(B.remainingCost(dd, 1, [2]), 2000); assert.strictEqual(B.remainingCost(dd, 1, [2, 3]), 800);
});
test('Un archivo de datos dañado se recupera del respaldo', () => {
  const f = path.join(tmp, 'soporte-lol-data.json'); const fresh = () => { delete require.cache[require.resolve(root + '/store')]; return require(root + '/store'); };
  let s = fresh(); s.load(); s.get().history = { 7: { id: '7' } }; s.get().settings.apiKey = 'RGAPI-secreto'; s.flush(); s.backupDaily();
  const bk = fs.readdirSync(path.join(tmp, 'respaldos')); assert.strictEqual(bk.length, 1); assert.ok(!fs.readFileSync(path.join(tmp, 'respaldos', bk[0]), 'utf8').includes('RGAPI'));
  fs.writeFileSync(f, '{ roto'); s = fresh(); s.load(); assert.ok(s.get().history[7], 'no recuperó'); assert.ok(s.restoredFrom());
});
test('Una descarga alterada no se instala', async () => {
  const U = require(root + '/updater'); if (!U.verify) return assert.fail('verify no está exportado');
  const f = path.join(tmp, 'x.exe'); const body = Buffer.concat([Buffer.from('MZ'), crypto.randomBytes(2e6)]); fs.writeFileSync(f, body);
  const ok = { size: body.length, digest: 'sha256:' + crypto.createHash('sha256').update(body).digest('hex') };
  await U.verify(f, ok); await assert.rejects(async () => U.verify(f, { ...ok, digest: 'sha256:' + '0'.repeat(64) })); await assert.rejects(async () => U.verify(f, { ...ok, size: 5 }));
});
test('Con 4 dragones del mismo equipo sigue el Ancestral', () => {
  const P = require(root + '/svc/partida'); const { S } = require(root + '/svc/core'); S.timers = []; S.processedEvents = new Set(); S.liveGameId = 'x'; S._firstFor = 'x';
  const ev = [300, 610, 920, 1230].map((t, i) => ({ EventID: i, EventName: 'DragonKill', EventTime: t, DragonType: 'Fire', KillerName: 'A' }));
  P.autoTimers({ gameData: { gameMode: 'CLASSIC', mapNumber: 11 }, allPlayers: [{ summonerName: 'A', team: 'ORDER' }], events: { Events: ev } }, 1235);
  const t = S.timers.filter(x => x.key === 'dragon'); assert.strictEqual(t.length, 1); assert.strictEqual(t[0].label, 'Dragón Ancestral'); assert.ok(Math.abs((t[0].endsAt - Date.now()) / 1000 - 355) < 2);
});
test('Partida rápida: Barón a los 12 y sin larvas', () => {
  const P = require(root + '/svc/partida'); const { S } = require(root + '/svc/core'); S.timers = []; S._firstFor = null; S.liveGameId = 'y';
  P.autoTimers({ gameData: { gameMode: 'SWIFTPLAY', mapNumber: 11 }, allPlayers: [], events: { Events: [] } }, 20);
  assert.deepStrictEqual(S.timers.map(t => t.label), ['Dragón', 'Barón Nashor']); assert.ok(Math.abs((S.timers[1].endsAt - Date.now()) / 1000 - 700) < 2);
});
const dir = process.env.SOPORTE_LOL_DDRAGON; const ver = dir && fs.readdirSync(dir).find(x => /_es_MX$/.test(x));
if (ver) test('Todas las builds de todos los campeones son comprables', () => {
  const rd = (f) => JSON.parse(fs.readFileSync(path.join(dir, ver, f), 'utf8')).data || JSON.parse(fs.readFileSync(path.join(dir, ver, f), 'utf8'));
  const champs = rd('champion.json'); const items = rd('item.json'); const spells = rd('summoner.json'); const runes = rd('runesReforged.json');
  const runeById = {}; for (const t of runes) { runeById[t.id] = t; for (const s of t.slots) for (const r of s.runes) runeById[r.id] = r; }
  const dd = { version: 'x', champions: champs, items, spells, runes, runeById, spellByKey: Object.fromEntries(Object.values(spells).map(s => [s.key, s])) };
  const C = require(root + '/knowledge/champions'); const S = require(root + '/knowledge/styles'); const K = require(root + '/knowledge/counter'); const all = Object.values(champs); let n = 0; const fail = [];
  const check = (b, what) => { const ids = b.core.map(x => x.id); n++; if (B.legal(ids).length !== ids.length) fail.push(what + ' choca: ' + b.core.map(x => x.name).join(', ')); if (ids.length < 5 || ids.length > B.slotsFor(b.role)) fail.push(what + ' tiene ' + ids.length); };
  for (const c of all) for (const r of C.rolesOf(c)) {
    const b = B.build(dd, c, r); check(b, c.name + ' ' + r);
    for (const o of all.filter((_, i) => i % 9 === 0)) { const k = K.counterBuild(dd, b, c, o); if (k) check(k, c.name + ' contra ' + o.name); }
    for (const st of Object.keys(S.STYLES || {})) check(S.styleBuild(dd, c, r, st), c.name + ' estilo ' + st);
  }
  console.log('     ', n, 'builds revisadas'); assert.ok(!fail.length, fail.length + ' con problema, ej.: ' + fail.filter((_, i) => i % Math.ceil(fail.length / 8) === 0).join(' | '));
});
(async () => { console.log('Pruebas rápidas'); for (const [n, f] of jobs) { try { await f(); console.log('  ✓', n); } catch (e) { bad++; console.log('  ✗', n, '\n     ', e.message.split('\n').slice(0, 3).join(' ')); } } fs.rmSync(tmp, { recursive: true, force: true }); process.exit(bad ? 1 : 0); })();

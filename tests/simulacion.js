// Prueba de principio a fin: abre la app de verdad contra el cliente simulado y recorre una partida completa.
//   SOPORTE_LOL_DDRAGON=carpeta  usa esos datos del juego (si no hay internet)     TEST_CAPTURAS=carpeta  guarda capturas
const fs = require('fs'); const os = require('os'); const path = require('path'); const http = require('http');
const { spawn } = require('child_process'); const assert = require('assert'); const WebSocket = require('ws');
const fake = require('./cliente-falso');
const wait = (ms) => new Promise(r => setTimeout(r, ms));
const until = async (what, fn, ms = 20000) => { const t = Date.now(); let last; while (Date.now() - t < ms) { try { last = await fn(); if (last) return last; } catch (e) { last = e.message; } await wait(250); } throw new Error('No pasó: ' + what + ' (último valor: ' + JSON.stringify(last) + ')'); };
const PORT = 9333; const results = [];
const step = async (name, fn) => { const t = Date.now(); try { await fn(); results.push([true, name]); console.log('  ✓', name, `(${((Date.now() - t) / 1000).toFixed(1)} s)`); } catch (e) { results.push([false, name]); console.log('  ✗', name, '\n     ', e.message); } };

const getJson = (u) => new Promise((r, j) => http.get(u, (res) => { let d = ''; res.on('data', x => d += x); res.on('end', () => { try { r(JSON.parse(d)); } catch (e) { j(e); } }); }).on('error', j));
async function page(file) {
  const t = await until('ventana ' + file, async () => (await getJson(`http://127.0.0.1:${PORT}/json`)).find(x => x.type === 'page' && x.url.includes(file)), 30000);
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r, j) => { ws.on('open', r); ws.on('error', j); });
  let id = 0; const waitFor = {}; const errors = [];
  ws.on('message', (b) => { const m = JSON.parse(b); if (m.id && waitFor[m.id]) { waitFor[m.id](m); delete waitFor[m.id]; } if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text); });
  const send = (method, params = {}) => new Promise(r => { const i = ++id; waitFor[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Runtime.enable');
  return { errors, eval: async (code) => { const m = await send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true }); if (m.result.exceptionDetails) throw new Error(m.result.exceptionDetails.exception ? m.result.exceptionDetails.exception.description : 'error'); return m.result.result.value; },
    shot: async (name) => { const out = process.env.TEST_CAPTURAS; if (!out) return; fs.mkdirSync(out, { recursive: true }); const m = await send('Page.captureScreenshot', { format: 'png' }); if (m.result) fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(m.result.data, 'base64')); }, close: () => ws.close() };
}

(async () => {
  const root = path.join(__dirname, '..'); const lol = await fake.start();
  const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'soporte-lol-prueba-'));
  if (process.env.SOPORTE_LOL_DDRAGON) fs.cpSync(process.env.SOPORTE_LOL_DDRAGON, path.join(ud, 'ddragon'), { recursive: true });
  fs.writeFileSync(path.join(ud, 'soporte-lol-data.json'), JSON.stringify({ settings: { leaguePath: lol.dir, goals: { on: true }, proStats: false, autoCheckUpdates: false, welcomed: true, voice: { on: false } }, history: {} }));
  const data = () => { try { return JSON.parse(fs.readFileSync(path.join(ud, 'soporte-lol-data.json'), 'utf8')); } catch { return {}; } };
  const logTxt = () => { try { return fs.readFileSync(path.join(ud, 'soporte-lol.log'), 'utf8'); } catch { return ''; } };
  const env = { ...process.env, SOPORTE_LOL_USERDATA: ud }; delete env.ELECTRON_RUN_AS_NODE;
  const app = spawn(require('electron'), [root, '--no-sandbox', '--remote-debugging-port=' + PORT], { env, stdio: 'ignore' });
  let main; let ov;
  try {
    console.log('Simulación de partida');
    main = await page('index.html');
    await step('Se conecta al cliente', () => until('conexión', () => main.eval('!!(st.lcu && st.lcu.connected)')));

    const G = 9001;
    await step('El draft sigue vivo tras un baneo vacío', async () => {
      lol.phase('ChampSelect'); lol.champSelect(lol.session({ gameId: G, bans: [122, -1, 0], picks: { 1: 64 } }));
      await until('aliado visto', () => main.eval('!!(st.champSelect && st.champSelect.myTeam[1].champion)'));
      assert.strictEqual(await main.eval('st.champSelect.bans.my.concat(st.champSelect.bans.their).every(Boolean)'), true);
      lol.champSelect(lol.session({ gameId: G, bans: [122, -1, 0], picks: { 0: 58, 1: 64 }, foes: [122], meLocked: true }));
      const t = Date.now(); await until('pick rival en vivo', () => main.eval('(st.champSelect.theirTeam[0].champion||{}).id === "Darius" && st.champSelect.myChampion.id === "Renekton"'), 4000);
      assert.ok(Date.now() - t < 2000, 'tardó ' + (Date.now() - t) + ' ms'); await main.shot('1-draft');
    });
    await step('Pone objetivo y build contra el rival', async () => {
      await until('objetivo', () => main.eval('!!(st.champSelect && st.champSelect.goal)'));
      const o = await main.eval(`call('build:options', { champ: 'Renekton', role: 'TOP', enemies: ['Darius'], vs: 'Darius' }).then(l => l.map(x => x.build.core.length))`); assert.ok(o.length >= 3 && o.every(n => n === 6), 'opciones: ' + o);
    });
    await step('Pantalla de carga: 10 jugadores con rango', async () => {
      lol.st.session = null; lol.flow(G); lol.live(0); lol.phase('GameStart'); await wait(300); lol.phase('InProgress');
      await until('10 rangos', () => main.eval('!!(st.scout && [...st.scout.allies, ...st.scout.enemies].filter(p => p.rank).length === 10)'));
      const c = await page('loading.html'); await until('tarjetas', () => c.eval('document.querySelectorAll(".ld-card").length === 10')); await c.shot('2-carga');
      assert.ok(await main.eval('st.scout.enemies.find(p => p.champion.id === "Darius").position === "TOP"'), 'el rival no quedó en top'); assert.deepStrictEqual(c.errors, []); c.close();
      const list = Object.entries(lol.st.hits).filter(([u]) => /products\/lol\/puuid-[1-9]/.test(u)); assert.ok(list.length <= 9 && list.every(([, n]) => n === 1), 'pide el historial más de una vez por jugador');
    });
    await step('Empieza el reloj: timers de primera aparición', async () => {
      lol.live(30, { gold: 1200, cs: 5 });
      const t = await until('timers', async () => { const l = await main.eval('(st.timers||[]).map(t => [t.label, Math.round((t.endsAt - Date.now()) / 1000)])'); return l.length >= 4 && l; });
      const by = Object.fromEntries(t); for (const [k, v] of [['Dragón', 270], ['Larvas del Vacío', 450], ['Heraldo', 870], ['Barón Nashor', 1170]]) assert.ok(Math.abs(by[k] - v) < 12, k + ': ' + by[k]);
      assert.ok(!t.some(x => /Atakhan/.test(x[0])));
    });
    await step('Overlay: normal y mini, sin errores', async () => {
      await main.eval('call("overlay:toggle", true).then(() => true)'); ov = await page('overlay.html'); await until('partida en overlay', () => ov.eval('!!(O.live && O.build)')); await wait(800); await ov.shot('3-overlay'); assert.ok(await ov.eval('document.body.innerText.length > 40')); assert.deepStrictEqual(ov.errors, []);
      assert.ok(!(await ov.eval('document.body.innerText')).match(/undefined|NaN|\[object/));
      await main.eval(`call('settings:set', { overlayLayout: { ...(st.settings.overlayLayout || {}), mini: true } }).then(() => true)`); await until('modo mini', () => ov.eval('document.body.classList.contains("mini") && !!document.querySelector(".mk-main b")')); await wait(700);
      const fit = await ov.eval('[innerHeight, document.querySelector(".panel").scrollHeight]'); assert.ok(fit[0] >= fit[1] - 2 && fit[0] < 260, 'alto de la ventana mini: ' + fit); await ov.shot('3-mini');
    });
    await step('Muere un dragón: cuenta su reaparición', async () => {
      lol.live(400, { gold: 1200, cs: 40, events: [{ EventID: 1, EventName: 'DragonKill', EventTime: 390, DragonType: 'Fire', KillerName: 'Jugador1' }] });
      await until('timer de dragón', () => main.eval('(st.timers||[]).filter(t => t.label === "Dragón").length === 1 && (() => { const s = (st.timers.find(t => t.label === "Dragón").endsAt - Date.now()) / 1000; return s > 270 && s < 292; })()'));
    });
    await step('Termina y busca otra: no se pierde partida ni objetivo', async () => {
      lol.noLive(); lol.phase('WaitingForStats'); await wait(600); lol.phase('EndOfGame'); await wait(600); lol.phase('Lobby'); await wait(400); lol.phase('Matchmaking'); await wait(4000);
      assert.ok(data().pending && data().pending[G], 'la partida no quedó anotada'); assert.ok(data().pending[G].goal, 'el objetivo se borró');
      lol.st.games[G] = lol.makeGame(G, { win: false });      // hasta ahora la entrega el cliente
      await until('guardada', () => data().history && data().history[G], 30000);
      const h = data().history[G]; assert.strictEqual(h.role, 'TOP'); assert.strictEqual(String(h.laneOpponent), '122'); assert.strictEqual(h.win, false); assert.strictEqual((h.allies || []).length, 4);
      await until('objetivo evaluado', () => (data().goalHist || []).length === 1); assert.ok(!(data().pending || {})[G]);
    });
    await step('Sale el resumen con nota sugerida', async () => {
      await until('resumen', () => main.eval('!!document.querySelector("#pgClose")')); assert.ok(await main.eval('!!document.querySelector("#pgNoteSave")'), 'sin nota sugerida'); await wait(500); await main.shot('4-resumen');
      await main.eval('document.querySelector("#pgNoteSave").click()'); await until('nota guardada', () => (data().matchupNotes || data().mnotes || []).length >= 1); await main.eval('document.querySelector("#pgClose").click()');
    });
    await step('Todo quedó guardado en disco', async () => { assert.ok(!/No se pudo guardar/.test(logTxt()), 'hubo errores al guardar'); });
    await step('Una partida de práctica no se anota', async () => { lol.flow(9002, 3140); lol.phase('InProgress'); await until('scout', () => /Analizando jugadores de la partida 9002/.test(logTxt())); assert.ok(!(data().pending || {})[9002]); lol.phase('None'); });
    await step('El cliente se cierra y vuelve a abrir', async () => {
      const pass = lol.st.pass; lol.st.pass = 'otra'; await until('desconectado', () => main.eval('!st.lcu.connected')); lol.st.pass = pass; await until('reconectado', () => main.eval('st.lcu.connected'), 30000);
    });
    await step('Todas las pestañas abren sin errores', async () => {
      for (const t of ['inicio', 'draft', 'builds', 'guias', 'perfil', 'jugadores', 'ajustes']) { await main.eval(`go('${t}'); true`); await wait(900); assert.ok(!/undefined|NaN|\[object/.test(await main.eval('document.querySelector("main").innerText')), 'texto roto en ' + t); }
      assert.deepStrictEqual(main.errors, []);
    });
    await step('El diagnóstico no lleva datos personales', async () => { const t = await main.eval('call("diag:copy")'); const s = JSON.stringify(t); assert.ok(!/puuid-yo|Prueba#LAN/.test(s), 'lleva datos personales'); });
  } catch (e) { console.log('  ✗ La simulación se detuvo:', e.message); results.push([false, 'simulación']); }
  finally {
    if (process.env.TEST_CAPTURAS) fs.writeFileSync(path.join(process.env.TEST_CAPTURAS, 'registro.log'), logTxt());
    app.kill(); await wait(800); lol.close(); try { fs.rmSync(ud, { recursive: true, force: true }); } catch { /* en uso */ }
  }
  const bad = results.filter(r => !r[0]).length; console.log(bad ? `\n${bad} de ${results.length} fallaron` : `\nTodo bien: ${results.length} de ${results.length}`); process.exit(bad ? 1 : 0);
})();

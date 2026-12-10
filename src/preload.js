// Puente seguro entre la interfaz y el proceso principal
const { contextBridge, ipcRenderer } = require('electron');

const listeners = {};
let live = null;   // última partida en vivo completa (llega por partes desde el proceso principal)
ipcRenderer.on('evt', (_e, name, payload) => {
  if (name === 'liveGame') live = payload;
  else if (name === 'liveGame:patch') {
    if (!live) return;
    const next = { ...live, ...payload.set }; for (const k of payload.del || []) delete next[k];
    live = next; name = 'liveGame'; payload = next;
  }
  (listeners[name] || []).forEach(fn => { try { fn(payload); } catch (err) { console.error('[evento ' + name + '] ' + (err && err.stack ? err.stack.split('\n').slice(0, 4).join(' | ') : err)); } }); });

contextBridge.exposeInMainWorld('lol', {
  invoke: (channel, ...args) => ipcRenderer.invoke(channel, ...args),
  on: (name, fn) => { (listeners[name] = listeners[name] || []).push(fn); }
});

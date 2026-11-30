// Puente seguro entre la interfaz y el proceso principal
const { contextBridge, ipcRenderer } = require('electron');

const listeners = {};
ipcRenderer.on('evt', (_e, name, payload) => { (listeners[name] || []).forEach(fn => { try { fn(payload); } catch (err) { console.error(err); } }); });

contextBridge.exposeInMainWorld('lol', {
  invoke: (channel, ...args) => ipcRenderer.invoke(channel, ...args),
  on: (name, fn) => { (listeners[name] = listeners[name] || []).push(fn); }
});

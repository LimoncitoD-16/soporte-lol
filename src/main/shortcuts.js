// Atajos globales (funcionan aunque LoL tenga el foco) y aviso de choques con teclas de LoL.
const { globalShortcut } = require('electron');

// Teclas por defecto de League of Legends (aprox., configuración estándar)
const LOL_KEYS = [
  ['Q', 'Habilidad Q'], ['W', 'Habilidad W'], ['E', 'Habilidad E'], ['R', 'Definitiva (R)'],
  ['D', 'Hechizo de invocador 1'], ['F', 'Hechizo de invocador 2'], ['B', 'Regresar a base'], ['P', 'Tienda'],
  ['Y', 'Fijar cámara'], ['Space', 'Centrar cámara'], ['Tab', 'Marcador'], ['C', 'Estadísticas'], ['O', 'Marcador / opciones'],
  ['1', 'Ítem 1'], ['2', 'Ítem 2'], ['3', 'Ítem 3'], ['4', 'Baratija'], ['5', 'Ítem 5'], ['6', 'Ítem 6'], ['7', 'Ítem 7'],
  ['F1', 'Cámara propia'], ['F2', 'Cámara aliado 1'], ['F3', 'Cámara aliado 2'], ['F4', 'Cámara aliado 3'], ['F5', 'Cámara aliado 4'],
  ['Enter', 'Chat'], ['Escape', 'Menú'], ['A', 'Ataque-movimiento'], ['S', 'Detenerse'], ['H', 'Mantener posición'], ['G', 'Señal'], ['V', 'Señal de visión'], ['L', 'Bloquear cámara (algunas configs)'], ['X', 'Ping ' ], ['T', 'Emotes (cambiar)'], ['Z', 'Ping']
];
const LOL_COMBOS = [
  ['Control+Q', 'Subir nivel Q'], ['Control+W', 'Subir nivel W'], ['Control+E', 'Subir nivel E'], ['Control+R', 'Subir nivel R'],
  ['Control+F', 'Mostrar FPS/ping'], ['Control+1', 'Broma'], ['Control+2', 'Provocación'], ['Control+3', 'Baile'], ['Control+4', 'Risa'], ['Control+5', 'Mostrar maestría'],
  ['Control+Shift+I', 'Ocultar interfaz'], ['Shift+Enter', 'Chat a todos'], ['Alt+Q', 'Autolanzamiento Q'], ['Alt+W', 'Autolanzamiento W'], ['Alt+E', 'Autolanzamiento E'], ['Alt+R', 'Autolanzamiento R'],
  ['Shift+Q', 'Lanzamiento rápido Q'], ['Shift+W', 'Lanzamiento rápido W'], ['Shift+E', 'Lanzamiento rápido E'], ['Shift+R', 'Lanzamiento rápido R'],
  ['Control+Shift+Q', 'Lanzamiento con indicador'], ['Control+Shift+W', 'Lanzamiento con indicador'], ['Control+Shift+E', 'Lanzamiento con indicador'], ['Control+Shift+R', 'Lanzamiento con indicador']
];

// Combinaciones del sistema que NO deben usarse como atajo global: romperían copiar, pegar, etc. en todo Windows.
const SYSTEM_COMBOS = {
  'Control+C': 'copiar', 'Control+V': 'pegar', 'Control+X': 'cortar', 'Control+Z': 'deshacer', 'Control+Y': 'rehacer',
  'Control+A': 'seleccionar todo', 'Control+S': 'guardar', 'Control+P': 'imprimir', 'Control+F': 'buscar (y FPS en LoL)',
  'Control+N': 'nueva ventana', 'Control+W': 'cerrar pestaña', 'Control+T': 'nueva pestaña', 'Control+O': 'abrir',
  'Control+Tab': 'cambiar de pestaña', 'Alt+Tab': 'cambiar de ventana', 'Alt+F4': 'cerrar ventana', 'Alt+Escape': 'cambiar de ventana',
  'Control+Escape': 'menú Inicio', 'Alt+Space': 'menú de la ventana', 'Control+Alt+Delete': 'pantalla de seguridad',
  'Control+Shift+Escape': 'Administrador de tareas', 'Alt+Enter': 'pantalla completa', 'Control+Space': 'cambiar idioma del teclado', 'Alt+Shift': 'cambiar idioma del teclado'
};
function systemConflict(acc) { const n = normalize(acc); return SYSTEM_COMBOS[n] || (n.split('+').includes('Super') ? 'teclas de Windows' : null); }

function normalize(acc) {
  return (acc || '').split('+').map(p => p.trim()).map(p => ({ Ctrl: 'Control', CommandOrControl: 'Control', CmdOrCtrl: 'Control', Esc: 'Escape', Return: 'Enter' }[p] || p)).sort((a, b) => order(a) - order(b) || a.localeCompare(b)).join('+');
}
function order(p) { return { Control: 0, Alt: 1, Shift: 2, Super: 3 }[p] ?? 9; }

function checkConflict(acc) {
  const n = normalize(acc);
  const parts = n.split('+');
  const mods = parts.filter(p => ['Control', 'Alt', 'Shift', 'Super'].includes(p));
  const key = parts.filter(p => !mods.includes(p)).join('+');
  const warnings = [];
  if (!key) return { ok: false, warnings: ['Falta una tecla principal (no solo modificadores).'] };
  const sys = systemConflict(n);
  if (sys) return { ok: false, warnings: [n.replace('Control', 'Ctrl') + ' es de Windows (' + sys + '). Si la usara la app, dejaría de funcionar en todo tu PC. Prueba con Alt+Shift+una letra, por ejemplo Alt+Shift+L.'] };
  const combo = LOL_COMBOS.find(([c]) => normalize(c) === n);
  if (combo) warnings.push('Choca con LoL: ' + combo[0].replace('Control', 'Ctrl') + ' = ' + combo[1] + '.');
  if (!mods.length) {
    const k = LOL_KEYS.find(([c]) => c.toUpperCase() === key.toUpperCase());
    warnings.push(k ? 'Choca con LoL: la tecla ' + key + ' = ' + k[1] + '. Usa una combinación con Ctrl/Alt/Shift.' : 'Sin modificadores podrías activarla sin querer mientras juegas. Recomendado: Ctrl+Shift+tecla.');
  } else if (mods.length === 1 && mods[0] === 'Shift' && /^[QWERDF]$/i.test(key)) {
    warnings.push('Shift+' + key + ' se usa en LoL para lanzamiento rápido.');
  }
  return { ok: true, warnings, normalized: n };
}

let handlers = {};
let current = {};
function registerAll(map, h) {
  handlers = h || handlers;
  globalShortcut.unregisterAll();
  const result = {};
  for (const [name, acc] of Object.entries(map)) {
    let ok = false;
    try { ok = globalShortcut.register(acc, () => handlers[name] && handlers[name]()); } catch { ok = false; }
    result[name] = { accelerator: acc, ok, error: ok ? null : 'No se pudo registrar (otra app ya la usa o no es válida).' };
  }
  current = result;
  return result;
}
function status() { return current; }

module.exports = { registerAll, checkConflict, status, normalize, systemConflict };

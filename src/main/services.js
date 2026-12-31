// Lógica central: une Data Dragon, el cliente local (LCU), la partida en vivo y la API opcional de Riot.
// Está dividida por temas en la carpeta svc/ (cliente, partida, builds, draft, historial, jugadores, entrenador, extras).
const core = require('./svc/core');
const R = require('./svc/registro');
const mods = ['cliente', 'partida', 'builds', 'draft', 'historial', 'jugadores', 'entrenador', 'extras', 'pendientes', 'analisis'].map(m => require('./svc/' + m));
Object.assign(R, core, ...mods);
const { S, onEmit, dd } = core;
const { META, addTimer, backfillRivals, buildFor, buildOptions, champGuide, champSelectHover, champStats, clearTimers, currentOpponent, draftSuggest, goalsInfo, idealPool, importItems, importRunes, importSpells, laneFor, liveTeams, lookupPlayer, lpSummary, matchupNotes, muteTiltToday, myProfile, newGoal, pinOverlayBuild, pollLcu, pollLive, postGameSummary, proBuildFor, progress, randomRoll, recordHistory, refreshActiveNotes, removeTimer, rivalHistory, saveMatchupNotes, setAutoImport, setOverlayBuild, setSpells, snapshotLP, speak, styleBuild, timelineFor } = R;
const { A, champById, loadMeta, metaPath, styles } = core;

module.exports = {
  buildOptions, pinOverlayBuild, backfillRivals, rivalHistory, currentOpponent, clockRunning: () => !!S._clockFor,
  goalsInfo, newGoal, idealPool, laneFor, getLane: () => S.lane || null,
  setAutoImport, champStats, champGuide, recordHistory, progress, postGameSummary, matchupNotes, saveMatchupNotes, refreshActiveNotes, styleBuild, randomRoll, importRunes, importSpells, importItems, STYLE_LIST: styles.STYLE_LIST,
  S, onEmit, pollLcu, pollLive, champSelectHover, setSpells, proBuildFor, metaStatus: () => META.status(), metaRefresh: () => { META.refresh(true); return META.status(); }, lpSummary, snapshotLP, timelineFor, muteTiltToday, speak, addTimer, removeTimer, clearTimers, buildFor, setOverlayBuild, draftSuggest,
  champById, myProfile, lookupPlayer, liveTeams, loadMeta, metaPath, analysis: A, processPending: R.processPending, buildResults: R.buildResults, weekly: R.weekly, duos: R.duos, diagnostic: R.diagnostic, sortByRole: R.sortByRole, recoverFromLog: R.recoverFromLog
};


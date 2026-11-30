// Utilidades compartidas por la ventana principal y el overlay
(function () {
  const CDN = 'https://ddragon.leagueoflegends.com';
  const U = {
    dd: null,
    champImg: (file) => U.dd && file ? `${CDN}/cdn/${U.dd.version}/img/champion/${file}` : '',
    itemImg: (file) => U.dd && file ? `${CDN}/cdn/${U.dd.version}/img/item/${file}` : '',
    itemImgById: (id) => { const it = U.dd && U.dd.items[String(id)]; return it ? U.itemImg(it.image) : ''; },
    spellImg: (file) => U.dd && file ? `${CDN}/cdn/${U.dd.version}/img/spell/${file}` : '',
    passiveImg: (file) => U.dd && file ? `${CDN}/cdn/${U.dd.version}/img/passive/${file}` : '',
    runeImg: (icon) => icon ? `${CDN}/cdn/img/${icon}` : '',
    profileImg: (id) => U.dd && id != null ? `${CDN}/cdn/${U.dd.version}/img/profileicon/${id}.png` : '',
    splash: (id, n = 0) => `${CDN}/cdn/img/champion/splash/${id}_${n}.jpg`,
    loadingArt: (id, n = 0) => `${CDN}/cdn/img/champion/loading/${id}_${n}.jpg`,
    esc: (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    fmtTime: (sec) => { sec = Math.max(0, Math.round(sec)); const m = Math.floor(sec / 60); const s = sec % 60; return m + ':' + String(s).padStart(2, '0'); },
    ago: (ts) => { const d = (Date.now() - ts) / 1000; if (d < 3600) return Math.max(1, Math.round(d / 60)) + ' min'; if (d < 86400) return Math.round(d / 3600) + ' h'; return Math.round(d / 86400) + ' d'; },
    $: (sel, root = document) => root.querySelector(sel),
    $$: (sel, root = document) => [...root.querySelectorAll(sel)],
    call: async (ch, ...args) => { const r = await window.lol.invoke(ch, ...args); if (!r.ok) { const e = new Error(r.error); e.status = r.status; e.noKey = r.noKey; throw e; } return r.data; },
    ROLE_NAMES: { TOP: 'Top', JUNGLE: 'Jungla', MIDDLE: 'Mid', BOTTOM: 'ADC', UTILITY: 'Support' },
    TIER_ES: { IRON: 'Hierro', BRONZE: 'Bronce', SILVER: 'Plata', GOLD: 'Oro', PLATINUM: 'Platino', EMERALD: 'Esmeralda', DIAMOND: 'Diamante', MASTER: 'Maestro', GRANDMASTER: 'Gran Maestro', CHALLENGER: 'Retador' },
    TIER_COLOR: { IRON: '#6b6b6b', BRONZE: '#a0694a', SILVER: '#a8b6c4', GOLD: '#e3b24f', PLATINUM: '#2fb9a3', EMERALD: '#1fb35b', DIAMOND: '#6c8cff', MASTER: '#b45ee6', GRANDMASTER: '#e5484d', CHALLENGER: '#f4d27a' }
  };

  // Sonido (generado, sin archivos)
  let ctx = null;
  U.beep = (kind = 'done', volume = 0.5) => {
    try {
      ctx = ctx || new AudioContext();
      const seq = kind === 'tick' ? [[1200 + Math.random() * 400, 0.03]] : kind === 'soon' ? [[660, 0.12]] : [[784, 0.14], [988, 0.14], [1318, 0.22]];
      let t = ctx.currentTime;
      for (const [f, d] of seq) {
        const o = ctx.createOscillator(); const g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25 * volume, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + d + 0.02); t += d * 0.9;
      }
    } catch { /* sin audio */ }
  };

  // Iconos SVG en línea
  const P = {
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    draft: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>',
    build: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18v3h3l6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c1-3.5 3.8-5.5 7-5.5s6 2 7 5.5"/><circle cx="17" cy="9" r="2.8"/><path d="M16 14.6c2.8.2 4.9 2 5.8 5"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    warn: '<path d="M12 3l10 18H2zM12 10v5M12 18v.5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    check: '<path d="M4 12l5 5L20 6"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    mouse: '<rect x="6" y="3" width="12" height="18" rx="6"/><path d="M12 7v4"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    send: '<path d="M3 11l18-8-8 18-2-8z"/>',
    live: '<circle cx="12" cy="12" r="3"/><path d="M6.3 6.3a8 8 0 0 0 0 11.4M17.7 6.3a8 8 0 0 1 0 11.4M3.5 3.5a12 12 0 0 0 0 17M20.5 3.5a12 12 0 0 1 0 17"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    sword: '<path d="M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2"/>',
    book: '<path d="M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4zM20 4h-6a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h7z"/>',
    play: '<polygon points="6 4 20 12 6 20 6 4"/>',
    dice: '<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1.3" fill="currentColor"/><circle cx="16" cy="8" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="8" cy="16" r="1.3" fill="currentColor"/><circle cx="16" cy="16" r="1.3" fill="currentColor"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
    spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>'
  };
  U.svg = (name, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${extra}>${P[name] || ''}</svg>`;
  U.ROLE_ICON = {
    TOP: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 3h13l-4 4H7v5l-4 4z" opacity=".95"/><path d="M10 10h4v4h-4z" opacity=".5"/><path d="M21 21H8l4-4h5v-5l4-4z" opacity=".35"/></svg>',
    JUNGLE: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 2c2 4 3 7 3 11-1.5-1.5-3.5-2.5-5-3 1.5 3 3 6 3.5 10C9 17 11 14 12 11c1 3 3 6 4.5 9 .5-4 2-7 3.5-10-1.5.5-3.5 1.5-5 3 0-4 1-7 3-11-3 2-5 5-6 8-1-3-3-6-6-8z"/></svg>',
    MIDDLE: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17 3h4v4L7 21H3v-4z"/><path d="M3 3h9l-4 4H7v1l-4 4zM21 21h-9l4-4h1v-1l4-4z" opacity=".35"/></svg>',
    BOTTOM: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M21 21H8l4-4h5v-5l4-4z" opacity=".95"/><path d="M10 10h4v4h-4z" opacity=".5"/><path d="M3 3h13l-4 4H7v5l-4 4z" opacity=".35"/></svg>',
    UTILITY: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 4h6l-1 3h-4zM12 8l3 2-1 9-2 2-2-2-1-9z"/><path d="M2 8h6l2 2-4 2zM22 8h-6l-2 2 4 2z" opacity=".6"/></svg>'
  };

  U.toast = (msg, kind = '') => {
    let w = document.querySelector('.toast-wrap');
    if (!w) { w = document.createElement('div'); w.className = 'toast-wrap'; document.body.appendChild(w); }
    const t = document.createElement('div'); t.className = 'toast ' + kind; t.innerHTML = msg; w.appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 320); }, kind === 'err' ? 6500 : 3800);
  };

  // Partículas doradas flotantes
  U.particles = (canvas, count = 46) => {
    const c = canvas.getContext('2d'); let W, H; const ps = [];
    const resize = () => { W = canvas.width = innerWidth * devicePixelRatio; H = canvas.height = innerHeight * devicePixelRatio; canvas.style.width = innerWidth + 'px'; canvas.style.height = innerHeight + 'px'; };
    resize(); addEventListener('resize', resize);
    for (let i = 0; i < count; i++) ps.push({ x: Math.random(), y: Math.random(), r: Math.random() * 1.8 + 0.4, s: Math.random() * 0.00025 + 0.00008, a: Math.random() * Math.PI * 2, tw: Math.random() * 0.02 + 0.005 });
    let last = 0;
    const tick = (ts) => {
      if (document.hidden || document.body.classList.contains('perf')) { if (!c._cleared) { c.clearRect(0, 0, W, H); c._cleared = true; } setTimeout(() => requestAnimationFrame(tick), 500); return; }
      c._cleared = false;
      if (ts - last < 33) { requestAnimationFrame(tick); return; } // ~30 fps, ligero
      last = ts;
      c.clearRect(0, 0, W, H);
      for (const p of ps) {
        p.y -= p.s; p.a += p.tw; p.x += Math.sin(p.a) * 0.0002;
        if (p.y < -0.02) { p.y = 1.02; p.x = Math.random(); }
        const alpha = 0.35 + Math.sin(p.a) * 0.3;
        const x = p.x * W; const y = p.y * H; const r = p.r * devicePixelRatio;
        const g = c.createRadialGradient(x, y, 0, x, y, r * 4);
        g.addColorStop(0, `rgba(240,214,138,${alpha})`); g.addColorStop(1, 'rgba(240,214,138,0)');
        c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 4, 0, Math.PI * 2); c.fill();
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  window.U = U;
})();

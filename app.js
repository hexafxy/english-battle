/* English Battle: logika game (live room, 10 level, skor, rank) */
(function () {
  'use strict';

  const LEVELS = window.EB_LEVELS || [];
  const BANK = window.EB_BANK || {};
  const LV_BY_TYPE = {};
  LEVELS.forEach(L => { LV_BY_TYPE[L.type] = L; });

  const app = document.getElementById('app');
  const bannerEl = document.getElementById('banner');
  const toastEl = document.getElementById('toast');

  const params = new URLSearchParams(location.search);
  const SPEED = Math.min(1, Math.max(0.05, parseFloat(params.get('speed')) || 1)); // hanya untuk uji coba
  const INTRO_MS = 4500, LEVEL_END_MS = 9000, MAX_PLAYERS = 60;

  /* ================= Utils ================= */
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rand = n => Math.floor(Math.random() * n);
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const uid = (n = 10) => { const c = 'abcdefghijkmnpqrstuvwxyz23456789'; let s = ''; for (let i = 0; i < n; i++) s += c[rand(c.length)]; return s; };
  const fmt = n => Math.round(n || 0).toLocaleString('id-ID');
  const norm = s => String(s || '').toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();
  const noop = () => {};
  const logErr = e => console.error('[EB]', e);
  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const genCode = () => Array.from({ length: 5 }, () => CODE_CHARS[rand(CODE_CHARS.length)]).join('');
  const AV_COLORS = ['#3A5BA0', '#2B7F6F', '#B04A33', '#7347A0', '#8F6410', '#1E6F8F', '#9C3766', '#4B7330', '#5A4FCF', '#A34E1A'];
  const avColor = name => { let h = 0; for (const ch of String(name)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return AV_COLORS[h % AV_COLORS.length]; };
  const initials = name => { const p = String(name).trim().split(/\s+/); return ((p[0] || '')[0] + ((p[1] || '')[0] || (p[0] || '')[1] || '')).toUpperCase(); };
  const avatar = (name, cls = '') => `<span class="av ${cls}" style="background:${avColor(name)}" aria-hidden="true">${esc(initials(name))}</span>`;
  const blankify = s => esc(s).replace(/_{3,}/g, '<span class="blank" aria-label="titik-titik"></span>');
  const withTimeout = (p, ms, msg) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(msg || 'timeout')), ms))]);
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* abaikan */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* abaikan */ } }
  };

  // Sesi room: per tab di Mode Demo (supaya tiap tab = pemain berbeda), permanen di mode online
  const sess = {
    area() { try { return S.net && S.net.mode === 'demo' ? sessionStorage : localStorage; } catch (e) { return null; } },
    get() { try { return JSON.parse(this.area().getItem('eb_session')); } catch (e) { return null; } },
    set(v) { try { this.area().setItem('eb_session', JSON.stringify(v)); } catch (e) { /* abaikan */ } },
    del() { try { this.area().removeItem('eb_session'); } catch (e) { /* abaikan */ } }
  };

  let toastTimer = 0;
  function toast(msg, ms = 2600) {
    toastEl.textContent = msg; toastEl.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastEl.hidden = true; }, ms);
  }
  function setBanner(html, cls) {
    if (!html) { bannerEl.hidden = true; return; }
    bannerEl.innerHTML = html; bannerEl.className = 'banner ' + (cls || ''); bannerEl.hidden = false;
  }

  /* ================= Jaringan: Mode Demo (antar tab di perangkat yang sama) ================= */
  function DemoNet() {
    const KEY = 'eb_demo_db_v1';
    const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
    const save = t => { try { localStorage.setItem(KEY, JSON.stringify(t)); } catch (e) { logErr(e); } };
    const parts = p => String(p).split('/').filter(Boolean);
    const getAt = (t, p) => { let c = t; for (const k of parts(p)) { if (c == null || typeof c !== 'object') return null; c = c[k]; } return c === undefined ? null : c; };
    const setAt = (t, p, v) => {
      const ks = parts(p); let c = t;
      for (let i = 0; i < ks.length - 1; i++) { if (c[ks[i]] == null || typeof c[ks[i]] !== 'object') c[ks[i]] = {}; c = c[ks[i]]; }
      const last = ks[ks.length - 1];
      if (v === null || v === undefined) delete c[last]; else c[last] = JSON.parse(JSON.stringify(v));
    };
    const listeners = new Set();
    function notify() {
      const t = load();
      listeners.forEach(l => {
        const v = getAt(t, l.path); const s = JSON.stringify(v);
        if (s !== l.last) { l.last = s; try { l.cb(v == null ? null : JSON.parse(s)); } catch (e) { logErr(e); } }
      });
    }
    let bc = null;
    try { bc = new BroadcastChannel('eb_demo'); bc.onmessage = () => notify(); } catch (e) { /* tidak didukung */ }
    addEventListener('storage', e => { if (e.key === KEY) notify(); });
    function commit(fn) { const t = load(); fn(t); save(t); notify(); if (bc) bc.postMessage(1); }
    const offOnLeave = [];
    addEventListener('pagehide', () => {
      offOnLeave.forEach(p => commit(t => { if (getAt(t, p + '/name')) setAt(t, p + '/online', false); }));
    });
    // bersihkan room demo yang sudah lama
    commit(t => {
      const rooms = t.rooms || {}; const old = Date.now() - 12 * 3600e3;
      Object.keys(rooms).forEach(k => { if (!rooms[k] || !rooms[k].meta || rooms[k].meta.createdAt < old) delete rooms[k]; });
    });
    return {
      mode: 'demo',
      now: () => Date.now(),
      get: async p => { const v = getAt(load(), p); return v == null ? null : JSON.parse(JSON.stringify(v)); },
      set: async (p, v) => commit(t => setAt(t, p, v)),
      update: async (p, o) => commit(t => Object.keys(o).forEach(k => setAt(t, p + '/' + k, o[k]))),
      remove: async p => commit(t => setAt(t, p, null)),
      on: (p, cb) => { const l = { path: p, cb, last: undefined }; listeners.add(l); setTimeout(notify, 0); return () => listeners.delete(l); },
      presence: p => {
        commit(t => { if (getAt(t, p + '/name')) setAt(t, p + '/online', true); });
        offOnLeave.push(p);
        return () => { const i = offOnLeave.indexOf(p); if (i >= 0) offOnLeave.splice(i, 1); };
      }
    };
  }

  /* ================= Jaringan: Firebase Realtime Database ================= */
  async function FirebaseNet(cfg) {
    const V = '10.12.2', base = 'https://www.gstatic.com/firebasejs/' + V + '/';
    const [A, D] = await Promise.all([import(base + 'firebase-app.js'), import(base + 'firebase-database.js')]);
    const fapp = A.initializeApp(cfg);
    const db = D.getDatabase(fapp);
    const R = p => D.ref(db, p);
    const clean = v => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
    let offset = 0, connected = false, everConnected = false;
    const connCbs = new Set();
    D.onValue(R('.info/serverTimeOffset'), s => { offset = s.val() || 0; });
    D.onValue(R('.info/connected'), s => {
      connected = !!s.val();
      if (connected) { everConnected = true; setBanner(null); }
      else if (everConnected) setBanner('Koneksi terputus. Mencoba menyambung ulang…', 'warn');
      connCbs.forEach(f => f(connected));
    });
    return {
      mode: 'firebase',
      now: () => Date.now() + offset,
      get: async p => (await withTimeout(D.get(R(p)), 12000, 'Server tidak merespons. Cek koneksi internet.')).val(),
      set: (p, v) => withTimeout(D.set(R(p), clean(v)), 12000, 'Server tidak merespons. Cek koneksi internet.'),
      update: (p, o) => withTimeout(D.update(R(p), clean(o)), 12000, 'Server tidak merespons. Cek koneksi internet.'),
      remove: p => withTimeout(D.remove(R(p)), 12000, 'Server tidak merespons.'),
      on: (p, cb) => D.onValue(R(p), s => cb(s.val()), err => { logErr(err); toast('Akses room ditolak. Cek Rules Firebase.', 5000); }),
      presence: p => {
        const f = c => {
          if (!c) return;
          D.onDisconnect(R(p + '/online')).set(false)
            .then(() => D.get(R(p + '/name')))
            .then(s => { if (s.exists()) return D.set(R(p + '/online'), true); })
            .catch(logErr);
        };
        connCbs.add(f); if (connected) f(true);
        return () => { connCbs.delete(f); D.onDisconnect(R(p + '/online')).cancel().catch(noop); };
      }
    };
  }

  /* ================= State aplikasi ================= */
  const S = {
    net: null, code: null, pid: null, name: '', room: null, screen: '', gen: -1,
    answered: {}, unsub: null, unpresence: null, hostTimer: 0, uiTimer: 0,
    busySeq: -1, busyAt: 0, hostGoneSince: 0, keyHandler: null, wake: null, lockedIdx: -1
  };
  window.EB_DEBUG = S;

  const players = r => Object.entries((r && r.players) || {}).filter(([, p]) => p && p.name).map(([id, p]) => Object.assign({ id }, p));
  const ranked = r => players(r).sort((a, b) => (b.score || 0) - (a.score || 0) || (b.correct || 0) - (a.correct || 0) || (a.joinedAt || 0) - (b.joinedAt || 0));
  const me = () => (S.room && S.room.players && S.room.players[S.pid]) || {};
  const isHost = () => !!(S.room && S.room.meta && S.room.meta.hostId === S.pid);
  const newPlayer = (name, now) => ({ name, joinedAt: now, online: true, score: 0, streak: 0, best: 0, correct: 0, lastQ: -1, lastRes: '', lastPts: 0, lastPick: '' });

  /* ================= Pembuatan soal ================= */
  function normalize(type, it, lv) {
    const L = LV_BY_TYPE[type];
    const base = { t: type, lv, time: L.time };
    const mc = (extra, a, o) => { const opts = shuffle([a].concat(o)); return Object.assign({}, base, extra, { opts, ans: opts.indexOf(a) }); };
    switch (type) {
      case 'vocab': return mc({ word: it.w }, it.a, it.o);
      case 'emoji': return mc({ emoji: it.e, exp: it.exp || '' }, it.a, it.o);
      case 'synant': return mc({ word: it.w, kind: it.k }, it.a, it.o);
      case 'grammar': return mc({ text: it.s, exp: it.exp || '' }, it.a, it.o);
      case 'idiom': return mc({ text: it.s, ask: it.ask || '', exp: it.exp || '' }, it.a, it.o);
      case 'tf': return Object.assign({}, base, { text: it.s, opts: ['Benar', 'Salah'], ans: it.a ? 0 : 1, exp: it.exp || '' });
      case 'scramble': {
        const w = String(it.w).toUpperCase(); let tiles, g = 0;
        do { tiles = shuffle(w.split('')); } while (tiles.join('') === w && ++g < 20);
        return Object.assign({}, base, { tiles, ans: w, hint: it.h || '' });
      }
      case 'spelling': return Object.assign({}, base, { ans: it.w, alt: it.alt || [], hint: it.h || '', ex: it.ex || '' });
      case 'builder': {
        const m = String(it.s).trim().match(/^(.*?)([.?!]?)$/);
        const words = m[1].trim().split(/\s+/);
        if (words[0] !== 'I') words[0] = words[0].charAt(0).toLowerCase() + words[0].slice(1);
        let tiles, g = 0;
        do { tiles = shuffle(words); } while (tiles.join(' ') === words.join(' ') && ++g < 20);
        return Object.assign({}, base, { tiles, ans: words.join(' '), punct: m[2] || '', full: it.s, hint: it.h || '' });
      }
    }
    return null;
  }

  function buildGame(per) {
    const used = {}; Object.keys(BANK).forEach(k => { used[k] = new Set(); });
    const questions = [], levels = [];
    LEVELS.forEach((L, i) => {
      const lv = i + 1, start = questions.length;
      if (L.type !== 'mix') {
        const list = BANK[L.type] || [];
        shuffle(list.map((_, j) => j)).slice(0, per).forEach(j => { used[L.type].add(j); questions.push(normalize(L.type, list[j], lv)); });
      } else {
        const types = shuffle(Object.keys(BANK).filter(t => LV_BY_TYPE[t]));
        let k = 0, guard = 0;
        while (questions.length - start < per && guard++ < 400) {
          const t = types[k++ % types.length];
          const left = BANK[t].map((_, j) => j).filter(j => !used[t].has(j));
          if (!left.length) continue;
          const j = left[rand(left.length)]; used[t].add(j);
          questions.push(normalize(t, BANK[t][j], lv));
        }
      }
      levels.push({ lv, type: L.type, name: L.name, desc: L.desc, start, count: questions.length - start });
    });
    return { questions, levels };
  }

  const revealMs = q => Math.round(((q && q.exp) || (q && (q.t === 'builder' || q.t === 'spelling' || q.t === 'scramble')) ? 7000 : 5000) * SPEED);

  function estimateMinutes(per) {
    let s = 0;
    LEVELS.forEach(L => {
      const t = L.type === 'mix' ? 18 : L.time;
      s += per * (t * 0.6 + 6) + INTRO_MS / 1000 + LEVEL_END_MS / 1000;
    });
    return Math.max(1, Math.round(s / 60));
  }

  /* ================= Boot ================= */
  async function boot() {
    const cfg = window.FIREBASE_CONFIG || {};
    const hasKey = cfg.apiKey && String(cfg.apiKey).trim();
    const hasUrl = cfg.databaseURL && String(cfg.databaseURL).trim();
    if (hasKey && hasUrl) {
      try { S.net = await FirebaseNet(cfg); }
      catch (e) {
        logErr(e);
        S.net = DemoNet();
        setBanner('Gagal memuat Firebase (' + esc(e.message || e) + '). Sementara berjalan di <b>Mode Demo</b>.', 'warn');
      }
    } else {
      S.net = DemoNet();
      setBanner(hasKey && !hasUrl
        ? '<b>databaseURL</b> di config.js masih kosong. Buat Realtime Database dulu, lalu salin ulang config. Sementara berjalan di Mode Demo.'
        : '<b>Mode Demo:</b> main antar tab di perangkat ini. Isi config.js untuk main online.');
    }
    document.addEventListener('keydown', e => { if (S.keyHandler) S.keyHandler(e); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.code) requestWake(); });
    renderHome();
  }

  /* ================= Home ================= */
  function renderHome(errMsg) {
    stopRoom();
    S.screen = 'home'; S.keyHandler = null;
    app.classList.add('wide');
    const invite = (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    const savedName = store.get('eb_name') || '';
    const levelsHTML = LEVELS.map((L, i) => `
      <li><span class="n">${i + 1}</span><span class="nm">${esc(L.name)}<span class="d">${esc(L.desc)}</span></span><span class="t">${L.time ? L.time + ' dtk' : 'campuran'}</span></li>`).join('');
    app.innerHTML = `
      <div class="home">
        <section class="hero">
          <h1 class="title">English<br>Battle</h1>
          <p class="lead">Duel Business English bareng rekan kerja. Sepuluh level, satu room, satu juara.</p>
        </section>
        <section class="entry">
          <div id="resume"></div>
          ${invite ? `<p class="invite">Kamu diundang ke room <b>${esc(invite)}</b>. Isi username, lalu gabung.</p>` : ''}
          <div>
            <label for="name">Username</label>
            <input type="text" id="name" maxlength="16" autocomplete="nickname" spellcheck="false" placeholder="Nama yang tampil di papan rank" value="${esc(savedName)}">
          </div>
          ${invite ? `
            <button class="btn primary block" id="joinInvite">Gabung room ${esc(invite)}</button>
            <div class="or">atau</div>
            <button class="btn block" id="create">Buat room baru</button>
          ` : `
            <button class="btn primary block" id="create">Buat room baru</button>
            <div class="or">atau gabung ke room teman</div>
            <div class="join-row">
              <input type="text" id="code" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Kode room" aria-label="Kode room">
              <button class="btn" id="join">Gabung</button>
            </div>
          `}
          <p class="err" id="err" role="alert">${esc(errMsg || '')}</p>
        </section>
        <section class="levels" aria-labelledby="lvh">
          <h2 id="lvh">Urutan level</h2>
          <ol>${levelsHTML}</ol>
        </section>
      </div>`;

    const nameEl = $('#name');
    const getName = () => {
      const n = nameEl.value.replace(/\s+/g, ' ').trim();
      if (n.length < 2) { showErr('Username minimal 2 karakter.'); nameEl.focus(); return null; }
      if (!/^[\p{L}\p{N} ._-]+$/u.test(n)) { showErr('Username hanya boleh huruf, angka, spasi, titik, garis bawah, atau tanda hubung.'); nameEl.focus(); return null; }
      store.set('eb_name', n); return n;
    };
    const busy = (b) => $$('.entry .btn').forEach(x => { x.disabled = b; });
    const run = async fn => { showErr(''); busy(true); try { await fn(); } catch (e) { showErr(e.message || String(e)); busy(false); } };

    $('#create').onclick = () => { const n = getName(); if (n) run(() => createRoom(n)); };
    if (invite) {
      $('#joinInvite').onclick = () => { const n = getName(); if (n) run(() => joinRoom(invite, n)); };
      nameEl.onkeydown = e => { if (e.key === 'Enter') $('#joinInvite').click(); };
    } else {
      const codeEl = $('#code');
      codeEl.oninput = () => { codeEl.value = codeEl.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); };
      $('#join').onclick = () => {
        const n = getName(); if (!n) return;
        const c = codeEl.value.trim();
        if (c.length !== 5) { showErr('Kode room terdiri dari 5 karakter.'); codeEl.focus(); return; }
        run(() => joinRoom(c, n));
      };
      codeEl.onkeydown = e => { if (e.key === 'Enter') $('#join').click(); };
      nameEl.onkeydown = e => { if (e.key === 'Enter') { if (codeEl.value.length === 5) $('#join').click(); else $('#create').click(); } };
    }
    checkResume();
  }
  function showErr(m) { const el = $('#err'); if (el) el.textContent = m || ''; }

  async function checkResume() {
    const ss = sess.get();
    if (!ss || !ss.code) return;
    try {
      const p = await S.net.get(`rooms/${ss.code}/players/${ss.pid}`);
      const box = $('#resume');
      if (!box || S.screen !== 'home') return;
      if (p && p.name) {
        box.innerHTML = `<div class="resume"><span>Lanjutkan sebagai <b>${esc(p.name)}</b> di room <b>${esc(ss.code)}</b></span><button class="btn primary" id="resumeBtn">Lanjutkan</button></div>`;
        $('#resumeBtn').onclick = () => joinRoom(ss.code, p.name).catch(e => showErr(e.message));
      } else sess.del();
    } catch (e) { /* abaikan */ }
  }

  async function createRoom(name) {
    let code = genCode();
    for (let i = 0; i < 6; i++) {
      const exists = await S.net.get(`rooms/${code}/meta`);
      if (!exists) break;
      code = genCode();
    }
    const pid = uid(), now = S.net.now();
    try {
      await S.net.set(`rooms/${code}`, {
        meta: { hostId: pid, createdAt: now, perLevel: 5, gen: 0 },
        players: { [pid]: newPlayer(name, now) },
        state: { phase: 'lobby', seq: 0 }
      });
    } catch (e) { throw friendlyError(e); }
    enterRoom(code, pid, name);
  }

  async function joinRoom(code, name) {
    code = String(code).toUpperCase();
    let room;
    try { room = await S.net.get(`rooms/${code}`); } catch (e) { throw friendlyError(e); }
    if (!room || !room.meta) throw new Error(`Room ${code} tidak ditemukan. Cek lagi kodenya.`);
    const ss = sess.get();
    const list = Object.entries(room.players || {}).filter(([, p]) => p && p.name);
    let pid = null;
    const prevP = ss && ss.code === code && room.players ? room.players[ss.pid] : null;
    if (prevP && prevP.name && norm(prevP.name) === norm(name)) pid = ss.pid;
    if (!pid) {
      const same = list.find(([, p]) => p.name.toLowerCase() === name.toLowerCase());
      if (same) {
        if (same[1].online === false) pid = same[0]; // pemain yang sama masuk lagi dari perangkat lain
        else throw new Error('Username itu sudah dipakai di room ini. Coba nama lain.');
      }
    }
    if (!pid) {
      if (list.length >= MAX_PLAYERS) throw new Error('Room sudah penuh.');
      pid = uid();
      try { await S.net.set(`rooms/${code}/players/${pid}`, newPlayer(name, S.net.now())); } catch (e) { throw friendlyError(e); }
    }
    enterRoom(code, pid, (room.players && room.players[pid] && room.players[pid].name) || name);
  }

  function friendlyError(e) {
    const m = String((e && e.message) || e);
    if (/permission/i.test(m)) return new Error('Akses database ditolak. Pastikan Rules Firebase sudah diatur sesuai panduan.');
    return new Error(m);
  }

  function enterRoom(code, pid, name) {
    stopRoom();
    S.code = code; S.pid = pid; S.name = name; S.answered = {}; S.screen = ''; S.gen = -1;
    sess.set({ code, pid, name });
    try { history.replaceState(null, '', location.pathname + '?room=' + code + (SPEED < 1 ? '&speed=' + SPEED : '')); } catch (e) { /* abaikan */ }
    app.classList.remove('wide');
    app.innerHTML = '<p class="muted" style="padding:40px 0">Menyambung ke room…</p>';
    S.unpresence = S.net.presence(`rooms/${code}/players/${pid}`);
    S.unsub = S.net.on(`rooms/${code}`, onRoom);
    S.hostTimer = setInterval(hostTick, 250);
    S.uiTimer = setInterval(uiTick, 100);
    requestWake();
  }

  function stopRoom() {
    if (S.unsub) { try { S.unsub(); } catch (e) { /* abaikan */ } S.unsub = null; }
    if (S.unpresence) { try { S.unpresence(); } catch (e) { /* abaikan */ } S.unpresence = null; }
    clearInterval(S.hostTimer); clearInterval(S.uiTimer);
    S.room = null; S.keyHandler = null;
    if (S.wake) { S.wake.release().catch(noop); S.wake = null; }
    try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) { /* abaikan */ }
  }

  async function leaveRoom() {
    const r = S.room, code = S.code, pid = S.pid;
    const phase = r && r.state ? r.state.phase : 'lobby';
    if (S.unpresence) { try { S.unpresence(); } catch (e) { /* abaikan */ } S.unpresence = null; }
    try {
      if (phase === 'lobby' || phase === 'final') {
        const others = players(r).filter(p => p.id !== pid && p.online !== false);
        if (!others.length) await S.net.remove(`rooms/${code}`);
        else {
          const upd = { ['players/' + pid]: null };
          if (r.meta.hostId === pid) upd['meta/hostId'] = others.sort((a, b) => a.joinedAt - b.joinedAt)[0].id;
          await S.net.update(`rooms/${code}`, upd);
        }
      } else {
        await S.net.update(`rooms/${code}/players/${pid}`, { online: false });
      }
    } catch (e) { logErr(e); }
    sess.del();
    S.code = null;
    try { history.replaceState(null, '', location.pathname); } catch (e) { /* abaikan */ }
    params.delete('room');
    renderHome();
  }

  function kicked(msg) {
    sess.del();
    S.code = null;
    try { history.replaceState(null, '', location.pathname); } catch (e) { /* abaikan */ }
    params.delete('room');
    renderHome(msg);
  }

  async function requestWake() {
    try { if ('wakeLock' in navigator && !S.wake) { S.wake = await navigator.wakeLock.request('screen'); S.wake.addEventListener('release', () => { S.wake = null; }); } } catch (e) { /* abaikan */ }
  }

  /* ================= Sinkronisasi room ================= */
  function screenKey(r) {
    const st = r.state || { phase: 'lobby' }; const g = (r.meta && r.meta.gen) || 0;
    switch (st.phase) {
      case 'intro': return `${g}:intro:${st.level}`;
      case 'question': return `${g}:q:${st.idx}`;
      case 'reveal': return `${g}:r:${st.idx}`;
      case 'levelEnd': return `${g}:le:${st.level}:${isHost() ? 1 : 0}`;
      case 'final': return `${g}:final:${isHost() ? 1 : 0}`;
      default: return `${g}:lobby:${isHost() ? 1 : 0}`;
    }
  }

  function onRoom(room) {
    if (!S.code) return;
    if (!room || !room.meta) { kicked('Room sudah ditutup oleh host.'); return; }
    S.room = room;
    const p = room.players && room.players[S.pid];
    if (!p || !p.name) { kicked('Kamu sudah keluar dari room.'); return; }
    if (S.gen !== (room.meta.gen || 0)) { S.gen = room.meta.gen || 0; S.answered = {}; }
    const st = room.state || { phase: 'lobby' };
    if (S.busySeq >= 0 && (st.seq || 0) >= S.busySeq) S.busySeq = -1;
    const key = screenKey(room);
    if (key !== S.screen) { S.screen = key; mount(st, room); }
    else refresh(st, room);
  }

  function mount(st, r) {
    S.keyHandler = null;
    try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) { /* abaikan */ }
    switch (st.phase) {
      case 'intro': renderIntro(st, r); break;
      case 'question': renderQuestion(st, r); break;
      case 'reveal': renderReveal(st, r); break;
      case 'levelEnd': renderLevelEnd(st, r); break;
      case 'final': renderFinal(st, r); break;
      default: renderLobby(st, r);
    }
    window.scrollTo(0, 0);
  }

  function refresh(st, r) {
    switch (st.phase) {
      case 'lobby': fillLobby(r); break;
      case 'question': {
        const c = $('#ansCount'); if (c) c.textContent = answeredText(r, st.idx);
        const sc = $('#myScore'); if (sc) sc.textContent = fmt(me().score);
        break;
      }
      case 'reveal': fillReveal(st, r); break;
      case 'levelEnd': { const b = $('#board'); if (b) b.innerHTML = boardHTML(r, { prev: st.prev }); break; }
      case 'final': fillFinal(r); break;
    }
  }

  /* ================= Host: penggerak alur game ================= */
  function go(next, extra) {
    const seq = ((S.room.state && S.room.state.seq) || 0) + 1;
    next.seq = seq; S.busySeq = seq; S.busyAt = Date.now();
    const upd = Object.assign({ state: next }, extra || {});
    S.net.update(`rooms/${S.code}`, upd).catch(e => { logErr(e); S.busySeq = -1; });
  }
  const qState = (idx) => {
    const q = S.room.game.questions[idx]; const t = S.net.now() + 300;
    return { phase: 'question', idx, level: q.lv, at: t, until: t + q.time * 1000 };
  };
  const introState = (level) => { const t = S.net.now(); return { phase: 'intro', level, at: t, until: t + Math.round(INTRO_MS * SPEED) }; };

  function allAnswered(r, idx) {
    const on = players(r).filter(p => p.online !== false);
    return on.length > 0 && on.every(p => (p.lastQ == null ? -1 : p.lastQ) >= idx);
  }

  function hostTick() {
    const r = S.room; if (!r || !r.meta) return;
    if (r.meta.hostId !== S.pid) { checkHostMigration(r); return; }
    if (S.busySeq >= 0) { if (Date.now() - S.busyAt > 4000) S.busySeq = -1; else return; }
    const st = r.state || {}; const G = r.game; const t = S.net.now();
    if (!G || !G.questions) return;
    switch (st.phase) {
      case 'intro':
        if (t >= st.until) go(qState(G.levels[st.level - 1].start));
        break;
      case 'question':
        if (t >= st.until + 250 || (allAnswered(r, st.idx) && t >= st.at + 700)) {
          go({ phase: 'reveal', idx: st.idx, level: st.level, at: t, until: t + revealMs(G.questions[st.idx]) });
        }
        break;
      case 'reveal': {
        if (t < st.until) break;
        const L = G.levels[st.level - 1];
        if (st.idx >= L.start + L.count - 1) goLevelEnd(st.level);
        else go(qState(st.idx + 1));
        break;
      }
      case 'levelEnd':
        if (t >= st.until) advanceFromLevelEnd(st.level);
        break;
    }
  }

  function goLevelEnd(level) {
    const r = S.room, t = S.net.now();
    const ranks = {}; ranked(r).forEach((p, i) => { ranks[p.id] = i + 1; });
    go({ phase: 'levelEnd', level, at: t, until: t + Math.round(LEVEL_END_MS * SPEED), prev: (r.game && r.game.lastRanks) || null }, { 'game/lastRanks': ranks });
  }
  function advanceFromLevelEnd(level) {
    const G = S.room.game;
    if (level >= G.levels.length) go({ phase: 'final', at: S.net.now() });
    else go(introState(level + 1));
  }

  function checkHostMigration(r) {
    const host = r.players && r.players[r.meta.hostId];
    if (host && host.name && host.online !== false) { S.hostGoneSince = 0; return; }
    if (!S.hostGoneSince) { S.hostGoneSince = Date.now(); return; }
    if (Date.now() - S.hostGoneSince < 4000) return;
    const cands = players(r).filter(p => p.online !== false).sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0));
    if (cands[0] && cands[0].id === S.pid) {
      S.hostGoneSince = 0;
      S.net.update(`rooms/${S.code}/meta`, { hostId: S.pid }).then(() => toast('Host terputus. Kamu sekarang menjadi host.')).catch(logErr);
    }
  }

  function startGame() {
    const r = S.room; const per = (r.meta && r.meta.perLevel) || 5;
    const G = buildGame(per);
    const upd = { game: { questions: G.questions, levels: G.levels } };
    players(r).forEach(p => {
      Object.assign(upd, { [`players/${p.id}/score`]: 0, [`players/${p.id}/streak`]: 0, [`players/${p.id}/best`]: 0, [`players/${p.id}/correct`]: 0, [`players/${p.id}/lastQ`]: -1, [`players/${p.id}/lastRes`]: '', [`players/${p.id}/lastPts`]: 0 });
    });
    S.room.game = upd.game; // supaya qState/introState bisa dipakai segera
    go(introState(1), upd);
  }

  function replay() {
    const r = S.room; const upd = { game: null, 'meta/gen': ((r.meta && r.meta.gen) || 0) + 1 };
    Object.entries(r.players || {}).forEach(([id, p]) => {
      if (!p || !p.name || p.online === false) { upd['players/' + id] = null; return; }
      Object.assign(upd, { [`players/${id}/score`]: 0, [`players/${id}/streak`]: 0, [`players/${id}/best`]: 0, [`players/${id}/correct`]: 0, [`players/${id}/lastQ`]: -1, [`players/${id}/lastRes`]: '', [`players/${id}/lastPts`]: 0, [`players/${id}/lastPick`]: '' });
    });
    go({ phase: 'lobby' }, upd);
  }

  /* ================= Komponen tampilan ================= */
  function topbar(level) {
    const segs = LEVELS.map((L, i) => `<i class="seg ${i + 1 < level ? 'done' : i + 1 === level ? 'now' : ''}"></i>`).join('');
    const m = me();
    return `<header class="top">
      <div class="segs" role="img" aria-label="Level ${level} dari ${LEVELS.length}">${segs}</div>
      <div class="me"><span class="me-name">${esc(m.name)}</span><span class="me-score" id="myScore">${fmt(m.score)}</span></div>
    </header>`;
  }

  function boardHTML(r, opt) {
    opt = opt || {};
    const list = ranked(r); const prev = opt.prev || null;
    const myIdx = list.findIndex(p => p.id === S.pid);
    let rows = list.map((p, i) => ({ p, i }));
    if (opt.limit && list.length > opt.limit) {
      rows = rows.slice(0, opt.limit);
      if (myIdx >= opt.limit) rows.push({ gap: true }, { p: list[myIdx], i: myIdx });
    }
    return rows.map(row => {
      if (row.gap) return '<li class="gap" aria-hidden="true">···</li>';
      const { p, i } = row; const rank = i + 1;
      let mv = '';
      if (prev && prev[p.id]) {
        const d = prev[p.id] - rank;
        mv = d > 0 ? `<span class="mv up" title="Naik ${d}">▲${d}</span>` : d < 0 ? `<span class="mv down" title="Turun ${-d}">▼${-d}</span>` : '<span class="mv"></span>';
      } else mv = '<span class="mv"></span>';
      const tag = p.id === (r.meta && r.meta.hostId) ? '<small>host</small>' : (p.online === false ? '<small>offline</small>' : '');
      return `<li class="${p.id === S.pid ? 'mine' : ''} ${p.online === false ? 'off' : ''}">
        <span class="rk">${rank}</span>${avatar(p.name)}<span class="nm">${esc(p.name)}${tag}</span>${mv}<span class="sc">${fmt(p.score)}</span></li>`;
    }).join('');
  }

  function answeredText(r, idx) {
    const on = players(r).filter(p => p.online !== false);
    const n = on.filter(p => (p.lastQ == null ? -1 : p.lastQ) >= idx).length;
    return `${n} dari ${on.length}`;
  }

  /* ================= Lobby ================= */
  function renderLobby(st, r) {
    app.innerHTML = `
      <div class="lobby">
        <div class="bar"><span class="brand-sm">English Battle</span><button class="btn ghost" id="leave">Keluar room</button></div>
        <section class="code-block">
          <p class="code-label">Kode room</p>
          <p class="code" id="codeTxt">${esc(S.code)}</p>
          <div class="share-row">
            <button class="btn primary" id="share">Bagikan link</button>
            <button class="btn" id="copyCode">Salin kode</button>
          </div>
          <p class="muted small">Teman cukup membuka link, atau memasukkan kode ini di halaman awal.</p>
        </section>
        <h2 class="sec-title">Pemain <span class="count" id="pcount"></span></h2>
        <ul class="plist" id="plist"></ul>
        <section id="hostArea"></section>
      </div>`;
    $('#leave').onclick = leaveRoom;
    const link = location.origin + location.pathname + '?room=' + S.code;
    $('#share').onclick = async () => {
      const text = `Ayo battle Business English! Gabung room ${S.code} di English Battle:`;
      if (navigator.share) { try { await navigator.share({ title: 'English Battle', text, url: link }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
      copy(link, 'Link room disalin. Tempel di grup chat.');
    };
    $('#copyCode').onclick = () => copy(S.code, 'Kode room disalin.');
    fillLobby(r);
  }

  function fillLobby(r) {
    const list = players(r).sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0));
    const pl = $('#plist'); if (!pl) return;
    pl.innerHTML = list.map(p => `<li class="${p.id === S.pid ? 'mine' : ''} ${p.online === false ? 'off' : ''}">${avatar(p.name)}<span class="pn">${esc(p.name)}</span>${p.id === r.meta.hostId ? '<span class="tag">host</span>' : ''}${p.id === S.pid ? '<span class="tag">kamu</span>' : ''}</li>`).join('');
    $('#pcount').textContent = list.filter(p => p.online !== false).length;
    const per = (r.meta && r.meta.perLevel) || 5;
    const area = $('#hostArea');
    if (isHost()) {
      const n = list.filter(p => p.online !== false).length;
      area.innerHTML = `
        <div class="host-panel">
          <div>
            <p class="seg-label" id="perLbl">Jumlah soal per level</p>
            <div class="segmented" role="group" aria-labelledby="perLbl">
              ${[3, 5, 7].map(v => `<button data-per="${v}" aria-pressed="${v === per}">${v} soal<small>±${estimateMinutes(v)} menit</small></button>`).join('')}
            </div>
          </div>
          <button class="btn primary block" id="start">Mulai battle</button>
          <p class="muted small">${n < 2 ? 'Bagikan link agar teman bisa masuk. Kamu juga bisa mulai sendiri untuk mencoba.' : `${n} pemain siap. Total ${per * LEVELS.length} soal.`}</p>
        </div>`;
      $$('[data-per]', area).forEach(b => { b.onclick = () => S.net.update(`rooms/${S.code}/meta`, { perLevel: +b.dataset.per }).catch(logErr); });
      $('#start').onclick = () => { $('#start').disabled = true; startGame(); };
    } else {
      const host = r.players[r.meta.hostId];
      area.innerHTML = `<div class="wait-note"><span class="dots">Menunggu ${esc(host ? host.name : 'host')} memulai battle</span><span>${per} soal per level, sekitar ${estimateMinutes(per)} menit.</span></div>`;
    }
  }

  function copy(text, okMsg) {
    const done = () => toast(okMsg);
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, () => fallbackCopy(text, done));
    else fallbackCopy(text, done);
  }
  function fallbackCopy(text, done) {
    const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { toast(text, 6000); }
    ta.remove();
  }

  /* ================= Intro level ================= */
  function renderIntro(st, r) {
    const L = r.game.levels[st.level - 1];
    const def = LV_BY_TYPE[L.type];
    app.innerHTML = `
      ${topbar(st.level)}
      <section class="intro">
        <p class="lv-kicker">Level</p>
        <p class="lv-no"><b>${st.level}</b><span>/ ${r.game.levels.length}</span></p>
        <h1 class="lv-name">${esc(L.name)}</h1>
        <p class="lv-desc">${esc(L.desc)}</p>
        <div class="lv-facts">
          <span class="fact">${L.count} soal</span>
          <span class="fact">${def.time ? def.time + ' detik per soal' : 'Waktu sesuai jenis soal'}</span>
        </div>
        <p class="starts">Mulai dalam <b class="js-count"></b> detik</p>
      </section>`;
  }

  /* ================= Soal ================= */
  function promptHTML(q) {
    switch (q.t) {
      case 'vocab': return `<p class="ask">Apa arti kata ini?</p><h2 class="word"><span class="hl">${esc(q.word)}</span></h2>`;
      case 'emoji': return `<p class="ask">Idiom apa yang digambarkan emoji ini?</p><p class="emoji" role="img" aria-label="Rangkaian emoji">${esc(q.emoji)}</p>`;
      case 'synant': return `<p class="ask">Pilih <b>${q.kind === 'antonym' ? 'antonym (lawan kata)' : 'synonym (padanan kata)'}</b> dari</p><h2 class="word"><span class="hl">${esc(q.word)}</span></h2>`;
      case 'grammar': return `<p class="ask">Lengkapi kalimat berikut</p><p class="sentence">${blankify(q.text)}</p>`;
      case 'idiom': return `<p class="ask">${esc(q.ask || 'Lengkapi dengan phrasal verb yang tepat')}</p><p class="sentence">${blankify(q.text)}</p>`;
      case 'tf': return `<p class="ask">Apakah kalimat ini sudah benar secara grammar?</p><p class="sentence">“${esc(q.text)}”</p>`;
      case 'scramble': return `<p class="ask">Susun huruf menjadi kata yang tepat</p><p class="hint"><b>Petunjuk:</b> ${esc(q.hint)}</p>`;
      case 'spelling': {
        const can = !!window.speechSynthesis;
        return `<p class="ask">Dengarkan, lalu ketik ejaannya</p>
          ${can ? `<div class="audio-row"><button class="btn" id="play">Putar suara</button><button class="btn" id="slow">Putar pelan</button></div>` : `<p class="hint">Perangkat ini tidak mendukung suara. Gunakan arti dan contoh kalimat.</p>`}
          <p class="hint"><b>Arti:</b> ${esc(q.hint)}</p>
          <p class="sentence sm">${blankify(q.ex)}</p>`;
      }
      case 'builder': return `<p class="ask">Susun kata menjadi kalimat yang benar</p><p class="hint"><b>Artinya:</b> ${esc(q.hint)}</p>`;
    }
    return '';
  }

  function answerHTML(q) {
    const keys = 'ABCD';
    switch (q.t) {
      case 'tf':
        return `<div class="opts tf">${q.opts.map((o, i) => `<button class="opt" data-i="${i}">${esc(o)}</button>`).join('')}</div>`;
      case 'scramble':
      case 'builder':
        return `<div class="build" id="build" aria-live="polite"></div>
          <div class="tiles ${q.t === 'builder' ? 'words' : ''}" id="tiles">${q.tiles.map((t, i) => `<button class="tile" data-i="${i}">${esc(t)}</button>`).join('')}</div>
          <div class="act-row"><button class="btn" id="undo">Hapus</button><button class="btn primary" id="send" disabled>Kirim jawaban</button></div>`;
      case 'spelling':
        return `<div class="spell"><input type="text" id="spell" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" placeholder="Ketik ejaan di sini" aria-label="Ejaan kata"><button class="btn primary block" id="send">Kirim jawaban</button></div>`;
      default:
        return `<div class="opts">${q.opts.map((o, i) => `<button class="opt" data-i="${i}"><span class="key">${keys[i]}</span><span>${esc(o)}</span></button>`).join('')}</div>`;
    }
  }

  function renderQuestion(st, r) {
    const q = r.game.questions[st.idx]; const L = r.game.levels[st.level - 1];
    const n = st.idx - L.start + 1; const m = me();
    const answered = !!S.answered[st.idx] || (m.lastQ == null ? -1 : m.lastQ) >= st.idx;
    const streak = m.streak || 0;
    app.innerHTML = `
      ${topbar(st.level)}
      <div class="qmeta"><span>Level ${st.level}: ${esc(L.name)}</span><span class="tnum">Soal ${n} dari ${L.count}</span></div>
      ${L.type === 'mix' ? `<p class="qtype">Jenis soal: ${esc(LV_BY_TYPE[q.t].name)}</p>` : ''}
      <div class="timer"><div class="timer-track"><div class="timer-bar" id="tbar"></div></div><span class="timer-num" id="tnum" aria-label="Sisa waktu"></span></div>
      ${streak >= 2 && !answered ? `<p class="combo">Combo x${streak} <span>bonus +${Math.min(streak, 5) * 100} jika benar</span></p>` : ''}
      <section class="qbody">${promptHTML(q)}</section>
      <section id="answer">${answered ? waitingHTML(r, st.idx) : answerHTML(q)}</section>`;
    S.lockedIdx = answered ? st.idx : -1;
    if (!answered) bindAnswer(q, st);
    uiTick();
  }

  function waitingHTML(r, idx, timeUp) {
    const loc = S.answered[idx];
    const q = r.game.questions[idx];
    let pick = '';
    if (loc && loc.pick !== undefined && loc.pick !== '') pick = (q.opts && typeof loc.pick === 'number') ? q.opts[loc.pick] : loc.pick;
    return `<div class="waiting">
      <p class="w-title">${timeUp && !loc ? 'Waktu habis' : 'Jawaban terkirim'}</p>
      ${pick !== '' ? `<p class="w-you">Jawabanmu: ${esc(pick)}</p>` : ''}
      <p class="w-sub"><span id="ansCount">${answeredText(r, idx)}</span> pemain sudah menjawab</p>
    </div>`;
  }

  function bindAnswer(q, st) {
    const box = $('#answer');
    if (q.opts) {
      const btns = $$('.opt', box);
      const choose = i => {
        if (S.answered[st.idx] || !btns[i]) return;
        btns.forEach((b, k) => { b.disabled = true; b.classList.add(k === i ? 'picked' : 'dim'); });
        submitAnswer(i === q.ans, i);
      };
      btns.forEach(b => { b.onclick = () => choose(+b.dataset.i); });
      S.keyHandler = e => {
        if (e.target && e.target.tagName === 'INPUT') return;
        const k = e.key.toLowerCase();
        let i = '1234'.indexOf(k); if (i < 0) i = 'abcd'.indexOf(k);
        if (q.t === 'tf') { if (k === 'b' || k === 't') i = 0; else if (k === 's' || k === 'f') i = 1; }
        if (i >= 0 && i < btns.length) { e.preventDefault(); choose(i); }
      };
      return;
    }
    if (q.t === 'spelling') {
      const inp = $('#spell'), send = $('#send');
      const doSend = () => {
        const v = inp.value.trim(); if (!v) { inp.focus(); return; }
        inp.disabled = true; send.disabled = true;
        submitAnswer([q.ans].concat(q.alt || []).some(a => norm(a) === norm(v)), v);
      };
      send.onclick = doSend;
      inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); doSend(); } };
      const play = $('#play'), slow = $('#slow');
      if (play) play.onclick = () => { speak(q.ans, 0.9); inp.focus({ preventScroll: true }); };
      if (slow) slow.onclick = () => { speak(q.ans, 0.55); inp.focus({ preventScroll: true }); };
      setTimeout(() => speak(q.ans, 0.9), 350);
      return;
    }
    // scramble & builder: ketuk tile
    const picked = [];
    const tilesEl = $('#tiles'), buildEl = $('#build'), send = $('#send');
    const joiner = q.t === 'builder' ? ' ' : '';
    const draw = () => {
      if (q.t === 'scramble') {
        buildEl.innerHTML = q.tiles.map((_, k) => k < picked.length
          ? `<button class="slot" data-k="${k}" aria-label="Hapus huruf ${esc(q.tiles[picked[k]])}">${esc(q.tiles[picked[k]])}</button>`
          : '<span class="slot" aria-hidden="true"></span>').join('');
      } else {
        buildEl.innerHTML = picked.length
          ? picked.map((ti, k) => `<button class="chip" data-k="${k}" aria-label="Hapus kata ${esc(q.tiles[ti])}">${esc(q.tiles[ti])}</button>`).join('') + (q.punct && picked.length === q.tiles.length ? `<span class="punct">${esc(q.punct)}</span>` : '')
          : '<span class="placeholder">Ketuk kata di bawah sesuai urutan</span>';
      }
      $$('.tile', tilesEl).forEach(b => { b.disabled = picked.indexOf(+b.dataset.i) >= 0; });
      send.disabled = picked.length !== q.tiles.length;
    };
    tilesEl.onclick = e => { const b = e.target.closest('.tile'); if (!b || b.disabled) return; picked.push(+b.dataset.i); draw(); };
    buildEl.onclick = e => { const c = e.target.closest('[data-k]'); if (!c) return; picked.splice(+c.dataset.k, 1); draw(); };
    $('#undo').onclick = () => { picked.pop(); draw(); };
    const doSend = () => {
      if (picked.length !== q.tiles.length) return;
      const v = picked.map(i => q.tiles[i]).join(joiner);
      $$('button', box).forEach(b => { b.disabled = true; });
      submitAnswer(norm(v) === norm(q.ans), q.t === 'builder' ? v + (q.punct || '') : v);
    };
    send.onclick = doSend;
    S.keyHandler = e => {
      if (e.key === 'Backspace') { e.preventDefault(); picked.pop(); draw(); return; }
      if (e.key === 'Enter') { e.preventDefault(); doSend(); return; }
      if (q.t === 'scramble' && /^[a-z]$/i.test(e.key)) {
        const L = e.key.toUpperCase();
        const i = q.tiles.findIndex((t, k) => t === L && picked.indexOf(k) < 0);
        if (i >= 0) { picked.push(i); draw(); }
      }
    };
    draw();
  }

  function submitAnswer(isCorrect, pick) {
    const r = S.room; if (!r) return;
    const st = r.state; const idx = st.idx;
    if (st.phase !== 'question' || S.answered[idx]) return;
    const q = r.game.questions[idx]; const T = q.time * 1000;
    const el = Math.max(0, S.net.now() - st.at);
    if (el > T + 400) { toast('Waktu sudah habis.'); return; }
    const m = me();
    const streak = isCorrect ? (m.streak || 0) + 1 : 0;
    const base = isCorrect ? Math.round(500 + 500 * Math.max(0, 1 - el / T)) : 0;
    const bonus = isCorrect ? Math.min(streak - 1, 5) * 100 : 0;
    const pts = base + bonus;
    S.answered[idx] = { ok: isCorrect, pick, pts, bonus, streak };
    S.keyHandler = null;
    S.net.update(`rooms/${S.code}/players/${S.pid}`, {
      score: (m.score || 0) + pts, streak, best: Math.max(m.best || 0, streak), correct: (m.correct || 0) + (isCorrect ? 1 : 0),
      lastQ: idx, lastRes: isCorrect ? 'ok' : 'wrong', lastPts: pts, lastPick: String(pick)
    }).catch(e => { logErr(e); toast('Jawaban gagal terkirim. Cek koneksi.'); });
    try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) { /* abaikan */ }
    const box = $('#answer');
    if (box) setTimeout(() => { if (S.screen.endsWith(':q:' + idx)) { box.innerHTML = waitingHTML(S.room, idx); } }, q.opts ? 350 : 0);
    S.lockedIdx = idx;
  }

  let voice = null;
  function pickVoice() {
    try {
      const vs = speechSynthesis.getVoices();
      voice = vs.find(v => /en[-_]US/i.test(v.lang) && /Google|Samantha|Microsoft|Natural/i.test(v.name)) || vs.find(v => /en[-_]US/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || null;
    } catch (e) { voice = null; }
  }
  if (window.speechSynthesis) { pickVoice(); try { speechSynthesis.onvoiceschanged = pickVoice; } catch (e) { /* abaikan */ } }
  function speak(text, rate) {
    try {
      if (!window.speechSynthesis) return;
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US'; u.rate = rate || 0.9; if (voice) u.voice = voice;
      speechSynthesis.speak(u);
    } catch (e) { /* abaikan */ }
  }

  /* ================= Pembahasan ================= */
  function myResult(st, r) {
    const m = me(); const loc = S.answered[st.idx];
    if (loc) return { res: loc.ok ? 'ok' : 'wrong', pts: loc.pts, bonus: loc.bonus, pick: loc.pick };
    if (m.lastQ === st.idx && m.lastRes) return { res: m.lastRes, pts: m.lastPts || 0, bonus: 0, pick: m.lastPick };
    return { res: 'timeout', pts: 0, bonus: 0, pick: '' };
  }

  function renderReveal(st, r) {
    const q = r.game.questions[st.idx]; const m = me();
    if ((m.lastQ == null ? -1 : m.lastQ) < st.idx && !S.answered[st.idx]) {
      S.net.update(`rooms/${S.code}/players/${S.pid}`, { streak: 0, lastQ: st.idx, lastRes: 'timeout', lastPts: 0, lastPick: '' }).catch(logErr);
    }
    const R = myResult(st, r);
    const titles = { ok: 'Benar', wrong: 'Belum tepat', timeout: 'Waktu habis' };
    const isLastOfLevel = (() => { const L = r.game.levels[st.level - 1]; return st.idx >= L.start + L.count - 1; })();
    let body = '';
    if (q.opts) {
      const pickIdx = R.pick === '' || R.pick == null ? -1 : +R.pick;
      const keys = 'ABCD';
      body = `${revealPrompt(q)}
        <div class="opts ${q.t === 'tf' ? 'tf' : ''}">${q.opts.map((o, i) => {
          const cls = i === q.ans ? 'is-correct' : (i === pickIdx ? 'is-wrong' : 'dim');
          return q.t === 'tf'
            ? `<button class="opt ${cls}" disabled>${esc(o)}</button>`
            : `<button class="opt ${cls}" disabled><span class="key">${keys[i]}</span><span>${esc(o)}</span></button>`;
        }).join('')}</div>`;
    } else {
      const correct = q.t === 'builder' ? q.full : q.ans;
      body = `${revealPrompt(q)}
        <div class="rv-answer">
          ${R.res === 'wrong' ? `<p><span class="lbl">Jawabanmu</span><span class="val bad">${esc(R.pick)}</span></p>` : ''}
          <p><span class="lbl">Jawaban yang benar</span><span class="val ok">${esc(correct)}</span></p>
        </div>`;
    }
    app.innerHTML = `
      ${topbar(st.level)}
      <div class="result ${R.res}">
        <div><p class="r-title">${titles[R.res]}</p><p class="r-sub">${R.res === 'ok' ? (R.bonus ? `Termasuk bonus combo +${fmt(R.bonus)}` : 'Makin cepat, makin besar poinnya') : 'Combo kembali ke nol'}</p></div>
        <p class="r-pts">+${fmt(R.pts)}</p>
      </div>
      ${body}
      ${q.exp ? `<p class="exp">${esc(q.exp)}</p>` : ''}
      <p class="stat" id="rvStat"></p>
      <ol class="board" id="board"></ol>
      <p class="next-note">${isLastOfLevel ? 'Hasil level' : 'Soal berikutnya'} dalam <b class="js-count"></b> detik</p>`;
    fillReveal(st, r);
  }

  function revealPrompt(q) {
    switch (q.t) {
      case 'vocab': return `<p class="rv-prompt">Arti kata <b>${esc(q.word)}</b></p>`;
      case 'emoji': return `<p class="rv-prompt">Idiom dari <b>${esc(q.emoji)}</b></p>`;
      case 'synant': return `<p class="rv-prompt">${q.kind === 'antonym' ? 'Antonym' : 'Synonym'} dari <b>${esc(q.word)}</b></p>`;
      case 'grammar':
      case 'idiom': return `<p class="rv-prompt">${esc(q.text)}</p>`;
      case 'tf': return `<p class="rv-prompt">“${esc(q.text)}”</p>`;
      case 'scramble': return `<p class="rv-prompt">Petunjuk: ${esc(q.hint)}</p>`;
      case 'spelling': return `<p class="rv-prompt">Ejaan kata yang berarti “${esc(q.hint)}”</p>`;
      case 'builder': return `<p class="rv-prompt">${esc(q.hint)}</p>`;
    }
    return '';
  }

  function fillReveal(st, r) {
    const all = players(r).filter(p => p.online !== false || p.lastQ === st.idx);
    const ok = all.filter(p => p.lastQ === st.idx && p.lastRes === 'ok').length;
    const s = $('#rvStat'); if (s) s.textContent = `${ok} dari ${all.length} pemain menjawab benar.`;
    const b = $('#board'); if (b) b.innerHTML = boardHTML(r, { limit: 5 });
    const sc = $('#myScore'); if (sc) sc.textContent = fmt(me().score);
  }

  /* ================= Akhir level ================= */
  function renderLevelEnd(st, r) {
    const G = r.game; const next = G.levels[st.level];
    app.innerHTML = `
      ${topbar(st.level)}
      <h1 class="lv-done">Level ${st.level} selesai</h1>
      <p class="lv-next">${next ? `Berikutnya: <b>Level ${next.lv}, ${esc(next.name)}</b>` : 'Berikutnya: <b>hasil akhir dan podium</b>'}</p>
      <ol class="board" id="board">${boardHTML(r, { prev: st.prev })}</ol>
      ${isHost() ? `<div class="host-row"><button class="btn primary" id="skip">${next ? 'Lanjut sekarang' : 'Lihat hasil akhir'}</button></div>` : ''}
      <p class="next-note">Lanjut otomatis dalam <b class="js-count"></b> detik</p>`;
    const sk = $('#skip');
    if (sk) sk.onclick = () => { sk.disabled = true; if (S.busySeq < 0 && S.room.state.phase === 'levelEnd') advanceFromLevelEnd(st.level); };
  }

  /* ================= Hasil akhir ================= */
  function renderFinal(st, r) {
    app.innerHTML = `
      <div class="bar"><span class="brand-sm">English Battle</span><span class="muted small">Room ${esc(S.code)}</span></div>
      <div class="final-head"><h1 id="champ"></h1><p id="champSub"></p></div>
      <div class="podium" id="podium"></div>
      <div class="mystats" id="mystats"></div>
      <h2 class="sec-title">Peringkat lengkap</h2>
      <ol class="board" id="board"></ol>
      <div class="final-actions">
        ${isHost() ? '<button class="btn primary block" id="again">Main lagi dengan soal baru</button>' : '<p class="wait-note"><span class="dots">Menunggu host memulai ronde baru</span></p>'}
        <div class="row"><button class="btn" id="copyRes">Salin hasil</button><button class="btn" id="leave">Keluar room</button></div>
      </div>`;
    const again = $('#again'); if (again) again.onclick = () => { again.disabled = true; replay(); };
    $('#leave').onclick = leaveRoom;
    $('#copyRes').onclick = () => {
      const list = ranked(S.room);
      const medal = ['🥇', '🥈', '🥉'];
      const lines = list.map((p, i) => `${medal[i] || (i + 1) + '.'} ${p.name}: ${fmt(p.score)} poin`);
      copy(`English Battle, hasil room ${S.code}\n\n${lines.join('\n')}`, 'Hasil disalin. Tempel di grup chat.');
    };
    fillFinal(r);
  }

  function fillFinal(r) {
    const list = ranked(r); const total = (r.game && r.game.questions && r.game.questions.length) || 0;
    const champ = list[0];
    const h = $('#champ'); if (!h) return;
    h.textContent = champ ? (champ.id === S.pid ? 'Kamu juaranya!' : `${champ.name} juaranya!`) : 'Battle selesai';
    $('#champSub').textContent = champ ? `${fmt(champ.score)} poin dari ${total} soal` : '';
    const slot = (p, place) => p
      ? `<div class="pod p${place} ${p.id === S.pid ? 'mine' : ''}">${avatar(p.name)}<p class="pname">${esc(p.name)}</p><p class="pscore">${fmt(p.score)}</p><div class="block"><span class="place">${place}</span></div></div>`
      : `<div class="pod p${place} empty"><div class="block"></div></div>`;
    const pod = $('#podium');
    const sig = list.slice(0, 3).map(p => p.id + p.score).join('|');
    if (pod.dataset.sig !== sig) { pod.dataset.sig = sig; pod.innerHTML = slot(list[1], 2) + slot(list[0], 1) + slot(list[2], 3); }
    const m = me(); const myRank = list.findIndex(p => p.id === S.pid) + 1;
    $('#mystats').innerHTML = `
      <div><b>#${myRank || '-'}</b><span>Peringkatmu</span></div>
      <div><b>${m.correct || 0}/${total}</b><span>Benar</span></div>
      <div><b>${m.best || 0}</b><span>Combo terbaik</span></div>`;
    $('#board').innerHTML = boardHTML(r);
  }

  /* ================= Ticker tampilan ================= */
  function uiTick() {
    const r = S.room; if (!r || !r.state) return;
    const st = r.state; const t = S.net.now();
    $$('.js-count').forEach(el => { el.textContent = Math.max(0, Math.ceil((st.until - t) / 1000)); });
    if (st.phase === 'question') {
      const bar = $('#tbar'); if (!bar) return;
      const T = st.until - st.at; const left = Math.max(0, st.until - t);
      const f = Math.min(1, left / T);
      bar.style.transform = `scaleX(${f})`;
      bar.classList.toggle('low', f < 0.25);
      const tn = $('#tnum'); if (tn) tn.textContent = Math.ceil(left / 1000);
      if (left <= 0 && S.lockedIdx !== st.idx) {
        S.lockedIdx = st.idx; S.keyHandler = null;
        const box = $('#answer'); if (box && !S.answered[st.idx]) box.innerHTML = waitingHTML(r, st.idx, true);
      }
    }
  }

  boot();
})();

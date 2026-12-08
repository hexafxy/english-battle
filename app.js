/* English Battle: logika game (live room, 10 level, skor, rank) */
(function () {
  'use strict';

  const POOL = window.EB_GAMES || window.EB_LEVELS || [];            // semua jenis permainan
  const FINAL = window.EB_FINAL || { type: 'mix', name: 'Final Mix', desc: 'Campuran semua jenis soal.', time: 0 };
  const LEVEL_COUNT = window.EB_LEVEL_COUNT || 10;                      // level per ronde (termasuk Final Mix)
  const BANK = window.EB_BANK || {};
  const TITLES = window.EB_TITLES || [];
  const TITLE_REST = window.EB_TITLE_REST || { t: 'Future Native Speaker', d: '' };
  const TITLE_LAST = window.EB_TITLE_LAST || null;
  const TEAMS = window.EB_TEAMS || [{ name: 'Tim Merah', color: '#D1373D' }, { name: 'Tim Biru', color: '#2F5BFF' }, { name: 'Tim Hijau', color: '#0C8F63' }, { name: 'Tim Ungu', color: '#7347A0' }];
  const TEAM_TITLES = window.EB_TEAM_TITLES || [];
  const DUEL_TITLES = window.EB_DUEL_TITLES || [{ t: 'Undisputed Champion', d: '' }, { t: 'Worthy Rival', d: '' }];
  const REACTIONS = ['\uD83D\uDC4F', '\uD83D\uDD25', '\uD83D\uDE02', '\uD83D\uDE2E', '\uD83D\uDE2D'];
  const SMALL_GAME_KEYS = ['lastRanks', 'lastScores', 'wins']; // data game kecil yang ikut snapshot cepat
  const MODES = {
    solo: { name: 'Semua lawan semua', desc: 'Setiap pemain bersaing untuk dirinya sendiri.' },
    team: { name: 'Grup vs Grup', desc: 'Pemain dibagi ke tim. Skor tim adalah rata-rata skor anggotanya, jadi tim kecil tetap bisa menang.' },
    duel: { name: '1 vs 1', desc: 'Dua pemain saling berhadapan. Poin terbanyak menang, kemenangan per level ikut dihitung.' }
  };
  const LV_BY_TYPE = {};
  POOL.forEach(L => { LV_BY_TYPE[L.type] = L; });
  LV_BY_TYPE[FINAL.type] = FINAL;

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

  /* ================= Jaringan: server online bawaan (relay MQTT publik, tanpa setup) =================
     Host memegang state room. Setiap perubahan dikirim sebagai snapshot "retained" ke relay,
     pemain lain mengirim perintah (gabung, jawab) yang diterapkan host. */
  const RELAY_BROKERS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
  const MQTT_LIBS = ['https://cdn.jsdelivr.net/npm/mqtt@5.16.1/dist/mqtt.min.js', 'https://unpkg.com/mqtt@5.16.1/dist/mqtt.min.js'];
  const clone = v => (v == null ? null : JSON.parse(JSON.stringify(v)));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const tparts = p => String(p || '').split('/').filter(Boolean);
  const joinPath = (a, b) => [a, b].filter(Boolean).join('/');
  function treeGet(t, p) { let c = t; for (const k of tparts(p)) { if (c == null || typeof c !== 'object') return null; c = c[k]; } return c === undefined ? null : c; }
  function treeSet(t, p, v) {
    const ks = tparts(p); if (!ks.length) return; let c = t;
    for (let i = 0; i < ks.length - 1; i++) { if (c[ks[i]] == null || typeof c[ks[i]] !== 'object') c[ks[i]] = {}; c = c[ks[i]]; }
    const last = ks[ks.length - 1];
    if (v === null || v === undefined) delete c[last]; else c[last] = clone(v);
  }
  function applyOp(tree, o) {
    if (!tree) return;
    if (o.op === 'set') treeSet(tree, o.path, o.value);
    else if (o.op === 'remove') treeSet(tree, o.path, null);
    else if (o.op === 'update' && o.value) Object.keys(o.value).forEach(k => treeSet(tree, joinPath(o.path, k), o.value[k]));
  }
  const touchedPaths = o => (o.op === 'update' && o.value ? Object.keys(o.value).map(k => joinPath(o.path, k)) : [o.path]);
  // semua isi "game" kecuali lastRanks dikirim lewat paket game (jarang berubah)
  const touchesGame = o => touchedPaths(o).some(p => p === 'game' || (p.indexOf('game/') === 0 && !SMALL_GAME_KEYS.some(k => p.indexOf('game/' + k) === 0)));
  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script'); s.src = src; s.async = true;
      s.onload = () => res(); s.onerror = () => rej(new Error('Gagal memuat ' + src));
      document.head.appendChild(s);
    });
  }

  async function RelayNet(brokers) {
    if (!window.mqtt) {
      for (const src of MQTT_LIBS) { try { await loadScript(src); break; } catch (e) { logErr(e); } }
      if (!window.mqtt) throw new Error('Pustaka koneksi gagal dimuat');
    }
    const cid = uid(12), PREFIX = 'englishbattle/v1/';
    const T = (code, k) => PREFIX + code + '/' + k;
    const rooms = {}; const samples = [];
    let client = null, seq = 0, connected = false, offset = 0, brokerUrl = '';

    function connectTo(url) {
      return new Promise((resolve, reject) => {
        const c = window.mqtt.connect(url, { clientId: 'eb_' + cid, clean: true, connectTimeout: 8000, reconnectPeriod: 2500, keepalive: 20, queueQoSZero: false });
        const fail = e => { clearTimeout(t); c.removeListener('connect', ok); c.end(true); reject(e || new Error('timeout')); };
        const ok = () => { clearTimeout(t); c.removeListener('error', fail); resolve(c); };
        const t = setTimeout(() => fail(new Error('timeout ' + url)), 9000);
        c.once('connect', ok); c.once('error', fail);
      });
    }
    for (const url of brokers) { try { client = await connectTo(url); brokerUrl = url; break; } catch (e) { logErr(e); } }
    if (!client) throw new Error('Server online tidak bisa dihubungi');
    connected = true;
    client.on('connect', () => { connected = true; setBanner(null); Object.values(rooms).forEach(resubscribe); });
    client.on('offline', () => { connected = false; setBanner('Koneksi terputus. Mencoba menyambung ulang…', 'warn'); });
    client.on('close', () => { connected = false; });
    client.on('error', logErr);
    client.on('message', onMessage);

    const sample = t => { if (typeof t !== 'number') return; samples.push(t - Date.now()); if (samples.length > 15) samples.shift(); offset = Math.max.apply(null, samples); };
    const pub = (topic, payload, opts) => { try { client.publish(topic, payload, opts || { qos: 1 }, err => { if (err) logErr(err); }); } catch (e) { logErr(e); } };

    function ensureRoom(code) {
      return rooms[code] || (rooms[code] = {
        code, sub: false, ready: false, waiters: [], readyTimer: 0, snap: null, v: -1, gameData: null, waitingGame: false,
        mirror: null, lastEmit: undefined, listeners: new Set(), pending: [], myPid: null, lastPub: null,
        auth: false, acks: {}, gv: 0, lastSeen: {}, dirty: false, gameDirty: false, pubTimer: 0, lastPubAt: 0, timers: [],
        hostBeat: Date.now(), hostOff: false, term: 0
      });
    }
    const topicsOf = code => ['s', 'g', 'c', 'h'].map(k => T(code, k));
    function setReady(room) {
      if (room.ready) return;
      room.ready = true; clearTimeout(room.readyTimer);
      room.waiters.splice(0).forEach(f => f());
      if (room.auth && room.dirty) schedulePublish(room);
    }
    function subscribe(room) {
      if (room.sub) return; room.sub = true;
      client.subscribe(topicsOf(room.code), { qos: 1 }, err => { if (err) logErr(err); });
      room.readyTimer = setTimeout(() => setReady(room), 5000);
    }
    function resubscribe(room) {
      if (!room.sub) return;
      client.subscribe(topicsOf(room.code), { qos: 1 }, err => { if (err) logErr(err); });
      if (room.auth) { room.ready = false; room.dirty = true; clearTimeout(room.readyTimer); room.readyTimer = setTimeout(() => setReady(room), 2500); }
    }
    async function settled(room) {
      if (!room.ready) await new Promise(res => room.waiters.push(res));
      const t0 = Date.now();
      while (room.waitingGame && Date.now() - t0 < 6000) await sleep(100);
    }
    function emit(room) {
      const s = room.mirror ? JSON.stringify(room.mirror) : 'null';
      if (s === room.lastEmit) return;
      room.lastEmit = s;
      room.listeners.forEach(l => { try { l(JSON.parse(s)); } catch (e) { logErr(e); } });
    }

    function onMessage(topic, buf) {
      const p = topic.split('/'); const room = rooms[p[2]]; if (!room) return;
      const kind = p[3]; const txt = buf ? buf.toString() : '';
      let m = null; if (txt) { try { m = JSON.parse(txt); } catch (e) { return; } }
      if (kind === 's') onSnap(room, m);
      else if (kind === 'g') { if (m && m.pub !== cid && !room.auth) { room.gameData = m; refreshMirror(room); } }
      else if (kind === 'c') { if (room.auth && m && m.cid !== cid) onCmd(room, m); }
      else if (kind === 'h') {
        if (m && m.pub !== cid && !room.auth && m.pub === room.lastPub && (m.term || 0) === room.term) { room.hostBeat = Date.now(); sample(m.t); if (room.hostOff) { room.hostOff = false; refreshMirror(room); } }
      }
    }

    function onSnap(room, m) {
      if (!m) { // room dihapus
        if (room.auth) return;
        const had = !!room.snap; room.snap = null; room.mirror = null; room.v = -1; setReady(room);
        if (had) emit(room);
        return;
      }
      if (m.pub === cid) { setReady(room); return; }
      // urutan snapshot: masa jabatan host (term) dulu, lalu nomor versi (v)
      const newer = (m.term || 0) > room.term || ((m.term || 0) === room.term && m.v > room.v);
      if (room.auth) {
        if (newer) relinquish(room);
        else { setReady(room); room.dirty = true; schedulePublish(room); return; } // pesan basi dari host lama: timpa dengan versi kita
      } else if (room.v >= 0 && !newer) { setReady(room); return; }
      const pubChanged = room.lastPub && m.pub !== room.lastPub;
      room.snap = m; room.v = m.v; room.term = m.term || 0; room.lastPub = m.pub; room.hostBeat = Date.now(); room.hostOff = false;
      sample(m.t);
      const ack = (m.acks && m.acks[cid]) || 0;
      room.pending = room.pending.filter(o => o.id > ack);
      if (pubChanged) room.pending.forEach(o => pub(T(room.code, 'c'), JSON.stringify(o)));
      setReady(room);
      refreshMirror(room);
      if (room.myPid && room.mirror && room.mirror.meta && room.mirror.meta.hostId === room.myPid) becomeAuth(room, clone(room.mirror));
    }

    function refreshMirror(room) {
      if (room.auth || !room.snap) return;
      const m = room.snap; const base = clone(m.room) || {};
      if (m.gv) {
        if (!room.gameData || room.gameData.gv !== m.gv) { room.waitingGame = true; return; }
        if (room.gameData.game) base.game = Object.assign(base.game || {}, clone(room.gameData.game));
      }
      room.waitingGame = false;
      room.pending.forEach(o => applyOp(base, o));
      if (room.hostOff && base.meta && base.players && base.players[base.meta.hostId]) base.players[base.meta.hostId].online = false;
      room.mirror = base;
      emit(room);
    }

    function onCmd(room, m) {
      const now = Date.now();
      if (m.op === 'hb') {
        if (!m.pid) return;
        room.lastSeen[m.pid] = now;
        const pl = room.mirror && room.mirror.players && room.mirror.players[m.pid];
        if (pl && pl.name && pl.online === false) { pl.online = true; changed(room); }
        return;
      }
      if (!m.id || (room.acks[m.cid] || 0) >= m.id) return;
      room.acks[m.cid] = m.id;
      if (!room.mirror) return;
      applyOp(room.mirror, m);
      const mp = /^players\/([^/]+)/.exec(m.path || ''); if (mp) room.lastSeen[mp[1]] = now;
      if (touchesGame(m)) { room.gv++; room.gameDirty = true; }
      changed(room);
    }

    function changed(room) { room.dirty = true; emit(room); schedulePublish(room); }
    function applyLocal(room, o) {
      if (!room.mirror) return;
      applyOp(room.mirror, o);
      if (touchesGame(o)) { room.gv++; room.gameDirty = true; }
      changed(room);
    }
    function schedulePublish(room) {
      if (!room.auth || room.pubTimer) return;
      const wait = Math.max(30, 120 - (Date.now() - room.lastPubAt));
      room.pubTimer = setTimeout(() => { room.pubTimer = 0; publishNow(room); }, wait);
    }
    function publishNow(room) {
      if (!room.auth || !room.dirty) return;
      if (!connected || !room.ready) { if (!room.pubTimer) room.pubTimer = setTimeout(() => { room.pubTimer = 0; publishNow(room); }, 400); return; }
      room.dirty = false; room.lastPubAt = Date.now(); room.v++;
      const tree = room.mirror;
      if (room.gameDirty) {
        room.gameDirty = false;
        const g = Object.assign({}, tree.game || {}); SMALL_GAME_KEYS.forEach(k => { delete g[k]; });
        const gd = { gv: room.gv, pub: cid, game: tree.game ? g : null };
        room.gameData = gd;
        pub(T(room.code, 'g'), JSON.stringify(gd), { qos: 1, retain: true });
      }
      const lite = Object.assign({}, tree);
      if (tree.game) { const sm = {}; SMALL_GAME_KEYS.forEach(k => { if (tree.game[k] != null) sm[k] = tree.game[k]; }); if (Object.keys(sm).length) lite.game = sm; else delete lite.game; }
      const msg = { v: room.v, term: room.term, gv: room.gv, t: api.now(), pub: cid, acks: room.acks, room: lite };
      const txt = JSON.stringify(msg);
      pub(T(room.code, 's'), txt, { qos: 1, retain: true });
      room.snap = JSON.parse(txt); room.lastPub = cid;
      if (tree.meta && tree.meta.hostId !== room.myPid) relinquish(room);
    }
    function becomeAuth(room, tree, isNew) {
      if (room.auth || !tree) return;
      room.term = isNew ? 0 : Math.max(room.term, (room.snap && room.snap.term) || 0) + 1;
      room.auth = true; room.mirror = tree; room.pending = []; room.hostOff = false;
      room.acks = clone(room.snap && room.snap.acks) || {};
      room.gv = (room.snap && room.snap.gv) || room.gv || 0;
      if (room.v < 0) room.v = 0;
      const now = Date.now();
      Object.keys(tree.players || {}).forEach(id => { room.lastSeen[id] = now; });
      room.timers.push(setInterval(() => { if (connected) pub(T(room.code, 'h'), JSON.stringify({ t: api.now(), pub: cid, term: room.term }), { qos: 0 }); }, 3000));
      room.timers.push(setInterval(() => sweep(room), 2000));
      room.dirty = true; schedulePublish(room);
    }
    function relinquish(room) {
      room.auth = false; room.timers.forEach(clearInterval); room.timers = [];
      clearTimeout(room.pubTimer); room.pubTimer = 0; room.hostBeat = Date.now();
    }
    function sweep(room) {
      const t = room.mirror; if (!t || !t.players) return;
      const now = Date.now(); let ch = false;
      Object.keys(t.players).forEach(id => {
        const p = t.players[id];
        if (!p || !p.name || id === room.myPid) return;
        if (p.online !== false && now - (room.lastSeen[id] || 0) > 15000) { p.online = false; ch = true; }
      });
      if (ch) changed(room);
    }
    // pemain biasa: tandai host offline bila tidak ada kabar 12 detik
    setInterval(() => {
      const now = Date.now();
      Object.values(rooms).forEach(room => {
        if (room.auth || !room.snap || !room.listeners.size) return;
        const off = now - room.hostBeat > 12000;
        if (off !== room.hostOff) { room.hostOff = off; refreshMirror(room); }
      });
    }, 2000);

    const parse = path => {
      const m = /^rooms\/([A-Z0-9]+)(?:\/(.*))?$/.exec(path);
      if (!m) throw new Error('Path tidak dikenal: ' + path);
      return { room: ensureRoom(m[1]), rest: m[2] || '' };
    };
    function write(path, op, value) {
      const { room, rest } = parse(path); subscribe(room);
      const o = { op, path: rest, value: value === undefined ? null : clone(value) };
      if (!rest && op === 'set') { // membuat room baru: pembuat menjadi host
        room.myPid = (value && value.meta && value.meta.hostId) || room.myPid;
        room.snap = null; room.ready = true; clearTimeout(room.readyTimer); room.waiters.splice(0).forEach(f => f());
        room.term = 0; room.v = 0; becomeAuth(room, clone(value), true); emit(room); return;
      }
      if (!rest && op === 'remove') {
        if (room.auth) relinquish(room);
        room.mirror = null; room.snap = null;
        pub(T(room.code, 's'), '', { qos: 1, retain: true }); pub(T(room.code, 'g'), '', { qos: 1, retain: true });
        emit(room); return;
      }
      if (!room.auth && op === 'update' && rest === 'meta' && value && value.hostId && value.hostId === room.myPid && room.mirror) {
        const tree = clone(room.mirror); applyOp(tree, o); becomeAuth(room, tree); emit(room); return; // ambil alih peran host
      }
      if (room.auth) { applyLocal(room, o); return; }
      o.id = ++seq; o.cid = cid; room.pending.push(o);
      pub(T(room.code, 'c'), JSON.stringify(o));
      refreshMirror(room);
    }

    const api = {
      mode: 'relay',
      broker: brokerUrl,
      now: () => Date.now() + offset,
      async get(path) { const { room, rest } = parse(path); subscribe(room); await settled(room); return room.mirror ? clone(treeGet(room.mirror, rest)) : null; },
      set: async (path, value) => write(path, 'set', value),
      update: async (path, value) => write(path, 'update', value),
      remove: async path => write(path, 'remove', null),
      on(path, cb) {
        const { room } = parse(path); subscribe(room);
        room.listeners.add(cb);
        if (room.mirror) setTimeout(() => { if (room.listeners.has(cb)) cb(clone(room.mirror)); }, 0);
        return () => room.listeners.delete(cb);
      },
      presence(path) {
        const { room, rest } = parse(path); const pid = tparts(rest)[1];
        room.myPid = pid;
        const beat = () => { if (connected && !room.auth) pub(T(room.code, 'c'), JSON.stringify({ op: 'hb', pid, cid }), { qos: 0 }); };
        beat(); const timer = setInterval(beat, 4000);
        const onHide = () => {
          const o = { op: 'update', path: 'players/' + pid, value: { online: false } };
          if (room.auth) { applyLocal(room, o); clearTimeout(room.pubTimer); room.pubTimer = 0; publishNow(room); }
          else { o.id = ++seq; o.cid = cid; pub(T(room.code, 'c'), JSON.stringify(o), { qos: 0 }); }
        };
        addEventListener('pagehide', onHide);
        const meP = room.mirror && room.mirror.players && room.mirror.players[pid];
        if (!room.auth && room.mirror && room.mirror.meta && room.mirror.meta.hostId === pid) becomeAuth(room, clone(room.mirror));
        if (meP && meP.online === false) write(path, 'update', { online: true });
        return () => { clearInterval(timer); removeEventListener('pagehide', onHide); };
      }
    };
    return api;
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
  const modeOf = r => (r && r.meta && r.meta.mode) || 'solo';
  const teamCount = r => Math.min(TEAMS.length, Math.max(2, (r && r.meta && r.meta.teams) || 2));
  const teamOf = (r, p) => { const n = teamCount(r); const t = p && typeof p.team === 'number' ? p.team : 0; return t >= 0 && t < n ? t : 0; };
  function teamStats(r) {
    const n = teamCount(r);
    const teams = Array.from({ length: n }, (_, i) => ({ i, name: TEAMS[i].name, color: TEAMS[i].color, members: [], total: 0, correct: 0, avg: 0 }));
    players(r).forEach(p => { const t = teams[teamOf(r, p)]; t.members.push(p); t.total += p.score || 0; t.correct += p.correct || 0; });
    teams.forEach(t => { t.avg = t.members.length ? Math.round(t.total / t.members.length) : 0; t.members.sort((a, b) => (b.score || 0) - (a.score || 0)); });
    return teams.sort((a, b) => (b.members.length ? 1 : 0) - (a.members.length ? 1 : 0) || b.avg - a.avg || b.correct - a.correct || a.i - b.i);
  }
  function smallestTeam(r, excludeId) {
    const c = Array(teamCount(r)).fill(0);
    players(r).forEach(p => { if (p.id !== excludeId && p.online !== false) c[teamOf(r, p)]++; });
    return c.indexOf(Math.min.apply(null, c));
  }
  // dua pemain duel: yang online dulu, lalu urutan masuk; saya selalu di kiri
  function duelists(r) {
    const list = players(r).sort((a, b) => ((a.online === false) - (b.online === false)) || (a.joinedAt || 0) - (b.joinedAt || 0)).slice(0, 2);
    const i = list.findIndex(p => p.id === S.pid);
    return i > 0 ? [list[1], list[0]] : list;
  }
  const secs = ms => (Math.round(ms / 100) / 10).toFixed(1).replace('.', ',');
  const newPlayer = (name, now) => ({ name, joinedAt: now, online: true, score: 0, streak: 0, best: 0, correct: 0, ans: 0, tsum: 0, lastQ: -1, lastRes: '', lastPts: 0, lastPick: '' });
  const RESET_FIELDS = { score: 0, streak: 0, best: 0, correct: 0, ans: 0, tsum: 0, lastQ: -1, lastRes: '', lastPts: 0, lastPick: '' };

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
      case 'odd': return mc({ exp: it.exp || '' }, it.a, it.o);
      case 'emojiword': return mc({ emoji: it.e }, it.a, it.o);
      case 'makedo': return Object.assign({}, base, { text: it.s, opts: ['make', 'do'], ans: it.a === 'make' ? 0 : 1, exp: it.exp || '' });
      case 'prep': return mc({ text: it.s, exp: it.exp || '' }, it.a, it.o);
      case 'riddle': return mc({ text: it.s, exp: it.exp || '' }, it.a, it.o);
      case 'translate': return mc({ text: it.s, exp: it.exp || '' }, it.a, it.o);
      case 'response': return mc({ text: it.s, exp: it.exp || '' }, it.a, it.o);
      case 'define': return mc({ text: it.d, exp: it.exp || '' }, it.a, it.o);
      case 'listen': return mc({ audio: it.s, exp: it.exp || '' }, it.s, it.o);
      case 'verb': return Object.assign({}, base, { word: it.w, kind: it.k, ans: it.a, alt: it.alt || [], hint: it.h || '' });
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

  // Kunci pendek untuk mengingat soal yang sudah pernah keluar
  function qkey(type, it) {
    const txt = type + '|' + (it.w || '') + '|' + (it.k || '') + '|' + (it.s || it.e || it.d || '') + (type === 'odd' ? '|' + it.a : '');
    let h = 5381; for (let i = 0; i < txt.length; i++) h = ((h * 33) ^ txt.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }
  const SEEN_KEY = 'eb_seen_v2', SEEN_CAP = 900;
  const loadSeen = () => { const v = store.get(SEEN_KEY); return Array.isArray(v) ? v : []; };

  /* Satu ronde = 9 jenis acak (utamakan yang belum dimainkan ronde lalu, urut mudah ke sulit) + Final Mix.
     Soal yang sudah pernah keluar (di room ini atau di perangkat host) tidak diulang sampai stoknya habis. */
  function buildGame(per, prev) {
    prev = prev || {};
    const seen = new Set([].concat(prev.used || [], loadSeen()));
    const lastTypes = new Set(prev.lastTypes || []);
    const avail = POOL.filter(g => (BANK[g.type] || []).length);
    const fresh = shuffle(avail.filter(g => !lastTypes.has(g.type)));
    const repeat = shuffle(avail.filter(g => lastTypes.has(g.type)));
    const chosen = fresh.concat(repeat).slice(0, Math.min(LEVEL_COUNT - 1, avail.length));
    const order = shuffle(chosen).sort((a, b) => (a.tier || 2) - (b.tier || 2));
    const picked = {}; avail.forEach(g => { picked[g.type] = new Set(); });
    const newKeys = [];
    // urutan kandidat: yang belum pernah keluar dulu, baru sisanya (semua diacak)
    const candidates = t => {
      const list = (BANK[t] || []).map((it, j) => ({ j, k: qkey(t, it) })).filter(c => !picked[t].has(c.j));
      return shuffle(list.filter(c => !seen.has(c.k))).concat(shuffle(list.filter(c => seen.has(c.k))));
    };
    const take = (t, lv) => {
      const c = candidates(t)[0]; if (!c) return null;
      picked[t].add(c.j); newKeys.push(c.k);
      return normalize(t, BANK[t][c.j], lv);
    };
    const questions = [], levels = [];
    order.forEach((g, i) => {
      const lv = i + 1, start = questions.length;
      for (let n = 0; n < per; n++) { const q = take(g.type, lv); if (q) questions.push(q); }
      levels.push({ lv, type: g.type, name: g.name, desc: g.desc, start, count: questions.length - start });
    });
    // Final Mix: bergiliran dari semua jenis, utamakan soal yang belum keluar
    const lvF = order.length + 1, startF = questions.length;
    const mixTypes = shuffle(avail.map(g => g.type));
    let k = 0, guard = 0;
    while (questions.length - startF < per && guard++ < 200) {
      const t = mixTypes[k++ % mixTypes.length];
      const c = candidates(t)[0];
      if (!c || (seen.has(c.k) && guard < mixTypes.length * 2)) continue;
      picked[t].add(c.j); newKeys.push(c.k); questions.push(normalize(t, BANK[t][c.j], lvF));
    }
    levels.push({ lv: lvF, type: FINAL.type, name: FINAL.name, desc: FINAL.desc, start: startF, count: questions.length - startF });
    // Soal Emas (poin 2x): acak di level 3 ke atas, dan soal terakhir Final Mix selalu emas
    levels.forEach((L, i) => { if (i >= 2 && i < levels.length - 1 && L.count && Math.random() < 0.4) questions[L.start + rand(L.count)].gold = true; });
    if (questions.length) questions[questions.length - 1].gold = true;
    if (questions.filter(q => q.gold).length < 2 && levels.length > 3) { const L = levels[2 + rand(levels.length - 3)]; if (L.count) questions[L.start + rand(L.count)].gold = true; }
    const used = [].concat(prev.used || [], newKeys).slice(-SEEN_CAP);
    store.set(SEEN_KEY, [].concat(loadSeen(), newKeys).slice(-SEEN_CAP));
    return { questions, levels, used, lastTypes: order.map(g => g.type) };
  }

  const revealMs = q => Math.round(((q && q.exp) || (q && (q.t === 'builder' || q.t === 'spelling' || q.t === 'scramble')) ? 7000 : 5000) * SPEED);

  function estimateMinutes(per) {
    const avgT = POOL.reduce((a, g) => a + (g.time || 15), 0) / Math.max(1, POOL.length);
    const s = LEVEL_COUNT * (per * (avgT * 0.6 + 6) + INTRO_MS / 1000 + LEVEL_END_MS / 1000);
    return Math.max(1, Math.round(s / 60));
  }

  /* ================= Boot ================= */
  // Urutan koneksi: Firebase (jika config.js diisi) > server online bawaan > Mode Demo (cadangan terakhir)
  async function initNet() {
    const cfg = window.FIREBASE_CONFIG || {};
    const hasKey = cfg.apiKey && String(cfg.apiKey).trim();
    const hasUrl = cfg.databaseURL && String(cfg.databaseURL).trim();
    if (params.has('demo')) { S.net = DemoNet(); return; }
    if (hasKey && hasUrl) {
      try { S.net = await FirebaseNet(cfg); return; }
      catch (e) { logErr(e); setBanner('Firebase gagal dimuat. Beralih ke server online bawaan.', 'warn'); }
    } else if (hasKey && !hasUrl) {
      setBanner('<b>databaseURL</b> di config.js masih kosong, jadi game memakai server online bawaan.', 'warn');
    }
    try {
      const relay = params.get('relay');
      S.net = await RelayNet(relay ? [relay] : RELAY_BROKERS);
    } catch (e) {
      logErr(e);
      S.net = DemoNet();
      setBanner('Server online tidak bisa dihubungi, jadi game berjalan di <b>Mode Demo</b> (hanya antar tab di perangkat ini). Cek internet, lalu muat ulang halaman.', 'warn');
    }
  }

  function netStatusHTML() {
    if (!S.net) return '<span class="net wait">Menyambung ke server…</span>';
    if (S.net.mode === 'demo') return '<span class="net off">Mode Demo: teman di perangkat lain belum bisa bergabung</span>';
    return `<span class="net on">Online${S.net.mode === 'firebase' ? ' (Firebase)' : ''}: teman bisa bergabung dari HP masing-masing</span>`;
  }
  function updateNetStatus() { const el = $('#netStatus'); if (el) el.innerHTML = netStatusHTML(); }

  // Pertahankan parameter khusus (uji coba / mode) saat URL diganti
  function keepQuery(extra) {
    const q = new URLSearchParams(extra || {});
    ['speed', 'relay', 'demo'].forEach(k => { if (params.has(k)) q.set(k, params.get(k)); });
    const s = q.toString(); return s ? '?' + s : '';
  }

  async function boot() {
    document.addEventListener('keydown', e => { if (S.keyHandler) S.keyHandler(e); });
    document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.react'); if (b) sendReact(b.dataset.e); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.code) requestWake(); });
    S.netReady = initNet().then(updateNetStatus, logErr);
    renderHome();
  }

  /* ================= Home ================= */
  function renderHome(errMsg) {
    stopRoom();
    S.screen = 'home'; S.keyHandler = null;
    app.classList.add('wide');
    const invite = (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    const savedName = store.get('eb_name') || '';
    const TIER = { 1: 'Mudah', 2: 'Sedang', 3: 'Sulit', 4: 'Sulit' };
    const totalQ = POOL.reduce((a, g) => a + ((BANK[g.type] || []).length), 0);
    const levelsHTML = POOL.slice().sort((a, b) => (a.tier || 2) - (b.tier || 2)).map(L => `
      <li><span class="nm">${esc(L.name)}<span class="d">${esc(L.desc)}</span></span><span class="t">${TIER[L.tier] || ''}<br>${L.time} dtk</span></li>`).join('');
    app.innerHTML = `
      <div class="home">
        <section class="hero">
          <h1 class="title">English<br>Battle</h1>
          <p class="lead">Duel bahasa Inggris bareng teman dan rekan kerja. Main semua lawan semua, grup vs grup, atau 1 vs 1.</p>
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
          <p id="netStatus">${netStatusHTML()}</p>
        </section>
        <section class="levels" aria-labelledby="lvh">
          <h2 id="lvh">${POOL.length} jenis permainan, ${totalQ} soal</h2>
          <p class="lv-note">Setiap ronde memilih 9 jenis secara acak dari mudah ke sulit, lalu ditutup Final Mix. Soal yang sudah keluar tidak diulang di ronde berikutnya.</p>
          <ul>${levelsHTML}</ul>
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
    const run = async (fn, btn, label) => {
      showErr(''); busy(true);
      const orig = btn ? btn.textContent : '';
      if (btn) btn.textContent = S.net ? label : 'Menyambung ke server\u2026';
      try { await S.netReady; if (btn) btn.textContent = label; await fn(); }
      catch (e) { showErr(e.message || String(e)); busy(false); if (btn) btn.textContent = orig; }
    };

    $('#create').onclick = () => { const n = getName(); if (n) run(() => createRoom(n), $('#create'), 'Membuat room\u2026'); };
    if (invite) {
      $('#joinInvite').onclick = () => { const n = getName(); if (n) run(() => joinRoom(invite, n), $('#joinInvite'), 'Mencari room\u2026'); };
      nameEl.onkeydown = e => { if (e.key === 'Enter') $('#joinInvite').click(); };
    } else {
      const codeEl = $('#code');
      codeEl.oninput = () => { codeEl.value = codeEl.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); };
      $('#join').onclick = () => {
        const n = getName(); if (!n) return;
        const c = codeEl.value.trim();
        if (c.length !== 5) { showErr('Kode room terdiri dari 5 karakter.'); codeEl.focus(); return; }
        run(() => joinRoom(c, n), $('#join'), 'Mencari\u2026');
      };
      codeEl.onkeydown = e => { if (e.key === 'Enter') $('#join').click(); };
      nameEl.onkeydown = e => { if (e.key === 'Enter') { if (codeEl.value.length === 5) $('#join').click(); else $('#create').click(); } };
    }
    checkResume();
  }
  function showErr(m) { const el = $('#err'); if (el) el.textContent = m || ''; }

  async function checkResume() {
    await S.netReady;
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
    for (let i = 0; i < (S.net.mode === 'relay' ? 0 : 6); i++) {
      const exists = await S.net.get(`rooms/${code}/meta`);
      if (!exists) break;
      code = genCode();
    }
    const pid = uid(), now = S.net.now();
    try {
      await S.net.set(`rooms/${code}`, {
        meta: { hostId: pid, createdAt: now, perLevel: 5, gen: 0, mode: 'solo', teams: 2 },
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
    if (!room || !room.meta) throw new Error(S.net.mode === 'demo'
      ? `Room ${code} tidak ditemukan. Di Mode Demo, room hanya bisa dibuka dari perangkat yang sama.`
      : `Room ${code} tidak ditemukan. Cek lagi kodenya, atau minta host membuat room baru.`);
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
      if (modeOf(room) === 'duel' && list.filter(([, p]) => p.online !== false).length >= 2) throw new Error('Room ini sedang mode 1 vs 1 dan sudah berisi 2 pemain.');
      pid = uid();
      const np = newPlayer(name, S.net.now());
      if (modeOf(room) === 'team') np.team = smallestTeam(room);
      try { await S.net.set(`rooms/${code}/players/${pid}`, np); } catch (e) { throw friendlyError(e); }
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
    S.code = code; S.pid = pid; S.name = name; S.answered = {}; S.screen = ''; S.gen = -1; S.reactSeen = null;
    sess.set({ code, pid, name });
    try { history.replaceState(null, '', location.pathname + keepQuery({ room: code })); } catch (e) { /* abaikan */ }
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
    try { history.replaceState(null, '', location.pathname + keepQuery()); } catch (e) { /* abaikan */ }
    params.delete('room');
    renderHome();
  }

  function kicked(msg) {
    sess.del();
    S.code = null;
    try { history.replaceState(null, '', location.pathname + keepQuery()); } catch (e) { /* abaikan */ }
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
    showReactions(room);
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
        const ds = $('#duelStrip'); if (ds) ds.innerHTML = duelStripHTML(r);
        break;
      }
      case 'reveal': fillReveal(st, r); break;
      case 'levelEnd': fillLevelEnd(st, r); break;
      case 'intro': { const ds = $('#duelStrip'); if (ds) ds.innerHTML = duelStripHTML(r); break; }
      case 'final': fillFinal(r); break;
    }
  }

  /* ================= Reaksi emoji ================= */
  const reactBarHTML = () => `<div class="reacts" role="group" aria-label="Kirim reaksi">${REACTIONS.map(e => `<button class="react" data-e="${e}" aria-label="Kirim reaksi ${e}">${e}</button>`).join('')}</div>`;
  let lastReactAt = 0;
  function sendReact(e) {
    if (!S.code || Date.now() - lastReactAt < 700) return;
    lastReactAt = Date.now();
    S.net.update(`rooms/${S.code}/players/${S.pid}`, { react: { e, t: S.net.now() } }).catch(logErr);
  }
  function showReactions(room) {
    const first = !S.reactSeen; if (first) S.reactSeen = {};
    players(room).forEach(p => {
      const r = p.react; if (!r || !r.t) return;
      if ((S.reactSeen[p.id] || 0) >= r.t) return;
      S.reactSeen[p.id] = r.t;
      if (!first && S.net.now() - r.t < 6000 && REACTIONS.indexOf(r.e) >= 0) bubble(p.id === S.pid ? 'Kamu' : p.name, r.e);
    });
  }
  function bubble(name, e) {
    const layer = document.getElementById('reactLayer'); if (!layer) return;
    while (layer.children.length > 5) layer.firstChild.remove();
    const d = document.createElement('div'); d.className = 'rb';
    d.innerHTML = `<span class="rb-e">${esc(e)}</span><span class="rb-n">${esc(name)}</span>`;
    d.style.setProperty('--x', (Math.random() * 40 - 20).toFixed(0) + 'px');
    layer.appendChild(d); setTimeout(() => d.remove(), 2800);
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
    const r = S.room, t = S.net.now(); const g = r.game || {}; const mode = modeOf(r);
    const ranks = {}; ranked(r).forEach((p, i) => { ranks[p.id] = i + 1; });
    const scores = {}, gained = {};
    players(r).forEach(p => { scores[p.id] = p.score || 0; gained[p.id] = (p.score || 0) - ((g.lastScores || {})[p.id] || 0); });
    const wins = Object.assign({}, g.wins || {}); let lw = '';
    if (mode === 'duel') {
      const d = duelists(r);
      if (d.length === 2 && gained[d[0].id] !== gained[d[1].id]) { lw = gained[d[0].id] > gained[d[1].id] ? d[0].id : d[1].id; wins[lw] = (wins[lw] || 0) + 1; }
    } else if (mode === 'team') {
      const tg = teamStats(r).filter(x => x.members.length).map(x => ({ i: x.i, v: x.members.reduce((a, p) => a + (gained[p.id] || 0), 0) / x.members.length })).sort((a, b) => b.v - a.v);
      if (tg.length > 1 && tg[0].v > tg[1].v) { lw = 't' + tg[0].i; wins[lw] = (wins[lw] || 0) + 1; }
    }
    go({ phase: 'levelEnd', level, at: t, until: t + Math.round(LEVEL_END_MS * SPEED), prev: g.lastRanks || null, gained, lw },
      { 'game/lastRanks': ranks, 'game/lastScores': scores, 'game/wins': wins });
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

  const resetFor = (upd, id) => Object.keys(RESET_FIELDS).forEach(k => { upd[`players/${id}/${k}`] = RESET_FIELDS[k]; });

  function startProblem(r) {
    const on = players(r).filter(p => p.online !== false); const mode = modeOf(r);
    if (mode === 'duel' && on.length !== 2) return `Mode 1 vs 1 butuh tepat 2 pemain online (sekarang ${on.length}).`;
    if (mode === 'team' && teamStats(r).filter(t => t.members.some(p => p.online !== false)).length < 2) return 'Minimal 2 tim harus berisi pemain. Minta teman pindah tim, atau tekan Acak tim.';
    return '';
  }

  function startGame() {
    const r = S.room; const per = (r.meta && r.meta.perLevel) || 5;
    if (startProblem(r)) { toast(startProblem(r)); return; }
    const G = buildGame(per, r.game || {});
    const upd = { game: { questions: G.questions, levels: G.levels, used: G.used, lastTypes: G.lastTypes } };
    players(r).forEach(p => resetFor(upd, p.id));
    S.room.game = upd.game; // supaya qState/introState bisa dipakai segera
    go(introState(1), upd);
  }

  function replay() {
    const r = S.room; const g = r.game || {};
    // riwayat soal & jenis level disimpan agar ronde berikutnya terasa baru
    const upd = { game: { used: g.used || [], lastTypes: g.lastTypes || [] }, 'meta/gen': ((r.meta && r.meta.gen) || 0) + 1 };
    Object.entries(r.players || {}).forEach(([id, p]) => {
      if (!p || !p.name || p.online === false) { upd['players/' + id] = null; return; }
      resetFor(upd, id);
    });
    go({ phase: 'lobby' }, upd);
  }

  /* ================= Aksi lobby: mode & tim ================= */
  function balanceUpd(list, n, upd) { list.forEach((p, k) => { upd[`players/${p.id}/team`] = k % n; }); return upd; }
  function setMode(m) {
    const r = S.room; const upd = { 'meta/mode': m };
    if (m === 'team') balanceUpd(players(r).sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0)), teamCount(r), upd);
    S.net.update(`rooms/${S.code}`, upd).catch(logErr);
  }
  function setTeamCount(n) {
    const r = S.room; const upd = { 'meta/teams': n };
    const c = Array(n).fill(0); const over = [];
    players(r).forEach(p => { const t = typeof p.team === 'number' ? p.team : 0; if (t < n) c[t]++; else over.push(p); });
    over.forEach(p => { const t = c.indexOf(Math.min.apply(null, c)); c[t]++; upd[`players/${p.id}/team`] = t; });
    S.net.update(`rooms/${S.code}`, upd).catch(logErr);
  }
  function shuffleTeams() {
    const r = S.room; const on = shuffle(players(r).filter(p => p.online !== false));
    S.net.update(`rooms/${S.code}`, balanceUpd(on, teamCount(r), {})).then(() => toast('Tim sudah diacak.')).catch(logErr);
  }
  const joinTeam = i => S.net.update(`rooms/${S.code}/players/${S.pid}`, { team: i }).catch(logErr);

  /* ================= Gelar & penghargaan ================= */
  // Peringkat terakhir dapat gelar khusus bila pemain minimal 4 orang
  function titleFor(i, n, r) {
    if (modeOf(r || S.room) === 'duel') return DUEL_TITLES[Math.min(i, DUEL_TITLES.length - 1)] || TITLE_REST;
    if (TITLE_LAST && n >= 4 && i === n - 1) return TITLE_LAST;
    return TITLES[i] || TITLE_REST;
  }
  function awardsOf(r) {
    const list = players(r); const out = [];
    const combo = list.filter(p => (p.best || 0) >= 3).sort((a, b) => b.best - a.best)[0];
    if (combo) out.push({ t: 'Raja Combo', who: combo, v: `${combo.best} benar beruntun` });
    const fast = list.filter(p => (p.correct || 0) >= 3 && p.tsum).map(p => Object.assign({ avg: p.tsum / p.correct }, p)).sort((a, b) => a.avg - b.avg)[0];
    if (fast) out.push({ t: 'Si Kilat', who: fast, v: `rata-rata ${fast.avg.toFixed(1).replace('.', ',')} detik per jawaban benar` });
    return out;
  }

  /* ================= Komponen tampilan ================= */
  function topbar(level) {
    const total = (S.room && S.room.game && S.room.game.levels && S.room.game.levels.length) || LEVEL_COUNT;
    const segs = Array.from({ length: total }, (_, i) => `<i class="seg ${i + 1 < level ? 'done' : i + 1 === level ? 'now' : ''}"></i>`).join('');
    const m = me();
    return `<header class="top">
      <div class="segs" role="img" aria-label="Level ${level} dari ${total}">${segs}</div>
      <div class="me"><span class="me-name">${modeOf(S.room) === 'team' ? `<i class="tdot" style="background:${TEAMS[teamOf(S.room, m)].color}"></i>${esc(TEAMS[teamOf(S.room, m)].name)}, ` : ''}${esc(m.name)}</span><span class="me-score" id="myScore">${fmt(m.score)}</span></div>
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
      const ttl = opt.titles ? `<span class="ttl">${esc(titleFor(i, list.length, r).t)}</span>` : '';
      return `<li class="${p.id === S.pid ? 'mine' : ''} ${p.online === false ? 'off' : ''}">
        <span class="rk">${rank}</span>${avatar(p.name)}<span class="nm">${modeOf(r) === 'team' ? `<i class="tdot" style="background:${TEAMS[teamOf(r, p)].color}" title="${esc(TEAMS[teamOf(r, p)].name)}"></i>` : ''}${esc(p.name)}${tag}${ttl}</span>${mv}<span class="sc">${fmt(p.score)}</span></li>`;
    }).join('');
  }

  function teamBoardHTML(r, opt) {
    opt = opt || {};
    const mine = teamOf(r, me());
    return `<ol class="tboard">${teamStats(r).filter(t => t.members.length).map((t, k) => {
      const g = opt.gained ? Math.round(t.members.reduce((a, p) => a + (opt.gained[p.id] || 0), 0) / t.members.length) : null;
      return `<li class="${t.i === mine ? 'mine' : ''}" style="--tc:${t.color}"><span class="rk">${k + 1}</span>
        <span class="tname">${esc(t.name)}<small>${t.members.length} pemain${opt.titles && TEAM_TITLES[k] ? ', ' + esc(TEAM_TITLES[k].t) : ''}</small></span>
        ${g != null ? `<span class="mv up">+${fmt(g)}</span>` : '<span class="mv"></span>'}<span class="sc">${fmt(t.avg)}</span></li>`;
    }).join('')}</ol>`;
  }
  function duelStripHTML(r) {
    const d = duelists(r); if (d.length < 2) return '';
    const [a, b] = d; const lead = (a.score || 0) - (b.score || 0);
    const side = (p, cls) => `<span class="ds-side ${cls} ${p.id === S.pid ? 'mine' : ''}"><b>${p.id === S.pid ? 'Kamu' : esc(p.name)}</b><span class="tnum">${fmt(p.score)}</span></span>`;
    return `<div class="duel-strip ${lead > 0 ? 'lead-a' : lead < 0 ? 'lead-b' : ''}">${side(a, 'a')}<span class="ds-vs">vs</span>${side(b, 'b')}</div>`;
  }
  // Panel duel: hasil soal (idx) atau hasil level (level)
  function duelPanelHTML(r, opt) {
    const d = duelists(r); if (d.length < 2) return '';
    const wins = (r.game && r.game.wins) || {};
    const card = p => {
      let chip = '';
      if (opt.idx != null) {
        const res = p.lastQ === opt.idx ? p.lastRes : 'timeout';
        chip = res === 'ok' ? `<span class="dchip ok">Benar +${fmt(p.lastPts)}</span>` : res === 'wrong' ? '<span class="dchip bad">Salah</span>' : '<span class="dchip">Waktu habis</span>';
      } else if (opt.gained) chip = `<span class="dchip ok">+${fmt(opt.gained[p.id] || 0)} di level ini</span>`;
      return `<div class="dside ${p.id === S.pid ? 'mine' : ''}">${avatar(p.name)}<p class="dname">${p.id === S.pid ? 'Kamu' : esc(p.name)}</p>${chip}
        <p class="dscore tnum">${fmt(p.score)}</p><p class="dwins">Menang ${wins[p.id] || 0} level</p></div>`;
    };
    const diff = Math.abs((d[0].score || 0) - (d[1].score || 0));
    const leader = (d[0].score || 0) === (d[1].score || 0) ? null : ((d[0].score || 0) > (d[1].score || 0) ? d[0] : d[1]);
    return `<div class="duel">${card(d[0])}<span class="dvs">VS</span>${card(d[1])}</div>
      <p class="duel-lead">${leader ? `${leader.id === S.pid ? 'Kamu' : esc(leader.name)} unggul ${fmt(diff)} poin` : 'Skor masih imbang'}</p>`;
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
          ${S.net.mode === 'demo' ? '<p class="err">Mode Demo aktif: teman di HP lain belum bisa masuk. Muat ulang halaman saat internet stabil.</p>' : ''}
        </section>
        <p class="mode-now" id="modeNow"></p>
        <h2 class="sec-title">Pemain <span class="count" id="pcount"></span></h2>
        <div id="roster"></div>
        ${reactBarHTML()}
        <section id="hostArea"></section>
      </div>`;
    $('#leave').onclick = leaveRoom;
    const link = location.origin + location.pathname + '?room=' + S.code;
    $('#share').onclick = async () => {
      const text = `Ayo battle bahasa Inggris! Gabung room ${S.code} di English Battle:`;
      if (navigator.share) { try { await navigator.share({ title: 'English Battle', text, url: link }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
      copy(link, 'Link room disalin. Tempel di grup chat.');
    };
    $('#copyCode').onclick = () => copy(S.code, 'Kode room disalin.');
    fillLobby(r);
  }

  function fillLobby(r) {
    const list = players(r).sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0));
    const roster = $('#roster'); if (!roster) return;
    const mode = modeOf(r); const per = (r.meta && r.meta.perLevel) || 5;
    const chip = p => `<li class="${p.id === S.pid ? 'mine' : ''} ${p.online === false ? 'off' : ''}">${avatar(p.name)}<span class="pn">${esc(p.name)}</span>${p.id === r.meta.hostId ? '<span class="tag">host</span>' : ''}${p.id === S.pid ? '<span class="tag">kamu</span>' : ''}</li>`;
    $('#pcount').textContent = list.filter(p => p.online !== false).length;
    $('#modeNow').innerHTML = `<b>Mode: ${esc(MODES[mode].name)}</b><span>${esc(MODES[mode].desc)}</span>`;
    if (mode === 'team') {
      const n = teamCount(r); const myT = teamOf(r, me());
      roster.innerHTML = `<div class="teams">${Array.from({ length: n }, (_, i) => {
        const mem = list.filter(p => teamOf(r, p) === i);
        return `<div class="team-card ${i === myT ? 'mine' : ''}" style="--tc:${TEAMS[i].color}">
          <div class="tc-head"><span class="tc-name">${esc(TEAMS[i].name)}</span><span class="tc-count">${mem.length} pemain</span></div>
          <ul class="plist tc-members">${mem.map(chip).join('') || '<li class="tc-empty">Belum ada anggota</li>'}</ul>
          ${i === myT ? '<p class="tc-you">Timmu</p>' : `<button class="btn tc-join" data-team="${i}">Pindah ke sini</button>`}
        </div>`;
      }).join('')}</div>`;
      $$('[data-team]', roster).forEach(b => { b.onclick = () => joinTeam(+b.dataset.team); });
    } else {
      roster.innerHTML = `<ul class="plist">${list.map(chip).join('')}</ul>`;
    }
    const area = $('#hostArea');
    if (isHost()) {
      const problem = startProblem(r); const n = list.filter(p => p.online !== false).length;
      area.innerHTML = `
        <div class="host-panel">
          <div>
            <p class="seg-label" id="modeLbl">Mode permainan</p>
            <div class="segmented" role="group" aria-labelledby="modeLbl">
              ${Object.keys(MODES).map(k => `<button data-mode="${k}" aria-pressed="${k === mode}">${esc(MODES[k].name)}</button>`).join('')}
            </div>
          </div>
          ${mode === 'team' ? `<div>
            <p class="seg-label" id="teamLbl">Jumlah tim</p>
            <div class="team-row">
              <div class="segmented" role="group" aria-labelledby="teamLbl">${[2, 3, 4].map(v => `<button data-teams="${v}" aria-pressed="${v === teamCount(r)}">${v} tim</button>`).join('')}</div>
              <button class="btn" id="shuffle">Acak tim</button>
            </div>
          </div>` : ''}
          <div>
            <p class="seg-label" id="perLbl">Jumlah soal per level</p>
            <div class="segmented" role="group" aria-labelledby="perLbl">
              ${[3, 5, 7].map(v => `<button data-per="${v}" aria-pressed="${v === per}">${v} soal<small>\u00b1${estimateMinutes(v)} menit</small></button>`).join('')}
            </div>
          </div>
          <button class="btn primary block" id="start" ${problem ? 'disabled' : ''}>Mulai battle</button>
          <p class="${problem ? 'err' : 'muted small'}">${problem ? esc(problem) : (n < 2 ? 'Bagikan link agar teman bisa masuk. Kamu juga bisa mulai sendiri untuk mencoba.' : `${n} pemain siap. Total ${per * LEVEL_COUNT} soal, jenis level diacak setiap ronde.`)}</p>
        </div>`;
      $$('[data-mode]', area).forEach(b => { b.onclick = () => { if (b.dataset.mode !== mode) setMode(b.dataset.mode); }; });
      $$('[data-teams]', area).forEach(b => { b.onclick = () => setTeamCount(+b.dataset.teams); });
      const sh = $('#shuffle'); if (sh) sh.onclick = shuffleTeams;
      $$('[data-per]', area).forEach(b => { b.onclick = () => S.net.update(`rooms/${S.code}/meta`, { perLevel: +b.dataset.per }).catch(logErr); });
      $('#start').onclick = () => { $('#start').disabled = true; startGame(); };
    } else {
      const host = r.players[r.meta.hostId];
      area.innerHTML = `<div class="wait-note"><span class="dots">Menunggu ${esc(host ? host.name : 'host')} memulai battle</span><span>${esc(MODES[mode].name)}, ${per} soal per level, sekitar ${estimateMinutes(per)} menit.</span></div>`;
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
      case 'odd': return `<p class="ask">Tiga kata punya kesamaan. Mana yang <b>tidak satu kelompok</b>?</p>`;
      case 'emojiword': return `<p class="ask">Kata apa yang digambarkan emoji ini?</p><p class="emoji" role="img" aria-label="Emoji">${esc(q.emoji)}</p>`;
      case 'makedo': return `<p class="ask">Pilih yang tepat: <b>make</b> atau <b>do</b>?</p><h2 class="word">${blankify(q.text)}</h2>`;
      case 'prep': return `<p class="ask">Pilih kata depan yang tepat</p><p class="sentence">${blankify(q.text)}</p>`;
      case 'riddle': return `<p class="ask">Teka-teki! Apa jawabannya?</p><p class="sentence">${esc(q.text)}</p>`;
      case 'translate': return `<p class="ask">Pilih terjemahan bahasa Inggris yang benar</p><p class="sentence">\u201c${esc(q.text)}\u201d</p>`;
      case 'response': return `<p class="ask">Pilih balasan yang paling tepat</p><p class="sentence">\u201c${esc(q.text)}\u201d</p>`;
      case 'define': return `<p class="ask">Kata apa yang sesuai definisi ini?</p><p class="sentence">${esc(q.text)}</p>`;
      case 'verb': return `<p class="ask">Tulis bentuk <b>${q.kind === 'pp' ? 'past participle (V3)' : 'past tense (V2)'}</b> dari</p><h2 class="word"><span class="hl">${esc(q.word)}</span></h2><p class="hint"><b>Arti:</b> ${esc(q.hint)}</p>`;
      case 'listen': {
        const can = !!window.speechSynthesis;
        return `<p class="ask">Dengarkan, lalu pilih kalimat yang kamu dengar</p>
          ${can ? `<div class="audio-row"><button class="btn" id="play">Putar suara</button><button class="btn" id="slow">Putar pelan</button></div>`
                : `<p class="hint">Perangkat ini tidak mendukung suara, jadi kalimatnya ditampilkan: <b>${esc(q.audio)}</b></p>`}`;
      }
    }
    return '';
  }

  function answerHTML(q) {
    const keys = 'ABCD';
    switch (q.t) {
      case 'tf':
      case 'makedo':
        return `<div class="opts tf">${q.opts.map((o, i) => `<button class="opt" data-i="${i}">${esc(o)}</button>`).join('')}</div>`;
      case 'scramble':
      case 'builder':
        return `<div class="build" id="build" aria-live="polite"></div>
          <div class="tiles ${q.t === 'builder' ? 'words' : ''}" id="tiles">${q.tiles.map((t, i) => `<button class="tile" data-i="${i}">${esc(t)}</button>`).join('')}</div>
          <div class="act-row"><button class="btn" id="undo">Hapus</button><button class="btn primary" id="send" disabled>Kirim jawaban</button></div>`;
      case 'spelling':
      case 'verb':
        return `<div class="spell"><input type="text" id="spell" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" placeholder="${q.t === 'verb' ? 'Ketik jawaban di sini' : 'Ketik ejaan di sini'}" aria-label="Jawaban"><button class="btn primary block" id="send">Kirim jawaban</button></div>`;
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
      ${modeOf(r) === 'duel' ? `<div id="duelStrip">${duelStripHTML(r)}</div>` : ''}
      <div class="qmeta"><span>Level ${st.level}: ${esc(L.name)}</span><span class="tnum">Soal ${n} dari ${L.count}</span></div>
      ${L.type === 'mix' ? `<p class="qtype">Jenis soal: ${esc(LV_BY_TYPE[q.t].name)}</p>` : ''}
      <div class="timer"><div class="timer-track"><div class="timer-bar" id="tbar"></div></div><span class="timer-num" id="tnum" aria-label="Sisa waktu"></span></div>
      ${q.gold ? '<p class="gold">Soal Emas <span>poin dikali 2</span></p>' : ''}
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
    if (q.t === 'listen') {
      const play = $('#play'), slow = $('#slow');
      if (play) play.onclick = () => speak(q.audio, 0.9);
      if (slow) slow.onclick = () => speak(q.audio, 0.6);
      setTimeout(() => speak(q.audio, 0.9), 350);
    }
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
        if (q.t === 'makedo') { if (k === 'm') i = 0; else if (k === 'd') i = 1; }
        if (i >= 0 && i < btns.length) { e.preventDefault(); choose(i); }
      };
      return;
    }
    if (q.t === 'spelling' || q.t === 'verb') {
      const inp = $('#spell'), send = $('#send');
      const doSend = () => {
        const v = inp.value.trim(); if (!v) { inp.focus(); return; }
        inp.disabled = true; send.disabled = true;
        submitAnswer([q.ans].concat(q.alt || []).some(a => norm(a) === norm(v)), v);
      };
      send.onclick = doSend;
      inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); doSend(); } };
      if (q.t === 'verb') { setTimeout(() => inp.focus({ preventScroll: true }), 50); return; }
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
    const pts = (base + bonus) * (q.gold ? 2 : 1);
    S.answered[idx] = { ok: isCorrect, pick, pts, bonus, streak };
    S.keyHandler = null;
    S.net.update(`rooms/${S.code}/players/${S.pid}`, {
      score: (m.score || 0) + pts, streak, best: Math.max(m.best || 0, streak), correct: (m.correct || 0) + (isCorrect ? 1 : 0),
      ans: (m.ans || 0) + 1, tsum: Math.round(((m.tsum || 0) + (isCorrect ? el / 1000 : 0)) * 10) / 10,
      lastQ: idx, lastRes: isCorrect ? 'ok' : 'wrong', lastPts: pts, lastPick: String(pick), lastMs: Math.round(el)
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
    const q = r.game.questions[st.idx]; const m = me(); const mode = modeOf(r);
    if ((m.lastQ == null ? -1 : m.lastQ) < st.idx && !S.answered[st.idx]) {
      S.net.update(`rooms/${S.code}/players/${S.pid}`, { streak: 0, lastQ: st.idx, lastRes: 'timeout', lastPts: 0, lastPick: '' }).catch(logErr);
    }
    const R = myResult(st, r);
    const titles = { ok: 'Benar', wrong: 'Belum tepat', timeout: 'Waktu habis' };
    const isLastOfLevel = (() => { const L = r.game.levels[st.level - 1]; return st.idx >= L.start + L.count - 1; })();
    const two = q.t === 'tf' || q.t === 'makedo';
    let body = '';
    if (q.opts) {
      const pickIdx = R.pick === '' || R.pick == null ? -1 : +R.pick;
      const keys = 'ABCD';
      body = `${revealPrompt(q)}
        <div class="opts ${two ? 'tf' : ''}">${q.opts.map((o, i) => {
          const cls = i === q.ans ? 'is-correct' : (i === pickIdx ? 'is-wrong' : 'dim');
          return two
            ? `<button class="opt ${cls}" data-i="${i}" disabled>${esc(o)}<span class="cnt" data-c="${i}"></span></button>`
            : `<button class="opt ${cls}" data-i="${i}" disabled><span class="key">${keys[i]}</span><span class="otxt">${esc(o)}</span><span class="cnt" data-c="${i}"></span></button>`;
        }).join('')}</div>`;
    } else {
      const correct = q.t === 'builder' ? q.full : q.ans;
      body = `${revealPrompt(q)}
        <div class="rv-answer">
          ${R.res === 'wrong' ? `<p><span class="lbl">Jawabanmu</span><span class="val bad">${esc(R.pick)}</span></p>` : ''}
          <p><span class="lbl">Jawaban yang benar</span><span class="val ok">${esc(correct)}</span></p>
        </div>`;
    }
    const sub = R.res === 'ok'
      ? (q.gold ? 'Soal Emas, poinmu dikali 2' : (R.bonus ? `Termasuk bonus combo +${fmt(R.bonus)}` : 'Makin cepat, makin besar poinnya'))
      : (q.gold ? 'Soal Emas lolos. Combo kembali ke nol' : 'Combo kembali ke nol');
    app.innerHTML = `
      ${topbar(st.level)}
      ${mode === 'duel' ? `<div id="duelStrip">${duelStripHTML(r)}</div>` : ''}
      <div class="result ${R.res} ${q.gold ? 'is-gold' : ''}">
        <div><p class="r-title">${titles[R.res]}</p><p class="r-sub">${sub}</p></div>
        <p class="r-pts">+${fmt(R.pts)}</p>
      </div>
      ${body}
      ${q.exp ? `<p class="exp">${esc(q.exp)}</p>` : ''}
      <p class="stat" id="rvStat"></p>
      <div id="rvPanel"></div>
      ${reactBarHTML()}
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
      case 'odd': return `<p class="rv-prompt">Kata yang tidak satu kelompok</p>`;
      case 'emojiword': return `<p class="rv-prompt">Kata dari <b>${esc(q.emoji)}</b></p>`;
      case 'makedo': return `<p class="rv-prompt"><b>${esc(q.text.replace(/_{3,}/, q.opts[q.ans]))}</b></p>`;
      case 'prep': return `<p class="rv-prompt">${esc(q.text.replace(/_{3,}/, q.opts[q.ans]))}</p>`;
      case 'riddle': return `<p class="rv-prompt">${esc(q.text)}</p>`;
      case 'translate': return `<p class="rv-prompt">Terjemahan dari \u201c${esc(q.text)}\u201d</p>`;
      case 'response': return `<p class="rv-prompt">Balasan untuk \u201c${esc(q.text)}\u201d</p>`;
      case 'define': return `<p class="rv-prompt">${esc(q.text)}</p>`;
      case 'listen': return `<p class="rv-prompt">Kalimat yang diucapkan</p>`;
      case 'verb': return `<p class="rv-prompt">${q.kind === 'pp' ? 'V3 (past participle)' : 'V2 (past tense)'} dari <b>${esc(q.word)}</b></p>`;
    }
    return '';
  }

  function fillReveal(st, r) {
    const q = r.game.questions[st.idx]; const mode = modeOf(r);
    const all = players(r).filter(p => p.online !== false || p.lastQ === st.idx);
    const done = all.filter(p => p.lastQ === st.idx && (p.lastRes === 'ok' || p.lastRes === 'wrong'));
    const okP = done.filter(p => p.lastRes === 'ok');
    const fast = okP.filter(p => typeof p.lastMs === 'number').sort((a, b) => a.lastMs - b.lastMs)[0];
    const s = $('#rvStat');
    if (s) s.innerHTML = `${okP.length} dari ${all.length} pemain menjawab benar.${fast && all.length > 1 ? ` Tercepat: <b>${esc(fast.id === S.pid ? 'kamu' : fast.name)}</b>, ${secs(fast.lastMs)} detik.` : ''}`;
    if (q.opts) $$('.cnt').forEach(el => {
      const n = done.filter(p => String(p.lastPick) === el.dataset.c).length;
      el.textContent = n ? n + ' orang' : '';
    });
    const panel = $('#rvPanel');
    if (panel) {
      if (mode === 'duel') panel.innerHTML = duelPanelHTML(r, { idx: st.idx });
      else if (mode === 'team') panel.innerHTML = `<h2 class="sec-title">Klasemen tim <span class="count">rata-rata poin</span></h2>${teamBoardHTML(r)}<ol class="board">${boardHTML(r, { limit: 3 })}</ol>`;
      else panel.innerHTML = `<ol class="board">${boardHTML(r, { limit: 5 })}</ol>`;
    }
    const ds = $('#duelStrip'); if (ds) ds.innerHTML = duelStripHTML(r);
    const sc = $('#myScore'); if (sc) sc.textContent = fmt(me().score);
  }

  /* ================= Akhir level ================= */
  function renderLevelEnd(st, r) {
    const G = r.game; const next = G.levels[st.level];
    app.innerHTML = `
      ${topbar(st.level)}
      <h1 class="lv-done">Level ${st.level} selesai</h1>
      <p class="lv-winner" id="lvWinner"></p>
      <p class="lv-next">${next ? `Berikutnya: <b>Level ${next.lv}, ${esc(next.name)}</b>` : 'Berikutnya: <b>hasil akhir dan podium</b>'}</p>
      <div id="lePanel"></div>
      ${reactBarHTML()}
      ${isHost() ? `<div class="host-row"><button class="btn primary" id="skip">${next ? 'Lanjut sekarang' : 'Lihat hasil akhir'}</button></div>` : ''}
      <p class="next-note">Lanjut otomatis dalam <b class="js-count"></b> detik</p>`;
    const sk = $('#skip');
    if (sk) sk.onclick = () => { sk.disabled = true; if (S.busySeq < 0 && S.room.state.phase === 'levelEnd') advanceFromLevelEnd(st.level); };
    fillLevelEnd(st, r);
  }

  function fillLevelEnd(st, r) {
    const mode = modeOf(r); const gained = st.gained || {};
    const w = $('#lvWinner'), panel = $('#lePanel'); if (!panel) return;
    if (mode === 'duel') {
      const lw = st.lw && r.players && r.players[st.lw];
      w.innerHTML = lw ? `Level ini dimenangkan <b>${st.lw === S.pid ? 'kamu' : esc(lw.name)}</b>` : 'Level ini berakhir imbang';
      panel.innerHTML = duelPanelHTML(r, { gained });
    } else if (mode === 'team') {
      const t = st.lw && st.lw.charAt(0) === 't' ? TEAMS[+st.lw.slice(1)] : null;
      w.innerHTML = t ? `Level ini dimenangkan <b style="color:${t.color}">${esc(t.name)}</b>` : 'Level ini berakhir imbang antar tim';
      panel.innerHTML = `<h2 class="sec-title">Klasemen tim <span class="count">rata-rata poin</span></h2>${teamBoardHTML(r, { gained })}
        <h2 class="sec-title">Klasemen pemain</h2><ol class="board">${boardHTML(r, { prev: st.prev })}</ol>`;
    } else {
      const star = players(r).filter(p => (gained[p.id] || 0) > 0).sort((a, b) => (gained[b.id] || 0) - (gained[a.id] || 0))[0];
      w.innerHTML = star && players(r).length > 1 ? `Bintang level ini: <b>${star.id === S.pid ? 'kamu' : esc(star.name)}</b>, +${fmt(gained[star.id])} poin` : '';
      panel.innerHTML = `<ol class="board">${boardHTML(r, { prev: st.prev })}</ol>`;
    }
  }

  /* ================= Hasil akhir ================= */
  function renderFinal(st, r) {
    app.innerHTML = `
      <div class="bar"><span class="brand-sm">English Battle</span><span class="muted small">Room ${esc(S.code)}, ${esc(MODES[modeOf(r)].name)}</span></div>
      <div class="final-head"><h1 id="champ"></h1><p id="champSub"></p></div>
      <div id="finalTop"></div>
      <section class="mytitle" id="mytitle" aria-live="polite"></section>
      <div class="mystats" id="mystats"></div>
      <ul class="awards" id="awards"></ul>
      <div id="finalBoard"></div>
      ${reactBarHTML()}
      <div class="final-actions">
        ${isHost() ? '<button class="btn primary block" id="again">Main lagi dengan soal baru</button>' : '<p class="wait-note"><span class="dots">Menunggu host memulai ronde baru</span></p>'}
        <div class="row"><button class="btn" id="copyRes">Salin hasil</button><button class="btn" id="leave">Keluar room</button></div>
      </div>`;
    const again = $('#again'); if (again) again.onclick = () => { again.disabled = true; replay(); };
    $('#leave').onclick = leaveRoom;
    $('#copyRes').onclick = () => copy(resultText(S.room), 'Hasil disalin. Tempel di grup chat.');
    fillFinal(r);
  }

  function resultText(r) {
    const list = ranked(r); const mode = modeOf(r);
    const medal = ['\uD83E\uDD47', '\uD83E\uDD48', '\uD83E\uDD49'];
    let out = `English Battle, hasil room ${S.code} (${MODES[mode].name})\n\n`;
    if (mode === 'team') {
      out += teamStats(r).filter(t => t.members.length).map((t, i) => `${medal[i] || (i + 1) + '.'} ${t.name}: rata-rata ${fmt(t.avg)} poin${TEAM_TITLES[i] ? ', \u201c' + TEAM_TITLES[i].t + '\u201d' : ''} (${t.members.map(p => p.name).join(', ')})`).join('\n') + '\n\n';
    }
    if (mode === 'duel') {
      const d = list.slice(0, 2); const wins = (r.game && r.game.wins) || {};
      out += d.map((p, i) => `${medal[i]} ${p.name}: ${fmt(p.score)} poin, menang ${wins[p.id] || 0} level, \u201c${titleFor(i, d.length, r).t}\u201d`).join('\n');
    } else {
      out += list.map((p, i) => `${medal[i] || (i + 1) + '.'} ${p.name}: ${fmt(p.score)} poin, gelar \u201c${titleFor(i, list.length, r).t}\u201d`).join('\n');
    }
    const aw = awardsOf(r).map(a => `${a.t}: ${a.who.name} (${a.v})`);
    return out + (aw.length ? '\n\n' + aw.join('\n') : '');
  }

  function fillFinal(r) {
    const list = ranked(r); const mode = modeOf(r);
    const total = (r.game && r.game.questions && r.game.questions.length) || 0;
    const h = $('#champ'); if (!h) return;
    const top = $('#finalTop');
    const m = me(); const myRank = list.findIndex(p => p.id === S.pid) + 1;
    if (mode === 'team') {
      const teams = teamStats(r).filter(t => t.members.length); const win = teams[0]; const mine = teamOf(r, m);
      h.textContent = win ? (win.i === mine ? 'Timmu menang!' : `${win.name} menang!`) : 'Battle selesai';
      $('#champSub').textContent = win ? `Rata-rata ${fmt(win.avg)} poin per anggota` : '';
      const sig = teams.map(t => t.i + ':' + t.avg).join('|');
      if (top.dataset.sig !== sig) {
        top.dataset.sig = sig;
        top.innerHTML = `<ol class="team-podium">${teams.map((t, k) => `
          <li class="${t.i === mine ? 'mine' : ''} ${k === 0 ? 'first' : ''}" style="--tc:${t.color}">
            <span class="tp-rank">${k + 1}</span>
            <div class="tp-body"><p class="tp-name">${esc(t.name)}</p>${TEAM_TITLES[k] ? `<p class="tp-title">${esc(TEAM_TITLES[k].t)}</p>` : ''}
              <p class="tp-members">${t.members.map(p => esc(p.name)).join(', ')}</p></div>
            <span class="tp-score tnum">${fmt(t.avg)}</span>
          </li>`).join('')}</ol>
          ${list[0] ? `<p class="mvp">MVP ronde ini: <b>${list[0].id === S.pid ? 'kamu' : esc(list[0].name)}</b>, ${fmt(list[0].score)} poin</p>` : ''}`;
      }
    } else if (mode === 'duel') {
      const d = list.slice(0, 2); const tie = d.length === 2 && (d[0].score || 0) === (d[1].score || 0);
      const wins = (r.game && r.game.wins) || {};
      h.textContent = d.length < 2 ? 'Battle selesai' : tie ? 'Seri!' : (d[0].id === S.pid ? 'Kamu menang!' : `${d[0].name} menang!`);
      $('#champSub').textContent = d.length === 2 ? `${fmt(d[0].score)} lawan ${fmt(d[1].score)} poin` : '';
      const card = (p, i) => `<div class="vs-side ${i === 0 && !tie ? 'win' : ''} ${p.id === S.pid ? 'mine' : ''}">${avatar(p.name)}
        <p class="vs-name">${esc(p.name)}</p><p class="vs-title">${esc(titleFor(tie ? 0 : i, 2, r).t)}</p>
        <p class="vs-score tnum">${fmt(p.score)}</p><p class="vs-wins">Menang ${wins[p.id] || 0} level, ${p.correct || 0} benar</p></div>`;
      const sig = d.map(p => p.id + p.score).join('|');
      if (top.dataset.sig !== sig) { top.dataset.sig = sig; top.innerHTML = d.length === 2 ? `<div class="vs-card">${card(d[0], 0)}<span class="vs-mid">VS</span>${card(d[1], 1)}</div>` : ''; }
    } else {
      const champ = list[0];
      h.textContent = champ ? (champ.id === S.pid ? 'Kamu juaranya!' : `${champ.name} juaranya!`) : 'Battle selesai';
      $('#champSub').textContent = champ ? `${fmt(champ.score)} poin dari ${total} soal` : '';
      const slot = (p, place) => p
        ? `<div class="pod p${place} ${p.id === S.pid ? 'mine' : ''}">${avatar(p.name)}<p class="pname">${esc(p.name)}</p><p class="ptitle">${esc(titleFor(place - 1, list.length, r).t)}</p><p class="pscore">${fmt(p.score)}</p><div class="block"><span class="place">${place}</span></div></div>`
        : `<div class="pod p${place} empty"><div class="block"></div></div>`;
      const sig = list.slice(0, 3).map(p => p.id + p.score).join('|');
      if (top.dataset.sig !== sig) { top.dataset.sig = sig; top.innerHTML = `<div class="podium">${slot(list[1], 2) + slot(list[0], 1) + slot(list[2], 3)}</div>`; }
    }
    const tie = mode === 'duel' && list.length >= 2 && (list[0].score || 0) === (list[1].score || 0);
    const myT = myRank ? titleFor(tie ? 0 : myRank - 1, mode === 'duel' ? 2 : list.length, r) : null;
    $('#mytitle').innerHTML = myT ? `<p class="mt-label">Gelarmu di ronde ini</p><p class="mt-name"><span class="hl">${esc(myT.t)}</span></p><p class="mt-desc">${esc(myT.d || '')}</p>` : '';
    $('#mystats').innerHTML = `
      <div><b>#${myRank || '-'}</b><span>Peringkatmu</span></div>
      <div><b>${m.correct || 0}/${total}</b><span>Benar</span></div>
      <div><b>${m.best || 0}</b><span>Combo terbaik</span></div>`;
    $('#awards').innerHTML = awardsOf(r).map(a => `<li class="${a.who.id === S.pid ? 'mine' : ''}"><b>${esc(a.t)}</b><span>${esc(a.who.name)}, ${esc(a.v)}</span></li>`).join('');
    $('#finalBoard').innerHTML = mode === 'duel' ? '' : `<h2 class="sec-title">Peringkat dan gelar</h2><ol class="board">${boardHTML(r, { titles: true })}</ol>`;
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

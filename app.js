/* =========================================================
   다인쌤 공략집 — 앱 로직
   - 저장소: Firebase Firestore 실시간 동기화(firebase-config.js 값이 채워졌을 때)
            또는 localStorage 데모 모드(값이 비어 있을 때 자동 폴백)
   - 모든 사용자 입력은 textContent 로만 렌더링합니다 (XSS 차단).
   ========================================================= */
(function () {
  'use strict';

  /* ---------------------------------------------------------
     0. 상수 · 설정
     --------------------------------------------------------- */
  var ADMIN_EMAIL = String(window.ADMIN_EMAIL || 'rlaekdls0202@gmail.com').trim().toLowerCase();
  var LS_KEY = 'dain-guide-notes-v1';
  var MAX_LEN = 300;
  var COOLDOWN_MS = 5000;
  var FIREBASE_VERSION = '10.14.1';
  var FIREBASE_CDN = 'https://www.gstatic.com/firebasejs/' + FIREBASE_VERSION + '/';

  var STAGES = [
    { id: 1, title: '3월 첫날 체크리스트', question: '새 학기 첫날, 이건 미리 챙기면 좋아!', tile: '#E6E0FA', icon: 'firstday' },
    { id: 2, title: '다인쌤 공략법', question: '다인쌤과 한 해 잘 지내는 나만의 꿀팁이 있다면?', tile: '#F9DCE8', icon: 'apple' },
    { id: 3, title: '다인쌤의 첫인상', question: '처음 만났을 때 다인쌤은 어땠고, 알고 보니 어땠어?', tile: '#FFF3CC', icon: 'smiley' },
    { id: 4, title: '다인쌤이 좋아하는 것 / 싫어하는 것', question: '다인쌤의 소소한 취향과 조심할 점을 알려 줘!', tile: '#DFF0E8', icon: 'pencil' },
    { id: 5, title: '수업·수행평가 생존법', question: '다인쌤 수업과 수행평가, 이렇게 하면 살아남는다!', tile: '#E6E0FA', icon: 'book' },
    { id: 6, title: '시험 기간 공부 꿀팁', question: '시험 기간, 이렇게 준비하면 좋아!', tile: '#FFF3CC', icon: 'bulb' },
    { id: 7, title: '학교생활 꿀팁', question: '급식·매점·야자까지, 미리 알면 좋은 학교생활 꿀팁은?', tile: '#DFF0E8', icon: 'school' },
    { id: 8, title: '지친 날 열어 봐', question: '힘들고 지칠 때, 선배가 건네는 한마디', tile: '#F9DCE8', icon: 'heart' },
    { id: 9, title: '내년에 이 글을 볼 후배들에게 한마디', question: '내년 이 반에 올 후배에게 남기는 응원 한마디!', tile: '#FFF3CC', icon: 'star' }
  ];
  var STAGE_BY_ID = {};
  STAGES.forEach(function (s) { STAGE_BY_ID[s.id] = s; });

  /* 데모(localStorage) 모드에서만 로드되는 미리보기용 예시 쪽지 9개 */
  var DEMO_SEED = [
    { stageId: 1, text: '첫날엔 실내화랑 필통, 그리고 웃는 얼굴만 챙겨 가면 돼! 자리는 먼저 앉는 사람이 임자야 ㅎㅎ' },
    { stageId: 2, text: '쉬는 시간에 궁금한 걸 직접 물어보러 가면 정말 친절하게 알려 주셔요. 아침 인사도 잊지 마세요!' },
    { stageId: 3, text: '첫날엔 되게 무서운 선생님인 줄 알았는데, 알고 보면 제일 웃긴 선생님이야. 긴장 안 해도 돼!' },
    { stageId: 4, text: '다인쌤은 따뜻한 말 한마디를 참 좋아하신대. 대신 수업 시간에 엎드려 자는 건 정말 싫어하시니까 고개는 꼭 들고 있자!' },
    { stageId: 5, text: '수행평가는 안내문을 받자마자 할 일을 3개로 쪼개 적어 두면 마감 전날 밤을 새지 않아도 돼. 풀이 과정도 끝까지 쓰기!' },
    { stageId: 6, text: '시험 2주 전부터는 학교 프린트부터 다시 봐. 다인쌤이 강조한 부분이 진짜 나와!' },
    { stageId: 7, text: '매점은 2교시 쉬는 시간에 가면 줄이 제일 짧아. 야자 끝나고 나면 급식실 옆 자판기가 우리 반 인기 스팟이야!' },
    { stageId: 8, text: '오늘은 좀 힘들었어도 넌 이미 충분히 잘하고 있어. 오늘 밤은 푹 쉬고, 내일의 너에게 맛있는 거 꼭 사 주기!' },
    { stageId: 9, text: '이 반은 생각보다 훨씬 따뜻해. 걱정하지 말고 첫날 먼저 인사해 봐. 그 한마디로 1년이 편해질 거야!' }
  ];


  /* ---------------------------------------------------------
     1. 아이콘 · 일러스트 (귀여운 파스텔 스타일)
     --------------------------------------------------------- */
  /* 스테이지 타일·UI 아이콘은 이모지 글리프로 그려요. (키 이름은 예전 그대로 유지) */
  var ICON_GLYPHS = {
    chat: '💬',
    firstday: '🎒',
    school: '🏫',
    apple: '🍎',
    book: '📚',
    bulb: '💡',
    camera: '📸',
    heart: '💗',
    smiley: '😊',
    pencil: '✏️',
    star: '⭐',
    envelope: '✉️',
    heartLogo: '💌',
    megaphone: '📣',
    screen: '🖥️',
    screenW: '🖥️',
    pencilSm: '✏️',
    x: '✕',
    lock: '🔒'
  };

  function iconHtml(name) {
    var glyph = ICON_GLYPHS[name] || '';
    return '<span class="ic" aria-hidden="true">' + glyph + '</span>';
  }

  /* 히어로 오른쪽에 놓이는 둥근 파스텔 학교 건물 (교실 · 시계탑 · 깃발 · 동그란 나무 2그루) */
  function buildSchoolSvg() {
    var plum = '#3B2D4A';
    return '' +
      '<svg viewBox="0 0 300 170" role="img" aria-hidden="true" focusable="false">' +
      '  <defs>' +
      '    <linearGradient id="schWall" x1="0" y1="0" x2="0" y2="1">' +
      '      <stop offset="0" stop-color="#FFFDF8"/>' +
      '      <stop offset="1" stop-color="#FFF3E4"/>' +
      '    </linearGradient>' +
      '  </defs>' +
      '  <ellipse cx="150" cy="160" rx="126" ry="9" fill="#E6E0FA" opacity="0.75"/>' +
      '  <g>' +
      '    <rect x="28" y="118" width="9" height="34" rx="4.5" fill="#D9B79C"/>' +
      '    <circle cx="32" cy="104" r="23" fill="#BFE3D0"/>' +
      '    <circle cx="24" cy="98" r="13" fill="#DFF0E8"/>' +
      '    <circle cx="40" cy="112" r="12" fill="#A9D6C2" opacity="0.8"/>' +
      '  </g>' +
      '  <g>' +
      '    <rect x="264" y="124" width="8" height="28" rx="4" fill="#D9B79C"/>' +
      '    <circle cx="268" cy="112" r="19" fill="#C7E6D6"/>' +
      '    <circle cx="262" cy="107" r="11" fill="#E6F4EC"/>' +
      '  </g>' +
      '  <rect x="46" y="76" width="92" height="78" rx="16" fill="url(#schWall)" stroke="' + plum + '" stroke-width="5"/>' +
      '  <rect x="162" y="76" width="92" height="78" rx="16" fill="url(#schWall)" stroke="' + plum + '" stroke-width="5"/>' +
      '  <path d="M38 82 Q40 56 66 54 L120 54 Q146 56 148 82 Z" fill="#F9DCE8" stroke="' + plum + '" stroke-width="5" stroke-linejoin="round"/>' +
      '  <path d="M152 82 Q154 56 180 54 L234 54 Q260 56 262 82 Z" fill="#F9DCE8" stroke="' + plum + '" stroke-width="5" stroke-linejoin="round"/>' +
      '  <path d="M118 156 L118 70 Q118 46 150 42 Q182 46 182 70 L182 156 Z" fill="#FFFDF8" stroke="' + plum + '" stroke-width="5" stroke-linejoin="round"/>' +
      '  <path d="M112 68 Q116 20 150 18 Q184 20 188 68 Z" fill="#E6E0FA" stroke="' + plum + '" stroke-width="5" stroke-linejoin="round"/>' +
      '  <circle cx="150" cy="84" r="16" fill="#FFF3CC" stroke="' + plum + '" stroke-width="4.5"/>' +
      '  <path d="M150 74 L150 84 L158 88" fill="none" stroke="' + plum + '" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' +
      '  <path d="M150 18 L150 4" stroke="' + plum + '" stroke-width="4.5" stroke-linecap="round"/>' +
      '  <path d="M152 4 Q170 2 180 10 Q168 14 152 14 Z" fill="#F9DCE8" stroke="' + plum + '" stroke-width="4" stroke-linejoin="round"/>' +
      '  <g fill="#D7EAF8" stroke="' + plum + '" stroke-width="4">' +
      '    <rect x="60" y="92" width="20" height="22" rx="8"/>' +
      '    <rect x="88" y="92" width="20" height="22" rx="8"/>' +
      '    <rect x="186" y="92" width="20" height="22" rx="8"/>' +
      '    <rect x="214" y="92" width="20" height="22" rx="8"/>' +
      '  </g>' +
      '  <g stroke="' + plum + '" stroke-width="3" stroke-linecap="round" opacity="0.55">' +
      '    <path d="M70 98 L70 108 M61 103 L79 103"/>' +
      '    <path d="M98 98 L98 108 M89 103 L107 103"/>' +
      '    <path d="M196 98 L196 108 M187 103 L205 103"/>' +
      '    <path d="M224 98 L224 108 M215 103 L233 103"/>' +
      '  </g>' +
      '  <path d="M136 154 L136 124 Q136 108 150 108 Q164 108 164 124 L164 154 Z" fill="#E6E0FA" stroke="' + plum + '" stroke-width="4.5" stroke-linejoin="round"/>' +
      '  <circle cx="158" cy="134" r="2.6" fill="' + plum + '"/>' +
      '  <path d="M104 40 l3.2 8 8 3.2 -8 3.2 -3.2 8 -3.2 -8 -8 -3.2 8 -3.2z" fill="#FFF3CC" stroke="' + plum + '" stroke-width="2" stroke-linejoin="round"/>' +
      '  <path d="M216 30 c2.4 -4.4 8.6 -3 8.6 2.2 0 4.2 -5.2 7.4 -8.6 10 -3.4 -2.6 -8.6 -5.8 -8.6 -10 0 -5.2 6.2 -6.6 8.6 -2.2z" fill="#F9DCE8" stroke="' + plum + '" stroke-width="2.4" stroke-linejoin="round"/>' +
      '</svg>';
  }

  /* 도착한 쪽지 배너 마스코트 — 쪽지를 물고 오는 크림색 강아지 '코코' */
  function cocoArt() {
    var plum = '#3B2D4A';
    return '' +
      '<svg viewBox="0 0 120 120" role="img" aria-hidden="true" focusable="false">' +
      '  <ellipse cx="60" cy="109" rx="36" ry="6" fill="#E6E0FA" opacity="0.8"/>' +
      '  <path d="M92 88 Q108 84 104 68" fill="none" stroke="' + plum + '" stroke-width="12" stroke-linecap="round"/>' +
      '  <path d="M92 88 Q108 84 104 68" fill="none" stroke="#FFF6E6" stroke-width="6" stroke-linecap="round"/>' +
      '  <rect x="34" y="66" width="54" height="38" rx="19" fill="#FFF6E6" stroke="' + plum + '" stroke-width="4"/>' +
      '  <rect x="40" y="96" width="18" height="10" rx="5" fill="#FFF6E6" stroke="' + plum + '" stroke-width="4"/>' +
      '  <rect x="66" y="96" width="18" height="10" rx="5" fill="#FFF6E6" stroke="' + plum + '" stroke-width="4"/>' +
      '  <ellipse cx="26" cy="48" rx="12" ry="20" fill="#E9C9A8" stroke="' + plum + '" stroke-width="4" transform="rotate(14 26 48)"/>' +
      '  <ellipse cx="94" cy="48" rx="12" ry="20" fill="#E9C9A8" stroke="' + plum + '" stroke-width="4" transform="rotate(-14 94 48)"/>' +
      '  <circle cx="60" cy="46" r="30" fill="#FFF6E6" stroke="' + plum + '" stroke-width="4"/>' +
      '  <ellipse cx="60" cy="58" rx="13" ry="10" fill="#FFFDF8"/>' +
      '  <circle cx="49" cy="44" r="3.6" fill="' + plum + '"/>' +
      '  <circle cx="71" cy="44" r="3.6" fill="' + plum + '"/>' +
      '  <circle cx="50" cy="43" r="1.2" fill="#FFFFFF"/>' +
      '  <circle cx="72" cy="43" r="1.2" fill="#FFFFFF"/>' +
      '  <ellipse cx="60" cy="54" rx="4.2" ry="3.2" fill="' + plum + '"/>' +
      '  <path d="M60 57 Q60 63 53 63 M60 57 Q60 63 67 63" fill="none" stroke="' + plum + '" stroke-width="2.6" stroke-linecap="round"/>' +
      '  <ellipse cx="41" cy="54" rx="5" ry="3" fill="#F9DCE8"/>' +
      '  <ellipse cx="79" cy="54" rx="5" ry="3" fill="#F9DCE8"/>' +
      '  <g transform="rotate(-8 60 86)">' +
      '    <rect x="39" y="64" width="42" height="28" rx="7" fill="#FFF3CC" stroke="' + plum + '" stroke-width="3.6"/>' +
      '    <path d="M41 68 L60 81 L79 68" fill="none" stroke="' + plum + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
      '    <path d="M60 87 C57.5 83.5 53 82.6 53 79 C53 76.4 56.6 75.6 60 78 C63.4 75.6 67 76.4 67 79 C67 82.6 62.5 83.5 60 87 Z" fill="#F9A8C4"/>' +
      '  </g>' +
      '</svg>';
  }

  function hydrateStaticIcons(root) {
    (root || document).querySelectorAll('[data-icon]').forEach(function (node) {
      var name = node.getAttribute('data-icon');
      node.textContent = ICON_GLYPHS[name] || '';
      node.setAttribute('aria-hidden', 'true');
    });
  }

  /* ---------------------------------------------------------
     2. 작은 도우미
     --------------------------------------------------------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function el(tag, className, text) {
    var n = document.createElement(tag);
    if (className) n.className = className;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function fmtDateTime(ts) {
    var d = new Date(ts);
    return d.getFullYear() + '. ' + (d.getMonth() + 1) + '. ' + d.getDate() + '. ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function stamp() {
    var d = new Date();
    return '' + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '-' + pad2(d.getHours()) + pad2(d.getMinutes());
  }
  function isVisible(note) { return note && !note.hidden; }
  function visibleNotes() {
    return store.notes.filter(isVisible).sort(function (a, b) {
      return (a.createdAt - b.createdAt) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    });
  }
  function notesForStage(id) {
    return visibleNotes().filter(function (n) { return n.stageId === id; });
  }

  /* ---------------------------------------------------------
     3. 상태
     --------------------------------------------------------- */
  var state = {
    stage: 1,
    lastStage: 1,
    arrivedId: null,
    newlyAdded: null,
    all: { q: '', stage: 'all' },
    write: { stageId: 1, cooldownUntil: 0, submitting: false, cooldownTimer: 0 },
    confirmOpen: false,
    adminError: ''
  };
  var pres = { open: false, stageId: null, list: [], idx: 0, shuffled: false };
  var lastFocus = null;

  /* ---------------------------------------------------------
     4. 저장소 (Firebase ↔ localStorage 데모)
     --------------------------------------------------------- */
  var store = {
    mode: 'demo',          // 'demo' | 'firebase'
    status: 'ready',       // 'ready' | 'error'
    fallback: false,       // Firebase 설정은 있었지만 연결 실패 → 로컬 폴백
    notes: [],
    adminUser: null,
    _subs: [],
    _authSubs: [],
    onChange: function (fn) { this._subs.push(fn); },
    emit: function () { this._subs.forEach(function (fn) { fn(); }); },
    onAuthChange: function (fn) { this._authSubs.push(fn); fn(this.adminUser); },
    _emitAuth: function () { this._authSubs.forEach(function (fn) { fn(store.adminUser); }); },
    isAdmin: function () {
      if (this.mode === 'demo') return true;
      return !!(this.adminUser && this.adminUser.email.toLowerCase() === ADMIN_EMAIL && this.adminUser.verified);
    },
    /* 아래 메서드들은 initDemo() / initFirebase() 에서 채워진다 */
    addNote: function () { return Promise.reject(new Error('not-ready')); },
    deleteNote: function () { return Promise.reject(new Error('not-ready')); },
    setHidden: function () { return Promise.reject(new Error('not-ready')); },
    clearSeeds: function () { return Promise.resolve(0); },
    signInAdmin: function () { return Promise.resolve({ ok: false, message: 'demo' }); },
    signOutAdmin: function () { return Promise.resolve(); }
  };

  /* ---- localStorage 데모 저장소 ---- */
  var lsUsable = true;
  function lsRead() {
    try { return window.localStorage.getItem(LS_KEY); } catch (e) { lsUsable = false; return null; }
  }
  function lsWrite(arr) {
    try { window.localStorage.setItem(LS_KEY, JSON.stringify(arr)); }
    catch (e) { lsUsable = false; }
  }
  function normalizeNote(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var stageId = Number(raw.stageId);
    if (!STAGE_BY_ID[stageId]) return null;
    var text = typeof raw.text === 'string' ? raw.text : '';
    if (!text.trim()) return null;
    var ts = Number(raw.createdAt);
    if (!isFinite(ts) || ts <= 0) ts = Date.now();
    return {
      id: String(raw.id || ('n' + ts.toString(36) + Math.random().toString(36).slice(2, 6))),
      stageId: stageId,
      text: text,
      createdAt: ts,
      hidden: !!raw.hidden,
      seed: !!raw.seed
    };
  }
  function parseStoredNotes(raw) {
    try {
      var arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return [];
      return arr.map(normalizeNote).filter(Boolean);
    } catch (e) { return []; }
  }
  function initDemo() {
    store.mode = 'demo';
    store.status = 'ready';
    var raw = lsRead();
    if (raw === null) {
      var now = Date.now();
      var seeded = DEMO_SEED.map(function (s, idx) {
        return {
          id: 'seed-' + (idx + 1),
          stageId: s.stageId,
          text: s.text,
          createdAt: now - (DEMO_SEED.length - idx) * 60000,
          hidden: false,
          seed: true
        };
      });
      lsWrite(seeded);
      store.notes = seeded;
    } else {
      store.notes = parseStoredNotes(raw);
    }

    store.addNote = function (payload) {
      var note = {
        id: 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        stageId: payload.stageId,
        text: payload.text,
        createdAt: Date.now(),
        hidden: false,
        seed: false
      };
      store.notes = store.notes.concat([note]);
      lsWrite(store.notes);
      store.emit();
      return Promise.resolve(note);
    };
    store.deleteNote = function (id) {
      store.notes = store.notes.filter(function (n) { return n.id !== id; });
      lsWrite(store.notes);
      store.emit();
      return Promise.resolve();
    };
    store.setHidden = function (id, hidden) {
      store.notes = store.notes.map(function (n) {
        return n.id === id ? Object.assign({}, n, { hidden: !!hidden }) : n;
      });
      lsWrite(store.notes);
      store.emit();
      return Promise.resolve();
    };
    store.clearSeeds = function () {
      var before = store.notes.length;
      store.notes = store.notes.filter(function (n) { return !n.seed; });
      lsWrite(store.notes);
      store.emit();
      return Promise.resolve(before - store.notes.length);
    };

    /* 다른 탭에서 쪽지가 바뀌면 이 탭도 바로 갱신 (데모 실시간 흉내) */
    window.addEventListener('storage', function (e) {
      if (store.mode !== 'demo') return;
      if (e.key !== LS_KEY) return;
      store.notes = parseStoredNotes(e.newValue || '[]');
      store.emit();
    });
  }

  /* ---- Firebase Firestore + Auth ---- */
  function getFirebaseConfig() {
    var c = window.FIREBASE_CONFIG || {};
    var need = ['apiKey', 'authDomain', 'projectId', 'appId'];
    var ok = need.every(function (k) {
      return typeof c[k] === 'string' && c[k].trim() !== '' && !/YOUR_|XXXX|여기에/i.test(c[k]);
    });
    return ok ? c : null;
  }

  function initFirebase(cfg) {
    return Promise.all([
      import(FIREBASE_CDN + 'firebase-app.js'),
      import(FIREBASE_CDN + 'firebase-firestore.js'),
      import(FIREBASE_CDN + 'firebase-auth.js')
    ]).then(function (mods) {
      var appMod = mods[0], fsMod = mods[1], authMod = mods[2];
      var app = appMod.initializeApp(cfg);
      var db = fsMod.getFirestore(app);
      var auth = authMod.getAuth(app);
      var notesCol = fsMod.collection(db, 'notes');
      var q = fsMod.query(notesCol, fsMod.orderBy('createdAt', 'asc'));

      store.mode = 'firebase';
      store.status = 'ready';

      fsMod.onSnapshot(q, function (snap) {
        if (store.mode !== 'firebase') return;
        store.notes = snap.docs.map(function (d) {
          var v = d.data() || {};
          var ts = Date.now();
          if (v.createdAt && typeof v.createdAt.toMillis === 'function') ts = v.createdAt.toMillis();
          return {
            id: d.id,
            stageId: Number(v.stageId),
            text: typeof v.text === 'string' ? v.text : '',
            hidden: !!v.hidden,
            createdAt: ts,
            seed: false
          };
        }).filter(function (n) { return STAGE_BY_ID[n.stageId] && n.text.trim(); });
        store.status = 'ready';
        store.emit();
      }, function (err) {
        if (store.mode !== 'firebase') return;
        console.warn('[Firestore] 구독 오류:', err && err.message ? err.message : err);
        store.status = 'error';
        store.emit();
      });

      store.addNote = function (payload) {
        return fsMod.addDoc(notesCol, {
          stageId: payload.stageId,
          text: payload.text,
          createdAt: fsMod.serverTimestamp(),
          hidden: false
        }).then(function (ref) { return { id: ref.id }; });
      };
      store.deleteNote = function (id) {
        return fsMod.deleteDoc(fsMod.doc(db, 'notes', id));
      };
      store.setHidden = function (id, hidden) {
        return fsMod.updateDoc(fsMod.doc(db, 'notes', id), { hidden: !!hidden });
      };
      store.clearSeeds = function () { return Promise.resolve(0); };

      authMod.onAuthStateChanged(auth, function (user) {
        if (store.mode !== 'firebase') return;
        store.adminUser = user ? {
          uid: user.uid,
          email: user.email || '',
          verified: !!user.emailVerified
        } : null;
        store._emitAuth();
      });

      store.signInAdmin = function () {
        var provider = new authMod.GoogleAuthProvider();
        return authMod.signInWithPopup(auth, provider).then(function () {
          return { ok: true };
        }).catch(function (err) {
          return { ok: false, code: (err && err.code) || '', message: (err && err.message) || String(err) };
        });
      };
      store.signOutAdmin = function () {
        return authMod.signOut(auth).catch(function () {});
      };
    });
  }

  /* ---------------------------------------------------------
     5. 오버레이 · 포커스 관리
     --------------------------------------------------------- */
  var OVERLAYS = ['stageOverlay', 'writeOverlay', 'allOverlay', 'adminOverlay'];

  function anyModalOpen() {
    return OVERLAYS.some(function (id) {
      var node = document.getElementById(id);
      return node && !node.hidden;
    });
  }
  function syncScrollLock() {
    var lock = anyModalOpen() || state.confirmOpen || pres.open;
    document.documentElement.classList.toggle('no-scroll', lock);
    document.body.classList.toggle('no-scroll', lock);
  }
  function showOverlay(id) {
    var node = document.getElementById(id);
    if (!node) return;
    node.hidden = false;
    syncScrollLock();
  }
  function closeOverlay(id) {
    var node = document.getElementById(id);
    if (!node || node.hidden) return;
    node.hidden = true;
    syncScrollLock();
    if (!anyModalOpen() && !state.confirmOpen && !pres.open) restoreFocus();
  }
  function closeAllOverlays() {
    OVERLAYS.forEach(function (id) {
      var node = document.getElementById(id);
      if (node) node.hidden = true;
    });
    syncScrollLock();
  }
  function restoreFocus() {
    if (lastFocus && typeof lastFocus.focus === 'function' && document.body.contains(lastFocus)) {
      try { lastFocus.focus({ preventScroll: true }); } catch (e) {}
    }
    lastFocus = null;
  }
  function rememberFocus() {
    var active = document.activeElement;
    if (active && active !== document.body) lastFocus = active;
  }

  /* ---------------------------------------------------------
     6. 토스트 · 확인 대화상자
     --------------------------------------------------------- */
  function showToast(text) {
    var wrap = document.getElementById('toastWrap');
    wrap.innerHTML = ''; /* 한 번에 토스트 하나만 보여줘요 */
    var t = el('div', 'toast');
    var tick = el('span', 'tick', '✓');
    t.appendChild(tick);
    t.appendChild(document.createTextNode(text));
    wrap.appendChild(t);
    setTimeout(function () {
      t.classList.add('out');
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 260);
    }, 2400);
  }

  var confirmResolve = null;
  function askConfirm(opts) {
    return new Promise(function (resolve) {
      confirmResolve = resolve;
      state.confirmOpen = true;
      $('#confirmTitle').textContent = opts.title || '확인';
      $('#confirmMsg').textContent = opts.message || '';
      var ok = $('#confirmOk');
      ok.textContent = opts.confirmLabel || '확인';
      ok.className = 'btn btn-sm ' + (opts.danger ? 'btn-red' : 'btn-yellow');
      $('#confirmCancel').textContent = opts.cancelLabel || '취소';
      var layer = $('#confirmOverlay');
      layer.hidden = false;
      syncScrollLock();
      setTimeout(function () { $('#confirmCancel').focus(); }, 20);
    });
  }
  function resolveConfirm(value) {
    if (!confirmResolve) return;
    var fn = confirmResolve;
    confirmResolve = null;
    state.confirmOpen = false;
    $('#confirmOverlay').hidden = true;
    syncScrollLock();
    fn(value);
  }

  /* ---------------------------------------------------------
     7. 메인 화면 렌더링
     --------------------------------------------------------- */
  // '좋아하는 것 / 싫어하는 것'처럼 '/'로 나뉜 제목은 '/' 뒤에서 의미 단위로 줄을 바꿔요.
  // (.title-br 은 화면 폭에 따라 CSS에서 보이거나 숨겨집니다. 숨기면 일반 공백처럼 이어져요.)
  function appendStageTitle(node, title) {
    title.split(' / ').forEach(function (part, i) {
      if (i === 0) {
        node.appendChild(document.createTextNode(part));
      } else {
        node.appendChild(document.createTextNode(' / '));
        node.appendChild(el('br', 'title-br'));
        node.appendChild(document.createTextNode(part));
      }
    });
    return node;
  }

  function buildMap() {
    var wrap = document.getElementById('stageMap');
    wrap.innerHTML = '';
    var grid = el('div', 'map-grid');
    grid.id = 'mapGrid';

    STAGES.forEach(function (s) {
      var btn = el('button', 'stage-card');
      btn.type = 'button';
      btn.dataset.stage = String(s.id);
      btn.style.gridArea = 'c' + s.id;
      btn.setAttribute('aria-label', 'STAGE ' + pad2(s.id) + ' ' + s.title + ' 쪽지 보기');

      var tile = el('span', 'tile');
      tile.style.background = s.tile;
      tile.innerHTML = iconHtml(s.icon);

      var info = el('span', 'stage-info');
      info.appendChild(el('span', 'stage-label', 'STAGE ' + pad2(s.id)));
      var nameEl = el('span', 'stage-name' + (s.title.length > 13 ? ' long' : ''));
      appendStageTitle(nameEl, s.title);
      info.appendChild(nameEl);
      var num = el('span', 'stage-num');
      num.appendChild(document.createTextNode('쪽지 '));
      num.appendChild(el('span', 'count', '0'));
      num.appendChild(document.createTextNode('개'));
      info.appendChild(num);

      btn.appendChild(tile);
      btn.appendChild(info);
      btn.addEventListener('click', function () { openStage(s.id); });
      grid.appendChild(btn);
    });

    function addPath(cls, area) {
      var p = el('div', 'path ' + cls);
      p.style.gridArea = area;
      p.setAttribute('aria-hidden', 'true');
      grid.appendChild(p);
    }
    ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].forEach(function (a) { addPath('path-h', a); });
    ['v1', 'v2'].forEach(function (a) { addPath('path-v', a); });
    for (var i = 1; i <= 8; i++) addPath('path-m', 'm' + i);

    wrap.appendChild(grid);
  }

  function renderCounts() {
    var vis = visibleNotes();
    var counts = {};
    vis.forEach(function (n) { counts[n.stageId] = (counts[n.stageId] || 0) + 1; });
    $$('.stage-card').forEach(function (card) {
      var id = Number(card.dataset.stage);
      var c = card.querySelector('.count');
      if (c) c.textContent = String(counts[id] || 0);
    });
    var total = document.getElementById('totalCount');
    if (total) total.textContent = String(vis.length);
    return counts;
  }

  function renderArrived(force) {
    var vis = visibleNotes();
    var sep = $('#arrivedSep');
    var stageEl = $('#arrivedStage');
    var textEl = $('#arrivedText');
    var btn = $('#btnAnother');

    if (!vis.length) {
      state.arrivedId = null;
      sep.hidden = true;
      stageEl.textContent = '';
      textEl.textContent = '아직 도착한 쪽지가 없어요. 첫 쪽지를 남겨 주세요!';
      btn.disabled = true;
      return;
    }

    var note = null;
    for (var i = 0; i < vis.length; i++) { if (vis[i].id === state.arrivedId) { note = vis[i]; break; } }
    if (!note || force) {
      var pool = vis;
      if (note && vis.length > 1) pool = vis.filter(function (n) { return n.id !== note.id; });
      note = pool[Math.floor(Math.random() * pool.length)];
      state.arrivedId = note.id;
    }
    var st = STAGE_BY_ID[note.stageId];
    sep.hidden = false;
    stageEl.textContent = st.title;
    textEl.textContent = note.text;
    btn.disabled = vis.length < 2;
  }

  function renderModeBadge() {
    var badge = $('#modeBadge');
    var notice = $('#demoNotice');
    badge.hidden = false;
    badge.innerHTML = '';
    var dot = el('span', 'dot');
    if (store.mode === 'firebase') {
      if (store.status === 'error') {
        badge.className = 'mode-badge error';
        badge.appendChild(dot);
        badge.appendChild(document.createTextNode('Firestore 연결 오류 — firestore.rules 게시 여부를 확인해 주세요'));
      } else {
        badge.className = 'mode-badge live';
        badge.appendChild(dot);
        badge.appendChild(document.createTextNode('실시간 동기화 중 · Firebase Firestore'));
      }
      notice.hidden = true;
      return;
    }
    badge.className = 'mode-badge demo';
    badge.appendChild(dot);
    badge.appendChild(document.createTextNode(
      store.fallback
        ? (lsUsable === false ? '데모 모드(메모리) · Firebase 연결 실패로 로컬 저장'
          : '데모 모드 · Firebase 연결 실패로 이 브라우저에만 저장돼요')
        : (lsUsable === false ? '데모 모드(메모리) · 브라우저 저장소를 사용할 수 없어요'
          : '데모 모드 · 이 브라우저에만 저장돼요 (localStorage)')
    ));
    var seedCount = store.notes.filter(function (n) { return n.seed; }).length;
    if (seedCount > 0) {
      notice.hidden = false;
      notice.textContent = seedCount === DEMO_SEED.length
        ? '미리보기용 예시 쪽지 9개가 들어 있어요 — 관리 모드에서 한 번에 비울 수 있어요'
        : '미리보기용 예시 쪽지 ' + seedCount + '개가 들어 있어요 — 관리 모드에서 한 번에 비울 수 있어요';
    } else {
      notice.hidden = true;
    }
  }

  /* ---------------------------------------------------------
     8. 스테이지 모달
     --------------------------------------------------------- */
  function noteCard(note, badgeText, stageTagEl) {
    var card = el('article', 'note-card');
    var top = el('div', 'note-tags');
    if (stageTagEl) top.appendChild(stageTagEl);
    if (badgeText) top.appendChild(el('span', 'note-badge' + (stageTagEl ? ' sm' : ''), badgeText));
    card.appendChild(top);
    card.appendChild(el('p', 'note-text', note.text));
    return card;
  }
  function stageTagEl(stage) {
    var t = el('span', 'note-tag', pad2(stage.id) + ' ' + stage.title);
    t.style.background = stage.tile;
    return t;
  }
  function emptyState(big, sub, btnLabel, onBtn) {
    var box = el('div', 'empty');
    box.appendChild(el('p', 'empty-big', big));
    if (sub) box.appendChild(el('p', 'empty-sub', sub));
    if (btnLabel && onBtn) {
      var b = el('button', 'btn btn-yellow btn-sm', btnLabel);
      b.type = 'button';
      b.addEventListener('click', onBtn);
      box.appendChild(b);
    }
    return box;
  }

  function openStage(id) {
    rememberFocus();
    closeAllOverlays();
    state.stage = id;
    renderStageModal(false);
    showOverlay('stageOverlay');
    var sc = $('#stageScroll');
    if (sc) sc.scrollTop = 0;
    setTimeout(function () {
      var x = $('#stageOverlay .modal-x');
      if (x) x.focus({ preventScroll: true });
    }, 30);
  }

  function renderStageModal(keepScroll) {
    var s = STAGE_BY_ID[state.stage];
    if (!s) return;
    var notes = notesForStage(s.id);
    var sc = $('#stageScroll');
    var prevScroll = keepScroll && sc ? sc.scrollTop : 0;

    $('#stageLabel').textContent = 'STAGE ' + pad2(s.id);
    var tile = $('#stageTile');
    tile.style.background = s.tile;
    tile.innerHTML = iconHtml(s.icon);
    var titleEl = $('#stageTitle');
    titleEl.textContent = '';
    appendStageTitle(titleEl, s.title);
    $('#stageCount').textContent = notes.length + '개';
    $('#stageQuestion').textContent = s.question;

    var grid = $('#stageNotes');
    grid.innerHTML = '';
    if (!notes.length) {
      grid.appendChild(emptyState(
        '아직 쪽지가 없어요',
        '이 주제의 첫 번째 쪽지를 남겨 보세요!',
        '첫 쪽지 남기기',
        function () { openWrite(s.id); }
      ));
    } else {
      notes.forEach(function (n, i) {
        grid.appendChild(noteCard(n, '쪽지 ' + pad2(i + 1), null));
      });
    }

    if (sc) {
      if (keepScroll) {
        var hasNew = state.newlyAdded && notes.some(function (n) { return n.id === state.newlyAdded; });
        sc.scrollTop = hasNew ? sc.scrollHeight : prevScroll;
      } else {
        sc.scrollTop = 0;
      }
    }
  }

  function stepStage(delta) {
    var next = state.stage + delta;
    if (next > 9) next = 1;
    if (next < 1) next = 9;
    state.stage = next;
    renderStageModal(false);
  }

  /* ---------------------------------------------------------
     9. 쪽지 남기기
     --------------------------------------------------------- */
  function buildWriteChips() {
    var wrap = document.getElementById('writeStageChips');
    wrap.innerHTML = '';
    STAGES.forEach(function (s) {
      var b = el('button', 'chip');
      b.type = 'button';
      b.dataset.stage = String(s.id);
      b.style.setProperty('--chip-tile', s.tile);
      b.setAttribute('aria-pressed', 'false');
      b.appendChild(el('b', null, pad2(s.id)));
      b.appendChild(el('span', null, s.title));
      b.addEventListener('click', function () { selectWriteStage(s.id); });
      wrap.appendChild(b);
    });
    selectWriteStage(1);
  }

  function selectWriteStage(id) {
    if (!STAGE_BY_ID[id]) id = 1;
    state.write.stageId = id;
    $$('#writeStageChips .chip').forEach(function (c) {
      c.setAttribute('aria-pressed', String(Number(c.dataset.stage) === id));
    });
    var q = document.getElementById('writeQuestion');
    q.innerHTML = '';
    q.appendChild(el('b', null, 'Q.'));
    q.appendChild(document.createTextNode(' ' + STAGE_BY_ID[id].question));
  }

  function updateWriteCounter() {
    var ta = $('#writeText');
    var len = ta.value.length;
    $('#writeCounter').textContent = String(len);
    $('#writeCounterWrap').classList.toggle('max', len >= MAX_LEN - 20);
  }
  function showWriteMsg(msg) {
    var m = $('#writeMsg');
    m.textContent = msg;
    m.hidden = !msg;
  }
  function hideWriteMsg() { showWriteMsg(''); }

  function refreshCooldownUI() {
    var btn = document.getElementById('writeSubmit');
    if (!btn) return;
    var remain = state.write.cooldownUntil - Date.now();
    if (state.write.submitting) {
      btn.disabled = true;
      btn.textContent = '보내는 중…';
      return;
    }
    if (remain > 0) {
      btn.disabled = true;
      btn.textContent = '잠시 후 다시 보내기 (' + Math.ceil(remain / 1000) + ')';
      if (!state.write.cooldownTimer) {
        state.write.cooldownTimer = window.setInterval(function () {
          if (Date.now() >= state.write.cooldownUntil) {
            window.clearInterval(state.write.cooldownTimer);
            state.write.cooldownTimer = 0;
          }
          refreshCooldownUI();
        }, 250);
      }
    } else {
      btn.disabled = false;
      btn.textContent = '쪽지 보내기';
      if (state.write.cooldownTimer) {
        window.clearInterval(state.write.cooldownTimer);
        state.write.cooldownTimer = 0;
      }
    }
  }

  function openWrite(stageId) {
    rememberFocus();
    closeAllOverlays();
    var target = (stageId && STAGE_BY_ID[stageId]) ? stageId : (state.lastStage || 1);
    selectWriteStage(target);
    hideWriteMsg();
    updateWriteCounter();
    refreshCooldownUI();
    showOverlay('writeOverlay');
    setTimeout(function () {
      var ta = $('#writeText');
      if (ta) ta.focus({ preventScroll: true });
    }, 40);
  }

  function handleWriteSubmit(e) {
    if (e) e.preventDefault();
    if (state.write.submitting) return;

    var now = Date.now();
    if (now < state.write.cooldownUntil) {
      var secs = Math.ceil((state.write.cooldownUntil - now) / 1000);
      showWriteMsg('잠시 후 다시 보내 주세요. (' + secs + '초 남음)');
      return;
    }

    var ta = document.getElementById('writeText');
    var text = ta.value.replace(/\r\n/g, '\n').trim();
    if (!text) {
      showWriteMsg('내용을 입력해 주세요. 빈 쪽지는 보낼 수 없어요.');
      ta.classList.remove('shake');
      void ta.offsetWidth;
      ta.classList.add('shake');
      ta.focus();
      return;
    }
    if (text.length > MAX_LEN) {
      showWriteMsg('쪽지는 ' + MAX_LEN + '자까지 적을 수 있어요.');
      return;
    }

    state.write.submitting = true;
    hideWriteMsg();
    refreshCooldownUI();

    var stageId = state.write.stageId;
    store.addNote({ stageId: stageId, text: text }).then(function (note) {
      state.write.submitting = false;
      state.write.cooldownUntil = Date.now() + COOLDOWN_MS;
      state.lastStage = stageId;
      state.newlyAdded = note && note.id ? note.id : null;
      state.arrivedId = note && note.id ? note.id : null;
      ta.value = '';
      updateWriteCounter();
      refreshCooldownUI();
      closeOverlay('writeOverlay');
      showToast('쪽지가 도착했어요!');
      refreshAll();
      state.newlyAdded = null;
    }).catch(function (err) {
      state.write.submitting = false;
      refreshCooldownUI();
      console.warn('[쪽지 저장] 실패:', err && err.message ? err.message : err);
      var code = err && err.code ? String(err.code) : '';
      var msg = '쪽지를 보내지 못했어요. 잠시 후 다시 시도해 주세요.';
      if (code.indexOf('permission-denied') >= 0) msg = '지금은 쪽지를 보낼 수 없어요. (Firestore 규칙을 확인해 주세요)';
      else if (code.indexOf('unavailable') >= 0) msg = '인터넷 연결이 불안정해요. 연결을 확인하고 다시 시도해 주세요.';
      showWriteMsg(msg);
    });
  }

  /* ---------------------------------------------------------
     10. 전체 쪽지 모달
     --------------------------------------------------------- */
  function buildFilterTabs() {
    var wrap = document.getElementById('filterTabs');
    wrap.innerHTML = '';
    function mk(key, label, color) {
      var b = el('button', 'ftab');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', 'false');
      b.dataset.filter = key;
      if (color) {
        var dot = el('span', 'dot');
        dot.style.background = color;
        b.appendChild(dot);
      }
      b.appendChild(el('span', null, label));
      var n = el('span', 'n', '0');
      b.appendChild(n);
      b.addEventListener('click', function () {
        state.all.stage = key === 'all' ? 'all' : Number(key);
        saveAllFilter();
        renderAllModal(false);
        $('#allScroll').scrollTop = 0;
      });
      wrap.appendChild(b);
    }
    mk('all', '전체', null);
    STAGES.forEach(function (s) { mk(String(s.id), pad2(s.id), s.tile); });
  }
  function saveAllFilter() { /* 필터는 모달을 다시 열 때 초기화된다 */ }

  function openAll() {
    rememberFocus();
    closeAllOverlays();
    state.all.q = '';
    state.all.stage = 'all';
    var input = $('#searchInput');
    if (input) input.value = '';
    renderAllModal(false);
    showOverlay('allOverlay');
    $('#allScroll').scrollTop = 0;
    setTimeout(function () {
      var x = $('#allOverlay .modal-x');
      if (x) x.focus({ preventScroll: true });
    }, 30);
  }

  function renderAllModal(keepScroll) {
    var vis = visibleNotes();
    var counts = {};
    vis.forEach(function (n) { counts[n.stageId] = (counts[n.stageId] || 0) + 1; });

    $$('#filterTabs .ftab').forEach(function (tab) {
      var key = tab.dataset.filter;
      var selected = (key === 'all' && state.all.stage === 'all') || (key !== 'all' && Number(key) === state.all.stage);
      tab.setAttribute('aria-selected', String(selected));
      tab.setAttribute('tabindex', selected ? '0' : '-1');
      tab.setAttribute('aria-label', (key === 'all' ? '전체' : 'STAGE ' + key + ' ' + STAGE_BY_ID[Number(key)].title) + ' ' + (key === 'all' ? vis.length : (counts[Number(key)] || 0)) + '개');
      var n = tab.querySelector('.n');
      if (n) n.textContent = String(key === 'all' ? vis.length : (counts[Number(key)] || 0));
    });

    var q = state.all.q.trim().toLowerCase();
    var list = vis.slice().reverse();
    if (state.all.stage !== 'all') list = list.filter(function (n) { return n.stageId === state.all.stage; });
    if (q) {
      list = list.filter(function (n) {
        var st = STAGE_BY_ID[n.stageId];
        return n.text.toLowerCase().indexOf(q) >= 0
          || st.title.toLowerCase().indexOf(q) >= 0
          || ('stage ' + pad2(st.id)).indexOf(q) >= 0;
      });
    }

    var orderMap = new Map();
    var run = {};
    vis.forEach(function (n) {
      run[n.stageId] = (run[n.stageId] || 0) + 1;
      orderMap.set(n.id, run[n.stageId]);
    });

    $('#allCount').textContent = vis.length + '개';
    var grid = document.getElementById('allNotes');
    grid.innerHTML = '';
    if (!list.length) {
      if (!vis.length) {
        grid.appendChild(emptyState('아직 쪽지가 없어요', '첫 번째 쪽지를 남겨 보세요!', '첫 쪽지 남기기', function () { openWrite(1); }));
      } else {
        grid.appendChild(emptyState('조건에 맞는 쪽지가 없어요', '검색어를 바꾸거나 다른 주제 탭을 눌러 보세요.', null, null));
      }
    } else {
      list.forEach(function (n) {
        var st = STAGE_BY_ID[n.stageId];
        grid.appendChild(noteCard(n, '쪽지 ' + pad2(orderMap.get(n.id) || 1), stageTagEl(st)));
      });
    }

    var info = $('#allResultInfo');
    if (q || state.all.stage !== 'all') info.textContent = '검색 결과 ' + list.length + '개';
    else info.textContent = '전체 ' + vis.length + '개';
  }

  /* ---------------------------------------------------------
     11. 관리 모드
     --------------------------------------------------------- */
  function openAdmin() {
    rememberFocus();
    closeAllOverlays();
    state.adminError = '';
    renderAdmin();
    showOverlay('adminOverlay');
    setTimeout(function () {
      var x = $('#adminOverlay .modal-x');
      if (x) x.focus({ preventScroll: true });
    }, 30);
  }

  function renderAdmin() {
    var body = document.getElementById('adminBody');
    var pill = $('#adminModePill');
    var sub = $('#adminSub');
    body.innerHTML = '';
    sub.textContent = '';

    if (store.mode === 'demo') {
      pill.textContent = '데모 모드';
      pill.className = 'mode-pill';
      sub.textContent = '데모 모드에서는 로그인 없이 관리 기능을 체험할 수 있어요. Firebase를 연결하면 지정된 관리자 Google 계정만 사용할 수 있어요.';
      body.appendChild(adminTools(true));
      body.appendChild(adminListEl());
      return;
    }

    if (!store.adminUser) {
      pill.textContent = '관리자 로그인 필요';
      pill.className = 'mode-pill muted';
      body.appendChild(signinBoxEl());
      return;
    }
    if (!store.isAdmin()) {
      pill.textContent = '권한 없음';
      pill.className = 'mode-pill muted';
      sub.textContent = '관리자 권한이 없는 계정으로 로그인돼 있어요.';
      var box = el('div', 'signin-box');
      box.appendChild(el('p', 'big', '관리자 계정이 아니에요'));
      box.appendChild(el('p', 'sub', '쪽지 숨김·삭제와 백업은 지정된 관리자 계정만 사용할 수 있어요. 다른 계정으로 다시 로그인해 주세요.'));
      var outBtn = el('button', 'btn btn-cream btn-sm', '로그아웃하고 다시 로그인');
      outBtn.type = 'button';
      outBtn.addEventListener('click', function () {
        store.signOutAdmin().then(function () { state.adminError = ''; renderAdmin(); });
      });
      box.appendChild(outBtn);
      body.appendChild(box);
      return;
    }

    pill.textContent = '관리자';
    pill.className = 'mode-pill live';
    sub.textContent = '관리자 계정으로 로그인됐어요.';
    body.appendChild(adminTools(false));
    body.appendChild(adminListEl());
  }

  function adminTools(isDemo) {
    var wrap = el('div', 'admin-tools');
    if (isDemo) {
      var seedCount = store.notes.filter(function (n) { return n.seed; }).length;
      var clearBtn = el('button', 'btn btn-cream btn-sm', '예시 쪽지 비우기' + (seedCount ? ' (' + seedCount + '개)' : ''));
      clearBtn.type = 'button';
      clearBtn.disabled = seedCount === 0;
      clearBtn.addEventListener('click', function () {
        askConfirm({
          title: '예시 쪽지를 비울까요?',
          message: '미리보기용 예시 쪽지 ' + seedCount + '개를 한 번에 지워요.\n한 번 비우면 되돌릴 수 없어요.',
          confirmLabel: '비우기',
          danger: true
        }).then(function (yes) {
          if (!yes) return;
          store.clearSeeds().then(function (removed) {
            showToast('예시 쪽지 ' + removed + '개를 비웠어요');
          });
        });
      });
      wrap.appendChild(clearBtn);
    }
    var jsonBtn = el('button', 'btn btn-cream btn-sm', 'JSON 백업');
    jsonBtn.type = 'button';
    jsonBtn.addEventListener('click', backupJson);
    wrap.appendChild(jsonBtn);

    var csvBtn = el('button', 'btn btn-cream btn-sm', 'CSV 백업');
    csvBtn.type = 'button';
    csvBtn.addEventListener('click', backupCsv);
    wrap.appendChild(csvBtn);

    if (!isDemo) {
      var outBtn = el('button', 'btn btn-cream btn-sm', '로그아웃');
      outBtn.type = 'button';
      outBtn.addEventListener('click', function () {
        store.signOutAdmin().then(function () { showToast('로그아웃했어요'); });
      });
      wrap.appendChild(outBtn);
    }
    return wrap;
  }

  function adminListEl() {
    var frag = document.createDocumentFragment();
    var all = store.notes.slice().sort(function (a, b) { return b.createdAt - a.createdAt; });
    var hiddenCount = all.filter(function (n) { return n.hidden; }).length;
    frag.appendChild(el('p', 'admin-stats', '쪽지 전체 ' + all.length + '개 · 공개 ' + (all.length - hiddenCount) + '개 · 숨김 ' + hiddenCount + '개'));

    if (!all.length) {
      frag.appendChild(emptyState('관리할 쪽지가 없어요', '쪽지가 남기면 여기에서 숨김·삭제할 수 있어요.', null, null));
      return frag;
    }

    /* 스테이지별 순번 */
    var orderMap = new Map();
    var run = {};
    visibleNotes().forEach(function (n) {
      run[n.stageId] = (run[n.stageId] || 0) + 1;
      orderMap.set(n.id, run[n.stageId]);
    });

    var list = el('div', 'admin-list');
    all.forEach(function (n) {
      var st = STAGE_BY_ID[n.stageId];
      var row = el('div', 'admin-row' + (n.hidden ? ' hidden-note' : ''));
      var main = el('div', 'admin-row-main');
      var tags = el('div', 'note-tags');
      tags.appendChild(stageTagEl(st));
      if (n.seed) tags.appendChild(el('span', 'note-badge sm hidden-badge', '예시'));
      if (n.hidden) tags.appendChild(el('span', 'note-badge sm hidden-badge', '숨김'));
      main.appendChild(tags);
      main.appendChild(el('p', 'admin-row-text', n.text));
      var order = orderMap.get(n.id);
      main.appendChild(el('p', 'admin-row-meta', fmtDateTime(n.createdAt) + (order ? ' · 쪽지 ' + pad2(order) : '')));
      row.appendChild(main);

      var btns = el('div', 'admin-row-btns');
      var hideBtn = el('button', 'btn btn-cream', n.hidden ? '다시 보이기' : '숨김');
      hideBtn.type = 'button';
      hideBtn.addEventListener('click', function () {
        store.setHidden(n.id, !n.hidden).then(function () {
          showToast(n.hidden ? '쪽지를 다시 보이게 했어요' : '쪽지를 숨겼어요');
        }).catch(function (err) {
          console.warn('[관리] 숨김 변경 실패:', err && err.message ? err.message : err);
          showToast('작업에 실패했어요. 잠시 후 다시 시도해 주세요.');
        });
      });
      var delBtn = el('button', 'btn btn-red', '삭제');
      delBtn.type = 'button';
      delBtn.addEventListener('click', function () {
        var preview = n.text.length > 42 ? n.text.slice(0, 42) + '…' : n.text;
        askConfirm({
          title: '쪽지를 삭제할까요?',
          message: '“' + preview + '”\n삭제한 쪽지는 되돌릴 수 없어요.',
          confirmLabel: '삭제',
          danger: true
        }).then(function (yes) {
          if (!yes) return;
          store.deleteNote(n.id).then(function () {
            showToast('쪽지를 삭제했어요');
          }).catch(function (err) {
            console.warn('[관리] 삭제 실패:', err && err.message ? err.message : err);
            showToast('삭제에 실패했어요. 잠시 후 다시 시도해 주세요.');
          });
        });
      });
      btns.appendChild(hideBtn);
      btns.appendChild(delBtn);
      row.appendChild(btns);
      list.appendChild(row);
    });
    frag.appendChild(list);
    return frag;
  }

  function signinBoxEl() {
    var box = el('div', 'signin-box');
    box.appendChild(el('p', 'big', '관리자 Google 계정으로 로그인해 주세요'));
    var sub = el('p', 'sub');
    sub.textContent = '쪽지 숨김·삭제와 백업은 지정된 관리자 계정만 사용할 수 있어요.';
    box.appendChild(sub);

    var btn = el('button', 'btn btn-navy', 'Google로 로그인');
    btn.type = 'button';
    btn.addEventListener('click', function () {
      if (btn.disabled) return;
      btn.disabled = true;
      btn.textContent = '로그인 창을 여는 중…';
      state.adminError = '';
      store.signInAdmin().then(function (res) {
        btn.disabled = false;
        btn.textContent = 'Google로 로그인';
        if (res && res.ok) return;
        var code = (res && res.code) || '';
        var msg = '로그인하지 못했어요. 잠시 후 다시 시도해 주세요.';
        if (code.indexOf('popup-closed-by-user') >= 0 || code.indexOf('cancelled-popup-request') >= 0) {
          msg = '로그인 창이 닫혔어요. 다시 시도해 주세요.';
        } else if (code.indexOf('unauthorized-domain') >= 0) {
          msg = '이 도메인이 Firebase 승인 도메인에 없어요. SETUP_FIREBASE.md 4단계를 확인해 주세요.';
        } else if (code.indexOf('operation-not-allowed') >= 0) {
          msg = 'Google 로그인이 아직 꺼져 있어요. Authentication에서 Google을 사용 설정해 주세요.';
        } else if (code.indexOf('popup-blocked') >= 0) {
          msg = '팝업이 차단됐어요. 브라우저에서 팝업을 허용해 주세요.';
        } else if (code.indexOf('network-request-failed') >= 0) {
          msg = '네트워크 연결을 확인해 주세요.';
        }
        state.adminError = msg;
        var old = box.querySelector('.admin-err');
        if (old) old.remove();
        box.appendChild(el('p', 'admin-err', msg));
      });
    });
    box.appendChild(btn);
    if (state.adminError) box.appendChild(el('p', 'admin-err', state.adminError));
    return box;
  }

  /* ---- 백업 ---- */
  function csvCell(v) {
    var s = String(v === undefined || v === null ? '' : v);
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function downloadFile(content, name, type) {
    var blob = new Blob([content], { type: type });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }
  function backupRows() {
    return store.notes.slice().sort(function (a, b) { return a.createdAt - b.createdAt; }).map(function (n) {
      return {
        id: n.id,
        stageId: n.stageId,
        stageTitle: STAGE_BY_ID[n.stageId].title,
        text: n.text,
        hidden: !!n.hidden,
        createdAt: new Date(n.createdAt).toISOString()
      };
    });
  }
  function backupJson() {
    var data = backupRows();
    downloadFile(JSON.stringify(data, null, 2), 'dain-guide-notes-' + stamp() + '.json', 'application/json');
    showToast('JSON 백업을 내려받았어요 (' + data.length + '개)');
  }
  function backupCsv() {
    var rows = [['id', 'stage_id', 'stage_title', 'text', 'hidden', 'created_at']];
    backupRows().forEach(function (r) {
      rows.push([r.id, r.stageId, r.stageTitle, r.text, r.hidden ? 'true' : 'false', r.createdAt]);
    });
    var csv = '\uFEFF' + rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n');
    downloadFile(csv, 'dain-guide-notes-' + stamp() + '.csv', 'text/csv;charset=utf-8');
    showToast('CSV 백업을 내려받았어요 (' + (rows.length - 1) + '개)');
  }

  /* ---------------------------------------------------------
     12. 발표 모드
     --------------------------------------------------------- */
  function presentPool() {
    var vis = visibleNotes();
    if (pres.stageId === null) {
      return vis.slice().sort(function (a, b) {
        return (a.stageId - b.stageId) || (a.createdAt - b.createdAt);
      });
    }
    return vis.filter(function (n) { return n.stageId === pres.stageId; });
  }
  function refreshPresentPool() {
    var pool = presentPool();
    var ids = pool.map(function (n) { return n.id; });
    if (!pres.list) pres.list = [];
    var keep = pres.list.filter(function (id) { return ids.indexOf(id) >= 0; });
    var added = ids.filter(function (id) { return keep.indexOf(id) < 0; });
    pres.list = keep.concat(added);
    if (pres.idx >= pres.list.length) pres.idx = Math.max(0, pres.list.length - 1);
  }
  function resetPresentForStage() {
    pres.list = presentPool().map(function (n) { return n.id; });
    if (pres.shuffled) pres.list = shuffleCopy(pres.list);
    pres.idx = 0;
  }
  function shuffleCopy(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  function openPresent(stageId) {
    rememberFocus();
    closeAllOverlays();
    var toastWrap = document.getElementById('toastWrap');
    if (toastWrap) toastWrap.innerHTML = '';
    pres.open = true;
    pres.stageId = (stageId === null || stageId === undefined) ? null : stageId;
    pres.idx = 0;
    pres.shuffled = false;
    resetPresentForStage();
    var view = document.getElementById('presentView');
    view.hidden = false;
    syncScrollLock();
    renderPresent();
    setTimeout(function () {
      var next = document.getElementById('presNext');
      if (next) next.focus({ preventScroll: true });
    }, 40);
  }

  function closePresent() {
    if (!pres.open) return;
    pres.open = false;
    document.getElementById('presentView').hidden = true;
    if (document.fullscreenElement && document.exitFullscreen) {
      try { document.exitFullscreen().catch(function () {}); } catch (e) {}
    }
    syncScrollLock();
    restoreFocus();
  }

  function movePresent(step) {
    if (!pres.list.length) return;
    var n = pres.list.length;
    pres.idx = (pres.idx + step + n) % n;
    renderPresent();
  }

  function switchPresentStage(delta) {
    var cur = pres.stageId;
    var next;
    if (delta > 0) next = (cur === null) ? 1 : (cur === 9 ? null : cur + 1);
    else next = (cur === null) ? 9 : (cur === 1 ? null : cur - 1);
    pres.stageId = next;
    pres.shuffled = false;
    pres.idx = 0;
    resetPresentForStage();
    renderPresent();
  }

  function togglePresShuffle() {
    pres.shuffled = !pres.shuffled;
    if (pres.shuffled) pres.list = shuffleCopy(pres.list);
    else pres.list = presentPool().map(function (n) { return n.id; });
    pres.idx = 0;
    renderPresent();
  }

  function toggleFullscreen() {
    var view = document.getElementById('presentView');
    if (!document.fullscreenElement) {
      if (view.requestFullscreen) view.requestFullscreen().catch(function () {});
    } else if (document.exitFullscreen) {
      document.exitFullscreen().catch(function () {});
    }
  }

  function renderPresent() {
    var pill = $('#presStagePill');
    pill.innerHTML = '';
    var dot = el('span', 'dot');
    if (pres.stageId === null) {
      dot.style.background = '#FFF3CC';
      pill.appendChild(dot);
      pill.appendChild(document.createTextNode('전체 쪽지'));
    } else {
      var stg = STAGE_BY_ID[pres.stageId];
      dot.style.background = stg.tile;
      pill.appendChild(dot);
      pill.appendChild(document.createTextNode('STAGE ' + pad2(stg.id) + ' · ' + stg.title));
    }

    var bar = $('#presBar');
    var from = $('#presFrom');
    var textEl = $('#presText');
    var shuffleBtn = $('#presShuffle');
    shuffleBtn.setAttribute('aria-pressed', String(pres.shuffled));
    shuffleBtn.innerHTML = '';
    shuffleBtn.appendChild(document.createTextNode(pres.shuffled ? '원래 순서로' : '섞기'));
    shuffleBtn.appendChild(el('kbd', null, 'R'));

    var total = pres.list.length;
    if (!total) {
      $('#presPos').textContent = '0 / 0';
      bar.style.background = 'transparent';
      from.textContent = '';
      textEl.className = 'present-text long';
      textEl.textContent = pres.stageId === null
        ? '아직 도착한 쪽지가 없어요'
        : '이 주제에는 아직 쪽지가 없어요';
      $('#presPrev').disabled = true;
      $('#presNext').disabled = true;
      shuffleBtn.disabled = true;
      return;
    }

    if (pres.idx >= total) pres.idx = total - 1;
    if (pres.idx < 0) pres.idx = 0;
    var id = pres.list[pres.idx];
    var note = null;
    for (var i = 0; i < store.notes.length; i++) {
      if (store.notes[i].id === id && !store.notes[i].hidden) { note = store.notes[i]; break; }
    }
    if (!note) {
      refreshPresentPool();
      if (pres.list.length) { renderPresent(); return; }
    }

    var st = STAGE_BY_ID[note.stageId];
    $('#presPos').textContent = (pres.idx + 1) + ' / ' + total;
    bar.style.background = st.tile;
    from.textContent = pres.stageId === null
      ? 'STAGE ' + pad2(st.id) + ' · ' + st.title
      : st.question;
    var len = note.text.length;
    textEl.className = 'present-text' + (len > 140 ? ' xlong' : len > 64 ? ' long' : '');
    textEl.textContent = note.text;
    $('#presPrev').disabled = false;
    $('#presNext').disabled = false;
    shuffleBtn.disabled = false;
  }

  /* ---------------------------------------------------------
     13. 전체 새로고침
     --------------------------------------------------------- */
  function refreshAll() {
    renderCounts();
    renderArrived(false);
    renderModeBadge();
    if (!document.getElementById('stageOverlay').hidden) renderStageModal(true);
    if (!document.getElementById('allOverlay').hidden) renderAllModal(true);
    if (!document.getElementById('adminOverlay').hidden) renderAdmin();
    if (pres.open) { refreshPresentPool(); renderPresent(); }
  }

  /* ---------------------------------------------------------
     14. 이벤트 연결
     --------------------------------------------------------- */
  function bindEvents() {
    document.getElementById('btnWrite').addEventListener('click', function () { openWrite(null); });
    document.getElementById('btnPresent').addEventListener('click', function () { openPresent(null); });
    document.getElementById('btnAllNotes').addEventListener('click', openAll);
    document.getElementById('btnAdmin').addEventListener('click', openAdmin);
    document.getElementById('btnAnother').addEventListener('click', function () { renderArrived(true); });

    document.getElementById('stagePrevBtn').addEventListener('click', function () { stepStage(-1); });
    document.getElementById('stageNextBtn').addEventListener('click', function () { stepStage(1); });
    document.getElementById('stageWriteBtn').addEventListener('click', function () { openWrite(state.stage); });
    document.getElementById('stagePresentBtn').addEventListener('click', function () { openPresent(state.stage); });

    document.getElementById('writeForm').addEventListener('submit', handleWriteSubmit);
    document.getElementById('writeText').addEventListener('input', function () {
      updateWriteCounter();
      if (!$('#writeMsg').hidden) hideWriteMsg();
    });
    document.addEventListener('input', function (e) {
      if (e.target && e.target.id === 'searchInput') {
        state.all.q = e.target.value;
        renderAllModal(false);
        var sc = $('#allScroll');
        if (sc) sc.scrollTop = 0;
      }
    });

    /* 닫기 버튼 · 바깥 클릭 */
    document.addEventListener('click', function (e) {
      var closer = e.target.closest ? e.target.closest('[data-close]') : null;
      if (closer) {
        e.preventDefault();
        closeOverlay(closer.getAttribute('data-close'));
        return;
      }
      if (e.target.classList && e.target.classList.contains('overlay')) {
        if (e.target.id === 'confirmOverlay') resolveConfirm(false);
        else closeOverlay(e.target.id);
      }
    });

    /* 확인 대화상자 */
    document.getElementById('confirmCancel').addEventListener('click', function () { resolveConfirm(false); });
    document.getElementById('confirmOk').addEventListener('click', function () { resolveConfirm(true); });

    /* 발표 모드 버튼 */
    document.getElementById('presClose').addEventListener('click', closePresent);
    document.getElementById('presPrev').addEventListener('click', function () { movePresent(-1); });
    document.getElementById('presNext').addEventListener('click', function () { movePresent(1); });
    document.getElementById('presStagePrev').addEventListener('click', function () { switchPresentStage(-1); });
    document.getElementById('presStageNext').addEventListener('click', function () { switchPresentStage(1); });
    document.getElementById('presShuffle').addEventListener('click', togglePresShuffle);
    document.getElementById('presFull').addEventListener('click', toggleFullscreen);
    document.addEventListener('fullscreenchange', function () {
      var b = document.getElementById('presFull');
      if (!b) return;
      b.innerHTML = '';
      b.appendChild(document.createTextNode(document.fullscreenElement ? '전체 화면 끄기' : '전체 화면'));
      b.appendChild(el('kbd', null, 'F'));
    });

    /* 키보드 */
    document.addEventListener('keydown', function (e) {
      if (state.confirmOpen) {
        if (e.key === 'Escape') { e.preventDefault(); resolveConfirm(false); }
        return;
      }
      if (pres.open) {
        if (e.key === 'Escape') { e.preventDefault(); closePresent(); }
        else if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') { e.preventDefault(); movePresent(1); }
        else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); movePresent(-1); }
        else if (e.key === 'r' || e.key === 'R') { e.preventDefault(); togglePresShuffle(); }
        else if (e.key === 'f' || e.key === 'F') { e.preventDefault(); toggleFullscreen(); }
        return;
      }
      if (e.key === 'Escape') {
        if (!document.getElementById('writeOverlay').hidden) { closeOverlay('writeOverlay'); e.preventDefault(); return; }
        if (!document.getElementById('allOverlay').hidden) { closeOverlay('allOverlay'); e.preventDefault(); return; }
        if (!document.getElementById('adminOverlay').hidden) { closeOverlay('adminOverlay'); e.preventDefault(); return; }
        if (!document.getElementById('stageOverlay').hidden) { closeOverlay('stageOverlay'); e.preventDefault(); return; }
      }
    });

    /* 관리자 인증 상태 변화 */
    store.onAuthChange(function () {
      if (!document.getElementById('adminOverlay').hidden) {
        state.adminError = '';
        renderAdmin();
      }
    });
    store.onChange(function () { refreshAll(); });
  }

  /* ---------------------------------------------------------
     15. 시작
     --------------------------------------------------------- */
  function init() {
    hydrateStaticIcons();
    document.getElementById('duckArt').innerHTML = cocoArt();
    document.getElementById('schoolArt').innerHTML = buildSchoolSvg();

    buildMap();
    buildWriteChips();
    buildFilterTabs();
    bindEvents();

    var cfg = getFirebaseConfig();
    if (cfg) {
      initFirebase(cfg).then(function () {
        refreshAll();
      }).catch(function (err) {
        console.warn('[Firebase] 초기화 실패 — 데모 모드로 전환합니다.', err && err.message ? err.message : err);
        store.fallback = true;
        initDemo();
        refreshAll();
      });
    } else {
      initDemo();
      refreshAll();
    }

    /* 폰트가 늦게 로드돼도 레이아웃 문제 없음 (CSS 폴백 스택) */
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { /* no-op: 레이아웃 자동 재계산 */ });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

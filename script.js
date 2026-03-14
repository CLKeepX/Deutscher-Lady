(() => {
  "use strict";

  const STORAGE_KEY = "de_learn_site_v1";

  function nowIso() {
    return new Date().toISOString();
  }

  function makeId() {
    return "v_" + Math.random().toString(16).slice(2) + "_" + Date.now().toString(16);
  }

  function clamp(n, a, b) {
    return Math.max(a, Math.min(b, n));
  }

  function normalize(s) {
    return (s || "")
      .toString()
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ");
  }

  function parseTags(s) {
    const raw = (s || "")
      .split(",")
      .map((t) => normalize(t))
      .filter(Boolean);
    const seen = new Set();
    const out = [];
    for (const t of raw) {
      if (!seen.has(t)) {
        seen.add(t);
        out.push(t);
      }
    }
    return out;
  }

  function fmtWord(v) {
    const a = v.article ? v.article + " " : "";
    return a + v.de;
  }

  function score(v) {
    const ok = v.correctCount || 0;
    const bad = v.wrongCount || 0;
    const total = ok + bad;
    if (!total) return 0.0;
    return bad / total;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { vocab: [], diary: [], profile: defaultProfile(), settings: defaultSettings() };
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") {
        return { vocab: [], diary: [], profile: defaultProfile(), settings: defaultSettings() };
      }
      const vocabRaw = Array.isArray(parsed.vocab) ? parsed.vocab : [];
      const diaryRaw = Array.isArray(parsed.diary) ? parsed.diary : [];
      const profileRaw = parsed.profile && typeof parsed.profile === "object" ? parsed.profile : {};
      const settingsRaw = parsed.settings && typeof parsed.settings === "object" ? parsed.settings : {};

      return {
        vocab: vocabRaw
          .filter((x) => x && typeof x === "object")
          .map((x) => ({
            id: typeof x.id === "string" ? x.id : makeId(),
            article: typeof x.article === "string" ? x.article : "",
            de: typeof x.de === "string" ? x.de : "",
            plural: typeof x.plural === "string" ? x.plural : "",
            tr: typeof x.tr === "string" ? x.tr : "",
            example: typeof x.example === "string" ? x.example : "",
            notes: typeof x.notes === "string" ? x.notes : "",
            tags: Array.isArray(x.tags) ? x.tags.filter((t) => typeof t === "string") : [],
            createdAt: typeof x.createdAt === "string" ? x.createdAt : nowIso(),
            updatedAt: typeof x.updatedAt === "string" ? x.updatedAt : nowIso(),
            lastSeenAt: typeof x.lastSeenAt === "string" ? x.lastSeenAt : "",
            correctCount: Number.isFinite(x.correctCount) ? x.correctCount : 0,
            wrongCount: Number.isFinite(x.wrongCount) ? x.wrongCount : 0,
            // Spaced repetition (optional)
            dueAt: typeof x.dueAt === "string" ? x.dueAt : "",
            intervalDays: Number.isFinite(x.intervalDays) ? x.intervalDays : 0,
            ease: Number.isFinite(x.ease) ? x.ease : 2.2,
            imageUrl: typeof x.imageUrl === "string" ? x.imageUrl : "",
            level: typeof x.level === "string" ? x.level : "",
          }))
          .filter((v) => normalize(v.de) && normalize(v.tr)),
        diary: diaryRaw
          .filter((x) => x && typeof x === "object")
          .map((x) => ({
            id: typeof x.id === "string" ? x.id : makeId(),
            date: typeof x.date === "string" ? x.date : todayKey(),
            text: typeof x.text === "string" ? x.text : "",
            createdAt: typeof x.createdAt === "string" ? x.createdAt : nowIso(),
            updatedAt: typeof x.updatedAt === "string" ? x.updatedAt : nowIso(),
          }))
          .filter((e) => normalize(e.text)),
        profile: hydrateProfile(profileRaw),
        settings: hydrateSettings(settingsRaw),
      };
    } catch {
      return { vocab: [], diary: [], profile: defaultProfile(), settings: defaultSettings() };
    }
  }

  function saveState(state) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  let state = loadState();
  let editId = null;

  function todayKey() {
    const d = new Date();
    const y = String(d.getFullYear());
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + day;
  }

  function defaultProfile() {
    return {
      points: 0,
      level: 1,
      badges: [],
      streakCount: 0,
      streakLastDay: "",
      totals: {
        cardKnown: 0,
        cardUnknown: 0,
        quizCorrect: 0,
        quizWrong: 0,
        exerciseCorrect: 0,
        exerciseWrong: 0,
        storyChoices: 0,
      },
    };
  }

  function hydrateProfile(raw) {
    const p = defaultProfile();
    p.points = Number.isFinite(raw.points) ? raw.points : p.points;
    p.level = Number.isFinite(raw.level) ? raw.level : p.level;
    p.badges = Array.isArray(raw.badges) ? raw.badges.filter((b) => typeof b === "string") : p.badges;
    p.streakCount = Number.isFinite(raw.streakCount) ? raw.streakCount : p.streakCount;
    p.streakLastDay = typeof raw.streakLastDay === "string" ? raw.streakLastDay : p.streakLastDay;
    if (raw.totals && typeof raw.totals === "object") {
      for (const k of Object.keys(p.totals)) {
        if (Number.isFinite(raw.totals[k])) p.totals[k] = raw.totals[k];
      }
    }
    p.level = Math.max(1, p.level);
    p.points = Math.max(0, p.points);
    p.streakCount = Math.max(0, p.streakCount);
    return p;
  }

  function defaultSettings() {
    return {
      ttsRate: 1.0,
      ttsPitch: 1.0,
      ttsVolume: 1.0,
      ttsLang: "de-DE",
      theme: "",
    };
  }

  function hydrateSettings(raw) {
    const s = defaultSettings();
    s.ttsRate = Number.isFinite(raw.ttsRate) ? clamp(raw.ttsRate, 0.7, 1.2) : s.ttsRate;
    s.ttsPitch = Number.isFinite(raw.ttsPitch) ? clamp(raw.ttsPitch, 0.7, 1.2) : s.ttsPitch;
    s.ttsVolume = Number.isFinite(raw.ttsVolume) ? clamp(raw.ttsVolume, 0.2, 1.0) : s.ttsVolume;
    s.ttsLang = typeof raw.ttsLang === "string" ? raw.ttsLang : s.ttsLang;
    s.theme = typeof raw.theme === "string" ? raw.theme : s.theme;
    return s;
  }

  function dayToDate(dayKey) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayKey || "");
    if (!m) return null;
    const y = Number(m[1]);
    const mo = Number(m[2]) - 1;
    const d = Number(m[3]);
    return new Date(y, mo, d, 0, 0, 0, 0);
  }

  function dayDiff(aKey, bKey) {
    const a = dayToDate(aKey);
    const b = dayToDate(bKey);
    if (!a || !b) return null;
    const ms = b.getTime() - a.getTime();
    return Math.round(ms / (24 * 60 * 60 * 1000));
  }

  function touchStreak() {
    const today = todayKey();
    const last = state.profile.streakLastDay;
    if (!last) {
      state.profile.streakLastDay = today;
      state.profile.streakCount = 1;
      return;
    }
    if (last === today) return;
    const diff = dayDiff(last, today);
    if (diff === 1) state.profile.streakCount += 1;
    else state.profile.streakCount = 1;
    state.profile.streakLastDay = today;
  }

  function recomputeLevel() {
    // Simple curve: every 500 points = 1 level.
    state.profile.level = 1 + Math.floor((state.profile.points || 0) / 500);
  }

  function hasBadge(id) {
    return state.profile.badges.includes(id);
  }

  function grantBadge(id) {
    if (hasBadge(id)) return false;
    state.profile.badges.push(id);
    return true;
  }

  function maybeGrantBadges() {
    if (state.vocab.length >= 10) grantBadge("10_kelime");
    if (state.vocab.length >= 50) grantBadge("50_kelime");
    if ((state.profile.totals.quizCorrect || 0) >= 25) grantBadge("25_dogru");
    if ((state.profile.totals.quizCorrect || 0) >= 100) grantBadge("100_dogru");
    if ((state.profile.streakCount || 0) >= 7) grantBadge("7_gun");
    if ((state.profile.points || 0) >= 1000) grantBadge("1000_puan");
  }

  function addPoints(n) {
    const inc = Number.isFinite(n) ? n : 0;
    if (!inc) return;
    touchStreak();
    state.profile.points = Math.max(0, (state.profile.points || 0) + inc);
    recomputeLevel();
    maybeGrantBadges();
    saveState(state);
    renderProfile();
  }

  // TTS (SpeechSynthesis)
  function canTts() {
    return typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
  }

  function speak(text, lang) {
    const t = (text || "").trim();
    if (!t) return;
    if (!canTts()) {
      return;
    }
    const utter = new SpeechSynthesisUtterance(t);
    utter.lang = lang || state.settings.ttsLang || "de-DE";
    utter.rate = state.settings.ttsRate || 1.0;
    utter.pitch = state.settings.ttsPitch || 1.0;
    utter.volume = state.settings.ttsVolume || 1.0;
    try {
      // Cancel queue to keep UI responsive.
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utter);
    } catch {
      // no-op
    }
  }

  function speakDe(text) {
    speak(text, state.settings.ttsLang || "de-DE");
  }

  function collectThemes() {
    const set = new Set();
    for (const v of state.vocab) {
      for (const t of v.tags || []) set.add(t);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }

  function fillThemeSelect(selectEl, includeAll) {
    const prev = selectEl.value;
    const themes = collectThemes();
    selectEl.innerHTML = "";
    if (includeAll) {
      const o = document.createElement("option");
      o.value = "";
      o.textContent = "(Hepsi)";
      selectEl.appendChild(o);
    }
    for (const t of themes) {
      const o = document.createElement("option");
      o.value = t;
      o.textContent = t;
      selectEl.appendChild(o);
    }
    // Try restore previous selection.
    if (prev && themes.includes(prev)) selectEl.value = prev;
    else if (!includeAll && themes.length) selectEl.value = themes[0];
  }

  function isDue(v) {
    if (!v.dueAt) return true;
    const d = new Date(v.dueAt);
    if (Number.isNaN(d.getTime())) return true;
    return d.getTime() <= Date.now();
  }

  function nextDueInMs(v) {
    if (!v.dueAt) return 0;
    const d = new Date(v.dueAt);
    if (Number.isNaN(d.getTime())) return 0;
    return d.getTime() - Date.now();
  }

  function pickCard(theme) {
    const items = state.vocab.filter((v) => {
      if (!normalize(v.de) || !normalize(v.tr)) return false;
      if (!theme) return true;
      return (v.tags || []).includes(theme);
    });
    if (!items.length) return null;

    const due = items.filter((v) => isDue(v));
    const pool = due.length ? due : items.slice().sort((a, b) => nextDueInMs(a) - nextDueInMs(b)).slice(0, 10);

    // Weighted choice: bias unknown/higher wrong ratio.
    const weights = pool.map((v) => 1.0 + clamp(score(v) * 2.5, 0, 2.5));
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < pool.length; i++) {
      r -= weights[i];
      if (r <= 0) return pool[i];
    }
    return pool[pool.length - 1];
  }

  function updateSrs(v, known) {
    const now = Date.now();
    const ease = Number.isFinite(v.ease) ? v.ease : 2.2;
    const interval = Number.isFinite(v.intervalDays) ? v.intervalDays : 0;

    if (known) {
      const newEase = clamp(ease + 0.05, 1.3, 2.8);
      const nextInterval = interval <= 0 ? 1 : Math.max(1, Math.round(interval * newEase));
      v.ease = newEase;
      v.intervalDays = nextInterval;
      v.dueAt = new Date(now + nextInterval * 24 * 60 * 60 * 1000).toISOString();
    } else {
      const newEase = clamp(ease - 0.2, 1.3, 2.8);
      v.ease = newEase;
      v.intervalDays = 1;
      // Show again soon.
      v.dueAt = new Date(now + 10 * 60 * 1000).toISOString();
    }
  }

  let card = {
    currentId: null,
    flipped: false,
  };

  function renderCard() {
    const theme = document.getElementById("cardTheme").value;
    const mode = document.getElementById("cardMode").value;
    const toast = document.getElementById("cardToast");
    const inner = document.getElementById("flashInner");
    inner.classList.toggle("flipped", card.flipped);

    const v = state.vocab.find((x) => x.id === card.currentId) || pickCard(theme);
    if (!v) {
      setToast(toast, "Kartlar icin kelime yok. Once kelime ekle veya tema filtresini bos yap.");
      document.getElementById("cardFrontTitle").textContent = "-";
      document.getElementById("cardBackTitle").textContent = "-";
      return;
    }
    card.currentId = v.id;

    const frontIsDe = mode === "de-front";
    const frontTitle = frontIsDe ? fmtWord(v) : v.tr;
    const backTitle = frontIsDe ? v.tr : fmtWord(v);

    document.getElementById("cardFrontTitle").textContent = frontTitle;
    document.getElementById("cardBackTitle").textContent = backTitle;

    const meta = [];
    if (v.plural) meta.push("Plural: " + v.plural);
    if (v.tags && v.tags.length) meta.push("Etiket: " + v.tags.join(", "));
    meta.push("SRS: " + (v.intervalDays || 0) + " gun • ease " + (v.ease || 2.2).toFixed(2));
    document.getElementById("cardFrontMeta").textContent = frontIsDe ? meta.join(" • ") : "";
    document.getElementById("cardBackMeta").textContent = frontIsDe ? "" : meta.join(" • ");

    const ex = v.example ? v.example : "(ornek yok)";
    document.getElementById("cardFrontExample").textContent = frontIsDe ? ex : "(ipucu: kartı cevir)";
    document.getElementById("cardBackExample").textContent = frontIsDe ? "(ipucu: kartı cevir)" : ex;

    // Optional image (URL)
    const wrap = document.getElementById("cardImgWrap");
    const img = document.getElementById("cardImg");
    if (v.imageUrl && /^https?:\/\//i.test(v.imageUrl)) {
      img.src = v.imageUrl;
      wrap.classList.remove("hide");
    } else {
      img.removeAttribute("src");
      wrap.classList.add("hide");
    }

    const dueCount = state.vocab.filter((x) => (!theme ? true : (x.tags || []).includes(theme))).filter((x) => isDue(x)).length;
    document.getElementById("cardStats").textContent =
      "Tema: " +
      (theme || "Hepsi") +
      " • Uygun kart: " +
      dueCount +
      " • Toplam: " +
      state.vocab.length;

    setToast(toast, "Kart hazir. Tikla: cevir.");
  }

  function ensureCardPicked() {
    if (card.currentId) return true;
    const theme = document.getElementById("cardTheme").value;
    const v = pickCard(theme);
    if (!v) return false;
    card.currentId = v.id;
    return true;
  }

  async function mountRecorder() {
    const startBtn = document.getElementById("recStart");
    const stopBtn = document.getElementById("recStop");
    const audio = document.getElementById("recAudio");
    const toast = document.getElementById("cardToast");

    if (!navigator.mediaDevices || !window.MediaRecorder) {
      setToast(toast, "Ses kaydi bu tarayicida desteklenmiyor.");
      startBtn.disabled = true;
      stopBtn.disabled = true;
      return;
    }

    let mediaRecorder = null;
    let chunks = [];

    startBtn.addEventListener("click", async (e) => {
      e.stopPropagation();
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        chunks = [];
        mediaRecorder = new MediaRecorder(stream);
        mediaRecorder.ondataavailable = (ev) => chunks.push(ev.data);
        mediaRecorder.onstop = () => {
          const blob = new Blob(chunks, { type: "audio/webm" });
          const url = URL.createObjectURL(blob);
          audio.src = url;
          audio.classList.remove("hide");
          setToast(toast, "Kayit hazir. Dinleyebilirsin.");
          stream.getTracks().forEach((t) => t.stop());
        };
        mediaRecorder.start();
        startBtn.disabled = true;
        stopBtn.disabled = false;
        setToast(toast, "Kaydediliyor...");
      } catch {
        setToast(toast, "Mikrofon izni verilmedi veya hata olustu.");
      }
    });

    stopBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!mediaRecorder) return;
      stopBtn.disabled = true;
      startBtn.disabled = false;
      try {
        mediaRecorder.stop();
      } catch {
        // no-op
      }
    });
  }

  function mountCards() {
    const themeSel = document.getElementById("cardTheme");
    fillThemeSelect(themeSel, true);
    if (state.settings.theme) themeSel.value = state.settings.theme;
    themeSel.addEventListener("change", () => {
      card.currentId = null;
      card.flipped = false;
      renderCard();
    });
    document.getElementById("cardMode").addEventListener("change", () => {
      card.flipped = false;
      renderCard();
    });

    const flipBtn = document.getElementById("cardFlip");
    flipBtn.addEventListener("click", () => {
      card.flipped = !card.flipped;
      renderCard();
    });
    flipBtn.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        card.flipped = !card.flipped;
        renderCard();
      }
    });

    document.getElementById("cardSpeak").addEventListener("click", (e) => {
      e.stopPropagation();
      if (!ensureCardPicked()) return;
      const v = state.vocab.find((x) => x.id === card.currentId);
      if (!v) return;
      const text = fmtWord(v) + (v.example ? ". " + v.example : "");
      speakDe(text);
    });

    document.getElementById("cardSpeakBack").addEventListener("click", (e) => {
      e.stopPropagation();
      if (!ensureCardPicked()) return;
      const v = state.vocab.find((x) => x.id === card.currentId);
      if (!v) return;
      const text = fmtWord(v) + (v.example ? ". " + v.example : "");
      speakDe(text);
    });

    document.getElementById("cardNext").addEventListener("click", (e) => {
      e.stopPropagation();
      card.currentId = null;
      card.flipped = false;
      renderCard();
    });

    document.getElementById("cardKnow").addEventListener("click", (e) => {
      e.stopPropagation();
      if (!ensureCardPicked()) return;
      const v = state.vocab.find((x) => x.id === card.currentId);
      if (!v) return;
      v.correctCount = (v.correctCount || 0) + 1;
      v.lastSeenAt = nowIso();
      v.updatedAt = nowIso();
      updateSrs(v, true);
      state.profile.totals.cardKnown += 1;
      saveState(state);
      addPoints(6);
      card.currentId = null;
      card.flipped = false;
      renderList();
      renderCard();
    });

    document.getElementById("cardDont").addEventListener("click", (e) => {
      e.stopPropagation();
      if (!ensureCardPicked()) return;
      const v = state.vocab.find((x) => x.id === card.currentId);
      if (!v) return;
      v.wrongCount = (v.wrongCount || 0) + 1;
      v.lastSeenAt = nowIso();
      v.updatedAt = nowIso();
      updateSrs(v, false);
      state.profile.totals.cardUnknown += 1;
      saveState(state);
      addPoints(1);
      card.currentId = null;
      card.flipped = false;
      renderList();
      renderCard();
    });

    mountRecorder();
    renderCard();
  }

  // Exercises (cloze)
  const EXERCISES = [
    { level: "A1", theme: "okul", sentence: "Ich ____ in die Schule.", answer: "gehe", hint: "(gehen) Prasens ich" },
    { level: "A1", theme: "gundelik", sentence: "Ich ____ Wasser.", answer: "trinke", hint: "(trinken) Prasens ich" },
    { level: "A1", theme: "zaman", sentence: "Heute ____ Montag.", answer: "ist", hint: "(sein) Prasens er/sie/es" },
    { level: "A1", theme: "ev", sentence: "Wir ____ zu Hause.", answer: "sind", hint: "(sein) Prasens wir" },
    { level: "A2", theme: "is", sentence: "Ich ____ heute lange.", answer: "arbeite", hint: "(arbeiten) Prasens ich" },
    { level: "A2", theme: "seyahat", sentence: "Du ____ mit dem Zug.", answer: "fährst", hint: "(fahren) Prasens du" },
    { level: "A2", theme: "alisveris", sentence: "Was ____ das?", answer: "kostet", hint: "(kosten) Prasens er/sie/es" },
    { level: "B1", theme: "gundelik", sentence: "Wenn ich Zeit habe, ____ ich spazieren.", answer: "gehe", hint: "gehen (ich)" },
    { level: "B1", theme: "okul", sentence: "Ich lerne Deutsch, damit ich besser ____ kann.", answer: "sprechen", hint: "sprechen (Infinitiv)" },
  ];

  let ex = { idx: -1 };

  function pickExercise(level, theme) {
    let pool = EXERCISES.filter((x) => x.level === level);
    if (theme) pool = pool.filter((x) => x.theme === theme);
    if (!pool.length) return null;
    const i = Math.floor(Math.random() * pool.length);
    return pool[i];
  }

  function renderExercise() {
    const toast = document.getElementById("exToast");
    const level = document.getElementById("exLevel").value;
    const theme = document.getElementById("exTheme").value;
    const item = pickExercise(level, theme);
    if (!item) {
      document.getElementById("exSentence").textContent = "Bu filtreyle alistirma yok.";
      document.getElementById("exHint").textContent = "";
      setToast(toast, "Tema filtresini bos yap veya seviyeyi degistir.");
      ex.idx = -1;
      return;
    }
    ex.item = item;
    document.getElementById("exSentence").textContent = item.sentence;
    document.getElementById("exHint").textContent = "Ipucu: " + item.hint;
    document.getElementById("exAnswer").value = "";
    setToast(toast, "Hazir.");
  }

  function mountMatching() {
    const board = document.getElementById("matchBoard");
    const toast = document.getElementById("matchToast");
    let tiles = [];
    let selected = null;
    let locked = false;
    let matched = 0;

    function resetBoard() {
      board.innerHTML = "";
      tiles = [];
      selected = null;
      locked = false;
      matched = 0;
    }

    function chooseItems() {
      const items = state.vocab.slice();
      for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [items[i], items[j]] = [items[j], items[i]];
      }
      return items.slice(0, Math.min(6, items.length));
    }

    function renderTiles(items) {
      tiles = [];
      for (const v of items) {
        tiles.push({ id: v.id, side: "de", text: fmtWord(v) });
        tiles.push({ id: v.id, side: "tr", text: v.tr });
      }
      for (let i = tiles.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
      }

      for (const t of tiles) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "tile";
        b.textContent = t.text;
        b.dataset.id = t.id;
        b.dataset.side = t.side;
        b.addEventListener("click", () => onClick(b));
        board.appendChild(b);
      }
    }

    function clearTempBad() {
      for (const el of board.querySelectorAll(".tile.bad")) el.classList.remove("bad");
    }

    function onClick(btn) {
      if (locked) return;
      if (btn.classList.contains("ok")) return;
      clearTempBad();

      if (!selected) {
        selected = btn;
        btn.classList.add("selected");
        return;
      }

      if (selected === btn) return;

      const aId = selected.dataset.id;
      const bId = btn.dataset.id;
      const aSide = selected.dataset.side;
      const bSide = btn.dataset.side;
      selected.classList.remove("selected");

      if (aId === bId && aSide !== bSide) {
        selected.classList.add("ok");
        btn.classList.add("ok");
        matched += 1;
        state.profile.totals.exerciseCorrect += 1;
        addPoints(8);
        setToast(toast, "Dogru eslesme! (" + matched + "/6)");
        if (matched >= 6) setToast(toast, "Bitti! +puan kazandin.");
      } else {
        locked = true;
        selected.classList.add("bad");
        btn.classList.add("bad");
        state.profile.totals.exerciseWrong += 1;
        addPoints(1);
        setToast(toast, "Yanlis. Tekrar dene.");
        setTimeout(() => {
          clearTempBad();
          locked = false;
        }, 550);
      }
      selected = null;
    }

    document.getElementById("matchStart").addEventListener("click", () => {
      if (state.vocab.length < 6) {
        setToast(toast, "En az 6 kelime lazim. (Istersen Quiz otomatik kelime ekleyebilir.)");
        return;
      }
      resetBoard();
      renderTiles(chooseItems());
      setToast(toast, "Basladi. Eslerini bul.");
    });
  }

  function mountExercises() {
    fillThemeSelect(document.getElementById("exTheme"), true);
    if (state.settings.theme) document.getElementById("exTheme").value = state.settings.theme;
    document.getElementById("exLevel").addEventListener("change", renderExercise);
    document.getElementById("exTheme").addEventListener("change", renderExercise);

    document.getElementById("exNew").addEventListener("click", renderExercise);
    document.getElementById("exSpeak").addEventListener("click", () => {
      if (!ex.item) return;
      // Speak without blank.
      const text = ex.item.sentence.replace("____", ex.item.answer);
      speakDe(text);
    });
    document.getElementById("exShow").addEventListener("click", () => {
      if (!ex.item) return;
      setToast(document.getElementById("exToast"), "Cevap: " + ex.item.answer);
    });
    document.getElementById("exCheck").addEventListener("click", () => {
      const toast = document.getElementById("exToast");
      if (!ex.item) return;
      const given = normalize(document.getElementById("exAnswer").value);
      const exp = normalize(ex.item.answer);
      if (!given) {
        setToast(toast, "Cevap yaz.");
        return;
      }
      const ok = given === exp;
      if (ok) {
        state.profile.totals.exerciseCorrect += 1;
        addPoints(10);
        setToast(toast, "Dogru! " + ex.item.sentence.replace("____", ex.item.answer));
      } else {
        state.profile.totals.exerciseWrong += 1;
        addPoints(2);
        setToast(toast, "Yanlis. Dogru: " + ex.item.answer);
      }
    });

    document.getElementById("exAnswer").addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        document.getElementById("exCheck").click();
      }
    });

    mountMatching();
    renderExercise();
  }

  // Story
  const STORY = {
    start: "s1",
    nodes: {
      s1: {
        text: "Du bist in Berlin. Du siehst einen Hund. Willst du ihn streicheln?",
        choices: [
          { label: "Ja, ich streichle den Hund.", next: "s2", points: 8 },
          { label: "Nein, ich gehe weiter.", next: "s3", points: 5 },
        ],
      },
      s2: {
        text: "Der Hund ist freundlich. Er bringt dir einen Ball. Was machst du?",
        choices: [
          { label: "Ich werfe den Ball.", next: "s4", points: 8 },
          { label: "Ich gebe den Ball zuruck.", next: "s3", points: 6 },
        ],
      },
      s3: {
        text: "Du gehst zum Bahnhof. Du willst ein Ticket kaufen. Was fragst du?",
        choices: [
          { label: 'Entschuldigung, wo ist der Schalter?', next: "s5", points: 9 },
          { label: "Ich brauche Hilfe.", next: "s5", points: 6 },
        ],
      },
      s4: {
        text: "Der Hund rennt und kommt zuruck. Du lachst. Ein guter Tag!",
        choices: [{ label: "Basa don", next: "s1", points: 4 }],
      },
      s5: {
        text: "Du kaufst ein Ticket und fährst nach Hause. Ende.",
        choices: [{ label: "Basa don", next: "s1", points: 4 }],
      },
    },
  };

  let story = { nodeId: STORY.start };

  function renderStory() {
    const node = STORY.nodes[story.nodeId];
    if (!node) return;
    document.getElementById("storyText").textContent = node.text;
    const box = document.getElementById("storyChoices");
    box.innerHTML = "";
    for (const c of node.choices) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "optBtn";
      b.textContent = c.label;
      b.addEventListener("click", () => {
        state.profile.totals.storyChoices += 1;
        addPoints(Number.isFinite(c.points) ? c.points : 0);
        setToast(document.getElementById("storyToast"), "Secim yapildi. +" + (c.points || 0) + " puan");
        story.nodeId = c.next;
        renderStory();
      });
      box.appendChild(b);
    }
  }

  function mountStory() {
    document.getElementById("storySpeak").addEventListener("click", () => {
      const node = STORY.nodes[story.nodeId];
      if (!node) return;
      speakDe(node.text);
    });
    document.getElementById("storyRestart").addEventListener("click", () => {
      story.nodeId = STORY.start;
      setToast(document.getElementById("storyToast"), "Basa donuldu.");
      renderStory();
    });
    renderStory();
  }

  // Alphabet
  const ALPHA = [
    { ch: "A", ex: "Apfel" },
    { ch: "B", ex: "Brot" },
    { ch: "C", ex: "Café" },
    { ch: "D", ex: "Danke" },
    { ch: "E", ex: "Essen" },
    { ch: "F", ex: "Freund" },
    { ch: "G", ex: "Guten Tag" },
    { ch: "H", ex: "Haus" },
    { ch: "I", ex: "Ich" },
    { ch: "J", ex: "Ja" },
    { ch: "K", ex: "Kind" },
    { ch: "L", ex: "Liebe" },
    { ch: "M", ex: "Mutter" },
    { ch: "N", ex: "Name" },
    { ch: "O", ex: "Ort" },
    { ch: "P", ex: "Preis" },
    { ch: "Q", ex: "Quelle" },
    { ch: "R", ex: "Reise" },
    { ch: "S", ex: "Schule" },
    { ch: "T", ex: "Tag" },
    { ch: "U", ex: "Uhr" },
    { ch: "V", ex: "Vater" },
    { ch: "W", ex: "Wetter" },
    { ch: "X", ex: "Xylophon" },
    { ch: "Y", ex: "Yoga" },
    { ch: "Z", ex: "Zeit" },
    { ch: "Ä", ex: "Äpfel" },
    { ch: "Ö", ex: "Öl" },
    { ch: "Ü", ex: "Übung" },
    { ch: "ß", ex: "Straße" },
    { ch: "ch", ex: "ich" },
    { ch: "sch", ex: "Schule" },
    { ch: "ei", ex: "eins" },
    { ch: "ie", ex: "wie" },
    { ch: "eu", ex: "Europa" },
  ];

  function mountAlpha() {
    const grid = document.getElementById("alphaGrid");
    const toast = document.getElementById("alphaToast");
    grid.innerHTML = "";
    for (const a of ALPHA) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "alphaBtn";
      b.innerHTML = a.ch + "<small>" + a.ex + "</small>";
      b.addEventListener("click", () => {
        speakDe(a.ch + ". " + a.ex + ".");
        setToast(toast, a.ch + " • Ornek: " + a.ex);
        addPoints(1);
      });
      grid.appendChild(b);
    }
    setToast(toast, canTts() ? "Hazir. Tikla ve dinle." : "TTS desteklenmiyor (tarayici).");
  }

  // Diary + basic grammar hints
  let diaryEditId = null;

  function diarySort(a, b) {
    if ((a.date || "") === (b.date || "")) return (a.updatedAt || "") < (b.updatedAt || "") ? 1 : -1;
    return (a.date || "") < (b.date || "") ? 1 : -1;
  }

  function renderDiaryList() {
    const list = document.getElementById("dList");
    if (!list) return;
    list.innerHTML = "";
    const items = [...state.diary].sort(diarySort).slice(0, 20);
    if (!items.length) {
      const empty = document.createElement("div");
      empty.className = "note";
      empty.textContent = "Henuz kayit yok.";
      list.appendChild(empty);
      return;
    }

    for (const e of items) {
      const item = document.createElement("div");
      item.className = "item";
      const top = document.createElement("div");
      top.className = "itemTop";

      const left = document.createElement("div");
      const title = document.createElement("div");
      title.className = "deWord";
      title.textContent = e.date || "(tarih yok)";
      const snippet = document.createElement("div");
      snippet.className = "meta";
      snippet.textContent = (e.text || "").trim().slice(0, 120);
      left.appendChild(title);
      left.appendChild(snippet);

      const right = document.createElement("div");
      right.className = "btns";

      const open = document.createElement("button");
      open.type = "button";
      open.className = "secondary";
      open.textContent = "Ac";
      open.addEventListener("click", () => {
        diaryEditId = e.id;
        document.getElementById("dDate").value = e.date || "";
        document.getElementById("dText").value = e.text || "";
        document.getElementById("dFixes").classList.add("hide");
        setToast(document.getElementById("dToast"), "Duzenleme: " + (e.date || ""));
        setTab("diary");
        document.getElementById("dText").focus();
      });

      const del = document.createElement("button");
      del.type = "button";
      del.className = "danger";
      del.textContent = "Sil";
      del.addEventListener("click", () => {
        if (!confirm((e.date || "Bu kayit") + " silinsin mi?")) return;
        state.diary = state.diary.filter((x) => x.id !== e.id);
        saveState(state);
        if (diaryEditId === e.id) diaryEditId = null;
        renderDiaryList();
        setToast(document.getElementById("dToast"), "Silindi.");
      });

      right.appendChild(open);
      right.appendChild(del);

      top.appendChild(left);
      top.appendChild(right);
      item.appendChild(top);
      list.appendChild(item);
    }
  }

  function basicGrammarCheck(text) {
    const rules = [
      { re: /\bzum\s+Schule\b/gi, to: "zur Schule", why: '"Schule" die -> zu der = zur' },
      { re: /\bzum\s+Arbeit\b/gi, to: "zur Arbeit", why: '"Arbeit" die -> zu der = zur' },
      { re: /\bzu\s+dem\b/gi, to: "zum", why: "zu dem -> zum" },
      { re: /\bzu\s+der\b/gi, to: "zur", why: "zu der -> zur" },
      { re: /\bin\s+dem\b/gi, to: "im", why: "in dem -> im" },
      { re: /\ban\s+dem\b/gi, to: "am", why: "an dem -> am" },
      { re: /\bbei\s+dem\b/gi, to: "beim", why: "bei dem -> beim" },
    ];

    let fixed = text;
    const suggestions = [];
    for (const r of rules) {
      if (fixed.match(r.re)) {
        fixed = fixed.replace(r.re, r.to);
        suggestions.push({ why: r.why, to: r.to });
      }
    }

    // Small cleanup: double spaces.
    fixed = fixed.replace(/[ \t]{2,}/g, " ").trim();

    return { fixed, suggestions };
  }

  function mountDiary() {
    const date = document.getElementById("dDate");
    const text = document.getElementById("dText");
    const toast = document.getElementById("dToast");
    const fixes = document.getElementById("dFixes");

    if (!date || !text) return;
    date.value = todayKey();

    function resetDiary() {
      diaryEditId = null;
      date.value = todayKey();
      text.value = "";
      fixes.classList.add("hide");
      setToast(toast, "Yeni kayit hazir.");
      text.focus();
    }

    document.getElementById("dNew").addEventListener("click", resetDiary);

    document.getElementById("dSave").addEventListener("click", () => {
      const d = date.value || todayKey();
      const t = (text.value || "").trim();
      if (!t) {
        setToast(toast, "Metin bos olamaz.");
        return;
      }
      const id = diaryEditId || makeId();
      const prev = state.diary.find((x) => x.id === id);
      const entry = {
        id,
        date: d,
        text: t,
        createdAt: prev ? prev.createdAt : nowIso(),
        updatedAt: nowIso(),
      };
      const idx = state.diary.findIndex((x) => x.id === id);
      if (idx >= 0) state.diary[idx] = entry;
      else state.diary.unshift(entry);
      saveState(state);
      addPoints(12);
      setToast(toast, "Kaydedildi: " + d);
      renderDiaryList();
      resetDiary();
    });

    document.getElementById("dSpeak").addEventListener("click", () => {
      const t = (text.value || "").trim();
      if (!t) return;
      speakDe(t);
    });

    document.getElementById("dCheck").addEventListener("click", () => {
      const t = (text.value || "").trim();
      if (!t) {
        setToast(toast, "Kontrol icin metin yaz.");
        return;
      }
      const { fixed, suggestions } = basicGrammarCheck(t);
      const same = normalize(fixed) === normalize(t);
      const header = same ? "Cok belirgin bir hata bulunmadi." : "Onerilen duzeltme var.";
      const lines = [];
      lines.push("<div class=\"note\">" + header + "</div>");
      if (suggestions.length) {
        lines.push("<div class=\"hr\"></div>");
        lines.push("<div class=\"note\"><strong>Oneriler</strong></div>");
        lines.push("<div class=\"note\">" + suggestions.map((s) => "- " + s.why + " -> " + s.to).join("<br/>") + "</div>");
      }
      lines.push("<div class=\"hr\"></div>");
      lines.push("<div class=\"note\"><strong>Duzenlenmis metin</strong></div>");
      lines.push("<div class=\"toast\">" + fixed.replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br/>") + "</div>");
      lines.push("<div class=\"btns\"><button id=\"dApply\" type=\"button\">Uygula</button><button id=\"dClose\" class=\"secondary\" type=\"button\">Kapat</button></div>");
      fixes.innerHTML = lines.join("");
      fixes.classList.remove("hide");
      document.getElementById("dApply").addEventListener("click", () => {
        text.value = fixed;
        fixes.classList.add("hide");
        setToast(toast, "Uygulandi.");
        addPoints(2);
      });
      document.getElementById("dClose").addEventListener("click", () => {
        fixes.classList.add("hide");
      });
      setToast(toast, same ? "Kontrol bitti." : "Kontrol bitti. Oneri var.");
    });

    renderDiaryList();
    setToast(toast, "Hazir.");
  }

  // Profile
  const BADGE_LABEL = {
    "10_kelime": "10 kelime",
    "50_kelime": "50 kelime",
    "25_dogru": "25 dogru",
    "100_dogru": "100 dogru",
    "7_gun": "7 gun streak",
    "1000_puan": "1000 puan",
  };

  function renderProfile() {
    const pts = document.getElementById("pPoints");
    if (!pts) return;
    document.getElementById("pPoints").textContent = String(state.profile.points || 0);
    document.getElementById("pLevel").textContent = String(state.profile.level || 1);
    document.getElementById("pStreak").textContent = String(state.profile.streakCount || 0);

    const badges = document.getElementById("pBadges");
    badges.innerHTML = "";
    const list = state.profile.badges || [];
    if (!list.length) {
      const n = document.createElement("div");
      n.className = "note";
      n.textContent = "Henuz rozet yok.";
      badges.appendChild(n);
    } else {
      for (const id of list) {
        const pill = document.createElement("span");
        pill.className = "badgePill";
        pill.innerHTML = "<strong>ROZET</strong> " + (BADGE_LABEL[id] || id);
        badges.appendChild(pill);
      }
    }

    const t = state.profile.totals || {};
    document.getElementById("pTotals").textContent =
      "Kart: " +
      (t.cardKnown || 0) +
      " biliyorum / " +
      (t.cardUnknown || 0) +
      " bilmiyorum • Quiz: " +
      (t.quizCorrect || 0) +
      " dogru / " +
      (t.quizWrong || 0) +
      " yanlis • Alistirma: " +
      (t.exerciseCorrect || 0) +
      " dogru / " +
      (t.exerciseWrong || 0) +
      " yanlis • Hikaye: " +
      (t.storyChoices || 0) +
      " secim";
  }

  function mountProfile() {
    const rate = document.getElementById("sRate");
    const lang = document.getElementById("sLang");
    const theme = document.getElementById("sTheme");
    const toast = document.getElementById("sToast");
    if (!rate || !lang || !theme) return;

    fillThemeSelect(theme, true);
    rate.value = String(state.settings.ttsRate || 1.0);
    lang.value = state.settings.ttsLang || "de-DE";
    if (state.settings.theme) theme.value = state.settings.theme;

    document.getElementById("sSave").addEventListener("click", () => {
      const r = clamp(Number(rate.value) || 1.0, 0.7, 1.2);
      state.settings.ttsRate = r;
      state.settings.ttsLang = lang.value || "de-DE";
      state.settings.theme = theme.value || "";
      saveState(state);
      setToast(toast, "Kaydedildi. TTS: " + state.settings.ttsLang + " • hiz " + state.settings.ttsRate);

      // Apply default theme to feature panels if user didn't pick a local theme.
      const cardTheme = document.getElementById("cardTheme");
      const exTheme = document.getElementById("exTheme");
      if (cardTheme && !cardTheme.value && state.settings.theme) cardTheme.value = state.settings.theme;
      if (exTheme && !exTheme.value && state.settings.theme) exTheme.value = state.settings.theme;
      renderCard();
      renderExercise();
      renderProfile();
    });

    setToast(toast, canTts() ? "Hazir." : "TTS desteklenmiyor (tarayici).");
    renderProfile();
  }

  function setToast(el, msg) {
    el.textContent = msg;
  }

  function setTab(tabId) {
    const tabs = ["vocab", "cards", "ex", "quiz", "story", "alpha", "diary", "verbs", "data", "profile"];
    for (const t of tabs) {
      const tab = document.getElementById("t-" + t);
      const panel = document.getElementById("p-" + t);
      const active = tabId === t;
      tab.setAttribute("aria-selected", active ? "true" : "false");
      panel.classList.toggle("hide", !active);
    }
    history.replaceState(null, "", "#" + tabId);
  }

  function mountTabs() {
    const ids = ["vocab", "cards", "ex", "quiz", "story", "alpha", "diary", "verbs", "data", "profile"];
    for (const id of ids) {
      document.getElementById("t-" + id).addEventListener("click", () => setTab(id));
    }
    const h = (location.hash || "").replace("#", "");
    if (ids.includes(h)) setTab(h);
  }

  function updateBadges() {
    document.getElementById("b-count").textContent = String(state.vocab.length);
  }

  function humanize(v) {
    const bits = [];
    if (v.level) bits.push("Seviye: " + v.level);
    if (v.plural) bits.push("Plural: " + v.plural);
    if (v.tags && v.tags.length) bits.push("Etiket: " + v.tags.join(", "));
    const ok = v.correctCount || 0;
    const bad = v.wrongCount || 0;
    const total = ok + bad;
    if (total) bits.push("Quiz: " + ok + " dogru / " + bad + " yanlis");
    return bits.join(" • ");
  }

  function renderStats(filtered) {
    const el = document.getElementById("stats");
    const all = state.vocab.length;
    const shown = filtered.length;
    let msg = "Toplam " + all + " kelime. ";
    msg += shown === all ? "Hepsi gosteriliyor." : shown + " kayit gosteriliyor.";
    el.textContent = msg;
  }

  function renderList() {
    updateBadges();
    const q = normalize(document.getElementById("q").value);
    const sort = document.getElementById("sort").value;

    let items = [...state.vocab];
    if (q) {
      items = items.filter((v) => {
        const hay =
          normalize(fmtWord(v)) + " " + normalize(v.tr) + " " + normalize((v.tags || []).join(" "));
        return hay.includes(q);
      });
    }

    if (sort === "new") items.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    if (sort === "old") items.sort((a, b) => (a.createdAt > b.createdAt ? 1 : -1));
    if (sort === "de") items.sort((a, b) => normalize(a.de).localeCompare(normalize(b.de)));
    if (sort === "score") items.sort((a, b) => score(b) - score(a));

    renderStats(items);
    const list = document.getElementById("list");
    list.innerHTML = "";

    for (const v of items) {
      const item = document.createElement("div");
      item.className = "item";

      const top = document.createElement("div");
      top.className = "itemTop";

      const left = document.createElement("div");
      const de = document.createElement("div");
      de.className = "deWord";
      de.textContent = fmtWord(v);
      const tr = document.createElement("div");
      tr.className = "meta";
      tr.textContent = v.tr;
      left.appendChild(de);
      left.appendChild(tr);

      const right = document.createElement("div");
      right.className = "btns";
      const bEdit = document.createElement("button");
      bEdit.type = "button";
      bEdit.className = "secondary";
      bEdit.textContent = "Duzenle";
      bEdit.addEventListener("click", () => startEdit(v.id));

      const bDel = document.createElement("button");
      bDel.type = "button";
      bDel.className = "danger";
      bDel.textContent = "Sil";
      bDel.addEventListener("click", () => removeItem(v.id));

      right.appendChild(bEdit);
      right.appendChild(bDel);

      top.appendChild(left);
      top.appendChild(right);

      const chips = document.createElement("div");
      chips.className = "chips";
      const ok = v.correctCount || 0;
      const bad = v.wrongCount || 0;
      if (ok) {
        const c = document.createElement("span");
        c.className = "chip good";
        c.textContent = ok + " dogru";
        chips.appendChild(c);
      }
      if (bad) {
        const c = document.createElement("span");
        c.className = "chip bad";
        c.textContent = bad + " yanlis";
        chips.appendChild(c);
      }
      if (!ok && !bad) {
        const c = document.createElement("span");
        c.className = "chip";
        c.textContent = "quiz yok";
        chips.appendChild(c);
      }
      if (v.tags && v.tags.length) {
        for (const t of v.tags.slice(0, 6)) {
          const c = document.createElement("span");
          c.className = "chip";
          c.textContent = t;
          chips.appendChild(c);
        }
      }

      const meta = document.createElement("div");
      meta.className = "meta";
      meta.textContent = humanize(v);

      const ex = document.createElement("div");
      ex.className = "toast";
      ex.textContent = v.example ? "Ornek: " + v.example : "Ornek: (yok)";

      item.appendChild(top);
      item.appendChild(chips);
      item.appendChild(meta);
      item.appendChild(ex);
      list.appendChild(item);
    }
  }

  function resetForm() {
    editId = null;
    document.getElementById("f-article").value = "";
    document.getElementById("f-de").value = "";
    document.getElementById("f-plural").value = "";
    document.getElementById("f-tr").value = "";
    document.getElementById("f-tags").value = "";
    document.getElementById("f-img").value = "";
    document.getElementById("f-level").value = "";
    document.getElementById("f-ex").value = "";
    document.getElementById("f-notes").value = "";
    setToast(document.getElementById("vToast"), "Yeni kayit hazir.");
    document.getElementById("f-de").focus();
  }

  function startEdit(id) {
    const v = state.vocab.find((x) => x.id === id);
    if (!v) return;
    editId = id;
    document.getElementById("f-article").value = v.article || "";
    document.getElementById("f-de").value = v.de || "";
    document.getElementById("f-plural").value = v.plural || "";
    document.getElementById("f-tr").value = v.tr || "";
    document.getElementById("f-tags").value = (v.tags || []).join(", ");
    document.getElementById("f-img").value = v.imageUrl || "";
    document.getElementById("f-level").value = v.level || "";
    document.getElementById("f-ex").value = v.example || "";
    document.getElementById("f-notes").value = v.notes || "";
    setToast(document.getElementById("vToast"), "Duzenleme modunda: " + fmtWord(v));
    setTab("vocab");
    document.getElementById("f-de").focus();
  }

  function removeItem(id) {
    const v = state.vocab.find((x) => x.id === id);
    const name = v ? fmtWord(v) : "bu kayit";
    if (!confirm(name + " silinsin mi?")) return;
    state.vocab = state.vocab.filter((x) => x.id !== id);
    saveState(state);
    if (editId === id) resetForm();
    renderAll();
  }

  function upsertItem(draft) {
    const idx = state.vocab.findIndex((x) => x.id === draft.id);
    if (idx >= 0) state.vocab[idx] = draft;
    else state.vocab.unshift(draft);
    saveState(state);
  }

  function seedIfEmpty() {
    if (state.vocab.length) return false;
    const seeded = [
      {
        id: makeId(),
        article: "der",
        de: "Termin",
        plural: "Termine",
        tr: "randevu / gorusme",
        example: "Ich habe morgen einen Termin.",
        notes: "der Termin: resmi bulusma/randevu",
        tags: ["a1", "gundelik"],
        createdAt: nowIso(),
        updatedAt: nowIso(),
        lastSeenAt: "",
        correctCount: 0,
        wrongCount: 0,
      },
      {
        id: makeId(),
        article: "die",
        de: "Sprache",
        plural: "Sprachen",
        tr: "dil",
        example: "Deutsch ist eine Sprache.",
        notes: "",
        tags: ["a1"],
        createdAt: nowIso(),
        updatedAt: nowIso(),
        lastSeenAt: "",
        correctCount: 0,
        wrongCount: 0,
      },
      {
        id: makeId(),
        article: "das",
        de: "Wetter",
        plural: "",
        tr: "hava",
        example: "Heute ist das Wetter gut.",
        notes: "",
        tags: ["a1", "hava"],
        createdAt: nowIso(),
        updatedAt: nowIso(),
        lastSeenAt: "",
        correctCount: 0,
        wrongCount: 0,
      },
      {
        id: makeId(),
        article: "der",
        de: "Anfang",
        plural: "Anfange",
        tr: "baslangic",
        example: "Am Anfang ist es schwer.",
        notes: "Umlaut: a -> ae",
        tags: ["a2"],
        createdAt: nowIso(),
        updatedAt: nowIso(),
        lastSeenAt: "",
        correctCount: 0,
        wrongCount: 0,
      },
    ];
    state.vocab = seeded;
    saveState(state);
    return true;
  }

  function mountVocab() {
    const vForm = document.getElementById("vForm");
    vForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const article = document.getElementById("f-article").value;
      const de = (document.getElementById("f-de").value || "").trim();
      const plural = (document.getElementById("f-plural").value || "").trim();
      const tr = (document.getElementById("f-tr").value || "").trim();
      const tags = parseTags(document.getElementById("f-tags").value);
      const imageUrl = (document.getElementById("f-img").value || "").trim();
      const level = (document.getElementById("f-level").value || "").trim();
      const example = (document.getElementById("f-ex").value || "").trim();
      const notes = (document.getElementById("f-notes").value || "").trim();

      if (!normalize(de) || !normalize(tr)) {
        setToast(document.getElementById("vToast"), "Deutsch ve Turkce alanlari zorunlu.");
        return;
      }

      const id = editId || makeId();
      const prev = state.vocab.find((x) => x.id === id);
      const draft = {
        id,
        article: article === "der" || article === "die" || article === "das" ? article : "",
        de,
        plural,
        tr,
        tags,
        imageUrl,
        level,
        example,
        notes,
        createdAt: prev ? prev.createdAt : nowIso(),
        updatedAt: nowIso(),
        lastSeenAt: prev ? prev.lastSeenAt : "",
        correctCount: prev ? prev.correctCount : 0,
        wrongCount: prev ? prev.wrongCount : 0,
        dueAt: prev ? prev.dueAt : "",
        intervalDays: prev ? prev.intervalDays : 0,
        ease: prev ? prev.ease : 2.2,
      };

      upsertItem(draft);
      setToast(document.getElementById("vToast"), "Kaydedildi: " + fmtWord(draft));
      renderAll();
      resetForm();
    });

    document.getElementById("btnNew").addEventListener("click", resetForm);

    document.getElementById("btnSeed").addEventListener("click", () => {
      const added = seedIfEmpty();
      setToast(
        document.getElementById("vToast"),
        added
          ? "Ornek kelimeler eklendi."
          : "Zaten kelimelerin var. Ornekleri eklemek istersen sifirlayip tekrar dene."
      );
      renderAll();
    });

    document.getElementById("q").addEventListener("input", renderList);
    document.getElementById("sort").addEventListener("change", renderList);
  }

  // Quiz
  let quiz = {
    active: false,
    asked: 0,
    correct: 0,
    wrong: 0,
    currentId: null,
    locked: false,
  };

  const AUTO_WORDS = [
    {
      article: "der",
      de: "Bahnhof",
      plural: "Bahnhöfe",
      tr: "tren istasyonu",
      example: "Der Bahnhof ist in der Nahe.",
      tags: ["a1", "stadt"],
    },
    {
      article: "die",
      de: "Uhr",
      plural: "Uhren",
      tr: "saat",
      example: "Wie spat ist es? Es ist drei Uhr.",
      tags: ["a1", "zeit"],
    },
    {
      article: "das",
      de: "Essen",
      plural: "",
      tr: "yemek",
      example: "Das Essen schmeckt gut.",
      tags: ["a1", "gundelik"],
    },
    {
      article: "die",
      de: "Frage",
      plural: "Fragen",
      tr: "soru",
      example: "Ich habe eine Frage.",
      tags: ["a1"],
    },
    {
      article: "der",
      de: "Preis",
      plural: "Preise",
      tr: "fiyat",
      example: "Der Preis ist zu hoch.",
      tags: ["a2", "alisveris"],
    },
    {
      article: "das",
      de: "Zimmer",
      plural: "Zimmer",
      tr: "oda",
      example: "Mein Zimmer ist klein.",
      tags: ["a1", "ev"],
    },
    {
      article: "die",
      de: "Arbeit",
      plural: "",
      tr: "is",
      example: "Ich habe viel Arbeit.",
      tags: ["a2", "is"],
    },
    {
      article: "der",
      de: "Weg",
      plural: "Wege",
      tr: "yol",
      example: "Der Weg ist lang.",
      tags: ["a1"],
    },
    {
      article: "die",
      de: "Zeit",
      plural: "Zeiten",
      tr: "zaman",
      example: "Ich habe keine Zeit.",
      tags: ["a1", "zeit"],
    },
    {
      article: "das",
      de: "Auto",
      plural: "Autos",
      tr: "araba",
      example: "Das Auto ist neu.",
      tags: ["a1", "gundelik"],
    },
    {
      article: "der",
      de: "Name",
      plural: "Namen",
      tr: "isim",
      example: "Wie ist dein Name?",
      tags: ["a1"],
    },
    {
      article: "die",
      de: "Straße",
      plural: "Straßen",
      tr: "sokak / cadde",
      example: "Die Straße ist breit.",
      tags: ["a1", "stadt"],
    },
  ];

  function buildKey(v) {
    const art = normalize(v.article || "");
    const de = normalize(v.de || "");
    const tr = normalize(v.tr || "");
    return art + "|" + de + "|" + tr;
  }

  function autoAddForQuiz(minCount) {
    const existingKeys = new Set(state.vocab.map((v) => buildKey(v)));
    let added = 0;

    // Shuffle candidates to avoid always adding same order.
    const candidates = [...AUTO_WORDS];
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }

    for (const c of candidates) {
      if (state.vocab.length >= minCount) break;
      const key = buildKey(c);
      if (existingKeys.has(key)) continue;
      existingKeys.add(key);
      state.vocab.unshift({
        id: makeId(),
        article: c.article || "",
        de: c.de,
        plural: c.plural || "",
        tr: c.tr,
        example: c.example || "",
        notes: "",
        tags: Array.isArray(c.tags) ? c.tags : [],
        createdAt: nowIso(),
        updatedAt: nowIso(),
        lastSeenAt: "",
        correctCount: 0,
        wrongCount: 0,
      });
      added += 1;
    }

    if (added) saveState(state);
    return added;
  }

  function hashStr(s) {
    // Simple deterministic hash (32-bit).
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function weekKey() {
    // ISO week-ish key (local time, Monday as start).
    const d = new Date();
    const day = (d.getDay() + 6) % 7; // Mon=0..Sun=6
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - day);
    const y = d.getFullYear();
    const start = new Date(y, 0, 1);
    start.setHours(0, 0, 0, 0);
    const diffDays = Math.floor((d.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
    const wk = String(1 + Math.floor(diffDays / 7)).padStart(2, "0");
    return String(y) + "-W" + wk;
  }

  function pickQuestionFrom(items) {
    if (!items.length) return null;
    const weights = items.map((v) => 1.0 + clamp(score(v) * 3.0, 0, 3.0));
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < items.length; i++) {
      r -= weights[i];
      if (r <= 0) return items[i];
    }
    return items[items.length - 1];
  }

  function pickOptions(correctItem, dir, count) {
    const pool = state.vocab.filter((x) => x.id !== correctItem.id);
    const opts = [correctItem];
    while (opts.length < count && pool.length) {
      const idx = Math.floor(Math.random() * pool.length);
      opts.push(pool[idx]);
      pool.splice(idx, 1);
    }
    for (let i = opts.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [opts[i], opts[j]] = [opts[j], opts[i]];
    }
    return opts.map((v) => ({ id: v.id, label: dir === "de-tr" ? v.tr : fmtWord(v) }));
  }

  function updateSession() {
    const el = document.getElementById("session");
    if (!quiz.active) {
      el.textContent = "Heniz quiz baslamadi.";
      return;
    }
    const acc = quiz.asked ? Math.round((quiz.correct / quiz.asked) * 100) : 0;
    el.textContent =
      "Soru: " +
      quiz.asked +
      " • Dogru: " +
      quiz.correct +
      " • Yanlis: " +
      quiz.wrong +
      " • Basari: %" +
      acc;
  }

  function setQuizButtons() {
    document.getElementById("btnStart").disabled = quiz.active;
    document.getElementById("btnNext").disabled = !quiz.active;
    document.getElementById("btnStop").disabled = !quiz.active;
  }

  function showQA(show) {
    document.getElementById("qa").classList.toggle("hide", !show);
  }

  function newQuestion() {
    const dir = document.getElementById("quizDir").value;
    const mode = document.getElementById("quizMode").value;
    const pool = Array.isArray(quiz.poolIds) && quiz.poolIds.length
      ? state.vocab.filter((v) => quiz.poolIds.includes(v.id))
      : state.vocab;
    const q = pickQuestionFrom(pool);
    if (!q) {
      setToast(document.getElementById("quizToast"), "Once kelime ekle.");
      return;
    }
    quiz.currentId = q.id;
    quiz.locked = false;
    showQA(true);

    const question = dir === "de-tr" ? fmtWord(q) : q.tr;
    document.getElementById("question").textContent = "Soru: " + question;
    setToast(document.getElementById("feedback"), "Hazir.");

    const mc = document.getElementById("mc");
    const typing = document.getElementById("typing");
    mc.classList.toggle("hide", mode !== "mc");
    typing.classList.toggle("hide", mode !== "type");

    if (mode === "mc") {
      const count = Math.min(4, Math.max(2, state.vocab.length));
      const opts = pickOptions(q, dir, count);
      mc.innerHTML = "";
      for (const o of opts) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "optBtn";
        b.dataset.id = o.id;
        b.textContent = o.label || "(bos)";
        b.addEventListener("click", () => checkMc(o.id));
        mc.appendChild(b);
      }
    } else {
      const a = document.getElementById("answer");
      a.value = "";
      a.focus();
    }
  }

  function markResult(itemId, ok) {
    const v = state.vocab.find((x) => x.id === itemId);
    if (!v) return;
    v.lastSeenAt = nowIso();
    if (ok) v.correctCount = (v.correctCount || 0) + 1;
    else v.wrongCount = (v.wrongCount || 0) + 1;
    v.updatedAt = nowIso();
    saveState(state);
  }

  function reveal(itemId) {
    const dir = document.getElementById("quizDir").value;
    const v = state.vocab.find((x) => x.id === itemId);
    if (!v) return "";
    const ans = dir === "de-tr" ? v.tr : fmtWord(v);
    const ex = v.example ? " • Ornek: " + v.example : "";
    return ans + ex;
  }

  function lockMcButtons() {
    const mc = document.getElementById("mc");
    for (const el of mc.querySelectorAll("button")) el.disabled = true;
  }

  function checkMc(chosenId) {
    if (!quiz.active || quiz.locked) return;
    quiz.locked = true;
    quiz.asked += 1;
    const ok = chosenId === quiz.currentId;
    if (ok) quiz.correct += 1;
    else quiz.wrong += 1;

    markResult(quiz.currentId, ok);
    if (ok) {
      state.profile.totals.quizCorrect += 1;
      addPoints(10);
    } else {
      state.profile.totals.quizWrong += 1;
      addPoints(2);
    }
    updateSession();
    renderList();

    const mc = document.getElementById("mc");
    const btns = Array.from(mc.querySelectorAll("button"));
    for (const b of btns) b.classList.remove("correct", "wrong");

    lockMcButtons();
    for (const b of btns) {
      if (b.dataset.id === quiz.currentId) b.classList.add("correct");
      if (b.dataset.id === chosenId && chosenId !== quiz.currentId) b.classList.add("wrong");
    }

    setToast(
      document.getElementById("feedback"),
      ok ? "Dogru. " + reveal(quiz.currentId) : "Yanlis. Dogru cevap: " + reveal(quiz.currentId)
    );
  }

  function checkType() {
    if (!quiz.active || quiz.locked) return;
    quiz.locked = true;
    quiz.asked += 1;
    const dir = document.getElementById("quizDir").value;
    const v = state.vocab.find((x) => x.id === quiz.currentId);
    if (!v) return;
    const expected = dir === "de-tr" ? v.tr : fmtWord(v);
    const given = document.getElementById("answer").value;

    const expNorm = normalize(expected);
    const givNorm = normalize(given);
    let ok = false;
    if (dir === "de-tr") {
      const parts = expNorm
        .split(/[\/,;]/g)
        .map((x) => normalize(x))
        .filter(Boolean);
      ok = parts.some((p) => p && (givNorm === p || givNorm.includes(p) || p.includes(givNorm)));
    } else {
      ok = givNorm === normalize(expected);
    }

    if (ok) quiz.correct += 1;
    else quiz.wrong += 1;

    markResult(quiz.currentId, ok);
    if (ok) {
      state.profile.totals.quizCorrect += 1;
      addPoints(10);
    } else {
      state.profile.totals.quizWrong += 1;
      addPoints(2);
    }
    updateSession();
    renderList();

    setToast(
      document.getElementById("feedback"),
      ok ? "Dogru. " + reveal(quiz.currentId) : "Yanlis. Dogru cevap: " + reveal(quiz.currentId)
    );
  }

  function startQuiz() {
    const mode = document.getElementById("quizMode").value;
    const auto = document.getElementById("autoFill").checked;
    const plan = document.getElementById("quizPlan").value;
    const planCount = clamp(Number(document.getElementById("quizPlanCount").value) || 10, 5, 30);
    const minNeeded = mode === "mc" ? 4 : 1;
    if (auto && state.vocab.length < minNeeded) {
      const target = Math.max(8, minNeeded);
      const added = autoAddForQuiz(target);
      if (added) {
        setToast(
          document.getElementById("quizToast"),
          "Quiz icin " + added + " ornek kelime eklendi. (Toplam: " + state.vocab.length + ")"
        );
        renderAll();
      }
    }
    if (state.vocab.length < 1) {
      setToast(document.getElementById("quizToast"), "Quiz icin once kelime ekle (veya otomatik eklemeyi ac).");
      return;
    }
    const poolIds = (() => {
      if (plan === "daily") {
        const key = todayKey();
        const items = [...state.vocab].sort((a, b) => hashStr(key + a.id) - hashStr(key + b.id));
        return items.slice(0, Math.min(planCount, items.length)).map((v) => v.id);
      }
      if (plan === "weekly") {
        const key = weekKey();
        const items = [...state.vocab].sort((a, b) => hashStr(key + a.id) - hashStr(key + b.id));
        return items.slice(0, Math.min(planCount, items.length)).map((v) => v.id);
      }
      return [];
    })();

    quiz = { active: true, asked: 0, correct: 0, wrong: 0, currentId: null, locked: false, poolIds };
    setToast(document.getElementById("quizToast"), "Basladi. Istersen Enter ile cevabi kontrol et.");
    setQuizButtons();
    updateSession();
    newQuestion();
  }

  function stopQuiz() {
    quiz.active = false;
    quiz.currentId = null;
    quiz.locked = false;
    setToast(document.getElementById("quizToast"), "Quiz bitti.");
    showQA(false);
    setQuizButtons();
    updateSession();
  }

  function mountQuiz() {
    document.getElementById("btnStart").addEventListener("click", () => startQuiz());
    document.getElementById("btnNext").addEventListener("click", () => {
      if (!quiz.active) return;
      newQuestion();
    });
    document.getElementById("btnStop").addEventListener("click", () => stopQuiz());
    document.getElementById("btnAutoFill").addEventListener("click", () => {
      const mode = document.getElementById("quizMode").value;
      const minNeeded = mode === "mc" ? 8 : 4;
      const added = autoAddForQuiz(minNeeded);
      renderAll();
      setToast(
        document.getElementById("quizToast"),
        added
          ? "Ornek kelimeler eklendi: " + added + " (Toplam: " + state.vocab.length + ")"
          : "Eklenebilecek yeni ornek kalmadi. (Toplam: " + state.vocab.length + ")"
      );
    });
    document.getElementById("btnCheck").addEventListener("click", () => checkType());
    document.getElementById("btnReveal").addEventListener("click", () => {
      if (!quiz.active || !quiz.currentId) return;
      setToast(document.getElementById("feedback"), "Cevap: " + reveal(quiz.currentId));
    });
    document.getElementById("answer").addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        checkType();
      }
    });
    document.getElementById("quizMode").addEventListener("change", () => {
      if (!quiz.active) return;
      newQuestion();
    });
    document.getElementById("quizDir").addEventListener("change", () => {
      if (!quiz.active) return;
      newQuestion();
    });
  }

  // Verbs
  const VERBS = [
    { inf: "sein", ich: "bin", du: "bist", er: "ist", wir: "sind", ihr: "seid", sie: "sind" },
    { inf: "haben", ich: "habe", du: "hast", er: "hat", wir: "haben", ihr: "habt", sie: "haben" },
    { inf: "werden", ich: "werde", du: "wirst", er: "wird", wir: "werden", ihr: "werdet", sie: "werden" },
    { inf: "gehen", ich: "gehe", du: "gehst", er: "geht", wir: "gehen", ihr: "geht", sie: "gehen" },
    { inf: "kommen", ich: "komme", du: "kommst", er: "kommt", wir: "kommen", ihr: "kommt", sie: "kommen" },
    { inf: "machen", ich: "mache", du: "machst", er: "macht", wir: "machen", ihr: "macht", sie: "machen" },
    { inf: "sehen", ich: "sehe", du: "siehst", er: "sieht", wir: "sehen", ihr: "seht", sie: "sehen" },
    { inf: "geben", ich: "gebe", du: "gibst", er: "gibt", wir: "geben", ihr: "gebt", sie: "geben" },
    { inf: "nehmen", ich: "nehme", du: "nimmst", er: "nimmt", wir: "nehmen", ihr: "nehmt", sie: "nehmen" },
    {
      inf: "sprechen",
      ich: "spreche",
      du: "sprichst",
      er: "spricht",
      wir: "sprechen",
      ihr: "sprecht",
      sie: "sprechen",
    },
    { inf: "finden", ich: "finde", du: "findest", er: "findet", wir: "finden", ihr: "findet", sie: "finden" },
    { inf: "lernen", ich: "lerne", du: "lernst", er: "lernt", wir: "lernen", ihr: "lernt", sie: "lernen" },
  ];

  function renderVerbs() {
    const q = normalize(document.getElementById("vSearch").value);
    const tbody = document.getElementById("verbTbody");
    tbody.innerHTML = "";
    const rows = VERBS.filter((v) => normalize(v.inf).includes(q));
    for (const v of rows) {
      const tr = document.createElement("tr");
      const cols = [v.inf, v.ich, v.du, v.er, v.wir, v.ihr, v.sie];
      for (const c of cols) {
        const td = document.createElement("td");
        td.textContent = c;
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    }
  }

  function mountVerbs() {
    document.getElementById("vSearch").addEventListener("input", renderVerbs);
  }

  // Data: export/import
  function mountData() {
    document.getElementById("btnExport").addEventListener("click", () => {
      const box = document.getElementById("exportBox");
      box.value = JSON.stringify(state, null, 2);
      setToast(document.getElementById("dataToast"), "Export hazir.");
    });

    document.getElementById("btnCopy").addEventListener("click", async () => {
      const box = document.getElementById("exportBox");
      if (!box.value.trim()) box.value = JSON.stringify(state, null, 2);
      try {
        await navigator.clipboard.writeText(box.value);
        setToast(document.getElementById("dataToast"), "Kopyalandi.");
      } catch {
        setToast(document.getElementById("dataToast"), "Kopyalama basarisiz. Elle kopyala.");
      }
    });

    document.getElementById("btnImport").addEventListener("click", () => {
      const raw = document.getElementById("importBox").value;
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.vocab)) {
          setToast(document.getElementById("dataToast"), "Gecersiz format. { vocab: [...] } olmali.");
          return;
        }
        const incoming = parsed.vocab
          .filter((x) => x && typeof x === "object")
          .map((x) => ({
            id: typeof x.id === "string" ? x.id : makeId(),
            article: typeof x.article === "string" ? x.article : "",
            de: typeof x.de === "string" ? x.de : "",
            plural: typeof x.plural === "string" ? x.plural : "",
            tr: typeof x.tr === "string" ? x.tr : "",
            example: typeof x.example === "string" ? x.example : "",
            notes: typeof x.notes === "string" ? x.notes : "",
            tags: Array.isArray(x.tags) ? x.tags.filter((t) => typeof t === "string") : [],
            createdAt: typeof x.createdAt === "string" ? x.createdAt : nowIso(),
            updatedAt: typeof x.updatedAt === "string" ? x.updatedAt : nowIso(),
            lastSeenAt: typeof x.lastSeenAt === "string" ? x.lastSeenAt : "",
            correctCount: Number.isFinite(x.correctCount) ? x.correctCount : 0,
            wrongCount: Number.isFinite(x.wrongCount) ? x.wrongCount : 0,
          }))
          .filter((v) => normalize(v.de) && normalize(v.tr));

        const map = new Map(state.vocab.map((v) => [v.id, v]));
        let merged = 0;
        let added = 0;
        for (const v of incoming) {
          if (map.has(v.id)) {
            map.set(v.id, { ...map.get(v.id), ...v, updatedAt: nowIso() });
            merged += 1;
          } else {
            map.set(v.id, v);
            added += 1;
          }
        }
        state.vocab = Array.from(map.values()).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
        saveState(state);
        renderAll();
        setToast(
          document.getElementById("dataToast"),
          "Iceri alindi. Eklendi: " + added + ", guncellendi: " + merged
        );
      } catch {
        setToast(document.getElementById("dataToast"), "JSON parse hatasi.");
      }
    });

    document.getElementById("btnReset").addEventListener("click", () => {
      if (!confirm("Tum veriler silinsin mi? Bu islem geri alinmaz.")) return;
      localStorage.removeItem(STORAGE_KEY);
      state = { vocab: [], diary: [], profile: defaultProfile(), settings: defaultSettings() };
      editId = null;
      diaryEditId = null;
      quiz.active = false;
      renderAll();
      setToast(document.getElementById("dataToast"), "Sifirlandi.");
      resetForm();
      stopQuiz();
    });
  }

  function mountShortcuts() {
    document.addEventListener("keydown", (e) => {
      if (!e.altKey) return;
      if (e.key === "1") setTab("vocab");
      if (e.key === "2") setTab("cards");
      if (e.key === "3") setTab("ex");
      if (e.key === "4") setTab("quiz");
      if (e.key === "5") setTab("story");
      if (e.key === "6") setTab("alpha");
      if (e.key === "7") setTab("diary");
      if (e.key === "8") setTab("verbs");
      if (e.key === "9") setTab("data");
      if (e.key === "0") setTab("profile");
    });
  }

  function renderAll() {
    // Keep theme dropdowns in sync with tags.
    const cardTheme = document.getElementById("cardTheme");
    const exTheme = document.getElementById("exTheme");
    const sTheme = document.getElementById("sTheme");
    if (cardTheme) fillThemeSelect(cardTheme, true);
    if (exTheme) fillThemeSelect(exTheme, true);
    if (sTheme) fillThemeSelect(sTheme, true);

    renderList();
    renderVerbs();
    updateBadges();
    renderDiaryList();
    renderProfile();
  }

  mountTabs();
  mountVocab();
  mountCards();
  mountExercises();
  mountQuiz();
  mountStory();
  mountAlpha();
  mountDiary();
  mountVerbs();
  mountData();
  mountProfile();
  mountShortcuts();

  renderAll();
})();

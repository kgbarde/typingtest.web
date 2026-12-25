import { generateWords, QUOTES } from "./words.js";

/* ==========================================================================
   OliveType — Precision Typing Engine
   Zero external API needed: captures exact keystrokes using performance.now()
   and computes industry-standard WPM, Raw WPM, Accuracy, CPM, & Consistency.
   ========================================================================== */

const STORAGE_KEYS = {
  prefs: "olivetype_prefs_v1",
  history: "olivetype_history_v1",
  pbs: "olivetype_pbs_v1"
};

const TIME_PRESETS = [15, 30, 60, 120];
const WORD_PRESETS = [10, 25, 50, 100];
const QUOTE_PRESETS = ["short", "medium", "long"];
const CARET_STYLES = ["line", "block", "underline"];

const KEYMAP_ROWS = [
  ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"],
  ["a", "s", "d", "f", "g", "h", "j", "k", "l", ";"],
  ["z", "x", "c", "v", "b", "n", "m", ",", ".", "/"],
  [" "]
];

const dom = {
  appShell: document.getElementById("appShell"),
  brandBtn: document.getElementById("brandBtn"),
  headerPbValue: document.getElementById("headerPbValue"),
  soundToggleBtn: document.getElementById("soundToggleBtn"),
  keymapToggleBtn: document.getElementById("keymapToggleBtn"),
  historyBtn: document.getElementById("historyBtn"),
  themeToggleBtn: document.getElementById("themeToggleBtn"),

  togglePunctuation: document.getElementById("togglePunctuation"),
  toggleNumbers: document.getElementById("toggleNumbers"),
  modeBtns: document.querySelectorAll(".mode-btn"),
  diffBtns: document.querySelectorAll(".diff-btn"),
  subOptionsGroup: document.getElementById("subOptionsGroup"),

  typingView: document.getElementById("typingView"),
  primaryTimerLabel: document.getElementById("primaryTimerLabel"),
  primaryTimerValue: document.getElementById("primaryTimerValue"),
  liveWpm: document.getElementById("liveWpm"),
  liveAcc: document.getElementById("liveAcc"),
  liveErrors: document.getElementById("liveErrors"),
  capsWarning: document.getElementById("capsWarning"),
  customDrillBadge: document.getElementById("customDrillBadge"),
  exitDrillBtn: document.getElementById("exitDrillBtn"),
  caretCycleBtn: document.getElementById("caretCycleBtn"),
  caretStyleLabel: document.getElementById("caretStyleLabel"),
  progressFill: document.getElementById("progressFill"),

  typingCard: document.getElementById("typingCard"),
  hiddenInput: document.getElementById("hiddenInput"),
  wordsViewport: document.getElementById("wordsViewport"),
  wordsFlow: document.getElementById("wordsFlow"),
  caretEl: document.getElementById("caretEl"),
  quoteAuthor: document.getElementById("quoteAuthor"),

  restartBtn: document.getElementById("restartBtn"),
  newTextBtn: document.getElementById("newTextBtn"),
  customTimeQuickBtn: document.getElementById("customTimeQuickBtn"),
  keymapPanel: document.getElementById("keymapPanel"),

  resultsView: document.getElementById("resultsView"),
  resWpm: document.getElementById("resWpm"),
  resAcc: document.getElementById("resAcc"),
  resPbBadge: document.getElementById("resPbBadge"),
  resModeTag: document.getElementById("resModeTag"),
  wpmChart: document.getElementById("wpmChart"),
  chartWrap: document.getElementById("chartWrap"),
  chartTooltip: document.getElementById("chartTooltip"),
  resRawWpm: document.getElementById("resRawWpm"),
  resChars: document.getElementById("resChars"),
  resConsistency: document.getElementById("resConsistency"),
  resCpm: document.getElementById("resCpm"),
  resWordAcc: document.getElementById("resWordAcc"),
  resTime: document.getElementById("resTime"),
  missedWordsCard: document.getElementById("missedWordsCard"),
  missedCount: document.getElementById("missedCount"),
  missedChips: document.getElementById("missedChips"),
  practiceMissedBtn: document.getElementById("practiceMissedBtn"),
  nextTestBtn: document.getElementById("nextTestBtn"),
  repeatTestBtn: document.getElementById("repeatTestBtn"),
  copyResultBtn: document.getElementById("copyResultBtn"),
  copyResultLabel: document.getElementById("copyResultLabel"),

  customModal: document.getElementById("customModal"),
  customModalTitle: document.getElementById("customModalTitle"),
  customModalDesc: document.getElementById("customModalDesc"),
  customModalClose: document.getElementById("customModalClose"),
  customModalCancel: document.getElementById("customModalCancel"),
  customModalForm: document.getElementById("customModalForm"),
  customValueInput: document.getElementById("customValueInput"),
  customInputUnit: document.getElementById("customInputUnit"),
  customQuickPicks: document.getElementById("customQuickPicks"),

  historyDrawer: document.getElementById("historyDrawer"),
  historyCloseBtn: document.getElementById("historyCloseBtn"),
  historySummary: document.getElementById("historySummary"),
  historyList: document.getElementById("historyList"),
  clearHistoryBtn: document.getElementById("clearHistoryBtn"),
  toast: document.getElementById("toast")
};

const state = {
  mode: "time",         // "time" | "words" | "quote"
  timeLimit: 30,        // seconds (supports custom 5..3600)
  wordLimit: 25,        // words (supports custom 5..500)
  quoteLength: "medium",
  difficulty: "normal", // "normal" | "expert" | "code"
  punctuation: false,
  numbers: false,
  sound: false,
  showKeymap: false,
  theme: "dark",
  caretStyle: "line",

  customDrillWords: null,
  words: [],
  currentQuoteAuthor: "",
  typedWords: [],       // array of strings typed per word index
  currentWordIndex: 0,
  currentInput: "",

  started: false,
  finished: false,
  startTimeMs: 0,
  endTimeMs: 0,
  timerRaf: null,
  sampleInterval: null,
  lastSampleSecond: 0,
  lastSampleTyped: 0,
  lastSampleErrors: 0,
  idleCaretTimer: null,

  // Keystroke-level accurate counters
  totalKeystrokes: 0,
  correctKeystrokes: 0,
  errorKeystrokes: 0,
  samples: [],          // [{ sec, wpm, raw, errors }]

  tabArmed: false,
  tabTimer: null,
  lastResult: null,
  lastWrongWords: [],
  audioCtx: null,
  modalTarget: "time",
  keymapEls: new Map(),
  toastTimer: null
};

/* ---------- Storage Helpers ---------- */
function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota/privacy errors
  }
}

function loadPrefs() {
  const saved = loadJSON(STORAGE_KEYS.prefs, {});
  if (saved.mode) state.mode = saved.mode;
  if (saved.timeLimit) state.timeLimit = Number(saved.timeLimit) || 30;
  if (saved.wordLimit) state.wordLimit = Number(saved.wordLimit) || 25;
  if (saved.quoteLength) state.quoteLength = saved.quoteLength;
  if (saved.difficulty) state.difficulty = saved.difficulty;
  if (typeof saved.punctuation === "boolean") state.punctuation = saved.punctuation;
  if (typeof saved.numbers === "boolean") state.numbers = saved.numbers;
  if (typeof saved.sound === "boolean") state.sound = saved.sound;
  if (typeof saved.showKeymap === "boolean") state.showKeymap = saved.showKeymap;
  if (saved.theme === "light" || saved.theme === "dark") state.theme = saved.theme;
  if (CARET_STYLES.includes(saved.caretStyle)) state.caretStyle = saved.caretStyle;
}

function savePrefs() {
  saveJSON(STORAGE_KEYS.prefs, {
    mode: state.mode,
    timeLimit: state.timeLimit,
    wordLimit: state.wordLimit,
    quoteLength: state.quoteLength,
    difficulty: state.difficulty,
    punctuation: state.punctuation,
    numbers: state.numbers,
    sound: state.sound,
    showKeymap: state.showKeymap,
    theme: state.theme,
    caretStyle: state.caretStyle
  });
}

function getModeKey() {
  if (state.mode === "time") return `time_${state.timeLimit}`;
  if (state.mode === "words") return `words_${state.wordLimit}`;
  return `quote_${state.quoteLength}`;
}

function getModeLabel() {
  if (state.customDrillWords) return "missed drill";
  if (state.mode === "time") return `time ${formatDurationShort(state.timeLimit)}`;
  if (state.mode === "words") return `words ${state.wordLimit}`;
  return `quote (${state.quoteLength})`;
}

function formatDurationShort(sec) {
  if (sec >= 60 && sec % 60 === 0) return `${sec / 60}m`;
  if (sec >= 60) return `${Math.floor(sec / 60)}m ${sec % 60}s`;
  return `${sec}s`;
}

function updateHeaderPB() {
  const pbs = loadJSON(STORAGE_KEYS.pbs, {});
  const val = pbs[getModeKey()] || 0;
  dom.headerPbValue.textContent = String(val);
}

/* ---------- Subtle Web Audio Mechanical Key Synth ---------- */
function playSound(type) {
  if (!state.sound) return;
  try {
    if (!state.audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      state.audioCtx = new Ctx();
    }
    const ctx = state.audioCtx;
    if (ctx.state === "suspended") ctx.resume();

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === "key") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520 + Math.random() * 80, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.032);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
      osc.start(now);
      osc.stop(now + 0.04);
    } else if (type === "error") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.075);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.start(now);
      osc.stop(now + 0.085);
    } else if (type === "finish") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.08);
      osc.frequency.setValueAtTime(783.99, now + 0.16);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.start(now);
      osc.stop(now + 0.35);
    }
  } catch {
    // Web Audio not available
  }
}

/* ---------- Toast ---------- */
function showToast(msg) {
  dom.toast.textContent = msg;
  dom.toast.classList.add("is-show");
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => {
    dom.toast.classList.remove("is-show");
  }, 2100);
}

/* ---------- Button Ripple ---------- */
function attachRipple(e) {
  const btn = e.target.closest(".action-btn, .cfg-btn, .icon-btn, .pick-btn");
  if (!btn) return;
  const rect = btn.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height);
  const circle = document.createElement("span");
  circle.className = "ripple";
  circle.style.width = `${size}px`;
  circle.style.height = `${size}px`;
  circle.style.left = `${e.clientX - rect.left - size / 2}px`;
  circle.style.top = `${e.clientY - rect.top - size / 2}px`;
  btn.appendChild(circle);
  setTimeout(() => circle.remove(), 580);
}

/* ---------- Theme, Sound, Caret, Keymap UI ---------- */
function applyTheme() {
  document.documentElement.setAttribute("data-theme", state.theme);
  dom.themeToggleBtn.setAttribute("aria-pressed", String(state.theme === "light"));
}

function applyCaretStyle() {
  dom.caretEl.classList.remove("caret-line", "caret-block", "caret-underline");
  dom.caretEl.classList.add(`caret-${state.caretStyle}`);
  dom.caretStyleLabel.textContent = state.caretStyle;
  updateCaretPosition();
}

function buildKeymap() {
  dom.keymapPanel.innerHTML = "";
  state.keymapEls.clear();
  for (const row of KEYMAP_ROWS) {
    const rowEl = document.createElement("div");
    rowEl.className = "km-row";
    for (const k of row) {
      const keyEl = document.createElement("div");
      keyEl.className = "km-key" + (k === " " ? " is-space" : "");
      keyEl.textContent = k === " " ? "space" : k;
      rowEl.appendChild(keyEl);
      state.keymapEls.set(k, keyEl);
    }
    dom.keymapPanel.appendChild(rowEl);
  }
}

function flashKey(key) {
  if (!state.showKeymap) return;
  const el = state.keymapEls.get(key.toLowerCase());
  if (!el) return;
  el.classList.add("is-hit");
  setTimeout(() => el.classList.remove("is-hit"), 110);
}

function renderSubOptions() {
  dom.subOptionsGroup.innerHTML = "";
  if (state.mode === "time") {
    for (const sec of TIME_PRESETS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cfg-btn" + (state.timeLimit === sec ? " is-active" : "");
      btn.textContent = `${sec}s`;
      btn.addEventListener("click", () => {
        state.timeLimit = sec;
        state.customDrillWords = null;
        savePrefs();
        renderSubOptions();
        resetTest(true);
      });
      dom.subOptionsGroup.appendChild(btn);
    }
    const isCustom = !TIME_PRESETS.includes(state.timeLimit);
    const customBtn = document.createElement("button");
    customBtn.type = "button";
    customBtn.className = "cfg-btn" + (isCustom ? " is-active" : "");
    customBtn.textContent = isCustom ? `${formatDurationShort(state.timeLimit)} ✎` : "custom";
    customBtn.title = "Set any custom time (5s - 3600s)";
    customBtn.addEventListener("click", () => openCustomModal("time"));
    dom.subOptionsGroup.appendChild(customBtn);
  } else if (state.mode === "words") {
    for (const count of WORD_PRESETS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cfg-btn" + (state.wordLimit === count ? " is-active" : "");
      btn.textContent = String(count);
      btn.addEventListener("click", () => {
        state.wordLimit = count;
        state.customDrillWords = null;
        savePrefs();
        renderSubOptions();
        resetTest(true);
      });
      dom.subOptionsGroup.appendChild(btn);
    }
    const isCustom = !WORD_PRESETS.includes(state.wordLimit);
    const customBtn = document.createElement("button");
    customBtn.type = "button";
    customBtn.className = "cfg-btn" + (isCustom ? " is-active" : "");
    customBtn.textContent = isCustom ? `${state.wordLimit} ✎` : "custom";
    customBtn.title = "Set any custom word count (5 - 500)";
    customBtn.addEventListener("click", () => openCustomModal("words"));
    dom.subOptionsGroup.appendChild(customBtn);
  } else {
    for (const len of QUOTE_PRESETS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cfg-btn" + (state.quoteLength === len ? " is-active" : "");
      btn.textContent = len;
      btn.addEventListener("click", () => {
        state.quoteLength = len;
        state.customDrillWords = null;
        savePrefs();
        renderSubOptions();
        resetTest(true);
      });
      dom.subOptionsGroup.appendChild(btn);
    }
  }
}

function syncToolbarUI() {
  dom.togglePunctuation.setAttribute("aria-pressed", String(state.punctuation));
  dom.toggleNumbers.setAttribute("aria-pressed", String(state.numbers));
  dom.soundToggleBtn.setAttribute("aria-pressed", String(state.sound));
  dom.keymapToggleBtn.setAttribute("aria-pressed", String(state.showKeymap));
  dom.keymapPanel.hidden = !state.showKeymap;
  dom.customDrillBadge.hidden = !state.customDrillWords;

  dom.modeBtns.forEach((btn) => {
    const active = btn.dataset.mode === state.mode;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", String(active));
  });

  dom.diffBtns.forEach((btn) => {
    const active = btn.dataset.diff === state.difficulty;
    btn.classList.toggle("is-active", active);
  });

  renderSubOptions();
  updateHeaderPB();
}

/* ---------- Word Generation & Rendering ---------- */
function pickQuoteByLength(length) {
  const sorted = [...QUOTES].sort((a, b) => a.text.length - b.text.length);
  if (length === "short") {
    const pool = sorted.slice(0, 4);
    return pool[Math.floor(Math.random() * pool.length)];
  }
  if (length === "long") {
    const pool = sorted.slice(-4);
    return pool[Math.floor(Math.random() * pool.length)];
  }
  const pool = sorted.slice(3, 9);
  return pool[Math.floor(Math.random() * pool.length)];
}

function buildWordsList() {
  state.currentQuoteAuthor = "";
  if (state.customDrillWords && state.customDrillWords.length > 0) {
    const count = state.mode === "words" ? state.wordLimit : Math.max(40, state.customDrillWords.length * 3);
    return generateWords({ count, customWords: state.customDrillWords });
  }
  if (state.mode === "quote") {
    const q = pickQuoteByLength(state.quoteLength);
    state.currentQuoteAuthor = q.author;
    return q.text.split(/\s+/);
  }
  if (state.mode === "words") {
    return generateWords({
      count: state.wordLimit,
      difficulty: state.difficulty,
      punctuation: state.punctuation,
      numbers: state.numbers
    });
  }
  // Time mode: generate generous initial buffer (auto-extends if user is fast!)
  const buffer = Math.max(90, Math.ceil(state.timeLimit * 2.8));
  return generateWords({
    count: buffer,
    difficulty: state.difficulty,
    punctuation: state.punctuation,
    numbers: state.numbers
  });
}

function appendMoreWords(extraCount = 50) {
  const extra = generateWords({
    count: extraCount,
    difficulty: state.difficulty,
    punctuation: state.punctuation,
    numbers: state.numbers,
    customWords: state.customDrillWords
  });
  const startIdx = state.words.length;
  state.words.push(...extra);
  for (let i = 0; i < extra.length; i++) {
    state.typedWords.push("");
    dom.wordsFlow.appendChild(createWordElement(extra[i], startIdx + i));
  }
}

function createWordElement(word, index) {
  const wordEl = document.createElement("span");
  wordEl.className = "word";
  wordEl.dataset.idx = String(index);
  for (let i = 0; i < word.length; i++) {
    const chEl = document.createElement("span");
    chEl.className = "char";
    chEl.textContent = word[i];
    wordEl.appendChild(chEl);
  }
  return wordEl;
}

function renderAllWords() {
  dom.wordsFlow.innerHTML = "";
  dom.wordsFlow.style.transform = "translate3d(0, 0, 0)";
  const frag = document.createDocumentFragment();
  for (let i = 0; i < state.words.length; i++) {
    frag.appendChild(createWordElement(state.words[i], i));
  }
  dom.wordsFlow.appendChild(frag);

  if (state.currentQuoteAuthor) {
    dom.quoteAuthor.textContent = `— ${state.currentQuoteAuthor}`;
    dom.quoteAuthor.hidden = false;
  } else {
    dom.quoteAuthor.hidden = true;
  }

  refreshWordDOM(0);
  requestAnimationFrame(() => updateCaretPosition());
}

function refreshWordDOM(idx) {
  const wordEl = dom.wordsFlow.children[idx];
  if (!wordEl) return;
  const target = state.words[idx];
  const typed = idx === state.currentWordIndex ? state.currentInput : (state.typedWords[idx] || "");

  // Remove old extra char spans
  while (wordEl.children.length > target.length) {
    wordEl.removeChild(wordEl.lastChild);
  }

  let hasMistake = false;
  for (let i = 0; i < target.length; i++) {
    const chEl = wordEl.children[i];
    chEl.classList.remove("is-correct", "is-wrong");
    if (i < typed.length) {
      if (typed[i] === target[i]) {
        chEl.classList.add("is-correct");
      } else {
        chEl.classList.add("is-wrong");
        hasMistake = true;
      }
    }
  }

  // Extra typed characters beyond word length
  for (let i = target.length; i < typed.length; i++) {
    const extraEl = document.createElement("span");
    extraEl.className = "char is-extra";
    extraEl.textContent = typed[i];
    wordEl.appendChild(extraEl);
    hasMistake = true;
  }

  const isCompleted = idx < state.currentWordIndex;
  const isIncomplete = isCompleted && typed.length < target.length;
  wordEl.classList.toggle("is-active", idx === state.currentWordIndex);
  wordEl.classList.toggle("is-wrong", isCompleted && (hasMistake || isIncomplete));
}

/* ---------- Smooth Caret & Auto-Scroll ---------- */
function updateCaretPosition() {
  const wordEl = dom.wordsFlow.children[state.currentWordIndex];
  if (!wordEl) return;

  const viewportRect = dom.wordsViewport.getBoundingClientRect();
  const wordRect = wordEl.getBoundingClientRect();

  // Auto-scroll so active word stays on line 1 or 2 of the 3-line viewport
  const activeTopInFlow = wordEl.offsetTop;
  const lineHeight = wordEl.offsetHeight || 52;
  const targetScrollY = activeTopInFlow > lineHeight * 1.1 ? activeTopInFlow - lineHeight : 0;
  dom.wordsFlow.style.transform = `translate3d(0, -${targetScrollY}px, 0)`;

  const pos = state.currentInput.length;
  let caretLeft;
  let caretTop;
  let caretHeight = lineHeight * 0.68;

  if (pos === 0) {
    const firstChar = wordEl.children[0];
    const r = firstChar ? firstChar.getBoundingClientRect() : wordRect;
    caretLeft = r.left - viewportRect.left - 1;
    caretTop = r.top - viewportRect.top + (r.height - caretHeight) / 2;
  } else if (pos <= wordEl.children.length) {
    const prevChar = wordEl.children[pos - 1];
    const r = prevChar.getBoundingClientRect();
    caretLeft = r.right - viewportRect.left;
    caretTop = r.top - viewportRect.top + (r.height - caretHeight) / 2;
  } else {
    const lastChar = wordEl.lastChild;
    const r = lastChar ? lastChar.getBoundingClientRect() : wordRect;
    caretLeft = r.right - viewportRect.left;
    caretTop = r.top - viewportRect.top + (r.height - caretHeight) / 2;
  }

  // Compensate for transform transition lag using flow-relative math
  const offsetY = wordEl.offsetTop - targetScrollY;
  const visualHeight = state.caretStyle === "underline" ? 3.5 : Math.max(24, caretHeight);
  const adjustedTop = state.caretStyle === "underline"
    ? offsetY + lineHeight - 10
    : offsetY + (lineHeight - visualHeight) / 2;

  dom.caretEl.style.height = `${visualHeight}px`;
  dom.caretEl.style.transform = `translate3d(${Math.max(0, caretLeft)}px, ${Math.max(0, adjustedTop)}px, 0)`;
}

function wakeCaret() {
  dom.caretEl.classList.remove("is-idle");
  clearTimeout(state.idleCaretTimer);
  state.idleCaretTimer = setTimeout(() => {
    dom.caretEl.classList.add("is-idle");
  }, 550);
}

/* ---------- Industry-Standard Accurate Math ---------- */
function computeCharStats(includeCurrent = true) {
  let correctCharsForWpm = 0; // Only fully correct words + trailing spaces (and matching chars in current word)
  let rawCorrectChars = 0;
  let incorrectChars = 0;
  let extraChars = 0;
  let missedChars = 0;
  let correctWords = 0;
  let completedWords = 0;
  const wrongWords = [];

  const limit = includeCurrent ? state.currentWordIndex + 1 : state.currentWordIndex;

  for (let i = 0; i < limit && i < state.words.length; i++) {
    const target = state.words[i];
    const typed = i === state.currentWordIndex ? state.currentInput : (state.typedWords[i] || "");
    const isCompleted = i < state.currentWordIndex;

    if (isCompleted) {
      completedWords++;
    }

    let wordAllRight = typed.length === target.length;
    const minLen = Math.min(target.length, typed.length);

    for (let c = 0; c < minLen; c++) {
      if (typed[c] === target[c]) {
        rawCorrectChars++;
      } else {
        incorrectChars++;
        wordAllRight = false;
      }
    }

    if (typed.length > target.length) {
      extraChars += typed.length - target.length;
      wordAllRight = false;
    } else if (isCompleted && typed.length < target.length) {
      missedChars += target.length - typed.length;
      wordAllRight = false;
    }

    if (isCompleted) {
      if (wordAllRight) {
        correctWords++;
        correctCharsForWpm += target.length + 1; // +1 for space
      } else {
        wrongWords.push(target);
      }
    } else {
      // Current partial word: count exact matching chars in place for responsive live WPM
      let matching = 0;
      for (let c = 0; c < minLen; c++) {
        if (typed[c] === target[c]) matching++;
      }
      correctCharsForWpm += matching;
    }
  }

  return {
    correctCharsForWpm,
    rawCorrectChars,
    incorrectChars,
    extraChars,
    missedChars,
    correctWords,
    completedWords,
    wrongWords
  };
}

function getElapsedSeconds() {
  if (!state.started) return 0;
  const end = state.finished ? state.endTimeMs : performance.now();
  return Math.max(0.05, (end - state.startTimeMs) / 1000);
}

function computeConsistency(samples) {
  if (!samples || samples.length < 2) return 100;
  const raws = samples.map((s) => s.raw).filter((v) => v >= 0);
  if (raws.length < 2) return 100;
  const mean = raws.reduce((a, b) => a + b, 0) / raws.length;
  if (mean <= 0) return 0;
  const variance = raws.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / raws.length;
  const stdDev = Math.sqrt(variance);
  const cv = stdDev / mean;
  return Math.max(0, Math.min(100, Math.round(100 - cv * 100)));
}

function computeSnapshot() {
  const elapsedSec = getElapsedSeconds();
  const elapsedMin = Math.max(elapsedSec / 60, 1 / 600);
  const chars = computeCharStats(true);

  const wpm = Math.max(0, Math.round((chars.correctCharsForWpm / 5) / elapsedMin));
  const rawWpm = Math.max(0, Math.round((state.totalKeystrokes / 5) / elapsedMin));
  const cpm = Math.max(0, Math.round(chars.correctCharsForWpm / elapsedMin));
  const accuracy = state.totalKeystrokes > 0
    ? Math.max(0, Math.min(100, Math.round((state.correctKeystrokes / state.totalKeystrokes) * 100)))
    : 100;
  const wordAcc = chars.completedWords > 0
    ? Math.round((chars.correctWords / chars.completedWords) * 100)
    : accuracy;

  return {
    elapsedSec,
    wpm,
    rawWpm,
    cpm,
    accuracy,
    wordAcc,
    chars
  };
}

/* ---------- Test Lifecycle ---------- */
function clearTimers() {
  if (state.timerRaf) cancelAnimationFrame(state.timerRaf);
  state.timerRaf = null;
  if (state.sampleInterval) clearInterval(state.sampleInterval);
  state.sampleInterval = null;
}

function startTest() {
  if (state.started || state.finished) return;
  state.started = true;
  state.startTimeMs = performance.now();
  state.lastSampleSecond = 0;
  state.lastSampleTyped = 0;
  state.lastSampleErrors = 0;
  dom.appShell.classList.add("is-typing");

  // Take 1-second samples for the WPM & Raw WPM chart
  state.sampleInterval = setInterval(() => {
    if (!state.started || state.finished) return;
    recordSecondSample();
  }, 1000);

  const tick = () => {
    if (!state.started || state.finished) return;
    updateLiveStats();

    if (state.mode === "time") {
      const elapsed = (performance.now() - state.startTimeMs) / 1000;
      const remain = Math.max(0, state.timeLimit - elapsed);
      dom.primaryTimerValue.textContent = remain >= 60
        ? formatClock(Math.ceil(remain))
        : String(Math.ceil(remain));
      dom.progressFill.style.width = `${Math.min(100, (elapsed / state.timeLimit) * 100)}%`;

      if (elapsed >= state.timeLimit) {
        finishTest();
        return;
      }
    }
    state.timerRaf = requestAnimationFrame(tick);
  };
  state.timerRaf = requestAnimationFrame(tick);
}

function formatClock(totalSeconds) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function recordSecondSample() {
  const elapsed = (performance.now() - state.startTimeMs) / 1000;
  const sec = Math.max(1, Math.round(elapsed));
  if (sec <= state.lastSampleSecond) return;

  const snap = computeSnapshot();
  const deltaTyped = state.totalKeystrokes - state.lastSampleTyped;
  const deltaErrors = state.errorKeystrokes - state.lastSampleErrors;
  const instantRaw = Math.max(0, Math.round((deltaTyped / 5) * 60));

  state.samples.push({
    sec,
    wpm: snap.wpm,
    raw: instantRaw,
    errors: Math.max(0, deltaErrors)
  });

  state.lastSampleSecond = sec;
  state.lastSampleTyped = state.totalKeystrokes;
  state.lastSampleErrors = state.errorKeystrokes;
}

function updateLiveStats() {
  if (!state.started) {
    dom.liveWpm.textContent = "0";
    dom.liveAcc.textContent = "100%";
    dom.liveErrors.textContent = "0";
    if (state.mode === "time") {
      dom.primaryTimerLabel.textContent = "time";
      dom.primaryTimerValue.textContent = state.timeLimit >= 60
        ? formatClock(state.timeLimit)
        : String(state.timeLimit);
    } else {
      dom.primaryTimerLabel.textContent = "words";
      dom.primaryTimerValue.textContent = `0/${state.words.length}`;
    }
    dom.progressFill.style.width = "0%";
    return;
  }

  const snap = computeSnapshot();
  dom.liveWpm.textContent = String(snap.wpm);
  dom.liveAcc.textContent = `${snap.accuracy}%`;
  dom.liveErrors.textContent = String(state.errorKeystrokes);

  if (state.mode !== "time") {
    const done = state.currentWordIndex;
    dom.primaryTimerLabel.textContent = "words";
    dom.primaryTimerValue.textContent = `${done}/${state.words.length}`;
    dom.progressFill.style.width = `${Math.min(100, (done / Math.max(1, state.words.length)) * 100)}%`;
  }
}

function finishTest() {
  if (state.finished) return;
  state.finished = true;
  state.endTimeMs = state.mode === "time"
    ? state.startTimeMs + state.timeLimit * 1000
    : performance.now();

  // Save current partial word if user typed something before timer hit zero
  if (state.currentInput.length > 0 && state.currentWordIndex < state.words.length) {
    state.typedWords[state.currentWordIndex] = state.currentInput;
  }

  clearTimers();
  recordSecondSample();
  dom.appShell.classList.remove("is-typing");
  dom.progressFill.style.width = "100%";
  playSound("finish");

  const snap = computeSnapshot();
  const consistency = computeConsistency(state.samples);
  const modeKey = getModeKey();
  const modeLabel = getModeLabel();

  // Unique missed words list
  const uniqueMissed = [...new Set(snap.chars.wrongWords)];
  state.lastWrongWords = uniqueMissed;

  const result = {
    date: new Date().toISOString(),
    modeKey,
    modeLabel,
    difficulty: state.difficulty,
    wpm: snap.wpm,
    rawWpm: snap.rawWpm,
    accuracy: snap.accuracy,
    wordAcc: snap.wordAcc,
    consistency,
    cpm: snap.cpm,
    elapsedSec: Number(snap.elapsedSec.toFixed(1)),
    chars: snap.chars,
    samples: state.samples
  };
  state.lastResult = result;

  // Save PB & History (skip PB overwrite for custom missed drill)
  let isNewPb = false;
  if (!state.customDrillWords && result.wpm > 0) {
    const pbs = loadJSON(STORAGE_KEYS.pbs, {});
    if (result.wpm > (pbs[modeKey] || 0)) {
      pbs[modeKey] = result.wpm;
      saveJSON(STORAGE_KEYS.pbs, pbs);
      isNewPb = true;
    }
    const history = loadJSON(STORAGE_KEYS.history, []);
    history.unshift({
      date: result.date,
      modeLabel: result.modeLabel,
      difficulty: result.difficulty,
      wpm: result.wpm,
      rawWpm: result.rawWpm,
      accuracy: result.accuracy,
      consistency: result.consistency
    });
    saveJSON(STORAGE_KEYS.history, history.slice(0, 30));
    updateHeaderPB();
  }

  renderResultsView(result, isNewPb, uniqueMissed);
}

function animateNumber(el, target, suffix = "", duration = 620) {
  const start = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = `${Math.round(target * eased)}${suffix}`;
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function renderResultsView(res, isNewPb, uniqueMissed) {
  dom.typingView.hidden = true;
  dom.resultsView.hidden = false;

  animateNumber(dom.resWpm, res.wpm);
  animateNumber(dom.resAcc, res.accuracy, "%");
  animateNumber(dom.resRawWpm, res.rawWpm);
  animateNumber(dom.resConsistency, res.consistency, "%");
  animateNumber(dom.resCpm, res.cpm);
  animateNumber(dom.resWordAcc, res.wordAcc, "%");

  dom.resPbBadge.hidden = !isNewPb;
  dom.resModeTag.textContent = `${res.modeLabel} · ${res.difficulty}`;
  dom.resChars.textContent = `${res.chars.rawCorrectChars}/${res.chars.incorrectChars}/${res.chars.extraChars}/${res.chars.missedChars}`;
  dom.resTime.textContent = `${res.elapsedSec}s`;

  if (uniqueMissed.length > 0) {
    dom.missedWordsCard.hidden = false;
    dom.missedCount.textContent = String(uniqueMissed.length);
    dom.missedChips.innerHTML = "";
    uniqueMissed.slice(0, 24).forEach((w) => {
      const chip = document.createElement("span");
      chip.className = "missed-chip";
      chip.textContent = w;
      dom.missedChips.appendChild(chip);
    });
  } else {
    dom.missedWordsCard.hidden = true;
  }

  renderChart(res.samples);
}

/* ---------- Interactive SVG Chart (Strictly Olive Luxe Palette) ---------- */
function renderChart(rawSamples) {
  const svg = dom.wpmChart;
  svg.innerHTML = "";
  const W = 760;
  const H = 220;
  const pad = { top: 18, right: 18, bottom: 28, left: 42 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  let samples = rawSamples.slice();
  if (samples.length === 0) {
    samples = [{ sec: 1, wpm: 0, raw: 0, errors: 0 }];
  }
  if (samples.length === 1) {
    samples = [{ sec: 0, wpm: 0, raw: 0, errors: 0 }, samples[0]];
  }

  const maxY = Math.max(40, ...samples.map((s) => Math.max(s.wpm, s.raw))) * 1.15;
  const minX = samples[0].sec;
  const maxX = Math.max(minX + 1, samples[samples.length - 1].sec);

  const xOf = (sec) => pad.left + ((sec - minX) / (maxX - minX)) * plotW;
  const yOf = (val) => pad.top + plotH - (val / maxY) * plotH;

  const ns = "http://www.w3.org/2000/svg";
  const make = (tag, attrs = {}) => {
    const el = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    return el;
  };

  // Gradient fill strictly from Olive Luxe CSS variables
  const defs = make("defs");
  const grad = make("linearGradient", { id: "oliveAreaGrad", x1: "0", y1: "0", x2: "0", y2: "1" });
  grad.appendChild(make("stop", { offset: "0%", "stop-color": "var(--accent)", "stop-opacity": "0.34" }));
  grad.appendChild(make("stop", { offset: "100%", "stop-color": "var(--accent)", "stop-opacity": "0.02" }));
  defs.appendChild(grad);
  svg.appendChild(defs);

  // Grid lines
  const gridSteps = 4;
  for (let i = 0; i <= gridSteps; i++) {
    const val = (maxY / gridSteps) * i;
    const y = yOf(val);
    svg.appendChild(make("line", {
      x1: pad.left,
      y1: y,
      x2: W - pad.right,
      y2: y,
      stroke: "var(--border-strong)",
      "stroke-opacity": "0.35",
      "stroke-dasharray": i === 0 ? "" : "4 5"
    }));
    const label = make("text", {
      x: pad.left - 10,
      y: y + 4,
      "text-anchor": "end",
      fill: "var(--ink-muted)",
      "font-size": "11",
      "font-family": "var(--font-mono)"
    });
    label.textContent = String(Math.round(val));
    svg.appendChild(label);
  }

  // X-axis ticks
  const tickCount = Math.min(6, samples.length);
  for (let i = 0; i < tickCount; i++) {
    const s = samples[Math.floor((i * (samples.length - 1)) / Math.max(1, tickCount - 1))];
    const t = make("text", {
      x: xOf(s.sec),
      y: H - 6,
      "text-anchor": "middle",
      fill: "var(--ink-muted)",
      "font-size": "11",
      "font-family": "var(--font-mono)"
    });
    t.textContent = `${s.sec}s`;
    svg.appendChild(t);
  }

  const rawPathD = samples.map((s, i) => `${i === 0 ? "M" : "L"} ${xOf(s.sec).toFixed(1)} ${yOf(s.raw).toFixed(1)}`).join(" ");
  const wpmPathD = samples.map((s, i) => `${i === 0 ? "M" : "L"} ${xOf(s.sec).toFixed(1)} ${yOf(s.wpm).toFixed(1)}`).join(" ");
  const areaD = `${wpmPathD} L ${xOf(samples[samples.length - 1].sec).toFixed(1)} ${(pad.top + plotH).toFixed(1)} L ${xOf(samples[0].sec).toFixed(1)} ${(pad.top + plotH).toFixed(1)} Z`;

  svg.appendChild(make("path", { d: areaD, fill: "url(#oliveAreaGrad)" }));
  svg.appendChild(make("path", {
    d: rawPathD,
    fill: "none",
    stroke: "var(--olive-600)",
    "stroke-width": "2.2",
    "stroke-dasharray": "5 5",
    "stroke-linecap": "round"
  }));
  svg.appendChild(make("path", {
    d: wpmPathD,
    fill: "none",
    stroke: "var(--accent)",
    "stroke-width": "3.2",
    "stroke-linecap": "round",
    "stroke-linejoin": "round"
  }));

  // Error dots
  for (const s of samples) {
    if (s.errors > 0) {
      svg.appendChild(make("circle", {
        cx: xOf(s.sec),
        cy: yOf(s.wpm),
        r: Math.min(7, 3.5 + s.errors * 0.7),
        fill: "var(--ink)",
        stroke: "var(--accent)",
        "stroke-width": "2"
      }));
    }
  }

  // Hover indicator & interactive tooltip
  const hoverLine = make("line", {
    x1: 0, y1: pad.top, x2: 0, y2: pad.top + plotH,
    stroke: "var(--accent)",
    "stroke-width": "1.5",
    "stroke-dasharray": "3 3",
    opacity: "0"
  });
  const hoverDot = make("circle", {
    r: "5",
    fill: "var(--accent)",
    stroke: "var(--bg)",
    "stroke-width": "2",
    opacity: "0"
  });
  svg.appendChild(hoverLine);
  svg.appendChild(hoverDot);

  svg.onmousemove = (evt) => {
    const rect = svg.getBoundingClientRect();
    const relX = ((evt.clientX - rect.left) / rect.width) * W;
    let closest = samples[0];
    let bestDist = Infinity;
    for (const s of samples) {
      const d = Math.abs(xOf(s.sec) - relX);
      if (d < bestDist) {
        bestDist = d;
        closest = s;
      }
    }
    const cx = xOf(closest.sec);
    const cy = yOf(closest.wpm);
    hoverLine.setAttribute("x1", String(cx));
    hoverLine.setAttribute("x2", String(cx));
    hoverLine.setAttribute("opacity", "0.75");
    hoverDot.setAttribute("cx", String(cx));
    hoverDot.setAttribute("cy", String(cy));
    hoverDot.setAttribute("opacity", "1");

    dom.chartTooltip.hidden = false;
    dom.chartTooltip.style.left = `${(cx / W) * 100}%`;
    dom.chartTooltip.style.top = `${(cy / H) * 100}%`;
    dom.chartTooltip.innerHTML =
      `sec ${closest.sec}s<br>` +
      `net: <strong>${closest.wpm}</strong> wpm<br>` +
      `raw: <strong>${closest.raw}</strong> wpm<br>` +
      `err: <strong>${closest.errors}</strong>`;
  };
  svg.onmouseleave = () => {
    hoverLine.setAttribute("opacity", "0");
    hoverDot.setAttribute("opacity", "0");
    dom.chartTooltip.hidden = true;
  };
}

/* ---------- Reset Test ---------- */
function resetTest(generateNewWords = true) {
  clearTimers();
  state.started = false;
  state.finished = false;
  state.currentWordIndex = 0;
  state.currentInput = "";
  state.totalKeystrokes = 0;
  state.correctKeystrokes = 0;
  state.errorKeystrokes = 0;
  state.samples = [];
  dom.appShell.classList.remove("is-typing");

  if (generateNewWords || state.words.length === 0) {
    state.words = buildWordsList();
  }
  state.typedWords = new Array(state.words.length).fill("");

  dom.typingView.hidden = false;
  dom.resultsView.hidden = true;
  dom.hiddenInput.value = "";
  dom.customDrillBadge.hidden = !state.customDrillWords;

  updateHeaderPB();
  renderAllWords();
  updateLiveStats();
  wakeCaret();
  focusTypingInput();
}

function focusTypingInput() {
  if (dom.resultsView.hidden && dom.customModal.hidden && dom.historyDrawer.hidden) {
    dom.hiddenInput.focus({ preventScroll: true });
    dom.typingCard.classList.add("is-focused");
    dom.typingCard.classList.remove("is-blurred");
  }
}

/* ---------- Input Handling ---------- */
function triggerErrorShake() {
  dom.typingCard.classList.remove("error-shake");
  void dom.typingCard.offsetWidth;
  dom.typingCard.classList.add("error-shake");
}

function handleTypingInput(e) {
  if (state.finished) return;

  const value = dom.hiddenInput.value;

  // Handle Space: advance to next word even if current word has errors!
  if (value.endsWith(" ")) {
    if (!state.started) startTest();
    const cleaned = value.trim();
    if (cleaned.length === 0) {
      dom.hiddenInput.value = "";
      return;
    }

    const target = state.words[state.currentWordIndex];
    state.totalKeystrokes++;
    if (cleaned === target) {
      state.correctKeystrokes++;
      playSound("key");
    } else {
      state.errorKeystrokes++;
      playSound("error");
    }
    flashKey(" ");

    state.typedWords[state.currentWordIndex] = cleaned;
    const prevIdx = state.currentWordIndex;
    state.currentWordIndex++;
    state.currentInput = "";
    dom.hiddenInput.value = "";
    refreshWordDOM(prevIdx);

    // Keep word buffer full in time mode
    if (state.mode === "time" && state.currentWordIndex > state.words.length - 30) {
      appendMoreWords(50);
    }

    // Complete words / quote mode when last word submitted
    if (state.mode !== "time" && state.currentWordIndex >= state.words.length) {
      finishTest();
      return;
    }

    refreshWordDOM(state.currentWordIndex);
    updateCaretPosition();
    updateLiveStats();
    wakeCaret();
    return;
  }

  // Regular character entry / backspace
  const prev = state.currentInput;
  if (value.length > prev.length) {
    if (!state.started) startTest();
    const added = value.slice(prev.length);
    const target = state.words[state.currentWordIndex] || "";
    let anyWrong = false;

    for (let i = 0; i < added.length; i++) {
      const charIdx = prev.length + i;
      const ch = added[i];
      state.totalKeystrokes++;
      flashKey(ch);
      if (charIdx < target.length && ch === target[charIdx]) {
        state.correctKeystrokes++;
      } else {
        state.errorKeystrokes++;
        anyWrong = true;
      }
    }

    if (anyWrong) {
      playSound("error");
      triggerErrorShake();
    } else {
      playSound("key");
    }
  }

  state.currentInput = value;
  refreshWordDOM(state.currentWordIndex);
  updateCaretPosition();
  updateLiveStats();
  wakeCaret();

  // Auto-finish words/quote mode the instant the final word is typed accurately!
  if (
    state.mode !== "time" &&
    state.currentWordIndex === state.words.length - 1 &&
    state.currentInput === state.words[state.currentWordIndex]
  ) {
    state.typedWords[state.currentWordIndex] = state.currentInput;
    state.currentWordIndex++;
    finishTest();
  }
}

function handleTypingKeydown(e) {
  // Caps Lock indicator
  if (e.getModifierState) {
    dom.capsWarning.hidden = !e.getModifierState("CapsLock");
  }

  // Global quick restart shortcuts
  if (e.key === "Escape") {
    if (!dom.customModal.hidden) {
      closeCustomModal();
      return;
    }
    if (!dom.historyDrawer.hidden) {
      closeHistoryDrawer();
      return;
    }
    e.preventDefault();
    resetTest(false);
    showToast("Test restarted");
    return;
  }

  if (e.key === "Tab") {
    e.preventDefault();
    state.tabArmed = true;
    clearTimeout(state.tabTimer);
    state.tabTimer = setTimeout(() => { state.tabArmed = false; }, 1200);
    return;
  }

  if (e.key === "Enter" && state.tabArmed) {
    e.preventDefault();
    state.tabArmed = false;
    resetTest(true);
    showToast("New words loaded");
    return;
  }

  // Allow backspacing back into the previous word if current input is empty and previous word had errors
  if (
    e.key === "Backspace" &&
    dom.resultsView.hidden &&
    dom.customModal.hidden &&
    dom.historyDrawer.hidden &&
    state.currentInput.length === 0 &&
    state.currentWordIndex > 0
  ) {
    const prevIdx = state.currentWordIndex - 1;
    if (state.typedWords[prevIdx] !== state.words[prevIdx]) {
      e.preventDefault();
      state.currentWordIndex = prevIdx;
      state.currentInput = state.typedWords[prevIdx] || "";
      dom.hiddenInput.value = state.currentInput;
      refreshWordDOM(prevIdx + 1);
      refreshWordDOM(prevIdx);
      updateCaretPosition();
      wakeCaret();
    }
  }
}

/* ---------- Custom Time / Words Modal ---------- */
function openCustomModal(target) {
  state.modalTarget = target;
  if (target === "time") {
    dom.customModalTitle.textContent = "Custom Test Duration";
    dom.customModalDesc.textContent = "Manually choose any test time between 5 seconds and 3600 seconds (60 minutes).";
    dom.customValueInput.min = "5";
    dom.customValueInput.max = "3600";
    dom.customValueInput.value = String(state.timeLimit);
    dom.customInputUnit.textContent = "seconds";
    dom.customQuickPicks.innerHTML = [10, 45, 90, 180, 300, 600]
      .map((v) => `<button type="button" class="pick-btn" data-val="${v}">${formatDurationShort(v)}</button>`)
      .join("");
  } else {
    dom.customModalTitle.textContent = "Custom Word Count";
    dom.customModalDesc.textContent = "Choose any word count between 5 and 500 words.";
    dom.customValueInput.min = "5";
    dom.customValueInput.max = "500";
    dom.customValueInput.value = String(state.wordLimit);
    dom.customInputUnit.textContent = "words";
    dom.customQuickPicks.innerHTML = [15, 35, 75, 150, 250]
      .map((v) => `<button type="button" class="pick-btn" data-val="${v}">${v}</button>`)
      .join("");
  }

  dom.customQuickPicks.querySelectorAll(".pick-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      dom.customValueInput.value = btn.dataset.val;
    });
  });

  dom.customModal.hidden = false;
  setTimeout(() => dom.customValueInput.select(), 40);
}

function closeCustomModal() {
  dom.customModal.hidden = true;
  focusTypingInput();
}

/* ---------- History Drawer ---------- */
function openHistoryDrawer() {
  const history = loadJSON(STORAGE_KEYS.history, []);
  const bestWpm = history.reduce((m, r) => Math.max(m, r.wpm || 0), 0);
  const avgWpm = history.length
    ? Math.round(history.reduce((s, r) => s + (r.wpm || 0), 0) / history.length)
    : 0;
  const avgAcc = history.length
    ? Math.round(history.reduce((s, r) => s + (r.accuracy || 0), 0) / history.length)
    : 100;

  dom.historySummary.innerHTML = `
    <div class="h-sum-box"><small>tests</small><strong>${history.length}</strong></div>
    <div class="h-sum-box"><small>best wpm</small><strong>${bestWpm}</strong></div>
    <div class="h-sum-box"><small>avg acc</small><strong>${avgAcc}%</strong></div>
  `;

  if (history.length === 0) {
    dom.historyList.innerHTML = `<div class="history-empty">No completed tests yet.<br>Finish a run to see your stats here!</div>`;
  } else {
    dom.historyList.innerHTML = history.map((item) => {
      const dt = new Date(item.date);
      const stamp = dt.toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
      return `
        <div class="history-item">
          <div class="hi-left">
            <span class="hi-mode">${item.modeLabel} · ${item.difficulty}</span>
            <span class="hi-date">${stamp} · ${avgOrVal(item.consistency)}% cons</span>
          </div>
          <div class="hi-right">
            <span class="hi-wpm">${item.wpm} wpm</span>
            <span class="hi-acc">${item.accuracy}% acc</span>
          </div>
        </div>
      `;
    }).join("");
  }

  dom.historyDrawer.hidden = false;
  dom.historyDrawer.setAttribute("aria-hidden", "false");
}

function avgOrVal(v) {
  return Number.isFinite(v) ? v : 0;
}

function closeHistoryDrawer() {
  dom.historyDrawer.hidden = true;
  dom.historyDrawer.setAttribute("aria-hidden", "true");
  focusTypingInput();
}

/* ---------- Event Wiring ---------- */
function bindEvents() {
  document.addEventListener("pointerdown", attachRipple);
  document.addEventListener("keydown", handleTypingKeydown);

  dom.brandBtn.addEventListener("click", () => resetTest(true));
  dom.restartBtn.addEventListener("click", () => {
    resetTest(false);
    showToast("Same text restarted");
  });
  dom.newTextBtn.addEventListener("click", () => {
    resetTest(true);
    showToast("New words generated");
  });
  dom.customTimeQuickBtn.addEventListener("click", () => openCustomModal("time"));

  dom.typingCard.addEventListener("click", focusTypingInput);
  dom.hiddenInput.addEventListener("input", handleTypingInput);
  dom.hiddenInput.addEventListener("focus", () => {
    dom.typingCard.classList.add("is-focused");
    dom.typingCard.classList.remove("is-blurred");
  });
  dom.hiddenInput.addEventListener("blur", () => {
    dom.typingCard.classList.remove("is-focused");
    if (state.started && !state.finished && dom.customModal.hidden && dom.historyDrawer.hidden) {
      dom.typingCard.classList.add("is-blurred");
    }
  });

  // Config toggles
  dom.togglePunctuation.addEventListener("click", () => {
    state.punctuation = !state.punctuation;
    savePrefs();
    syncToolbarUI();
    resetTest(true);
  });
  dom.toggleNumbers.addEventListener("click", () => {
    state.numbers = !state.numbers;
    savePrefs();
    syncToolbarUI();
    resetTest(true);
  });

  dom.modeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.mode = btn.dataset.mode;
      state.customDrillWords = null;
      savePrefs();
      syncToolbarUI();
      resetTest(true);
    });
  });

  dom.diffBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.difficulty = btn.dataset.diff;
      state.customDrillWords = null;
      savePrefs();
      syncToolbarUI();
      resetTest(true);
    });
  });

  dom.soundToggleBtn.addEventListener("click", () => {
    state.sound = !state.sound;
    savePrefs();
    dom.soundToggleBtn.setAttribute("aria-pressed", String(state.sound));
    if (state.sound) playSound("key");
    showToast(state.sound ? "Key sounds enabled" : "Key sounds muted");
    focusTypingInput();
  });

  dom.keymapToggleBtn.addEventListener("click", () => {
    state.showKeymap = !state.showKeymap;
    savePrefs();
    dom.keymapToggleBtn.setAttribute("aria-pressed", String(state.showKeymap));
    dom.keymapPanel.hidden = !state.showKeymap;
    focusTypingInput();
  });

  dom.themeToggleBtn.addEventListener("click", () => {
    state.theme = state.theme === "dark" ? "light" : "dark";
    savePrefs();
    applyTheme();
    showToast(state.theme === "light" ? "Light Olive Luxe mode" : "Dark Olive Luxe mode");
    focusTypingInput();
  });

  dom.caretCycleBtn.addEventListener("click", () => {
    const nextIdx = (CARET_STYLES.indexOf(state.caretStyle) + 1) % CARET_STYLES.length;
    state.caretStyle = CARET_STYLES[nextIdx];
    savePrefs();
    applyCaretStyle();
    focusTypingInput();
  });

  dom.exitDrillBtn.addEventListener("click", () => {
    state.customDrillWords = null;
    resetTest(true);
    showToast("Exited missed words drill");
  });

  // Results buttons
  dom.nextTestBtn.addEventListener("click", () => resetTest(true));
  dom.repeatTestBtn.addEventListener("click", () => resetTest(false));
  dom.practiceMissedBtn.addEventListener("click", () => {
    if (state.lastWrongWords.length === 0) return;
    state.customDrillWords = [...state.lastWrongWords];
    resetTest(true);
    showToast(`Practicing ${state.customDrillWords.length} missed words`);
  });

  dom.copyResultBtn.addEventListener("click", async () => {
    if (!state.lastResult) return;
    const r = state.lastResult;
    const summary = `OliveType — ${r.wpm} WPM | ${r.accuracy}% ACC | ${r.rawWpm} RAW | ${r.consistency}% CONS | ${r.modeLabel} (${r.difficulty})`;
    try {
      await navigator.clipboard.writeText(summary);
      dom.copyResultLabel.textContent = "Copied!";
      showToast("Result copied to clipboard");
      setTimeout(() => { dom.copyResultLabel.textContent = "Copy"; }, 1800);
    } catch {
      showToast(summary);
    }
  });

  // Modal events
  dom.customModalClose.addEventListener("click", closeCustomModal);
  dom.customModalCancel.addEventListener("click", closeCustomModal);
  dom.customModal.addEventListener("click", (e) => {
    if (e.target === dom.customModal) closeCustomModal();
  });
  dom.customModalForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = Math.round(Number(dom.customValueInput.value));
    if (state.modalTarget === "time") {
      if (!Number.isFinite(val) || val < 5 || val > 3600) {
        showToast("Enter a time between 5 and 3600 seconds");
        return;
      }
      state.mode = "time";
      state.timeLimit = val;
      showToast(`Custom timer set to ${formatDurationShort(val)}`);
    } else {
      if (!Number.isFinite(val) || val < 5 || val > 500) {
        showToast("Enter between 5 and 500 words");
        return;
      }
      state.mode = "words";
      state.wordLimit = val;
      showToast(`Custom word count set to ${val}`);
    }
    state.customDrillWords = null;
    savePrefs();
    syncToolbarUI();
    closeCustomModal();
    resetTest(true);
  });

  // History Drawer events
  dom.historyBtn.addEventListener("click", openHistoryDrawer);
  dom.historyCloseBtn.addEventListener("click", closeHistoryDrawer);
  dom.historyDrawer.addEventListener("click", (e) => {
    if (e.target === dom.historyDrawer) closeHistoryDrawer();
  });
  dom.clearHistoryBtn.addEventListener("click", () => {
    saveJSON(STORAGE_KEYS.history, []);
    openHistoryDrawer();
    showToast("History cleared");
  });

  window.addEventListener("resize", () => updateCaretPosition());
}

/* ---------- Initialize ---------- */
function init() {
  loadPrefs();
  applyTheme();
  buildKeymap();
  syncToolbarUI();
  applyCaretStyle();
  bindEvents();
  resetTest(true);
}

init();

// Monktyping Persistent Configuration, History & Personal Bests Store

const CONFIG_STORAGE_KEY = 'monktyping_config_v1';
const HISTORY_STORAGE_KEY = 'monktyping_history_v1';
const STATS_STORAGE_KEY = 'monktyping_stats_v1';

export const DEFAULT_CONFIG = {
  // Test mode & parameters
  mode: 'time', // time | words | quote | zen | custom
  time: 30,
  words: 25,
  quoteLength: 'all', // all | short | medium | long | thicc
  punctuation: false,
  numbers: false,
  language: 'english',
  customText: 'The quick brown fox jumps over the lazy dog. Practice builds rhythm, accuracy, and effortless speed.',
  customTextRandom: false,
  customTextLimitMode: 'none', // none | words | time
  customTextLimitValue: 25,

  // Behavior
  difficulty: 'normal', // normal | expert | master
  quickRestart: 'tab', // off | tab | esc | enter
  repeatQuotes: 'off', // off | typing
  blindMode: false,
  alwaysShowWordsHistory: false,
  singleListCommandLine: 'manual', // manual | on
  minWpm: 'off', // off | custom
  minWpmCustomSpeed: 50,
  minAcc: 'off', // off | custom
  minAccCustom: 90,
  funbox: 'none', // none | nausea | mirror | upside_down | memory | read_ahead | arrows | 58008

  // Input
  freedomMode: false,
  strictSpace: false,
  oppositeShiftMode: 'off', // off | on
  stopOnError: 'off', // off | word | letter
  confidenceMode: 'off', // off | on | max
  quickEnd: false,
  indicateTypos: 'off', // off | below | replace
  hideExtraLetters: false,
  lazyMode: false,

  // Sound
  soundVolume: 0.5,
  playSoundOnClick: 'off', // off | click | beep | pop | nk_creams | typewriter | osu | hitmarker | pentatonic | sine
  playSoundOnError: 'off', // off | damage | triangle | square | punch

  // Caret
  smoothCaret: 'medium', // off | slow | medium | fast
  caretStyle: 'default', // off | default | block | outline | underline
  paceCaret: 'off', // off | avg | pb | last | custom
  paceCaretCustomSpeed: 100,
  paceCaretStyle: 'default', // default | block | outline | underline

  // Appearance
  smoothLineScroll: true,
  showAllLines: false,
  alwaysShowDecimalPlaces: false,
  typingSpeedUnit: 'wpm', // wpm | cpm | wps | cps
  startGraphsAtZero: true,
  maxLineWidth: 0, // 0 = auto (1000px), else ch
  fontSize: 2, // rem (1 - 4)
  fontFamily: 'Roboto Mono',
  pageTransition: true,
  liveProgressStyle: 'mini', // off | bar | text | mini
  liveSpeedStyle: 'off', // off | text | mini
  liveAccStyle: 'off', // off | text | mini
  liveBurstStyle: 'off', // off | text | mini
  timerColor: 'main', // black | sub | text | main
  timerOpacity: 1,
  highlightMode: 'letter', // off | letter | word | next_word | next_two_words
  tapeMode: 'off', // off | letter | word
  keymapMode: 'off', // off | static | react | next
  keymapStyle: 'staggered', // staggered | matrix | split
  keymapLegendStyle: 'lowercase', // lowercase | uppercase | blank
  keymapLayout: 'qwerty', // qwerty | spanish | dvorak | colemak | azerty

  // Theme
  theme: 'serika_dark',
  customThemeEnabled: false,
  customThemeColors: {
    bg: '#323437',
    main: '#e2b714',
    caret: '#e2b714',
    sub: '#646669',
    subAlt: '#2c2e31',
    text: '#d1d0c5',
    error: '#ca4754',
    errorExtra: '#7e2a33',
    colorfulError: '#ca4754',
    colorfulErrorExtra: '#7e2a33',
  },
  favoriteThemes: ['serika_dark', 'dracula', 'nord', 'catppuccin', 'tokyo_night'],
  flipTestColors: false,
  colorfulMode: false,
  randomizeTheme: 'off', // off | on | light | dark | favorite

  // Hide elements
  showKeyTips: true,
  showOutOfFocusWarning: true,
  capsLockWarning: true,
  showAverage: 'off', // off | speed | acc | both

  // Local profile
  profileName: 'local typist',
};

export const FONT_FAMILIES = [
  { id: 'Roboto Mono', css: "'Roboto Mono', 'SF Mono', 'Menlo', monospace" },
  { id: 'SF Mono', css: "'SF Mono', 'Menlo', 'Monaco', monospace" },
  { id: 'JetBrains Mono', css: "'JetBrains Mono', 'SF Mono', 'Menlo', monospace" },
  { id: 'Menlo', css: "'Menlo', 'Monaco', monospace" },
  { id: 'Fira Code', css: "'Fira Code', 'SF Mono', monospace" },
  { id: 'IBM Plex Mono', css: "'IBM Plex Mono', 'SF Mono', monospace" },
  { id: 'Lexend Deca', css: "'Lexend Deca', -apple-system, BlinkMacSystemFont, sans-serif" },
  { id: 'Inter', css: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif" },
  { id: 'Courier New', css: "'Courier New', Courier, monospace" },
  { id: 'Georgia', css: "'Georgia', serif" },
];

class Store {
  constructor() {
    this.config = this.loadConfig();
    this.history = this.loadHistory();
    this.stats = this.loadStats();
    this.listeners = new Set();
  }

  loadConfig() {
    try {
      const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_CONFIG);
      const parsed = JSON.parse(raw);
      return {
        ...structuredClone(DEFAULT_CONFIG),
        ...parsed,
        customThemeColors: {
          ...DEFAULT_CONFIG.customThemeColors,
          ...(parsed.customThemeColors || {}),
        },
      };
    } catch {
      return structuredClone(DEFAULT_CONFIG);
    }
  }

  loadHistory() {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  loadStats() {
    try {
      const raw = localStorage.getItem(STATS_STORAGE_KEY);
      return raw
        ? JSON.parse(raw)
        : { testsStarted: 0, testsCompleted: 0, totalTimeSeconds: 0, personalBests: {} };
    } catch {
      return { testsStarted: 0, testsCompleted: 0, totalTimeSeconds: 0, personalBests: {} };
    }
  }

  save() {
    try {
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(this.config));
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(this.history));
      localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(this.stats));
      this.syncNative();
    } catch (e) {
      console.warn('Storage save error:', e);
    }
  }

  syncNative() {
    try {
      if (window.webkit?.messageHandlers?.monktyping) {
        window.webkit.messageHandlers.monktyping.postMessage({
          type: 'syncState',
          payload: JSON.stringify({
            config: this.config,
            history: this.history.slice(0, 500),
            stats: this.stats,
          }),
        });
      }
    } catch {
      // ignore outside WKWebView
    }
  }

  hydrateFromNative(jsonString) {
    try {
      const data = JSON.parse(jsonString);
      if (data.config) {
        this.config = {
          ...structuredClone(DEFAULT_CONFIG),
          ...data.config,
          customThemeColors: {
            ...DEFAULT_CONFIG.customThemeColors,
            ...(data.config.customThemeColors || {}),
          },
        };
      }
      if (Array.isArray(data.history)) this.history = data.history;
      if (data.stats) this.stats = data.stats;
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(this.config));
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(this.history));
      localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(this.stats));
      this.emit('hydrated', null);
    } catch (e) {
      console.warn('Native hydration failed:', e);
    }
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(key, value) {
    for (const fn of this.listeners) fn(key, value, this.config);
  }

  set(key, value) {
    if (this.config[key] === value) return;
    this.config[key] = value;
    this.save();
    this.emit(key, value);
  }

  setMany(partial) {
    Object.assign(this.config, partial);
    this.save();
    this.emit('batch', partial);
  }

  setCustomColor(token, color) {
    this.config.customThemeColors[token] = color;
    this.config.customThemeEnabled = true;
    this.save();
    this.emit('theme', 'custom');
  }

  toggleFavoriteTheme(themeId) {
    const set = new Set(this.config.favoriteThemes || []);
    if (set.has(themeId)) set.delete(themeId);
    else set.add(themeId);
    this.config.favoriteThemes = Array.from(set);
    this.save();
    this.emit('favoriteThemes', this.config.favoriteThemes);
  }

  recordTestStarted() {
    this.stats.testsStarted = (this.stats.testsStarted || 0) + 1;
    this.save();
  }

  recordTestResult(result) {
    this.stats.testsCompleted = (this.stats.testsCompleted || 0) + 1;
    this.stats.totalTimeSeconds = (this.stats.totalTimeSeconds || 0) + result.duration;

    // Personal best key e.g. "time_30", "words_25"
    let isPb = false;
    if (result.mode === 'time' || result.mode === 'words') {
      const pbKey = `${result.mode}_${result.mode2}`;
      const existing = this.stats.personalBests?.[pbKey];
      if (!existing || result.wpm > existing.wpm) {
        this.stats.personalBests = this.stats.personalBests || {};
        this.stats.personalBests[pbKey] = {
          wpm: result.wpm,
          raw: result.raw,
          acc: result.acc,
          consistency: result.consistency,
          language: result.language,
          punctuation: result.punctuation,
          numbers: result.numbers,
          timestamp: result.timestamp,
        };
        isPb = true;
      }
    }

    const entry = { ...result, isPb };
    this.history.unshift(entry);
    if (this.history.length > 500) this.history.length = 500;
    this.save();
    this.emit('history', entry);
    return isPb;
  }

  getPersonalBest(mode, mode2) {
    return this.stats.personalBests?.[`${mode}_${mode2}`] || null;
  }

  getAverageWpm() {
    if (!this.history.length) return 0;
    const recent = this.history.slice(0, 10);
    return recent.reduce((s, r) => s + r.wpm, 0) / recent.length;
  }

  getAverageAcc() {
    if (!this.history.length) return 0;
    const recent = this.history.slice(0, 10);
    return recent.reduce((s, r) => s + r.acc, 0) / recent.length;
  }

  resetConfig() {
    this.config = structuredClone(DEFAULT_CONFIG);
    this.save();
    this.emit('reset', null);
  }

  clearHistory() {
    this.history = [];
    this.stats = { testsStarted: 0, testsCompleted: 0, totalTimeSeconds: 0, personalBests: {} };
    this.save();
    this.emit('history', null);
  }

  exportJSON() {
    return JSON.stringify(
      {
        app: 'Monktyping',
        version: 1,
        exportedAt: new Date().toISOString(),
        config: this.config,
        history: this.history,
        stats: this.stats,
      },
      null,
      2
    );
  }

  importJSON(raw) {
    const parsed = JSON.parse(raw);
    if (parsed.config) {
      this.config = {
        ...structuredClone(DEFAULT_CONFIG),
        ...parsed.config,
        customThemeColors: {
          ...DEFAULT_CONFIG.customThemeColors,
          ...(parsed.config.customThemeColors || {}),
        },
      };
    }
    if (Array.isArray(parsed.history)) this.history = parsed.history;
    if (parsed.stats) this.stats = parsed.stats;
    this.save();
    this.emit('reset', null);
  }
}

export const store = new Store();

// Expose hydration hook for native Swift shell
window.__monktypingHydrate = (jsonString) => store.hydrateFromNative(jsonString);

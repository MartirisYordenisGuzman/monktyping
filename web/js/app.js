// Monktyping Main Application Controller

import { store, FONT_FAMILIES } from './config.js';
import { THEMES, getThemeById, applyTheme } from './themes.js';
import { TypingEngine, formatSpeed, getSpeedUnitMultiplier } from './engine.js';
import { KeymapView } from './keymap.js';
import { renderResultChart, renderHistorySparkline } from './chart.js';
import { renderSettingsPage } from './settings-ui.js';
import { CommandLine } from './commandline.js';

const $ = (id) => document.getElementById(id);

const dom = {
  logoBtn: $('logo-btn'),
  headerProfileName: $('header-profile-name'),
  headerPbBadge: $('header-pb-badge'),
  cmdOpenBtn: $('cmd-open-btn'),
  topProgressBar: $('top-progress-bar'),
  topProgressFill: $('top-progress-fill'),
  typingInput: $('typing-input'),

  // Config bar
  btnPunctuation: $('btn-punctuation'),
  btnNumbers: $('btn-numbers'),
  cfgModifiers: $('cfg-modifiers'),
  divModifiers: $('div-modifiers'),
  divSubmodes: $('div-submodes'),
  cfgTimeOpts: $('cfg-time-opts'),
  cfgWordsOpts: $('cfg-words-opts'),
  cfgQuoteOpts: $('cfg-quote-opts'),
  cfgCustomOpts: $('cfg-custom-opts'),
  btnCustomTime: $('btn-custom-time'),
  btnCustomWords: $('btn-custom-words'),
  btnEditCustomText: $('btn-edit-custom-text'),

  // Typing stage
  typingStage: $('typing-stage'),
  languageBtn: $('language-btn'),
  languageLabel: $('language-label'),
  funboxIndicator: $('funbox-indicator'),
  averageIndicator: $('average-indicator'),
  capsLockWarning: $('caps-lock-warning'),
  liveStatsBar: $('live-stats-bar'),
  liveProgress: $('live-progress'),
  liveSpeed: $('live-speed'),
  liveAcc: $('live-acc'),
  liveBurst: $('live-burst'),
  wordsContainer: $('words-container'),
  wordsWrapper: $('words-wrapper'),
  words: $('words'),
  caret: $('caret'),
  paceCaret: $('pace-caret'),
  outOfFocusOverlay: $('out-of-focus-overlay'),
  quoteSourceLive: $('quote-source-live'),
  keymapContainer: $('keymap-container'),
  restartTestBtn: $('restart-test-btn'),
  zenFinishBtn: $('zen-finish-btn'),

  // Result screen
  resultScreen: $('result-screen'),
  resSpeedUnit: $('res-speed-unit'),
  resPbBadge: $('res-pb-badge'),
  resWpm: $('res-wpm'),
  resAcc: $('res-acc'),
  resType: $('res-type'),
  resTypeSub: $('res-type-sub'),
  resOther: $('res-other'),
  resOtherSub: $('res-other-sub'),
  resRaw: $('res-raw'),
  resChars: $('res-chars'),
  resConsistency: $('res-consistency'),
  resTime: $('res-time'),
  resTimeSub: $('res-time-sub'),
  resultChartSvg: $('result-chart-svg'),
  chartTooltip: $('chart-tooltip'),
  resNextBtn: $('res-next-btn'),
  resRepeatBtn: $('res-repeat-btn'),
  resPracticeBtn: $('res-practice-btn'),
  resHistoryToggleBtn: $('res-history-toggle-btn'),
  resCopyBtn: $('res-copy-btn'),
  wordsHistoryPanel: $('words-history-panel'),
  historyWordCount: $('history-word-count'),
  historyWordsList: $('history-words-list'),

  // Settings / Profile / Leaderboard
  settingsRoot: $('settings-root'),
  settingsSearch: $('settings-search'),
  profileRoot: $('profile-root'),
  leaderboardRoot: $('leaderboard-root'),

  // Footer
  footerKeyTips: $('footer-key-tips'),
  tipRestartKey: $('tip-restart-key'),
  footerThemeBtn: $('footer-theme-btn'),
  footerThemeName: $('footer-theme-name'),
  footerVersion: $('footer-version'),
  footerExportBtn: $('footer-export-btn'),
  footerCmdBtn: $('footer-cmd-btn'),

  // Modals
  cmdModal: $('cmd-modal'),
  cmdInput: $('cmd-input'),
  cmdList: $('cmd-list'),
  customModal: $('custom-modal'),
  customModalTitle: $('custom-modal-title'),
  customModalBody: $('custom-modal-body'),
  customModalCancel: $('custom-modal-cancel'),
  customModalOk: $('custom-modal-ok'),
  importFileInput: $('import-file-input'),
  toastContainer: $('toast-container'),
};

let activePage = 'test';
let lastResult = null;
let tabPressedRecently = false;
let tabResetTimer = null;
let customModalOnConfirm = null;
let leaderboardFilter = 'time_30';

// Detect native macOS WKWebView host
if (window.webkit?.messageHandlers?.monktyping) {
  document.body.classList.add('macos-native');
  dom.footerVersion.textContent = 'v1.0.0 macOS native';
}

function showToast(message, isError = false) {
  const el = document.createElement('div');
  el.className = `toast${isError ? ' error' : ''}`;
  el.textContent = message;
  dom.toastContainer.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s ease';
    setTimeout(() => el.remove(), 260);
  }, 2600);
}

const keymapView = new KeymapView(dom.keymapContainer);

const engine = new TypingEngine(dom, store, keymapView, {
  onToast: showToast,
  onTestComplete: (result, isPb) => {
    lastResult = result;
    showResultScreen(result, isPb);
    maybeRandomizeTheme();
    updateHeaderProfileBadge();
  },
});

const commandLine = new CommandLine(dom, store, {
  onSettingUpdated: (key, restart) => {
    applyAllVisualSettings();
    if (activePage === 'settings') renderSettings();
    if (restart && activePage === 'test') engine.initTest();
  },
  navigate: (page) => navigateTo(page),
  onExportJSON: () => exportBackup(),
  onCommandLineClosed: () => {
    if (activePage === 'test' && !engine.isFinished) engine.focusInput();
  },
});

// ==================== VISUAL SETTINGS APPLICATION ====================
function applyAllVisualSettings() {
  const cfg = store.config;

  // Theme
  const activeTheme = cfg.customThemeEnabled
    ? { id: 'custom', name: 'custom', light: false, ...cfg.customThemeColors }
    : getThemeById(cfg.theme);
  applyTheme(activeTheme);
  dom.footerThemeName.textContent = activeTheme.name;

  // Typography & sizing
  const fontObj = FONT_FAMILIES.find((f) => f.id === cfg.fontFamily) || FONT_FAMILIES[0];
  document.documentElement.style.setProperty('--font-family', fontObj.css);
  document.documentElement.style.setProperty('--word-font-size', `${cfg.fontSize}rem`);
  document.documentElement.style.setProperty(
    '--max-words-width',
    cfg.maxLineWidth > 0 ? `${cfg.maxLineWidth}px` : '1050px'
  );

  // Caret speed & style
  const caretMs = { off: '0s', slow: '0.14s', medium: '0.085s', fast: '0.045s' }[cfg.smoothCaret] || '0.085s';
  document.documentElement.style.setProperty('--caret-transition', caretMs);
  dom.caret.className = `style-${cfg.caretStyle}${engine.isActive ? '' : ' blink'}`;

  // Body flags
  document.body.classList.toggle('smooth-scroll', Boolean(cfg.smoothLineScroll));
  document.body.classList.toggle('show-all-lines', Boolean(cfg.showAllLines));
  document.body.classList.toggle('flip-colors', Boolean(cfg.flipTestColors));
  document.body.classList.toggle('colorful-mode', Boolean(cfg.colorfulMode));
  document.body.classList.toggle('blind-mode', Boolean(cfg.blindMode));
  document.body.classList.toggle('hide-extra', Boolean(cfg.hideExtraLetters));
  document.body.classList.toggle('tape-mode', cfg.tapeMode !== 'off');
  document.body.classList.toggle('no-transitions', !cfg.pageTransition);

  // Highlight mode classes
  document.body.classList.remove(
    'highlight-off',
    'highlight-letter',
    'highlight-word',
    'highlight-next_word',
    'highlight-next_two_words'
  );
  document.body.classList.add(`highlight-${cfg.highlightMode}`);

  // Funbox container class
  dom.wordsContainer.className = cfg.funbox !== 'none' ? `funbox-${cfg.funbox}` : '';
  if (cfg.funbox !== 'none') {
    dom.funboxIndicator.textContent = `funbox: ${cfg.funbox}`;
    dom.funboxIndicator.classList.remove('hidden');
  } else {
    dom.funboxIndicator.classList.add('hidden');
  }

  // Average indicator
  if (cfg.showAverage !== 'off' && store.history.length > 0) {
    const avgW = formatSpeed(store.getAverageWpm(), cfg.typingSpeedUnit, false);
    const avgA = Math.round(store.getAverageAcc());
    let txt = '';
    if (cfg.showAverage === 'speed') txt = `avg: ${avgW} ${cfg.typingSpeedUnit}`;
    else if (cfg.showAverage === 'acc') txt = `avg: ${avgA}% acc`;
    else txt = `avg: ${avgW} ${cfg.typingSpeedUnit} · ${avgA}%`;
    dom.averageIndicator.textContent = txt;
    dom.averageIndicator.classList.remove('hidden');
  } else {
    dom.averageIndicator.classList.add('hidden');
  }

  // Footer tips
  dom.footerKeyTips.classList.toggle('hidden', !cfg.showKeyTips);
  dom.tipRestartKey.textContent = cfg.quickRestart === 'off' ? 'tab' : cfg.quickRestart;

  // Language label
  dom.languageLabel.textContent = cfg.language;

  // Sync Test Config Bar active buttons
  syncConfigBar();

  // Keymap
  keymapView.render(cfg);
  engine.updateKeymapNext();

  // Header profile
  updateHeaderProfileBadge();

  // Reposition caret and exact 3-line viewport height after layout update
  requestAnimationFrame(() => {
    engine.updateViewportHeight();
    engine.updateCaret(false);
  });
}

function syncConfigBar() {
  const cfg = store.config;
  dom.btnPunctuation.classList.toggle('active', Boolean(cfg.punctuation));
  dom.btnNumbers.classList.toggle('active', Boolean(cfg.numbers));

  const showModifiers = cfg.mode === 'time' || cfg.mode === 'words';
  dom.cfgModifiers.classList.toggle('hidden', !showModifiers);
  dom.divModifiers.classList.toggle('hidden', !showModifiers);

  document.querySelectorAll('#cfg-modes [data-mode]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === cfg.mode);
  });

  dom.cfgTimeOpts.classList.toggle('hidden', cfg.mode !== 'time');
  dom.cfgWordsOpts.classList.toggle('hidden', cfg.mode !== 'words');
  dom.cfgQuoteOpts.classList.toggle('hidden', cfg.mode !== 'quote');
  dom.cfgCustomOpts.classList.toggle('hidden', cfg.mode !== 'custom');
  dom.divSubmodes.classList.toggle('hidden', cfg.mode === 'zen');

  const presetTimes = [15, 30, 60, 120];
  document.querySelectorAll('#cfg-time-opts [data-time]').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.time) === cfg.time);
  });
  dom.btnCustomTime.classList.toggle('active', !presetTimes.includes(cfg.time));

  const presetWords = [10, 25, 50, 100];
  document.querySelectorAll('#cfg-words-opts [data-words]').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.words) === cfg.words);
  });
  dom.btnCustomWords.classList.toggle('active', !presetWords.includes(cfg.words));

  document.querySelectorAll('#cfg-quote-opts [data-quote]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.quote === cfg.quoteLength);
  });
}

function updateHeaderProfileBadge() {
  const cfg = store.config;
  dom.headerProfileName.textContent = cfg.profileName || 'local typist';
  const pb = store.getPersonalBest(cfg.mode, cfg.mode === 'time' ? cfg.time : cfg.words);
  if (pb) {
    dom.headerPbBadge.textContent = `${Math.round(pb.wpm)} wpm`;
    dom.headerPbBadge.classList.remove('hidden');
  } else {
    dom.headerPbBadge.classList.add('hidden');
  }
}

function maybeRandomizeTheme() {
  const mode = store.config.randomizeTheme;
  if (!mode || mode === 'off') return;
  let pool = THEMES;
  if (mode === 'light') pool = THEMES.filter((t) => t.light);
  else if (mode === 'dark') pool = THEMES.filter((t) => !t.light);
  else if (mode === 'favorite') {
    const favs = new Set(store.config.favoriteThemes || []);
    pool = THEMES.filter((t) => favs.has(t.id));
  }
  if (!pool.length) pool = THEMES;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  store.setMany({ theme: pick.id, customThemeEnabled: false });
  applyAllVisualSettings();
}

// ==================== RESULTS SCREEN ====================
function showResultScreen(res, isPb) {
  const cfg = store.config;
  const dec = cfg.alwaysShowDecimalPlaces;

  dom.typingStage.classList.add('hidden');
  dom.resultScreen.classList.remove('hidden');

  dom.resSpeedUnit.textContent = cfg.typingSpeedUnit;
  dom.resWpm.textContent = formatSpeed(res.wpm, cfg.typingSpeedUnit, dec);
  dom.resAcc.textContent = `${dec ? res.acc.toFixed(2) : Math.round(res.acc)}%`;
  dom.resPbBadge.classList.toggle('hidden', !isPb);

  dom.resType.textContent = `${res.mode} ${res.mode === 'zen' || res.mode === 'custom' ? '' : res.mode2}`.trim();
  const mods = [res.language];
  if (res.punctuation) mods.push('punctuation');
  if (res.numbers) mods.push('numbers');
  dom.resTypeSub.textContent = mods.join(' · ');

  const otherItems = [];
  if (res.difficulty !== 'normal') otherItems.push(res.difficulty);
  if (res.blindMode) otherItems.push('blind');
  if (res.funbox !== 'none') otherItems.push(`funbox: ${res.funbox}`);
  if (res.quoteSource) otherItems.push(res.quoteSource);
  dom.resOther.textContent = otherItems.length ? otherItems[0] : '-';
  dom.resOtherSub.textContent = otherItems.slice(1).join(' · ');

  dom.resRaw.textContent = formatSpeed(res.raw, cfg.typingSpeedUnit, dec);
  dom.resChars.textContent = `${res.chars.correct}/${res.chars.incorrect}/${res.chars.extra}/${res.chars.missed}`;
  dom.resConsistency.textContent = `${dec ? res.consistency.toFixed(2) : Math.round(res.consistency)}%`;
  dom.resTime.textContent = `${Math.round(res.duration)}s`;
  dom.resTimeSub.textContent = res.mode === 'time' ? 'timed' : 'elapsed';

  // Practice missed button availability
  const hasMissed = res.missedWords && res.missedWords.length > 0;
  dom.resPracticeBtn.style.opacity = hasMissed ? '1' : '0.35';
  dom.resPracticeBtn.title = hasMissed
    ? `Practice ${res.missedWords.length} missed words`
    : 'No missed words to practice';

  // Word History Panel
  renderWordsHistoryPanel(res);
  dom.wordsHistoryPanel.classList.toggle('hidden', !cfg.alwaysShowWordsHistory);

  // Chart
  requestAnimationFrame(() => {
    renderResultChart(dom.resultChartSvg, dom.chartTooltip, res.samples, {
      startGraphsAtZero: cfg.startGraphsAtZero,
      speedScale: getSpeedUnitMultiplier(cfg.typingSpeedUnit),
      speedUnitLabel: cfg.typingSpeedUnit,
    });
  });
}

function renderWordsHistoryPanel(res) {
  dom.historyWordsList.innerHTML = '';
  const items = res.wordHistory || [];
  dom.historyWordCount.textContent = `${items.length} words`;

  items.forEach(({ target, typed }) => {
    const span = document.createElement('span');
    const isWrong = typed !== target;
    span.className = `hist-word${isWrong ? ' wrong' : ''}`;
    span.title = isWrong ? `typed: "${typed || '(skipped)'}"` : target;

    if (!target) {
      span.innerHTML = `<span class="c-ok">${typed}</span>`;
    } else {
      let html = '';
      for (let i = 0; i < target.length; i++) {
        if (i < typed.length) {
          const cls = typed[i] === target[i] ? 'c-ok' : 'c-err';
          html += `<span class="${cls}">${escapeHtml(target[i])}</span>`;
        } else {
          html += `<span class="c-miss">${escapeHtml(target[i])}</span>`;
        }
      }
      if (typed.length > target.length) {
        html += `<span class="c-extra">${escapeHtml(typed.slice(target.length))}</span>`;
      }
      span.innerHTML = html;
    }
    dom.historyWordsList.appendChild(span);
  });
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

// ==================== PROFILE & LEADERBOARDS ====================
function formatTotalDuration(secs) {
  const s = Math.floor(secs || 0);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function renderProfilePage() {
  const stats = store.stats;
  const hist = store.history;
  const cfg = store.config;
  const initial = (cfg.profileName || 'L').charAt(0).toUpperCase();

  const pbCell = (mode, val) => {
    const pb = store.getPersonalBest(mode, val);
    return `
      <div class="pb-cell">
        <span class="pb-mode">${val} ${mode === 'time' ? 'seconds' : 'words'}</span>
        <span class="pb-wpm">${pb ? Math.round(pb.wpm) : '-'}</span>
        <span class="pb-acc">${pb ? `${Math.round(pb.acc)}%` : '-'}</span>
      </div>
    `;
  };

  dom.profileRoot.innerHTML = `
    <div class="card profile-header-card">
      <div class="avatar-circle">${escapeHtml(initial)}</div>
      <div>
        <input id="profile-name-edit" class="profile-name-input" value="${escapeHtml(cfg.profileName || 'local typist')}" maxlength="28" title="Click to rename local profile" />
        <div style="font-size:0.78rem;color:var(--sub-color);margin-top:0.2rem">local macOS profile · stored offline</div>
      </div>
      <div class="profile-kpis">
        <div class="kpi"><span class="kpi-label">tests started</span><span class="kpi-val">${stats.testsStarted || 0}</span></div>
        <div class="kpi"><span class="kpi-label">tests completed</span><span class="kpi-val">${stats.testsCompleted || 0}</span></div>
        <div class="kpi"><span class="kpi-label">time typing</span><span class="kpi-val">${formatTotalDuration(stats.totalTimeSeconds)}</span></div>
      </div>
    </div>

    <div class="pb-grids">
      <div class="card">
        <div style="font-size:0.78rem;color:var(--sub-color);margin-bottom:0.6rem">personal bests — time</div>
        <div class="pb-row">
          ${pbCell('time', 15)}${pbCell('time', 30)}${pbCell('time', 60)}${pbCell('time', 120)}
        </div>
      </div>
      <div class="card">
        <div style="font-size:0.78rem;color:var(--sub-color);margin-bottom:0.6rem">personal bests — words</div>
        <div class="pb-row">
          ${pbCell('words', 10)}${pbCell('words', 25)}${pbCell('words', 50)}${pbCell('words', 100)}
        </div>
      </div>
    </div>

    <div class="card">
      <div style="font-size:0.85rem;color:var(--sub-color);margin-bottom:0.6rem">recent wpm trend (last ${Math.min(hist.length, 40)} tests)</div>
      <svg id="profile-sparkline" style="width:100%;height:140px;display:block"></svg>
    </div>

    <div class="card">
      <div style="font-size:0.85rem;color:var(--sub-color);margin-bottom:0.8rem">recent test history (${hist.length})</div>
      ${
        hist.length === 0
          ? `<div style="color:var(--sub-color);font-size:0.88rem;padding:1rem 0">Complete a typing test to see your local history here.</div>`
          : `
            <div style="overflow-x:auto">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>wpm</th>
                    <th>raw</th>
                    <th>accuracy</th>
                    <th>consistency</th>
                    <th>chars</th>
                    <th>mode</th>
                    <th>language</th>
                    <th>date</th>
                  </tr>
                </thead>
                <tbody>
                  ${hist
                    .slice(0, 50)
                    .map(
                      (r) => `
                    <tr>
                      <td class="highlight">${r.isPb ? '★ ' : ''}${r.wpm.toFixed(1)}</td>
                      <td>${r.raw.toFixed(1)}</td>
                      <td>${r.acc.toFixed(1)}%</td>
                      <td>${r.consistency.toFixed(1)}%</td>
                      <td>${r.chars.correct}/${r.chars.incorrect}/${r.chars.extra}/${r.chars.missed}</td>
                      <td>${r.mode} ${r.mode2 || ''}</td>
                      <td>${r.language}</td>
                      <td style="color:var(--sub-color)">${new Date(r.timestamp).toLocaleString()}</td>
                    </tr>
                  `
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
          `
      }
    </div>
  `;

  const nameInput = $('profile-name-edit');
  if (nameInput) {
    nameInput.addEventListener('change', () => {
      const clean = nameInput.value.trim() || 'local typist';
      store.set('profileName', clean);
      updateHeaderProfileBadge();
    });
  }

  const sparkSvg = $('profile-sparkline');
  if (sparkSvg && hist.length >= 2) {
    requestAnimationFrame(() => renderHistorySparkline(sparkSvg, hist));
  }
}

function renderLeaderboardPage() {
  const filters = [
    { id: 'time_15', label: 'time 15' },
    { id: 'time_30', label: 'time 30' },
    { id: 'time_60', label: 'time 60' },
    { id: 'words_25', label: 'words 25' },
    { id: 'words_50', label: 'words 50' },
    { id: 'all', label: 'all modes' },
  ];

  const rows = store.history
    .filter((r) => leaderboardFilter === 'all' || `${r.mode}_${r.mode2}` === leaderboardFilter)
    .sort((a, b) => b.wpm - a.wpm)
    .slice(0, 25);

  dom.leaderboardRoot.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:1rem">
      <h2 style="font-size:1.5rem;font-weight:500;color:var(--text-color)">local leaderboards</h2>
      <div class="settings-nav-pills" id="lb-filter-pills">
        ${filters
          .map((f) => `<button class="pill-btn${leaderboardFilter === f.id ? ' active' : ''}" data-lb="${f.id}">${f.label}</button>`)
          .join('')}
      </div>
    </div>

    <div class="card">
      ${
        rows.length === 0
          ? `<div style="color:var(--sub-color);padding:1.5rem 0;text-align:center">No recorded runs for this category yet. Complete a test to rank on your local leaderboard!</div>`
          : `
            <table class="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>wpm</th>
                  <th>accuracy</th>
                  <th>raw</th>
                  <th>consistency</th>
                  <th>mode</th>
                  <th>date</th>
                </tr>
              </thead>
              <tbody>
                ${rows
                  .map(
                    (r, i) => `
                  <tr>
                    <td style="color:${i === 0 ? 'var(--main-color)' : 'var(--sub-color)'};font-weight:600">${i === 0 ? '♛ 1' : i + 1}</td>
                    <td class="highlight">${r.wpm.toFixed(2)}</td>
                    <td>${r.acc.toFixed(1)}%</td>
                    <td>${r.raw.toFixed(1)}</td>
                    <td>${r.consistency.toFixed(1)}%</td>
                    <td>${r.mode} ${r.mode2 || ''} · ${r.language}</td>
                    <td style="color:var(--sub-color)">${new Date(r.timestamp).toLocaleDateString()}</td>
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          `
      }
    </div>
  `;

  dom.leaderboardRoot.querySelectorAll('[data-lb]').forEach((btn) => {
    btn.addEventListener('click', () => {
      leaderboardFilter = btn.dataset.lb;
      renderLeaderboardPage();
    });
  });
}

function renderSettings() {
  renderSettingsPage(dom.settingsRoot, store, {
    onSettingUpdated: (key, restart) => {
      applyAllVisualSettings();
      renderSettings();
      if (restart) engine.initTest();
    },
    onExportJSON: () => exportBackup(),
    onImportJSON: () => dom.importFileInput.click(),
    onHistoryCleared: () => {
      updateHeaderProfileBadge();
      showToast('Local history and personal bests cleared');
    },
  });
  filterSettings(dom.settingsSearch.value);
}

function filterSettings(query) {
  const q = (query || '').trim().toLowerCase();
  dom.settingsRoot.querySelectorAll('.setting-item').forEach((el) => {
    const match = !q || (el.dataset.search || '').includes(q);
    el.classList.toggle('hidden', !match);
  });
}

// ==================== NAVIGATION ====================
function navigateTo(page) {
  activePage = page;
  document.body.classList.remove('focus-mode');

  document.querySelectorAll('.page').forEach((p) => p.classList.remove('active'));
  const target = $(`page-${page}`);
  if (target) target.classList.add('active');

  document.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.nav === page);
  });

  if (page === 'settings') {
    renderSettings();
  } else if (page === 'profile') {
    renderProfilePage();
  } else if (page === 'leaderboard') {
    renderLeaderboardPage();
  } else if (page === 'test') {
    if (!engine.isFinished) {
      engine.focusInput();
      requestAnimationFrame(() => {
        engine.updateViewportHeight();
        engine.updateCaret(false);
      });
    }
  }
}

// ==================== CUSTOM MODALS ====================
function openCustomDialog(title, bodyHtml, onConfirm) {
  dom.customModalTitle.textContent = title;
  dom.customModalBody.innerHTML = bodyHtml;
  customModalOnConfirm = onConfirm;
  dom.customModal.classList.remove('hidden');
  const firstInput = dom.customModalBody.querySelector('input, textarea');
  if (firstInput) setTimeout(() => firstInput.focus(), 10);
}

function closeCustomDialog() {
  dom.customModal.classList.add('hidden');
  customModalOnConfirm = null;
  if (activePage === 'test' && !engine.isFinished) engine.focusInput();
}

function openCustomTextModal() {
  const cfg = store.config;
  openCustomDialog(
    'Custom text',
    `
      <textarea id="dlg-custom-text" class="dialog-textarea" placeholder="Paste or type custom text here...">${escapeHtml(cfg.customText)}</textarea>
      <div style="display:flex;gap:1rem;align-items:center;flex-wrap:wrap;font-size:0.84rem;color:var(--sub-color)">
        <label style="display:flex;align-items:center;gap:0.4rem;cursor:pointer">
          <input type="checkbox" id="dlg-custom-random" ${cfg.customTextRandom ? 'checked' : ''} />
          randomize words
        </label>
        <label style="display:flex;align-items:center;gap:0.4rem">
          limit:
          <select id="dlg-custom-limit-mode" class="num-input" style="width:auto">
            <option value="none" ${cfg.customTextLimitMode === 'none' ? 'selected' : ''}>full text</option>
            <option value="words" ${cfg.customTextLimitMode === 'words' ? 'selected' : ''}>words</option>
            <option value="time" ${cfg.customTextLimitMode === 'time' ? 'selected' : ''}>seconds</option>
          </select>
        </label>
        <input type="number" id="dlg-custom-limit-val" class="num-input" min="1" max="5000" value="${cfg.customTextLimitValue}" />
      </div>
    `,
    () => {
      const text = $('dlg-custom-text').value.trim();
      const random = $('dlg-custom-random').checked;
      const limitMode = $('dlg-custom-limit-mode').value;
      const limitVal = Math.max(1, Number($('dlg-custom-limit-val').value) || 25);
      store.setMany({
        mode: 'custom',
        customText: text || 'monktyping custom practice text',
        customTextRandom: random,
        customTextLimitMode: limitMode,
        customTextLimitValue: limitVal,
      });
      syncConfigBar();
      engine.initTest();
    }
  );
}

function openCustomNumberModal(label, currentValue, onSave) {
  openCustomDialog(
    `Custom ${label}`,
    `
      <p style="font-size:0.84rem;color:var(--sub-color)">Enter a custom ${label} value for your test:</p>
      <input type="number" id="dlg-custom-num" class="num-input" style="width:100%" min="1" max="3600" value="${currentValue}" />
    `,
    () => {
      const val = Math.max(1, Math.min(3600, Math.round(Number($('dlg-custom-num').value) || currentValue)));
      onSave(val);
    }
  );
}

// ==================== BACKUP EXPORT / IMPORT ====================
function exportBackup() {
  const json = store.exportJSON();
  // Try native macOS save dialog first if available
  if (window.webkit?.messageHandlers?.monktyping) {
    window.webkit.messageHandlers.monktyping.postMessage({
      type: 'exportBackup',
      payload: json,
    });
    return;
  }
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `monktyping-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Backup exported as JSON');
}

// ==================== EVENT WIRING ====================
function bindUIEvents() {
  // Logo restarts test and returns to test view
  dom.logoBtn.addEventListener('click', () => {
    navigateTo('test');
    engine.initTest();
  });

  // Navigation buttons
  document.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => navigateTo(btn.dataset.nav));
  });

  // Command Line triggers
  dom.cmdOpenBtn.addEventListener('click', () => commandLine.open());
  dom.footerCmdBtn.addEventListener('click', () => commandLine.open());
  dom.footerThemeBtn.addEventListener('click', () => commandLine.open('Theme'));
  dom.languageBtn.addEventListener('click', () => commandLine.open('Language'));
  dom.funboxIndicator.addEventListener('click', () => commandLine.open('Funbox'));
  dom.footerExportBtn.addEventListener('click', () => exportBackup());

  // Test Config Bar buttons
  dom.btnPunctuation.addEventListener('click', () => {
    store.set('punctuation', !store.config.punctuation);
    syncConfigBar();
    engine.initTest();
  });

  dom.btnNumbers.addEventListener('click', () => {
    store.set('numbers', !store.config.numbers);
    syncConfigBar();
    engine.initTest();
  });

  document.querySelectorAll('#cfg-modes [data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.set('mode', btn.dataset.mode);
      syncConfigBar();
      engine.initTest();
    });
  });

  document.querySelectorAll('#cfg-time-opts [data-time]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.set('time', Number(btn.dataset.time));
      syncConfigBar();
      engine.initTest();
    });
  });

  document.querySelectorAll('#cfg-words-opts [data-words]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.set('words', Number(btn.dataset.words));
      syncConfigBar();
      engine.initTest();
    });
  });

  document.querySelectorAll('#cfg-quote-opts [data-quote]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.set('quoteLength', btn.dataset.quote);
      syncConfigBar();
      engine.initTest();
    });
  });

  dom.btnCustomTime.addEventListener('click', () => {
    openCustomNumberModal('time (seconds)', store.config.time, (val) => {
      store.set('time', val);
      syncConfigBar();
      engine.initTest();
    });
  });

  dom.btnCustomWords.addEventListener('click', () => {
    openCustomNumberModal('word count', store.config.words, (val) => {
      store.set('words', val);
      syncConfigBar();
      engine.initTest();
    });
  });

  dom.btnEditCustomText.addEventListener('click', () => openCustomTextModal());

  // Words container focus
  dom.wordsContainer.addEventListener('click', () => engine.focusInput());
  dom.outOfFocusOverlay.addEventListener('click', () => engine.focusInput());
  dom.restartTestBtn.addEventListener('click', () => engine.initTest());
  dom.zenFinishBtn.addEventListener('click', () => {
    if (engine.isActive) engine.finishTest();
  });

  // Result actions
  dom.resNextBtn.addEventListener('click', () => engine.initTest());
  dom.resRepeatBtn.addEventListener('click', () => engine.initTest({ repeat: true }));
  dom.resPracticeBtn.addEventListener('click', () => {
    if (lastResult?.missedWords?.length) {
      engine.initTest({ practiceWords: lastResult.missedWords });
      showToast(`Practicing ${lastResult.missedWords.length} missed words`);
    }
  });
  dom.resHistoryToggleBtn.addEventListener('click', () => {
    dom.wordsHistoryPanel.classList.toggle('hidden');
  });
  dom.resCopyBtn.addEventListener('click', async () => {
    if (!lastResult) return;
    const summary = `Monktyping | ${Math.round(lastResult.wpm)} wpm | ${Math.round(lastResult.acc)}% acc | ${Math.round(lastResult.raw)} raw | ${Math.round(lastResult.consistency)}% consistency | ${lastResult.mode} ${lastResult.mode2} (${lastResult.language})`;
    try {
      await navigator.clipboard.writeText(summary);
      showToast('Result summary copied to clipboard');
    } catch {
      showToast(summary);
    }
  });

  // Settings jump pills & search
  document.querySelectorAll('#settings-jump-pills [data-jump]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = $(btn.dataset.jump);
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  dom.settingsSearch.addEventListener('input', () => filterSettings(dom.settingsSearch.value));

  // Custom modal controls
  dom.customModalCancel.addEventListener('click', () => closeCustomDialog());
  dom.customModal.addEventListener('click', (e) => {
    if (e.target === dom.customModal) closeCustomDialog();
  });
  dom.customModalOk.addEventListener('click', () => {
    if (customModalOnConfirm) customModalOnConfirm();
    closeCustomDialog();
  });

  // Import file handler
  dom.importFileInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        store.importJSON(String(reader.result));
        applyAllVisualSettings();
        if (activePage === 'settings') renderSettings();
        engine.initTest();
        showToast('Backup imported successfully');
      } catch {
        showToast('Invalid backup JSON file', true);
      }
    };
    reader.readAsText(file);
    dom.importFileInput.value = '';
  });

  // Mouse move reveals UI gracefully when paused or finished
  document.addEventListener('mousemove', () => {
    if (document.body.classList.contains('focus-mode')) {
      document.body.classList.remove('focus-mode');
    }
  });

  // Window blur / resize handling
  window.addEventListener('blur', () => {
    if (activePage === 'test') engine.blurInput();
  });
  window.addEventListener('resize', () => {
    if (activePage === 'test' && !engine.isFinished) {
      engine.updateViewportHeight();
      engine.updateCaret(false);
    }
  });

  // Global keyboard controller
  document.addEventListener('keydown', (e) => {
    // Ignore when typing in real inputs/textareas (except our hidden typing input)
    const tag = document.activeElement?.tagName;
    const isFormField =
      (tag === 'INPUT' && document.activeElement !== dom.typingInput) ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT';

    // Cmd+Shift+P / Ctrl+Shift+P always opens Command Line
    if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'p') {
      e.preventDefault();
      if (commandLine.isOpen) commandLine.close(true);
      else commandLine.open();
      return;
    }

    if (commandLine.isOpen) return;

    if (!dom.customModal.classList.contains('hidden')) {
      if (e.key === 'Escape') closeCustomDialog();
      return;
    }

    if (isFormField) return;

    const cfg = store.config;

    // Escape opens command line unless quickRestart is set to esc
    if (e.key === 'Escape') {
      e.preventDefault();
      if (cfg.quickRestart === 'esc' && activePage === 'test') {
        engine.initTest();
      } else {
        commandLine.open();
      }
      return;
    }

    // Quick restart & Tab+Enter on test page
    if (activePage === 'test') {
      if (e.key === 'Tab') {
        e.preventDefault();
        if (cfg.quickRestart === 'tab') {
          engine.initTest();
        } else {
          tabPressedRecently = true;
          dom.restartTestBtn.focus();
          clearTimeout(tabResetTimer);
          tabResetTimer = setTimeout(() => {
            tabPressedRecently = false;
          }, 1200);
        }
        return;
      }

      if (e.key === 'Enter') {
        if (tabPressedRecently || cfg.quickRestart === 'enter' || engine.isFinished) {
          if (!(cfg.mode === 'zen' && e.shiftKey)) {
            e.preventDefault();
            tabPressedRecently = false;
            engine.initTest();
            return;
          }
        }
      }

      // Focus typing area automatically when user starts typing
      if (!engine.isFinished) {
        if (dom.wordsWrapper.classList.contains('blurred')) {
          engine.focusInput();
        }
        engine.handleKeyDown(e);
      }
    }
  });
}

// Native macOS Menu Bar command bridge
window.__monktypingCommand = (action) => {
  switch (action) {
    case 'restart':
      navigateTo('test');
      engine.initTest();
      break;
    case 'repeat':
      navigateTo('test');
      engine.initTest({ repeat: true });
      break;
    case 'commandLine':
      commandLine.open();
      break;
    case 'settings':
      navigateTo('settings');
      break;
    case 'profile':
      navigateTo('profile');
      break;
    case 'leaderboard':
      navigateTo('leaderboard');
      break;
    case 'about':
      navigateTo('about');
      break;
    case 'export':
      exportBackup();
      break;
    case 'toast':
      showToast('Backup saved');
      break;
  }
};

// Re-apply state if native macOS shell hydrates saved state asynchronously
store.subscribe((key) => {
  if (key === 'hydrated') {
    applyAllVisualSettings();
    engine.initTest();
  }
});

// Boot application
bindUIEvents();
applyAllVisualSettings();
engine.initTest();

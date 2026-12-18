// Monktyping Complete Settings Page Builder

import { THEMES } from './themes.js';
import { LANGUAGE_LIST } from './words.js';
import { FONT_FAMILIES } from './config.js';
import { soundEngine } from './sound.js';

function createButtons(options, currentVal, onSelect) {
  const wrap = document.createElement('div');
  wrap.className = 'setting-controls';
  options.forEach((opt) => {
    const val = typeof opt === 'object' ? opt.value : opt;
    const label = typeof opt === 'object' ? opt.label : String(opt);
    const btn = document.createElement('button');
    btn.className = `seg-btn${currentVal === val ? ' active' : ''}`;
    btn.textContent = label;
    btn.addEventListener('click', () => onSelect(val));
    wrap.appendChild(btn);
  });
  return wrap;
}

function createToggle(currentBool, onSelect) {
  return createButtons(
    [
      { value: false, label: 'off' },
      { value: true, label: 'on' },
    ],
    Boolean(currentBool),
    onSelect
  );
}

function createSlider(min, max, step, value, unit, onChange) {
  const wrap = document.createElement('div');
  wrap.className = 'setting-controls';
  const row = document.createElement('div');
  row.className = 'range-control';

  const input = document.createElement('input');
  input.type = 'range';
  input.min = min;
  input.max = max;
  input.step = step;
  input.value = value;

  const valSpan = document.createElement('span');
  valSpan.className = 'range-value';
  valSpan.textContent = `${value}${unit}`;

  input.addEventListener('input', () => {
    const num = Number(input.value);
    valSpan.textContent = `${num}${unit}`;
    onChange(num);
  });

  row.appendChild(input);
  row.appendChild(valSpan);
  wrap.appendChild(row);
  return wrap;
}

function createSettingRow(title, desc, controlEl, searchText = '') {
  const row = document.createElement('div');
  row.className = 'setting-item';
  row.dataset.search = `${title} ${desc} ${searchText}`.toLowerCase();

  const info = document.createElement('div');
  info.className = 'setting-info';
  info.innerHTML = `<h4>${title}</h4><p>${desc}</p>`;

  row.appendChild(info);
  row.appendChild(controlEl);
  return row;
}

function createSection(id, title) {
  const sec = document.createElement('div');
  sec.className = 'settings-section';
  sec.id = id;

  const header = document.createElement('div');
  header.className = 'settings-section-header';
  header.innerHTML = `<span>${title}</span>`;
  sec.appendChild(header);
  return sec;
}

export function renderSettingsPage(rootEl, store, actions) {
  const cfg = store.config;
  rootEl.innerHTML = '';

  const set = (key, val, restart = false) => {
    store.set(key, val);
    actions.onSettingUpdated(key, restart);
  };

  // ==================== 1. BEHAVIOR ====================
  const secBehavior = createSection('sec-behavior', 'behavior');

  secBehavior.appendChild(
    createSettingRow(
      'test difficulty',
      'Normal is classic. Expert fails if you submit an incorrect word. Master fails on a single wrong keystroke.',
      createButtons(['normal', 'expert', 'master'], cfg.difficulty, (v) => set('difficulty', v))
    )
  );

  secBehavior.appendChild(
    createSettingRow(
      'quick restart',
      'Press Tab, Esc, or Enter to quickly restart the test without needing Tab + Enter.',
      createButtons(['off', 'tab', 'esc', 'enter'], cfg.quickRestart, (v) => set('quickRestart', v))
    )
  );

  secBehavior.appendChild(
    createSettingRow(
      'blind mode',
      'No errors or incorrect words are highlighted while typing. Great for pure speed focus.',
      createToggle(cfg.blindMode, (v) => set('blindMode', v))
    )
  );

  secBehavior.appendChild(
    createSettingRow(
      'always show words history',
      'Automatically expands the typed words history panel at the end of every test.',
      createToggle(cfg.alwaysShowWordsHistory, (v) => set('alwaysShowWordsHistory', v))
    )
  );

  // Min WPM
  {
    const wrap = document.createElement('div');
    wrap.className = 'setting-controls';
    const btns = createButtons(['off', 'custom'], cfg.minWpm, (v) => set('minWpm', v));
    const num = document.createElement('input');
    num.type = 'number';
    num.className = 'num-input';
    num.min = 10;
    num.max = 300;
    num.value = cfg.minWpmCustomSpeed;
    num.title = 'Minimum WPM';
    num.addEventListener('change', () => set('minWpmCustomSpeed', Math.max(10, Number(num.value) || 50)));
    wrap.appendChild(btns);
    wrap.appendChild(num);
    secBehavior.appendChild(
      createSettingRow('min speed', 'Automatically fails a test if your speed drops below the target WPM.', wrap, 'wpm')
    );
  }

  // Min Acc
  {
    const wrap = document.createElement('div');
    wrap.className = 'setting-controls';
    const btns = createButtons(['off', 'custom'], cfg.minAcc, (v) => set('minAcc', v));
    const num = document.createElement('input');
    num.type = 'number';
    num.className = 'num-input';
    num.min = 50;
    num.max = 100;
    num.value = cfg.minAccCustom;
    num.title = 'Minimum Accuracy %';
    num.addEventListener('change', () => set('minAccCustom', Math.min(100, Math.max(50, Number(num.value) || 90))));
    wrap.appendChild(btns);
    wrap.appendChild(num);
    secBehavior.appendChild(
      createSettingRow('min accuracy', 'Automatically fails a test if accuracy drops below your chosen percentage.', wrap)
    );
  }

  secBehavior.appendChild(
    createSettingRow(
      'language',
      'Select word list or programming language used to generate tests.',
      createButtons(LANGUAGE_LIST, cfg.language, (v) => set('language', v, true))
    )
  );

  secBehavior.appendChild(
    createSettingRow(
      'funbox',
      'Special modifiers that twist visuals or word generation for extra challenge.',
      createButtons(
        ['none', 'nausea', 'mirror', 'upside_down', 'memory', 'read_ahead', 'arrows', '58008'],
        cfg.funbox,
        (v) => set('funbox', v, true)
      )
    )
  );

  rootEl.appendChild(secBehavior);

  // ==================== 2. INPUT ====================
  const secInput = createSection('sec-input', 'input');

  secInput.appendChild(
    createSettingRow(
      'freedom mode',
      'Allows you to backspace into previously submitted words even if they were already correct.',
      createToggle(cfg.freedomMode, (v) => set('freedomMode', v))
    )
  );

  secInput.appendChild(
    createSettingRow(
      'strict space',
      'Pressing space at the start of a word registers an error instead of being ignored.',
      createToggle(cfg.strictSpace, (v) => set('strictSpace', v))
    )
  );

  secInput.appendChild(
    createSettingRow(
      'stop on error',
      'Letter mode prevents advancing past a wrong letter. Word mode prevents submitting an incorrect word.',
      createButtons(['off', 'word', 'letter'], cfg.stopOnError, (v) => set('stopOnError', v))
    )
  );

  secInput.appendChild(
    createSettingRow(
      'confidence mode',
      'On disables backspacing into previous words. Max disables backspace completely.',
      createButtons(['off', 'on', 'max'], cfg.confidenceMode, (v) => set('confidenceMode', v))
    )
  );

  secInput.appendChild(
    createSettingRow(
      'quick end',
      'Ends words/quote tests as soon as the last word reaches full length, even if it contains an error.',
      createToggle(cfg.quickEnd, (v) => set('quickEnd', v))
    )
  );

  secInput.appendChild(
    createSettingRow(
      'indicate typos',
      'Show the incorrect character you typed either below the target letter or replacing it.',
      createButtons(['off', 'below', 'replace'], cfg.indicateTypos, (v) => set('indicateTypos', v))
    )
  );

  secInput.appendChild(
    createSettingRow(
      'hide extra letters',
      'Hides any extra characters typed past the length of the current word.',
      createToggle(cfg.hideExtraLetters, (v) => set('hideExtraLetters', v))
    )
  );

  secInput.appendChild(
    createSettingRow(
      'lazy mode',
      'Removes diacritics and accents (like á, é, ñ) from generated words and quotes.',
      createToggle(cfg.lazyMode, (v) => set('lazyMode', v, true))
    )
  );

  rootEl.appendChild(secInput);

  // ==================== 3. SOUND ====================
  const secSound = createSection('sec-sound', 'sound');

  secSound.appendChild(
    createSettingRow(
      'sound volume',
      'Master volume for synthesized keyboard switches and error feedback.',
      createSlider(0, 1, 0.05, cfg.soundVolume, '', (v) => {
        store.set('soundVolume', v);
        if (cfg.playSoundOnClick !== 'off') soundEngine.playClick(cfg.playSoundOnClick, v);
      })
    )
  );

  secSound.appendChild(
    createSettingRow(
      'play sound on click',
      'Synthesized zero-latency keystroke sound profile played on every key press.',
      createButtons(
        ['off', 'click', 'nk_creams', 'typewriter', 'pop', 'osu', 'hitmarker', 'beep', 'pentatonic', 'sine'],
        cfg.playSoundOnClick,
        (v) => {
          set('playSoundOnClick', v);
          if (v !== 'off') soundEngine.playClick(v, store.config.soundVolume);
        }
      )
    )
  );

  secSound.appendChild(
    createSettingRow(
      'play sound on error',
      'Plays a distinct feedback sound whenever you press an incorrect key.',
      createButtons(['off', 'damage', 'triangle', 'square', 'punch'], cfg.playSoundOnError, (v) => {
        set('playSoundOnError', v);
        if (v !== 'off') soundEngine.playError(v, store.config.soundVolume);
      })
    )
  );

  rootEl.appendChild(secSound);

  // ==================== 4. CARET ====================
  const secCaret = createSection('sec-caret', 'caret');

  secCaret.appendChild(
    createSettingRow(
      'smooth caret',
      'Smoothly animates the caret gliding between letters at your preferred speed.',
      createButtons(['off', 'slow', 'medium', 'fast'], cfg.smoothCaret, (v) => set('smoothCaret', v))
    )
  );

  secCaret.appendChild(
    createSettingRow(
      'caret style',
      'Changes the visual shape of the typing cursor.',
      createButtons(
        [
          { value: 'off', label: 'off' },
          { value: 'default', label: '|' },
          { value: 'block', label: '█' },
          { value: 'outline', label: '▯' },
          { value: 'underline', label: '_' },
        ],
        cfg.caretStyle,
        (v) => set('caretStyle', v)
      )
    )
  );

  secCaret.appendChild(
    createSettingRow(
      'pace caret',
      'Displays a second pacing cursor moving at your PB, recent average, last test, or custom speed.',
      createButtons(['off', 'avg', 'pb', 'last', 'custom'], cfg.paceCaret, (v) => set('paceCaret', v))
    )
  );

  {
    const wrap = document.createElement('div');
    wrap.className = 'setting-controls';
    const num = document.createElement('input');
    num.type = 'number';
    num.className = 'num-input';
    num.min = 10;
    num.max = 350;
    num.value = cfg.paceCaretCustomSpeed;
    num.addEventListener('change', () => set('paceCaretCustomSpeed', Math.max(10, Number(num.value) || 100)));
    wrap.appendChild(num);
    secCaret.appendChild(
      createSettingRow('pace caret custom speed', 'Target WPM for the pace caret when set to custom.', wrap)
    );
  }

  secCaret.appendChild(
    createSettingRow(
      'pace caret style',
      'Visual shape of the secondary pace caret.',
      createButtons(
        [
          { value: 'default', label: '|' },
          { value: 'block', label: '█' },
          { value: 'outline', label: '▯' },
          { value: 'underline', label: '_' },
        ],
        cfg.paceCaretStyle,
        (v) => set('paceCaretStyle', v)
      )
    )
  );

  rootEl.appendChild(secCaret);

  // ==================== 5. APPEARANCE ====================
  const secApp = createSection('sec-appearance', 'appearance');

  secApp.appendChild(
    createSettingRow(
      'live progress style',
      'How remaining time or word count is displayed during a test.',
      createButtons(['off', 'bar', 'text', 'mini'], cfg.liveProgressStyle, (v) => set('liveProgressStyle', v))
    )
  );

  secApp.appendChild(
    createSettingRow(
      'live speed style',
      'Display real-time WPM/CPM above the typing area while typing.',
      createButtons(['off', 'text', 'mini'], cfg.liveSpeedStyle, (v) => set('liveSpeedStyle', v))
    )
  );

  secApp.appendChild(
    createSettingRow(
      'live accuracy style',
      'Display live accuracy percentage during the test.',
      createButtons(['off', 'text', 'mini'], cfg.liveAccStyle, (v) => set('liveAccStyle', v))
    )
  );

  secApp.appendChild(
    createSettingRow(
      'live burst style',
      'Display speed of the most recently completed word.',
      createButtons(['off', 'text', 'mini'], cfg.liveBurstStyle, (v) => set('liveBurstStyle', v))
    )
  );

  secApp.appendChild(
    createSettingRow(
      'timer/progress color',
      'Accent color used for live timer and stats counters.',
      createButtons(['black', 'sub', 'text', 'main'], cfg.timerColor, (v) => set('timerColor', v))
    )
  );

  secApp.appendChild(
    createSettingRow(
      'timer/progress opacity',
      'Opacity level of the live stats bar while typing.',
      createButtons(
        [
          { value: 0.25, label: '0.25' },
          { value: 0.5, label: '0.5' },
          { value: 0.75, label: '0.75' },
          { value: 1, label: '1' },
        ],
        cfg.timerOpacity,
        (v) => set('timerOpacity', v)
      )
    )
  );

  secApp.appendChild(
    createSettingRow(
      'highlight mode',
      'Choose how upcoming letters or words are highlighted as you type.',
      createButtons(['off', 'letter', 'word', 'next_word', 'next_two_words'], cfg.highlightMode, (v) => set('highlightMode', v))
    )
  );

  secApp.appendChild(
    createSettingRow(
      'tape mode',
      'Scroll words horizontally on a single line like a ticker tape.',
      createButtons(['off', 'letter', 'word'], cfg.tapeMode, (v) => set('tapeMode', v, true))
    )
  );

  secApp.appendChild(
    createSettingRow(
      'smooth line scroll',
      'Smoothly animates vertical scrolling when advancing to the next line.',
      createToggle(cfg.smoothLineScroll, (v) => set('smoothLineScroll', v))
    )
  );

  secApp.appendChild(
    createSettingRow(
      'show all lines',
      'Display all lines of a words/quote test instead of the 3-line viewport.',
      createToggle(cfg.showAllLines, (v) => set('showAllLines', v))
    )
  );

  secApp.appendChild(
    createSettingRow(
      'typing speed unit',
      'Choose speed unit displayed across live stats, results, and charts.',
      createButtons(['wpm', 'cpm', 'wps', 'cps'], cfg.typingSpeedUnit, (v) => set('typingSpeedUnit', v))
    )
  );

  secApp.appendChild(
    createSettingRow(
      'always show decimal places',
      'Show two decimal places (e.g. 94.35 wpm) on results and history.',
      createToggle(cfg.alwaysShowDecimalPlaces, (v) => set('alwaysShowDecimalPlaces', v))
    )
  );

  secApp.appendChild(
    createSettingRow(
      'start graphs at zero',
      'Force the result chart Y-axis to start at 0 rather than zooming to your speed range.',
      createToggle(cfg.startGraphsAtZero, (v) => set('startGraphsAtZero', v))
    )
  );

  secApp.appendChild(
    createSettingRow(
      'font size',
      'Adjust the typing area font size (in rem).',
      createSlider(1, 4, 0.25, cfg.fontSize, 'rem', (v) => set('fontSize', v))
    )
  );

  secApp.appendChild(
    createSettingRow(
      'max line width',
      'Set max typing width in pixels (0 uses the default responsive 1050px width).',
      createSlider(0, 1300, 50, cfg.maxLineWidth, 'px', (v) => set('maxLineWidth', v))
    )
  );

  secApp.appendChild(
    createSettingRow(
      'font family',
      'Typography used inside the typing test area.',
      createButtons(
        FONT_FAMILIES.map((f) => ({ value: f.id, label: f.id })),
        cfg.fontFamily,
        (v) => set('fontFamily', v)
      )
    )
  );

  secApp.appendChild(
    createSettingRow(
      'keymap',
      'Show an interactive on-screen keyboard below the words.',
      createButtons(['off', 'static', 'react', 'next'], cfg.keymapMode, (v) => set('keymapMode', v))
    )
  );

  secApp.appendChild(
    createSettingRow(
      'keymap layout',
      'Physical keyboard layout shown on the on-screen keymap.',
      createButtons(['qwerty', 'spanish', 'dvorak', 'colemak', 'azerty'], cfg.keymapLayout, (v) => set('keymapLayout', v))
    )
  );

  secApp.appendChild(
    createSettingRow(
      'keymap style',
      'Geometry of the on-screen keymap.',
      createButtons(['staggered', 'matrix', 'split'], cfg.keymapStyle, (v) => set('keymapStyle', v))
    )
  );

  secApp.appendChild(
    createSettingRow(
      'keymap legend style',
      'Letter casing displayed on keymap keycaps.',
      createButtons(['lowercase', 'uppercase', 'blank'], cfg.keymapLegendStyle, (v) => set('keymapLegendStyle', v))
    )
  );

  rootEl.appendChild(secApp);

  // ==================== 6. THEME ====================
  const secTheme = createSection('sec-theme', 'theme');

  secTheme.appendChild(
    createSettingRow(
      'flip test colors',
      'Reverses untyped and typed letter colors so untyped text appears bright.',
      createToggle(cfg.flipTestColors, (v) => set('flipTestColors', v))
    )
  );

  secTheme.appendChild(
    createSettingRow(
      'colorful mode',
      'Highlights correctly typed letters using the theme main accent color.',
      createToggle(cfg.colorfulMode, (v) => set('colorfulMode', v))
    )
  );

  secTheme.appendChild(
    createSettingRow(
      'randomize theme',
      'Automatically switches to a random theme after every completed test.',
      createButtons(['off', 'on', 'light', 'dark', 'favorite'], cfg.randomizeTheme, (v) => set('randomizeTheme', v))
    )
  );

  // Preset vs Custom Switcher
  secTheme.appendChild(
    createSettingRow(
      'theme mode',
      'Pick from 32 curated Monkeytype-inspired presets or design your own custom palette.',
      createButtons(
        [
          { value: false, label: 'preset' },
          { value: true, label: 'custom' },
        ],
        cfg.customThemeEnabled,
        (v) => set('customThemeEnabled', v)
      )
    )
  );

  if (cfg.customThemeEnabled) {
    const customGrid = document.createElement('div');
    customGrid.className = 'custom-theme-grid';
    const fields = [
      ['bg', 'background'],
      ['main', 'main'],
      ['caret', 'caret'],
      ['sub', 'sub'],
      ['subAlt', 'sub alt'],
      ['text', 'text'],
      ['error', 'error'],
      ['errorExtra', 'error extra'],
    ];
    fields.forEach(([token, label]) => {
      const f = document.createElement('label');
      f.className = 'color-field';
      f.innerHTML = `<span>${label}</span>`;
      const picker = document.createElement('input');
      picker.type = 'color';
      picker.value = cfg.customThemeColors[token] || '#323437';
      picker.addEventListener('input', () => {
        store.setCustomColor(token, picker.value);
        actions.onSettingUpdated('theme', false);
      });
      f.appendChild(picker);
      customGrid.appendChild(f);
    });
    secTheme.appendChild(customGrid);
  }

  // Preset Theme Grid (Favorites first)
  const favSet = new Set(cfg.favoriteThemes || []);
  const sortedThemes = [...THEMES].sort((a, b) => {
    const fa = favSet.has(a.id) ? 0 : 1;
    const fb = favSet.has(b.id) ? 0 : 1;
    if (fa !== fb) return fa - fb;
    return a.name.localeCompare(b.name);
  });

  const themeGrid = document.createElement('div');
  themeGrid.className = 'theme-grid';
  sortedThemes.forEach((t) => {
    const card = document.createElement('div');
    card.className = `theme-card${!cfg.customThemeEnabled && cfg.theme === t.id ? ' active' : ''}`;
    card.style.background = t.bg;
    card.style.color = t.main;
    card.dataset.search = `theme ${t.name}`;

    const nameEl = document.createElement('span');
    nameEl.textContent = t.name;

    const right = document.createElement('div');
    right.className = 'theme-card-right';

    const dots = document.createElement('div');
    dots.className = 'theme-dots';
    dots.style.background = t.subAlt || t.bg;
    [t.main, t.sub, t.text].forEach((c) => {
      const d = document.createElement('span');
      d.className = 'theme-dot';
      d.style.background = c;
      dots.appendChild(d);
    });

    const favBtn = document.createElement('button');
    favBtn.className = `theme-fav-btn${favSet.has(t.id) ? ' faved' : ''}`;
    favBtn.style.color = t.main;
    favBtn.textContent = favSet.has(t.id) ? '★' : '☆';
    favBtn.title = 'Toggle favorite theme';
    favBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      store.toggleFavoriteTheme(t.id);
      renderSettingsPage(rootEl, store, actions);
    });

    right.appendChild(dots);
    right.appendChild(favBtn);
    card.appendChild(nameEl);
    card.appendChild(right);

    card.addEventListener('click', () => {
      store.setMany({ theme: t.id, customThemeEnabled: false });
      actions.onSettingUpdated('theme', false);
    });

    themeGrid.appendChild(card);
  });
  secTheme.appendChild(themeGrid);

  rootEl.appendChild(secTheme);

  // ==================== 7. HIDE ELEMENTS ====================
  const secHide = createSection('sec-hide', 'hide elements');

  secHide.appendChild(
    createSettingRow(
      'key tips',
      'Show keyboard shortcut hints at the bottom of the screen.',
      createToggle(cfg.showKeyTips, (v) => set('showKeyTips', v))
    )
  );

  secHide.appendChild(
    createSettingRow(
      'out of focus warning',
      'Blur words and display focus reminder when the window loses focus.',
      createToggle(cfg.showOutOfFocusWarning, (v) => set('showOutOfFocusWarning', v))
    )
  );

  secHide.appendChild(
    createSettingRow(
      'caps lock warning',
      'Show a prominent warning badge when Caps Lock is active.',
      createToggle(cfg.capsLockWarning, (v) => set('capsLockWarning', v))
    )
  );

  secHide.appendChild(
    createSettingRow(
      'show average',
      'Display your recent 10-test average speed or accuracy above the typing test.',
      createButtons(['off', 'speed', 'acc', 'both'], cfg.showAverage, (v) => set('showAverage', v))
    )
  );

  secHide.appendChild(
    createSettingRow(
      'page transitions',
      'Enable subtle fade animations when switching pages.',
      createToggle(cfg.pageTransition, (v) => set('pageTransition', v))
    )
  );

  rootEl.appendChild(secHide);

  // ==================== 8. DANGER ZONE ====================
  const secDanger = createSection('sec-danger', 'danger zone');

  {
    const wrap = document.createElement('div');
    wrap.className = 'setting-controls';

    const expBtn = document.createElement('button');
    expBtn.className = 'seg-btn';
    expBtn.textContent = 'export json';
    expBtn.addEventListener('click', () => actions.onExportJSON());

    const impBtn = document.createElement('button');
    impBtn.className = 'seg-btn';
    impBtn.textContent = 'import json';
    impBtn.addEventListener('click', () => actions.onImportJSON());

    wrap.appendChild(expBtn);
    wrap.appendChild(impBtn);

    secDanger.appendChild(
      createSettingRow(
        'import / export settings & history',
        'Backup all your Monktyping themes, settings, personal bests, and test history as a local JSON file.',
        wrap
      )
    );
  }

  {
    const wrap = document.createElement('div');
    wrap.className = 'setting-controls';
    const resetBtn = document.createElement('button');
    resetBtn.className = 'seg-btn danger';
    resetBtn.textContent = 'reset settings';
    resetBtn.addEventListener('click', () => {
      if (confirm('Reset all Monktyping settings to default values?')) {
        store.resetConfig();
        actions.onSettingUpdated('reset', true);
      }
    });
    wrap.appendChild(resetBtn);
    secDanger.appendChild(
      createSettingRow('reset settings', 'Reverts every setting back to factory Monkeytype-inspired defaults.', wrap)
    );
  }

  {
    const wrap = document.createElement('div');
    wrap.className = 'setting-controls';
    const clearBtn = document.createElement('button');
    clearBtn.className = 'seg-btn danger';
    clearBtn.textContent = 'clear local history';
    clearBtn.addEventListener('click', () => {
      if (confirm('Permanently delete all local test history and personal bests?')) {
        store.clearHistory();
        actions.onHistoryCleared();
      }
    });
    wrap.appendChild(clearBtn);
    secDanger.appendChild(
      createSettingRow('clear local history', 'Removes all stored local test results and personal best records.', wrap)
    );
  }

  rootEl.appendChild(secDanger);
}

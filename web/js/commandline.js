// Monktyping Command Line Palette (Esc / Cmd+Shift+P)

import { THEMES, applyTheme, getThemeById } from './themes.js';
import { LANGUAGE_LIST } from './words.js';
import { FONT_FAMILIES } from './config.js';
import { soundEngine } from './sound.js';

export class CommandLine {
  constructor(dom, store, actions) {
    this.dom = dom;
    this.store = store;
    this.actions = actions;

    this.isOpen = false;
    this.subgroup = null; // null = root list, or { title, items, previewTheme }
    this.filtered = [];
    this.selectedIdx = 0;
    this.themeBeforePreview = null;

    this.bindEvents();
  }

  bindEvents() {
    this.dom.cmdModal.addEventListener('click', (e) => {
      if (e.target === this.dom.cmdModal) this.close(true);
    });

    this.dom.cmdInput.addEventListener('input', () => {
      this.selectedIdx = 0;
      this.renderList();
    });

    this.dom.cmdInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (this.subgroup) {
          this.restorePreviewTheme();
          this.subgroup = null;
          this.dom.cmdInput.value = '';
          this.dom.cmdInput.placeholder = 'Type to search commands, themes, languages...';
          this.selectedIdx = 0;
          this.renderList();
        } else {
          this.close(true);
        }
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (this.filtered.length) {
          this.selectedIdx = (this.selectedIdx + 1) % this.filtered.length;
          this.renderList();
          this.previewSelected();
        }
        return;
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (this.filtered.length) {
          this.selectedIdx = (this.selectedIdx - 1 + this.filtered.length) % this.filtered.length;
          this.renderList();
          this.previewSelected();
        }
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        const item = this.filtered[this.selectedIdx];
        if (item) this.executeItem(item);
      }
    });
  }

  buildRootCommands() {
    const cfg = this.store.config;
    const set = (key, val, restart = false) => {
      this.store.set(key, val);
      this.actions.onSettingUpdated(key, restart);
    };

    const makeSub = (label, meta, items, previewTheme = false) => ({
      label,
      meta,
      subgroup: { title: label, items, previewTheme },
    });

    return [
      makeSub(
        'Theme...',
        cfg.customThemeEnabled ? 'custom' : getThemeById(cfg.theme).name,
        THEMES.map((t) => ({
          label: t.name,
          themeObj: t,
          active: !cfg.customThemeEnabled && cfg.theme === t.id,
          run: () => {
            this.themeBeforePreview = null;
            this.store.setMany({ theme: t.id, customThemeEnabled: false });
            this.actions.onSettingUpdated('theme', false);
          },
        })),
        true
      ),
      makeSub(
        'Language...',
        cfg.language,
        LANGUAGE_LIST.map((lang) => ({
          label: lang,
          active: cfg.language === lang,
          run: () => set('language', lang, true),
        }))
      ),
      makeSub(
        'Mode...',
        cfg.mode,
        ['time', 'words', 'quote', 'zen', 'custom'].map((m) => ({
          label: m,
          active: cfg.mode === m,
          run: () => set('mode', m, true),
        }))
      ),
      makeSub(
        'Font Family...',
        cfg.fontFamily,
        FONT_FAMILIES.map((f) => ({
          label: f.id,
          active: cfg.fontFamily === f.id,
          run: () => set('fontFamily', f.id),
        }))
      ),
      makeSub(
        'Sound on Click...',
        cfg.playSoundOnClick,
        ['off', 'click', 'nk_creams', 'typewriter', 'pop', 'osu', 'hitmarker', 'beep', 'pentatonic', 'sine'].map((s) => ({
          label: s,
          active: cfg.playSoundOnClick === s,
          run: () => {
            set('playSoundOnClick', s);
            if (s !== 'off') soundEngine.playClick(s, this.store.config.soundVolume);
          },
        }))
      ),
      makeSub(
        'Sound on Error...',
        cfg.playSoundOnError,
        ['off', 'damage', 'triangle', 'square', 'punch'].map((s) => ({
          label: s,
          active: cfg.playSoundOnError === s,
          run: () => {
            set('playSoundOnError', s);
            if (s !== 'off') soundEngine.playError(s, this.store.config.soundVolume);
          },
        }))
      ),
      makeSub(
        'Funbox...',
        cfg.funbox,
        ['none', 'nausea', 'mirror', 'upside_down', 'memory', 'read_ahead', 'arrows', '58008'].map((fb) => ({
          label: fb,
          active: cfg.funbox === fb,
          run: () => set('funbox', fb, true),
        }))
      ),
      makeSub(
        'Difficulty...',
        cfg.difficulty,
        ['normal', 'expert', 'master'].map((d) => ({
          label: d,
          active: cfg.difficulty === d,
          run: () => set('difficulty', d),
        }))
      ),
      makeSub(
        'Caret Style...',
        cfg.caretStyle,
        ['off', 'default', 'block', 'outline', 'underline'].map((c) => ({
          label: c,
          active: cfg.caretStyle === c,
          run: () => set('caretStyle', c),
        }))
      ),
      makeSub(
        'Smooth Caret...',
        cfg.smoothCaret,
        ['off', 'slow', 'medium', 'fast'].map((c) => ({
          label: c,
          active: cfg.smoothCaret === c,
          run: () => set('smoothCaret', c),
        }))
      ),
      makeSub(
        'Keymap Mode...',
        cfg.keymapMode,
        ['off', 'static', 'react', 'next'].map((k) => ({
          label: k,
          active: cfg.keymapMode === k,
          run: () => set('keymapMode', k),
        }))
      ),
      makeSub(
        'Tape Mode...',
        cfg.tapeMode,
        ['off', 'letter', 'word'].map((t) => ({
          label: t,
          active: cfg.tapeMode === t,
          run: () => set('tapeMode', t, true),
        }))
      ),
      makeSub(
        'Highlight Mode...',
        cfg.highlightMode,
        ['off', 'letter', 'word', 'next_word', 'next_two_words'].map((h) => ({
          label: h,
          active: cfg.highlightMode === h,
          run: () => set('highlightMode', h),
        }))
      ),
      makeSub(
        'Quick Restart...',
        cfg.quickRestart,
        ['off', 'tab', 'esc', 'enter'].map((q) => ({
          label: q,
          active: cfg.quickRestart === q,
          run: () => set('quickRestart', q),
        }))
      ),
      {
        label: `Toggle Punctuation`,
        meta: cfg.punctuation ? 'on' : 'off',
        run: () => set('punctuation', !cfg.punctuation, true),
      },
      {
        label: `Toggle Numbers`,
        meta: cfg.numbers ? 'on' : 'off',
        run: () => set('numbers', !cfg.numbers, true),
      },
      {
        label: `Toggle Blind Mode`,
        meta: cfg.blindMode ? 'on' : 'off',
        run: () => set('blindMode', !cfg.blindMode),
      },
      {
        label: `Toggle Colorful Mode`,
        meta: cfg.colorfulMode ? 'on' : 'off',
        run: () => set('colorfulMode', !cfg.colorfulMode),
      },
      {
        label: `Toggle Flip Test Colors`,
        meta: cfg.flipTestColors ? 'on' : 'off',
        run: () => set('flipTestColors', !cfg.flipTestColors),
      },
      {
        label: `Toggle Live Speed`,
        meta: cfg.liveSpeedStyle,
        run: () => set('liveSpeedStyle', cfg.liveSpeedStyle === 'off' ? 'mini' : 'off'),
      },
      {
        label: 'Open Settings',
        meta: 'page',
        run: () => this.actions.navigate('settings'),
      },
      {
        label: 'Open Profile & Stats',
        meta: 'page',
        run: () => this.actions.navigate('profile'),
      },
      {
        label: 'Open Leaderboards',
        meta: 'page',
        run: () => this.actions.navigate('leaderboard'),
      },
      {
        label: 'Export Backup JSON',
        meta: 'action',
        run: () => this.actions.onExportJSON(),
      },
    ];
  }

  open(initialGroupName = null) {
    this.isOpen = true;
    this.subgroup = null;
    this.selectedIdx = 0;
    this.dom.cmdInput.value = '';
    this.dom.cmdInput.placeholder = 'Type to search commands, themes, languages...';

    if (initialGroupName) {
      const root = this.buildRootCommands();
      const found = root.find((c) => c.label.toLowerCase().startsWith(initialGroupName.toLowerCase()));
      if (found && found.subgroup) {
        this.enterSubgroup(found.subgroup);
      }
    }

    this.dom.cmdModal.classList.remove('hidden');
    this.renderList();
    setTimeout(() => this.dom.cmdInput.focus(), 10);
  }

  enterSubgroup(sub) {
    this.subgroup = sub;
    this.selectedIdx = Math.max(0, sub.items.findIndex((i) => i.active));
    this.dom.cmdInput.value = '';
    this.dom.cmdInput.placeholder = `${sub.title} (type to filter, Esc to go back)`;
    if (sub.previewTheme) {
      this.themeBeforePreview = this.store.config.customThemeEnabled
        ? { id: 'custom', ...this.store.config.customThemeColors }
        : getThemeById(this.store.config.theme);
    }
  }

  restorePreviewTheme() {
    if (this.themeBeforePreview) {
      applyTheme(this.themeBeforePreview);
      this.themeBeforePreview = null;
    }
  }

  close(revertPreview = false) {
    if (!this.isOpen) return;
    if (revertPreview) this.restorePreviewTheme();
    this.isOpen = false;
    this.subgroup = null;
    this.dom.cmdModal.classList.add('hidden');
    this.actions.onCommandLineClosed();
  }

  previewSelected() {
    if (!this.subgroup?.previewTheme) return;
    const item = this.filtered[this.selectedIdx];
    if (item?.themeObj) {
      applyTheme(item.themeObj);
    }
  }

  executeItem(item) {
    if (item.subgroup) {
      this.enterSubgroup(item.subgroup);
      this.renderList();
      return;
    }
    if (item.run) item.run();
    this.close(false);
  }

  renderList() {
    const query = this.dom.cmdInput.value.trim().toLowerCase();
    const source = this.subgroup ? this.subgroup.items : this.buildRootCommands();

    this.filtered = query
      ? source.filter((item) => item.label.toLowerCase().includes(query) || (item.meta && item.meta.toLowerCase().includes(query)))
      : source;

    if (this.selectedIdx >= this.filtered.length) this.selectedIdx = 0;

    this.dom.cmdList.innerHTML = '';
    if (this.filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'cmd-item';
      empty.textContent = 'No matching commands';
      this.dom.cmdList.appendChild(empty);
      return;
    }

    this.filtered.forEach((item, idx) => {
      const row = document.createElement('div');
      row.className = `cmd-item${idx === this.selectedIdx ? ' selected' : ''}`;

      const left = document.createElement('span');
      left.textContent = item.active ? `● ${item.label}` : item.label;

      const right = document.createElement('span');
      right.className = 'cmd-meta';

      if (item.themeObj) {
        const sw = document.createElement('span');
        sw.className = 'cmd-swatch';
        sw.style.background = item.themeObj.bg;
        [item.themeObj.main, item.themeObj.sub, item.themeObj.text].forEach((c) => {
          const dot = document.createElement('span');
          dot.style.background = c;
          sw.appendChild(dot);
        });
        right.appendChild(sw);
      } else if (item.meta) {
        right.textContent = item.meta;
      }

      row.appendChild(left);
      row.appendChild(right);

      row.addEventListener('mouseenter', () => {
        this.selectedIdx = idx;
        this.dom.cmdList.querySelectorAll('.cmd-item').forEach((el, i) => {
          el.classList.toggle('selected', i === idx);
        });
        this.previewSelected();
      });

      row.addEventListener('click', () => this.executeItem(item));
      this.dom.cmdList.appendChild(row);
    });

    const selectedEl = this.dom.cmdList.children[this.selectedIdx];
    if (selectedEl) {
      selectedEl.scrollIntoView({ block: 'nearest' });
    }
  }
}

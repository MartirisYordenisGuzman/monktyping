// Monktyping On-Screen Interactive Keymap

export const KEYMAP_LAYOUTS = {
  qwerty: [
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';'],
    ['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '/'],
  ],
  spanish: [
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'ñ'],
    ['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '-'],
  ],
  dvorak: [
    ["'", ',', '.', 'p', 'y', 'f', 'g', 'c', 'r', 'l'],
    ['a', 'o', 'e', 'u', 'i', 'd', 'h', 't', 'n', 's'],
    [';', 'q', 'j', 'k', 'x', 'b', 'm', 'w', 'v', 'z'],
  ],
  colemak: [
    ['q', 'w', 'f', 'p', 'g', 'j', 'l', 'u', 'y', ';'],
    ['a', 'r', 's', 't', 'd', 'h', 'n', 'e', 'i', 'o'],
    ['z', 'x', 'c', 'v', 'b', 'k', 'm', ',', '.', '/'],
  ],
  azerty: [
    ['a', 'z', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
    ['q', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'm'],
    ['w', 'x', 'c', 'v', 'b', 'n', ',', ';', ':', '!'],
  ],
};

export class KeymapView {
  constructor(containerEl) {
    this.container = containerEl;
    this.keyMap = new Map();
    this.activeTimers = new Map();
  }

  render(config) {
    if (config.keymapMode === 'off') {
      this.container.classList.add('hidden');
      return;
    }

    this.container.classList.remove('hidden');
    this.container.className = `style-${config.keymapStyle || 'staggered'}`;
    this.container.innerHTML = '';
    this.keyMap.clear();

    const rows = KEYMAP_LAYOUTS[config.keymapLayout] || KEYMAP_LAYOUTS.qwerty;
    const legendStyle = config.keymapLegendStyle || 'lowercase';

    rows.forEach((row) => {
      const rowEl = document.createElement('div');
      rowEl.className = 'keymap-row';

      row.forEach((char, idx) => {
        const keyEl = document.createElement('div');
        keyEl.className = 'keymap-key';
        if (idx === 4) keyEl.classList.add('split-gap');
        keyEl.dataset.key = char.toLowerCase();

        if (legendStyle === 'uppercase') keyEl.textContent = char.toUpperCase();
        else if (legendStyle === 'blank') keyEl.textContent = '';
        else keyEl.textContent = char.toLowerCase();

        this.keyMap.set(char.toLowerCase(), keyEl);
        rowEl.appendChild(keyEl);
      });

      this.container.appendChild(rowEl);
    });

    // Spacebar row
    const spaceRow = document.createElement('div');
    spaceRow.className = 'keymap-row';
    const spaceEl = document.createElement('div');
    spaceEl.className = 'keymap-key space-key';
    spaceEl.dataset.key = ' ';
    spaceEl.textContent = legendStyle === 'blank' ? '' : 'space';
    this.keyMap.set(' ', spaceEl);
    spaceRow.appendChild(spaceEl);
    this.container.appendChild(spaceRow);
  }

  highlightNext(char, mode) {
    for (const el of this.keyMap.values()) {
      el.classList.remove('next-key');
    }
    if (mode !== 'next' || !char) return;
    const normalized = char === ' ' ? ' ' : char.toLowerCase();
    const el = this.keyMap.get(normalized);
    if (el) el.classList.add('next-key');
  }

  flashKey(char, isError, mode) {
    if (mode !== 'react' && mode !== 'next') return;
    if (!char) return;
    const normalized = char === ' ' ? ' ' : char.toLowerCase();
    const el = this.keyMap.get(normalized);
    if (!el) return;

    const cls = isError ? 'error-key' : 'active-key';
    el.classList.remove('active-key', 'error-key');
    el.classList.add(cls);

    if (this.activeTimers.has(normalized)) {
      clearTimeout(this.activeTimers.get(normalized));
    }
    const t = setTimeout(() => {
      el.classList.remove('active-key', 'error-key');
    }, 150);
    this.activeTimers.set(normalized, t);
  }
}

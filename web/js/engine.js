// Monktyping Core Typing Engine

import { generateWords, pickQuote, stripAccents } from './words.js';
import { soundEngine } from './sound.js';

export function getSpeedUnitMultiplier(unit) {
  switch (unit) {
    case 'cpm': return 5;
    case 'wps': return 1 / 60;
    case 'cps': return 5 / 60;
    default: return 1; // wpm
  }
}

export function formatSpeed(wpm, unit, decimals) {
  const val = wpm * getSpeedUnitMultiplier(unit);
  return decimals ? val.toFixed(2) : Math.round(val).toString();
}

export function computeConsistency(rawSamples) {
  if (!rawSamples || rawSamples.length < 2) return 100;
  const mean = rawSamples.reduce((a, b) => a + b, 0) / rawSamples.length;
  if (mean <= 0) return 0;
  const variance = rawSamples.reduce((s, v) => s + (v - mean) ** 2, 0) / rawSamples.length;
  const stdDev = Math.sqrt(variance);
  const cv = stdDev / mean;
  // Kogasa-like smooth mapping matching Monkeytype feel
  const consistency = 100 * (1 - Math.tanh(cv + cv ** 3 / 3 + cv ** 5 / 5));
  return Math.max(0, Math.min(100, consistency));
}

export class TypingEngine {
  constructor(dom, store, keymap, callbacks) {
    this.dom = dom;
    this.store = store;
    this.keymap = keymap;
    this.callbacks = callbacks;

    this.words = [];
    this.inputs = [];
    this.wordEls = [];
    this.activeWordIndex = 0;
    this.currentQuote = null;
    this.lastGeneratedWords = null;
    this.lastQuote = null;

    this.isActive = false;
    this.isFinished = false;
    this.startTime = 0;
    this.timerInterval = null;
    this.paceRaf = null;
    this.caretIdleTimer = null;

    // Live metrics
    this.totalKeystrokes = 0;
    this.correctKeystrokes = 0;
    this.secKeystrokes = 0;
    this.secErrors = 0;
    this.secondSamples = [];
    this.missedWords = new Set();
    this.lastWordStartTime = 0;
    this.lastBurstWpm = 0;
    this.lineOffsetY = 0;
    this.zenWords = [];
  }

  initTest({ repeat = false, practiceWords = null } = {}) {
    this.stopTimers();
    this.isActive = false;
    this.isFinished = false;
    this.activeWordIndex = 0;
    this.totalKeystrokes = 0;
    this.correctKeystrokes = 0;
    this.secKeystrokes = 0;
    this.secErrors = 0;
    this.secondSamples = [];
    this.missedWords = new Set();
    this.lastBurstWpm = 0;
    this.lineOffsetY = 0;
    this.zenWords = [];

    const cfg = this.store.config;

    document.body.classList.remove('focus-mode');
    this.dom.resultScreen.classList.add('hidden');
    this.dom.typingStage.classList.remove('hidden');
    this.dom.words.style.transform = 'translateY(0px)';
    this.dom.topProgressBar.classList.remove('visible');
    this.dom.topProgressFill.style.width = '0%';
    this.dom.quoteSourceLive.classList.add('hidden');
    this.dom.zenFinishBtn.classList.add('hidden');
    this.dom.paceCaret.classList.add('hidden');

    // Prepare word sequence
    if (practiceWords && practiceWords.length > 0) {
      this.words = [];
      const count = Math.max(20, practiceWords.length * 3);
      for (let i = 0; i < count; i++) {
        this.words.push(practiceWords[i % practiceWords.length]);
      }
      this.currentQuote = null;
    } else if (repeat && this.lastGeneratedWords && this.lastGeneratedWords.length > 0) {
      this.words = [...this.lastGeneratedWords];
      this.currentQuote = this.lastQuote;
    } else if (cfg.mode === 'zen') {
      this.words = [''];
      this.currentQuote = null;
      this.dom.zenFinishBtn.classList.remove('hidden');
    } else if (cfg.mode === 'quote') {
      const q = pickQuote(cfg.quoteLength, this.lastQuote?.id ?? null);
      this.currentQuote = q;
      const text = cfg.lazyMode ? stripAccents(q.text) : q.text;
      this.words = text.trim().split(/\s+/);
    } else if (cfg.mode === 'custom') {
      this.currentQuote = null;
      let tokens = (cfg.customText || 'type custom text here').trim().split(/\s+/).filter(Boolean);
      if (tokens.length === 0) tokens = ['monktyping'];
      if (cfg.customTextRandom) {
        const limit = cfg.customTextLimitMode === 'words' ? Math.max(1, cfg.customTextLimitValue) : Math.max(25, tokens.length);
        const out = [];
        for (let i = 0; i < limit; i++) {
          out.push(tokens[Math.floor(Math.random() * tokens.length)]);
        }
        tokens = out;
      } else if (cfg.customTextLimitMode === 'words' && cfg.customTextLimitValue > 0) {
        const out = [];
        for (let i = 0; i < cfg.customTextLimitValue; i++) {
          out.push(tokens[i % tokens.length]);
        }
        tokens = out;
      }
      this.words = tokens;
    } else {
      this.currentQuote = null;
      const initialCount = cfg.mode === 'words' ? Math.max(1, cfg.words) : 95;
      this.words = generateWords({
        language: cfg.language,
        count: initialCount,
        punctuation: cfg.punctuation,
        numbers: cfg.numbers,
        lazyMode: cfg.lazyMode,
        funbox: cfg.funbox,
      });
    }

    this.lastGeneratedWords = [...this.words];
    this.lastQuote = this.currentQuote;
    this.inputs = this.words.map(() => '');

    if (this.currentQuote) {
      this.dom.quoteSourceLive.textContent = `— ${this.currentQuote.source}`;
      this.dom.quoteSourceLive.classList.remove('hidden');
    }

    this.renderWords();
    this.updateViewportHeight();
    this.updateLiveStatsDisplay(true);
    this.updateCaret(false);
    this.updateKeymapNext();
    this.focusInput();
  }

  getRowHeight() {
    const first = this.wordEls[0];
    if (!first) return 0;

    // Measure actual pitch between row 1 and row 2 if wrapped
    const firstTop = first.offsetTop;
    for (let i = 1; i < Math.min(this.wordEls.length, 40); i++) {
      const diff = this.wordEls[i].offsetTop - firstTop;
      if (diff > 4) return diff;
    }

    // Fallback when all words fit on a single row
    const cs = getComputedStyle(first);
    const mt = parseFloat(cs.marginTop) || 0;
    const mb = parseFloat(cs.marginBottom) || 0;
    return first.offsetHeight + mt + mb;
  }

  updateViewportHeight() {
    const cfg = this.store.config;
    if (cfg.showAllLines || cfg.tapeMode !== 'off') {
      this.dom.wordsWrapper.style.height = '';
      return;
    }
    const rowHeight = this.getRowHeight();
    if (rowHeight > 0) {
      // Exact 3 full rows so the 3rd line (including descenders & error underline) is never clipped
      this.dom.wordsWrapper.style.height = `${Math.ceil(rowHeight * 3)}px`;
    }
  }

  renderWords() {
    this.dom.words.innerHTML = '';
    this.wordEls = [];

    const frag = document.createDocumentFragment();
    this.words.forEach((word, idx) => {
      const wEl = this.createWordElement(word, idx);
      this.wordEls.push(wEl);
      frag.appendChild(wEl);
    });
    this.dom.words.appendChild(frag);
    this.updateActiveWordClasses();
  }

  createWordElement(word, idx) {
    const wEl = document.createElement('div');
    wEl.className = 'word';
    wEl.dataset.index = idx;

    if (this.store.config.mode === 'zen') {
      wEl.classList.add('zen-word');
      return wEl;
    }

    for (let i = 0; i < word.length; i++) {
      const lEl = document.createElement('span');
      lEl.className = 'letter';
      lEl.textContent = word[i];
      wEl.appendChild(lEl);
    }
    return wEl;
  }

  appendMoreWordsIfNeeded() {
    const cfg = this.store.config;
    if (cfg.mode !== 'time' && !(cfg.mode === 'custom' && cfg.customTextLimitMode === 'time')) return;
    if (this.words.length - this.activeWordIndex > 45) return;

    let extra = [];
    if (cfg.mode === 'custom') {
      const tokens = (cfg.customText || 'monktyping').trim().split(/\s+/).filter(Boolean);
      for (let i = 0; i < 40; i++) extra.push(tokens[i % tokens.length]);
    } else {
      extra = generateWords({
        language: cfg.language,
        count: 50,
        punctuation: cfg.punctuation,
        numbers: cfg.numbers,
        lazyMode: cfg.lazyMode,
        funbox: cfg.funbox,
      });
    }

    const frag = document.createDocumentFragment();
    const startIdx = this.words.length;
    extra.forEach((word, offset) => {
      this.words.push(word);
      this.inputs.push('');
      const wEl = this.createWordElement(word, startIdx + offset);
      this.wordEls.push(wEl);
      frag.appendChild(wEl);
    });
    this.dom.words.appendChild(frag);
  }

  updateActiveWordClasses() {
    this.wordEls.forEach((el, idx) => {
      el.classList.toggle('active', idx === this.activeWordIndex);
      el.classList.toggle('next-word', idx === this.activeWordIndex + 1);
      el.classList.toggle('next-word-2', idx === this.activeWordIndex + 2);
    });
  }

  focusInput() {
    this.dom.wordsWrapper.classList.remove('blurred');
    this.dom.outOfFocusOverlay.classList.add('hidden');
    this.dom.typingInput.focus({ preventScroll: true });
  }

  blurInput() {
    if (this.isFinished) return;
    if (this.store.config.showOutOfFocusWarning && !this.isActive) {
      this.dom.wordsWrapper.classList.add('blurred');
      this.dom.outOfFocusOverlay.classList.remove('hidden');
    }
  }

  startTest() {
    if (this.isActive) return;
    this.isActive = true;
    this.startTime = performance.now();
    this.lastWordStartTime = this.startTime;
    this.store.recordTestStarted();

    document.body.classList.add('focus-mode');
    this.dom.liveStatsBar.classList.add('visible');

    const cfg = this.store.config;
    if (cfg.liveProgressStyle === 'bar') {
      this.dom.topProgressBar.classList.add('visible');
    }

    this.startPaceCaret();

    this.timerInterval = setInterval(() => {
      this.onSecondTick();
    }, 1000);

    this.updateLiveStatsDisplay(false);
  }

  stopTimers() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
    if (this.paceRaf) {
      cancelAnimationFrame(this.paceRaf);
      this.paceRaf = null;
    }
  }

  getTimeLimit() {
    const cfg = this.store.config;
    if (cfg.mode === 'time') return cfg.time;
    if (cfg.mode === 'custom' && cfg.customTextLimitMode === 'time') return cfg.customTextLimitValue;
    return null;
  }

  onSecondTick() {
    if (!this.isActive || this.isFinished) return;
    const elapsedSec = Math.max(1, Math.round((performance.now() - this.startTime) / 1000));
    const stats = this.calculateCurrentStats(elapsedSec);
    const burst = (this.secKeystrokes / 5) * 60;

    this.secondSamples.push({
      sec: elapsedSec,
      wpm: stats.wpm,
      raw: stats.raw,
      burst,
      errors: this.secErrors,
    });

    this.secKeystrokes = 0;
    this.secErrors = 0;

    const cfg = this.store.config;
    // Check minWpm / minAcc fail conditions after 3 seconds
    if (elapsedSec >= 3) {
      if (cfg.minWpm === 'custom' && stats.wpm < cfg.minWpmCustomSpeed) {
        this.failTest(`Failed: speed dropped below ${cfg.minWpmCustomSpeed} wpm`);
        return;
      }
      if (cfg.minAcc === 'custom' && stats.acc < cfg.minAccCustom) {
        this.failTest(`Failed: accuracy dropped below ${cfg.minAccCustom}%`);
        return;
      }
    }

    this.updateLiveStatsDisplay(false);

    const limit = this.getTimeLimit();
    if (limit !== null && elapsedSec >= limit) {
      this.finishTest();
    }
  }

  startPaceCaret() {
    const cfg = this.store.config;
    if (cfg.paceCaret === 'off' || cfg.mode === 'zen') {
      this.dom.paceCaret.classList.add('hidden');
      return;
    }

    let targetWpm = cfg.paceCaretCustomSpeed || 100;
    if (cfg.paceCaret === 'pb') {
      const pb = this.store.getPersonalBest(cfg.mode, cfg.mode === 'time' ? cfg.time : cfg.words);
      targetWpm = pb ? pb.wpm : 80;
    } else if (cfg.paceCaret === 'avg') {
      targetWpm = this.store.getAverageWpm() || 70;
    } else if (cfg.paceCaret === 'last') {
      targetWpm = this.store.history[0]?.wpm || 70;
    }

    if (targetWpm <= 0) return;

    this.dom.paceCaret.classList.remove('hidden');
    this.dom.paceCaret.className = `style-${cfg.paceCaretStyle || 'default'}`;

    const charsPerSec = (targetWpm * 5) / 60;
    const step = () => {
      if (!this.isActive || this.isFinished) return;
      const elapsed = (performance.now() - this.startTime) / 1000;
      const targetChars = Math.floor(elapsed * charsPerSec);
      this.positionPaceCaretAtCharIndex(targetChars);
      this.paceRaf = requestAnimationFrame(step);
    };
    this.paceRaf = requestAnimationFrame(step);
  }

  positionPaceCaretAtCharIndex(globalCharIdx) {
    let remaining = globalCharIdx;
    let wIdx = 0;
    while (wIdx < this.words.length - 1 && remaining > this.words[wIdx].length) {
      remaining -= this.words[wIdx].length + 1;
      wIdx++;
    }
    const wEl = this.wordEls[wIdx];
    if (!wEl) return;
    const letters = wEl.querySelectorAll('.letter');
    const cIdx = Math.min(remaining, letters.length);
    const coords = this.getCaretCoords(wEl, letters, cIdx);
    if (!coords) return;

    const style = this.store.config.paceCaretStyle || 'default';
    const adjusted = this.store.config.tapeMode === 'off'
      ? { ...coords, y: coords.y - this.lineOffsetY }
      : coords;
    this.applyCaretStyles(this.dom.paceCaret, adjusted, style);
  }

  handleKeyDown(e) {
    if (this.isFinished) return;
    const cfg = this.store.config;

    // Caps lock detection
    if (cfg.capsLockWarning && e.getModifierState) {
      const caps = e.getModifierState('CapsLock');
      this.dom.capsLockWarning.classList.toggle('hidden', !caps);
    }

    // Zen mode finish shortcut: Shift + Enter
    if (cfg.mode === 'zen' && e.key === 'Enter' && e.shiftKey) {
      e.preventDefault();
      if (this.isActive) this.finishTest();
      return;
    }

    // Ignore modifier-only or cmd/ctrl shortcuts (except Alt+Backspace)
    if (e.metaKey || e.ctrlKey) return;
    if (['Shift', 'Alt', 'Meta', 'Control', 'CapsLock', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      return;
    }

    if (e.key === 'Backspace') {
      e.preventDefault();
      this.handleBackspace(e.altKey);
      return;
    }

    if (e.key === ' ') {
      e.preventDefault();
      this.handleSpace();
      return;
    }

    if (e.key.length === 1) {
      e.preventDefault();
      this.handleChar(e.key);
    }
  }

  handleChar(char) {
    const cfg = this.store.config;
    if (!this.isActive) this.startTest();

    if (cfg.mode === 'zen') {
      this.handleZenChar(char);
      return;
    }

    const targetWord = this.words[this.activeWordIndex];
    const currentInput = this.inputs[this.activeWordIndex];

    // Stop on error (letter mode): do not allow advancing past wrong char
    const expectedChar = targetWord[currentInput.length];
    const isCorrect = expectedChar !== undefined && char === expectedChar;

    this.totalKeystrokes++;
    this.secKeystrokes++;

    if (isCorrect) {
      this.correctKeystrokes++;
      soundEngine.playClick(cfg.playSoundOnClick, cfg.soundVolume);
    } else {
      this.secErrors++;
      this.missedWords.add(targetWord);
      if (cfg.playSoundOnError !== 'off') {
        soundEngine.playError(cfg.playSoundOnError, cfg.soundVolume);
      } else {
        soundEngine.playClick(cfg.playSoundOnClick, cfg.soundVolume);
      }

      if (cfg.difficulty === 'master') {
        this.failTest('Failed: Master difficulty requires 100% accuracy');
        return;
      }

      if (cfg.stopOnError === 'letter') {
        this.keymap.flashKey(char, true, cfg.keymapMode);
        return;
      }
    }

    // Cap extra characters to 15 per word
    if (currentInput.length >= targetWord.length + 15) return;

    this.inputs[this.activeWordIndex] = currentInput + char;
    this.updateWordDisplay(this.activeWordIndex);
    this.keymap.flashKey(char, !isCorrect, cfg.keymapMode);
    this.updateCaret(true);
    this.updateKeymapNext();
    this.updateLiveStatsDisplay(false);

    // Check immediate completion on last word (words / quote / custom)
    const isLastWord = this.activeWordIndex === this.words.length - 1;
    if (isLastWord && this.getTimeLimit() === null) {
      const updated = this.inputs[this.activeWordIndex];
      if (updated === targetWord || (cfg.quickEnd && updated.length >= targetWord.length)) {
        this.finishTest();
      }
    }
  }

  handleZenChar(char) {
    const cfg = this.store.config;
    this.totalKeystrokes++;
    this.correctKeystrokes++;
    this.secKeystrokes++;
    soundEngine.playClick(cfg.playSoundOnClick, cfg.soundVolume);
    this.keymap.flashKey(char, false, cfg.keymapMode);

    this.inputs[this.activeWordIndex] += char;
    this.words[this.activeWordIndex] = this.inputs[this.activeWordIndex];
    const wEl = this.wordEls[this.activeWordIndex];
    const lEl = document.createElement('span');
    lEl.className = 'letter correct';
    lEl.textContent = char;
    wEl.appendChild(lEl);
    this.updateCaret(true);
    this.updateLiveStatsDisplay(false);
  }

  handleSpace() {
    const cfg = this.store.config;
    if (!this.isActive) return;

    if (cfg.mode === 'zen') {
      if (this.inputs[this.activeWordIndex].length === 0) return;
      this.totalKeystrokes++;
      this.correctKeystrokes++;
      this.secKeystrokes++;
      soundEngine.playClick(cfg.playSoundOnClick, cfg.soundVolume);
      this.keymap.flashKey(' ', false, cfg.keymapMode);
      this.activeWordIndex++;
      this.words.push('');
      this.inputs.push('');
      const wEl = this.createWordElement('', this.activeWordIndex);
      this.wordEls.push(wEl);
      this.dom.words.appendChild(wEl);
      this.updateActiveWordClasses();
      this.updateCaret(true);
      this.updateLiveStatsDisplay(false);
      return;
    }

    const currentInput = this.inputs[this.activeWordIndex];
    const targetWord = this.words[this.activeWordIndex];

    // Strict space prevents skipping empty word
    if (currentInput.length === 0) {
      if (cfg.strictSpace) {
        this.totalKeystrokes++;
        this.secErrors++;
        soundEngine.playError(cfg.playSoundOnError, cfg.soundVolume);
      }
      return;
    }

    const wordHasError = currentInput !== targetWord;

    if (cfg.stopOnError === 'word' && wordHasError) {
      this.secErrors++;
      soundEngine.playError(cfg.playSoundOnError, cfg.soundVolume);
      return;
    }

    this.totalKeystrokes++;
    this.secKeystrokes++;

    if (wordHasError) {
      this.missedWords.add(targetWord);
      this.wordEls[this.activeWordIndex].classList.add('error');
      if (cfg.difficulty === 'expert') {
        this.failTest('Failed: Expert difficulty does not allow submitting wrong words');
        return;
      }
    } else {
      this.correctKeystrokes++;
      this.wordEls[this.activeWordIndex].classList.remove('error');
    }

    // Burst calculation for the word just typed
    const now = performance.now();
    const wordDurMin = Math.max(0.004, (now - this.lastWordStartTime) / 60000);
    this.lastBurstWpm = ((currentInput.length + 1) / 5) / wordDurMin;
    this.lastWordStartTime = now;

    soundEngine.playClick(cfg.playSoundOnClick, cfg.soundVolume);
    this.keymap.flashKey(' ', wordHasError, cfg.keymapMode);

    // Move to next word
    if (this.activeWordIndex >= this.words.length - 1) {
      this.finishTest();
      return;
    }

    this.activeWordIndex++;
    this.appendMoreWordsIfNeeded();
    this.updateActiveWordClasses();
    this.updateCaret(true);
    this.updateKeymapNext();
    this.updateLiveStatsDisplay(false);
  }

  handleBackspace(deleteWord = false) {
    const cfg = this.store.config;
    if (!this.isActive) return;

    // Confidence mode max blocks all backspaces
    if (cfg.confidenceMode === 'max') return;

    if (cfg.mode === 'zen') {
      const curr = this.inputs[this.activeWordIndex];
      if (curr.length > 0) {
        this.inputs[this.activeWordIndex] = deleteWord ? '' : curr.slice(0, -1);
        this.words[this.activeWordIndex] = this.inputs[this.activeWordIndex];
        const wEl = this.wordEls[this.activeWordIndex];
        if (deleteWord) wEl.innerHTML = '';
        else if (wEl.lastChild) wEl.removeChild(wEl.lastChild);
        this.updateCaret(true);
      }
      return;
    }

    const currentInput = this.inputs[this.activeWordIndex];

    if (currentInput.length > 0) {
      this.inputs[this.activeWordIndex] = deleteWord ? '' : currentInput.slice(0, -1);
      this.updateWordDisplay(this.activeWordIndex);
      soundEngine.playClick(cfg.playSoundOnClick, cfg.soundVolume);
      this.updateCaret(true);
      this.updateKeymapNext();
      return;
    }

    // Moving back to previous word
    if (this.activeWordIndex > 0 && cfg.confidenceMode === 'off') {
      const prevIdx = this.activeWordIndex - 1;
      const prevCorrect = this.inputs[prevIdx] === this.words[prevIdx];
      if (!prevCorrect || cfg.freedomMode) {
        this.activeWordIndex = prevIdx;
        this.wordEls[prevIdx].classList.remove('error');
        if (deleteWord) {
          this.inputs[prevIdx] = '';
          this.updateWordDisplay(prevIdx);
        }
        this.updateActiveWordClasses();
        soundEngine.playClick(cfg.playSoundOnClick, cfg.soundVolume);
        this.updateCaret(true);
        this.updateKeymapNext();
      }
    }
  }

  updateWordDisplay(wordIdx) {
    const cfg = this.store.config;
    const word = this.words[wordIdx];
    const typed = this.inputs[wordIdx];
    const wEl = this.wordEls[wordIdx];

    // Remove previously appended extra letters
    wEl.querySelectorAll('.letter.extra').forEach((n) => n.remove());

    const letters = wEl.querySelectorAll('.letter');
    for (let i = 0; i < word.length; i++) {
      const lEl = letters[i];
      lEl.className = 'letter';
      lEl.removeAttribute('data-typo');
      lEl.textContent = word[i];

      if (i < typed.length) {
        if (typed[i] === word[i]) {
          lEl.classList.add('correct');
        } else {
          lEl.classList.add('incorrect');
          if (!cfg.blindMode) {
            if (cfg.indicateTypos === 'below') {
              lEl.setAttribute('data-typo', typed[i]);
            } else if (cfg.indicateTypos === 'replace') {
              lEl.textContent = typed[i];
            }
          }
        }
      }
    }

    // Extra characters beyond word length
    if (typed.length > word.length) {
      for (let i = word.length; i < typed.length; i++) {
        const extraEl = document.createElement('span');
        extraEl.className = 'letter extra';
        extraEl.textContent = typed[i];
        wEl.appendChild(extraEl);
      }
    }
  }

  getCaretCoords(wEl, letters, charIndex) {
    if (!wEl) return null;
    if (letters.length === 0) {
      return {
        x: wEl.offsetLeft,
        y: wEl.offsetTop,
        w: 14,
        h: Math.max(24, wEl.offsetHeight || parseFloat(getComputedStyle(this.dom.words).fontSize) * 1.4),
      };
    }

    if (charIndex < letters.length) {
      const target = letters[charIndex];
      return {
        x: wEl.offsetLeft + target.offsetLeft,
        y: wEl.offsetTop + target.offsetTop,
        w: target.offsetWidth || 12,
        h: target.offsetHeight || 28,
      };
    } else {
      const last = letters[letters.length - 1];
      return {
        x: wEl.offsetLeft + last.offsetLeft + last.offsetWidth,
        y: wEl.offsetTop + last.offsetTop,
        w: last.offsetWidth || 12,
        h: last.offsetHeight || 28,
      };
    }
  }

  applyCaretStyles(caretEl, coords, style) {
    const yOffset = style === 'underline' ? coords.y + coords.h - 2 : coords.y + 2;
    const h = style === 'underline' ? 3 : Math.max(16, coords.h - 4);
    const w = style === 'default' ? 2.5 : coords.w;

    caretEl.style.transform = `translate3d(${coords.x}px, ${yOffset}px, 0)`;
    caretEl.style.height = `${h}px`;
    if (style !== 'default') {
      caretEl.style.width = `${w}px`;
    } else {
      caretEl.style.width = '2.5px';
    }
  }

  updateCaret(isTypingAction = false) {
    const cfg = this.store.config;
    const wEl = this.wordEls[this.activeWordIndex];
    if (!wEl) return;

    const letters = wEl.querySelectorAll('.letter');
    const typedLen = this.inputs[this.activeWordIndex].length;
    const coords = this.getCaretCoords(wEl, letters, typedLen);
    if (!coords) return;

    // Tape mode horizontal scroll vs standard 3-line vertical scroll
    if (cfg.tapeMode !== 'off') {
      const scrollTargetX = cfg.tapeMode === 'word' ? wEl.offsetLeft : coords.x;
      this.dom.words.style.transform = `translate3d(${-scrollTargetX}px, 0, 0)`;
      const adjustedCoords = { ...coords, x: coords.x - scrollTargetX };
      this.applyCaretStyles(this.dom.caret, adjustedCoords, cfg.caretStyle);
    } else {
      // Standard Monkeytype 3-line rolling window: keep active line on row 2
      if (!cfg.showAllLines) {
        const rowHeight = this.getRowHeight() || wEl.offsetHeight + 10;
        const firstTop = this.wordEls[0]?.offsetTop || 0;
        const relativeTop = Math.max(0, wEl.offsetTop - firstTop);
        const desiredOffset = relativeTop > rowHeight * 1.4 ? relativeTop - rowHeight : 0;
        if (Math.abs(desiredOffset - this.lineOffsetY) > 1) {
          this.lineOffsetY = desiredOffset;
          this.dom.words.style.transform = `translate3d(0, ${-this.lineOffsetY}px, 0)`;
        }
      }
      const adjustedCoords = { ...coords, y: coords.y - this.lineOffsetY };
      this.applyCaretStyles(this.dom.caret, adjustedCoords, cfg.caretStyle);
    }

    if (isTypingAction) {
      this.dom.caret.classList.remove('blink');
      clearTimeout(this.caretIdleTimer);
      this.caretIdleTimer = setTimeout(() => {
        this.dom.caret.classList.add('blink');
      }, 450);
    }
  }

  updateKeymapNext() {
    const cfg = this.store.config;
    if (cfg.keymapMode !== 'next' || cfg.mode === 'zen') {
      this.keymap.highlightNext(null, cfg.keymapMode);
      return;
    }
    const word = this.words[this.activeWordIndex] || '';
    const typed = this.inputs[this.activeWordIndex] || '';
    const nextChar = typed.length < word.length ? word[typed.length] : ' ';
    this.keymap.highlightNext(nextChar, cfg.keymapMode);
  }

  calculateCurrentStats(elapsedSecOverride = null) {
    const elapsedSec =
      elapsedSecOverride !== null
        ? Math.max(0.1, elapsedSecOverride)
        : Math.max(0.1, (performance.now() - this.startTime) / 1000);
    const minutes = elapsedSec / 60;

    let correctChars = 0;
    let incorrectChars = 0;
    let extraChars = 0;
    let missedChars = 0;
    let correctWordCharsForWpm = 0;
    let rawTotalChars = 0;

    const cfg = this.store.config;
    const limitIdx = Math.min(this.activeWordIndex, this.words.length - 1);

    for (let i = 0; i <= limitIdx; i++) {
      const target = this.words[i];
      const typed = this.inputs[i];
      const isSubmitted = i < this.activeWordIndex;

      if (cfg.mode === 'zen') {
        correctChars += typed.length;
        correctWordCharsForWpm += typed.length + (isSubmitted ? 1 : 0);
        rawTotalChars += typed.length + (isSubmitted ? 1 : 0);
        continue;
      }

      rawTotalChars += typed.length + (isSubmitted ? 1 : 0);

      let wordAllCorrect = typed.length === target.length;
      for (let c = 0; c < target.length; c++) {
        if (c < typed.length) {
          if (typed[c] === target[c]) {
            correctChars++;
          } else {
            incorrectChars++;
            wordAllCorrect = false;
          }
        } else if (isSubmitted) {
          missedChars++;
          wordAllCorrect = false;
        }
      }

      if (typed.length > target.length) {
        extraChars += typed.length - target.length;
        wordAllCorrect = false;
      }

      if (wordAllCorrect) {
        correctWordCharsForWpm += target.length + (isSubmitted ? 1 : 0);
      } else if (!isSubmitted) {
        // Count currently correct prefix characters on the active word if no errors so far
        let prefixOk = true;
        for (let c = 0; c < typed.length; c++) {
          if (typed[c] !== target[c]) {
            prefixOk = false;
            break;
          }
        }
        if (prefixOk) correctWordCharsForWpm += typed.length;
      }
    }

    const wpm = Math.max(0, (correctWordCharsForWpm / 5) / minutes);
    const raw = Math.max(wpm, (rawTotalChars / 5) / minutes);
    const acc = this.totalKeystrokes > 0 ? (this.correctKeystrokes / this.totalKeystrokes) * 100 : 100;

    return {
      wpm,
      raw,
      acc,
      chars: {
        correct: correctChars,
        incorrect: incorrectChars,
        extra: extraChars,
        missed: missedChars,
      },
      elapsedSec,
    };
  }

  updateLiveStatsDisplay(isInitial = false) {
    const cfg = this.store.config;
    const bar = this.dom.liveStatsBar;

    bar.className = '';
    if (this.isActive || cfg.liveProgressStyle !== 'off') {
      if (this.isActive) bar.classList.add('visible');
    }
    bar.classList.add(`color-${cfg.timerColor || 'main'}`);
    bar.style.opacity = this.isActive ? String(cfg.timerOpacity ?? 1) : '';
    if (cfg.liveProgressStyle === 'text') bar.classList.add('style-text');

    const limit = this.getTimeLimit();
    const elapsedSec = this.isActive ? (performance.now() - this.startTime) / 1000 : 0;

    // Progress display
    if (cfg.liveProgressStyle === 'off' || cfg.liveProgressStyle === 'bar') {
      this.dom.liveProgress.classList.add('hidden');
    } else {
      this.dom.liveProgress.classList.remove('hidden');
      if (limit !== null) {
        const rem = Math.max(0, Math.ceil(limit - elapsedSec));
        this.dom.liveProgress.textContent = `${rem}`;
      } else if (cfg.mode === 'zen') {
        this.dom.liveProgress.textContent = `${this.activeWordIndex}`;
      } else {
        this.dom.liveProgress.textContent = `${this.activeWordIndex}/${this.words.length}`;
      }
    }

    // Top bar progress fill
    if (cfg.liveProgressStyle === 'bar' && this.isActive) {
      let pct = 0;
      if (limit !== null) pct = Math.min(100, (elapsedSec / limit) * 100);
      else if (cfg.mode !== 'zen') pct = Math.min(100, (this.activeWordIndex / Math.max(1, this.words.length)) * 100);
      this.dom.topProgressFill.style.width = `${pct}%`;
    }

    if (isInitial || !this.isActive) {
      this.dom.liveSpeed.classList.add('hidden');
      this.dom.liveAcc.classList.add('hidden');
      this.dom.liveBurst.classList.add('hidden');
      return;
    }

    const stats = this.calculateCurrentStats();

    if (cfg.liveSpeedStyle !== 'off') {
      this.dom.liveSpeed.classList.remove('hidden');
      this.dom.liveSpeed.innerHTML = `${formatSpeed(stats.wpm, cfg.typingSpeedUnit, false)}<span class="live-stat-label">${cfg.typingSpeedUnit}</span>`;
    } else {
      this.dom.liveSpeed.classList.add('hidden');
    }

    if (cfg.liveAccStyle !== 'off') {
      this.dom.liveAcc.classList.remove('hidden');
      this.dom.liveAcc.innerHTML = `${Math.round(stats.acc)}%<span class="live-stat-label">acc</span>`;
    } else {
      this.dom.liveAcc.classList.add('hidden');
    }

    if (cfg.liveBurstStyle !== 'off') {
      this.dom.liveBurst.classList.remove('hidden');
      this.dom.liveBurst.innerHTML = `${formatSpeed(this.lastBurstWpm, cfg.typingSpeedUnit, false)}<span class="live-stat-label">burst</span>`;
    } else {
      this.dom.liveBurst.classList.add('hidden');
    }
  }

  failTest(reason) {
    this.stopTimers();
    this.isActive = false;
    this.isFinished = true;
    document.body.classList.remove('focus-mode');
    this.callbacks.onToast(reason, true);
    setTimeout(() => this.initTest(), 650);
  }

  finishTest() {
    if (this.isFinished) return;
    this.stopTimers();
    this.isActive = false;
    this.isFinished = true;
    document.body.classList.remove('focus-mode');
    this.dom.topProgressBar.classList.remove('visible');

    const cfg = this.store.config;
    const limit = this.getTimeLimit();
    const rawElapsed = (performance.now() - this.startTime) / 1000;
    const duration = limit !== null ? limit : Math.max(0.5, rawElapsed);

    const stats = this.calculateCurrentStats(duration);

    // Ensure final second sample exists
    const finalSec = Math.max(1, Math.round(duration));
    if (this.secondSamples.length === 0 || this.secondSamples[this.secondSamples.length - 1].sec < finalSec) {
      this.secondSamples.push({
        sec: finalSec,
        wpm: stats.wpm,
        raw: stats.raw,
        burst: this.lastBurstWpm || stats.raw,
        errors: this.secErrors,
      });
    }

    const consistency = computeConsistency(this.secondSamples.map((s) => s.raw));

    const mode2 =
      cfg.mode === 'time'
        ? cfg.time
        : cfg.mode === 'words'
        ? cfg.words
        : cfg.mode === 'quote'
        ? this.currentQuote?.length || cfg.quoteLength
        : cfg.mode;

    const result = {
      id: Date.now(),
      timestamp: new Date().toISOString(),
      mode: cfg.mode,
      mode2,
      language: cfg.language,
      punctuation: cfg.punctuation,
      numbers: cfg.numbers,
      difficulty: cfg.difficulty,
      blindMode: cfg.blindMode,
      funbox: cfg.funbox,
      wpm: Number(stats.wpm.toFixed(2)),
      raw: Number(stats.raw.toFixed(2)),
      acc: Number(stats.acc.toFixed(2)),
      consistency: Number(consistency.toFixed(2)),
      chars: stats.chars,
      duration: Number(duration.toFixed(1)),
      samples: this.secondSamples,
      quoteSource: this.currentQuote?.source || null,
      missedWords: Array.from(this.missedWords),
      wordHistory: this.words.slice(0, this.activeWordIndex + 1).map((target, idx) => ({
        target,
        typed: this.inputs[idx] || '',
      })),
    };

    const isPb = this.store.recordTestResult(result);
    this.callbacks.onTestComplete(result, isPb);
  }
}

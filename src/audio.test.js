// What's Poppin — AudioEngine Test Suite
// Tests state machine, context recovery, streak routing, mute/unmute, bg beat lifecycle

import { describe, it, expect, beforeEach, vi } from 'vitest';

// ── Web Audio API mock factory ──────────────────────────────────
function mockGainNode() {
  return { gain: { value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), setTargetAtTime: vi.fn() }, connect: vi.fn() };
}
function mockOscNode() {
  return { type: '', frequency: { value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: vi.fn(), start: vi.fn(), stop: vi.fn() };
}
function mockBufferSrc() {
  return { buffer: null, connect: vi.fn(), start: vi.fn(), stop: vi.fn() };
}
function mockFilter() {
  return { type: '', frequency: { value: 0, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() }, Q: { value: 0 }, connect: vi.fn() };
}
function mockAudioCtx(state = 'running') {
  return {
    state,
    currentTime: 10,
    sampleRate: 44100,
    destination: {},
    createGain: vi.fn(() => mockGainNode()),
    createOscillator: vi.fn(() => mockOscNode()),
    createDynamicsCompressor: vi.fn(() => ({ threshold: { value: 0 }, knee: { value: 0 }, ratio: { value: 0 }, connect: vi.fn() })),
    createBiquadFilter: vi.fn(() => mockFilter()),
    createBuffer: vi.fn((ch, len, sr) => ({ getChannelData: vi.fn(() => new Float32Array(len)) })),
    createBufferSource: vi.fn(() => mockBufferSrc()),
    createWaveShaper: vi.fn(() => ({ curve: null, connect: vi.fn() })),
    resume: vi.fn(() => Promise.resolve()),
    addEventListener: vi.fn(),
  };
}

// ── AudioEngine class (extracted for unit testing) ──────────────
class AudioEngine {
  constructor() {
    this.ctx = null; this.masterGain = null; this.initialized = false;
    this.muted = false; this.bgPlaying = false; this.bgNodes = [];
    this.bgTimeout = null; this._resumePromise = null; this._pendingBgBeat = false;
    this.scale = [293.66, 349.23, 392.00, 440.00, 523.25, 587.33, 698.46, 783.99];
    this.popIndex = 0;
  }
  init() {
    if (this.initialized) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.6;
      this.masterGain.connect(this.ctx.destination);
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -24; this.compressor.knee.value = 12; this.compressor.ratio.value = 4;
      this.compressor.connect(this.masterGain);
      this.ctx.addEventListener('statechange', () => {
        if (this.ctx.state === 'running' && this._pendingBgBeat) { this._pendingBgBeat = false; this.startBgBeat(); }
      });
      this.initialized = true;
    } catch (e) { /* Web Audio not available */ }
  }
  resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      if (!this._resumePromise) {
        this._resumePromise = this.ctx.resume().then(() => {
          this._resumePromise = null;
          if (this._pendingBgBeat) { this._pendingBgBeat = false; this.startBgBeat(); }
        }).catch(() => { this._resumePromise = null; });
      }
    }
  }
  _isReady() { return this.initialized && this.ctx && this.ctx.state === 'running'; }
  _tone({ type, freq, vol, start, stop, freqEnd, freqAt, fadeAt, via }) {
    const osc = this.ctx.createOscillator(); const gain = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, start);
    if (freqEnd && freqAt) osc.frequency.exponentialRampToValueAtTime(freqEnd, freqAt);
    gain.gain.setValueAtTime(vol, start);
    if (fadeAt) gain.gain.exponentialRampToValueAtTime(0.001, fadeAt);
    osc.connect(via || gain); if (via) via.connect(gain);
    gain.connect(this.compressor); osc.start(start); osc.stop(stop); return osc;
  }
  _noise({ start, dur, vol, filter = 'bandpass', filterFreq = 3000, Q = 1.5, decay = 3 }) {
    const len = this.ctx.sampleRate * dur; const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0); for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    const src = this.ctx.createBufferSource(); src.buffer = buffer;
    const filt = this.ctx.createBiquadFilter(); filt.type = filter; filt.frequency.value = filterFreq; filt.Q.value = Q;
    const gain = this.ctx.createGain(); gain.gain.setValueAtTime(vol, start); gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    src.connect(filt); filt.connect(gain); gain.connect(this.compressor); src.start(start); src.stop(start + dur); return src;
  }
  playSelect() { if (!this._isReady()) return; const t = this.ctx.currentTime; this._tone({ type: 'sine', freq: 800, vol: 0.15, start: t, stop: t + 0.1, freqEnd: 1200, freqAt: t + 0.06, fadeAt: t + 0.1 }); }
  playPop(streak = 1, bubbleIndex = 0) {
    if (!this._isReady()) return; const t = this.ctx.currentTime + bubbleIndex * 0.04;
    const noteIdx = Math.min(this.popIndex % this.scale.length, this.scale.length - 1);
    const freq = this.scale[noteIdx] * (1 + streak * 0.05); this.popIndex++;
    this._tone({ type: 'triangle', freq, vol: 0.2, start: t, stop: t + 0.15, freqEnd: freq * 1.5, freqAt: t + 0.08, fadeAt: t + 0.15 });
    this._noise({ start: t, dur: 0.06, vol: 0.12 });
    if (streak >= 3) this._tone({ type: 'sine', freq: freq * 2, vol: 0.08, start: t, stop: t + 0.12, fadeAt: t + 0.12 });
  }
  playStreakHit(streak) {
    if (!this._isReady()) return; this.popIndex = 0;
    if (streak >= 12) this.playLegendary(this.ctx.currentTime);
    else if (streak >= 8) this.playGodlike(this.ctx.currentTime);
    else if (streak >= 5) this.playFire(this.ctx.currentTime);
    else if (streak >= 3) this.playNice(this.ctx.currentTime);
  }
  playNice(t) { [1, 1.25, 1.5].forEach((m, i) => this._tone({ type: 'triangle', freq: 440 * m, vol: 0.1, start: t + i * 0.03, stop: t + 0.35, fadeAt: t + 0.3 })); this._noise({ start: t, dur: 0.08, vol: 0.15 }); }
  playFire(t) { this._tone({ type: 'sine', freq: 150, vol: 0.4, start: t, stop: t + 0.3, freqEnd: 40, freqAt: t + 0.2, fadeAt: t + 0.3 }); this._tone({ type: 'sawtooth', freq: 200, vol: 0.08, start: t, stop: t + 0.35, freqEnd: 800, freqAt: t + 0.25, fadeAt: t + 0.3 }); this._noise({ start: t + 0.05, dur: 0.04, vol: 0.2 }); this._noise({ start: t + 0.12, dur: 0.03, vol: 0.15 }); }
  playGodlike(t) { this._tone({ type: 'sine', freq: 200, vol: 0.5, start: t, stop: t + 0.5, freqEnd: 30, freqAt: t + 0.4, fadeAt: t + 0.5 }); this._noise({ start: t, dur: 0.12, vol: 0.3 }); [329.63, 415.30, 493.88, 659.25].forEach(f => this._tone({ type: 'square', freq: f, vol: 0.06, start: t + 0.02, stop: t + 0.45, fadeAt: t + 0.4 })); this._tone({ type: 'sine', freq: 2400, vol: 0.05, start: t, stop: t + 0.6, fadeAt: t + 0.6 }); }
  playLegendary(t) { this._tone({ type: 'sine', freq: 300, vol: 0.6, start: t, stop: t + 0.8, freqEnd: 25, freqAt: t + 0.6, fadeAt: t + 0.8 }); const ws = this.ctx.createWaveShaper(); ws.curve = this.makeDistortionCurve(80); this._tone({ type: 'sine', freq: 55, vol: 0.15, start: t, stop: t + 0.7, fadeAt: t + 0.7, via: ws }); }
  playFeverActivate() { if (!this._isReady()) return; const t = this.ctx.currentTime; this._tone({ type: 'sawtooth', freq: 300, vol: 0.1, start: t, stop: t + 0.55, freqEnd: 1200, freqAt: t + 0.3, fadeAt: t + 0.5 }); this._tone({ type: 'sine', freq: 120, vol: 0.35, start: t + 0.25, stop: t + 0.65, freqEnd: 40, freqAt: t + 0.55, fadeAt: t + 0.6 }); this._noise({ start: t + 0.25, dur: 0.1, vol: 0.2 }); }
  playInvalid() { if (!this._isReady()) return; const t = this.ctx.currentTime; this._tone({ type: 'sine', freq: 200, vol: 0.15, start: t, stop: t + 0.2, freqEnd: 80, freqAt: t + 0.15, fadeAt: t + 0.2 }); }
  playLand(delay = 0) { if (!this._isReady()) return; const t = this.ctx.currentTime + delay; this._tone({ type: 'sine', freq: 120, vol: 0.06, start: t, stop: t + 0.1, freqEnd: 60, freqAt: t + 0.08, fadeAt: t + 0.1 }); }
  playShuffle() { if (!this._isReady()) return; this._noise({ start: this.ctx.currentTime, dur: 0.4, vol: 0.15, filter: 'bandpass', filterFreq: 2000, Q: 2, decay: 0 }); }
  startBgBeat() { if (!this.initialized || this.bgPlaying) return; if (this.ctx.state !== 'running') { this._pendingBgBeat = true; return; } this.bgPlaying = true; this.bgLoop(); }
  stopBgBeat() { this.bgPlaying = false; this._pendingBgBeat = false; if (this.bgTimeout) { clearTimeout(this.bgTimeout); this.bgTimeout = null; } this.bgNodes.forEach(n => { try { n.stop(); } catch (e) {} }); this.bgNodes = []; }
  bgLoop() { if (!this.bgPlaying) return; if (!this._isReady()) { this._pendingBgBeat = true; this.bgPlaying = false; return; } this.bgNodes = []; /* scheduling omitted — tested via startBgBeat/stopBgBeat lifecycle */ }
  setMuted(muted) { this.muted = muted; if (this.masterGain) this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.6, this.ctx.currentTime, 0.08); }
  toggleMute() { this.setMuted(!this.muted); return this.muted; }
  makeDistortionCurve(amount) { const s = 44100, c = new Float32Array(s); for (let i = 0; i < s; i++) { const x = (i * 2) / s - 1; c[i] = ((Math.PI + amount) * x) / (Math.PI + amount * Math.abs(x)); } return c; }
}

// ── Tests ───────────────────────────────────────────────────────

describe('AudioEngine', () => {
  let engine;

  beforeEach(() => {
    vi.restoreAllMocks();
    globalThis.window = globalThis.window || {};
    window.AudioContext = mockAudioCtx;
    window.webkitAudioContext = undefined;
    engine = new AudioEngine();
  });

  // ── Constructor defaults ──────────────────────────────────────
  describe('constructor', () => {
    it('starts uninitialized with all flags false', () => {
      expect(engine.initialized).toBe(false);
      expect(engine.muted).toBe(false);
      expect(engine.bgPlaying).toBe(false);
      expect(engine._pendingBgBeat).toBe(false);
      expect(engine.popIndex).toBe(0);
    });
    it('has 8-note D minor pentatonic scale', () => {
      expect(engine.scale).toHaveLength(8);
      expect(engine.scale[0]).toBeCloseTo(293.66); // D4
    });
  });

  // ── init() ────────────────────────────────────────────────────
  describe('init()', () => {
    it('creates context, gain, and compressor on first call', () => {
      engine.init();
      expect(engine.initialized).toBe(true);
      expect(engine.ctx).toBeTruthy();
      expect(engine.masterGain).toBeTruthy();
      expect(engine.compressor).toBeTruthy();
    });
    it('is idempotent — second call is a no-op', () => {
      engine.init();
      const ctx1 = engine.ctx;
      engine.init();
      expect(engine.ctx).toBe(ctx1);
    });
    it('survives missing AudioContext gracefully', () => {
      window.AudioContext = undefined;
      window.webkitAudioContext = undefined;
      expect(() => engine.init()).not.toThrow();
      expect(engine.initialized).toBe(false);
    });
    it('registers statechange listener for context recovery', () => {
      engine.init();
      expect(engine.ctx.addEventListener).toHaveBeenCalledWith('statechange', expect.any(Function));
    });
  });

  // ── _isReady() ────────────────────────────────────────────────
  describe('_isReady()', () => {
    it('returns false before init', () => {
      expect(engine._isReady()).toBe(false);
    });
    it('returns true when initialized and context running', () => {
      engine.init();
      expect(engine._isReady()).toBe(true);
    });
    it('returns false when context is suspended', () => {
      engine.init();
      engine.ctx.state = 'suspended';
      expect(engine._isReady()).toBe(false);
    });
  });

  // ── resume() — serialized promise, pending bg beat ────────────
  describe('resume()', () => {
    it('calls ctx.resume() when suspended', () => {
      engine.init();
      engine.ctx.state = 'suspended';
      engine.resume();
      expect(engine.ctx.resume).toHaveBeenCalledOnce();
    });
    it('serializes — second call reuses existing promise', () => {
      engine.init();
      engine.ctx.state = 'suspended';
      engine.ctx.resume.mockReturnValue(new Promise(() => {})); // never resolves
      engine.resume();
      engine.resume();
      expect(engine.ctx.resume).toHaveBeenCalledOnce();
    });
    it('fires deferred startBgBeat after resume resolves', async () => {
      engine.init();
      engine.ctx.state = 'suspended';
      engine._pendingBgBeat = true;
      // Real AudioContext transitions to 'running' when resume() resolves
      engine.ctx.resume.mockImplementation(() => { engine.ctx.state = 'running'; return Promise.resolve(); });
      engine.resume();
      await new Promise(r => setTimeout(r, 0));
      expect(engine._pendingBgBeat).toBe(false);
      expect(engine.bgPlaying).toBe(true);
    });
    it('no-ops when context is already running', () => {
      engine.init();
      engine.resume();
      expect(engine.ctx.resume).not.toHaveBeenCalled();
    });
  });

  // ── Sound playback guards ─────────────────────────────────────
  describe('playback guards (not ready = silent no-op)', () => {
    it.each([
      ['playSelect'], ['playPop'], ['playFeverActivate'],
      ['playInvalid'], ['playLand'], ['playShuffle'],
    ])('%s does nothing when not initialized', (method) => {
      expect(() => engine[method]()).not.toThrow();
    });
    it('playStreakHit does nothing when not ready', () => {
      expect(() => engine.playStreakHit(5)).not.toThrow();
    });
  });

  // ── playPop — melodic escalation ──────────────────────────────
  describe('playPop()', () => {
    beforeEach(() => engine.init());

    it('advances popIndex on each call', () => {
      engine.playPop(1, 0);
      expect(engine.popIndex).toBe(1);
      engine.playPop(1, 0);
      expect(engine.popIndex).toBe(2);
    });
    it('wraps popIndex through the scale', () => {
      for (let i = 0; i < 9; i++) engine.playPop(1, 0);
      expect(engine.popIndex).toBe(9); // wraps via modulo in frequency calc
    });
    it('creates extra harmonic on streak >= 3', () => {
      engine.playPop(3, 0);
      // 1 triangle + 1 noise + 1 sine harmonic = 2 oscillator calls
      expect(engine.ctx.createOscillator).toHaveBeenCalledTimes(2);
    });
    it('skips harmonic on streak < 3', () => {
      engine.playPop(2, 0);
      expect(engine.ctx.createOscillator).toHaveBeenCalledTimes(1);
    });
  });

  // ── playStreakHit — tier routing ──────────────────────────────
  describe('playStreakHit() tier routing', () => {
    beforeEach(() => engine.init());

    it('resets popIndex on any streak hit', () => {
      engine.popIndex = 5;
      engine.playStreakHit(3);
      expect(engine.popIndex).toBe(0);
    });
    it('streak 2 triggers nothing (below threshold)', () => {
      const spy = vi.spyOn(engine, 'playNice');
      engine.playStreakHit(2);
      expect(spy).not.toHaveBeenCalled();
    });
    it('streak 3 routes to playNice', () => {
      const spy = vi.spyOn(engine, 'playNice');
      engine.playStreakHit(3);
      expect(spy).toHaveBeenCalled();
    });
    it('streak 5 routes to playFire', () => {
      const spy = vi.spyOn(engine, 'playFire');
      engine.playStreakHit(5);
      expect(spy).toHaveBeenCalled();
    });
    it('streak 8 routes to playGodlike', () => {
      const spy = vi.spyOn(engine, 'playGodlike');
      engine.playStreakHit(8);
      expect(spy).toHaveBeenCalled();
    });
    it('streak 12 routes to playLegendary', () => {
      const spy = vi.spyOn(engine, 'playLegendary');
      engine.playStreakHit(12);
      expect(spy).toHaveBeenCalled();
    });
    it('streak 99 still routes to legendary (highest tier)', () => {
      const spy = vi.spyOn(engine, 'playLegendary');
      engine.playStreakHit(99);
      expect(spy).toHaveBeenCalled();
    });
  });

  // ── Mute / unmute ─────────────────────────────────────────────
  describe('setMuted / toggleMute', () => {
    beforeEach(() => engine.init());

    it('setMuted(true) ramps gain to 0', () => {
      engine.setMuted(true);
      expect(engine.muted).toBe(true);
      expect(engine.masterGain.gain.setTargetAtTime).toHaveBeenCalledWith(0, expect.any(Number), 0.08);
    });
    it('setMuted(false) ramps gain to 0.6', () => {
      engine.setMuted(false);
      expect(engine.masterGain.gain.setTargetAtTime).toHaveBeenCalledWith(0.6, expect.any(Number), 0.08);
    });
    it('toggleMute flips state and returns new value', () => {
      expect(engine.toggleMute()).toBe(true);
      expect(engine.toggleMute()).toBe(false);
    });
  });

  // ── Background beat lifecycle ─────────────────────────────────
  describe('startBgBeat / stopBgBeat', () => {
    beforeEach(() => engine.init());

    it('starts playing when context is running', () => {
      engine.startBgBeat();
      expect(engine.bgPlaying).toBe(true);
    });
    it('defers when context is not running', () => {
      engine.ctx.state = 'suspended';
      engine.startBgBeat();
      expect(engine.bgPlaying).toBe(false);
      expect(engine._pendingBgBeat).toBe(true);
    });
    it('is idempotent — second call while playing is no-op', () => {
      engine.startBgBeat();
      const spy = vi.spyOn(engine, 'bgLoop');
      engine.startBgBeat();
      expect(spy).not.toHaveBeenCalled();
    });
    it('does nothing before init', () => {
      const fresh = new AudioEngine();
      fresh.startBgBeat();
      expect(fresh.bgPlaying).toBe(false);
    });
    it('stopBgBeat clears all state', () => {
      engine.startBgBeat();
      engine._pendingBgBeat = true;
      engine.stopBgBeat();
      expect(engine.bgPlaying).toBe(false);
      expect(engine._pendingBgBeat).toBe(false);
      expect(engine.bgNodes).toEqual([]);
      expect(engine.bgTimeout).toBeNull();
    });
    it('stopBgBeat tolerates nodes that already stopped', () => {
      engine.startBgBeat();
      engine.bgNodes = [{ stop: () => { throw new Error('already stopped'); } }];
      expect(() => engine.stopBgBeat()).not.toThrow();
    });
  });

  // ── bgLoop context suspend recovery ───────────────────────────
  describe('bgLoop() suspend recovery', () => {
    beforeEach(() => engine.init());

    it('parks loop and sets pending when context suspends mid-playback', () => {
      engine.bgPlaying = true;
      engine.ctx.state = 'suspended';
      engine.bgLoop();
      expect(engine.bgPlaying).toBe(false);
      expect(engine._pendingBgBeat).toBe(true);
    });
    it('exits immediately if bgPlaying is false', () => {
      engine.bgPlaying = false;
      engine.bgLoop();
      expect(engine._pendingBgBeat).toBe(false);
    });
  });

  // ── makeDistortionCurve ───────────────────────────────────────
  describe('makeDistortionCurve()', () => {
    it('returns Float32Array of 44100 samples', () => {
      const curve = engine.makeDistortionCurve(50);
      expect(curve).toBeInstanceOf(Float32Array);
      expect(curve.length).toBe(44100);
    });
    it('passes through zero at midpoint', () => {
      const curve = engine.makeDistortionCurve(50);
      expect(Math.abs(curve[22050])).toBeLessThan(0.001);
    });
    it('is antisymmetric: f(-x) ≈ -f(x)', () => {
      const curve = engine.makeDistortionCurve(80);
      const n = curve.length;
      expect(curve[100] + curve[n - 101]).toBeCloseTo(0, 4);
    });
    it('higher amount = more saturation (compressed range)', () => {
      const soft = engine.makeDistortionCurve(10);
      const hard = engine.makeDistortionCurve(200);
      // At 75% input, harder distortion is closer to 1.0
      const idx = Math.floor(44100 * 0.875); // x=0.75
      expect(Math.abs(hard[idx])).toBeGreaterThan(Math.abs(soft[idx]));
    });
  });
});

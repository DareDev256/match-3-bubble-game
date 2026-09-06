// What's Poppin — Persistence & Pure Logic Tests
// Covers: SafeStorage, CareerStats, HallOfFame, mulberry32, getStreakTier
import { describe, it, expect, beforeEach } from 'vitest';

// ── SafeStorage replica (from init.js) ───────────────────────
function makeStorage(initialData = {}) {
  const store = { ...initialData };
  const SafeStorage = {
    _checksum(val) {
      let h = 0x811c9dc5;
      for (let i = 0; i < val.length; i++) {
        h ^= val.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
      }
      return (h >>> 0).toString(36);
    },
    get(key, fallback) {
      try {
        const raw = store[key] ?? null;
        if (raw === null) return fallback;
        const check = store[key + '_c'] ?? null;
        if (!check || check !== this._checksum(raw)) return fallback;
        return raw;
      } catch (_) { return fallback; }
    },
    getInt(key, fallback) {
      const raw = this.get(key, null);
      if (raw === null) return fallback;
      const n = parseInt(raw, 10);
      return Number.isFinite(n) ? Math.max(0, n) : fallback;
    },
    set(key, value) {
      const str = String(value);
      store[key] = str;
      store[key + '_c'] = this._checksum(str);
    },
    _store: store,
  };
  return SafeStorage;
}

// ── Sanitizers (from game.js) ────────────────────────────────
const MAX_SCORE = 1e8;
function sanitizeScore(v) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 0;
  return Math.min(Math.max(0, Math.floor(v)), MAX_SCORE);
}
function sanitizeInt(v, max) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 0;
  return Math.min(Math.max(0, Math.floor(v)), max);
}
function safeJSONParse(raw) {
  return JSON.parse(raw, (key, value) => {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') return undefined;
    return value;
  });
}

// ── mulberry32 & getStreakTier (from game.js) ────────────────
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const STREAK_LEVELS = [
  { min: 3, label: 'NICE', char: 'kira' },
  { min: 5, label: 'FIRE', char: 'blaze' },
  { min: 8, label: 'GODLIKE', char: 'ronin' },
  { min: 12, label: 'LEGENDARY', char: 'empress' },
];
function getStreakTier(value) {
  let tier = null;
  for (let i = STREAK_LEVELS.length - 1; i >= 0; i--) {
    if (value >= STREAK_LEVELS[i].min) { tier = STREAK_LEVELS[i]; break; }
  }
  return tier;
}

// ══════════════════════════════════════════════════════════════
// SafeStorage
// ══════════════════════════════════════════════════════════════
describe('SafeStorage', () => {
  it('round-trips string values with checksum', () => {
    const s = makeStorage();
    s.set('hp', '9001');
    expect(s.get('hp', '0')).toBe('9001');
  });

  it('returns fallback when checksum is tampered', () => {
    const s = makeStorage();
    s.set('score', '500');
    s._store['score'] = '999999'; // tamper value without updating checksum
    expect(s.get('score', '0')).toBe('0');
  });

  it('returns fallback when checksum is missing', () => {
    const s = makeStorage();
    s._store['orphan'] = '42'; // value without checksum
    expect(s.get('orphan', 'nope')).toBe('nope');
  });

  it('returns fallback for missing key', () => {
    const s = makeStorage();
    expect(s.get('ghost', 'default')).toBe('default');
  });

  it('getInt parses valid integers', () => {
    const s = makeStorage();
    s.set('level', '7');
    expect(s.getInt('level', 0)).toBe(7);
  });

  it('getInt clamps negative to zero', () => {
    const s = makeStorage();
    s.set('neg', '-5');
    expect(s.getInt('neg', 99)).toBe(0);
  });

  it('getInt returns fallback for non-numeric strings', () => {
    const s = makeStorage();
    s.set('bad', 'abc');
    expect(s.getInt('bad', 42)).toBe(42);
  });

  it('checksum is deterministic (same input → same hash)', () => {
    const s = makeStorage();
    expect(s._checksum('hello')).toBe(s._checksum('hello'));
    expect(s._checksum('hello')).not.toBe(s._checksum('world'));
  });
});

// ══════════════════════════════════════════════════════════════
// CareerStats
// ══════════════════════════════════════════════════════════════
describe('CareerStats', () => {
  const DEFAULTS = { gamesPlayed: 0, totalScore: 0, totalPops: 0, bestStreak: 0, bestScore: 0, bestChain: 0, totalFevers: 0 };
  const SCHEMA = { gamesPlayed: 100000, totalScore: 1e9, totalPops: 1e9, bestStreak: 1000, bestScore: 1e8, bestChain: 1000, totalFevers: 100000 };

  function makeCareer(storage) {
    return {
      _key: 'test_career', _defaults: { ...DEFAULTS }, _schema: SCHEMA, _storage: storage,
      _sanitize(obj) {
        if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ...this._defaults };
        const clean = {};
        for (const key of Object.keys(this._schema)) {
          const raw = obj[key];
          clean[key] = (typeof raw === 'number' && Number.isFinite(raw))
            ? Math.min(Math.max(0, Math.floor(raw)), this._schema[key]) : this._defaults[key];
        }
        return clean;
      },
      load() {
        const raw = this._storage.get(this._key, null);
        if (!raw) return { ...this._defaults };
        try { return this._sanitize(safeJSONParse(raw)); } catch (_) { return { ...this._defaults }; }
      },
      record(gd) {
        const gScore = sanitizeScore(gd.score), gPops = sanitizeInt(gd.pops, 1e6);
        const gStreak = sanitizeInt(gd.bestStreak, 1000), gChain = sanitizeInt(gd.bestChain, 1000);
        const gFevers = sanitizeInt(gd.fevers, 10000);
        const stats = this.load();
        stats.gamesPlayed++; stats.totalScore += gScore; stats.totalPops += gPops;
        stats.bestStreak = Math.max(stats.bestStreak, gStreak);
        stats.bestScore = Math.max(stats.bestScore, gScore);
        stats.bestChain = Math.max(stats.bestChain, gChain);
        stats.totalFevers += gFevers;
        const sanitized = this._sanitize(stats);
        this._storage.set(this._key, JSON.stringify(sanitized));
        return { stats: sanitized };
      },
    };
  }

  it('loads defaults when storage is empty', () => {
    const career = makeCareer(makeStorage());
    expect(career.load()).toEqual(DEFAULTS);
  });

  it('records a game and accumulates stats', () => {
    const career = makeCareer(makeStorage());
    career.record({ score: 1500, pops: 30, bestStreak: 4, bestChain: 2, fevers: 1 });
    const s = career.load();
    expect(s.gamesPlayed).toBe(1);
    expect(s.totalScore).toBe(1500);
    expect(s.bestStreak).toBe(4);
    expect(s.totalFevers).toBe(1);
  });

  it('keeps best-of across multiple games', () => {
    const career = makeCareer(makeStorage());
    career.record({ score: 500, pops: 10, bestStreak: 3, bestChain: 1, fevers: 0 });
    career.record({ score: 2000, pops: 50, bestStreak: 2, bestChain: 4, fevers: 1 });
    const s = career.load();
    expect(s.bestScore).toBe(2000);
    expect(s.bestStreak).toBe(3); // kept from game 1
    expect(s.bestChain).toBe(4);
    expect(s.gamesPlayed).toBe(2);
  });

  it('sanitize strips unknown keys and clamps overflows', () => {
    const career = makeCareer(makeStorage());
    const dirty = { gamesPlayed: -5, totalScore: 2e10, evil: 'injected', bestStreak: Infinity };
    const clean = career._sanitize(dirty);
    expect(clean.gamesPlayed).toBe(0);
    expect(clean.totalScore).toBe(1e9); // clamped to schema max
    expect(clean.bestStreak).toBe(0);   // Infinity → default
    expect(clean).not.toHaveProperty('evil');
  });

  it('sanitize rejects arrays and primitives', () => {
    const career = makeCareer(makeStorage());
    expect(career._sanitize([1, 2, 3])).toEqual(DEFAULTS);
    expect(career._sanitize(null)).toEqual(DEFAULTS);
    expect(career._sanitize('string')).toEqual(DEFAULTS);
  });
});

// ══════════════════════════════════════════════════════════════
// HallOfFame
// ══════════════════════════════════════════════════════════════
describe('HallOfFame', () => {
  function makeHoF(storage) {
    return {
      _key: 'test_hof', _maxEntries: 10, _storage: storage,
      _sanitizeEntry(e) {
        if (!e || typeof e !== 'object' || Array.isArray(e)) return null;
        const score = (typeof e.score === 'number' && Number.isFinite(e.score))
          ? Math.min(Math.max(0, Math.floor(e.score)), 1e8) : 0;
        if (score === 0) return null;
        const streak = (typeof e.streak === 'number' && Number.isFinite(e.streak))
          ? Math.min(Math.max(0, Math.floor(e.streak)), 1000) : 0;
        const mode = e.mode === 'zen' ? 'zen' : e.mode === 'daily' ? 'daily' : 'timed';
        const date = (typeof e.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.date))
          ? e.date : '2026-01-01';
        return { score, streak, mode, date };
      },
      load() {
        const raw = this._storage.get(this._key, null);
        if (!raw) return [];
        try {
          const parsed = safeJSONParse(raw);
          if (!Array.isArray(parsed)) return [];
          return parsed.map(e => this._sanitizeEntry(e)).filter(Boolean).slice(0, this._maxEntries);
        } catch (_) { return []; }
      },
      record(score, streak, mode) {
        const entry = this._sanitizeEntry({ score, streak, mode, date: '2026-04-07' });
        if (!entry) return { entries: this.load(), rank: -1 };
        const entries = this.load();
        entries.push(entry);
        entries.sort((a, b) => b.score - a.score);
        const trimmed = entries.slice(0, this._maxEntries);
        const rank = trimmed.findIndex(e => e === entry);
        this._storage.set(this._key, JSON.stringify(trimmed));
        return { entries: trimmed, rank: rank === -1 ? -1 : rank + 1 };
      },
    };
  }

  it('rejects zero-score entries', () => {
    const hof = makeHoF(makeStorage());
    const { rank } = hof.record(0, 3, 'timed');
    expect(rank).toBe(-1);
  });

  it('ranks entries by score descending', () => {
    const hof = makeHoF(makeStorage());
    hof.record(500, 2, 'timed');
    hof.record(1500, 5, 'zen');
    hof.record(1000, 3, 'daily');
    const entries = hof.load();
    expect(entries.map(e => e.score)).toEqual([1500, 1000, 500]);
  });

  it('caps at 10 entries, displacing lowest', () => {
    const hof = makeHoF(makeStorage());
    for (let i = 1; i <= 11; i++) hof.record(i * 100, 1, 'timed');
    const entries = hof.load();
    expect(entries).toHaveLength(10);
    expect(entries[entries.length - 1].score).toBe(200); // 100 displaced
  });

  it('returns 1-indexed rank for new entry', () => {
    const hof = makeHoF(makeStorage());
    hof.record(500, 1, 'timed');
    const { rank } = hof.record(1000, 2, 'timed');
    expect(rank).toBe(1); // new #1
  });

  it('sanitizes invalid mode to timed', () => {
    const hof = makeHoF(makeStorage());
    const entry = hof._sanitizeEntry({ score: 100, streak: 1, mode: 'hacked', date: '2026-01-01' });
    expect(entry.mode).toBe('timed');
  });

  it('sanitizes malformed date', () => {
    const hof = makeHoF(makeStorage());
    const entry = hof._sanitizeEntry({ score: 100, streak: 1, mode: 'zen', date: 'not-a-date' });
    expect(entry.date).toBe('2026-01-01');
  });
});

// ══════════════════════════════════════════════════════════════
// mulberry32 PRNG
// ══════════════════════════════════════════════════════════════
describe('mulberry32', () => {
  it('produces deterministic sequence from same seed', () => {
    const a = mulberry32(12345);
    const b = mulberry32(12345);
    for (let i = 0; i < 20; i++) expect(a()).toBe(b());
  });

  it('produces values in [0, 1)', () => {
    const rng = mulberry32(99999);
    for (let i = 0; i < 100; i++) {
      const v = rng();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('different seeds produce different sequences', () => {
    const a = mulberry32(1);
    const b = mulberry32(2);
    const matchCount = Array.from({ length: 10 }, () => a() === b()).filter(Boolean).length;
    expect(matchCount).toBeLessThan(3); // collision is theoretically possible but extremely unlikely
  });
});

// ══════════════════════════════════════════════════════════════
// getStreakTier
// ══════════════════════════════════════════════════════════════
describe('getStreakTier', () => {
  it('returns null below minimum threshold', () => {
    expect(getStreakTier(0)).toBeNull();
    expect(getStreakTier(2)).toBeNull();
  });
  it('returns correct tier at exact boundaries', () => {
    expect(getStreakTier(3).label).toBe('NICE');
    expect(getStreakTier(5).label).toBe('FIRE');
    expect(getStreakTier(8).label).toBe('GODLIKE');
    expect(getStreakTier(12).label).toBe('LEGENDARY');
  });
  it('returns highest matching tier for values between boundaries', () => {
    expect(getStreakTier(7).label).toBe('FIRE');    // 5 ≤ 7 < 8
    expect(getStreakTier(11).label).toBe('GODLIKE'); // 8 ≤ 11 < 12
    expect(getStreakTier(50).label).toBe('LEGENDARY');
  });
});

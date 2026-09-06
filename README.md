# What's Poppin 🫧

**Match-3 bubble game with cultural sauce.** Swap bubbles, chain combos, unlock characters, climb the Hall of Fame.

Built with zero build tools — vanilla JS, Phaser 3, Web Audio API. No frameworks, no bundlers, no external assets. Everything procedurally drawn, every sound synthesized.

## Gameplay

- **Core loop** — Swap adjacent bubbles, match 3+ to pop, trigger cascading combos
- **Power-ups** — Match 4 → Line Clear · Match 5+ → Bomb · L/T shape → Color Nuke
- **Streak system** — Chain matches for escalating multipliers: 3x NICE → 5x FIRE → 8x GODLIKE → 12x LEGENDARY. Progress bar with tier markers, glow pulses on threshold hits, and camera shake that intensifies with streak tier
- **Fever Mode** — A hype meter fills with every match (bigger matches = more fuel). At 100%, activates FEVER: 2X score multiplier for 8 seconds with a rising siren SFX, screen-border glow, and countdown timer. Tracked in career stats with a dedicated achievement
- **Match preview** — Select a bubble and instantly see which swaps will create matches. Color-matched glow rings and breathing chevron arrows mark valid targets, adding strategic depth without slowing the action. Clears on swap, deselect, pause, or game over
- **Hint system** — After 4 seconds of inactivity, the game subtly highlights a valid move with breathing color-matched glow rings and a directional connector. Clears on any interaction, pauses with the game
- **Ripple shockwave** — Every pop sends a physics-ripple through neighboring bubbles. Cells wobble outward with propagation delay, intensity scaling with streak tier. Power-up activations trigger amplified blasts — BOMB shakes a 4-cell radius, NUKE ripples the entire grid. Color-matched expanding rings emanate from each pop point
- **Cascade chains** — When a single move triggers gravity-driven chain reactions, escalating announcements appear at screen center: DOUBLE → TRIPLE → MEGA → ULTRA → GODLIKE CHAIN, with spring animations and particle bursts
- **4 characters + gallery** — Kira, Blaze, Ronin, Empress — procedurally drawn, each with a unique vibe. **THE CREW** gallery scene showcases all characters with unlock progress, idle animations, silhouette teasers for locked characters, and a "Full Roster" badge
- **Three modes** — Timed (90s countdown), Zen (infinite), and **Daily Challenge** (seeded puzzle — same board for everyone, daily best tracking, play streak counter). Pause fully freezes all game logic — scene clock, cascade timers, tip rotation, ambient particles. Board reshuffle guarantees valid moves exist post-shuffle
- **Keyboard controls** — Full arrow key + WASD grid navigation with Space/Enter to select and swap. Tactical cursor with pulsing ring and corner accents appears on first keypress, auto-hides on touch/pointer. ESC toggles pause. Satisfies WCAG 2.1 SC 2.1.1 (Keyboard)
- **Hall of Fame** — Top 10 ranked leaderboard with gold/silver/bronze medals, streak tier labels, animated glow on new entries. Schema-validated persistence
- **Achievements** — 11 unlockable badges tied to career milestones (streaks, chains, pops, fevers, games played, high scores). Badge wall scene with progress bar, glow-pulsing unlocked badges, and lock icons for undiscovered ones. Toast notifications slide in on the Game Over screen when you unlock new achievements, staggered after the score count-up so every unlock gets its full animation
- **Career Stats** — Cross-session tracking: games played, total pops, best score/streak/chain, fevers activated, averages, tier unlocks
- **Performance Scan** — Skill bracket rating (Rookie → Mythic), animated stat bars, 3 progressive challenges tailored to your stats
- **Tutorial** — Interactive walkthrough for new players
- **PWA** — Installable, offline-capable, mobile-optimized

## Run Locally

```bash
npm run dev
# → http://localhost:3333
```

Or without npm:

```bash
npx serve . -l 3333
```

**Deploy** — Static site, no build step. Drop on Vercel, Netlify, or any static host.

## Tests

```bash
npm test
```

325 unit tests (Vitest), all passing. Coverage:

| Module | What's tested |
|--------|--------------|
| **SafeStorage** | Checksum tamper detection, integer parsing edge cases, unicode/empty/long-string hashing, near-collision resistance |
| **CareerStats** | Cross-session accumulation, record flags, corrupted JSON recovery, forward compatibility, schema sanitization, NaN/negative resilience |
| **HallOfFame** | Ranked insertion, score sorting, 10-entry cap, zero-score rejection, type injection sanitization, overflow clamping, mode whitelist |
| **GameScene** | Cascade simulation, pause safety (scene clock freezing), reshuffle verification, endGame cleanup, full turn cycle, game-over stat derivation, shutdown lifecycle cleanup (input listener removal, timer cancellation, tween teardown), scene transition lock (`_transitioning` flag prevents competing `scene.start()` calls) |
| **PowerUpSystem** | Analysis → effect integration, area-of-effect calculations, shape detection |
| **Grid Logic** | Match-finding (cross-shaped, boundary, null gaps), gravity/drop, adjacency validation, swap edge cases, deadlock detection, no-match power-up swap regression |
| **Scoring** | Formula boundaries, zero streak, size-bonus thresholds, streak tier resolution, adlib selection |
| **ScanScene** | Skill bracket resolution, efficiency calculation, progressive challenge generation |
| **textStyle** | Factory output, extra merge/override, object independence |
| **saveHighScore** | New/beat/lower/equal scores, fractional floor, negative clamp |
| **toggleMuteAndSave** | Mute/unmute persistence, round-trip state |
| **Achievements** | Load/check/count, multi-unlock, idempotency, corrupted JSON, type injection, chain_gang threshold |
| **Chain Levels** | Cascade tier resolution, null below threshold, escalating sizes, unique colors |
| **Daily Challenge** | Seeded PRNG determinism, FNV-1a date hashing, daily best tracking, streak counting, streak continuity across days, corrupted JSON recovery, storage isolation |
| **safeJSONParse** | Prototype pollution guard: `__proto__`/`constructor`/`prototype` stripping, nested depth, invalid JSON |
| **sanitizeScore** | Trust boundary validation: type rejection, NaN/Infinity, negative clamp, MAX_SCORE ceiling, fractional floor |
| **sanitizeInt** | Bounded integer guard: custom ceilings, type rejection, streak/move bounds |
| **AudioEngine** | Constructor defaults, init idempotency, graceful fallback when Web Audio unavailable, `_isReady()` state gating, `resume()` promise serialization, deferred bg beat on context recovery, `playPop` melodic escalation + streak harmonics, `playStreakHit` tier routing (Nice→Fire→Godlike→Legendary), mute/unmute gain ramping, `toggleMute` round-trip, bg beat start/stop lifecycle, `bgLoop` suspend recovery, `makeDistortionCurve` mathematical properties (antisymmetry, zero crossing, saturation scaling) |
| **Service Worker** | hardenResponse header injection, CSP policy integrity, asset manifest validation, offline fallback structure, cache version pruning |

## Architecture

```
whats-poppin/                  ~6,200 LOC (game) + 2,000 LOC (tests)
├── index.html                 Entry point — CSP headers, SRI-verified CDN script, load order
├── sw.js                      Service worker — caching, offline fallback, CSP enforcement
├── manifest.json              PWA manifest
│
├── src/
│   ├── init.js          (79)  SafeStorage — tamper-resistant localStorage with FNV-1a checksums
│   ├── audio.js        (498)  AudioEngine — synthesized lo-fi beat, 808 bass, melodic pops, streak SFX, fever siren, auto-recovery on context interruption. _tone()/_noise() voice helpers eliminate boilerplate
│   ├── icons.js        (265)  Procedural icon library — 15 icons, zero external assets
│   ├── powerups.js     (217)  PowerUpSystem (match analysis) + PowerUpRenderer (overlays)
│   ├── characters.js   (871)  Procedural character drawing — Kira, Blaze, Ronin, Empress
│   ├── game.js       (3,950)  11 scenes, grid logic, scoring, achievements, fever mode, cascade chains, ripple shockwaves, daily challenge, keyboard navigation, character gallery, UI utilities, Phaser config. Match-finding and move-validation share extracted helpers (`_scanAxisRuns`, `_trySwapForMatch`)
│   ├── audio.test.js   (200)  46 unit tests — AudioEngine state machine, context recovery, streak routing
│   └── game.test.js  (2,000)  267 unit tests (Vitest)
│
├── src/styles.css             External styles (zero unsafe-inline CSP)
└── src/offline.css            Offline fallback styles
```

**Load order matters** — `init.js` exposes `SafeStorage` globally before `game.js` references it. All modules attach to `window` (no ES modules / build step). Phaser loaded from jsDelivr CDN with SRI verification.

### Audio Engine — `src/audio.js`

Every sound in the game is synthesized at runtime from raw Web Audio API primitives. Zero audio files, zero external dependencies — 480 lines of procedural sound design.

**Core architecture:** Two voice primitives power everything:

| Primitive | What it does |
|-----------|-------------|
| `_tone(config)` | Creates an oscillator → gain → compressor chain. Supports waveform selection, frequency sweeps (exponential ramp), gain envelopes, and optional routing through effect nodes (e.g. waveshaper distortion) |
| `_noise(config)` | Generates a filtered noise burst from a programmatic buffer. Configurable filter type/frequency/Q, power-curve decay envelope, and duration. Used for pops, hi-hats, snares, whooshes, and scratch textures |

Both route through a `DynamicsCompressor` (threshold −24dB, ratio 4:1) that glues the mix together.

**Sound effects — 8 distinct voices:**

| Sound | Trigger | Synthesis |
|-------|---------|-----------|
| **Select** | Bubble tap | Sine 800→1200 Hz, 100ms — soft ascending click |
| **Pop** | Bubble match | Triangle wave on D minor pentatonic scale + noise burst. Pitch rises with streak (`freq × 1 + streak × 0.05`). Extra harmonic at 2× frequency above 3-streak |
| **Nice** (3×) | Streak hit | Staggered triangle chord (root/3rd/5th) + vinyl scratch noise |
| **Fire** (5×) | Streak hit | 808 sub kick (150→40 Hz) + sawtooth sweep (200→800 Hz) + double hi-hat tap |
| **Godlike** (8×) | Streak hit | Heavy sub bass (200→30 Hz) + power chord stab (4 square-wave voices) + metallic ring at 2400 Hz |
| **Legendary** (12×) | Streak hit | Bass drop (300→25 Hz) with waveshaper distortion (amount: 80) + reverse cymbal swell (highpass 2000→8000 Hz, quadratic amplitude curve) + triumphant C major chord (triangle, 4 voices with attack envelope) |
| **Fever** | Hype bar full | Sawtooth siren sweep (300→1200 Hz) + sub impact (120→40 Hz) + noise burst |
| **Invalid / Land / Shuffle** | Misc | Sine thuds, soft thumps, bandpass whoosh |

**Background beat — lo-fi hip-hop at 75 BPM:**

The `bgLoop()` method schedules one bar of audio per iteration using precise `AudioContext` timing:

- **Kick** — Sine 100→35 Hz on beats 1, 2.5, 3
- **Hi-hat** — Highpass noise (7000 Hz) on every half-beat with swing offset (+20ms on off-beats) and velocity alternation
- **Snare** — Bandpass noise body + triangle snap on beats 2 and 4
- **Sub bass** — Sine voice cycling through A1→C2→D2→B1 every 2 bars

Memory management: `bgNodes` array is flushed at the start of each bar since all prior nodes have already stopped (~3.2s bar duration).

**Resilience:** The engine handles AudioContext suspension (iOS phone calls, Bluetooth disconnects, mobile tab backgrounding) via a `statechange` listener and `_pendingBgBeat` flag. The beat loop parks itself on suspension and auto-restarts when the context resumes. `resume()` serializes the async activation promise to prevent race conditions.

### Input Sanitization

All score and stat values pass through boundary validators before storage or arithmetic:

- `sanitizeScore(value)` — rejects non-finite/non-numeric, floors to integer, clamps to `[0, MAX_SCORE]`
- `sanitizeInt(value, max)` — same pattern with configurable ceiling for streaks, chains, pops
- `addScore(points)` — single mutation point for the live score; gates on `gameOver`/`isPaused` state and routes through `sanitizeScore` before accumulating, preventing mid-cascade writes after the game ends
- Applied at every trust boundary: `saveHighScore`, `DailyChallenge.record`, `CareerStats.record`, `addScore` accumulation, and `shareScore` output

### Scenes

| Scene | Purpose |
|-------|---------|
| `BootScene` | Asset loading, initialization |
| `TitleScene` | Main menu — mode select, stats preview, sound toggle |
| `GameScene` | Core gameplay — grid, matching, cascades, streaks, power-ups, keyboard nav |
| `GameOverScene` | Score display, Hall of Fame rank, share score, replay options |
| `HallOfFameScene` | Top 10 leaderboard with medals and streak tiers |
| `StatsScene` | Career stats dashboard — lifetime totals, averages, records |
| `AchievementsScene` | Badge wall — 10 unlockable achievements with glow effects |
| `CrewScene` | Character gallery — 2×2 card grid with unlock status, idle animations, progress bar |
| `ScanScene` | Performance evaluation — skill bracket, stat bars, challenges |
| `TutorialScene` | Interactive gameplay walkthrough |
| `TipsScene` | Tips and hints |

### Public APIs

| Module | API | Description |
|--------|-----|-------------|
| `SafeStorage` | `.get(key)` · `.set(key, val)` · `.getInt(key, fallback)` | Checksummed localStorage wrapper |
| `CareerStats` | `.load()` · `.record(gameData)` · `.save()` | Cross-session stat persistence with schema validation |
| `HallOfFame` | `.load()` · `.add(entry)` · `.getRank(score)` | Top-10 leaderboard with clamped/validated entries |
| `Achievements` | `.load()` · `.check(stats)` · `.count()` | Badge unlock tracking with SafeStorage persistence |
| `DailyChallenge` | `.load()` · `.record(score)` · `.rng()` · `.displayDate()` | Seeded daily puzzle with best-score and streak tracking |
| `AudioEngine` | `.playPop()` · `.playSelect()` · `.playStreakHit()` · `.playFeverActivate()` · `.setMuted(bool)` | Synthesized audio with mute persistence |
| `PowerUpSystem` | `.analyze(matches)` | Match pattern → power-up type resolution |
| Utilities | `getStreakTier(val)` · `initAudioWithPrefs()` · `shareScore(data)` · `textStyle(size, color, extra?)` · `saveHighScore(score)` · `toggleMuteAndSave()` · `createButton()` · `drawCard()` · `mulberry32(seed)` · `dateSeed(dateKey)` | Shared game logic, seeded PRNG, text style factory, share via Web Share API / clipboard, and UI helpers |

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Engine | **Phaser 3.90** — loaded from jsDelivr CDN with SRI |
| Audio | **Web Audio API** — all sound synthesized, zero external files |
| Language | **Vanilla JS** — no build step, no framework, JSDoc-documented |
| Tests | **Vitest 4.1** — 271 unit tests |
| Hosting | Static — Vercel, Netlify, or any static host |

## Security

This game runs entirely client-side with no backend, but ships with defense-in-depth:

- **SRI** — CDN Phaser script verified with SHA-384 subresource integrity
- **CSP** — Zero `unsafe-inline` across all code paths (main page, SW responses, offline fallback). Scripts: `'self'` + jsDelivr CDN. Styles: `'self'` only. `object-src 'none'` blocks plugin execution. `upgrade-insecure-requests` forces HTTPS subresources
- **Permissions-Policy** — Disables camera, mic, geolocation, payment, USB, sensors
- **Referrer-Policy** — `no-referrer` prevents leakage to third parties
- **SafeStorage** — All localStorage wrapped in try-catch with FNV-1a integrity checksums. Values missing their checksum are rejected (no bypass via orphaned writes)
- **Prototype pollution guard** — All JSON deserialization uses a reviver that strips `__proto__`, `constructor`, and `prototype` keys before data reaches application logic
- **CareerStats sanitization** — Schema-validated deserialization: key whitelist, type enforcement, non-negative clamping, upper-bound limits
- **HallOfFame sanitization** — Per-entry validation: score clamped to 1e8, streak to 1000, mode whitelist, date regex
- **SW hardening** — Service worker validates response origins, injects CSP + `X-Content-Type-Options: nosniff` + `Referrer-Policy: no-referrer` + `Cross-Origin-Opener-Policy: same-origin` + `Permissions-Policy` + `X-Frame-Options: DENY` (HTML) on all responses (cached **and** network), `clients.claim()` ensures security patches propagate immediately

## Credits

Built by [DareDev256](https://github.com/DareDev256)

## License

MIT

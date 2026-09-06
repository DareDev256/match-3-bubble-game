# Changelog

## [0.17.0] — 2026-04-13

### Added
- **Ripple shockwave system** — Every bubble pop now sends a physics-inspired ripple through neighboring bubbles. Nearby cells wobble outward proportional to proximity with a propagation delay that creates a visible wavefront. An expanding color-matched ring emanates from each pop point. Intensity scales with streak tier: casual pops produce subtle 2-cell ripples, while 12x LEGENDARY streaks send 4-cell shockwaves with 20% scale pulses. Power-up activations trigger amplified ripples — BOMB sends a heavy 0.85-intensity blast, NUKE radiates maximum intensity from grid center. Uses yoyo tweens so visual displacement never corrupts grid state. The effect transforms the board from isolated sprite pops into a connected, fluid system

## [0.16.2] — 2026-04-13

### Changed
- **Extracted `_scanAxisRuns` helper** — The duplicated horizontal/vertical run-scanning logic in `findAllMatches()` now shares a single parameterized implementation. Outer/inner axis, cell lookup, and key generation are passed as arguments, eliminating the mirrored loop blocks
- **Extracted `_trySwapForMatch` helper** — The swap-check-revert pattern (swap grid data → find matches → revert) was repeated verbatim across `hasPossibleMoves()`, `_findFirstValidMove()`, and `_computeMatchPreview()`. Now a single 3-line method centralizes this, making each caller a clean one-liner
- **Unified `hasPossibleMoves` → `_findFirstValidMove`** — `hasPossibleMoves()` was a full copy of `_findFirstValidMove()` that discarded the result. It now delegates with `return this._findFirstValidMove() !== null`, eliminating 14 lines of duplicated scan logic

## [0.16.1] — 2026-04-12

### Security
- **CSP hardened** — Added `object-src 'none'` directive to block Flash/Java plugin embedding (OWASP A05:2021 Security Misconfiguration). Added `upgrade-insecure-requests` to force HTTPS on all subresource loads. Applied to both `index.html` meta tag and SW `CSP_POLICY` constant
- **Network response hardening** — `hardenResponse()` now wraps network-fetched responses, not just cached ones. Previously, first-visit responses bypassed security header injection (X-Content-Type-Options, Referrer-Policy, COOP, Permissions-Policy, CSP). All fetch paths now produce uniformly hardened responses
- **Test coverage** — 2 new CSP integrity tests verify `object-src` and `upgrade-insecure-requests` directives (325 → 327 total)

## [0.16.0] — 2026-04-12

### Added
- **Match Preview system** — When a bubble is selected, valid swap targets are highlighted with color-matched glow rings and breathing directional chevrons. Uses simulated swaps against the existing match-finding engine to preview which adjacent moves will produce matches. Renders via a dedicated graphics layer in the update loop with sine-wave pulsing for organic feel. Clears automatically on deselect, swap execution, pause, game over, and scene shutdown. Integrates with existing lifecycle cleanup to prevent memory leaks

## [0.15.2] — 2026-04-12

### Added
- **AudioEngine test suite** — 46 tests covering the previously untested 480-LOC audio module. Tests Web Audio API state machine (init idempotency, graceful fallback), context recovery (`resume()` promise serialization, deferred bg beat on suspended→running transition), playback guards (all 6 SFX methods silently no-op when context unavailable), `playPop` melodic escalation with streak-triggered harmonics, `playStreakHit` tier routing across all 4 thresholds (Nice/Fire/Godlike/Legendary), mute/unmute gain ramping with `toggleMute` round-trip, bg beat lifecycle (start/stop/idempotency/suspend recovery), and `makeDistortionCurve` mathematical properties (antisymmetry, zero crossing, saturation scaling). Total test count: 279 → 325

## [0.15.1] — 2026-04-11

### Fixed
- **Race condition in scene transitions** — Multiple competing `scene.start()` calls could fire simultaneously during game-over, causing corrupted state or blank screens. Three overlapping paths existed: (1) `endGame()` queues `scene.start('GameOverScene')` after a 1000ms delay, (2) pause menu RESTART calls `scene.restart()` immediately, (3) pause menu EXIT calls `scene.start('TitleScene')` immediately. If the timer expired while the pause menu was open, both `endGame` and the button callback would race to transition. Added a `_transitioning` lock flag to `GameScene` that gates all scene transition call sites — `endGame`, pause RESTART, and pause EXIT now check and set the lock atomically, ensuring only one transition wins. Also hardened `createButton` globally with a one-shot guard (`disableInteractive()` after first activation) to prevent double-tap from firing any scene button callback twice across all scenes

## [0.15.0] — 2026-04-11

### Added
- **Character Gallery ("THE CREW")** — New scene accessible from the title menu showcasing all 4 procedural characters (Kira, Blaze, Ronin, Empress) in a 2×2 card layout. Unlocked characters are drawn in full color with idle bob animation, name, title, and streak badge. Locked characters appear as dim silhouettes with a lock icon, pulsing streak requirement, and "TO UNLOCK" label. Includes an animated unlock progress bar, "✦ FULL ROSTER ✦" badge when all characters are collected, and a new gameplay tip directing players to the gallery
- **Title menu updated** — "THE CREW" button between Achievements and Hall of Fame shows live unlock count (e.g. "2 / 4 characters unlocked") with orange flame accent

## [0.14.4] — 2026-04-11

### Fixed
- **Memory leak on scene restart/transition** — GameScene had no `shutdown` lifecycle handler, so input listeners (`pointerdown`, `gameobjectdown`, `pointerup`), looping timers (tip rotation every 8s, ambient particles every 2s), and active tweens survived across `scene.restart()` and `scene.start()` calls. After 5+ rounds, duplicate handlers caused phantom swaps, orphaned timers burned CPU, and memory grew unbounded on mobile. Added `_onShutdown()` method wired to Phaser's `shutdown` event that cleans up all input listeners, cancels all scene timers, kills active tweens, resets hype bar tracking, and clears hint/graphics state
- **8 new unit tests** (271 → 279 total) validating shutdown cleanup: input listener removal, timer cancellation, tween teardown, hype bar reset, hint system clearing, graphics cleanup, and graceful handling of null optional objects

## [0.14.3] — 2026-04-09

### Security
- **Upgraded Vite 8.0.0 → 8.0.8** — Patched 3 HIGH severity vulnerabilities: path traversal in optimized deps `.map` handling (GHSA-4w7w-66w2-5vf9), `server.fs.deny` bypass via queries (GHSA-v2wj-q39q-566r), arbitrary file read via dev server WebSocket (GHSA-p9ff-h696-f583)
- **Hardened service worker response headers** — `hardenResponse` now injects `Referrer-Policy: no-referrer`, `Cross-Origin-Opener-Policy: same-origin`, `Permissions-Policy` (camera/mic/geo/payment denied), and `X-Frame-Options: DENY` on HTML responses. Cache version bumped to v8
- **4 new security header tests** — Validates Referrer-Policy, COOP, Permissions-Policy, and X-Frame-Options injection in `hardenResponse`

## [0.14.2] — 2026-04-09

### Added
- **Audio Engine deep-dive in README** — Portfolio-grade documentation for `src/audio.js`: synthesis architecture (`_tone`/`_noise` voice primitives), all 8 sound effects with frequency/waveform breakdowns, the 75 BPM lo-fi beat loop scheduling, memory management, and AudioContext resilience patterns. Turns the most technically impressive module from a one-liner into a proper showcase

## [0.14.1] — 2026-04-08

### Fixed
- **Race condition in score accumulation** — `calculateMatchScore` was mutating `this.score` directly despite its "pure calculation, no side effects" contract. During cascade chains (recursive `time.delayedCall`), if `endGame` fired mid-cascade (timer expiry or exit-to-menu), delayed callbacks could write to `this.score` after game-over, corrupting the final saved score. Extracted mutation into a new `addScore(points)` method that gates on `gameOver`/`isPaused` state and sanitizes through `sanitizeScore` before accumulating. `calculateMatchScore` is now truly pure — safe for replays, predictions, and testing

## [0.14.0] — 2026-04-08

### Added
- **Hint system** — After 4 seconds of inactivity, the game highlights a valid move with breathing glow rings around two swappable bubbles. A subtle connecting line shows the swap direction. Hints use color-matched outer glow + white inner ring with smooth sine-wave pulsing. Automatically clears on any interaction (tap, swipe), pauses with the game, and restarts after cascades, reshuffles, and failed swaps. Zero performance overhead when inactive.
- **New gameplay tip** — "Stuck? Wait a moment and the game will hint a valid move" added to the rotating tips pool

## [0.13.4] — 2026-04-07

### Added
- **26 new unit tests** for previously untested persistence and pure logic layers (241 → 267 total):
  - `SafeStorage` (8 tests): checksum round-trip, tamper detection, missing checksum rejection, missing key fallback, integer parsing, negative clamping, non-numeric fallback, checksum determinism
  - `CareerStats` (5 tests): default loading, single-game recording, best-of accumulation across games, sanitization of unknown keys / overflow / Infinity, rejection of arrays and primitives
  - `HallOfFame` (6 tests): zero-score rejection, descending rank sort, 10-entry cap with displacement, 1-indexed rank return, invalid mode sanitization, malformed date fallback
  - `mulberry32 PRNG` (3 tests): deterministic sequence from same seed, [0,1) output bounds, divergent sequences from different seeds
  - `getStreakTier` (4 tests): null below minimum, exact boundary matching, highest-tier selection between boundaries

## [0.13.3] — 2026-04-07

### Fixed
- **Achievement toasts killed by scene transition** — When multiple achievements unlocked in a single game (common for first-time players), toasts were scheduled on the dying GameScene at 500+i×800ms intervals but the scene transition fired at a fixed 1000ms, destroying all pending toasts. Only the first toast ever appeared, and even that was cut short (500ms visible vs 3100ms full animation). Achievement IDs are now passed to GameOverScene and toasts display after the score count-up animation, giving every unlock its full slide-in → hold → fade-out lifecycle

### Added
- **Regression test** for multi-achievement handoff — Validates that `Achievements.check()` returns all simultaneously-unlocked IDs as a serializable string array suitable for scene data transfer (242 total tests)

## [0.13.2] — 2026-04-07

### Added
- **28 new unit tests** covering three previously untested critical paths (213 → 241 total):
  - `safeJSONParse` — Prototype pollution guard (8 tests): `__proto__`, `constructor`, `prototype` key stripping, nested depth, arrays, primitives, invalid JSON throws
  - `sanitizeScore` — Score trust boundary (9 tests): valid passthrough, floor fractionals, clamp negatives, clamp above MAX_SCORE (1e8), reject non-number types, NaN, Infinity, boundary exactness
  - `sanitizeInt` — Bounded integer guard (7 tests): valid range, custom ceiling clamp, floor fractionals, negative clamp, non-numeric rejection, streak ceiling (1000), move ceiling (100000)
  - `DailyChallenge` streak continuity (4 tests): carry streak from yesterday, reset on skipped day, increment on carried-over day, zero-streak carry-over edge case
  - `DailyChallenge` robustness (3 tests): corrupted JSON recovery, stale date reset, zero-score record rejection

## [0.13.1] — 2026-04-06

### Security
- **Score input sanitization** — Added `sanitizeScore()` and `sanitizeInt()` boundary validators that reject non-finite, non-numeric, and out-of-range values at every score entry point. Prevents NaN/Infinity propagation and overflow corruption in localStorage persistence
- **DailyChallenge.record** — Score parameter now validated before comparison and storage (previously accepted raw untyped input)
- **CareerStats.record** — All `gameData` fields (score, pops, bestStreak, bestChain, fevers) sanitized BEFORE arithmetic operations, closing a corruption vector where non-numeric inputs could poison cumulative stats via `+=`
- **saveHighScore** — Replaced manual `Math.max(0, Math.floor())` with `sanitizeScore()` which adds `Number.isFinite` check — `Infinity` no longer bypasses the guard
- **Score accumulation cap** — `calculateMatchScore` now clamps `this.score` to `MAX_SCORE` (100M) on every addition, preventing overflow in unbounded Zen Mode sessions
- **shareScore hardening** — All destructured parameters validated and mode whitelist-checked before entering Web Share API / clipboard text

## [0.13.0] — 2026-04-06

### Added
- **Daily Challenge mode** — A seeded daily puzzle where every player gets the same board layout. Uses mulberry32 PRNG seeded with an FNV-1a hash of today's date for deterministic grid generation. Features daily best score tracking, play streak counter (consecutive days played), and daily-specific GameOver badge with "NEW DAILY BEST" / streak display
- **Daily Challenge button** on Title Screen with today's date, best score, and streak count
- **Daily mode in share card** — Share results include "Daily [date]" mode label
- **DAILY GRIND achievement** — Unlocks after playing 7 Daily Challenges (streak-based)
- **Daily tip** — Rotating gameplay tip about the Daily Challenge feature
- **11 unit tests** covering mulberry32 PRNG determinism/range/distribution, FNV-1a date hashing consistency, and DailyChallenge storage (load/record/streak/best tracking) — 202 → 213 total tests

## [0.12.4] — 2026-04-05

### Fixed
- **Hype bar tween accumulation** — During cascade chains, `triggerHypeBar` was called multiple times rapidly, stacking competing tweens on streak text, adlib text, and character graphics. Stale 1500ms fade-out timers from earlier calls would fire mid-display, causing visible jitter and text popping in/out. Now tracks and cancels previous tweens before creating new ones
- **Reshuffle deadlock guard** — `reshuffleGrid` now retries up to 10 times if `resolveInitialMatches` produces a board with zero valid moves. Previously a single shuffle+resolve could leave the player permanently stuck with no possible swaps

### Added
- **5 unit tests** covering reshuffle retry loop validation, resolve-can-deadlock proof, and hype bar tween tracking/cancellation patterns (197 → 202 total tests)

## [0.12.3] — 2026-04-05

### Added
- **Service worker test suite** — 27 new unit tests covering `hardenResponse` security header injection, CSP policy integrity (all 11 directives validated), asset manifest correctness (no duplicates, pinned CDN version), offline fallback response structure (503 for non-documents, restrictive CSP for HTML), and cache version pruning logic (170 → 197 total tests)

## [0.12.2] — 2026-04-04

### Changed
- **AudioEngine voice helpers** — Extracted `_tone()` and `_noise()` private methods that encapsulate the repetitive oscillator→gain→connect→schedule→stop boilerplate. Refactored 12 sound methods (`playSelect`, `playPop`, `playInvalid`, `playLand`, `playShuffle`, `playNice`, `playFire`, `playGodlike`, `playFeverActivate`, `bgKick`, `bgHihat`, `bgSnare`, `bgBass`, `playLegendary` bass drop + distortion layer) to use the new helpers
- **Net reduction of ~170 lines** in `audio.js` with zero behavioral changes — all 170 tests pass, all sounds identical
- `playNoiseBurst` preserved as thin wrapper for backward compatibility with `game.js` callers

## [0.12.1] — 2026-04-04

### Security
- **Prototype pollution guard** — All `JSON.parse` calls on localStorage data now use a reviver function that strips `__proto__`, `constructor`, and `prototype` keys, preventing property injection from tampered storage
- **SafeStorage checksum enforcement** — Values missing their companion `_c` checksum are now rejected (previously accepted as valid), closing a bypass where manually inserting a value without a checksum would skip integrity validation
- **Service worker response hardening** — All cached responses now include `X-Content-Type-Options: nosniff` and HTML responses get the full CSP policy injected, preventing MIME-type confusion and cache poisoning attacks
- **Service worker client claim** — Activate event now calls `self.clients.claim()` so security updates take effect immediately without requiring a page reload
- **Dependency fix** — Resolved high-severity picomatch vulnerability (method injection + ReDoS via extglob quantifiers) through `npm audit fix`
- **Cache version bump** — SW cache rotated to v7 to force re-cache with hardened headers

## [0.12.0] — 2026-04-03

### Added
- **Share Score** — Game over screen now features a "SHARE SCORE" button that generates a styled score card with final score, streak tier, chain count, and avg/move stats. Uses the Web Share API on mobile (native share sheet) with automatic clipboard fallback on desktop. Includes animated confirmation toast ("COPIED TO CLIPBOARD" / "SHARED") with float-up fade-out
- **Share icon** — New procedural `Icons.share()` (upward arrow + tray) matching the existing icon system, no external assets
- **4 unit tests** covering share text generation: timed/zen modes, streak tier resolution, zero-move edge case, LEGENDARY tier at 12+ streak (166 → 170 tests)

## [0.11.1] — 2026-04-03

### Fixed
- **Power-up swap streak/fever exploit** — Swapping a power-up bubble into a position with no color matches no longer falls through to the "successful match" code path. Previously this inflated streak count, pumped the fever meter for free (`streak × 3` hype per swap), triggered an empty cascade cycle, and the power-up never actually activated. Now all no-match swaps correctly reverse and reset streak regardless of power-up state

### Added
- **4 regression tests** covering the no-match power-up swap bug: streak inflation guard, fever meter free-gain prevention, condition logic verification, and repeated swap farming protection (162 → 166 tests)

## [0.11.0] — 2026-04-03

### Added
- **Fever Mode** — A vertical hype meter on the left edge of the game area fills with every match (proportional to bubbles popped × streak multiplier). When the meter hits 100%, FEVER activates: **2X score multiplier** for 8 seconds, with a rising siren SFX (`playFeverActivate`), screen-border double-glow, countdown timer, and "FEVER!" announcement with spring animation. Meter color ramps from cool (dim) → yellow → orange → red as it fills, with glow pulses near capacity
- **Fever achievement** — "FEVER PITCH" badge (🔥 `#ff2222`) unlocks on first fever activation, bringing total achievements to 10
- **Career stat: totalFevers** — New schema field tracks lifetime fever activations across sessions, displayed in the Stats scene grid
- **Gameplay tip** — "Fill the Fever meter with matches — 2X score for 8 seconds when it peaks" added to rotating tips
- **Score popup enhancement** — During fever, score popups show 🔥 suffix for visual confirmation of active multiplier

### Changed
- **Scoring formula** — `calculateMatchScore` now applies a `feverBonus` (2x when active, 1x otherwise) on top of existing streak/size/powerUp multipliers
- **Stats scene** — Grid expanded from 6 to 8 cells: added FEVERS and AVG POPS cards

## [0.10.2] — 2026-04-02

### Added
- **32 new unit tests** covering 5 previously untested critical paths: `textStyle` factory (4 tests), `saveHighScore` game-over path (6 tests), `toggleMuteAndSave` audio persistence (3 tests), `Achievements` badge system (9 tests including load/check/count/idempotency/type-injection), cascade chain level resolution (8 tests). Total: 130 → 162 tests, all passing

## [0.10.1] — 2026-04-02

### Changed
- **Extracted `textStyle()` factory** — Replaces 72 inline `fontFamily: UI_FONT` style objects with a concise builder function, making text styles a single-point edit and reducing visual clutter across all scenes
- **Extracted `saveHighScore(score)`** — Centralizes the duplicated clamp-floor-stringify-compare pattern from game-over and pause-exit into one utility, preventing subtle divergence bugs
- **Extracted `toggleMuteAndSave()`** — Unifies the mute toggle + SafeStorage persist pattern used by TitleScene and GameScene pause menu
- **ResultScene stat cells** — Replaced 4 near-identical `add.text()` blocks with a `statCell()` local helper, cutting 12 lines of repetition to 4

## [0.10.0] — 2026-04-01

### Added
- **Cascade Chain Announcer** — When a single move triggers gravity-driven chain reactions, escalating center-screen announcements appear: DOUBLE CHAIN → TRIPLE → MEGA → ULTRA → GODLIKE, with spring-scale entrance animations, color-coded text, and star particle bursts for chains ≥3x
- **bestChain career stat** — CareerStats now tracks highest cascade chain across sessions, displayed in Career Stats scene and Game Over screen. Schema-validated with sanitization, backwards-compatible with existing save data
- **CHAIN GANG achievement** — New unlockable badge for triggering a 4x cascade chain (cyan `#00e5ff` themed)
- **Expanded Career Stats grid** — StatsScene now shows 6 stat cells (3×2 grid): Games Played, Total Pops, Best Score, Best Streak, Best Chain, Avg Score
- **Chain stat in Game Over** — Game Over scene now shows 4 stats: Moves, Streak, Chain, Avg/Move
- 2 new CareerStats unit tests: chain tracking and backwards compatibility

## [0.9.0] — 2026-04-01

### Added
- **Achievements System** — 8 unlockable badges driven by CareerStats milestones: First Blood, Combo Kid, Flame On, Demon Time, Transcendent, Pop Star, Veteran, High Roller
- **AchievementsScene** — Badge wall with 2-column grid layout, progress bar, glow-pulsing unlocked badges, lock icons for undiscovered ones, and color-coded tier borders
- **Achievement toast notifications** — Slide-in toast appears during gameplay when a badge unlocks, with Back.easeOut entrance and delayed fade-out
- **Badge and Lock icons** — New procedural icons added to the icon system: hexagonal badge shape and padlock for locked states
- Achievements button on TitleScene showing unlock progress (always visible, unlike stats/HoF which require play history)
- Achievement check integrated into `endGame()` — runs after CareerStats.record() so milestones are detected immediately

## [0.8.5] — 2026-04-01

### Fixed
- Fixed remaining race condition in `bgLoop()` where AudioContext suspension mid-playback (iOS phone calls, Bluetooth disconnect, mobile tab backgrounding) caused the beat loop to schedule into a dead context with no recovery path
- Added `statechange` listener on AudioContext to automatically recover the background beat when the context transitions back to `'running'` after interruption
- `bgLoop()` now gates on `_isReady()` and parks itself via `_pendingBgBeat` instead of silently scheduling into a suspended context

## [0.8.4] — 2026-03-31

### Changed
- Rewrote README to portfolio-grade documentation: added scene reference table, public API table, line-count annotated architecture tree, and tech stack matrix
- Updated test count from 128 to 129 (actual `it()` count)
- Restructured features, security, and architecture sections for scannability — tables over bullet walls
- Added `npm run dev` as primary run instruction alongside `npx serve` fallback
- Added License section

## [0.8.3] — 2026-03-31

### Changed
- Extracted `getStreakTier(value)` utility to replace 7 scattered `STREAK_LEVELS.filter(...).pop()` lookups across GameScene, GameOverScene, HallOfFameScene, StatsScene, ScanScene, and score popup rendering — single source of truth for tier resolution
- Extracted `initAudioWithPrefs()` utility to centralize the audio init → resume → restore-mute-preference sequence duplicated across TitleScene, GameScene, and the sound toggle handler
- `getStreakTier` uses a reverse-scan loop instead of filter/pop for O(1) best-case vs O(n) allocation — minor but measurable in hot paths like `updateStreakUI` called every match

## [0.8.2] — 2026-03-30

### Changed
- Added JSDoc documentation to all public APIs in `SafeStorage` (init.js), `PowerUpSystem`, `PowerUpRenderer` (powerups.js), and `Icons` (icons.js) — every exported function now has typed parameters, return values, and behavioral notes
- Added class-level JSDoc to `Icons`, `PowerUpSystem`, and `PowerUpRenderer` explaining their architectural role
- Restructured README test section from wall-of-text to scannable table format organized by module
- Added Architecture section to README with annotated file tree showing load-order dependencies
- Updated Tech Stack to reflect JSDoc coverage

## [0.8.1] — 2026-03-30

### Fixed
- Race condition in audio playback initiation — `AudioContext.resume()` is async but was called synchronously, causing `startBgBeat()` and SFX to fire into a still-suspended context on mobile browsers
- Serialized resume with promise tracking (`_resumePromise`) to prevent overlapping resume calls from multiple scene handlers
- Added `_pendingBgBeat` deferred start so the background beat reliably begins after the context is confirmed running
- All SFX methods (`playSelect`, `playPop`, `playStreakHit`, `playInvalid`, `playLand`, `playShuffle`) now gate on `_isReady()` (context state === 'running') instead of just `initialized`, preventing silent scheduling failures
- `stopBgBeat()` clears `_pendingBgBeat` to prevent a deferred beat from starting after game ends

## [0.8.0] — 2026-03-29

### Added
- **Hall of Fame** — Top 10 ranked leaderboard scene with per-game history. Entries track score, best streak, game mode, and date
- Gold (👑), silver (⚔️), and bronze (🔥) medal styling for top 3 entries with distinct border accents
- New entries highlighted with animated green glow pulse and emphasized border
- Each entry displays streak tier label (NICE/FIRE/GODLIKE/LEGENDARY) when applicable
- Hall of Fame button on Game Over screen with your placement rank, and on Title screen with top score preview
- Rank badge on Game Over card — shows Hall of Fame placement (#1–#10) with tier-appropriate styling
- `HallOfFame` data object with schema-validated SafeStorage persistence — score clamped to 1e8, streak to 1000, mode whitelist (timed/zen), date regex validation
- 9 unit tests covering ranked insertion, score sorting, 10-entry cap, rank calculation, zero-score rejection, type injection sanitization, overflow clamping, and mode whitelist enforcement

## [0.7.2] — 2026-03-29

### Fixed
- Cascade cycle (drop → refill → re-match) no longer runs during pause — `this.time.paused` now freezes all `delayedCall` and `addEvent` timers alongside tweens and the countdown timer
- Tip rotation and ambient particle spawning also correctly freeze while paused
- `cleanupPause()` (restart/exit) now restores the scene clock so subsequent scenes aren't stuck with a frozen timer
- Added 4 tests covering pause/resume scene clock behavior

## [0.7.1] — 2026-03-28

### Security
- Hardened `CareerStats.load()` with schema-validated deserialization — only whitelisted keys (`gamesPlayed`, `totalScore`, `totalPops`, `bestStreak`, `bestScore`) pass through, all others are stripped
- Added `_sanitize()` method that enforces type checking (rejects non-numeric values), non-negative clamping, and upper-bound limits per field to prevent type confusion, property injection, and integer overflow
- `record()` now re-sanitizes after arithmetic to prevent accumulated values from exceeding bounds
- Added 7 security-focused tests: property injection, string/array type confusion, negative clamping, overflow capping, NaN/null rejection, array payload defense, and post-arithmetic bound enforcement

## [0.7.0] — 2026-03-28

### Added
- Streak Tier Progress Bar — horizontal progress indicator between hype bar and game grid, visually tracking combo progress toward the next tier (3x NICE → 5x FIRE → 8x GODLIKE → 12x LEGENDARY)
- Tier markers with color-coded notches (green/gold/red/purple) and labeled positions (3x, 5x, 8x, 12x)
- Fill bar animates with tier-appropriate color as streak grows, resets smoothly on failed swaps
- Glow pulse effect fires on tier threshold hits — expanded fill with fade-out animation
- Escalating camera shake on high streaks: 5x (subtle), 8x (medium), 12x (intense) — adds visceral impact to big combos

## [0.6.2] — 2026-03-27

### Changed
- Extracted `drawCard()` utility — eliminates 15+ duplicated `fillRoundedRect`/`strokeRoundedRect` card-drawing blocks across all scenes (StatsScene, ScanScene, GameOverScene, TipsScene, GameScene, TutorialScene)
- Extracted `drawSceneHeader()` utility — unifies scene title rendering across TipsScene, StatsScene, and ScanScene
- Replaced TipsScene hand-rolled back button with `createButton()` for consistent hover behavior
- Refactored `_drawSoundBtnBg` and pause button to use `drawCard()` internally

## [0.6.1] — 2026-03-27

### Security
- Eliminated last `unsafe-inline` CSP directive — service worker offline fallback page now uses pre-cached external `src/offline.css` instead of inline `<style>` tags
- Tightened `OFFLINE_CSP` from `style-src 'unsafe-inline'` to `style-src 'self'` — the entire app now has zero `unsafe-inline` across all code paths (main page, SW responses, and offline fallback)
- Bumped SW cache version to `whatspoppin-v6` to ensure existing installs pick up the new `offline.css` asset

## [0.6.0] — 2026-03-26

### Added
- Performance Scan scene — deep player evaluation accessible from Career Stats. Calculates skill bracket (Rookie/Player/Baller/Elite/Goated/Mythic) based on average score, displays animated progress bars for avg score, points-per-pop efficiency, and streak peak, then generates 3 progressive challenges tailored to the player's current stats (next bracket target, streak tier unlock, efficiency improvement, consistency proof)
- Scan icon added to procedural Icons system — radar crosshair in cyan (`#00e5ff`)
- ScanScene registered in Phaser config and navigable from StatsScene via "PERFORMANCE SCAN" button

## [0.5.1] — 2026-03-26

### Fixed
- Audio timer leak — `stopBgBeat()` now clears the pending `setTimeout`, preventing orphaned `bgLoop()` callbacks on rapid start/stop cycles (game restart, pause toggle)
- Audio memory leak — `bgNodes` array cleared each bar to prevent unbounded accumulation of stopped `AudioNode` references during long Zen mode sessions (~13K dead refs per 30 min)
- Redundant grid scan — `resolveInitialMatches()` was calling `findAllMatches()` twice per loop iteration; now caches the result and re-scans only after mutations

## [0.5.0] — 2026-03-24

### Added
- Sound toggle system — mute/unmute audio from the title screen (top-right speaker icon) or the in-game pause menu
- Persistent mute preference — sound state saved via SafeStorage and restored across sessions and scene transitions
- Speaker and muted-speaker icons added to procedural Icons system (no external assets)
- AudioEngine `setMuted()` / `toggleMute()` methods with smooth gain ramping (no clicks or pops)
- Pause menu now includes a SOUND: ON/OFF toggle button between the tip and resume button
- Pause card height expanded to accommodate sound toggle without cramping other controls

## [0.4.1] — 2026-03-24

### Fixed
- Cascade race condition — `startCascadeCycle()` delayed timers now bail out when `gameOver` is true, preventing score/stat mutation after the game has ended
- `processMatches()` guarded against `gameOver` to stop match processing on a dead game
- Timer event explicitly cancelled in `endGame()` to prevent ghost ticks
- GameOverScene now shows "GAME OVER" in Zen mode instead of hardcoded "TIME'S UP"
- "Play Again" button now replays the correct mode (was hardcoded to timed)
- Exiting via pause menu now saves career stats and high score, fixing data loss for Zen mode players who quit mid-session

## [0.4.0] — 2026-03-23

### Added
- Career Stats system — persistent cross-session stat tracking (games played, total score, total pops, best score, best streak) using checksummed SafeStorage
- Stats Scene — dedicated dashboard with 2×2 stat grid, lifetime score bar, per-game averages, and highest streak tier with character display
- Career Stats button on title screen (appears after first game) showing games played and total pops
- Session pop tracking in GameScene — accumulates pops across all matches and power-up activations
- Career data passed to GameOverScene for future integration (new records, career totals)

## [0.3.5] — 2026-03-23

### Added
- 26 new unit tests covering two previously untested modules: SafeStorage and CareerStats
- SafeStorage tests: checksum tamper detection, integer parsing edge cases (negative, NaN, Infinity), fallback behavior, legacy data without checksums, value coercion
- CareerStats tests: cross-session accumulation (score, pops, streak), record flag accuracy, corrupted JSON recovery, partial data forward compatibility, zero-score games, persistence across load/record cycles
- processMatches totalPops accumulation tests for cascade simulation

## [0.3.4] — 2026-03-22

### Changed
- Decomposed `processMatches()` (137-line god method) into three focused methods: `calculateMatchScore()` for pure scoring logic, `applyMatchFeedback()` for sensory feedback (sound, shake, flash, popup, hype bar), and `startCascadeCycle()` for the recursive drop → refill → re-check loop
- `processMatches()` now reads as a clean orchestrator — each responsibility is independently readable and modifiable
- No behavioral changes — all 82 tests pass unchanged

## [0.3.3] — 2026-03-21

### Security
- Extracted inline `<style>` to external `src/styles.css` — removes last `'unsafe-inline'` from CSP (`style-src 'self'`), closing CSS injection vector
- Offline fallback page now uses a minimal `default-src 'none'` CSP scoped to its own synthesized response, preventing privilege escalation from the relaxed inline style allowance
- Added `manifest.json` and `src/styles.css` to service worker cache — PWA manifest now works offline
- Bumped service worker cache to `whatspoppin-v5` to invalidate stale caches

## [0.3.2] — 2026-03-20

### Changed
- Extracted unified `createButton()` factory replacing 3 duplicated button methods across TitleScene, GameOverScene, and GameScene — single source of truth for button rendering, hover states, and hit zones
- Extracted `drawDarkGridBg()` utility replacing duplicated dark grid background drawing in TitleScene and GameScene
- Extracted `UI_FONT` constant replacing 40+ hardcoded `'"Segoe UI", system-ui, sans-serif'` strings — font changes are now a one-liner
- Net reduction of ~30 lines while improving maintainability

## [0.3.1] — 2026-03-18

### Security
- Fixed CSP gap in service worker: offline fallback responses now carry full `Content-Security-Policy` and `X-Content-Type-Options: nosniff` headers — previously had zero CSP protection
- Added missing CSP directives `base-uri 'self'`, `form-action 'self'`, and `frame-ancestors 'none'` to both `index.html` meta tag and SW synthesized responses — closes base-tag injection, form hijack, and clickjacking vectors
- Bumped service worker cache to `whatspoppin-v4` to invalidate stale caches
- Offline fallback page now renders a styled, branded page instead of raw unstyled HTML

## [0.3.0] — 2026-03-18

### Security
- Removed `'unsafe-inline'` from CSP `script-src` — inline scripts extracted to `src/init.js`, closing primary XSS vector
- Added `Permissions-Policy` header disabling camera, microphone, geolocation, payment, USB, and sensor APIs
- Added `Referrer-Policy: no-referrer` to prevent information leakage to third-party CDN
- Wrapped all localStorage operations in `SafeStorage` with try-catch — prevents crashes in private browsing or when storage is disabled/full
- Added FNV-1a checksum validation on stored values (high score, played flag) — detects casual localStorage tampering
- Hardened service worker fetch: validates response origins before caching, returns graceful offline fallback on network failure instead of unhandled rejection
- Bumped service worker cache to `whatspoppin-v3` to invalidate stale caches
- Scoped service worker registration to `'/'`

## [0.2.3] — 2026-03-17

### Added
- 20 new tests for critical untested paths: deadlock detection (`hasPossibleMoves`), advanced match patterns (cross-shaped, parallel, boundary, full-board, sub-minimum), gravity edge cases (alternating gaps, empty columns, multi-gap row data), BOMB/LINE edge positions (middle-edge clipping, sparse rows/columns), and scoring boundary conditions
- Total test count: 82 (up from 62)

## [0.2.2] — 2026-03-17

### Added
- 28 new tests covering untested critical paths: match-finding algorithm (horizontal, vertical, L-shaped grouping, null gaps, long runs), adjacency validation (horizontal, vertical, diagonal, same-cell, distance-2), grid swap primitive (data consistency, double-swap idempotency, null handling), streak tier resolution (all thresholds and between-tier behavior), adlib tier selection (tier boundaries and edge case), and gravity/drop simulation (gap filling, multi-drop stacking, full-column no-op)
- Total test count: 62 (up from 34)

## [0.2.1] — 2026-03-17

### Added
- 34 unit tests with Vitest covering critical game logic: power-up analysis, L/T shape detection, area-of-effect cell calculations, scoring formula, edge cases (grid corners, null cells, unknown types), and game constant integrity
- `npm test` now runs the test suite (was previously a no-op)

## [0.2.0] — 2026-03-17

### Security
- Added Subresource Integrity (SRI) hash for CDN-loaded Phaser script — prevents supply chain attacks
- Added Content-Security-Policy meta tag restricting script/style/connect sources
- Hardened localStorage reads with explicit radix and NaN guards on `parseInt`
- Sanitized score writes to prevent storing non-numeric values

### Fixed
- Service worker now caches the actual CDN URL for Phaser instead of a non-existent `node_modules/` path — offline play actually works now
- Bumped service worker cache version to `whatspoppin-v2` to invalidate stale caches

## [0.1.1] — 2026-03-17

### Added
- Lifetime stats scene with persistent progress tracking

## [0.1.0] — 2026-03-16

### Added
- Initial release — bubble pop game with cultural sauce
- Core match-3 gameplay, power-ups, streak system
- 4 procedurally drawn characters (Kira, Blaze, Ronin, Empress)
- Synthesized audio engine (Web Audio API)
- Timed and Zen game modes
- Interactive tutorial
- PWA support with service worker

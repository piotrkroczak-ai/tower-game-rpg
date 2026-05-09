# CHANGELOG.md — Development history

> One entry per feature batch or bug fix session.
> Format: version tag, date, what changed and in which files.

---

## [v0.1] — Phase 1 foundations
**Date:** early sessions

- Initial project scaffolding: `game/index.html`, `game/game.js`
- Random path generation: `core/pathfinder.js`
- Base enemy movement along waypoints: `entities/enemy.js`
- Base tower placement and projectile firing: `entities/tower.js`, `entities/projectile.js`
- Economy (gold, score, lives): `core/economy.js`
- Wave spawning (start button): `core/wave.js`
- 20×15 grid, HUD with gold/score/lives/wave number

---

## [v0.2] — Phase 2 content
**Date:** early sessions

- 4 enemy types: Basic, Fast, Tank, Boss
- 7 tower types: Basic, Sniper, Slow, Splash, Electric Arc, Shield, Gold Mine
- Tower upgrades Lv1→5 (cost doubles each level), tower HP + repair
- 3 difficulty modes: Easy, Normal, Hard
- Shield tower: protects 8 adjacent cells, 30s recharge
- Gold Mine: generates gold while enemies are present
- Pause (Space), speed ×2 (F), keyboard shortcuts 1–7

---

## [v0.3] — Phase 2B early mechanics
**Date:** mid sessions

### 2B-1 Sell tower
- Tower tracks `totalInvested`; sell button refunds 50%
- Files: `game.js`, `entities/tower.js`

### 2B-2 Move tower
- "Move" button picks up tower, charges 35% `totalInvested` on re-placement
- Escape cancels and returns tower to original position
- Files: `game.js`

### 2B-3 Gold mine limit
- Max 5 mines until wave 10; +1 every 3 waves after (cap 10)
- Files: `game.js`, `core/economy.js`

### 2B-4 Path traps
- 3 trap types: Spike (35 dmg), Web (−70% speed 5s), Bomb (70 AOE)
- 15g each, placed on path cells, triggered once then vanish; cleared at wave end
- Files: `entities/trap.js`, `game.js`, `index.html`

---

## [v0.4] — Phase 2B characters and powers
**Date:** recent sessions

### 2B-5 Special characters
- Character selection screen; 8 regular + 2 unlockable (Angel, Lich)
- XP from kills, character levels 1–10 with XP bar
- Per-character stat bonuses applied at game start
- Files: `core/characters.js`, `game.js`, `index.html`

### 2B-6c Character powers
- One unique power per character (cooldown / wave-trigger / ultimate)
- Power button in HUD with cooldown/charge display
- Per-power level upgrades: Lv2 = 10,000g, Lv3 = 20,000g; effect ×1 / ×1.5 / ×2
- Hover tooltips on power slots, equipment slots, inventory slots
- Files: `core/equipment.js`, `game.js`, `index.html`

### Styled confirm dialog
- Replaced all `window.confirm()` with in-game dark-themed dialog (`#confirm-dialog`)
- Functions: `gameConfirm()`, `_confirmOk()`, `_confirmCancel()`
- Files: `game.js`, `index.html`

### Credits footer
- "Made by Piotr Kroczak using Claude Sonnet 4.6 on VS Code"
- GitHub: https://github.com/piotrkroczak-ai
- Files: `index.html`

---

## [v0.5] — Phase 2B big feature batch
**Date:** 2026-05-07 / 2026-05-08

### 2B-6b Freezer enemy + wave scaling
- New enemy type `freezer`: from wave 5, freezes nearest tower for 2s (tower stops firing)
- Ice overlay + ❄ icon on frozen towers; pulsing cyan ring on freezer
- Wave scaling: baseEnemies 8→12, perWave 2→4, spawnInterval 1.1→0.9s
- Files: `entities/enemy.js`, `entities/tower.js`, `core/wave.js`, `game.js`

### 2B-9 Tower extended levels (6-100)
- Global kill counter `gameKills` incremented on each enemy death
- Unlock at 100 kills; each extended level requires 2× kills and 2× gold
- Each level: +20% dmg/fireRate, +5% range, +10% splashRadius, +12% maxHp
- Repair cost from Lv6+ = 60% `totalInvested`; tower turns gold color
- Files: `entities/tower.js`, `game.js`, `index.html`

### 2B-10 Village system
- One village placed at game start (≥3 cells from enemy path, fallback ≥2)
- "Build Path" mode: 400g/dirt block; BFS from village to enemy route junction
- Village connected as soon as dirt path reaches an enemy path cell
- Spawns 1 basic unit every 5s + 1 robust unit every 30s when connected
- Units walk dirt path to junction then chase nearest enemy
- Village upgrades Lv1–5: 500/1k/2k/4k/8k gold, unlocked at waves 10/20/30/40/50
- Each upgrade: random stat boost (HP / defense / spawnSpeed / attack)
- Each upgrade opens 1 equipment purchase slot (20,000g)
- Files: `entities/village.js` (new), `entities/village_unit.js` (new), `game.js`, `index.html`

---

## [v0.5.1] — Bug fixes and guards
**Date:** 2026-05-08

- `canBuildAt()` now blocks building on the village cell
- `goldmine.getStatsString()` no longer crashes at level > 5 (clamps index)
- Village placement fallback: try ≥3 cells first, then ≥2 if no room
- Dirt path cost raised from 200g → 400g per block
- Village spawns units on connection with no level requirement (removed Lv1 gate)
- Files: `game.js`, `entities/tower.js`, `entities/village.js`

---

## [v0.6] — Phase 2B enemy superpowers (2B-6)
**Date:** 2026-05-08

- **Armored** (A, gray, wave 3+): absorbs first hit entirely; silver ring disappears on break
- **Berserker** (B, dark red, wave 4+): speed ×2 when HP drops below 40%; pulsing red glow
- **Regen** (R, teal, wave 6+): regenerates +5 HP/s; slow green pulse ring
- **Boss aura** (existing boss): gold pulsing ring; enemies within 130px take 20% less damage
- Spawn probabilities rebalanced to slot in new types from their respective unlock waves
- Files: `entities/enemy.js`, `core/wave.js`, `game.js`

---

## [v0.8] — Phase 2B player profile (2B-8)
**Date:** 2026-05-08

### 2B-8 Player profile (localStorage)
- **Single save key** `td_save` stores all profiles as one JSON blob — no scattered keys
- **Up to 5 named profiles**: create (dialog), switch (dropdown), delete (confirm)
- **Saved per profile**: inventory + equipped items, character unlocks (Angel/Lich), ultimate unlocks per character, profile XP, last selected character
- **Auto-save** on every equip/unequip/sell, on character select, on ultimate unlock reaching wave 100
- **Migration**: on first run, old pre-2B-8 localStorage keys imported into "Player 1" automatically
- **Profile bar** in character-select overlay: dropdown, "+ New" button, 🗑 delete button, level + XP badge
- Files: `core/profile.js` (new), `core/characters.js`, `core/equipment.js`, `game.js`, `index.html`

---

## [v0.7] — Phase 2B equipment system (2B-7b)
**Date:** 2026-05-08

### 2B-7b Equipment items & effects
- **18 items, 3 sets** (Iron Guard, Arcane, Fortune) — 6 items each, one per equip slot
- **Boss drops**: every 5th wave boss drops a random item into inventory (inventory full → +200g instead)
- **Item effects** (runtime): self-repair HP/s, damage reduction, kill/gold-mine reward multipliers, repair cost reduction, sell value bonus
- **Item effects** (new towers): HP/damage/range % bonuses applied to towers built while items are equipped
- **Sell button** in tooltip for both inventory and equipped slots — 200g per item via confirm dialog
- **6-piece set bonuses**: Iron Guard (+20% HP + 3 HP/s), Arcane (+25% dmg +15% range), Fortune (+25% kills + 1 free tower/wave)
- **Set-bonus banner** shown in character panel when a full set is worn
- Village equipment purchase now gives real random items (replaces "Village Relic" placeholder)
- Files: `core/equipment.js`, `game.js`, `index.html`

---

## [v0.9] — Main menu, save system, keyboard shortcuts
**Date:** 2026-05-08

### Main menu
- Full-screen menu overlay shown at game launch (before character select)
- Buttons: New Game, Tutorial Mode, load any saved game, Settings, Keyboard Shortcuts
- Settings subsection: difficulty picker synced with in-game bar
- Keyboard shortcut popup: full reference table
- "☰ Menu" and "💾 Save" buttons added to in-game controls bar
- Files: `game.js`, `index.html`

### Mid-game save system
- 2 rolling auto-saves per profile (`auto0` / `auto1`), triggered at wave end
- 5 manual save slots per profile (`manual0`–`manual4`), save/load between waves only
- Saves: wave, gold, lives, score, difficulty, character, XP, kills, waypoints, all tower states, village (position/level/unitStats/dirtCells), power levels
- Village dirt path cells are saved and restored (connection rebuilt on load)
- Files: `core/profile.js`, `game.js`

### Keyboard shortcut remapping
- `R` = Repair all destroyed towers (was: show character select)
- `P` = Pause toggle (Space still works too)
- `U` = Upgrade all towers (+1 level)
- `T` = Max-upgrade selected tower (Lv5)
- `Del` = Sell selected tower
- `Tab` = Cycle through placed towers
- `V` = Select / deselect village
- `Shift+1/2/3` = Activate cooldown / wave / ultimate power
- Tower selection keys `1–7` preserved
- Files: `game.js`, `index.html`

### Tutorial mode
- Accessible from main menu: "📖 Tutorial Mode"
- 50,000 starting gold bonus
- Tower damage disabled (towers indestructible)
- Message shown at game start
- Files: `game.js`

---

## [v1.0] — Phase 2D UX improvements and simplification
**Date:** 2026-05-08

### Left build sidebar
- Tower selection (7 buttons) + trap buttons (3 icon-only) moved into a vertical left sidebar adjacent to the canvas
- `#game-area` now: `[build-sidebar 78px] | [canvas] | [char-panel]`
- Trap cost shown dynamically in hover tooltip; "Traps (path only · Xg):" text label removed
- Old `#tower-panel` and `#trap-panel` (bottom row) removed from DOM and CSS
- Files: `index.html`, `game.js`

### Main menu credits popup
- "★ Credits" button in main menu opens a popup
- Content: "Vibe Coded with fun and love by Piotr Kroczak on Claude Sonnet 4.6 · VS Code"
- GitHub link included
- Files: `index.html`, `game.js`

### Main menu close button
- "↩ Continue Game" button shown on the main menu when a game is active
- Hidden at first launch (no game to return to)
- Files: `index.html`, `game.js`

### Settings restructured
- `Settings > Game Difficulty` — Easy/Normal/Hard buttons (no longer auto-restarts game; applies on next New Game)
- `Settings > Display` — three on/off toggle buttons: Tips, XP Bar, Diff. Label
- Display prefs persisted to `localStorage` key `td_display_prefs`
- Difficulty bar at top of page removed; current difficulty shown in HUD as "Diff: Easy"
- Files: `index.html`, `game.js`

### Tips block
- Tips text ("Click a tower · R=repair · U=upgrade…") moved from tower-info empty state to a toggleable `#tips-block` above the credits footer
- Toggleable via Settings > Display > Tips: ON/OFF
- Files: `index.html`, `game.js`

---

## 📦 Exports

| File | Version | Date | Size |
|------|---------|------|------|
| `External_player_files/game_bundle.html` | latest | auto | ~229.7 Ko |
| `External_player_files/Game Generation Files/Tower_RPG_v2.html` | v0.5.1 | 2026-05-08 | 170.7 Ko |

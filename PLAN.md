# PLAN.md — Tower Defense Roadmap

---

## 🗺️ Vision

2D Tower Defense for desktop, vanilla JS + HTML5 Canvas.
Development by iterative phases, each phase = a playable version.

---

## ✅ Phase 1 — Playable foundations
> Goal: get something running in the browser

### Files to create
- [x] `game/index.html` — HTML structure, canvas, basic UI
- [x] `game/game.js` — main game loop (requestAnimationFrame)
- [x] `game/core/pathfinder.js` — random path generation on grid
- [x] `game/entities/enemy.js` — base Enemy class
- [x] `game/entities/tower.js` — base Tower class
- [x] `game/entities/projectile.js` — Projectile class (moves toward target)
- [x] `game/core/economy.js` — gold and score management
- [x] `game/core/wave.js` — simple wave spawning

### Phase 1 features
- 20×15 grid displayed on canvas
- Randomly generated path with visible waypoints
- Enemies follow the path
- Place towers by clicking empty cells
- Visible projectiles targeting enemies
- HUD: gold, score, lives, wave number
- "Start wave" button

---

## ✅ Phase 2 — Content and economy
> Each sub-feature in Phase 2+ is implemented one at a time, tested, then confirmed before the next.
> Goal: make the game strategic and varied

### Completed
- [x] 4 enemy types: Basic, Fast, Tank, Boss
- [x] 7 tower types: Basic, Sniper, Slow, Splash, Electric Arc, Shield, Gold Mine
- [x] Progressive waves with increasing difficulty
- [x] Tower upgrades levels 1→5 (cost doubles each level)
- [x] Tower HP — enemies attack towers, repair costs gold
- [x] 3 difficulty levels: Easy, Normal, Hard
- [x] Shield tower — protects 8 adjacent cells, 30s recharge
- [x] Gold Mine — generates gold when enemies are present
- [x] Pause (Space), speed ×2 (F), keyboard shortcuts 1–7

---

---

## 🔧 Phase 2B — Gameplay mechanics (one feature per session)

### 2B-1 ✅ Sell tower
- [x] Tower tracks `totalInvested` (build cost + upgrade costs)
- [x] "Sell" button in tower info panel → refunds 50% of `totalInvested`

### 2B-2 ✅ Move tower
- [x] "Move" button picks up a tower, charges 35% of `totalInvested` on re-placement
- [x] Escape key cancels and returns tower to original position

### 2B-3 ✅ Gold mine limit
- [x] Max 5 gold mines until wave 10
- [x] +1 gold mine allowed every 3 waves after wave 10 (cap 10)
- [x] Show current count and limit in HUD

### 2B-4 ✅ Path traps
- [x] 3 trap types: Spike (35 dmg), Web (−70% speed 5s), Bomb (70 AOE)
- [x] Cost: 15 gold each, placed on path cells only
- [x] Trigger on first enemy contact, then vanish
- [x] All remaining traps cleared at end of wave
- [x] `entities/trap.js`

### 2B-5 ✅ Special characters (8 regular + 2 unlockable)
- [x] Character selection screen before game start (overlay)
- [x] XP from kills, character levels 1–10 with XP bar in HUD
- [x] 8 regular: Warrior, Engineer, Alchemist, Ranger, Pyromancer, Merchant, Saboteur, Oracle
- [x] 2 unlockable (rare roll at profile levels 50/60/70/80/90/100): Angel, Lich
- [x] Angel: Shield towers heal adjacent towers · Wave-end revival charges (floor(lvl/5))
- [x] Lich: 15% soul shard on kill (25 AOE)
- [x] Oracle: next wave preview + Boss +50g
- [x] `core/characters.js`

### 2B-6 ✅ Enemy superpowers
- [x] Armored Basic (A): absorbs first hit entirely; silver ring disappears on break — wave 3+
- [x] Berserker Fast (B): speed ×2 below 40% HP; pulsing red glow — wave 4+
- [x] Regenerating Tank (R): +5 HP/s; slow green pulse ring — wave 6+
- [x] Boss Aura: gold pulsing ring; allies within 130px take 20% less damage — always on boss
- [x] Spawn probabilities rebalanced across all 8 enemy types

### 2B-6b ✅ Freeze enemy + wave scaling
- [x] New enemy type "Freezer": from wave 5, freezes nearest tower for 2s — tower stops firing while frozen
- [x] Visual: frost/ice tint + ❄ icon on frozen towers; pulsing ring on freezer enemy
- [x] Increased enemy count per wave (baseEnemies 8→12, perWave 2→4, spawnInterval 1.1→0.9s)
- [x] `entities/enemy.js` — `freezer` type with `updateAttack()` returning freeze opts

### 2B-6c ✅ Character powers (one per character)
- [x] Each character has a unique power (cooldown, wave, or ultimate type) defined in `core/characters.js`
- [x] Power button in HUD; cooldown/wave/charge display
- [x] Per-power level upgrades: Lv2 = 10,000g, Lv3 = 20,000g; effect multiplier ×1 / ×1.5 / ×2
- [x] Hover tooltip on power slot showing effect, cost, current level
- [x] Styled in-game confirm dialog (dark theme, gold border) replacing all `window.confirm()` calls
- [x] Credits footer: made by Piotr Kroczak using Claude Sonnet 4.6 on VS Code + GitHub link

### 2B-7a ✅ Character panel UI
- [x] Character silhouette drawn per-character using Canvas geometric shapes
- [x] 6 equipment slots (Head, Chest, L.Hand, R.Hand, L.Foot, R.Foot) in CSS Grid around silhouette
- [x] 20-slot inventory chest with HTML5 drag-and-drop wiring
- [x] `core/equipment.js`

### 2B-7b ✅ Equipment items & effects
- [x] 18 items across 3 sets (Iron Guard / Arcane / Fortune), 6 items per set
- [x] Boss every 5 waves drops 1 random item into inventory
- [x] Item effects: tower HP/damage/range bonuses (new builds), self-repair, kill/gold mine multipliers, repair cost reduction, sell bonus
- [x] Sell items for 200g via tooltip button (equipped or inventory)
- [x] 6-piece set bonus: Iron Guard (+20% HP, 3 HP/s), Arcane (+25% dmg, +15% range), Fortune (+25% kills, 1 free tower/wave)
- [x] Set-bonus banner in character panel
- [x] Village equipment purchase now gives real items from pool
- [x] `core/equipment.js`, `game.js`

### 2B-8 ✅ Player profile (localStorage)
- [x] Single `td_save` key stores all profiles as one JSON blob
- [x] Up to 5 named profiles — create, switch (dropdown), delete (with confirm)
- [x] Saves: inventory, equipped items, character unlocks, ultimate unlocks, profileXp, lastChar
- [x] Auto-save on: equip/unequip/sell, character select, ultimate unlock
- [x] Migration: pre-2B-8 localStorage keys auto-imported into "Player 1" on first run
- [x] Profile bar in character-select overlay: name dropdown, "+ New", "🗑 Delete", level badge
- [x] `core/profile.js`

### 2B-9 ✅ Tower extended levels (6-100)
- [x] Unlock condition: 100 global kills (counter increments on every kill across all towers)
- [x] Level cap raised from 5 → 100; each level: 2× more kills and 2× more gold than previous
- [x] Each extended level: +20% damage/fireRate, +5% range, +10% splashRadius, +12% maxHp; gold color
- [x] From level 6+: repair cost = 60% of totalInvested
- [x] `entities/tower.js` — `upgrade()`, `killsRequired(level)`, `repairCost()` extended
- [x] HUD indicator: purple upgrade button with kill progress bar on selected tower

### 2B-10 ✅ Village & defensive units

#### 2B-10a ✅ Village spawn & dirt path
- [x] One village placed on map at game start: ≥3 cells from any path cell (fallback ≥2)
- [x] Visual: two houses with roofs drawn on canvas; green border when connected
- [x] New interaction mode "Build Path": costs 400g per dirt-path block placed
- [x] Dirt path rendered in brown/dark-brown distinct from enemy route
- [x] Village connected as soon as contiguous dirt path reaches an enemy path cell; spawns units immediately

#### 2B-10b ✅ Defensive units
- [x] When connected: spawns 1 basic unit every 5s, 1 robust unit every 30s (no level requirement)
- [x] Units walk dirt path to junction, then actively chase nearest enemy on enemy route
- [x] Units have HP, attack, defense, speed; die when HP = 0
- [x] `entities/village_unit.js`

#### 2B-10c ✅ Village upgrades (Lv1-5)
- [x] Upgrade cost: 500g → 1,000 → 2,000 → 4,000 → 8,000g; wave unlock 10/20/30/40/50
- [x] Each upgrade randomly boosts one stat: HP / defense / spawn speed / attack damage
- [x] Each upgrade opens 1 equipment purchase slot (20,000g → adds item to inventory)
- [x] `entities/village.js`

---

## ✅ Phase 2C — Pre-polish QoL (2026-05-08)

### 2C-1 ✅ Main menu
- [x] Full-screen overlay at game launch: New Game, Tutorial, Load Game, Settings, Shortcuts
- [x] Settings panel: difficulty selector
- [x] Keyboard shortcut reference popup
- [x] "☰ Menu" + "💾 Save" buttons in in-game controls bar

### 2C-2 ✅ Mid-game save system
- [x] 2 rolling auto-saves per profile (triggered at wave end)
- [x] 5 manual save slots per profile (save/load between waves only)
- [x] Full state serialization: waypoints, towers, village (incl. dirt path), economy, powers
- [x] `core/profile.js` + `game.js`

### 2C-3 ✅ Keyboard shortcuts remap
- [x] R=repair all · U=upgrade all · T=max upgrade · Del=sell · Tab=cycle · V=village
- [x] P=pause (Space still works) · Shift+1/2/3=activate powers
- [x] 1–7 tower keys preserved

### 2C-4 ✅ Tutorial mode
- [x] 50,000 starting gold, tower damage disabled
- [x] Accessible from main menu "📖 Tutorial Mode" button

---

## 🖥 Phase 2D — UX improvements and simplification

> Goal: cleaner layout, discoverable shortcuts, toggleable UI chrome, proper credits

### 2D-1 ✅ Credits popup
- [x] "Credits" button in main menu opens a popup
- [x] Content: "Vibe Coded with fun and love by Piotr Kroczak" + tool stack + GitHub link

### 2D-2 ✅ Left sidebar for building (towers + traps)
- [x] Move tower selection panel from bottom row to a vertical left sidebar
- [x] `#game-area` layout: `[build-sidebar] | [canvas] | [char-panel]`
- [x] 7 tower buttons stacked vertically; trap buttons below them (3 icons, no text label)
- [x] Trap cost shown in hover tooltip (removes "Traps (path only · 15g):" label text)
- [x] Files: `index.html`

### 2D-3 ✅ Close button on the main menu
- [x] "↩ Continue Game" button on the main menu overlay
- [x] Visible only if a game is currently running (`economy && waveManager`)
- [x] Hidden on first launch (no active game to return to)
- [x] Files: `game.js`, `index.html`

### 2D-4 ✅ Tips block (toggleable)
- [x] Static help text removed from `#tower-info` empty state
- [x] `#tips-block` added just above the credits footer
- [x] Default content: "Click a tower · R=repair · U=upgrade · T=max · Del=sell · Tab=cycle..."
- [x] Shown by default; hideable via Settings > Display
- [x] Files: `index.html`, `game.js`

### 2D-5 ✅ Settings restructuring
- [x] `Settings > Game Difficulty` — difficulty buttons moved here (top bar removed)
- [x] `Settings > Display` — three on/off toggle buttons:
  - Tips: ON/OFF
  - XP Bar: ON/OFF
  - Diff. Label: ON/OFF
- [x] Display preferences saved to `localStorage` key `td_display_prefs`
- [x] Applied on load and toggled live without page refresh
- [x] Files: `index.html`, `game.js`

---

## 🎨 Phase 3 — Visual polish and UX
> Goal: make the game pleasant to look at and play

### Files to modify/create
- [ ] `game/assets/sprites/` — replace Canvas shapes with PNG sprites (Kenney.nl)
- [ ] `game/index.html` — CSS animations, visual effects
- [ ] `game/game.js` — death particles, tower fire effects
- [ ] `documentation/architecture.md` — full architecture diagram

### Phase 3 features
- Visual sprites for towers and enemies (Kenney assets or SVG)
- Animations: enemy death (explosion), tower fire (flash)
- Gold particles on enemy death
- Sound (optional): shot, death, wave
- Wave progress bar
- Tower range preview on hover
- High scores stored in localStorage
- Log table of previous games (read JSON files)

### Phase 3 validation
- Game is visually consistent and enjoyable
- No regression from Phase 1 and 2 features
- Architecture documented in `documentation/architecture.md`

---

## 🚀 Phase 4 — Advanced features (bonus)
> Goal: go further if motivated

### Ideas
- [ ] Multiple predefined maps in addition to random path
- [ ] Passive skill system (talent tree)
- [ ] Infinite survival mode with JSON leaderboard
- [ ] Enemies with special abilities (invisibility, HP regeneration)
- [ ] Special towers unlockable after X waves
- [ ] Game log analysis with Python/pandas (bridge with data training)

---

## 📊 Progress tracking

| Phase | Status | Start | End |
|-------|--------|-------|-----|
| Phase 1 | ✅ Done | — | — |
| Phase 2 | ✅ Done | — | — |
| Phase 2B | ✅ Done | — | 2026-05-08 |
| Phase 2C | ✅ Done | 2026-05-08 | 2026-05-08 |
| Phase 3 | ⏳ To do | — | — |
| Phase 4 | ⏳ Bonus | — | — |

---

## 📝 Balancing notes

All configuration values are in `CONFIG` objects at the top of each file.
To adjust game balance, only touch those objects, never the logic.

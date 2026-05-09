# AGENTS.md — Instructions for Claude Code
## Project: Tower RPG — 2D Tower Defense

---

## 🧠 Project context

2D Tower Defense with RPG elements, playable on desktop in a browser.
Built with **vanilla JavaScript + HTML5 Canvas 2D — no framework, no build step**.

The developer is a **data scientist**, background in marketing and automation.
Keep explanations practical; avoid over-engineering.

---

## 📁 Project structure

```
Tower_game/
├── AGENTS.md               ← instructions for Claude Code (this file)
├── PLAN.md                 ← phase roadmap and task tracking
├── BUGS.md                 ← bug tracker (never delete history)
├── CHANGELOG.md            ← version history, one entry per feature batch
├── BALANCING.md            ← safe-to-change guide for CONFIG values
├── README.md               ← player-facing documentation
├── architecture.md         ← technical architecture reference
├── bundle.py               ← bundler script (run from project root)
├── generer_bundle.bat      ← double-click to regenerate bundle
├── game/
│   ├── index.html          ← entry point: canvas, all UI panels, CSS, script tags
│   ├── game.js             ← game loop, global state, input handling, all UI logic
│   ├── entities/
│   │   ├── enemy.js        ← all enemy types + superpowers
│   │   ├── tower.js        ← all tower types, levels 1-100
│   │   ├── projectile.js   ← projectile movement and hit detection
│   │   ├── trap.js         ← path trap types (spike, web, bomb)
│   │   ├── village.js      ← village placement, dirt path BFS, upgrades
│   │   └── village_unit.js ← defensive units spawned by the village
│   ├── core/
│   │   ├── pathfinder.js   ← random path generation on grid
│   │   ├── wave.js         ← WaveManager: queue building, enemy spawning
│   │   ├── economy.js      ← gold, score, lives helpers
│   │   ├── characters.js   ← CHARACTER_CONFIG: passive bonuses + power definitions
│   │   └── equipment.js    ← character panel, tooltip system, drag-and-drop
│   ├── assets/
│   │   ├── sprites/        ← PNG/SVG (Phase 3 — not yet used)
│   │   └── sounds/         ← audio (Phase 3 — not yet used)
│   └── logs/
│       └── .gitkeep        ← reserved for future game log JSON files
├── External_player_files/
│   ├── game_bundle.html    ← standalone distributable (auto-generated)
│   └── Game Generation Files/
│       ├── bundle.py       ← bundler copy (runs from this subfolder)
│       ├── generate_bundle.bat
│       └── Tower_RPG_v2.html ← named release snapshot
└── documentation/
    ├── game_rules.md       ← full player-facing rules (keep up to date)
    ├── formulas.md         ← all mathematical formulas (keep up to date)
    └── architecture.md     ← code architecture (symlink of root architecture.md)
```

---

## ⚙️ Development rules

### Before each change
1. Read `PLAN.md` to identify the current task
2. Read `BUGS.md` to avoid reintroducing known bugs
3. Read `BALANCING.md` before touching any numeric value — it lists what's safe to change

### After each change
1. Regenerate the bundle: `cd` to project root, then `python bundle.py`
2. Ask the user to test and confirm before the next feature
3. If a bug is found → document it in `BUGS.md` and fix before continuing
4. If a bug is fixed → update `BUGS.md` with the solution
5. Update `CHANGELOG.md` at the end of a session with what changed

### Documentation to maintain
When adding or changing game mechanics:
- `documentation/formulas.md` — update any formula that changed
- `documentation/game_rules.md` — update player-facing rules
- `BALANCING.md` — add new CONFIG objects if a new file is created
- `CHANGELOG.md` — add an entry at the end of the session

### Code style
- Configuration constants at the **top of each file** in a `CONFIG` object — never hardcode balancing values in logic
- No comments by default; only add one when the WHY is non-obvious
- All globals are shared across files via `<script>` tags — no module system

---

## 🎮 Current game state (v0.6)

### Towers (max level 100)
| Type | Role | Notes |
|------|------|-------|
| Basic | Balanced all-rounder | |
| Sniper | Long range, single target | |
| Slow | Reduces enemy speed | `slowAmount`, `slowDuration` in CONFIG |
| Splash | AOE damage | |
| Electric Arc | Chains between enemies | `chainDamage`, `chainCount` in CONFIG |
| Shield | Absorbs damage for adjacent towers | Recharges after `rechargeTime` |
| Gold Mine | Generates gold while enemies present | `goldPerSecond[level]` array |

Levels 1–5: standard upgrade costs. Levels 6–100: requires global kill count (`gameKills`) + gold. Extended stats: +20% dmg/rate, +5% range per level.

### Enemies (8 types)
| Label | Type | Special | Wave |
|-------|------|---------|------|
| *(red)* | Basic | — | 1 |
| F | Fast | — | 2 |
| T | Tank | — | 3 |
| ! | Boss | Aura: allies within 130px take −20% damage | 5 |
| ❄ | Freezer | Freezes nearest tower 2s | 5 |
| A | Armored | First hit absorbed | 3 |
| B | Berserker | Speed ×2 below 40% HP | 4 |
| R | Regen | +5 HP/s | 6 |

### Characters (10)
8 regular + 2 unlockable (Angel, Lich). Each has passive `bonuses` and a unique `power` (cooldown/wave/ultimate). Powers upgrade to Lv2 (10,000g) and Lv3 (20,000g) for ×1.5/×2 effect.

### Village system
- One village placed at game start (≥3 cells from enemy path, fallback ≥2)
- Player builds a dirt path (400g/block) to connect village to enemy route
- Connected village spawns: 4 basic units (1 per 10s) + 1 robust unit (1 per 45s)
- Units walk dirt path → junction → reverse along enemy route toward spawn
- Units attack enemies within 120px of the junction (3-cell zone)
- Village upgrades Lv1–5 unlock at waves 10/20/30/40/50

---

## 🗺️ Phase status

| Phase | Status |
|-------|--------|
| Phase 1 — Foundations | ✅ Done |
| Phase 2 — Content & economy | ✅ Done |
| Phase 2B — Gameplay mechanics | 🔧 In progress (2/13 remaining) |
| Phase 3 — Visual polish | ⏳ Next |
| Phase 4 — Advanced features | ⏳ Bonus |

**Remaining in Phase 2B:**
- `2B-7b` — Equipment items & effects (boss drops, bonuses, set bonuses)
- `2B-8` — Player profile (localStorage save/load, multiple profiles)

---

## 🚫 Never do

- Never delete `BUGS.md` history or `CHANGELOG.md` entries
- Never hardcode balancing values in game logic — use CONFIG objects
- Never break the BFS path logic in `village.js._recomputePath()` without fully understanding it
- Never skip `python bundle.py` after changes — the bundle must stay in sync
- Never generate binary assets (images) — use Canvas shapes only until Phase 3
- Never use `window.confirm()` or `window.alert()` — use `gameConfirm()` / `showMessage()` instead

---

## ▶️ Running the game

```
Open game/index.html in a browser
— or —
Right-click → Open with Live Server (VS Code extension, recommended)
```

To produce the shareable standalone file:
```
python bundle.py       (from project root)
→ External_player_files/game_bundle.html
```

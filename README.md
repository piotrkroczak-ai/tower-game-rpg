# Tower RPG

2D tower defense with RPG elements, playable in the browser.
Vanilla JavaScript + HTML5 Canvas — no dependencies, no build step.

Made by **Piotr Kroczak** using Claude Sonnet 4.6 on VS Code.
GitHub: [piotrkroczak-ai](https://github.com/piotrkroczak-ai)

---

## Tech stack

| | |
|-|-|
| Language | Vanilla JavaScript (ES6+) |
| Rendering | HTML5 Canvas API |
| Markup / Style | HTML5, CSS3 |
| Dependencies | None — no framework, no build step |
| IDE | VS Code + Live Server |
| AI assistant | Claude Sonnet 4.6 (Anthropic) |

---

## Quick start

```
Open game/index.html in your browser
```

Or via the **Live Server** extension in VS Code (right-click → "Open with Live Server").

To play offline or share with someone: run `python bundle.py` (or double-click `generer_bundle.bat`) — it produces a single self-contained HTML file at `External_player_files/game_bundle.html`.

---

## How to play

1. Choose a **character** on the start screen — each has unique stat bonuses and a special power.
2. Choose a **difficulty** (Easy / Normal / Hard).
3. The path is randomly generated each game.
4. **Click an empty cell** to place a tower (keyboard shortcuts: `1`–`7`).
5. Click **Start Wave** to spawn enemies.
6. Towers fire automatically; enemies attack towers back.
7. Each kill earns gold. Use it to place, upgrade, move, or sell towers.
8. Enemies that reach the exit cost you a life. **0 lives = Game Over** (`R` to restart).

---

## Controls

| Key | Action |
|-----|--------|
| `1`–`7` | Select tower type |
| `Space` | Pause / unpause |
| `F` | Speed ×2 |
| `G` | Speed ×4 |
| `H` | Speed ×8 |
| `R` | Restart (on Game Over) |
| `Escape` | Cancel move / deselect |

---

## Towers

| # | Tower | Role |
|---|-------|------|
| 1 | Basic | Balanced all-rounder |
| 2 | Sniper | Long range, high single-target damage |
| 3 | Slow | Reduces enemy speed |
| 4 | Splash | Area-of-effect damage |
| 5 | Electric Arc | Chains between nearby enemies |
| 6 | Shield | Protects adjacent towers from enemy attacks |
| 7 | Gold Mine | Generates gold while enemies are present |

Towers can be upgraded up to **level 100**:
- Levels 1–5: gold only (cost doubles per level).
- Levels 6–100: requires both gold and a minimum **global kill count** (100 kills to unlock, doubling per level). Each extended level gives +20% damage/fire rate, +5% range.

---

## Enemies

| Label | Name | Special |
|-------|------|---------|
| *(red)* | Basic | Standard enemy |
| F | Fast | High speed, low HP |
| T | Tank | High HP, slow |
| ! | Boss | Appears every 5 waves; **aura** reduces nearby ally damage by 20% |
| ❄ | Freezer | Freezes nearest tower for 2s (from wave 5) |
| A | Armored | Absorbs the first hit entirely (from wave 3) |
| B | Berserker | Doubles speed below 40% HP (from wave 4) |
| R | Regen | Regenerates +5 HP/s (from wave 6) |

---

## Characters

8 playable characters + 2 unlockables, each with passive bonuses and a unique power:

| Character | Playstyle |
|-----------|-----------|
| Warrior | Tower HP & defense |
| Engineer | Build cost reduction |
| Alchemist | Kills grant bonus gold waves |
| Ranger | Range & fire rate |
| Pyromancer | Splash & fire damage |
| Merchant | Economy & sell value |
| Saboteur | Traps & critical hits |
| Oracle | Wave preview & boss bonus gold |
| Angel *(unlockable)* | Healing & tower revival |
| Lich *(unlockable)* | Soul shards on kill |

Character powers can be upgraded to **Lv2** (10,000g) and **Lv3** (20,000g) for stronger effects.

---

## Village system

A village is placed automatically at game start (≥3 cells from the enemy path).

1. Select the village, then click **Build Path** to enter dirt-path mode.
2. Click cells to lay dirt blocks (400g each) from the village toward the enemy route.
3. Once the path connects to the enemy route, the village starts spawning defensive units automatically — no upgrade needed.
4. **Basic units** spawn every 5s; **Robust units** every 30s. They walk the dirt path then chase enemies.
5. Upgrade the village (Lv1–5) to boost unit stats. Each upgrade also unlocks one equipment purchase slot (20,000g).

---

## Path traps

Place traps on enemy path cells for 15g each:

| Trap | Effect |
|------|--------|
| Spike | 35 damage on contact |
| Web | −70% speed for 5s |
| Bomb | 70 AOE damage |

Traps trigger once on the first enemy that steps on them, then vanish. All remaining traps are cleared at wave end.

---

## Project files

```
Tower_game/
├── game/
│   ├── index.html              — main entry point
│   ├── game.js                 — game loop, UI, input
│   ├── core/
│   │   ├── pathfinder.js       — random path generation
│   │   ├── economy.js          — gold, score, lives
│   │   ├── wave.js             — wave spawning and scaling
│   │   ├── characters.js       — character definitions and powers
│   │   └── equipment.js        — character panel, tooltips, inventory
│   └── entities/
│       ├── enemy.js            — all enemy types and superpowers
│       ├── tower.js            — all tower types (levels 1-100)
│       ├── projectile.js       — projectile movement
│       ├── trap.js             — path trap logic
│       ├── village.js          — village placement, dirt path, upgrades
│       └── village_unit.js     — defensive units spawned by village
├── External_player_files/
│   └── game_bundle.html        — standalone distributable (auto-generated)
├── PLAN.md                     — development roadmap
├── CHANGELOG.md                — version history
├── BUGS.md                     — bug tracker
└── bundle.py                   — bundler script
```

---

## Documentation

- [PLAN.md](PLAN.md) — roadmap and upcoming features
- [CHANGELOG.md](CHANGELOG.md) — full version history
- [BUGS.md](BUGS.md) — known and resolved bugs
- [documentation/architecture.md](documentation/architecture.md) — technical architecture
- [documentation/formulas.md](documentation/formulas.md) — game balance formulas
- [documentation/game_rules.md](documentation/game_rules.md) — detailed game rules

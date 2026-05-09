# Architecture — Tower RPG

> Technical reference for contributors and Claude Code sessions.
> Describes the code structure, data flow, and key design decisions.

---

## File structure

```
game/
├── index.html              — HTML shell, canvas, all UI panels, CSS, script tags
├── game.js                 — game loop, global state, input, all UI logic
├── core/
│   ├── pathfinder.js       — random path generation (grid BFS)
│   ├── economy.js          — gold, score, lives helpers
│   ├── wave.js             — WaveManager: queue building, enemy spawning per frame
│   ├── characters.js       — CHARACTER_CONFIG: passive bonuses + power definitions
│   └── equipment.js        — character panel rendering, tooltip system, drag-and-drop
└── entities/
    ├── enemy.js            — Enemy class: all types, superpowers, movement, drawing
    ├── tower.js            — Tower class: all types, levels 1-100, projectile creation
    ├── projectile.js       — Projectile class: movement, hit detection
    ├── trap.js             — Trap class: path trap types, trigger logic
    ├── village.js          — Village class: dirt path BFS, unit spawning, upgrades
    └── village_unit.js     — VillageUnit class: two-phase movement, combat
```

All files are loaded via `<script src="...">` tags in `index.html` — no module system.
All classes and constants are globals shared across files.

---

## Game loop (`game.js` → `update(dt)` + `draw(ctx)`)

```
requestAnimationFrame
  └─ gameLoop(timestamp)
       ├─ dt = (timestamp - lastTime) / 1000   [clamped to 100ms]
       ├─ dt *= speedMultiplier                 [1×/2×/4×/8×]
       ├─ update(dt)
       │    ├─ waveManager.update(dt)           → new Enemy[] pushed to enemies[]
       │    ├─ Boss aura: recompute auraMult on all enemies
       │    ├─ for each enemy: e.update(dt), e.updateAttack(dt, towers)
       │    ├─ for each tower: t.update(dt, enemies) → new Projectile[]
       │    ├─ for each projectile: move, hit detection, takeDamage, kill/gold
       │    ├─ village.tick(dt) → spawn VillageUnits
       │    ├─ for each villageUnit: u.update(dt, enemies)
       │    ├─ trap triggers
       │    ├─ power effects tick (_pe state)
       │    └─ economy/UI updates
       └─ draw(ctx)
            ├─ grid
            ├─ path cells
            ├─ traps
            ├─ village + dirt path
            ├─ towers (+ freeze overlay)
            ├─ village units
            ├─ projectiles
            ├─ enemies (+ aura/slow/superpower rings)
            └─ effects (AOE circles)
```

---

## Key global state (`game.js`)

| Variable | Type | Description |
|----------|------|-------------|
| `economy` | object | `{ gold, score, lives }` |
| `towers` | Tower[] | All placed towers |
| `enemies` | Enemy[] | Active enemies this wave |
| `projectiles` | Projectile[] | In-flight projectiles |
| `traps` | Trap[] | Active path traps |
| `village` | Village\|null | The single village instance |
| `villageUnits` | VillageUnit[] | Active defensive units |
| `pathCells` | Set\<string\> | `"col,row"` keys of all enemy path cells |
| `waypoints` | {col,row}[] | Ordered enemy path waypoints |
| `waveManager` | WaveManager | Owns spawn queue and wave state |
| `gameKills` | number | Global total kills (used for tower Lv6+ unlock) |
| `selectedTowerInstance` | Tower\|null | Tower whose info panel is shown |
| `selectedVillage` | boolean | Whether village info panel is shown |
| `buildingPath` | boolean | Whether dirt-path placement mode is active |
| `_powerLevels` | object | `{ cooldown, wave, ultimate }` — current power upgrade levels |
| `_pe` | object | Active power effect state (timers, charges, flags) |

---

## Class responsibilities

### `Enemy`
- Constructed by `WaveManager.update()` from a type key and scaled stats
- `update(dt)` — waypoint movement, slow expiry, berserker trigger, HP regen
- `updateAttack(dt, towers)` — returns `{ target, damage }` or freeze opts; caller applies it
- `takeDamage(damage)` — armor check first, then `auraMult` reduction
- `auraMult` is set externally by the boss aura loop in `game.js` each frame

### `Tower`
- Constructed on click via `buildTower(type, col, row)` in `game.js`
- `update(dt, enemies)` — targeting, cooldown, creates and returns new `Projectile[]`
- `frozenTimer` — if > 0, tower skips firing; decremented each frame
- `upgrade()` — branches on level ≤5 (CONFIG table) vs level 6+ (percentage formula)
- `killsRequired(level)` — `100 × 2^(level−6)` checked against global `gameKills`

### `WaveManager`
- `startWave()` — increments wave counter, builds spawn queue via `_buildQueue()`
- `_buildQueue(n)` — probability ladder producing a shuffled array of type strings
- `update(dt)` — drains queue using `spawnInterval` timer, returns `Enemy[]`

### `Village`
- `canPlaceDirt(col, row)` — adjacency check (4-dir from village or existing dirt)
- `addDirtCell(col, row)` — pushes cell, calls `_recomputePath()`
- `_recomputePath()` — BFS from village through dirt cells; sets `connected`, `orderedPath`, `junctionCell`
- `tick(dt)` — returns `['basic'|'robust']` list to spawn; only when `connected`

### `VillageUnit`
- Phase 1: follows `orderedPath` (pixel waypoints from village to junction)
- Phase 2: at junction, chases nearest living enemy; attacks in range, pursues if not

### `Equipment` / `core/equipment.js`
- Renders character panel (canvas silhouette + CSS equipment slots)
- `showTooltip(el, html)` / `hideTooltip()` — fixed-position tooltip with 180ms hover delay
- `initCharPanel()` — wires mouseenter/mouseleave on power, equip, inventory slots

---

## Damage pipeline

```
Projectile hits enemy
  → applyDamage (in game.js) checks:
      1. Splash? → damage all enemies in radius
      2. Slow? → applySlow on target
      3. enemy.takeDamage(damage)
           → armorActive? absorb and return
           → apply auraMult (from boss nearby)
           → hp -= effective; alive = false if ≤ 0

Enemy hits tower
  → updateAttack() returns { target, damage, [freeze, freezeDuration] }
  → applyDamageToTower(tower, damage, opts)
       → opts.freeze? → tower.frozenTimer = freezeDuration
       → shield check (adjacent shield tower absorbs)
       → tower.takeDamage(damage)
```

---

## Adding a new enemy type

1. Add entry to `ENEMY_CONFIG` in `enemy.js` with hp/speed/reward/color/radius/label/attack.
2. Add any special flags to the constructor (`this.myFlag = (type === 'mytype')`).
3. Handle the flag in `update(dt)` and/or `takeDamage(damage)`.
4. Add visual ring/glow in `draw(ctx)` if needed.
5. Add a probability band in `_buildQueue()` in `wave.js` (shift later thresholds up to stay ≤ 1.0).

## Adding a new tower type

1. Add entry to `TOWER_CONFIG` in `tower.js`.
2. Add `case 'mytype':` in `Tower.update()` for custom targeting/firing logic.
3. Add draw logic in `Tower.draw()`.
4. Add the `<button>` in `index.html` (tower selector bar) with keyboard shortcut.
5. Add the case in `onKeyDown()` / `selectTowerType()` in `game.js`.

## Adding a new character

1. Add entry to `CHARACTER_CONFIG` in `characters.js` with `bonuses` and `power`.
2. Add `case 'mycharacter':` in `_executePower()` (and `_resolveTargetingPower()` if it needs a target).
3. Add the character card HTML in `index.html` character select screen.

---

## Bundling

`bundle.py` (project root) reads `game/index.html`, inlines all `<script src="...">` tags,
and writes `External_player_files/game_bundle.html` — a single self-contained file.

Run: `python bundle.py` or double-click `generer_bundle.bat`.

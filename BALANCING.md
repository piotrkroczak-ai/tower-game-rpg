# BALANCING.md — Game design and safe modification guide

> This file explains what you can safely tweak, what requires caution,
> and what should never be touched without understanding the full impact.

---

## The golden rule

**All tunable values live in `CONFIG` objects at the top of each file.**
Change numbers inside those objects freely. Never touch the logic below them.

```
✅ Safe    → any numeric value inside a CONFIG/WAVE_CONFIG/ENEMY_CONFIG/TOWER_CONFIG block
⚠️  Careful → spawn probabilities, wave unlock thresholds, cost formulas
🔴 Risky   → class methods, game loop, rendering, BFS path logic
```

---

## CONFIG objects — what each file exposes

### `game/core/wave.js` — `WAVE_CONFIG`

```js
const WAVE_CONFIG = {
  baseEnemies:       12,   // enemies in wave 1
  enemiesPerWave:    4,    // +N enemies added each new wave
  spawnInterval:     0.9,  // seconds between enemy spawns
  hpScalePerWave:    0.08, // HP multiplier added each wave (+8%/wave)
  speedScalePerWave: 0.03, // speed multiplier added each wave (+3%/wave)
  multPerWave:       0.2,  // score multiplier added each wave
};
```

**What to change:**
- Make early game easier → lower `baseEnemies` (e.g. 8) or `hpScalePerWave` (e.g. 0.05)
- Make late game harder → raise `enemiesPerWave` or `speedScalePerWave`
- Faster/slower waves → `spawnInterval` (lower = faster)

**Caution:** `_buildQueue()` probabilities below `WAVE_CONFIG` control which enemy types appear and when. Changing thresholds here shifts game balance significantly — see the spawn table in the Enemies section.

---

### `game/entities/enemy.js` — `ENEMY_CONFIG`

Each enemy type has: `hp`, `speed`, `reward`, `radius`, `attack { damage, range, cooldown }`.

| Type | Key levers |
|------|-----------|
| basic | `hp`, `reward` — baseline reference |
| fast | `speed` — should stay clearly faster than basic |
| tank | `hp` — should be ~5× basic HP to feel tanky |
| boss | `hp`, `reward` — appears every 5 waves, must feel threatening |
| freezer | `freezeDuration` — 2s is balanced; >4s becomes frustrating |
| armored | first-hit absorption is binary (logic) — only `hp`/`reward` are safe to tweak |
| berserker | `speed` (base) — the ×2 trigger at 40% HP is in logic |
| regen | `regenRate` — 5 HP/s is noticeable; >15 makes it nearly unkillable without burst |

**Difficulty multipliers** are applied separately in `game.js` `DIFFICULTY_CONFIG` — don't scale `ENEMY_CONFIG` values to compensate for difficulty; use the multipliers instead.

---

### `game/entities/tower.js` — `TOWER_CONFIG`

```js
const TOWER_CONFIG = {
  basic:   { buildCost: 50,  damage: 18, range: 2.8, fireRate: 0.9,  ... },
  sniper:  { buildCost: 80,  damage: 50, range: 5.5, fireRate: 0.35, ... },
  slow:    { buildCost: 70,  damage: 7,  range: 2.4, fireRate: 1.1,  slowAmount: 0.35, slowDuration: 3.5 },
  splash:  { buildCost: 150, damage: 45, range: 3.2, fireRate: 0.25, splashRadius: 55 },
  arc:     { buildCost: 110, damage: 22, range: 2.5, fireRate: 0.7,  chainDamage: 0.65, chainRadius: 90, chainCount: 2 },
  shield:  { buildCost: 100, shieldHp: 200, rechargeTime: 30, ... },
  goldmine:{ buildCost: 200, goldPerSecond: [0,2,4,7,11,16] },
};
```

**What to change:**
- Tower too weak → raise `damage` or `fireRate`; lower `buildCost`
- Tower too strong → lower `damage`; raise `buildCost`
- Slow tower: `slowAmount` (0.0 = full stop, 1.0 = no effect), `slowDuration`
- Arc chain: `chainDamage` = damage kept per hop (0.65 = −35%/hop), `chainCount` = max hops
- Gold Mine: the `goldPerSecond` array is indexed by level (0 unused)

**Extended levels (6-100):**
- Per-level stat gain is hardcoded in `upgrade()` as `×1.20` (damage/fireRate), `×1.05` (range), `×1.10` (splash), `×1.12` (HP)
- Kill requirement formula: `round(100 × 2^(level−6))` — doubling per level
- These are in the `upgrade()` and `killsRequired()` methods — ⚠️ careful if modifying

---

### `game/entities/village.js` — `VILLAGE_CONFIG`

```js
const VILLAGE_CONFIG = {
  upgradeCosts:   [500, 1000, 2000, 4000, 8000],  // gold per upgrade level
  waveRequired:   [10,  20,   30,   40,   50],     // min wave to unlock each level
  equipCost:      20000,                           // equipment purchase per upgrade
  dirtPathCost:   400,                             // gold per dirt block
  spawnInterval:  5,                               // seconds between basic unit spawns
  robustInterval: 30,                              // seconds between robust unit spawns
};
```

**What to change:**
- Village too expensive to connect → lower `dirtPathCost`
- Units spawn too fast/slow → `spawnInterval`, `robustInterval`
- Upgrade wall too high → lower `upgradeCosts` values

---

### `game/entities/village_unit.js` — `VILLAGE_UNIT_BASE`

```js
const VILLAGE_UNIT_BASE = {
  basic:  { hpMult:1.0, attackMult:1.0, speed:38, range:44, fireRate:1.1, radius:7  },
  robust: { hpMult:3.0, attackMult:2.5, speed:26, range:55, fireRate:0.6, radius:10 },
};
```

Multipliers are applied on top of the village's `unitStats` (modified by upgrades).
Speed is in pixels/second (40px = 1 cell, so 38 ≈ 1 cell/s).

---

### `game/game.js` — `DIFFICULTY_CONFIG`

```js
const DIFFICULTY_CONFIG = {
  easy:   { startGold: 150, startLives: 20, hpMult: 1.0, enemyDamageMult: 0.6, rewardMult: 1.3, costMult: 1.0, repairCostMult: 0.8 },
  normal: { startGold: 200, startLives: 15, hpMult: 1.7, enemyDamageMult: 1.0, rewardMult: 1.0, costMult: 1.0, repairCostMult: 1.0 },
  hard:   { startGold: 200, startLives: 10, hpMult: 4.0, enemyDamageMult: 1.5, rewardMult: 0.8, costMult: 2.0, repairCostMult: 1.3 },
};
```

All multipliers are safe to change. `hpMult` has the biggest impact — at ×4.0 (hard) enemies are very tanky. `costMult` makes all tower builds/upgrades more expensive. `rewardMult` affects gold income from kills.

---

### `game/core/characters.js` — `CHARACTER_CONFIG`

Each character entry has:
- `bonuses {}` — stat multipliers applied at game start (e.g. `damageMult`, `buildCostMult`, `trapEffectMult`)
- `power {}` — the special power definition: `type` (cooldown/wave/ultimate), `effect`, `baseCost`, numeric params

Power upgrade costs (`upgradePower` in `game.js`): 10,000g for Lv2, 20,000g for Lv3. Effect scales at ×1 / ×1.5 / ×2.

**Safe to change:** all numeric values inside `bonuses` and `power`.
**Risky:** `power.type` — changing the power type changes which activation logic fires in `_executePower()`.

---

## Spawn probabilities (wave.js `_buildQueue`)

The current probability ladder (cumulative, per random roll):

| Threshold | Enemy | Unlock wave |
|-----------|-------|-------------|
| `r < 0.08` | Boss (random) | Wave 7+ |
| `r < 0.16` | Tank | Wave 3+ |
| `r < 0.24` | Freezer | Wave 5+ |
| `r < 0.32` | Armored | Wave 3+ |
| `r < 0.40` | Berserker | Wave 4+ |
| `r < 0.48` | Regen | Wave 6+ |
| `r < 0.65` | Fast | Wave 2+ |
| else | Basic | Always |

Plus: a guaranteed Boss as the final enemy on every wave divisible by 5.

**To add a new enemy type:** add a new `else if` band in `_buildQueue()` and shift later thresholds up. Keep total thresholds ≤ 1.0.

---

## Architecture: what you can change vs what you can't

### ✅ Freely changeable (numbers in CONFIG objects)
- All damage, HP, speed, cost, range, rate values
- Difficulty multipliers
- Spawn intervals and wave thresholds
- Spawn probabilities (with care — they must stay in order and sum ≤ 1)
- Visual properties: colors, radii

### ⚠️ Change with care (touches game balance significantly)
- Wave unlock conditions for enemies/village upgrades
- Kill requirements for extended tower levels (doubling curve is intentional)
- Boss aura radius (currently 130px ≈ 3.25 cells)
- Berserker trigger threshold (currently 40% HP)
- Armor behavior (currently absorbs exactly 1 hit)

### 🔴 Do not touch without reading the full method
- `_recomputePath()` in village.js — BFS logic; breaking it disconnects the village silently
- `canBuildAt()` in game.js — removing guards lets towers be placed on invalid cells
- `applyDamageToTower()` in game.js — handles freeze, shield, and normal damage in one place
- `_buildQueue()` in wave.js — probability ladder must stay ordered
- `upgrade()` in tower.js — extended level branching above Lv5 is separate from Lv1-5 logic
- `_executePower()` / `_resolveTargetingPower()` in game.js — one function per character; they share `_pe` state

---

## Game design principles

**Economy loop:** enemies → gold → towers → faster kill → more gold. The difficulty curve is driven by enemy HP scaling (`+8%/wave`) which eventually outpaces tower output unless the player upgrades. Gold mine income is capped to prevent passive win strategies.

**Village:** intentionally expensive to connect (400g/block × ~5 blocks minimum = ~2,000g). It's a mid-game investment with long-term payoff via free unit pressure. Upgrades are wave-locked to prevent snowballing early.

**Extended tower levels (6-100):** purely prestige/power progression for dedicated players. The doubling kill requirement creates a natural wall — reaching level 10 requires 1,600 kills on a single tower, which demands positioning it optimally on the path.

**Boss aura:** the strongest design lever for forcing players to kill the boss quickly rather than ignoring it. The 130px radius covers roughly 3 cells — keep it roughly that size or it either feels irrelevant (too small) or frustrating (too large).

**Character powers at Lv1 are balanced around normal difficulty.** Lv2/3 upgrades are intentionally strong since they cost significant gold (10k/20k) which has opportunity cost against tower upgrades.

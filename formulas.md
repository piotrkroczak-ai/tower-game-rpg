# formulas.md — Mathematical formulas

> Documents all mathematical formulas used in the game.
> Updated whenever a formula is added or modified in the code.

---

## 🎯 Damage and combat

### Damage per projectile
```
damage_dealt = tower.damage × upgrade_multiplier
```
- `tower.damage`: base value by tower type
- `upgrade_multiplier`: scales with level (×1.4/1.6 per level depending on tier)

### HP after impact
```
enemy.hp = enemy.hp - damage_dealt
if enemy.hp <= 0 → enemy dead
```

### Detection range (Euclidean distance)
```
distance = √((tower.x - enemy.x)² + (tower.y - enemy.y)²)
if distance <= tower.range → enemy in range
```

---

## ⏱️ Fire rate

### Cooldown between shots
```
cooldown -= delta_time
if cooldown <= 0 → allow shot
cooldown = 1 / tower.fireRate   (seconds)
```
- `tower.fireRate`: shots per second (e.g. 0.9 = ~1 shot per 1.1s)

---

## 💰 Economy

### Gold earned on enemy kill
```
gold_earned = round(enemy.reward × difficulty.enemyRewardMult)
```
- Easy: ×1.0 — Normal/Hard: ×2.5 (basic enemy = 25 gold = 50% of cheapest tower)

### Tower upgrade cost
```
upgrade_cost = 60 × 2^(level - 1)
```
- Level 1→2: 60 gold | Level 2→3: 120 | Level 3→4: 240 | Level 4→5: 480

### Tower repair cost
```
repair_cost = round((base_cost / 2) × level) × difficulty.repairCostMult
```

---

## 📈 Score

### Score per kill
```
points = floor(scoreKillBase × wave_multiplier)
scoreKillBase = 10
wave_multiplier = 1 + (wave_number - 1) × 0.2
```

---

## 🌊 Wave progression

### Enemies per wave
```
count = baseEnemies + (wave_number - 1) × enemiesPerWave
      = 8 + (wave - 1) × 2
```

### Enemy HP by wave
```
hp_final = hp_base × hpScale × difficultyHpMult × random_jitter(±15%)
hpScale  = 1 + (wave_number - 1) × 0.08
```

### Enemy speed by wave
```
speed_final = base_speed × speedScale × random_jitter(±10%)
speedScale  = 1 + (wave_number - 1) × 0.03
```

---

## 🐢 Slow effect (Slow tower)

```
effective_speed = enemy.speed × slowFactor
```
- Level 1: slowFactor = 0.5 (50% speed) for 2.0s
- Each upgrade: +10% slow strength, +0.8s duration

---

## ⚡ Arc chain (Electric Arc tower)

```
primary_damage   = tower.damage
chain_damage[n]  = primary_damage × chainDamageRatio^n
chainDamageRatio = 0.65
```
- Chains to up to 2 enemies within `chainRadius` pixels per jump
- Level 1: 2 jumps | Level 3: 3 jumps | Level 4: 4 jumps

---

## 💥 Area of effect (Splash tower)

```
for each enemy within splashRadius of impact point:
  enemy.takeDamage(splash.damage)
```
- All enemies within radius take full damage (no falloff)

---

## 🛤️ Path generation (pathfinder)

### Algorithm: guided random walk
1. Start point: column 0, random row
2. Spread N turn columns evenly (N = random between 4 and 7)
3. At each turn: pick a new row at least 2 cells away from current
4. End point: last column, same row as last segment

### Movement speed in px/s
```
step_px = enemy.speed × slowFactor × CELL_SIZE × dt
CELL_SIZE = 40 px
```

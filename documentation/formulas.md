# formulas.md — Mathematical formulas

> All formulas used in the game. Updated whenever logic changes.

---

## 🎯 Damage and combat

### Damage dealt to an enemy
```
effective_damage = round(raw_damage × auraMult)
auraMult = 0.8 if a boss with aura is within 130px, else 1.0

if enemy.armorActive → first hit absorbed entirely (effective = 0), armor removed
```

### Enemy HP after hit
```
enemy.hp -= effective_damage
if enemy.hp <= 0 → enemy.alive = false
```

### Detection range
```
distance = √((tower.x − enemy.x)² + (tower.y − enemy.y)²)
in range if distance ≤ tower.range
```

---

## ⏱️ Tower fire rate

```
atkTimer -= dt
if atkTimer ≤ 0 → fire, atkTimer = 1 / fireRate
```

### Frozen tower (Freezer enemy)
```
tower.frozenTimer -= dt each frame
if frozenTimer > 0 → tower skips firing entirely
```

---

## 💰 Economy

### Gold on kill
```
gold = round(enemy.reward × difficultyRewardMult)
```

### Tower upgrade cost (Lv 1-5)
```
cost = buildCost × 2^(level − 1)
Lv1→2: buildCost×1 | Lv2→3: ×2 | Lv3→4: ×4 | Lv4→5: ×8
```

### Tower upgrade cost (Lv 6-100)
```
cost = round(buildCost × 2^(level − 5))
```

### Tower kill requirement (Lv 6-100)
```
killsRequired(level) = round(100 × 2^(level − 6))
Lv6: 100 kills | Lv7: 200 | Lv8: 400 | Lv9: 800 | Lv10: 1600 ...
Uses global gameKills counter (total kills across the whole game).
```

### Tower repair cost (Lv 1-5)
```
repair = round((buildCost / 2) × level) × difficultyRepairMult
```

### Tower repair cost (Lv 6-100)
```
repair = round(totalInvested × 0.60) × difficultyRepairMult
```

### Tower sell value
```
sell = round(totalInvested × 0.50)
```

### Tower move fee
```
moveFee = round(totalInvested × 0.35)
```

### Tower stat gain per extended level (Lv 6+)
```
damage    ×= 1.20
fireRate  ×= 1.20
range     ×= 1.05
splashRadius ×= 1.10   (splash tower only)
maxHp     ×= 1.12
```

---

## 📈 Score

```
points = floor(scoreKillBase × waveMultiplier)
waveMultiplier = 1 + (waveNumber − 1) × 0.2
```

---

## 🌊 Wave progression

### Enemy count per wave
```
count = 12 + (waveNumber − 1) × 4
```

### Enemy HP scaling
```
hpScale = 1 + (waveNumber − 1) × 0.08
hp_final = hp_base × hpScale × difficultyHpMult × jitter(±15%)
```

### Enemy speed scaling
```
speedScale = 1 + (waveNumber − 1) × 0.03
speed_final = speed_base × speedScale × jitter(±10%)
```

---

## 🐢 Slow effect
```
effective_speed = base_speed × slowFactor
slowFactor resets to 1.0 when slowTimer expires
Strongest slow wins if multiple sources applied.
```

## ⚡ Arc chain
```
chain_damage[n] = primary_damage × 0.65^n
Max 2 hops; each hop targets nearest unaffected enemy within chainRadius px.
```

## 💥 AOE splash
All enemies within `splashRadius` of impact point take full `damage`.

## 🛡️ Shield tower
Absorbs damage directed at adjacent towers (8 cells).
Recharges after `rechargeTime` seconds when shieldHp drops to 0.

---

## 🐾 Enemy superpowers

### Armored (first-hit absorption)
```
if armorActive → absorb hit, armorActive = false, return
```

### Berserker (speed boost)
```
if hp / maxHp < 0.40 and not yet triggered:
  speed ×= 2.0
  berserkerActive = true
```

### Regen (HP recovery)
```
hp = min(maxHp, hp + regenRate × dt)    [regenRate = 5 HP/s]
```

### Boss aura (ally damage reduction)
Applied each frame before any damage calculations:
```
for each boss b with hasAura=true:
  for each enemy e within 130px of b:
    e.auraMult = 0.8    (20% damage reduction)
```

---

## 🏘️ Village

### Dirt path cost
```
total_path_cost = dirtPathCost × number_of_blocks    [dirtPathCost = 400g]
```

### Unit spawn timer
```
spawnTimer  += dt; if spawnTimer  >= spawnSpeed  → spawn basic,  reset
robustTimer += dt; if robustTimer >= robustSpeed → spawn robust, reset
```
Spawn only when `village.connected = true`. No level requirement.

### Unit stats (from village unitStats × type multiplier)
```
unit.maxHp  = round(village.unitStats.hp     × base.hpMult)
unit.attack = round(village.unitStats.attack × base.attackMult)
unit.speed  = base.speed   (pixels/second, not affected by upgrades)
unit.range  = base.range
```

### Village upgrade cost
```
upgradeCosts = [500, 1000, 2000, 4000, 8000]   (indexed by current level 0-4)
```

---

## 🧙 Character power scaling

```
mult = [1.0, 1.5, 2.0][powerLevel − 1]
Power upgrade cost: Lv1→2 = 10,000g | Lv2→3 = 20,000g
```

Power effects are multiplied by `mult`. For slow effects (Oracle), a higher mult means a lower speed floor:
```
Oracle slow speed = max(0.05, 0.30 / mult)
```

---

## 🛣️ Movement

```
step_px = speed × slowFactor × CELL_SIZE × dt
CELL_SIZE = 40 px
```

Village units use pixel-space speed (no CELL_SIZE factor):
```
step_px = unit.speed × dt
```

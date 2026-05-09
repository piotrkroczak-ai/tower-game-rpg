# game_rules.md — Full game rules

---

## Objective
Prevent enemies from reaching the exit by placing and upgrading towers on the grid.
The path is randomly generated each new game.

---

## Grid
- 20 columns × 15 rows of 40px cells
- Enemy path cells are not buildable
- Village cell is not buildable

---

## Controls

| Key | Action |
|-----|--------|
| `1`–`7` | Select tower type |
| `Space` | Pause / unpause |
| `F` | Speed ×2 |
| `G` | Speed ×4 |
| `H` | Speed ×8 |
| `R` | Restart (on Game Over screen) |
| `Escape` | Cancel move / deselect |

---

## Characters

Choose one character before starting. Each has passive bonuses and a unique power.

| Character | Passive | Power type |
|-----------|---------|------------|
| Warrior | Tower HP +30%, defense +2 | Cooldown — fortify all towers |
| Engineer | Build cost −20%, repair −30% | Wave — free tower placement |
| Alchemist | Splash ×1.2 | Wave — bonus gold on kills |
| Ranger | Range +15%, fire rate +10% | Cooldown — overdrive (range+rate boost) |
| Pyromancer | Splash damage ×1.3, traps ×1.4 | Cooldown — combustion (large AOE) |
| Merchant | Sell value +20%, reward ×1.15 | Ultimate — market surge (mass gold) |
| Saboteur | Trap ×1.5, crit chance +10% | Cooldown — sabotage (multi-stun) |
| Oracle | Boss reward +50g | Cooldown — foresight (enemy slow) |
| Angel *(unlockable)* | Shield heal adjacent towers | Wave — revival charge |
| Lich *(unlockable)* | Soul shard AOE on kill | Cooldown — death pulse |

Powers can be upgraded: **Lv2 = 10,000g**, **Lv3 = 20,000g**. Effect scales ×1 / ×1.5 / ×2.

---

## Difficulty

| Setting | Start gold | Lives | Enemy HP | Enemy dmg | Kill reward | Build cost | Repair cost |
|---------|-----------|-------|----------|-----------|------------|------------|-------------|
| Easy | 150 | 20 | ×1.0 | ×0.6 | ×1.3 | ×1.0 | ×0.8 |
| Normal | 200 | 15 | ×1.7 | ×1.0 | ×1.0 | ×1.0 | ×1.0 |
| Hard | 200 | 10 | ×4.0 | ×1.5 | ×0.8 | ×2.0 | ×1.3 |

---

## Towers

| # | Tower | Cost | Damage | Range | Rate | Notes |
|---|-------|------|--------|-------|------|-------|
| 1 | Basic | 50g | 18 | 2.8c | 0.9/s | All-rounder |
| 2 | Sniper | 80g | 50 | 5.5c | 0.35/s | Long range single target |
| 3 | Slow | 70g | 7 | 2.4c | 1.1/s | −65% speed for 3.5s |
| 4 | Splash | 150g | 45 AOE | 3.2c | 0.25/s | Full damage in splash radius |
| 5 | Arc | 110g | 22+chain | 2.5c | 0.7/s | Chains ×0.65 per hop, 2 hops |
| 6 | Shield | 100g | — | — | — | Absorbs damage for 8 adjacent towers |
| 7 | Gold Mine | 200g | — | — | — | Generates 2–16 gold/s by level |

**Upgrade costs (Lv 1–5):** `buildCost × 2^(level−1)` — doubles each level.

**Extended levels (Lv 6–100):** requires global kill count threshold (100 kills to unlock, doubling per level). Each level adds +20% damage/fire rate, +5% range, +10% splash radius, +12% max HP. Costs `buildCost × 2^(level−5)` gold.

**Repair:** restores tower to full HP. Cost = `(buildCost/2) × level` (Lv1–5) or `totalInvested × 60%` (Lv6+).

**Sell:** refunds 50% of total invested gold.

**Move:** re-places tower on a new empty cell; charges 35% of total invested gold.

---

## Enemies

| Label | Name | HP | Speed | Reward | First appears | Special |
|-------|------|----|-------|--------|--------------|---------|
| *(red)* | Basic | 50 | 1.0 c/s | 10g | Wave 1 | — |
| F | Fast | 30 | 2.5 c/s | 15g | Wave 2 | — |
| T | Tank | 250 | 0.5 c/s | 30g | Wave 3 | — |
| ! | Boss | 1000 | 0.3 c/s | 100g | Wave 5 | Gold aura: nearby allies −20% damage taken |
| ❄ | Freezer | 70 | 0.9 c/s | 25g | Wave 5 | Freezes nearest tower for 2s |
| A | Armored | 65 | 1.0 c/s | 18g | Wave 3 | First hit absorbed entirely |
| B | Berserker | 38 | 2.5 c/s | 22g | Wave 4 | Speed ×2 below 40% HP |
| R | Regen | 300 | 0.5 c/s | 45g | Wave 6 | Regenerates +5 HP/s |

All stats scale with wave number: HP +8%/wave, speed +3%/wave (±15% / ±10% individual jitter).
A guaranteed Boss appears as the last enemy on every wave divisible by 5.

---

## Waves

- Click **Start Wave** to spawn enemies.
- Wave N spawns `12 + (N−1)×4` enemies.
- The button re-activates once all enemies in the current wave are dead or past the exit.
- Speed controls: F (×2), G (×4), H (×8).

---

## Path traps

Placed on enemy path cells for **15g each**. Trigger on first contact, then vanish. All cleared at wave end.

| Trap | Effect |
|------|--------|
| Spike | 35 damage |
| Web | −70% speed for 5s |
| Bomb | 70 AOE damage |

---

## Village

A village is placed automatically at game start (3+ cells from the enemy path).

1. **Select the village** → click **Build Path** to enter dirt-path mode.
2. **Lay dirt blocks** (400g each) adjacent to the village or existing dirt.
3. Once the path touches the enemy route, the village is **connected** and starts spawning units.
4. **Basic unit** spawns every 5s; **Robust unit** every 30s.
5. Units walk the dirt path to the junction, then chase the nearest enemy.

**Village upgrades** (click the village, then Upgrade):

| Level | Cost | Wave required | Bonus |
|-------|------|--------------|-------|
| Lv1 | 500g | Wave 10 | Random stat boost |
| Lv2 | 1,000g | Wave 20 | Random stat boost |
| Lv3 | 2,000g | Wave 30 | Random stat boost |
| Lv4 | 4,000g | Wave 40 | Random stat boost |
| Lv5 | 8,000g | Wave 50 | Random stat boost |

Each upgrade also opens one **equipment purchase slot** (20,000g → item added to inventory).
Stat boosts are random: HP / defense / spawn speed / attack damage.

---

## Equipment

The character panel (right side) shows 6 equipment slots and a 20-slot inventory.
Items are currently sourced from village upgrade purchase slots.

*(Full item drop system — boss drops, set bonuses — planned in Phase 2B-7b.)*

---

## End conditions

- **Lives reach 0** → Game Over, final score displayed. Press **R** to restart.
- No wave limit — survive as long as possible.

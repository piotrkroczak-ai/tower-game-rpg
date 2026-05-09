# game_rules.md — Full game rules

---

## 🎯 Objective

Prevent enemies from reaching the base by building defense towers.
Each enemy that gets through costs **1 life**. The game ends when lives reach 0.

---

## 🖥️ Interface

| Area | Description |
|------|-------------|
| Main canvas | 20×15 game grid |
| Tower panel | Tower type selection |
| Info bar | Selected tower stats, repair/upgrade |
| Top HUD | Gold, Score, Lives, Wave number, Bonus multiplier |
| "Start wave" button | Launches the next enemy wave |

---

## 🏗️ Building a tower

1. Click a tower type in the panel
2. Click an **empty cell** (not on the path, not occupied)
3. Cost is deducted from available gold
4. Cannot build if gold is insufficient
5. Cannot build on the enemy path

---

## ⬆️ Upgrading a tower

1. Click an existing tower to select it
2. The info bar shows its stats and upgrade cost
3. Click "Upgrade" if gold is sufficient
4. Maximum **5 levels** per tower
5. Each level increases damage, range, or rate (depending on type)

---

## 🔧 Repairing a tower

Enemies attack towers and can destroy them (HP reaches 0, tower shows ✕).
- Click the destroyed tower
- Click "Repair" — cost = `(base_cost / 2) × level`
- In Hard mode: repair costs +30%

---

## 🌊 Enemy waves

- Waves are launched manually with the "Start wave" button
- Enemies spawn in sequence from the path entry point
- Each wave is harder (more enemies, more HP, faster)
- Every **5 waves**: a Boss appears as the last enemy
- Between waves: gold and towers are kept

---

## 💀 Enemy types

| Enemy | Color | HP (easy) | Speed | Reward | Attack |
|-------|-------|-----------|-------|--------|--------|
| Basic | Red | 50 | 1.0 | 10 gold | Light melee |
| Fast | Orange | 30 | 2.5 | 15 gold | Fast, short range |
| Tank | Purple | 250 | 0.5 | 30 gold | Heavy strike |
| Boss | Black (red outline) | 1000 | 0.3 | 100 gold | Devastating |

*In Normal: HP and damage ×1.7. In Hard: HP ×4, damage ×3.*

---

## 🗼 Tower types

| Tower | Cost | Special |
|-------|------|---------|
| Basic (B) | 50 gold | Balanced, reliable |
| Sniper (S) | 80 gold | Long range, slow fire rate |
| Slow (R) | 70 gold | Reduces enemy speed |
| Splash (X) | 150 gold | AOE damage on impact |
| Electric Arc (É) | 110 gold | Chains to 2 nearby enemies |
| Shield (Ω) | 100 gold | Absorbs damage for 8 adjacent cells |
| Gold Mine (G) | 200 gold | Generates gold/s when enemies are on map |

---

## 🏆 Difficulty levels

| Mode | Enemy HP | Enemy damage | Tower cost | Repair | Starting gold | Lives |
|------|----------|-------------|------------|--------|---------------|-------|
| Easy | ×1.0 | ×1.0 | ×1.0 | ×1.0 | 150 | 20 |
| Normal | ×1.7 | ×1.7 | ×1.0 | ×1.0 | 200 | 15 |
| Hard | ×4.0 | ×3.0 | ×2.0 | ×1.3 | 200 | 10 |

---

## 📊 Score

- Each kill scores points based on the wave multiplier
- Wave multiplier: `1 + (wave - 1) × 0.2` (×1.0 wave 1, ×2.8 wave 10…)
- Final score displayed on Game Over screen

---

## ⌨️ Keyboard shortcuts

| Key | Action |
|-----|--------|
| `Space` | Pause / Resume |
| `F` | Toggle speed ×2 |
| `R` | Restart game |
| `1` | Select Basic tower |
| `2` | Select Sniper tower |
| `3` | Select Slow tower |
| `4` | Select Splash tower |
| `5` | Select Electric Arc tower |
| `6` | Select Shield tower |
| `7` | Select Gold Mine |

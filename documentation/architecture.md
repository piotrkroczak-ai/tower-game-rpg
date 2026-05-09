# architecture.md — Code architecture (Phase 2)

## Overview

```
index.html        loads scripts in dependency order, creates canvas
game.js           main loop, global state, rendering, interactions
core/
  pathfinder.js   generates path (waypoints + cell set)
  economy.js      pure functions: spend, earn gold, score, lives, difficulty config
  wave.js         WaveManager: spawn queue, timer, wave number
entities/
  enemy.js        Enemy class: waypoint movement, slow, attacks, rendering
  tower.js        Tower class: targeting, cooldown, firing, rendering, upgrades
  projectile.js   Projectile class: moves toward target, impact
```

## File dependencies

```
game.js
  ├── pathfinder.js  (generatePath, buildPathCells)
  ├── economy.js     (DIFFICULTY_CONFIG, createEconomy, spend, earnGold, addScore, loseLife)
  ├── enemy.js       (Enemy, ENEMY_CONFIG)
  ├── projectile.js  (Projectile)
  ├── tower.js       (Tower, TOWER_CONFIG)
  └── wave.js        (WaveManager)
```

Scripts are loaded in this order in index.html.
`game.js` is loaded last and references classes/functions from all others.

## Shared constant: CELL_SIZE

`CELL_SIZE = 40` is duplicated in `enemy.js` and `tower.js` (`TOWER_CELL_SIZE`).
Must stay consistent with `GRID_CONFIG.cellSize` in `game.js`.
Phase 3: extract into a shared `core/constants.js`.

## Game loop (game.js)

```
requestAnimationFrame → gameLoop(timestamp)
  → dt = min((timestamp - lastTime) / 1000, 0.1)
  → if !paused: update(dt × gameSpeed)
      → waveManager.update(dt)    → new enemies
      → enemy.update(dt)           → movement
      → enemy.updateAttack(dt)     → attacks towers
      → tower.update(dt, enemies)  → fire → Projectile
      → projectile.update(dt)      → impact → takeDamage / chain
      → kill rewards + cleanup
  → draw()
      → drawGrid, drawPath, towers, enemies, projectiles, effects
  → updateUI()
```

## Global state (game.js)

| Variable | Type | Role |
|----------|------|------|
| `waypoints` | Array | ordered waypoint list |
| `pathCells` | Set | cells occupied by the path |
| `enemies` | Array\<Enemy\> | active enemies on the field |
| `towers` | Array\<Tower\> | placed towers |
| `projectiles` | Array\<Projectile\> | projectiles in flight |
| `effects` | Array | visual effects (splash ring, arc lightning) |
| `economy` | Object | gold, score, lives |
| `waveManager` | WaveManager | wave management |
| `gameOver` | boolean | true = game ended |
| `paused` | boolean | true = game paused |
| `gameSpeed` | number | 1 or 2 (×2 speed mode) |
| `currentDifficulty` | string | 'easy' \| 'normal' \| 'hard' |

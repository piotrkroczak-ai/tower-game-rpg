// game.js — Main loop, systems: enemy attacks, shield, gold mine, pause, difficulty

// ─── Config ───────────────────────────────────────────────────────────────────
const GRID_CONFIG = { cols: 20, rows: 15, cellSize: 40 };

// ─── Global state ─────────────────────────────────────────────────────────────
let canvas, ctx;
let waypoints = [], pathCells = null;
let enemies = [], towers = [], projectiles = [], effects = [];
let economy = null, waveManager = null;
let gameOver = false, paused = false;
let lastTime = null, gameSpeed = 1;
let currentDifficulty     = 'easy';
let selectedTowerType     = 'basic';
let selectedTowerInstance = null;
let movingTower           = null; // tower picked up for relocation
let movingTowerOrigin     = null; // {col, row} of original position
let traps             = [];   // active Trap instances on path cells
let selectedTrapType  = null; // null = tower mode; 'spike'|'web'|'bomb' = trap mode

// ── Character system ───────────────────────────────────────────────────────────
let selectedCharacter  = 'warrior';
let characterXp        = 0;
let charBonuses        = { towerCostMult:1, towerHpMult:1, towerRangeMult:1,
                           upgradeCostMult:1, killRewardMult:1, startingGoldBonus:0,
                           goldMineMult:1, sellRatio:0.5, trapCost:15,
                           trapEffectMult:1, bossBonusGold:0,
                           splashDamageMult:1, splashRadiusMult:1 };
let reviveCharges      = 0;
let reviveMode         = false;
let _lastWaveInProgress  = false;
let _lastCharPanelLevel  = 0;

// ── Village system ────────────────────────────────────────────────────────────
let village        = null;   // Village instance (placed at game start)
let villageUnits   = [];     // VillageUnit[]
let buildingPath   = false;  // dirt-path placement mode
let selectedVillage= false;  // village info panel visible
let gameKills            = 0;      // total enemies killed this game (for extended tower levels)
let _bossDroppedThisWave = false;  // prevents multiple drops from the same wave's boss
let _tutorialMode   = false;  // tutorial: 50k bonus gold, no tower damage
let _autoSaveSlot   = 0;      // toggles 0/1 for rolling auto-saves

// ── Display preferences ────────────────────────────────────────────────────────
const DISPLAY_PREFS_KEY = 'td_display_prefs';
let _displayPrefs = { showTips: true, showXpBar: true, showDiffLabel: true, showLegend: true };

function _loadDisplayPrefs() {
  try {
    const raw = localStorage.getItem(DISPLAY_PREFS_KEY);
    if (raw) _displayPrefs = Object.assign(_displayPrefs, JSON.parse(raw));
  } catch {}
}

function _saveDisplayPrefs() {
  try { localStorage.setItem(DISPLAY_PREFS_KEY, JSON.stringify(_displayPrefs)); } catch {}
}

function applyDisplayPrefs() {
  const tips   = document.getElementById('tips-block');
  const xpBar  = document.getElementById('xp-bar-row');
  const diffItem = document.getElementById('hud-diff-item');
  const legend = document.getElementById('legend');
  if (tips)    tips.style.display     = _displayPrefs.showTips      ? '' : 'none';
  if (xpBar)   xpBar.style.display    = _displayPrefs.showXpBar     ? 'flex' : 'none';
  if (diffItem) diffItem.style.display = _displayPrefs.showDiffLabel ? '' : 'none';
  if (legend)  legend.style.display   = _displayPrefs.showLegend    ? '' : 'none';
  _syncDisplaySettingsUI();
}

function toggleDisplayPref(key) {
  _displayPrefs[key] = !_displayPrefs[key];
  _saveDisplayPrefs();
  applyDisplayPrefs();
}

function _syncDisplaySettingsUI() {
  const map = [
    ['pref-tips',      'showTips',       'Tips'],
    ['pref-xpbar',     'showXpBar',      'XP Bar'],
    ['pref-difflabel', 'showDiffLabel',  'Diff. Label'],
    ['pref-legend',    'showLegend',     'Legend'],
  ];
  for (const [id, key, label] of map) {
    const btn = document.getElementById(id);
    if (!btn) continue;
    const on = _displayPrefs[key];
    btn.textContent = `${label}: ${on ? 'ON' : 'OFF'}`;
    btn.classList.toggle('toggle-off', !on);
  }
}

// ── Power system ──────────────────────────────────────────────────────────────
let powerCooldownTimer   = 0;     // seconds until 30s power ready again
let powerWaveAvailable   = true;  // wave power not yet used this wave
let ultimateWaveCooldown = 0;     // waves until ultimate ready (0 = ready)
let ultimateUnlocked     = false; // true after wave 100 reached (per char, localStorage)
let targetingPower       = null;  // null | 'combustion' | 'raise_dead'
let _powerLevels         = { cooldown: 1, wave: 1, ultimate: 1 }; // per-run upgrades (1-3)

let _pe = { // active power effects
  projectileDmgMult: 1, projectileDmgTimer: 0,
  killBoostMult: 1,     killBoostTimer: 0,
  killBoostWave: false, killBoostWaveMult: 2,
  noTowerDamage: false, noTowerDamageTimer: 0,
  freeBuildCount: 0,
  freeTrapsCount: 0,
  fortKnoxActive: false,
  charmedEnemies: [],   // [{enemy, timer, atkTimer}]
};

// ─── Init ─────────────────────────────────────────────────────────────────────

function init() {
  canvas = document.getElementById('gameCanvas');
  ctx    = canvas.getContext('2d');
  canvas.width  = GRID_CONFIG.cols * GRID_CONFIG.cellSize;
  canvas.height = GRID_CONFIG.rows * GRID_CONFIG.cellSize;
  canvas.addEventListener('click',     onCanvasClick);
  canvas.addEventListener('mousemove', onCanvasMouseMove);
  canvas.addEventListener('mouseleave', () => { hideTooltip(); _canvasHoverVillage = false; });
  migrateOrCreateDefault();
  _loadDisplayPrefs();
  applyDisplayPrefs();
  initCharPanel();
  updatePowerPanel();
  showMainMenu();
}

function newGame() {
  waypoints   = generatePath();
  pathCells   = buildPathCells(waypoints);
  enemies     = [];
  towers      = [];
  projectiles = [];
  effects     = [];
  economy     = createEconomy(DIFFICULTY_CONFIG[currentDifficulty]);
  waveManager = new WaveManager(waypoints, DIFFICULTY_CONFIG[currentDifficulty].enemyHpMult);
  gameOver    = false;
  paused      = false;
  lastTime    = null;

  selectedTowerInstance = null;
  movingTower           = null;
  movingTowerOrigin     = null;
  traps                 = [];
  selectedTrapType      = null;
  reviveCharges         = 0;
  reviveMode            = false;
  _lastWaveInProgress   = false;
  _lastCharPanelLevel   = 0;
  village               = _placeVillage();
  villageUnits          = [];
  buildingPath          = false;
  selectedVillage       = false;
  gameKills             = 0;
  _bossDroppedThisWave  = false;

  powerCooldownTimer   = 0;
  powerWaveAvailable   = true;
  ultimateWaveCooldown = 0;
  targetingPower       = null;
  _pe = {
    projectileDmgMult: 1, projectileDmgTimer: 0,
    killBoostMult: 1,     killBoostTimer: 0,
    killBoostWave: false, killBoostWaveMult: 2,
    noTowerDamage: false, noTowerDamageTimer: 0,
    freeBuildCount: 0, freeTrapsCount: 0,
    fortKnoxActive: false, charmedEnemies: [],
  };
  _powerLevels = { cooldown: 1, wave: 1, ultimate: 1 };
  ultimateUnlocked = !!(loadActiveProfile()?.ultUnlocks?.[selectedCharacter]);
  document.body.classList.remove('move-mode');
  document.body.classList.remove('targeting-power');
  document.querySelectorAll('.sidebar-trap-btn').forEach(b => b.classList.remove('active'));

  // Apply character starting gold bonus
  if (charBonuses.startingGoldBonus > 0) earnGold(economy, charBonuses.startingGoldBonus);
  if (_tutorialMode) {
    earnGold(economy, 50000);
    showMessage('📖 Tutorial mode — 50,000 starting gold, towers are indestructible. Good luck!');
  }

  _syncPauseBtn();
  updateTowerInfoPanel();
  updateUI();
  requestAnimationFrame(gameLoop);
}

// ─── Game loop ────────────────────────────────────────────────────────────────

function gameLoop(timestamp) {
  if (lastTime === null) lastTime = timestamp;
  const rawDt = Math.min((timestamp - lastTime) / 1000, 0.1);
  lastTime = timestamp;

  if (!paused) update(rawDt * gameSpeed);
  draw();
  updateUI();

  if (!gameOver) requestAnimationFrame(gameLoop);
}

// ─── Update ───────────────────────────────────────────────────────────────────

function update(dt) {
  // Spawn
  enemies.push(...waveManager.update(dt));

  // Boss aura: recompute auraMult for all enemies each frame
  for (const e of enemies) e.auraMult = 1.0;
  for (const boss of enemies) {
    if (!boss.alive || !boss.hasAura) continue;
    for (const e of enemies) {
      if (!e.alive || e === boss) continue;
      if (Math.hypot(e.x - boss.x, e.y - boss.y) < 130) e.auraMult = 0.8;
    }
  }

  // Enemies: movement + tower attacks
  const dmgMult = DIFFICULTY_CONFIG[currentDifficulty].enemyDamageMult;
  for (const e of enemies) {
    if (e.charmed) continue; // charmed: frozen in place, handled by _pe.charmedEnemies tick
    e.update(dt);
    if (e.reached) {
      if (loseLife(economy)) { gameOver = true; return; }
    }
    const atk = e.updateAttack(dt, towers);
    if (atk) applyDamageToTower(atk.target, Math.round(atk.damage * dmgMult), atk);
  }

  // Towers: fire
  for (const t of towers) {
    const proj = t.update(dt, enemies);
    if (proj) {
      if (_pe.projectileDmgMult !== 1) proj.damage = Math.round(proj.damage * _pe.projectileDmgMult);
      projectiles.push(proj);
    }
  }

  // Gold mine: generates gold only when enemies are present on the map
  const hasEnemies = enemies.some(e => e.alive);
  for (const t of towers) {
    if (t.type !== 'goldmine' || t.disabled || !hasEnemies) continue;
    t.goldTimer += dt;
    if (t.goldTimer >= 1) {
      earnGold(economy, Math.round(TOWER_CONFIG.goldmine.goldPerSecond[t.level] * charBonuses.goldMineMult * (1 + equipBonuses.goldMineMult)));
      t.goldTimer -= 1;
    }
  }

  // Angel: active shield towers heal all adjacent towers (70% maxHp over 30s)
  if (selectedCharacter === 'angel') {
    for (const st of towers) {
      if (st.type !== 'shield' || !st.shieldActive) continue;
      for (const t of towers) {
        if (t.disabled) continue;
        if (Math.abs(t.col - st.col) <= 1 && Math.abs(t.row - st.row) <= 1) {
          t.hp = Math.min(t.maxHp, t.hp + (t.maxHp * 0.70 / 30) * dt);
        }
      }
    }
  }

  // Equipment: continuous self-repair
  if (equipBonuses.selfRepairRate > 0) {
    for (const t of towers) {
      if (!t.disabled) t.hp = Math.min(t.maxHp, t.hp + equipBonuses.selfRepairRate * dt);
    }
  }

  // ── Power effect timers ──
  if (powerCooldownTimer > 0) powerCooldownTimer = Math.max(0, powerCooldownTimer - dt);
  if (_pe.projectileDmgTimer > 0) { _pe.projectileDmgTimer -= dt; if (_pe.projectileDmgTimer <= 0) _pe.projectileDmgMult = 1; }
  if (_pe.killBoostTimer     > 0) { _pe.killBoostTimer     -= dt; if (_pe.killBoostTimer     <= 0) _pe.killBoostMult     = 1; }
  if (_pe.noTowerDamageTimer > 0) { _pe.noTowerDamageTimer -= dt; if (_pe.noTowerDamageTimer <= 0) _pe.noTowerDamage     = false; }

  // ── Charmed enemies: tick and attack nearby foes ──
  for (const ce of _pe.charmedEnemies) {
    ce.timer -= dt;
    ce.atkTimer = (ce.atkTimer || 0) + dt;
    if (ce.atkTimer >= 1) {
      ce.atkTimer = 0;
      let best = null, minD = Infinity;
      for (const e of enemies) {
        if (!e.alive || e.charmed) continue;
        const d = Math.hypot(e.x - ce.enemy.x, e.y - ce.enemy.y);
        if (d <= 80 && d < minD) { minD = d; best = e; }
      }
      if (best) best.takeDamage(25);
    }
    if (ce.timer <= 0) ce.enemy.charmed = false;
  }
  _pe.charmedEnemies = _pe.charmedEnemies.filter(ce => ce.timer > 0 && ce.enemy.alive);

  // Projectiles
  for (const proj of projectiles) {
    proj.update(dt);
    if (proj.impacted) {
      if (proj.isSplash) {
        for (const e of enemies) {
          if (!e.alive) continue;
          if (Math.hypot(e.x - proj.impactX, e.y - proj.impactY) <= proj.splashRadius) {
            e.takeDamage(proj.damage);
          }
        }
        addEffect(proj.impactX, proj.impactY, proj.splashRadius);
      }
      if (proj.slowAmount > 0 && !proj.isSplash && proj.target) {
        proj.target.applySlow(proj.slowAmount, proj.slowDuration);
      }
      if (proj.isArc && proj.chainJumps > 0) {
        _processArcChain(
          proj.impactX, proj.impactY,
          Math.round(proj.damage * proj.chainDamageRatio),
          proj.chainRadius, proj.chainJumps,
          proj.chainDamageRatio,
          new Set(proj.target ? [proj.target] : [])
        );
      }
      proj.impacted = false;
    }
  }

  // Trap triggers
  for (const trap of traps) {
    const hit = trap.tryTrigger(enemies);
    if (hit) processTrapHit(hit);
  }
  traps = traps.filter(t => t.active);

  // Kill rewards (with difficulty + character multipliers)
  const rewardMult = DIFFICULTY_CONFIG[currentDifficulty].enemyRewardMult;
  for (const e of enemies) {
    if (!e.alive && !e.reached && !e._rewarded) {
      e._rewarded = true;
      const killMult = charBonuses.killRewardMult * _pe.killBoostMult * (_pe.killBoostWave ? _pe.killBoostWaveMult : 1) * (1 + equipBonuses.killRewardMult);
      earnGold(economy, Math.round(e.reward * rewardMult * killMult));
      if (e.type === 'boss' && charBonuses.bossBonusGold > 0) earnGold(economy, charBonuses.bossBonusGold);
      addScore(economy, ECONOMY_CONFIG.scoreKillBase, waveManager.multiplier);
      _creditKill(e);
      gameKills++;
      characterXp += CHARACTER_XP[e.type] || 10;
      // Lich: 15% chance to spawn a soul shard on enemy death
      if (selectedCharacter === 'lich' && Math.random() < 0.15) _spawnSoulShard(e.x, e.y);
      // Boss drop: every 5th wave boss drops one equipment item
      if (e.type === 'boss' && waveManager.waveNumber % 5 === 0 && !_bossDroppedThisWave) {
        _bossDroppedThisWave = true;
        const drop = getRandomDropItem();
        const freeSlot = inventory.findIndex(s => s === null);
        if (freeSlot !== -1) {
          inventory[freeSlot] = drop;
          if (typeof _refreshInventoryUI === 'function') _refreshInventoryUI();
          showMessage(`🎁 Boss dropped ${drop.icon} ${drop.name}! Check your inventory.`);
        } else {
          earnGold(economy, ITEM_SELL_PRICE);
          showMessage(`🎁 Boss drop: inventory full — +${ITEM_SELL_PRICE}g instead.`);
        }
      }
    }
  }

  // Village unit updates + spawning
  const waveActive = waveManager.active || enemies.length > 0;
  if (waveActive) {
    for (const u of villageUnits) u.update(dt, enemies);
  }
  villageUnits = villageUnits.filter(u => u.alive);

  if (village && waveActive) {
    const toSpawn = village.tick(dt);
    for (const type of toSpawn) {
      const basicCount  = villageUnits.filter(u => u.type === 'basic').length;
      const robustCount = villageUnits.filter(u => u.type === 'robust').length;
      if (type === 'basic'  && basicCount  >= 4) continue; // max 4 basics
      if (type === 'robust' && robustCount >= 1) continue; // max 1 robust

      // Build full path: dirt path → junction → reverse along enemy route toward spawn
      const dirtPath = village.orderedPath.slice(1);
      const jc = village.junctionCell ? village.junctionCell.col : -1;
      const jr = village.junctionCell ? village.junctionCell.row : -1;
      const junctionPos = { x: jc * 40 + 20, y: jr * 40 + 20 };
      let entryIdx = 0, minD = Infinity;
      for (let i = 0; i < waypoints.length; i++) {
        const d = Math.hypot(junctionPos.x - (waypoints[i].col * 40 + 20),
                             junctionPos.y - (waypoints[i].row * 40 + 20));
        if (d < minD) { minD = d; entryIdx = i; }
      }
      // Reverse: from junction back to enemy spawn (index 0)
      const enemyPart = waypoints.slice(0, entryIdx + 1).reverse()
                          .map(wp => ({ x: wp.col * 40 + 20, y: wp.row * 40 + 20 }));
      const fullPath  = [...dirtPath, ...enemyPart];

      villageUnits.push(new VillageUnit(type, village.x, village.y, fullPath, village.unitStats, junctionPos));
    }
  }

  // Visual effects
  for (const fx of effects) fx.timer -= dt;
  effects     = effects.filter(fx => fx.timer > 0);
  enemies     = enemies.filter(e => e.alive);
  projectiles = projectiles.filter(p => p.alive);

  // Wave-end detection: triggers once when the last enemy clears
  const waveInProgress = waveManager.active || enemies.length > 0;
  if (_lastWaveInProgress && !waveInProgress && waveManager.waveNumber > 0) onWaveEnd();
  _lastWaveInProgress = waveInProgress;
}

/**
 * Applies damage to a tower, routing through an adjacent shield first if present.
 * @param {Tower}  tower
 * @param {number} damage
 */
function applyDamageToTower(tower, damage, opts = {}) {
  if (_pe.noTowerDamage || _tutorialMode) return;
  if (opts.freeze) { tower.frozenTimer = Math.max(tower.frozenTimer, opts.freezeDuration || 2); return; }
  for (const t of towers) {
    if (t === tower) continue;
    if (t.isShielding && t.isShielding(tower.col, tower.row)) {
      t.absorbWithShield(damage);
      return;
    }
  }
  const reduced = equipBonuses.damageReduction > 0
    ? Math.max(1, Math.round(damage * (1 - equipBonuses.damageReduction)))
    : damage;
  tower.takeDamage(reduced);
}

function _creditKill(enemy) {
  let best = null, minD = Infinity;
  for (const t of towers) {
    const d = Math.hypot(t.x - enemy.x, t.y - enemy.y);
    if (d < minD) { minD = d; best = t; }
  }
  if (best) best.kills++;
}

function addEffect(x, y, radius) {
  effects.push({ x, y, radius, timer: 0.45, maxTimer: 0.45 });
}

function addArcEffect(x1, y1, x2, y2) {
  const segs = 5;
  const pts  = [{ x: x1, y: y1 }];
  for (let i = 1; i < segs; i++) {
    const t  = i / segs;
    pts.push({
      x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * 18,
      y: y1 + (y2 - y1) * t + (Math.random() - 0.5) * 18,
    });
  }
  pts.push({ x: x2, y: y2 });
  effects.push({ type: 'arc', pts, timer: 0.28, maxTimer: 0.28 });
}

/**
 * Applies a triggered trap's effect to enemies.
 * @param {{ trapType: string, enemy: Enemy, x: number, y: number }} hit
 */
function processTrapHit({ trapType, enemy, x, y }) {
  const cfg = TRAP_CONFIG[trapType];
  const em  = charBonuses.trapEffectMult;
  if (trapType === 'spike') {
    enemy.takeDamage(Math.round(cfg.damage * em));
  } else if (trapType === 'web') {
    enemy.applySlow(cfg.slowAmount, cfg.slowDuration * em);
  } else if (trapType === 'bomb') {
    for (const e of enemies) {
      if (!e.alive) continue;
      if (Math.hypot(e.x - x, e.y - y) <= cfg.splashRadius) e.takeDamage(Math.round(cfg.damage * em));
    }
    addEffect(x, y, cfg.splashRadius);
  }
}

/** Lich: AOE burst when an enemy dies. */
function _spawnSoulShard(x, y) {
  const r = 60, dmg = 25;
  for (const e of enemies) {
    if (e.alive && Math.hypot(e.x - x, e.y - y) <= r) e.takeDamage(dmg);
  }
  effects.push({ type: 'shard', x, y, radius: r, timer: 0.4, maxTimer: 0.4 });
}

/** Called once when a wave fully clears (all enemies dead/leaked). */
function onWaveEnd() {
  traps = []; // clear unused traps

  // Reset wave-based power effects
  _pe.killBoostWave  = false;
  _pe.fortKnoxActive = false;
  _pe.freeBuildCount = 0;
  _pe.freeTrapsCount = 0;
  powerWaveAvailable = true;
  _bossDroppedThisWave = false;
  // Fortune set bonus: grant free tower placement for next wave
  if (equipBonuses.freeTowerWave > 0) _pe.freeBuildCount += equipBonuses.freeTowerWave;

  // Decrement ultimate wave cooldown
  if (ultimateUnlocked && ultimateWaveCooldown > 0) ultimateWaveCooldown--;

  updatePowerPanel();

  // Auto-save between waves (rolling 2 slots)
  if (economy && waveManager && waveManager.waveNumber > 0) {
    const slotKey = `auto${_autoSaveSlot}`;
    _autoSaveSlot = 1 - _autoSaveSlot;
    saveGameSlot(slotKey, serializeGameState());
  }

  // Angel revival charges
  if (selectedCharacter !== 'angel') return;
  const charges = Math.floor(xpToLevel(characterXp) / 5);
  if (charges <= 0) return;
  const hasDamagedOrDead = towers.some(t => t.disabled || t.hp < t.maxHp);
  if (!hasDamagedOrDead) return;
  reviveCharges = charges;
  reviveMode    = true;
  showMessage(`✨ Angel: ${charges} revival charge${charges > 1 ? 's' : ''} — click a tower to revive/heal · Esc to skip`);
  updateTowerInfoPanel();
}

function _processArcChain(fromX, fromY, damage, chainRadius, jumpsLeft, ratio, visited) {
  if (jumpsLeft <= 0 || damage < 1) return;
  const candidates = [];
  for (const e of enemies) {
    if (!e.alive || visited.has(e)) continue;
    const d = Math.hypot(e.x - fromX, e.y - fromY);
    if (d <= chainRadius) candidates.push({ e, d });
  }
  candidates.sort((a, b) => a.d - b.d);
  for (const { e } of candidates.slice(0, 2)) {
    addArcEffect(fromX, fromY, e.x, e.y);
    e.takeDamage(damage);
    visited.add(e);
    _processArcChain(e.x, e.y, Math.round(damage * ratio), chainRadius, jumpsLeft - 1, ratio, visited);
  }
}

// ─── Rendering ────────────────────────────────────────────────────────────────

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();
  drawPath();

  if (village) village.draw(ctx);
  for (const u of villageUnits) u.draw(ctx);

  for (const trap of traps) trap.draw(ctx);

  for (const t of towers) {
    const sel = selectedTowerInstance && t.col === selectedTowerInstance.col && t.row === selectedTowerInstance.row;
    t.draw(ctx, sel);
  }

  // Ghost outline at origin while a tower is being relocated
  if (movingTower && movingTowerOrigin) {
    const cs = GRID_CONFIG.cellSize;
    ctx.globalAlpha = 0.4;
    ctx.strokeStyle = '#f39c12';
    ctx.lineWidth   = 2;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(movingTowerOrigin.col * cs + 2, movingTowerOrigin.row * cs + 2, cs - 4, cs - 4);
    ctx.setLineDash([]);
    ctx.globalAlpha = 1.0;
  }

  for (const e of enemies) {
    e.draw(ctx);
    if (e.charmed) {
      ctx.beginPath();
      ctx.arc(e.x, e.y, (e.radius || 9) + 6, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(155,89,182,0.85)';
      ctx.lineWidth   = 2.5;
      ctx.stroke();
    }
  }
  for (const proj of projectiles) proj.draw(ctx);
  for (const fx   of effects)     _drawEffect(ctx, fx);

  if (paused)   _drawPauseOverlay();
  if (gameOver) _drawGameOver();
}

function drawGrid() {
  const { cols, rows, cellSize: cs } = GRID_CONFIG;
  ctx.fillStyle = '#1a252f';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#2c3e50'; ctx.lineWidth = 0.5;
  for (let c = 0; c < cols; c++)
    for (let r = 0; r < rows; r++) {
      if (pathCells && pathCells.has(`${c},${r}`)) continue;
      ctx.strokeRect(c * cs, r * cs, cs, cs);
    }
}

function drawPath() {
  const cs = GRID_CONFIG.cellSize;
  ctx.fillStyle = '#7f6000';
  for (const key of pathCells) {
    const [c, r] = key.split(',').map(Number);
    ctx.fillRect(c * cs + 1, r * cs + 1, cs - 2, cs - 2);
  }
  if (waypoints.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(waypoints[0].col * cs + cs / 2, waypoints[0].row * cs + cs / 2);
  for (let i = 1; i < waypoints.length; i++)
    ctx.lineTo(waypoints[i].col * cs + cs / 2, waypoints[i].row * cs + cs / 2);
  ctx.strokeStyle = 'rgba(255,200,50,0.3)'; ctx.lineWidth = 2; ctx.stroke();
  _drawMarker(waypoints[0],                    '#2ecc71', 'S');
  _drawMarker(waypoints[waypoints.length - 1], '#e74c3c', 'E');
}

function _drawMarker(wp, color, label) {
  const cs = GRID_CONFIG.cellSize, cx = wp.col * cs + cs / 2, cy = wp.row * cs + cs / 2;
  ctx.beginPath(); ctx.arc(cx, cy, 9, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 8px monospace';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, cy);
}

function _drawEffect(ctx, fx) {
  const alpha = fx.timer / fx.maxTimer;
  if (fx.type === 'shard') {
    ctx.beginPath();
    ctx.arc(fx.x, fx.y, fx.radius * (0.4 + 0.6 * (1 - alpha)), 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(155,89,182,${alpha * 0.9})`;
    ctx.lineWidth   = 2.5;
    ctx.fillStyle   = `rgba(155,89,182,${alpha * 0.12})`;
    ctx.fill(); ctx.stroke();
    return;
  }
  if (fx.type === 'arc') {
    ctx.beginPath();
    ctx.moveTo(fx.pts[0].x, fx.pts[0].y);
    for (let i = 1; i < fx.pts.length; i++) ctx.lineTo(fx.pts[i].x, fx.pts[i].y);
    ctx.strokeStyle = `rgba(0,210,255,${alpha * 0.9})`;
    ctx.lineWidth   = 2.5 * alpha + 0.5;
    ctx.shadowColor = `rgba(0,210,255,${alpha})`;
    ctx.shadowBlur  = 8;
    ctx.stroke();
    ctx.shadowBlur  = 0;
    return;
  }
  ctx.beginPath(); ctx.arc(fx.x, fx.y, fx.radius * (0.9 + 0.2 * (1 - alpha)), 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(230,126,34,${alpha * 0.95})`; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle   = `rgba(230,126,34,${alpha * 0.15})`; ctx.fill();
}

function _drawPauseOverlay() {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#f1c40f'; ctx.font = 'bold 40px monospace';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('⏸ PAUSED', canvas.width / 2, canvas.height / 2);
}

function _drawGameOver() {
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#e74c3c'; ctx.font = 'bold 48px monospace';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('GAME OVER', canvas.width / 2, canvas.height / 2 - 30);
  ctx.fillStyle = '#ecf0f1'; ctx.font = '22px monospace';
  ctx.fillText(`Score: ${economy.score}`, canvas.width / 2, canvas.height / 2 + 20);
  ctx.fillText('Press R to restart', canvas.width / 2, canvas.height / 2 + 56);
}

// ─── Interactions ─────────────────────────────────────────────────────────────

function onCanvasClick(e) {
  if (gameOver || paused) return;
  const rect = canvas.getBoundingClientRect();
  const px   = e.clientX - rect.left;
  const py   = e.clientY - rect.top;
  const col  = Math.floor(px / GRID_CONFIG.cellSize);
  const row  = Math.floor(py / GRID_CONFIG.cellSize);

  // ── Targeting power (Combustion / Raise Dead) ──
  if (targetingPower) { _resolveTargetingPower(px, py); return; }

  // ── Revive mode (Angel) ──
  if (reviveMode && reviveCharges > 0) {
    const target = towers.find(t => t.col === col && t.row === row);
    if (!target) { showMessage("Click on a tower to revive or heal it."); return; }
    if (!target.disabled && target.hp >= target.maxHp) { showMessage("Tower is already at full HP!"); return; }
    if (target.disabled) { target.repair(); }
    else                 { target.hp = target.maxHp; }
    reviveCharges--;
    const left = reviveCharges;
    showMessage(left > 0
      ? `✨ Tower restored! (${left} charge${left > 1 ? 's' : ''} left)`
      : '✨ All revival charges used.');
    if (reviveCharges <= 0) reviveMode = false;
    updateTowerInfoPanel();
    return;
  }

  // ── Move mode: place the held tower ──
  if (movingTower) {
    if (!canBuildAt(col, row)) { showMessage("Can't place here!"); return; }
    const cost = movingTower.moveValue();
    if (!spend(economy, cost)) { showMessage(`Not enough gold to move! (${cost} gold)`); return; }
    movingTower.col = col;
    movingTower.row = row;
    movingTower.x   = col * GRID_CONFIG.cellSize + GRID_CONFIG.cellSize / 2;
    movingTower.y   = row * GRID_CONFIG.cellSize + GRID_CONFIG.cellSize / 2;
    towers.push(movingTower);
    movingTower       = null;
    movingTowerOrigin = null;
    document.body.classList.remove('move-mode');
    updateTowerInfoPanel();
    return;
  }

  // ── Trap placement mode ──
  if (selectedTrapType) {
    if (!pathCells.has(`${col},${row}`)) { showMessage("Traps must be placed on path cells!"); return; }
    if (traps.some(t => t.col === col && t.row === row)) { showMessage("Already a trap here!"); return; }
    if (_pe.freeTrapsCount > 0) {
      _pe.freeTrapsCount--;
    } else {
      const tc = charBonuses.trapCost;
      if (!spend(economy, tc)) { showMessage(`Not enough gold! (${tc} gold required)`); return; }
    }
    traps.push(new Trap(selectedTrapType, col, row));
    return;
  }

  // ── Village selection ──
  if (village && col === village.col && row === village.row) {
    selectedVillage = true; selectedTowerInstance = null;
    updateTowerInfoPanel(); updateVillageInfoPanel(); return;
  }

  // ── Dirt path building ──
  if (buildingPath && village) {
    if (pathCells.has(`${col},${row}`)) { showMessage("Path cells are reserved for enemies."); return; }
    if (towers.find(t => t.col === col && t.row === row)) { showMessage("A tower occupies this cell."); return; }
    if (village.col === col && village.row === row) { showMessage("That's the village!"); return; }
    if (!village.canPlaceDirt(col, row)) { showMessage("Must connect to the village or existing dirt path."); return; }
    if (village.dirtCells.some(c => c.col === col && c.row === row)) { showMessage("Dirt block already here."); return; }
    if (!spend(economy, VILLAGE_CONFIG.dirtPathCost)) { showMessage(`Need ${VILLAGE_CONFIG.dirtPathCost}g per dirt block.`); return; }
    village.addDirtCell(col, row);
    showMessage(village.connected ? "✓ Village connected to the enemy route!" : "Dirt path extended. Keep going…");
    updateVillageInfoPanel();
    return;
  }

  // ── Normal build mode ──
  const existing = towers.find(t => t.col === col && t.row === row);
  if (existing) { selectedTowerInstance = existing; selectedVillage = false; updateTowerInfoPanel(); updateVillageInfoPanel(); return; }

  selectedTowerInstance = null;
  selectedVillage = false;
  updateTowerInfoPanel();
  updateVillageInfoPanel();
  if (!canBuildAt(col, row)) return;

  // Gold mine limit check
  if (selectedTowerType === 'goldmine') {
    const count = goldMineCount();
    const limit = goldMineLimit();
    if (count >= limit) {
      showMessage(`Gold mine limit: ${count}/${limit} (unlocks more after wave 10)`);
      return;
    }
  }

  const baseCost = TOWER_CONFIG[selectedTowerType].cost;
  let cost = Math.round(baseCost * DIFFICULTY_CONFIG[currentDifficulty].towerCostMult * charBonuses.towerCostMult);
  if (_pe.fortKnoxActive) cost = Math.min(cost, 10);
  if (_pe.freeBuildCount > 0) {
    _pe.freeBuildCount--;
  } else if (!spend(economy, cost)) {
    showMessage(`Not enough gold! (${cost} gold required)`);
    return;
  }
  const newTower = new Tower(selectedTowerType, col, row);
  newTower.totalInvested = cost;
  applyCharBonusToTower(newTower);
  applyEquipBonusToTower(newTower);
  towers.push(newTower);
}

// ─── Character helpers ────────────────────────────────────────────────────────

/** Builds the bonus object for the given character ID. */
function buildCharBonuses(id) {
  const defaults = {
    towerCostMult:1, towerHpMult:1, towerRangeMult:1,
    upgradeCostMult:1, killRewardMult:1, startingGoldBonus:0,
    goldMineMult:1, sellRatio:0.5, trapCost:15,
    trapEffectMult:1, bossBonusGold:0,
    splashDamageMult:1, splashRadiusMult:1,
  };
  const cfg = CHARACTER_CONFIG[id];
  return cfg ? Object.assign(defaults, cfg.bonuses) : defaults;
}

/** Applies equipment stat bonuses to a freshly built tower. */
function applyEquipBonusToTower(t) {
  const eb = equipBonuses;
  if (eb.towerHpMult) {
    t.maxHp = Math.round(t.maxHp * (1 + eb.towerHpMult));
    t.hp    = t.maxHp;
  }
  if (eb.towerDamageMult && t.damage) t.damage = Math.round(t.damage * (1 + eb.towerDamageMult));
  if (eb.towerRangeMult)              t.range  = Math.round(t.range  * (1 + eb.towerRangeMult));
}

/** Applies character stat bonuses to a freshly built tower. */
function applyCharBonusToTower(t) {
  if (charBonuses.towerHpMult !== 1) {
    t.maxHp = Math.round(t.maxHp * charBonuses.towerHpMult);
    t.hp    = t.maxHp;
  }
  if (charBonuses.towerRangeMult !== 1) t.range = Math.round(t.range * charBonuses.towerRangeMult);
  if (t.type === 'splash') {
    if (charBonuses.splashDamageMult !== 1) t.damage       = Math.round(t.damage       * charBonuses.splashDamageMult);
    if (charBonuses.splashRadiusMult !== 1) t.splashRadius = Math.round(t.splashRadius * charBonuses.splashRadiusMult);
  }
}

/** Shows the character selection overlay and saves any earned XP to the profile. */
function showCharacterSelect() {
  const unlocked = addProfileXp(characterXp);
  characterXp = 0;

  // Restore last-used character and equip state from active profile
  const p = loadActiveProfile();
  if (p?.lastChar && CHARACTER_CONFIG[p.lastChar]) selectedCharacter = p.lastChar;
  loadEquipState(p);

  populateCharacterSelect(unlocked);
  _refreshProfileBar();
  const overlay = document.getElementById('char-select-overlay');
  if (overlay) overlay.style.display = 'flex';
}

function populateCharacterSelect(newlyUnlocked = []) {
  const grid = document.getElementById('char-grid');
  if (!grid) return;
  grid.innerHTML = '';
  for (const [id, cfg] of Object.entries(CHARACTER_CONFIG)) {
    const unlocked = isCharacterUnlocked(id);
    const card     = document.createElement('div');
    card.className = 'char-card' + (!unlocked ? ' locked' : '') + (id === selectedCharacter ? ' selected' : '');
    const isNew = newlyUnlocked.includes(id);
    if (cfg.unlockable && !unlocked) {
      // Hidden: reveal nothing about locked special characters
      card.innerHTML = `
        <span class="char-icon">🔒</span>
        <div class="char-name">???</div>
        <div class="char-bonus-text">Special character</div>
        <div class="char-lock-badge">Rare unlock</div>
      `;
    } else {
      const badge = isNew ? '<div class="char-new-badge">🆕 UNLOCKED!</div>' : '';
      card.innerHTML = `
        <span class="char-icon">${cfg.icon}</span>
        <div class="char-name">${cfg.name}</div>
        <div class="char-bonus-text">${cfg.bonusSummary}</div>
        ${badge}
      `;
    }
    if (unlocked) card.onclick = () => selectCharacter(id);
    grid.appendChild(card);
  }
}

function selectCharacter(id) {
  selectedCharacter = id;
  charBonuses       = buildCharBonuses(id);
  // Persist chosen character in active profile
  const p = loadActiveProfile();
  if (p) { p.lastChar = id; saveActiveProfile(p); }
  const overlay = document.getElementById('char-select-overlay');
  if (overlay) overlay.style.display = 'none';
  newGame();
  updateCharPanel(id, 1);
  _lastCharPanelLevel = 1;
  updatePowerPanel();
}

/** Oracle: returns a human-readable preview of the next wave. */
function getNextWavePreview(waveNum) {
  const count  = WAVE_CONFIG.baseEnemies + (waveNum - 1) * WAVE_CONFIG.enemiesPerWave;
  const parts  = [`~${count} enemies`];
  if (waveNum % 5 === 0) parts.push('guaranteed Boss');
  if (waveNum >= 7)      parts.push(`~${Math.round(count * 0.08)} Boss`);
  if (waveNum >= 3)      parts.push(`~${Math.round(count * 0.18)} Tank`);
  if (waveNum >= 2)      parts.push(`~${Math.round(count * 0.24)} Fast`);
  return parts.join(' · ');
}

function canBuildAt(col, row) {
  if (col < 0 || col >= GRID_CONFIG.cols || row < 0 || row >= GRID_CONFIG.rows) return false;
  if (pathCells.has(`${col},${row}`)) return false;
  if (village && col === village.col && row === village.row) return false;
  return !towers.some(t => t.col === col && t.row === row);
}

/** Current number of gold mines on the grid. */
function goldMineCount() {
  return towers.filter(t => t.type === 'goldmine').length;
}

/**
 * Max gold mines allowed for the current wave.
 * Base 5 until wave 10; +1 per 3 waves after wave 10, capped at 10.
 */
function goldMineLimit() {
  const wave = waveManager ? waveManager.waveNumber : 0;
  return Math.min(10, 5 + (wave >= 10 ? 1 + Math.floor((wave - 10) / 3) : 0));
}

// ─── Controls ─────────────────────────────────────────────────────────────────

function selectTowerType(type) {
  selectedTowerType     = type;
  selectedTrapType      = null;
  selectedTowerInstance = null;
  updateTowerInfoPanel();
  document.querySelectorAll('.tower-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.sidebar-trap-btn').forEach(b => b.classList.remove('active'));
  const btn = document.getElementById(`tower-${type}`);
  if (btn) btn.classList.add('active');
}

function selectTrapType(type) {
  selectedTrapType = (selectedTrapType === type) ? null : type;
  selectedTowerInstance = null;
  updateTowerInfoPanel();
  document.querySelectorAll('.sidebar-trap-btn').forEach(b => b.classList.remove('active'));
  if (selectedTrapType) {
    const btn = document.getElementById(`sidebar-trap-${type}`);
    if (btn) btn.classList.add('active');
  }
}

function setDifficulty(diff) {
  currentDifficulty = diff;
  document.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('active'));
  const btn = document.getElementById(`diff-${diff}`);
  if (btn) btn.classList.add('active');
  _syncMenuDiff();
  if (economy && waveManager) showMessage(`Difficulty set to ${diff.charAt(0).toUpperCase() + diff.slice(1)}. Applies on next New Game.`);
}

function onClickWave() { if (!gameOver && !paused) waveManager.startWave(); }

function togglePause() {
  if (gameOver) return;
  paused = !paused;
  _syncPauseBtn();
}

function _syncPauseBtn() {
  const btn = document.getElementById('btn-pause');
  if (!btn) return;
  btn.textContent = paused ? '▶ Resume' : '⏸ Pause';
  btn.classList.toggle('active', paused);
}

function toggleSpeed() {
  gameSpeed = gameSpeed === 1 ? 2 : gameSpeed === 2 ? 4 : gameSpeed === 4 ? 8 : 1;
  const btn = document.getElementById('btn-speed');
  if (btn) {
    btn.textContent = `⚡ ×${gameSpeed}`;
    btn.classList.toggle('fast',       gameSpeed === 2);
    btn.classList.toggle('very-fast',  gameSpeed === 4);
    btn.classList.toggle('ultra-fast', gameSpeed === 8);
  }
}

/** Repairs (if destroyed) or upgrades (if intact) the selected tower. */
function upgradeSelectedTower() {
  if (!selectedTowerInstance) return;
  const t = selectedTowerInstance;

  if (t.disabled) {
    const base = t.repairCost();
    const cost = Math.round(base * DIFFICULTY_CONFIG[currentDifficulty].repairCostMult * (1 - equipBonuses.repairCostReduction));
    if (!spend(economy, cost)) { showMessage(`Not enough gold! (${cost} gold)`); return; }
    t.repair();
  } else {
    if (t.level >= 100) return;
    if (t.level >= 5) {
      const needed = t.killsRequired(t.level + 1);
      if (gameKills < needed) {
        showMessage(`Need ${needed} total kills to unlock level ${t.level + 1} (have ${gameKills}).`);
        return;
      }
    }
    let cost = Math.round(t.upgradeCost() * (t.level < 5 ? charBonuses.upgradeCostMult : 1));
    if (_pe.fortKnoxActive) cost = Math.min(cost, 10);
    if (!spend(economy, cost)) { showMessage(`Not enough gold! (${cost} gold)`); return; }
    t.totalInvested = (t.totalInvested || TOWER_CONFIG[t.type].cost) + cost;
    t.upgrade();
  }
  updateTowerInfoPanel();
}

/** Sells the selected tower and refunds sellRatio% of total invested gold. */
function sellSelectedTower() {
  if (!selectedTowerInstance) return;
  const t     = selectedTowerInstance;
  const value = t.sellValue(charBonuses.sellRatio + equipBonuses.sellRatioBonus);
  earnGold(economy, value);
  towers             = towers.filter(x => x !== t);
  selectedTowerInstance = null;
  updateTowerInfoPanel();
  showMessage(`Tower sold for ${value} gold`);
}

/** Picks up the selected tower for relocation; charges 35% on re-placement. */
function moveSelectedTower() {
  if (!selectedTowerInstance) return;
  const t           = selectedTowerInstance;
  movingTower       = t;
  movingTowerOrigin = { col: t.col, row: t.row };
  towers            = towers.filter(x => x !== t);
  selectedTowerInstance = null;
  document.body.classList.add('move-mode');
  updateTowerInfoPanel();
}

/** Cancels the active move and restores the tower to its original cell. */
function cancelMove() {
  if (!movingTower) return;
  movingTower.col = movingTowerOrigin.col;
  movingTower.row = movingTowerOrigin.row;
  movingTower.x   = movingTower.col * GRID_CONFIG.cellSize + GRID_CONFIG.cellSize / 2;
  movingTower.y   = movingTower.row * GRID_CONFIG.cellSize + GRID_CONFIG.cellSize / 2;
  towers.push(movingTower);
  movingTower       = null;
  movingTowerOrigin = null;
  document.body.classList.remove('move-mode');
  updateTowerInfoPanel();
}

// ─── Styled confirm dialog ────────────────────────────────────────────────────

let _confirmCb        = null;
let _confirmWasPaused = false;

function gameConfirm(html, onOk) {
  _confirmWasPaused = paused;
  if (!paused) { paused = true; _syncPauseBtn(); }
  _confirmCb = onOk;
  const box = document.getElementById('confirm-dialog');
  const msg = document.getElementById('confirm-msg');
  if (!box || !msg) { onOk(); return; }
  msg.innerHTML = html;
  box.style.display = 'flex';
}

function _confirmOk() {
  document.getElementById('confirm-dialog').style.display = 'none';
  if (!_confirmWasPaused) { paused = false; _syncPauseBtn(); }
  if (_confirmCb) { const cb = _confirmCb; _confirmCb = null; cb(); }
}

function _confirmCancel() {
  document.getElementById('confirm-dialog').style.display = 'none';
  if (!_confirmWasPaused) { paused = false; _syncPauseBtn(); }
  _confirmCb = null;
}

// ─── Bulk tower actions ───────────────────────────────────────────────────────

function repairAllTowers() {
  const broken = towers.filter(t => t.disabled);
  if (!broken.length) { showMessage("No destroyed towers to repair."); return; }
  const mult      = DIFFICULTY_CONFIG[currentDifficulty].repairCostMult * (1 - equipBonuses.repairCostReduction);
  const totalCost = broken.reduce((s, t) => s + Math.round(t.repairCost() * mult), 0);
  const n = broken.length;
  gameConfirm(
    `<span class="conf-title">🔧 Repair All</span>`
    + `Repair <strong>${n}</strong> destroyed tower${n > 1 ? 's' : ''}?`
    + `<br>Total cost: <span class="conf-cost">${totalCost}g</span>`,
    () => {
      if (economy.gold < totalCost) { showMessage(`Not enough gold! Need ${totalCost}g.`); return; }
      broken.forEach(t => { spend(economy, Math.round(t.repairCost() * mult)); t.repair(); });
      showMessage(`${n} tower${n > 1 ? 's' : ''} repaired for ${totalCost}g.`);
      updateTowerInfoPanel();
    }
  );
}

function upgradeMaxSelectedTower() {
  if (!selectedTowerInstance) return;
  const t = selectedTowerInstance;
  if (t.disabled || t.level >= 5) return;
  const origLevel = t.level;
  const costs     = [];
  for (let lvl = t.level; lvl < 5; lvl++) {
    t.level = lvl;
    let c = Math.round(t.upgradeCost() * charBonuses.upgradeCostMult);
    if (_pe.fortKnoxActive) c = Math.min(c, 10);
    costs.push(c);
  }
  t.level = origLevel;
  const totalCost = costs.reduce((a, b) => a + b, 0);
  const cfg = TOWER_CONFIG[t.type];
  gameConfirm(
    `<span class="conf-title">⬆ Upgrade to Max</span>`
    + `Upgrade <strong>${cfg.name}</strong>`
    + ` <span class="conf-lvl">Lv${origLevel} → Lv5</span>?`
    + `<br>Total cost: <span class="conf-cost">${totalCost}g</span>`,
    () => {
      if (economy.gold < totalCost) { showMessage(`Not enough gold! Need ${totalCost}g.`); return; }
      costs.forEach(c => { spend(economy, c); t.totalInvested = (t.totalInvested || 0) + c; t.upgrade(); });
      showMessage(`${cfg.name} maxed to level 5!`);
      updateTowerInfoPanel();
    }
  );
}

function upgradeAllTowers() {
  const upgradeable = towers.filter(t => !t.disabled && t.level < 5);
  if (!upgradeable.length) { showMessage("No towers available to upgrade."); return; }
  const planned = [];
  let budget = economy.gold;
  for (const t of upgradeable) {
    let c = Math.round(t.upgradeCost() * charBonuses.upgradeCostMult);
    if (_pe.fortKnoxActive) c = Math.min(c, 10);
    if (budget >= c) { planned.push({ tower: t, cost: c }); budget -= c; }
  }
  if (!planned.length) { showMessage("Not enough gold to upgrade any tower!"); return; }
  const totalCost = planned.reduce((s, p) => s + p.cost, 0);
  const partial   = planned.length < upgradeable.length;
  gameConfirm(
    `<span class="conf-title">▲ Upgrade All</span>`
    + `Upgrade <strong>${planned.length}</strong>${partial ? ` of ${upgradeable.length}` : ''} tower${planned.length > 1 ? 's' : ''} by 1 level?`
    + (partial ? `<br><span class="conf-warn">Budget limits: ${upgradeable.length - planned.length} tower${upgradeable.length - planned.length > 1 ? 's' : ''} skipped</span>` : '')
    + `<br>Total cost: <span class="conf-cost">${totalCost}g</span>`,
    () => {
      planned.forEach(({ tower, cost }) => { spend(economy, cost); tower.totalInvested = (tower.totalInvested || 0) + cost; tower.upgrade(); });
      showMessage(`${planned.length} tower${planned.length > 1 ? 's' : ''} upgraded for ${totalCost}g.`);
      updateTowerInfoPanel();
    }
  );
}

// ─── UI ───────────────────────────────────────────────────────────────────────

function updateTowerInfoPanel() {
  const emptyEl   = document.getElementById('info-empty');
  const detailsEl = document.getElementById('info-details');
  if (!emptyEl || !detailsEl) return;

  if (!selectedTowerInstance) {
    detailsEl.style.display = 'none';
    emptyEl.style.display   = 'block';
    if (reviveMode && reviveCharges > 0) {
      emptyEl.textContent = `✨ Angel Revive: click a tower to restore (${reviveCharges} charge${reviveCharges > 1 ? 's' : ''}) · Esc to skip`;
      emptyEl.style.color = '#9b59b6';
    } else if (movingTower) {
      emptyEl.textContent = `Moving ${TOWER_CONFIG[movingTower.type].name} · Click empty cell (${movingTower.moveValue()} gold) · Esc to cancel`;
      emptyEl.style.color = '#f39c12';
    } else {
      emptyEl.textContent = '';
      emptyEl.style.color = '';
    }
    return;
  }

  emptyEl.style.display   = 'none';
  detailsEl.style.display = 'flex';

  const t   = selectedTowerInstance;
  const cfg = TOWER_CONFIG[t.type];
  document.getElementById('info-name').textContent  = cfg.name;
  document.getElementById('info-level').textContent = t.level <= 5 ? `Lvl. ${t.level}/5` : `Lvl. ${t.level} ★`;
  document.getElementById('info-stats').textContent = t.getStatsString();
  document.getElementById('info-kills').textContent = `${t.kills} kills`;

  const btn        = document.getElementById('btn-upgrade');
  const btnMax     = document.getElementById('btn-upgrade-max');
  const btnSell    = document.getElementById('btn-sell');
  const btnMove    = document.getElementById('btn-move');

  if (btnSell) {
    const sv = t.sellValue(charBonuses.sellRatio + equipBonuses.sellRatioBonus);
    btnSell.textContent      = `Sell (${sv}g)`;
    btnSell.style.background  = '#5d4037';
    btnSell.style.borderColor = '#8d6e63';
    btnSell.disabled          = false;
  }

  if (btnMove) {
    const mv = t.moveValue();
    btnMove.textContent      = `Move (${mv}g)`;
    btnMove.style.background  = '#1a3a5e';
    btnMove.style.borderColor = '#2c4a6e';
    btnMove.disabled          = t.disabled;
  }

  if (!btn) return;

  if (t.disabled) {
    const base = t.repairCost();
    const cost = Math.round(base * DIFFICULTY_CONFIG[currentDifficulty].repairCostMult);
    btn.textContent = `🔧 Repair (${cost}g)`;
    btn.disabled    = !economy || economy.gold < cost;
    btn.style.background  = '#7b241c';
    btn.style.borderColor = '#e74c3c';
    if (btnMax) btnMax.style.display = 'none';
  } else if (t.level >= 100) {
    btn.textContent = 'Max Lv100 ★';
    btn.disabled    = true;
    btn.style.background = ''; btn.style.borderColor = '';
    if (btnMax) btnMax.style.display = 'none';
  } else if (t.level >= 5) {
    // Extended upgrade: check kill requirement
    const needed = t.killsRequired(t.level + 1);
    const cost   = t.upgradeCost();
    const unlocked = gameKills >= needed;
    btn.textContent = unlocked
      ? `▲ Lv${t.level + 1} (${cost}g)`
      : `🔒 Need ${needed} kills (${gameKills}/${needed})`;
    btn.disabled    = !unlocked || !economy || economy.gold < cost;
    btn.style.background  = unlocked ? '#4a0e6b' : '';
    btn.style.borderColor = unlocked ? '#9b59b6' : '';
    if (btnMax) btnMax.style.display = 'none';
  } else {
    const cost = Math.round(t.upgradeCost() * charBonuses.upgradeCostMult);
    btn.textContent = `▲ Up. (${cost}g)`;
    btn.disabled    = !economy || economy.gold < cost;
    btn.style.background  = '';
    btn.style.borderColor = '';
    if (btnMax) {
      const origLevel = t.level;
      let maxCost = 0;
      for (let lvl = t.level; lvl < 5; lvl++) {
        t.level = lvl;
        let c = Math.round(t.upgradeCost() * charBonuses.upgradeCostMult);
        if (_pe.fortKnoxActive) c = Math.min(c, 10);
        maxCost += c;
      }
      t.level = origLevel;
      btnMax.textContent   = `▲▲ Max (${maxCost}g)`;
      btnMax.disabled      = !economy || economy.gold < maxCost;
      btnMax.style.display = 'inline-block';
    }
  }
}

function updateUI() {
  if (!economy || !waveManager) return;
  if (selectedVillage) updateVillageInfoPanel();

  document.getElementById('ui-gold').textContent  = economy.gold;
  document.getElementById('ui-score').textContent = economy.score;
  document.getElementById('ui-lives').textContent = economy.lives;
  document.getElementById('ui-wave').textContent  = waveManager.waveNumber;
  document.getElementById('ui-mult').textContent  = `×${waveManager.multiplier.toFixed(1)}`;
  document.getElementById('ui-diff').textContent  = DIFFICULTY_CONFIG[currentDifficulty].label;

  // Update build costs (difficulty × character multiplier)
  const mult = DIFFICULTY_CONFIG[currentDifficulty].towerCostMult * charBonuses.towerCostMult;
  document.querySelectorAll('.tower-btn[data-base-cost]').forEach(btn => {
    const base = parseInt(btn.dataset.baseCost);
    btn.querySelector('.tower-cost').textContent = `${Math.round(base * mult)}g`;
  });

  const trapCost = charBonuses.trapCost || 15;
  const spikeBtn = document.getElementById('sidebar-trap-spike');
  const webBtn   = document.getElementById('sidebar-trap-web');
  const bombBtn  = document.getElementById('sidebar-trap-bomb');
  if (spikeBtn) spikeBtn.title = `⚔ Spike · 35 dmg · ${trapCost}g`;
  if (webBtn)   webBtn.title   = `🕸 Web · −70% speed · ${trapCost}g`;
  if (bombBtn)  bombBtn.title  = `💣 Bomb · 70 AOE · ${trapCost}g`;

  // XP bar
  const lvl      = xpToLevel(characterXp);
  const progress = xpLevelProgress(characterXp);
  const charEl   = document.getElementById('ui-char-name');
  const lvlEl    = document.getElementById('ui-char-level');
  const barInner = document.getElementById('xp-bar-inner');
  const xpLabel  = document.getElementById('ui-xp-text');
  if (charEl)   charEl.textContent  = CHARACTER_CONFIG[selectedCharacter]?.name || '';
  if (lvlEl)    lvlEl.textContent   = `Lvl ${lvl}`;
  if (barInner) barInner.style.width = `${Math.round(progress * 100)}%`;
  if (xpLabel)  xpLabel.textContent = xpProgressLabel(characterXp);

  // Oracle wave preview
  const oracleEl = document.getElementById('oracle-preview');
  if (oracleEl) {
    const idle = !waveManager.active && !enemies.some(e => e.alive);
    if (selectedCharacter === 'oracle' && idle && waveManager.waveNumber >= 0) {
      oracleEl.textContent  = `🔮 Next wave: ${getNextWavePreview(waveManager.waveNumber + 1)}`;
      oracleEl.style.display = 'block';
    } else {
      oracleEl.style.display = 'none';
    }
  }

  const inProgress = waveManager.active || enemies.some(e => e.alive);
  const waveBtn    = document.getElementById('btn-wave');
  if (waveBtn) {
    waveBtn.disabled    = inProgress || gameOver;
    waveBtn.textContent = inProgress ? '⏳ Wave in progress…' : '▶ Start wave';
  }

  // Gold mine counter in HUD
  const mineSpan = document.getElementById('ui-mines');
  if (mineSpan) {
    const count = goldMineCount();
    const limit = goldMineLimit();
    mineSpan.textContent = `${count}/${limit}`;
    mineSpan.style.color = count >= limit ? '#e74c3c' : '#f1c40f';
  }

  // Ultimate unlock: check wave 100
  if (!ultimateUnlocked && waveManager.waveNumber >= 100) {
    ultimateUnlocked = true;
    const _up = loadActiveProfile();
    if (_up) { _up.ultUnlocks = _up.ultUnlocks || {}; _up.ultUnlocks[selectedCharacter] = true; saveActiveProfile(_up); }
    ultimateWaveCooldown = 0;
    showMessage(`⚡ ULTIMATE UNLOCKED: ${CHARACTER_POWERS[selectedCharacter]?.ultimate?.name}!`);
    updatePowerPanel();
  }

  // Power cooldown bar: live update (avoids full innerHTML rebuild every frame)
  if (powerCooldownTimer > 0) {
    const pw   = CHARACTER_POWERS[selectedCharacter]?.cooldown;
    const fill = document.querySelector('#pw-cooldown .pw-cd-fill');
    const tmr  = document.querySelector('#pw-cooldown .pw-timer');
    if (pw && fill) fill.style.width = `${Math.round((1 - powerCooldownTimer / pw.cooldown) * 100)}%`;
    if (tmr) tmr.textContent = `${Math.ceil(powerCooldownTimer)}s`;
  }

  // Char panel: header text every frame; silhouette only on level-up
  const charLvl = xpToLevel(characterXp);
  const cpName  = document.getElementById('cp-name');
  const cpLevel = document.getElementById('cp-level');
  if (cpName)  cpName.textContent  = CHARACTER_CONFIG[selectedCharacter]?.name || '';
  if (cpLevel) cpLevel.textContent = `Lvl ${charLvl}`;
  if (charLvl !== _lastCharPanelLevel) {
    _lastCharPanelLevel = charLvl;
    const silCanvas = document.getElementById('char-silhouette');
    if (silCanvas) drawCharacterSilhouette(silCanvas, selectedCharacter, charLvl);
  }

  if (selectedTowerInstance) updateTowerInfoPanel();
}

function showMessage(text) {
  const el = document.getElementById('ui-message');
  if (!el) return;
  el.textContent = text; el.style.opacity = '1';
  clearTimeout(el._t); el._t = setTimeout(() => { el.style.opacity = '0'; }, 2200);
}

// ─── Keyboard ─────────────────────────────────────────────────────────────────

document.addEventListener('keydown', e => {
  // Always handle Escape
  if (e.key === 'Escape') {
    e.preventDefault();
    cancelMove();
    if (reviveMode) { reviveMode = false; reviveCharges = 0; showMessage("Revival skipped."); updateTowerInfoPanel(); }
    if (targetingPower) {
      targetingPower = null;
      document.body.classList.remove('targeting-power');
      powerCooldownTimer = 0;
      powerWaveAvailable = true;
      showMessage("Power targeting cancelled.");
      updatePowerPanel();
    }
    return;
  }

  // Block in-game shortcuts when an overlay/input has focus
  const activeTag = document.activeElement?.tagName;
  if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;

  // Tower selection: 1–7
  if (e.key === '1') { selectTowerType('basic');    return; }
  if (e.key === '2') { selectTowerType('sniper');   return; }
  if (e.key === '3') { selectTowerType('slow');     return; }
  if (e.key === '4') { selectTowerType('splash');   return; }
  if (e.key === '5') { selectTowerType('shield');   return; }
  if (e.key === '6') { selectTowerType('arc');      return; }
  if (e.key === '7') { selectTowerType('goldmine'); return; }

  // Powers: Shift+1 / Shift+2 / Shift+3 (use e.code for layout independence)
  if (e.shiftKey && e.code === 'Digit1') { e.preventDefault(); activateCooldownPower(); return; }
  if (e.shiftKey && e.code === 'Digit2') { e.preventDefault(); activateWavePower();     return; }
  if (e.shiftKey && e.code === 'Digit3') { e.preventDefault(); activateUltimate();      return; }

  // Game controls (require active game)
  if (e.key === ' ')              { e.preventDefault(); togglePause(); return; }
  if (e.key === 'p' || e.key === 'P') { togglePause(); return; }
  if (e.key === 'f' || e.key === 'F') { toggleSpeed();  return; }

  // Require non-paused, non-game-over game
  if (gameOver) return;

  if (e.key === 'r' || e.key === 'R') { repairAllTowers(); return; }
  if (e.key === 'u' || e.key === 'U') { upgradeAllTowers(); return; }
  if (e.key === 't' || e.key === 'T') { upgradeMaxSelectedTower(); return; }
  if (e.key === 'Delete')            { sellSelectedTower(); return; }
  if (e.key === 'v' || e.key === 'V') {
    if (village) { selectedVillage = !selectedVillage; updateVillageInfoPanel(); if (!selectedVillage) updateTowerInfoPanel(); }
    return;
  }
  if (e.key === 'Tab') {
    e.preventDefault();
    _cycleSelectedTower();
    return;
  }
});

// ─── Tower cycling ────────────────────────────────────────────────────────────

function _cycleSelectedTower() {
  if (!towers.length) return;
  const idx = selectedTowerInstance
    ? towers.findIndex(t => t.col === selectedTowerInstance.col && t.row === selectedTowerInstance.row)
    : -1;
  const next = towers[(idx + 1) % towers.length];
  selectedTowerInstance = next;
  updateTowerInfoPanel();
}

// ─── Game serialize / restore ─────────────────────────────────────────────────

function serializeGameState() {
  return {
    waveNumber:  waveManager.waveNumber,
    gold:        economy.gold,
    lives:       economy.lives,
    score:       economy.score,
    difficulty:  currentDifficulty,
    character:   selectedCharacter,
    charXp:      characterXp,
    gameKills:   gameKills,
    waypoints:   waypoints.map(w => ({ col: w.col, row: w.row })),
    towers: towers.map(t => ({
      col: t.col, row: t.row, type: t.type,
      level: t.level, totalInvested: t.totalInvested || 0,
      kills: t.kills || 0, hp: t.hp,
    })),
    village: village ? {
      col: village.col, row: village.row, level: village.level,
      unitStats: Object.assign({}, village.unitStats),
      dirtCells: village.dirtCells.slice(),
      equipSlotsAvailable: village.equipSlotsAvailable || 0,
    } : null,
    powerLevels: Object.assign({}, _powerLevels),
  };
}

function restoreGameState(saveEntry) {
  if (!saveEntry || !saveEntry.data) return;
  const d = saveEntry.data;

  // Core config
  currentDifficulty = d.difficulty || 'easy';
  selectedCharacter = d.character  || 'warrior';
  _tutorialMode     = false;

  // Difficulty UI
  document.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('active'));
  const db = document.getElementById(`diff-${currentDifficulty}`);
  if (db) db.classList.add('active');

  // Character bonuses
  if (typeof CHARACTER_CONFIG !== 'undefined' && CHARACTER_CONFIG[selectedCharacter]) {
    const bonuses = CHARACTER_CONFIG[selectedCharacter].bonuses || {};
    charBonuses = Object.assign({
      towerCostMult:1, towerHpMult:1, towerRangeMult:1, upgradeCostMult:1,
      killRewardMult:1, startingGoldBonus:0, goldMineMult:1, sellRatio:0.5,
      trapCost:15, trapEffectMult:1, bossBonusGold:0,
      splashDamageMult:1, splashRadiusMult:1,
    }, bonuses);
  }

  // Rebuild path from saved waypoints
  waypoints = d.waypoints.map(w => ({ col: w.col, row: w.row }));
  pathCells = buildPathCells(waypoints);

  // Reset game state
  enemies = []; projectiles = []; effects = []; traps = [];
  gameOver = false; paused = false; lastTime = null;
  selectedTowerInstance = null; movingTower = null; movingTowerOrigin = null;
  selectedTrapType = null; reviveCharges = 0; reviveMode = false;
  _lastWaveInProgress = false; _lastCharPanelLevel = 0;
  buildingPath = false; selectedVillage = false;
  _bossDroppedThisWave = false;
  document.body.classList.remove('move-mode', 'targeting-power');
  document.querySelectorAll('.sidebar-trap-btn').forEach(b => b.classList.remove('active'));

  // Economy
  economy = createEconomy(DIFFICULTY_CONFIG[currentDifficulty]);
  economy.gold  = d.gold;
  economy.lives = d.lives;
  economy.score = d.score;

  // Wave manager
  waveManager = new WaveManager(waypoints, DIFFICULTY_CONFIG[currentDifficulty].enemyHpMult);
  waveManager.waveNumber = d.waveNumber;

  gameKills    = d.gameKills || 0;
  characterXp  = d.charXp   || 0;

  // Towers
  towers = (d.towers || []).map(td => {
    const t = new Tower(td.type, td.col, td.row);
    // Apply equip bonuses to match state at save time
    if (typeof applyEquipBonusToTower === 'function') applyEquipBonusToTower(t);
    t.level         = td.level;
    t.totalInvested = td.totalInvested || 0;
    t.kills         = td.kills || 0;
    t.hp            = Math.min(td.hp, t.maxHp);
    if (t.hp <= 0) t.disabled = true;
    return t;
  });

  // Village
  if (d.village) {
    village = new Village(d.village.col, d.village.row);
    village.level               = d.village.level || 0;
    village.unitStats           = Object.assign({}, d.village.unitStats);
    village.equipSlotsAvailable = d.village.equipSlotsAvailable || 0;
    for (const dc of (d.village.dirtCells || [])) village.addDirtCell(dc.col, dc.row);
  } else {
    village = null;
  }
  villageUnits = [];

  // Powers
  _powerLevels       = Object.assign({ cooldown: 1, wave: 1, ultimate: 1 }, d.powerLevels || {});
  powerCooldownTimer = 0;
  powerWaveAvailable = true;
  ultimateWaveCooldown = 0;
  targetingPower     = null;
  _pe = { projectileDmgMult: 1, projectileDmgTimer: 0, killBoostMult: 1, killBoostTimer: 0,
    killBoostWave: false, killBoostWaveMult: 2, noTowerDamage: false, noTowerDamageTimer: 0,
    freeBuildCount: 0, freeTrapsCount: 0, fortKnoxActive: false, charmedEnemies: [] };
  ultimateUnlocked = !!(loadActiveProfile()?.ultUnlocks?.[selectedCharacter]);

  // Close overlays
  const mainMenu = document.getElementById('main-menu-overlay');
  if (mainMenu) mainMenu.style.display = 'none';
  closeSavePanel();

  _syncPauseBtn();
  updatePowerPanel();
  updateTowerInfoPanel();
  updateUI();

  showMessage(`Game loaded — Wave ${d.waveNumber}. Start the next wave when ready!`);
  requestAnimationFrame(gameLoop);
}

// ─── Main menu ────────────────────────────────────────────────────────────────

function showMainMenu() {
  const overlay = document.getElementById('main-menu-overlay');
  if (!overlay) return;
  // Refresh save list
  _refreshMenuSaveList();
  // Refresh profile info in menu
  const p   = loadActiveProfile();
  const perLvl = (typeof PROFILE_XP_PER_LEVEL !== 'undefined') ? PROFILE_XP_PER_LEVEL : 5000;
  const lvl = p ? Math.floor(p.profileXp / perLvl) : 0;
  const menuProfileEl = document.getElementById('menu-profile-label');
  if (menuProfileEl) menuProfileEl.textContent = p ? `${p.name} · Lv.${lvl}` : 'No profile';
  const continueBtn = document.getElementById('menu-continue-btn');
  if (continueBtn) continueBtn.style.display = (economy && waveManager) ? 'block' : 'none';
  _syncMenuDiff();
  _syncDisplaySettingsUI();
  overlay.style.display = 'flex';
}

function hideMainMenu() {
  const overlay = document.getElementById('main-menu-overlay');
  if (overlay) overlay.style.display = 'none';
}

function menuNewGame() {
  hideMainMenu();
  _tutorialMode = false;
  showCharacterSelect();
}

function menuTutorial() {
  hideMainMenu();
  _tutorialMode = true;
  showCharacterSelect();
}

function _refreshMenuSaveList() {
  const list = document.getElementById('menu-save-list');
  if (!list) return;
  const saves = listGameSaves();
  list.innerHTML = '';
  const hasSave = saves.some(s => s.date !== null);
  if (!hasSave) {
    list.innerHTML = '<div class="menu-no-saves">No saved games yet.</div>';
    return;
  }
  for (const s of saves) {
    if (!s.date) continue;
    const div = document.createElement('div');
    div.className = 'menu-save-entry';
    const charEmoji = (typeof CHARACTER_CONFIG !== 'undefined' && CHARACTER_CONFIG[s.char]?.icon) || '?';
    div.innerHTML = `<span class="ms-label">${s.label}</span><span class="ms-char">${charEmoji}</span><span class="ms-info">Wave ${s.wave} · Score ${s.score}</span><span class="ms-date">${s.date}</span><button class="ms-load-btn" onclick="menuLoadSlot('${s.key}')">Load</button>`;
    list.appendChild(div);
  }
}

function menuLoadSlot(key) {
  const entry = loadGameSlot(key);
  if (!entry) { showMessage('Save slot is empty.'); return; }
  restoreGameState(entry);
}

// ─── Save panel (manual saves during game) ───────────────────────────────────

function openSavePanel() {
  const panel = document.getElementById('save-panel');
  if (!panel) return;
  _refreshSavePanel();
  panel.style.display = 'flex';
}

function closeSavePanel() {
  const panel = document.getElementById('save-panel');
  if (panel) panel.style.display = 'none';
}

function _refreshSavePanel() {
  const list = document.getElementById('save-panel-list');
  if (!list) return;
  const saves = listGameSaves();
  list.innerHTML = '';
  for (const s of saves) {
    const div = document.createElement('div');
    div.className = 'sp-entry';
    const charEmoji = (typeof CHARACTER_CONFIG !== 'undefined' && s.char && CHARACTER_CONFIG[s.char]?.icon) || '';
    const info = s.date ? `${charEmoji} Wave ${s.wave} · ${s.date}` : 'Empty';
    div.innerHTML =
      `<span class="sp-label">${s.label}</span>` +
      `<span class="sp-info">${info}</span>` +
      (!s.isAuto ? `<button class="sp-save-btn" onclick="saveToSlot('${s.key}')">Save</button>` : `<span class="sp-auto-tag">auto</span>`) +
      (s.date ? `<button class="sp-load-btn" onclick="loadSlot('${s.key}')">Load</button>` : '');
    list.appendChild(div);
  }
}

function saveToSlot(key) {
  const waveInProgress = waveManager && (waveManager.active || enemies.some(e => e.alive));
  if (waveInProgress) { showMessage('Cannot save during a wave. Wait for it to end.'); return; }
  if (!economy || !waveManager) { showMessage('No active game to save.'); return; }
  const data = serializeGameState();
  saveGameSlot(key, data);
  _refreshSavePanel();
  showMessage(`Game saved to ${key.replace('manual', 'Slot ').replace(/(\d)/, v => parseInt(v) + 1)}.`);
}

function loadSlot(key) {
  const entry = loadGameSlot(key);
  if (!entry) { showMessage('Save slot is empty.'); return; }
  gameConfirm(
    `<span class="conf-title">📂 Load Game</span>`
    + `Load save from Wave ${entry.wave}?<br><span style="color:#7f8c8d;font-size:0.75rem">Current game progress will be lost.</span>`,
    () => restoreGameState(entry)
  );
}

// ─── Power system ─────────────────────────────────────────────────────────────

function activateCooldownPower() {
  if (powerCooldownTimer > 0 || gameOver) return;
  const pw = CHARACTER_POWERS[selectedCharacter]?.cooldown;
  if (!pw) return;
  if (selectedCharacter === 'pyromancer') {
    // Combustion needs a target click — enter targeting mode first
    targetingPower = 'combustion';
    document.body.classList.add('targeting-power');
    powerCooldownTimer = pw.cooldown;
    { const m = _powerMult('cooldown');
      showMessage(`${pw.icon} ${pw.name} — Click canvas to detonate (${Math.round(80*m)} AOE, ${Math.round(120*m)}px) · Esc to cancel`); }
    updatePowerPanel(); return;
  }
  _executePower(selectedCharacter, 'cooldown');
  powerCooldownTimer = pw.cooldown;
  updatePowerPanel();
}

function activateWavePower() {
  if (!powerWaveAvailable || gameOver) return;
  const pw = CHARACTER_POWERS[selectedCharacter]?.wave;
  if (!pw) return;
  if (selectedCharacter === 'lich') {
    // Raise Dead needs an enemy click — enter targeting mode
    targetingPower = 'raise_dead';
    document.body.classList.add('targeting-power');
    powerWaveAvailable = false;
    showMessage(`${pw.icon} ${pw.name} — Click an enemy to ensorcell it · Esc to cancel`);
    updatePowerPanel(); return;
  }
  _executePower(selectedCharacter, 'wave');
  powerWaveAvailable = false;
  updatePowerPanel();
}

function activateUltimate() {
  if (!ultimateUnlocked || ultimateWaveCooldown > 0 || gameOver) return;
  _executePower(selectedCharacter, 'ultimate');
  ultimateWaveCooldown = 10;
  updatePowerPanel();
}

function _resolveTargetingPower(px, py) {
  if (targetingPower === 'combustion') {
    const mult   = _powerMult('cooldown');
    const damage = Math.round(80 * mult);
    const radius = Math.round(120 * mult);
    for (const e of enemies) {
      if (e.alive && Math.hypot(e.x - px, e.y - py) <= radius) e.takeDamage(damage);
    }
    addEffect(px, py, radius);
    showMessage(`🔥 Combustion! ${damage} dmg in ${radius}px radius.`);
  } else if (targetingPower === 'raise_dead') {
    const dur    = Math.round(10 * _powerMult('wave'));
    const target = enemies.find(e =>
      e.alive && !e.charmed && Math.hypot(e.x - px, e.y - py) <= 30
    );
    if (!target) { showMessage("Click directly on an enemy · Esc to cancel"); return; }
    target.charmed = true;
    _pe.charmedEnemies.push({ enemy: target, timer: dur, atkTimer: 0 });
    showMessage(`🩸 Enemy raised! Undead ally for ${dur}s.`);
  }
  targetingPower = null;
  document.body.classList.remove('targeting-power');
  updatePowerPanel();
}

function _executePower(charId, powerType) {
  const pw    = CHARACTER_POWERS[charId]?.[powerType];
  const label = pw ? `${pw.icon} ${pw.name}` : '?';
  const mult  = _powerMult(powerType);

  switch (`${charId}:${powerType}`) {

    // ── Cooldown (30s) ────────────────────────────────────────────────────────
    case 'warrior:cooldown':
      towers.forEach(t => { t.hp = t.maxHp; if (t.disabled) t.repair(); });
      if (mult > 1) { const b = Math.round(50 * (mult - 1)); enemies.forEach(e => { if (e.alive) e.takeDamage(b); }); }
      showMessage(`${label}! All towers healed${mult > 1 ? ` + ${Math.round(50*(mult-1))} dmg to enemies` : ''}.`);
      break;

    case 'engineer:cooldown':
      { const pct = Math.min(1, 0.30 * mult);
        towers.forEach(t => { t.hp = Math.min(t.maxHp, t.hp + t.maxHp * pct); });
        showMessage(`${label}! All towers healed ${Math.round(pct * 100)}%.`);
      }
      break;

    case 'alchemist:cooldown':
      _pe.killBoostMult  = Math.round(3 * mult);
      _pe.killBoostTimer = Math.round(30 * mult);
      showMessage(`${label}! Kill rewards ×${Math.round(3*mult)} for ${Math.round(30*mult)}s.`);
      break;

    case 'ranger:cooldown':
      _pe.projectileDmgMult  = 2 * mult;
      _pe.projectileDmgTimer = Math.round(8 * mult);
      showMessage(`${label}! Projectiles deal ×${2*mult} damage for ${Math.round(8*mult)}s.`);
      break;

    // pyromancer:cooldown handled via targeting mode in activateCooldownPower()

    case 'merchant:cooldown':
      { const gold = Math.round(80 * mult);
        earnGold(economy, gold);
        showMessage(`${label}! +${gold} gold.`);
      }
      break;

    case 'saboteur:cooldown':
      if (!traps.length) { showMessage("No active traps to detonate!"); powerCooldownTimer = 0; return; }
      { const cs = GRID_CONFIG.cellSize;
        traps.forEach(trap => {
          const tx = trap.col * cs + cs / 2, ty = trap.row * cs + cs / 2;
          enemies.forEach(e => {
            if (e.alive && Math.hypot(e.x - tx, e.y - ty) <= TRAP_CONFIG.bomb.splashRadius)
              e.takeDamage(Math.round(TRAP_CONFIG.bomb.damage * charBonuses.trapEffectMult * mult));
          });
          addEffect(tx, ty, TRAP_CONFIG.bomb.splashRadius);
        });
        traps = [];
      }
      showMessage(`${label}! All traps detonated!`);
      break;

    case 'oracle:cooldown':
      { const speed = Math.max(0.05, 0.30 / mult);
        const dur   = Math.round(10 * mult);
        enemies.forEach(e => { if (e.alive) e.applySlow(speed, dur); });
        showMessage(`${label}! All enemies at ${Math.round(speed*100)}% speed for ${dur}s.`);
      }
      break;

    case 'angel:cooldown':
      { const pct = Math.min(1, 0.35 * mult);
        towers.forEach(t => { t.hp = Math.min(t.maxHp, t.hp + t.maxHp * pct); });
        showMessage(`${label}! All towers healed ${Math.round(pct * 100)}%.`);
      }
      break;

    case 'lich:cooldown':
      { const n       = Math.round(5 * mult);
        const dmg     = Math.round(40 * mult);
        const g       = Math.round(10 * mult);
        const targets = enemies.filter(e => e.alive).slice(0, n);
        targets.forEach(e => { e.takeDamage(dmg); if (!e.alive) earnGold(economy, g); });
        showMessage(`${label}! Drained ${targets.length} enemies (${dmg} HP each).`);
      }
      break;

    // ── Wave (1× per wave) ────────────────────────────────────────────────────
    case 'warrior:wave':
      { const dmg = Math.round(25 * mult);
        enemies.forEach(e => { if (e.alive) e.takeDamage(dmg); });
        showMessage(`${label}! All enemies hit for ${dmg} damage.`);
      }
      break;

    case 'engineer:wave':
      { const n = Math.max(1, Math.round(mult));
        _pe.freeBuildCount = n;
        showMessage(`${label}! Next ${n} tower placement${n > 1 ? 's are' : ' is'} free.`);
      }
      break;

    case 'alchemist:wave':
      { const waveMult = Math.round(2 * mult);
        _pe.killBoostWave     = true;
        _pe.killBoostWaveMult = waveMult;
        showMessage(`${label}! Kill rewards ×${waveMult} this wave.`);
      }
      break;

    case 'ranger:wave':
      { const dmg = Math.round(30 * mult);
        enemies.forEach(e => { if (e.alive) e.takeDamage(dmg); });
        showMessage(`${label}! All enemies hit for ${dmg} damage.`);
      }
      break;

    case 'pyromancer:wave':
      { const dmg = Math.round(80 * mult);
        enemies.forEach(e => { if (e.alive) e.takeDamage(dmg); });
        showMessage(`${label}! All enemies hit for ${dmg} damage.`);
      }
      break;

    case 'merchant:wave':
      { const gpp  = Math.round(5 * mult);
        const gold = enemies.filter(e => e.alive).length * gpp;
        earnGold(economy, gold);
        showMessage(`${label}! Earned ${gold} gold (${gpp}g/enemy).`);
      }
      break;

    case 'saboteur:wave':
      { const n = Math.round(5 * mult);
        _pe.freeTrapsCount = n;
        showMessage(`${label}! ${n} free trap placements this wave.`);
      }
      break;

    case 'oracle:wave':
      { const speed = Math.max(0.05, 0.20 / mult);
        const dur   = Math.round(12 * mult);
        enemies.forEach(e => { if (e.alive) e.applySlow(speed, dur); });
        showMessage(`${label}! All enemies at ${Math.round(speed*100)}% speed for ${dur}s.`);
      }
      break;

    case 'angel:wave':
      { const dur = Math.round(10 * mult);
        _pe.noTowerDamage      = true;
        _pe.noTowerDamageTimer = dur;
        showMessage(`${label}! Towers immune to damage for ${dur}s.`);
      }
      break;

    // lich:wave handled via targeting mode in activateWavePower()

    // ── Ultimate (wave 100, 1× per 10 waves) ─────────────────────────────────
    case 'warrior:ultimate':
      { const dmg = Math.round(200 * mult);
        enemies.forEach(e => { if (e.alive) e.takeDamage(dmg); });
        towers.forEach(t => { t.hp = t.maxHp; if (t.disabled) t.repair(); });
        showMessage(`⚡ LAST STAND! All enemies take ${dmg} dmg; all towers restored.`);
      }
      break;

    case 'engineer:ultimate':
      towers.forEach(t => { while (t.level < 5) t.upgrade(); });
      if (mult > 1) earnGold(economy, Math.round(1000 * (mult - 1)));
      showMessage(`⚙ MASS UPGRADE! All towers maxed${mult > 1 ? ' + bonus gold' : ''}.`);
      break;

    case 'alchemist:ultimate':
      { const pct  = Math.min(1, 0.5 * mult);
        const gold = Math.round(enemies.filter(e => e.alive).reduce((s, e) => s + (e.hp || 0), 0) * pct);
        earnGold(economy, Math.max(gold, 0));
        showMessage(`💎 TRANSMUTATION! ${Math.round(pct*100)}% enemy HP → ${gold} gold.`);
      }
      break;

    case 'ranger:ultimate':
      { const dmg = Math.round(150 * mult);
        enemies.forEach(e => { if (e.alive) e.takeDamage(dmg); });
        showMessage(`🌪 ARROW STORM! All enemies take ${dmg} damage.`);
      }
      break;

    case 'pyromancer:ultimate':
      { const dmg = Math.round(300 * mult);
        enemies.forEach(e => { if (e.alive) e.takeDamage(dmg); });
        addEffect(canvas.width / 2, canvas.height / 2, Math.max(canvas.width, canvas.height));
        showMessage(`☄ APOCALYPSE! All enemies take ${dmg} damage.`);
      }
      break;

    case 'merchant:ultimate':
      _pe.fortKnoxActive = true;
      if (mult > 1) earnGold(economy, Math.round(500 * (mult - 1)));
      showMessage(`🏦 FORT KNOX! All costs capped at 10g this wave${mult > 1 ? ' + bonus gold' : ''}.`);
      break;

    case 'saboteur:ultimate':
      { const threshold = Math.min(1, 0.5 * mult);
        let killed = 0;
        enemies.forEach(e => { if (e.alive && e.hp < (e.maxHp || e.hp) * threshold) { e.hp = 0; e.alive = false; killed++; } });
        showMessage(`💥 DEMOLISH! ${killed} enemies below ${Math.round(threshold*100)}% HP eliminated.`);
      }
      break;

    case 'oracle:ultimate':
      { const dur = Math.round(15 * mult);
        enemies.forEach(e => { if (e.alive) e.applySlow(0.01, dur); });
        showMessage(`❄ TEMPORAL FREEZE! All enemies frozen for ${dur}s.`);
      }
      break;

    case 'angel:ultimate':
      towers.forEach(t => { if (t.disabled) t.repair(); t.hp = t.maxHp; });
      if (mult > 1) earnGold(economy, Math.round(1000 * (mult - 1)));
      showMessage(`🌟 MIRACLE! All towers rebuilt and fully healed${mult > 1 ? ' + bonus gold' : ''}.`);
      break;

    case 'lich:ultimate':
      { const dur = Math.round(15 * mult);
        let count = 0;
        enemies.filter(e => e.alive && !e.charmed).forEach(e => {
          e.charmed = true;
          _pe.charmedEnemies.push({ enemy: e, timer: dur, atkTimer: 0 });
          count++;
        });
        showMessage(`☠ UNDEAD HORDE! ${count} enemies become allies for ${dur}s.`);
      }
      break;
  }
}

/** Returns the effect multiplier for a power type: 1 / 1.5 / 2 */
function _powerMult(type) {
  return [1, 1.5, 2][(_powerLevels[type] || 1) - 1];
}

/** Upgrade a power type (cooldown/wave/ultimate) — costs 10k or 20k gold. */
function upgradePower(type) {
  const level = _powerLevels[type] || 1;
  if (level >= 3) return;
  const cost = level === 1 ? 10000 : 20000;
  if (!spend(economy, cost)) { showMessage(`Need ${cost}g to upgrade this power.`); return; }
  _powerLevels[type]++;
  if (typeof hideTooltip === 'function') hideTooltip();
  showMessage(`Power upgraded to Lv${_powerLevels[type]}! Effect ×${[1, 1.5, 2][_powerLevels[type] - 1]}`);
  updatePowerPanel();
  updateUI();
}

function updatePowerPanel() {
  const pw = CHARACTER_POWERS[selectedCharacter];
  if (!pw) return;
  _syncPowerSlot('pw-cooldown', pw.cooldown, 'cooldown');
  _syncPowerSlot('pw-wave',     pw.wave,     'wave');
  _syncPowerSlot('pw-ultimate', pw.ultimate, 'ultimate');
}

function _syncPowerSlot(elId, pwDef, type) {
  const el = document.getElementById(elId);
  if (!el || !pwDef) return;

  if (type === 'ultimate' && !ultimateUnlocked) {
    el.className = 'power-slot locked';
    el.innerHTML = `<span class="pw-icon">🔒</span>`
      + `<div class="pw-info"><span class="pw-name">???</span>`
      + `<span class="pw-hidden">Wave 100</span></div>`;
    return;
  }

  let statusHtml = '', disabled = false;
  if (type === 'cooldown') {
    const ready = powerCooldownTimer <= 0;
    disabled = !ready;
    statusHtml = ready
      ? '<span class="pw-ready">Ready</span>'
      : `<div class="pw-cd-bar"><div class="pw-cd-fill" style="width:0%"></div></div>`
        + `<span class="pw-timer">${Math.ceil(powerCooldownTimer)}s</span>`;
  } else if (type === 'wave') {
    disabled = !powerWaveAvailable;
    statusHtml = powerWaveAvailable
      ? '<span class="pw-ready">Ready</span>'
      : '<span class="pw-used">Used</span>';
  } else if (type === 'ultimate') {
    disabled = ultimateWaveCooldown > 0;
    statusHtml = ultimateWaveCooldown <= 0
      ? '<span class="pw-ready">Ready</span>'
      : `<span class="pw-used">${ultimateWaveCooldown} waves</span>`;
  }

  const lvl = _powerLevels[type] || 1;
  const lvlBadge = lvl > 1 ? ` <span class="pw-lvl">Lv${lvl}</span>` : '';
  el.className = 'power-slot' + (disabled ? ' disabled' : '');
  el.innerHTML = `<span class="pw-icon">${pwDef.icon}</span>`
    + `<div class="pw-info"><span class="pw-name">${pwDef.name}${lvlBadge}</span>${statusHtml}</div>`;
}

// ─── Village system ───────────────────────────────────────────────────────────

/** Place one village ≥minDist cells (Chebyshev) from any path cell. */
function _placeVillage() {
  if (!pathCells) return null;
  const { cols, rows } = GRID_CONFIG;
  const pathArr = [...pathCells].map(key => { const [c, r] = key.split(',').map(Number); return { c, r }; });
  for (const minDist of [3, 2]) {
    const candidates = [];
    outer:
    for (let c = 1; c < cols - 1; c++) {
      for (let r = 1; r < rows - 1; r++) {
        if (pathCells.has(`${c},${r}`)) continue;
        for (const { c: pc, r: pr } of pathArr) {
          if (Math.max(Math.abs(c - pc), Math.abs(r - pr)) < minDist) continue outer;
        }
        candidates.push({ col: c, row: r });
      }
    }
    if (candidates.length) {
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      return new Village(pick.col, pick.row);
    }
  }
  return null;
}

function toggleBuildPath() {
  buildingPath = !buildingPath;
  const btn    = document.getElementById('btn-build-path');
  const banner = document.getElementById('path-mode-banner');
  if (btn)    btn.classList.toggle('active', buildingPath);
  if (banner) banner.style.display = buildingPath ? 'flex' : 'none';
  if (!buildingPath) showMessage("Path building cancelled.");
}

function cancelBuildPath() {
  buildingPath = false;
  const btn    = document.getElementById('btn-build-path');
  const banner = document.getElementById('path-mode-banner');
  if (btn)    btn.classList.remove('active');
  if (banner) banner.style.display = 'none';
}

function deselectVillage() {
  selectedVillage = false;
  cancelBuildPath();
  updateVillageInfoPanel();
  updateTowerInfoPanel();
}

function updateVillageInfoPanel() {
  const panel = document.getElementById('village-info');
  if (!panel) return;
  if (!selectedVillage || !village) {
    panel.style.display = 'none';
    cancelBuildPath();
    return;
  }
  panel.style.display = 'flex';

  const el = id => document.getElementById(id);
  if (el('vi-level'))  el('vi-level').textContent  = village.level > 0 ? `Lv${village.level}/5` : 'Not upgraded';
  if (el('vi-status')) el('vi-status').textContent = village.connected
    ? `✓ Connected · Units: ${villageUnits.length}`
    : '✗ Not connected — build a dirt path to the enemy route';

  const s = village.unitStats;
  if (el('vi-stats')) el('vi-stats').textContent =
    `Units — HP: ${s.hp}  ATK: ${s.attack}  DEF: ${s.defense}  Spawn: ${s.spawnSpeed.toFixed(1)}s`;

  // Build path button
  const btnPath = el('btn-build-path');
  if (btnPath) btnPath.classList.toggle('active', buildingPath);

  // Upgrade button
  const btnUp = el('btn-village-upgrade');
  if (btnUp) {
    if (village.level >= 5) {
      btnUp.textContent = 'Village Max Lv5'; btnUp.disabled = true;
    } else {
      const wReq = village.waveRequired();
      const cost = village.upgradeCost();
      const wavOk = waveManager && waveManager.waveNumber >= wReq;
      btnUp.textContent = wavOk
        ? `▲ Upgrade Lv${village.level + 1} (${cost}g)`
        : `🔒 Upgrade Lv${village.level + 1} — wave ${wReq} required`;
      btnUp.disabled = !wavOk || !economy || economy.gold < cost;
    }
  }

  // Equipment button
  const btnEq = el('btn-village-equip');
  if (btnEq) {
    if (village.equipSlotsAvailable > 0) {
      btnEq.style.display = 'inline-block';
      btnEq.textContent   = `🎒 Buy Equipment (${VILLAGE_CONFIG.equipCost}g) ×${village.equipSlotsAvailable}`;
      btnEq.disabled      = !economy || economy.gold < VILLAGE_CONFIG.equipCost;
    } else {
      btnEq.style.display = 'none';
    }
  }
}

function villageUpgrade() {
  if (!village) return;
  const wReq = village.waveRequired();
  if (!waveManager || waveManager.waveNumber < wReq) {
    showMessage(`Village upgrade requires wave ${wReq}.`); return;
  }
  const cost = village.upgradeCost();
  if (cost === 0) { showMessage("Village is already max level."); return; }
  gameConfirm(
    `<span class="conf-title">🏘 Village Upgrade Lv${village.level + 1}</span>`
    + `Upgrade the village?<br>Cost: <span class="conf-cost">${cost}g</span>`
    + `<br><span style="color:#9b59b6;font-size:0.75rem">Randomly boosts one unit stat + unlocks 1 equipment purchase</span>`,
    () => {
      if (!spend(economy, cost)) { showMessage(`Not enough gold! Need ${cost}g.`); return; }
      const boosted = village.upgrade();
      const boostNames = { hp:'HP', defense:'Defense', spawnSpeed:'Spawn Speed', attack:'Attack' };
      showMessage(`Village upgraded to Lv${village.level}! ${boostNames[boosted] || boosted} boosted. 🏘`);
      updateVillageInfoPanel();
    }
  );
}

function villageEquip() {
  if (!village || village.equipSlotsAvailable <= 0) return;
  gameConfirm(
    `<span class="conf-title">🎒 Buy Equipment</span>`
    + `Purchase a random item from the village for <span class="conf-cost">${VILLAGE_CONFIG.equipCost}g</span>?`
    + `<br><span style="color:#7f8c8d;font-size:0.75rem">Item added to your inventory</span>`,
    () => {
      if (!spend(economy, VILLAGE_CONFIG.equipCost)) { showMessage(`Need ${VILLAGE_CONFIG.equipCost}g.`); return; }
      village.equipSlotsAvailable--;
      const freeSlot = (typeof inventory !== 'undefined') ? inventory.findIndex(s => s === null) : -1;
      if (freeSlot !== -1) {
        const drop = getRandomDropItem();
        inventory[freeSlot] = drop;
        if (typeof _refreshInventoryUI === 'function') _refreshInventoryUI();
        showMessage(`${drop.icon} ${drop.name} added to inventory!`);
      } else {
        earnGold(economy, VILLAGE_CONFIG.equipCost);
        showMessage("Inventory full! Gold refunded.");
      }
      updateVillageInfoPanel();
    }
  );
}

// ─── Menu helpers ─────────────────────────────────────────────────────────────

function _toggleMenuShortcuts() {
  const popup = document.getElementById('shortcuts-popup');
  if (popup) popup.style.display = popup.style.display === 'none' || !popup.style.display ? 'flex' : 'none';
}

function _closeShortcuts() {
  const popup = document.getElementById('shortcuts-popup');
  if (popup) popup.style.display = 'none';
}

function _toggleMenuSettings() {
  const sec = document.getElementById('menu-settings');
  if (sec) sec.style.display = sec.style.display === 'none' ? 'block' : 'none';
  _syncMenuDiff();
}

function _syncMenuDiff() {
  ['easy','normal','hard'].forEach(d => {
    const btn = document.getElementById(`ms-diff-${d}`);
    if (btn) btn.classList.toggle('active', d === currentDifficulty);
  });
}

// ─── Canvas hover (village tooltip) ──────────────────────────────────────────

let _canvasHoverVillage = false;

function onCanvasMouseMove(e) {
  if (!village) { if (_canvasHoverVillage) { hideTooltip(); _canvasHoverVillage = false; } return; }
  const rect = canvas.getBoundingClientRect();
  const col  = Math.floor((e.clientX - rect.left)  / GRID_CONFIG.cellSize);
  const row  = Math.floor((e.clientY - rect.top)   / GRID_CONFIG.cellSize);
  const over = col === village.col && row === village.row;
  if (over && !_canvasHoverVillage) {
    _canvasHoverVillage = true;
    showTooltipAt(e.clientX, e.clientY, _villageTooltipHTML());
  } else if (!over && _canvasHoverVillage) {
    _canvasHoverVillage = false;
    hideTooltip();
  }
}

function showTooltipAt(clientX, clientY, html) {
  if (typeof hideTooltip === 'function') hideTooltip();
  const tooltip = document.getElementById('tooltip');
  if (!tooltip) return;
  tooltip.innerHTML      = html;
  tooltip.style.visibility = 'hidden';
  tooltip.style.display    = 'block';
  requestAnimationFrame(() => {
    const tr   = tooltip.getBoundingClientRect();
    let left   = clientX + 16;
    let top    = clientY - 10;
    if (left + tr.width  > window.innerWidth  - 4) left = clientX - tr.width - 16;
    if (top  + tr.height > window.innerHeight - 4) top  = window.innerHeight - tr.height - 4;
    if (top < 4) top = 4;
    tooltip.style.left       = `${left}px`;
    tooltip.style.top        = `${top}px`;
    tooltip.style.visibility = 'visible';
  });
}

function _villageTooltipHTML() {
  if (!village) return '';
  const lvl    = village.level;
  const lvlStr = lvl === 0 ? 'Not upgraded' : `Lv ${lvl} / 5`;
  const connColor = village.connected ? '#2ecc71' : '#e74c3c';
  const connStr   = village.connected
    ? `✓ Connected to enemy route`
    : `✗ Not connected — build a dirt path`;

  const basicCount  = villageUnits.filter(u => u.type === 'basic').length;
  const robustCount = villageUnits.filter(u => u.type === 'robust').length;
  const unitsStr    = (basicCount + robustCount) > 0
    ? `${basicCount} basic · ${robustCount} robust`
    : 'None on map';

  const s = village.unitStats;
  const spawnStr  = `${s.spawnSpeed.toFixed(1)}s`;
  const robustStr = `${(s.robustSpeed ?? VILLAGE_CONFIG.robustInterval).toFixed(1)}s`;

  let upgradeRow = '';
  if (lvl < 5 && waveManager) {
    const cost   = village.upgradeCost();
    const wReq   = village.waveRequired();
    const wavOk  = waveManager.waveNumber >= wReq;
    upgradeRow   = `<tr><td>Next upgrade</td><td style="color:${wavOk ? '#9b59b6' : '#555'}">`
      + `${cost}g · wave ${wReq}${wavOk ? '' : ' 🔒'}</td></tr>`;
  } else if (lvl >= 5) {
    upgradeRow = `<tr><td>Village</td><td style="color:#f1c40f">Max level ★</td></tr>`;
  }

  let equipRow = '';
  if (village.equipSlotsAvailable > 0)
    equipRow = `<tr><td>Equipment</td><td style="color:#e67e22">${village.equipSlotsAvailable} purchase${village.equipSlotsAvailable > 1 ? 's' : ''} available</td></tr>`;

  return `<div class="tt-title">🏘 Village <span style="color:#9b59b6;font-size:0.70rem">${lvlStr}</span></div>`
    + `<div style="color:${connColor};font-size:0.67rem;margin-bottom:6px">${connStr}</div>`
    + `<table style="width:100%;border-collapse:collapse;font-size:0.69rem">`
    + `<tr><td>Units</td><td>${unitsStr}</td></tr>`
    + `<tr><td>Unit HP</td><td>${s.hp}</td></tr>`
    + `<tr><td>Attack</td><td>${s.attack}</td></tr>`
    + `<tr><td>Defense</td><td>${s.defense}</td></tr>`
    + `<tr><td>Spawn rate</td><td>${spawnStr} basic · ${robustStr} robust</td></tr>`
    + upgradeRow + equipRow
    + `</table>`;
}

// ─── Tower build sidebar tooltips ────────────────────────────────────────────

const _TOWER_TOOLTIP_DESC = {
  basic:    'Well-rounded offensive tower. Targets the first enemy in range.',
  sniper:   'High single-target damage at extreme range. Very slow fire rate.',
  slow:     'Slows enemies to 50% speed for 2s — gives all other towers more time to fire.',
  splash:   'Explosive AOE blast hitting all enemies within a radius around impact.',
  arc:      'Hits one target then chains electricity to 2 nearby enemies (65% damage each jump).',
  shield:   'Absorbs incoming damage for all 8 adjacent cells. Recharges every 30s.',
  goldmine: 'Generates gold every second while enemies are on the map. Very fragile — protect it!',
};

function _towerTooltipHTML(type) {
  if (!TOWER_CONFIG || !TOWER_CONFIG[type]) return '';
  const cfg  = TOWER_CONFIG[type];
  const mult = (economy ? DIFFICULTY_CONFIG[currentDifficulty].towerCostMult : 1)
             * (charBonuses?.towerCostMult || 1);
  const cost = Math.round(cfg.cost * mult);

  let rows = '';
  if (type === 'shield') {
    rows = `<tr><td>Shield HP</td><td>${cfg.shieldHp}</td></tr>
            <tr><td>Recharge</td><td>${cfg.rechargeTime}s</td></tr>`;
  } else if (type === 'goldmine') {
    rows = `<tr><td>Gold/s Lv1</td><td>${cfg.goldPerSecond[1]}g</td></tr>
            <tr><td>Gold/s Lv5</td><td>${cfg.goldPerSecond[5]}g</td></tr>`;
  } else if (type === 'slow') {
    rows = `<tr><td>Slow</td><td>−${Math.round(cfg.slowAmount * 100)}% speed</td></tr>
            <tr><td>Duration</td><td>${cfg.slowDuration}s</td></tr>
            <tr><td>Range</td><td>${cfg.range} cells</td></tr>`;
  } else {
    rows = `<tr><td>Damage</td><td>${cfg.damage}</td></tr>
            <tr><td>Range</td><td>${cfg.range} cells</td></tr>
            <tr><td>Fire rate</td><td>${cfg.fireRate}/s</td></tr>`;
    if (type === 'splash') rows += `<tr><td>AoE radius</td><td>${cfg.splashRadius}px</td></tr>`;
    if (type === 'arc')    rows += `<tr><td>Chain jumps</td><td>${cfg.chainJumps}</td></tr>`;
  }

  return `<div class="tt-title">${cfg.name}</div>`
    + `<div style="color:#bdc3c7;font-size:0.67rem;margin-bottom:6px;line-height:1.4">${_TOWER_TOOLTIP_DESC[type]}</div>`
    + `<table style="width:100%;border-collapse:collapse;font-size:0.69rem">`
    + rows
    + `<tr><td>HP</td><td>${cfg.hp}</td></tr>`
    + `<tr style="border-top:1px solid #2c4a6e"><td style="padding-top:3px">Cost</td>`
    + `<td style="color:#f1c40f;padding-top:3px">${cost}g</td></tr>`
    + `</table>`;
}

// ─── Trap build sidebar tooltips ─────────────────────────────────────────────

const _TRAP_TOOLTIP_DESC = {
  spike: 'Blade trap that deals instant damage to the first enemy that steps on it.',
  web:   'Sticky web that severely slows an enemy, letting towers have more time to fire.',
  bomb:  'Explosive charge that detonates on contact, dealing AOE damage to nearby enemies.',
};

function _trapTooltipHTML(type) {
  const descs = { spike: 'Spike Trap', web: 'Web Trap', bomb: 'Bomb Trap' };
  const icons = { spike: '⚔', web: '🕸', bomb: '💣' };
  const name = descs[type] || type;

  let rows = '';
  if (type === 'spike') {
    rows = `<tr><td>Damage</td><td>35</td></tr>
            <tr><td>Target</td><td>1 enemy</td></tr>`;
  } else if (type === 'web') {
    rows = `<tr><td>Slow</td><td>−70% speed</td></tr>
            <tr><td>Duration</td><td>5s</td></tr>`;
  } else if (type === 'bomb') {
    rows = `<tr><td>Damage</td><td>70 AOE</td></tr>
            <tr><td>Radius</td><td>60px</td></tr>`;
  }

  return `<div class="tt-title">${icons[type]} ${name}</div>`
    + `<div style="color:#bdc3c7;font-size:0.67rem;margin-bottom:6px;line-height:1.4">${_TRAP_TOOLTIP_DESC[type]}</div>`
    + `<table style="width:100%;border-collapse:collapse;font-size:0.69rem">`
    + rows
    + `<tr><td>Placement</td><td>Path only</td></tr>`
    + `<tr><td>Triggers</td><td>Once then gone</td></tr>`
    + `<tr style="border-top:1px solid #2c4a6e"><td style="padding-top:3px">Cost</td>`
    + `<td style="color:#f1c40f;padding-top:3px">15g</td></tr>`
    + `</table>`;
}

function showCreditsPopup() {
  const p = document.getElementById('credits-popup');
  if (p) p.style.display = 'flex';
}

function hideCreditsPopup() {
  const p = document.getElementById('credits-popup');
  if (p) p.style.display = 'none';
}

window.addEventListener('load', init);

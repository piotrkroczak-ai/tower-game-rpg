// tower.js — 7 building types: 5 offensive towers + Shield + Gold Mine
// Levels 1-5, upgrade cost ×2 each level, attackable HP, repair system

const TOWER_CONFIG = {
  basic: {
    cost: 50, hp: 120, damage: 18, range: 2.8, fireRate: 0.9,
    upgradeColor: ['#3498db','#2471a3','#1a5276','#154360','#0d2d40'],
    label: 'B', name: 'Basic', description: 'Balanced · 50 gold',
  },
  sniper: {
    cost: 80, hp: 90, damage: 50, range: 5.5, fireRate: 0.35,
    upgradeColor: ['#27ae60','#1e8449','#145a32','#0b5345','#05271d'],
    label: 'S', name: 'Sniper', description: 'Long range, slow · 80 gold',
  },
  slow: {
    cost: 70, hp: 100, damage: 0, range: 2.4, fireRate: 1.1,
    slowAmount: 0.5, slowDuration: 2.0,
    upgradeColor: ['#9b59b6','#7d3c98','#6c3483','#5b2c6f','#4a235a'],
    label: 'R', name: 'Slow', description: 'Slows enemies · 70 gold',
  },
  splash: {
    cost: 150, hp: 130, damage: 45, range: 3.2, fireRate: 0.25,
    splashRadius: 48,
    upgradeColor: ['#e67e22','#ca6f1e','#a04000','#7e5109','#6e2c00'],
    label: 'X', name: 'Splash', description: 'Area of effect · 150 gold',
  },
  arc: {
    // Hits one target then chains to nearby enemies (adjacent cells)
    cost: 110, hp: 100, damage: 22, range: 2.5, fireRate: 0.7,
    chainRadius: 72, chainJumps: 2, chainDamageRatio: 0.65,
    upgradeColor: ['#00cec9','#00b5b0','#009999','#007a7a','#005f5f'],
    label: 'É', name: 'Electric Arc', description: 'Chains to adjacent cells · 110 gold',
    isArc: true,
  },
  shield: {
    // Emits a protection halo over the 8 adjacent cells
    cost: 100, hp: 160, damage: 0, range: 0, fireRate: 0,
    shieldHp: 180, rechargeTime: 30,
    upgradeColor: ['#1abc9c','#17a589','#148f77','#0e6655','#0a4f44'],
    label: 'Ω', name: 'Shield', description: 'Protects 8 adjacent cells · 100 gold',
    isShieldTower: true,
  },
  goldmine: {
    // Very fragile — generates gold only when enemies are present on the map
    cost: 200, hp: 35, damage: 0, range: 0, fireRate: 0,
    goldPerSecond: [0, 2, 4, 7, 11, 16], // index = level (0 unused)
    upgradeColor: ['#f1c40f','#d4ac0d','#b7950b','#9a7d0a','#7d6608'],
    label: 'G', name: 'Gold Mine', description: 'Gold when enemies present · 200 gold (fragile!)',
    isBuilding: true,
  },
};

const TOWER_CELL_SIZE = 40;

const TOWER_PROJ_COLOR = {
  basic: '#f1c40f', sniper: '#ecf0f1', slow: '#a29bfe', splash: '#e17055', arc: '#00d2ff',
};

class Tower {
  /**
   * @param {string} type
   * @param {number} col
   * @param {number} row
   */
  constructor(type, col, row) {
    const cfg = TOWER_CONFIG[type];

    this.type   = type;
    this.col    = col;
    this.row    = row;
    this.level  = 1;
    this.radius = 14;

    this.x = col * TOWER_CELL_SIZE + TOWER_CELL_SIZE / 2;
    this.y = row * TOWER_CELL_SIZE + TOWER_CELL_SIZE / 2;

    // HP
    this.maxHp    = cfg.hp;
    this.hp       = cfg.hp;
    this.disabled = false;
    this.hitFlash = 0; // visual timer after being hit (seconds)

    // Combat
    this.damage   = cfg.damage;
    this.range    = cfg.range * TOWER_CELL_SIZE;
    this.fireRate = cfg.fireRate;
    this.color    = cfg.upgradeColor[0];

    this.slowAmount   = cfg.slowAmount   || 0;
    this.slowDuration = cfg.slowDuration || 0;
    this.splashRadius = cfg.splashRadius || 0;

    this.cooldown      = 0;
    this.kills         = 0;
    this.totalInvested = 0;
    this.frozenTimer   = 0; // seconds remaining frozen (can't fire)

    // Shield tower
    if (cfg.isShieldTower) {
      this.maxShieldHp   = cfg.shieldHp;
      this.shieldHp      = cfg.shieldHp;
      this.shieldActive  = true;
      this.rechargeTime  = cfg.rechargeTime;
      this.rechargeTimer = 0;
    }

    // Gold mine
    if (cfg.isBuilding) {
      this.goldTimer = 0;
    }

    // Electric arc
    if (cfg.isArc) {
      this.chainRadius      = cfg.chainRadius;
      this.chainJumps       = cfg.chainJumps;
      this.chainDamageRatio = cfg.chainDamageRatio;
    }
  }

  // ── Firing ────────────────────────────────────────────────────────────────

  /**
   * @param {number}       dt
   * @param {Array<Enemy>} enemies
   * @returns {Projectile|null}
   */
  update(dt, enemies) {
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);

    // Shield recharge
    if (this.type === 'shield' && !this.shieldActive) {
      this.rechargeTimer = Math.max(0, this.rechargeTimer - dt);
      if (this.rechargeTimer <= 0) {
        this.shieldActive = true;
        this.shieldHp     = this.maxShieldHp;
      }
    }

    if (this.frozenTimer > 0) { this.frozenTimer = Math.max(0, this.frozenTimer - dt); return null; }
    if (this.disabled || (this.damage === 0 && this.slowAmount === 0 && this.splashRadius === 0)) return null;

    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.cooldown > 0) return null;

    const target = this._findTarget(enemies);
    if (!target) return null;

    this.cooldown = 1 / this.fireRate;

    const proj    = new Projectile(this.x, this.y, target, this.damage);
    proj.color    = TOWER_PROJ_COLOR[this.type] || '#f1c40f';
    proj.radius   = this.type === 'splash' ? 7 : this.type === 'sniper' ? 3 : 4;
    if (this.slowAmount   > 0) { proj.slowAmount = this.slowAmount; proj.slowDuration = this.slowDuration; }
    if (this.splashRadius > 0) { proj.isSplash = true;             proj.splashRadius = this.splashRadius; }
    if (this.chainRadius  > 0) {
      proj.isArc            = true;
      proj.chainRadius      = this.chainRadius;
      proj.chainJumps       = this.chainJumps;
      proj.chainDamageRatio = this.chainDamageRatio;
    }

    return proj;
  }

  _findTarget(enemies) {
    let best = null, bestDist = -1;
    for (const e of enemies) {
      if (!e.alive) continue;
      const d = Math.hypot(e.x - this.x, e.y - this.y);
      if (d <= this.range && e.distanceTraveled > bestDist) { best = e; bestDist = e.distanceTraveled; }
    }
    return best;
  }

  // ── Damage and repair ─────────────────────────────────────────────────────

  /**
   * Receives direct damage (shield check already done upstream in game.js).
   * @param {number} damage
   */
  takeDamage(damage) {
    if (this.disabled) return;
    this.hp       = Math.max(0, this.hp - damage);
    this.hitFlash = 0.3;
    if (this.hp === 0) this.disabled = true;
  }

  /** Gold returned when selling. Ratio defaults to 0.5; Merchant character raises it. */
  sellValue(ratio = 0.5) {
    return Math.round((this.totalInvested || TOWER_CONFIG[this.type].cost) * ratio);
  }

  /** Gold charged when moving = 35% of total invested. */
  moveValue() {
    return Math.round((this.totalInvested || TOWER_CONFIG[this.type].cost) * 0.35);
  }

  repairCost() {
    if (this.level >= 6) return Math.round((this.totalInvested || TOWER_CONFIG[this.type].cost) * 0.60);
    return Math.round(TOWER_CONFIG[this.type].cost / 2) * this.level;
  }

  repair() {
    this.hp       = this.maxHp;
    this.disabled = false;
    this.hitFlash = 0;
  }

  // ── Upgrades (levels 1-5 classic; 6-100 extended via global kills) ──────────

  /** Cost to upgrade to next level. Level 6+ = buildCost × 2^(level-5). */
  upgradeCost() {
    if (this.level >= 100) return 0;
    if (this.level < 5) return 60 * Math.pow(2, this.level - 1);
    return Math.round(TOWER_CONFIG[this.type].cost * Math.pow(2, this.level - 5));
  }

  /** Global kills required to unlock extended level (≥6). */
  killsRequired(level) {
    if (level <= 5) return 0;
    return Math.round(100 * Math.pow(2, level - 6));
  }

  upgrade() {
    if (this.level >= 100) return false;
    this.level++;

    // Levels 6-100: +20% to all offensive stats
    if (this.level >= 6) {
      if (this.damage      > 0) this.damage      = Math.round(this.damage      * 1.20);
      if (this.fireRate    > 0) this.fireRate     = parseFloat((this.fireRate   * 1.20).toFixed(2));
      if (this.range       > 0) this.range        = Math.round(this.range       * 1.05);
      if (this.splashRadius> 0) this.splashRadius = Math.round(this.splashRadius* 1.10);
      if (this.slowAmount  > 0) this.slowAmount   = Math.min(0.99, parseFloat((this.slowAmount + 0.02).toFixed(2)));
      this.maxHp = Math.round(this.maxHp * 1.12);
      this.color = '#c0a000'; // golden tint for extended levels
      return true;
    }

    this.color = TOWER_CONFIG[this.type].upgradeColor[this.level - 1];

    const high = this.level >= 4; // levels 4-5: major bonuses

    switch (this.type) {
      case 'basic':
        this.damage   = Math.round(this.damage   * (high ? 1.6 : 1.4));
        this.fireRate = parseFloat((this.fireRate * (high ? 1.25 : 1.15)).toFixed(2));
        break;
      case 'sniper':
        this.damage = Math.round(this.damage * (high ? 1.75 : 1.5));
        this.range  = Math.round(this.range  * (high ? 1.2  : 1.15));
        break;
      case 'slow':
        this.slowAmount   = parseFloat(Math.min(0.92, this.slowAmount + (high ? 0.08 : 0.10)).toFixed(2));
        this.slowDuration = parseFloat((this.slowDuration + 0.8).toFixed(1));
        break;
      case 'splash':
        this.damage       = Math.round(this.damage       * (high ? 1.65 : 1.45));
        this.splashRadius = Math.round(this.splashRadius * (high ? 1.25 : 1.15));
        break;
      case 'arc':
        this.damage = Math.round(this.damage * (high ? 1.5 : 1.3));
        if (this.level === 3 || this.level === 4) this.chainJumps++;
        if (high) this.chainRadius = Math.round(this.chainRadius * 1.2);
        break;
      case 'shield':
        this.maxShieldHp  += high ? 380 : 190;
        this.shieldHp      = Math.min(this.shieldHp + 190, this.maxShieldHp);
        this.rechargeTime  = Math.max(10, this.rechargeTime - 5);
        break;
      case 'goldmine':
        this.maxHp = Math.round(this.maxHp * 1.5);
        this.hp    = this.maxHp; // upgrade also repairs the mine
        break;
    }
    return true;
  }

  // ── Shield (adjacent cell protection) ────────────────────────────────────

  /**
   * Returns true if this shield tower is protecting cell (targetCol, targetRow).
   * Covers own cell + 8 adjacent cells.
   */
  isShielding(targetCol, targetRow) {
    return this.type === 'shield'
      && this.shieldActive
      && Math.abs(this.col - targetCol) <= 1
      && Math.abs(this.row - targetRow) <= 1;
  }

  /** Absorbs damage into the shield pool. */
  absorbWithShield(damage) {
    this.shieldHp -= damage;
    this.hitFlash  = 0.2;
    if (this.shieldHp <= 0) {
      this.shieldHp      = 0;
      this.shieldActive  = false;
      this.rechargeTimer = this.rechargeTime;
    }
  }

  // ── Readable stats ────────────────────────────────────────────────────────

  getStatsString() {
    const hp = `HP: ${this.hp}/${this.maxHp}`;
    if (this.type === 'shield') {
      const shield = this.shieldActive
        ? `Shield: ${this.shieldHp}/${this.maxShieldHp}`
        : `Recharge: ${Math.ceil(this.rechargeTimer)}s`;
      return `${hp}  ${shield}  Recharge: ${this.rechargeTime}s`;
    }
    if (this.type === 'goldmine') {
      const gps = TOWER_CONFIG.goldmine.goldPerSecond;
      const idx = Math.min(this.level, gps.length - 1);
      return `${hp}  Gold/s: ${gps[idx]}`;
    }
    const parts = [
      hp,
      `Damage: ${this.damage}`,
      `Range: ${(this.range / TOWER_CELL_SIZE).toFixed(1)}c`,
      `Rate: ${this.fireRate.toFixed(1)}/s`,
    ];
    if (this.type === 'slow')   parts.push(`Slow: −${Math.round((1 - this.slowAmount) * 100)}% / ${this.slowDuration}s`);
    if (this.type === 'splash') parts.push(`Radius: ${this.splashRadius}px`);
    if (this.type === 'arc')    parts.push(`Chain: ${this.chainJumps} jumps (×${this.chainDamageRatio})`);
    return parts.join('  ');
  }

  // ── Rendering ─────────────────────────────────────────────────────────────

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {boolean} showRange
   */
  draw(ctx, showRange = false) {
    const s = this.radius;

    // Shield aura (drawn behind the tower)
    if (this.type === 'shield') this._drawShieldAura(ctx);

    // Range circle
    if (showRange && this.range > 0) {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.range, 0, Math.PI * 2);
      ctx.strokeStyle = this.color + '66';
      ctx.lineWidth   = 1;
      ctx.stroke();
      ctx.fillStyle   = this.color + '14';
      ctx.fill();
    }

    // Base (greyed out if destroyed)
    ctx.globalAlpha = this.disabled ? 0.38 : 1.0;
    ctx.fillStyle   = this.type === 'goldmine' ? '#6b4c0a' : '#1c2e3e';
    ctx.fillRect(this.x - s, this.y - s, s * 2, s * 2);

    // Turret / icon
    ctx.beginPath();
    ctx.arc(this.x, this.y, s * 0.65, 0, Math.PI * 2);
    ctx.fillStyle = this.disabled ? '#555' : this.color;
    ctx.fill();

    // Label
    ctx.fillStyle    = '#fff';
    ctx.font         = `bold ${Math.round(s * 0.7)}px monospace`;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(TOWER_CONFIG[this.type].label, this.x, this.y);
    ctx.globalAlpha = 1.0;

    // Red flash on hit
    if (this.hitFlash > 0) {
      ctx.fillStyle = `rgba(231,76,60,${Math.min(0.85, this.hitFlash * 2.8)})`;
      ctx.fillRect(this.x - s, this.y - s, s * 2, s * 2);
    }

    // Ice overlay when frozen
    if (this.frozenTimer > 0) {
      ctx.fillStyle = `rgba(77,208,225,0.45)`;
      ctx.fillRect(this.x - s, this.y - s, s * 2, s * 2);
      ctx.strokeStyle = 'rgba(178,235,242,0.9)';
      ctx.lineWidth   = 2;
      ctx.strokeRect(this.x - s + 1, this.y - s + 1, s * 2 - 2, s * 2 - 2);
      ctx.fillStyle = 'rgba(178,235,242,0.85)';
      ctx.font = `bold ${Math.round(s * 0.65)}px monospace`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('❄', this.x, this.y - s * 0.9);
    }

    // Destroyed tower: red cross
    if (this.disabled) {
      ctx.fillStyle    = 'rgba(231,76,60,0.85)';
      ctx.font         = `bold ${s * 1.1}px monospace`;
      ctx.textAlign    = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✕', this.x, this.y);
    }

    // HP bar (always visible when damaged)
    if (this.hp < this.maxHp || this.disabled) this._drawHpBar(ctx);

    // Shield bar
    if (this.type === 'shield') this._drawShieldBar(ctx);

    // Gold progress bar (gold mine)
    if (this.type === 'goldmine' && !this.disabled) {
      const bx = this.x - s, by = this.y + s + 9;
      ctx.fillStyle = '#333';
      ctx.fillRect(bx, by, s * 2, 3);
      ctx.fillStyle = '#f1c40f';
      ctx.fillRect(bx, by, s * 2 * (this.goldTimer || 0), 3);
    }

    // Level dots
    if (!this.disabled) {
      const sp = 7, sx = this.x - ((this.level - 1) * sp) / 2;
      for (let i = 0; i < this.level; i++) {
        ctx.beginPath();
        ctx.arc(sx + i * sp, this.y + s + 5, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = '#f1c40f';
        ctx.fill();
      }
    }
  }

  _drawHpBar(ctx) {
    const bw = this.radius * 2, bh = 4;
    const bx = this.x - this.radius, by = this.y - this.radius - 8;
    const ratio = this.hp / this.maxHp;
    ctx.fillStyle = '#333';
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = this.disabled ? '#e74c3c' : ratio > 0.5 ? '#2ecc71' : ratio > 0.25 ? '#f39c12' : '#e74c3c';
    ctx.fillRect(bx, by, bw * ratio, bh);
  }

  _drawShieldBar(ctx) {
    const bw = this.radius * 2, bh = 3;
    const bx = this.x - this.radius, by = this.y - this.radius - 14;
    if (!this.shieldActive) {
      const progress = 1 - (this.rechargeTimer / this.rechargeTime);
      ctx.fillStyle = '#333'; ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = '#1abc9c'; ctx.fillRect(bx, by, bw * progress, bh);
    } else {
      const ratio = this.shieldHp / this.maxShieldHp;
      ctx.fillStyle = '#333'; ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = `rgba(26,188,156,0.9)`; ctx.fillRect(bx, by, bw * ratio, bh);
    }
  }

  _drawShieldAura(ctx) {
    const cs = TOWER_CELL_SIZE;
    for (let dc = -1; dc <= 1; dc++) {
      for (let dr = -1; dr <= 1; dr++) {
        if (dc === 0 && dr === 0) continue;
        const cx = (this.col + dc) * cs + 1;
        const cy = (this.row + dr) * cs + 1;
        ctx.fillStyle   = this.shieldActive ? 'rgba(26,188,156,0.13)' : 'rgba(80,80,80,0.07)';
        ctx.fillRect(cx, cy, cs - 2, cs - 2);
        ctx.strokeStyle = this.shieldActive ? '#1abc9c' : '#444';
        ctx.lineWidth   = this.shieldActive ? 1.5 : 0.5;
        ctx.strokeRect(cx, cy, cs - 2, cs - 2);
      }
    }
  }
}

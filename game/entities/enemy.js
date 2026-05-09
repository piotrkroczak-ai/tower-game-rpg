// enemy.js — enemy types, movement, slow effect, tower attacks, and superpowers

// Base stats (easy difficulty). Difficulty multipliers are applied in wave.js / game.js.
const ENEMY_CONFIG = {
  basic: {
    hp: 50,   speed: 1.0, reward: 10,  color: '#e74c3c', radius: 10, label: '',
    attack: { damage: 5,  range: 58, cooldown: 2.5 },
  },
  fast: {
    hp: 30,   speed: 2.5, reward: 15,  color: '#f39c12', radius: 8,  label: 'F',
    attack: { damage: 3,  range: 44, cooldown: 0.9 },
  },
  tank: {
    hp: 250,  speed: 0.5, reward: 30,  color: '#8e44ad', radius: 14, label: 'T',
    attack: { damage: 18, range: 55, cooldown: 3.2 },
  },
  boss: {
    hp: 1000, speed: 0.3, reward: 100, color: '#1a252f', radius: 18, label: '!',
    outlineColor: '#e74c3c',
    attack: { damage: 40, range: 72, cooldown: 2.0 },
  },
  freezer: {
    hp: 70,   speed: 0.9, reward: 25,  color: '#4dd0e1', radius: 11, label: '❄',
    outlineColor: '#b2ebf2',
    attack: { damage: 0, range: 62, cooldown: 3.5 },
    freezeDuration: 2.0,
  },
  // ── Superpowers ──────────────────────────────────────────────────────────────
  armored: {
    hp: 65,  speed: 1.0, reward: 18, color: '#7f8c8d', radius: 11, label: 'A',
    outlineColor: '#bdc3c7',
    attack: { damage: 6, range: 58, cooldown: 2.5 },
  },
  berserker: {
    hp: 38,  speed: 2.5, reward: 22, color: '#c0392b', radius: 9,  label: 'B',
    attack: { damage: 4, range: 44, cooldown: 0.9 },
  },
  regen: {
    hp: 300, speed: 0.5, reward: 45, color: '#16a085', radius: 14, label: 'R',
    outlineColor: '#1abc9c',
    attack: { damage: 20, range: 55, cooldown: 3.2 },
    regenRate: 5,
  },
};

const CELL_SIZE = 40;

class Enemy {
  /**
   * @param {string} type       - key in ENEMY_CONFIG
   * @param {Array}  waypoints  - path as {col, row}[]
   * @param {number} hpScale    - HP multiplier (wave × difficulty)
   * @param {number} speedScale - speed multiplier (wave progression)
   */
  constructor(type, waypoints, hpScale = 1.0, speedScale = 1.0) {
    const cfg = ENEMY_CONFIG[type];

    this.type         = type;
    this.radius       = cfg.radius;
    this.color        = cfg.color;
    this.outlineColor = cfg.outlineColor || '#fff';
    this.label        = cfg.label;

    // Individual random variation: ±15% HP, ±10% speed
    const hpJitter    = 1 + (Math.random() * 0.30 - 0.15);
    const speedJitter = 1 + (Math.random() * 0.20 - 0.10);

    this.maxHp  = Math.max(1, Math.round(cfg.hp * hpScale * hpJitter));
    this.hp     = this.maxHp;
    this.speed  = cfg.speed * speedScale * speedJitter;
    this.reward = cfg.reward;

    // Tower attack stats
    this.attackDamage   = cfg.attack.damage;
    this.attackRange    = cfg.attack.range;
    this.attackCooldown = cfg.attack.cooldown;
    this.attackTimer    = Math.random() * cfg.attack.cooldown; // stagger initial attacks

    // Waypoint-based movement
    this.waypoints = waypoints.map(wp => ({
      x: wp.col * CELL_SIZE + CELL_SIZE / 2,
      y: wp.row * CELL_SIZE + CELL_SIZE / 2,
    }));

    this.waypointIndex    = 0;
    this.x                = this.waypoints[0].x;
    this.y                = this.waypoints[0].y;
    this.alive            = true;
    this.reached          = false;
    this.distanceTraveled = 0;
    this._rewarded        = false;

    // Slow effect (Slow tower)
    this.slowFactor = 1.0;
    this.slowTimer  = 0;

    // Superpower flags
    this.armorActive      = (type === 'armored');   // absorbs first hit
    this.berserkerActive  = false;                  // speed ×2 below 40% HP
    this.regenRate        = cfg.regenRate || 0;     // HP/s regeneration
    this.hasAura          = (type === 'boss');       // reduces nearby allies' damage taken
    this.auraMult         = 1.0;                    // set each frame by game.js
  }

  /**
   * Applies a slow effect. Keeps the strongest slow and longest duration.
   * @param {number} slowAmount - speed factor (0.5 = half speed)
   * @param {number} duration   - duration in seconds
   */
  applySlow(slowAmount, duration) {
    if (slowAmount < this.slowFactor || this.slowTimer <= 0) this.slowFactor = slowAmount;
    this.slowTimer = Math.max(this.slowTimer, duration);
  }

  /** @param {number} dt */
  update(dt) {
    if (!this.alive || this.reached) return;

    if (this.slowTimer > 0) {
      this.slowTimer -= dt;
      if (this.slowTimer <= 0) this.slowFactor = 1.0;
    }

    // Berserker: double speed when HP drops below 40%
    if (this.type === 'berserker' && !this.berserkerActive && this.hp / this.maxHp < 0.40) {
      this.berserkerActive = true;
      this.speed *= 2.0;
    }

    // Regen: restore HP over time
    if (this.regenRate > 0) {
      this.hp = Math.min(this.maxHp, this.hp + this.regenRate * dt);
    }

    if (this.waypointIndex >= this.waypoints.length) {
      this.reached = true;
      this.alive   = false;
      return;
    }

    const target = this.waypoints[this.waypointIndex];
    const dx     = target.x - this.x;
    const dy     = target.y - this.y;
    const dist   = Math.hypot(dx, dy);
    const step   = this.speed * this.slowFactor * CELL_SIZE * dt;

    if (dist <= step) {
      this.x = target.x;
      this.y = target.y;
      this.distanceTraveled += dist;
      this.waypointIndex++;
    } else {
      this.x += (dx / dist) * step;
      this.y += (dy / dist) * step;
      this.distanceTraveled += step;
    }
  }

  /**
   * Handles the enemy attacking nearby towers.
   * Called from game.js which then applies damage and checks shield.
   * @param {number} dt
   * @param {Array<Tower>} towers
   * @returns {{ target: Tower, damage: number }|null} attack to apply, or null
   */
  updateAttack(dt, towers) {
    if (!this.alive || this.reached) return null;

    this.attackTimer -= dt;
    if (this.attackTimer > 0) return null;

    // Target the closest non-disabled tower within attack range
    let closest = null, minDist = Infinity;
    for (const t of towers) {
      if (t.disabled) continue;
      const d = Math.hypot(t.x - this.x, t.y - this.y);
      if (d <= this.attackRange && d < minDist) { minDist = d; closest = t; }
    }

    if (!closest) return null;

    this.attackTimer = this.attackCooldown;
    if (this.type === 'freezer') {
      return { target: closest, damage: 0, freeze: true, freezeDuration: ENEMY_CONFIG.freezer.freezeDuration };
    }
    return { target: closest, damage: this.attackDamage };
  }

  /** @param {number} damage */
  takeDamage(damage) {
    if (this.armorActive) { this.armorActive = false; return; }
    const effective = Math.round(damage * (this.auraMult || 1.0));
    this.hp -= effective;
    if (this.hp <= 0) { this.hp = 0; this.alive = false; }
  }

  /** @param {CanvasRenderingContext2D} ctx */
  draw(ctx) {
    if (!this.alive) return;

    // Pulsing ring for freezer enemy
    if (this.type === 'freezer') {
      const pulse = 0.5 + 0.5 * Math.sin(Date.now() / 280);
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius + 4 + pulse * 3, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(77,208,225,${0.5 + pulse * 0.4})`;
      ctx.lineWidth   = 2;
      ctx.stroke();
    }

    // Armored: silver shield ring while armor is active
    if (this.armorActive) {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius + 5, 0, Math.PI * 2);
      ctx.strokeStyle = '#bdc3c7';
      ctx.lineWidth   = 3;
      ctx.stroke();
    }

    // Berserker: red glow when enraged
    if (this.berserkerActive) {
      const pulse = 0.5 + 0.5 * Math.sin(Date.now() / 150);
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius + 5 + pulse * 2, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(231,76,60,${0.6 + pulse * 0.3})`;
      ctx.lineWidth   = 2.5;
      ctx.stroke();
    }

    // Regen: slow green pulse
    if (this.regenRate > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(Date.now() / 600);
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius + 4 + pulse * 2, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(26,188,156,${0.4 + pulse * 0.3})`;
      ctx.lineWidth   = 2;
      ctx.stroke();
    }

    // Boss aura: gold pulsing ring
    if (this.hasAura) {
      const pulse = 0.5 + 0.5 * Math.sin(Date.now() / 400);
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius + 7 + pulse * 4, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(241,196,15,${0.35 + pulse * 0.3})`;
      ctx.lineWidth   = 2.5;
      ctx.stroke();
    }

    // Blue glow when slowed
    if (this.slowTimer > 0) {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius + 5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(93,173,226,0.75)';
      ctx.lineWidth   = 2.5;
      ctx.stroke();
    }

    // Body
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fillStyle   = this.color;
    ctx.fill();
    ctx.strokeStyle = this.outlineColor;
    ctx.lineWidth   = this.type === 'boss' ? 3 : 1.5;
    ctx.stroke();

    if (this.label) {
      ctx.fillStyle    = '#fff';
      ctx.font         = `bold ${Math.round(this.radius * 0.9)}px monospace`;
      ctx.textAlign    = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.label, this.x, this.y);
    }

    // Health bar
    const bw    = this.radius * 2 + 4;
    const bh    = 4;
    const bx    = this.x - bw / 2;
    const by    = this.y - this.radius - 9;
    const ratio = this.hp / this.maxHp;
    ctx.fillStyle = '#444';
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = ratio > 0.5 ? '#2ecc71' : ratio > 0.25 ? '#f39c12' : '#e74c3c';
    ctx.fillRect(bx, by, bw * ratio, bh);
  }
}

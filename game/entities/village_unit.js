// village_unit.js — Village troops: walk dirt path → toward enemy spawn, guard the junction zone

const VILLAGE_UNIT_BASE = {
  basic:  { hpMult: 1.0, attackMult: 1.0, speed: 38, fireRate: 1.1, radius: 7,  color: '#5d9e6c', label: 'v' },
  robust: { hpMult: 3.0, attackMult: 2.5, speed: 26, fireRate: 0.6, radius: 10, color: '#2e7d4a', label: 'V' },
};

// Attack range = 3 path cells from junction (120 px)
const JUNCTION_ATTACK_RANGE = 120;

class VillageUnit {
  /**
   * @param {string}       type        - 'basic' | 'robust'
   * @param {number}       startX
   * @param {number}       startY
   * @param {Array<{x,y}>} fullPath    - pixel waypoints: village → junction → enemy spawn
   * @param {object}       stats       - village unit stats (modified by upgrades)
   * @param {{x,y}}        junctionPos - pixel center of the junction cell
   */
  constructor(type, startX, startY, fullPath, stats, junctionPos) {
    const base    = VILLAGE_UNIT_BASE[type];
    this.type     = type;
    this.x        = startX;
    this.y        = startY;
    this.alive    = true;
    this.radius   = base.radius;
    this.color    = base.color;
    this.label    = base.label;

    this.maxHp    = Math.round(stats.hp * base.hpMult);
    this.hp       = this.maxHp;
    this.defense  = stats.defense || 0;
    this.attack   = Math.round(stats.attack * base.attackMult);
    this.speed    = base.speed;
    this.fireRate = base.fireRate;
    this.atkTimer = 0;

    this.path    = fullPath;
    this.pathIdx = 0;

    // Junction pixel position — attack zone center
    this.junctionX = junctionPos ? junctionPos.x : startX;
    this.junctionY = junctionPos ? junctionPos.y : startY;
  }

  update(dt, enemies) {
    if (!this.alive) return;
    this.atkTimer = Math.max(0, this.atkTimer - dt);

    // Attack the nearest enemy within 3 cells of the junction
    if (this.atkTimer <= 0) {
      let nearest = null, minDist = Infinity;
      for (const e of enemies) {
        if (!e.alive || e.charmed) continue;
        const dJunction = Math.hypot(e.x - this.junctionX, e.y - this.junctionY);
        if (dJunction <= JUNCTION_ATTACK_RANGE) {
          if (dJunction < minDist) { minDist = dJunction; nearest = e; }
        }
      }
      if (nearest) {
        nearest.takeDamage(this.attack);
        this.atkTimer = 1 / this.fireRate;
      }
    }

    // Walk the path (toward enemy spawn); disappear when path ends
    if (this.pathIdx >= this.path.length) { this.alive = false; return; }
    const wp   = this.path[this.pathIdx];
    const dx   = wp.x - this.x;
    const dy   = wp.y - this.y;
    const dist = Math.hypot(dx, dy);
    const step = this.speed * dt;
    if (dist <= step) {
      this.x = wp.x; this.y = wp.y;
      this.pathIdx++;
    } else {
      this.x += (dx / dist) * step;
      this.y += (dy / dist) * step;
    }
  }

  takeDamage(damage) {
    const effective = Math.max(1, damage - this.defense);
    this.hp -= effective;
    if (this.hp <= 0) { this.hp = 0; this.alive = false; }
  }

  draw(ctx) {
    if (!this.alive) return;

    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fillStyle   = this.color;
    ctx.fill();
    ctx.strokeStyle = '#a8d8a8';
    ctx.lineWidth   = 1.5;
    ctx.stroke();

    ctx.fillStyle    = '#fff';
    ctx.font         = `bold ${Math.round(this.radius * 0.85)}px monospace`;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.label, this.x, this.y);

    const bw    = this.radius * 2 + 4;
    const ratio = this.hp / this.maxHp;
    ctx.fillStyle = '#222';
    ctx.fillRect(this.x - bw / 2, this.y - this.radius - 6, bw, 3);
    ctx.fillStyle = '#5d9e6c';
    ctx.fillRect(this.x - bw / 2, this.y - this.radius - 6, bw * ratio, 3);
  }
}

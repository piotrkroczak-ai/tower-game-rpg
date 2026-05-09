// projectile.js — Moves toward target, supports slow and AOE (splash)

const PROJECTILE_CONFIG = {
  speed: 300, // pixels per second
};

class Projectile {
  /**
   * @param {number} x       - spawn position X
   * @param {number} y       - spawn position Y
   * @param {Enemy}  target  - targeted enemy
   * @param {number} damage  - damage to deal on impact
   */
  constructor(x, y, target, damage) {
    this.x      = x;
    this.y      = y;
    this.target = target;
    this.damage = damage;
    this.alive  = true;

    // Set by the firing tower
    this.color  = '#f1c40f';
    this.radius = 4;

    // Slow effect (Slow tower)
    this.slowAmount   = 0;
    this.slowDuration = 0;

    // Area-of-effect (Splash tower)
    this.isSplash     = false;
    this.splashRadius = 0;

    // Set to true on the frame an impact occurs (game.js processes effects)
    this.impacted = false;
    this.impactX  = 0;
    this.impactY  = 0;
  }

  /** @param {number} dt */
  update(dt) {
    if (!this.alive) return;

    // If target is dead: normal projectiles disappear,
    // splash projectiles continue to the last known position to explode anyway
    if (!this.target.alive && !this.isSplash) {
      this.alive = false;
      return;
    }

    const targetX = this.target.x;
    const targetY = this.target.y;
    const dx      = targetX - this.x;
    const dy      = targetY - this.y;
    const dist    = Math.hypot(dx, dy);
    const step    = PROJECTILE_CONFIG.speed * dt;

    if (dist <= step) {
      // Impact
      this.impactX  = targetX;
      this.impactY  = targetY;
      this.impacted = true;

      // Normal projectiles deal damage directly;
      // for splash, game.js handles AOE on all nearby enemies
      if (!this.isSplash && this.target.alive) {
        this.target.takeDamage(this.damage);
      }

      this.alive = false;
    } else {
      this.x += (dx / dist) * step;
      this.y += (dy / dist) * step;
    }
  }

  /** @param {CanvasRenderingContext2D} ctx */
  draw(ctx) {
    if (!this.alive) return;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = this.color;
    ctx.fill();
  }
}

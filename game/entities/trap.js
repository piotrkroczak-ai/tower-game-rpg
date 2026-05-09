// trap.js — Path traps: placed on path cells, trigger on enemy contact, cleared end of wave

const TRAP_COST = 15; // gold cost per trap (all types)

const TRAP_CONFIG = {
  spike: {
    color: '#c0392b', label: '⚔', name: 'Spike Trap',
    damage: 35, triggerRadius: 14,
    description: '35 damage on contact',
  },
  web: {
    color: '#2471a3', label: '🕸', name: 'Web Trap',
    slowAmount: 0.30, slowDuration: 5.0, triggerRadius: 14,
    description: '−70% speed for 5s',
  },
  bomb: {
    color: '#e67e22', label: '💣', name: 'Bomb Trap',
    damage: 70, splashRadius: 60, triggerRadius: 14,
    description: '70 AOE damage',
  },
};

const TRAP_CELL_SIZE = 40;

class Trap {
  /**
   * @param {'spike'|'web'|'bomb'} type
   * @param {number} col
   * @param {number} row
   */
  constructor(type, col, row) {
    const cfg = TRAP_CONFIG[type];
    this.type          = type;
    this.col           = col;
    this.row           = row;
    this.x             = col * TRAP_CELL_SIZE + TRAP_CELL_SIZE / 2;
    this.y             = row * TRAP_CELL_SIZE + TRAP_CELL_SIZE / 2;
    this.color         = cfg.color;
    this.label         = cfg.label;
    this.triggerRadius = cfg.triggerRadius;
    this.active        = true;
  }

  /**
   * Checks if any enemy is close enough to trigger this trap.
   * Returns trigger data for game.js to process, or null.
   * @param {Enemy[]} enemies
   * @returns {{ trapType, enemy, x, y }|null}
   */
  tryTrigger(enemies) {
    if (!this.active) return null;
    for (const e of enemies) {
      if (!e.alive) continue;
      if (Math.hypot(e.x - this.x, e.y - this.y) <= this.triggerRadius) {
        this.active = false;
        return { trapType: this.type, enemy: e, x: this.x, y: this.y };
      }
    }
    return null;
  }

  /** @param {CanvasRenderingContext2D} ctx */
  draw(ctx) {
    if (!this.active) return;
    const s = 9;
    ctx.fillStyle   = this.color + '33';
    ctx.fillRect(this.x - s, this.y - s, s * 2, s * 2);
    ctx.strokeStyle = this.color + 'bb';
    ctx.lineWidth   = 1.5;
    ctx.strokeRect(this.x - s + 1, this.y - s + 1, s * 2 - 2, s * 2 - 2);
    ctx.fillStyle    = '#fff';
    ctx.font         = 'bold 11px monospace';
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.label, this.x, this.y);
  }
}

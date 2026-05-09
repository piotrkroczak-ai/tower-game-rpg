// village.js — Village: dirt path building, unit spawning, upgrades (Lv0→5)

const VILLAGE_CONFIG = {
  upgradeCosts:   [500, 1000, 2000, 4000, 8000],  // cost for reaching Lv1-5
  waveRequired:   [10,  20,   30,   40,   50],     // min wave per level
  equipCost:      20000,
  dirtPathCost:   400,                             // gold per dirt block
  spawnInterval:  10,                              // seconds for basic unit
  robustInterval: 45,                              // seconds for robust unit
};

const VILLAGE_BOOST_KEYS = ['hp', 'defense', 'spawnSpeed', 'attack'];

const CS = 40; // cell size (must match GRID_CONFIG.cellSize)

class Village {
  constructor(col, row) {
    this.col  = col;
    this.row  = row;
    this.x    = col * CS + CS / 2;
    this.y    = row * CS + CS / 2;

    this.level     = 0;
    this.connected = false;
    this.dirtCells = [];          // [{col,row}] all placed dirt blocks
    this.orderedPath = [];        // [{x,y}] pixel waypoints: village → junction
    this.junctionCell = null;     // {col,row} where dirt meets enemy path

    this.spawnTimer  = 0;
    this.robustTimer = 0;

    // Base stats for spawned units (mutated by upgrades)
    this.unitStats = {
      hp:          40,
      defense:     0,
      attack:      8,
      spawnSpeed:  VILLAGE_CONFIG.spawnInterval,
      robustSpeed: VILLAGE_CONFIG.robustInterval,
    };

    this.equipSlotsAvailable = 0;  // number of equipment purchases waiting
    this._lastBoost = null;        // stat key boosted by last upgrade (for display)
  }

  // ── Dirt path ──────────────────────────────────────────────────────────────

  canPlaceDirt(col, row) {
    // Must be adjacent (4-dir) to the village cell or an existing dirt cell
    const adj4 = [[1,0],[-1,0],[0,1],[0,-1]];
    for (const [dc, dr] of adj4) {
      if (col === this.col + dc && row === this.row + dr) return true;
    }
    for (const d of this.dirtCells) {
      for (const [dc, dr] of adj4) {
        if (col === d.col + dc && row === d.row + dr) return true;
      }
    }
    return false;
  }

  addDirtCell(col, row) {
    if (this.dirtCells.some(c => c.col === col && c.row === row)) return false;
    this.dirtCells.push({ col, row });
    this._recomputePath();
    return true;
  }

  // BFS from village through dirt cells to the closest junction with the enemy path
  _recomputePath() {
    const dirtSet  = new Set(this.dirtCells.map(c => `${c.col},${c.row}`));
    const adj4     = [[-1,0],[1,0],[0,-1],[0,1]];

    // Junction candidates = dirt cells adjacent to any enemy path cell
    const junctions = this.dirtCells.filter(c =>
      adj4.some(([dc, dr]) => (typeof pathCells !== 'undefined') && pathCells.has(`${c.col + dc},${c.row + dr}`))
    );

    if (!junctions.length) {
      this.connected = false; this.orderedPath = []; this.junctionCell = null; return;
    }

    const startKey = `${this.col},${this.row}`;
    const queue    = [{ col: this.col, row: this.row, path: [] }];
    const visited  = new Set([startKey]);

    while (queue.length) {
      const { col, row, path } = queue.shift();
      const cur = [...path, { col, row }];

      if (junctions.some(j => j.col === col && j.row === row)) {
        this.junctionCell = { col, row };
        this.orderedPath  = cur.map(c => ({ x: c.col * CS + CS / 2, y: c.row * CS + CS / 2 }));
        this.connected    = true;
        return;
      }

      for (const [dc, dr] of adj4) {
        const nc = col + dc, nr = row + dr;
        const key = `${nc},${nr}`;
        if (!visited.has(key) && dirtSet.has(key)) {
          visited.add(key);
          queue.push({ col: nc, row: nr, path: cur });
        }
      }
    }

    this.connected = false; this.orderedPath = []; this.junctionCell = null;
  }

  // ── Spawning ───────────────────────────────────────────────────────────────

  /** Call every frame. Returns array of unit types to spawn ('basic'|'robust'). */
  tick(dt) {
    if (!this.connected) return [];
    const spawned = [];
    this.spawnTimer  += dt;
    this.robustTimer += dt;
    if (this.spawnTimer  >= this.unitStats.spawnSpeed)  { this.spawnTimer  = 0; spawned.push('basic');  }
    if (this.robustTimer >= this.unitStats.robustSpeed) { this.robustTimer = 0; spawned.push('robust'); }
    return spawned;
  }

  // ── Upgrades ──────────────────────────────────────────────────────────────

  upgradeCost()   { return this.level >= 5 ? 0  : VILLAGE_CONFIG.upgradeCosts[this.level]; }
  waveRequired()  { return this.level >= 5 ? Infinity : VILLAGE_CONFIG.waveRequired[this.level]; }

  upgrade() {
    if (this.level >= 5) return null;
    this.level++;
    const key = VILLAGE_BOOST_KEYS[Math.floor(Math.random() * VILLAGE_BOOST_KEYS.length)];
    this._lastBoost = key;
    switch (key) {
      case 'hp':         this.unitStats.hp         = Math.round(this.unitStats.hp * 1.35); break;
      case 'defense':    this.unitStats.defense    += 3; break;
      case 'spawnSpeed': this.unitStats.spawnSpeed  = Math.max(1.5, this.unitStats.spawnSpeed  - 0.7); break;
      case 'attack':     this.unitStats.attack      = Math.round(this.unitStats.attack * 1.30); break;
    }
    this.equipSlotsAvailable++;
    return key;
  }

  // ── Rendering ─────────────────────────────────────────────────────────────

  draw(ctx) {
    // Dirt path cells
    for (const dc of this.dirtCells) {
      ctx.fillStyle = '#6b4e16';
      ctx.fillRect(dc.col * CS + 1, dc.row * CS + 1, CS - 2, CS - 2);
      ctx.fillStyle = '#8b6520';
      ctx.fillRect(dc.col * CS + 4, dc.row * CS + 4, CS - 8, CS - 8);
    }

    // Village cell background
    const vx = this.col * CS, vy = this.row * CS;
    ctx.fillStyle = '#1e4d18';
    ctx.fillRect(vx + 1, vy + 1, CS - 2, CS - 2);

    // Left house body
    ctx.fillStyle = '#3a6b34';
    ctx.fillRect(vx + 3, vy + 16, 14, 18);
    // Right house body
    ctx.fillRect(vx + 22, vy + 20, 13, 14);

    // Roofs
    ctx.fillStyle = '#7b3a0e';
    ctx.beginPath(); ctx.moveTo(vx + 1, vy + 16); ctx.lineTo(vx + 10, vy + 5); ctx.lineTo(vx + 19, vy + 16); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(vx + 20, vy + 20); ctx.lineTo(vx + 28, vy + 11); ctx.lineTo(vx + 37, vy + 20); ctx.closePath(); ctx.fill();

    // Connection border
    ctx.strokeStyle = this.connected ? '#2ecc71' : '#7f8c8d';
    ctx.lineWidth   = this.connected ? 2.5 : 1;
    ctx.strokeRect(vx + 1, vy + 1, CS - 2, CS - 2);

    // Level badge
    if (this.level > 0) {
      ctx.fillStyle    = '#f1c40f';
      ctx.font         = 'bold 8px monospace';
      ctx.textAlign    = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText(`Lv${this.level}`, vx + CS - 2, vy + 2);
    }
  }
}

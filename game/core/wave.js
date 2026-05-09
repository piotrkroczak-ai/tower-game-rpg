// wave.js — Progressive waves with increasing difficulty and varied enemy types

const WAVE_CONFIG = {
  baseEnemies:       12,   // increased from 8
  enemiesPerWave:    4,    // increased from 2
  spawnInterval:     0.9,  // slightly faster spawns
  hpScalePerWave:    0.08,
  speedScalePerWave: 0.03,
  multPerWave:       0.2,
};

class WaveManager {
  /**
   * @param {Array<{col:number,row:number}>} waypoints
   * @param {number} difficultyHpMult - HP multiplier from selected difficulty
   */
  constructor(waypoints, difficultyHpMult = 1.0) {
    this.waypoints        = waypoints;
    this.difficultyHpMult = difficultyHpMult;
    this.waveNumber       = 0;
    this.active           = false;
    this.spawnQueue       = [];
    this.spawnTimer       = 0;
    this.multiplier       = 1.0;
  }

  startWave() {
    if (this.active) return;
    this.waveNumber++;
    this.active     = true;
    this.spawnTimer = 0;
    this.multiplier = parseFloat((1 + (this.waveNumber - 1) * WAVE_CONFIG.multPerWave).toFixed(1));
    this.spawnQueue = this._buildQueue(this.waveNumber);
  }

  _buildQueue(waveNum) {
    const count = WAVE_CONFIG.baseEnemies + (waveNum - 1) * WAVE_CONFIG.enemiesPerWave;
    const queue = [];
    for (let i = 0; i < count; i++) {
      if (waveNum % 5 === 0 && i === count - 1) { queue.push('boss'); continue; }
      const r = Math.random();
      if      (waveNum >= 7  && r < 0.08)  queue.push('boss');
      else if (waveNum >= 3  && r < 0.16)  queue.push('tank');
      else if (waveNum >= 5  && r < 0.24)  queue.push('freezer');
      else if (waveNum >= 3  && r < 0.32)  queue.push('armored');
      else if (waveNum >= 4  && r < 0.40)  queue.push('berserker');
      else if (waveNum >= 6  && r < 0.48)  queue.push('regen');
      else if (waveNum >= 2  && r < 0.65)  queue.push('fast');
      else                                  queue.push('basic');
    }
    return this._shuffleSafe(queue);
  }

  _shuffleSafe(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    // Avoid spawning a boss as the very first enemy
    if (arr[0] === 'boss' && arr.length > 1) {
      const idx = arr.findIndex(t => t !== 'boss');
      if (idx > 0) [arr[0], arr[idx]] = [arr[idx], arr[0]];
    }
    return arr;
  }

  /**
   * @param {number} dt
   * @returns {Enemy[]}
   */
  update(dt) {
    if (!this.active || this.spawnQueue.length === 0) {
      if (this.active) this.active = false;
      return [];
    }

    this.spawnTimer += dt;
    const newEnemies = [];

    while (this.spawnQueue.length > 0 && this.spawnTimer >= WAVE_CONFIG.spawnInterval) {
      const type       = this.spawnQueue.shift();
      // HP = wave progression × difficulty multiplier
      const hpScale    = (1 + (this.waveNumber - 1) * WAVE_CONFIG.hpScalePerWave) * this.difficultyHpMult;
      const speedScale = 1 + (this.waveNumber - 1) * WAVE_CONFIG.speedScalePerWave;
      newEnemies.push(new Enemy(type, this.waypoints, hpScale, speedScale));
      this.spawnTimer -= WAVE_CONFIG.spawnInterval;
    }

    if (this.spawnQueue.length === 0) this.active = false;
    return newEnemies;
  }

  isSpawnComplete() { return !this.active && this.spawnQueue.length === 0; }
}

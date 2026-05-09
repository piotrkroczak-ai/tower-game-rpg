// economy.js — Gold, score, lives, and difficulty configuration

const ECONOMY_CONFIG = {
  scoreKillBase: 10, // base points per kill (before wave multiplier)
};

// ── Difficulty ────────────────────────────────────────────────────────────────
// enemyHpMult     : enemy HP multiplier
// enemyDamageMult : multiplier for enemy attack damage on towers
// enemyRewardMult : gold reward multiplier per kill
// towerCostMult   : tower build cost multiplier
// repairCostMult  : tower repair cost multiplier
// startingGold    : starting gold
// startingLives   : base lives
const DIFFICULTY_CONFIG = {
  easy: {
    label:            'Easy',
    enemyHpMult:      1.0,
    enemyDamageMult:  1.0,
    enemyRewardMult:  1.0,   // kill reward ×1.0
    towerCostMult:    1.0,
    repairCostMult:   1.0,
    startingGold:     200,
    startingLives:    20,
  },
  normal: {
    label:            'Normal',
    enemyHpMult:      1.7,
    enemyDamageMult:  1.7,
    enemyRewardMult:  2.5,   // basic kill ≈ 25 gold = 50% of cheapest tower cost
    towerCostMult:    1.3,
    repairCostMult:   1.3,
    startingGold:     200,
    startingLives:    15,
  },
  hard: {
    label:            'Hard',
    enemyHpMult:      4.0,
    enemyDamageMult:  3.0,
    enemyRewardMult:  2.5,   // same rewards as normal despite increased difficulty
    towerCostMult:    2.0,
    repairCostMult:   1.3,
    startingGold:     150,
    startingLives:    10,
  },
};

/**
 * Creates the initial economy state for a game based on the chosen difficulty.
 * @param {object} diffCfg - entry from DIFFICULTY_CONFIG (or null for defaults)
 * @returns {{ gold: number, score: number, lives: number }}
 */
function createEconomy(diffCfg = null) {
  const cfg = diffCfg || DIFFICULTY_CONFIG.easy;
  return {
    gold:  cfg.startingGold,
    score: 0,
    lives: cfg.startingLives,
  };
}

/**
 * Attempts to spend gold. Returns true if successful, false if insufficient funds.
 * @param {object} economy
 * @param {number} cost
 * @returns {boolean}
 */
function spend(economy, cost) {
  if (economy.gold < cost) return false;
  economy.gold -= cost;
  return true;
}

/** @param {object} economy @param {number} amount */
function earnGold(economy, amount) { economy.gold += amount; }

/**
 * @param {object} economy
 * @param {number} basePoints
 * @param {number} waveMultiplier
 */
function addScore(economy, basePoints, waveMultiplier) {
  economy.score += Math.floor(basePoints * waveMultiplier);
}

/**
 * Removes one life. Returns true if game over.
 * @param {object} economy
 * @returns {boolean}
 */
function loseLife(economy) {
  economy.lives = Math.max(0, economy.lives - 1);
  return economy.lives <= 0;
}

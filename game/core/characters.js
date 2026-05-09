// characters.js — Character definitions, XP/level system (1-10), profile unlock tracking

const CHARACTER_CONFIG = {
  warrior: {
    id: 'warrior', name: 'Warrior', icon: '⚔',
    bonusSummary: 'Tower HP +25%',
    bonuses: { towerHpMult: 1.25 },
    unlockable: false,
  },
  engineer: {
    id: 'engineer', name: 'Engineer', icon: '🔧',
    bonusSummary: 'Build −15% · Upgrade −10%',
    bonuses: { towerCostMult: 0.85, upgradeCostMult: 0.90 },
    unlockable: false,
  },
  alchemist: {
    id: 'alchemist', name: 'Alchemist', icon: '⚗',
    bonusSummary: '+60 gold start · Kills +20%',
    bonuses: { startingGoldBonus: 60, killRewardMult: 1.20 },
    unlockable: false,
  },
  ranger: {
    id: 'ranger', name: 'Ranger', icon: '🎯',
    bonusSummary: 'All tower range +20%',
    bonuses: { towerRangeMult: 1.20 },
    unlockable: false,
  },
  pyromancer: {
    id: 'pyromancer', name: 'Pyromancer', icon: '🔥',
    bonusSummary: 'Splash dmg +25% · Radius +10%',
    bonuses: { splashDamageMult: 1.25, splashRadiusMult: 1.10 },
    unlockable: false,
  },
  merchant: {
    id: 'merchant', name: 'Merchant', icon: '💰',
    bonusSummary: 'Mine +30% gold · Sell 60%',
    bonuses: { goldMineMult: 1.30, sellRatio: 0.60 },
    unlockable: false,
  },
  saboteur: {
    id: 'saboteur', name: 'Saboteur', icon: '💥',
    bonusSummary: 'Traps +50% effect · Cost 10g',
    bonuses: { trapEffectMult: 1.50, trapCost: 10 },
    unlockable: false,
  },
  oracle: {
    id: 'oracle', name: 'Oracle', icon: '🔮',
    bonusSummary: 'Next wave preview · Boss +50g',
    bonuses: { bossBonusGold: 50 },
    unlockable: false,
  },
  angel: {
    id: 'angel', name: 'Angel', icon: '👼',
    bonusSummary: 'Shield heals adj. towers · Wave revives',
    bonuses: {},
    unlockable: true,
    unlockKey: 'towerdefense_unlock_angel',
  },
  lich: {
    id: 'lich', name: 'Lich', icon: '💀',
    bonusSummary: '15% soul shard on kill (25 AOE)',
    bonuses: {},
    unlockable: true,
    unlockKey: 'towerdefense_unlock_lich',
  },
};

// XP_THRESHOLDS[i] = total XP needed to be at level i+1
const XP_THRESHOLDS = [0, 100, 250, 500, 850, 1300, 1900, 2700, 3700, 5000];

// XP rewarded per enemy type killed
const CHARACTER_XP = { basic: 10, fast: 15, tank: 30, boss: 100 };

// Persistent profile (localStorage)
const PROFILE_XP_KEY       = 'towerdefense_profile_xp';
const PROFILE_XP_PER_LEVEL = 5000; // profile level = floor(totalXp / 5000)
const UNLOCK_MILESTONES    = [50, 60, 70, 80, 90, 100]; // profile levels that roll for unlock
const UNLOCK_CHANCE        = 0.10; // 10% chance per milestone

/** Returns character level (1–10) for a given XP total. */
function xpToLevel(xp) {
  for (let i = XP_THRESHOLDS.length - 1; i >= 0; i--) {
    if (xp >= XP_THRESHOLDS[i]) return i + 1;
  }
  return 1;
}

/** Returns progress within the current level as a 0-1 fraction. */
function xpLevelProgress(xp) {
  const lvl = xpToLevel(xp);
  if (lvl >= 10) return 1;
  const start = XP_THRESHOLDS[lvl - 1];
  const end   = XP_THRESHOLDS[lvl];
  return (xp - start) / (end - start);
}

/** Returns the XP label string for the current level progress. */
function xpProgressLabel(xp) {
  const lvl = xpToLevel(xp);
  if (lvl >= 10) return 'MAX';
  const start = XP_THRESHOLDS[lvl - 1];
  const end   = XP_THRESHOLDS[lvl];
  return `${xp - start} / ${end - start} XP`;
}

/** Returns true if the character is available to play. */
function isCharacterUnlocked(id) {
  const cfg = CHARACTER_CONFIG[id];
  if (!cfg || !cfg.unlockable) return true;
  const profile = (typeof loadActiveProfile === 'function') ? loadActiveProfile() : null;
  if (profile) return !!profile.charUnlocks?.[id];
  try { return localStorage.getItem(cfg.unlockKey) === '1'; } catch { return false; }
}

/**
 * Adds session XP to the active profile and rolls for unlocks at milestones.
 * Returns array of newly unlocked character IDs (empty if none).
 * @param {number} sessionXp
 * @returns {string[]}
 */
function addProfileXp(sessionXp) {
  if (sessionXp <= 0) return [];
  if (typeof loadActiveProfile !== 'function') return [];
  const profile = loadActiveProfile();
  if (!profile) return [];

  const newlyUnlocked = [];
  const prev    = profile.profileXp || 0;
  const next    = prev + sessionXp;
  profile.profileXp = next;

  const prevLvl = Math.floor(prev / PROFILE_XP_PER_LEVEL);
  const nextLvl = Math.floor(next / PROFILE_XP_PER_LEVEL);
  for (let lvl = prevLvl + 1; lvl <= nextLvl; lvl++) {
    if (UNLOCK_MILESTONES.includes(lvl) && Math.random() < UNLOCK_CHANCE) {
      const id = _rollUnlockProfile(profile);
      if (id) newlyUnlocked.push(id);
    }
  }

  if (typeof saveActiveProfile === 'function') saveActiveProfile(profile);
  return newlyUnlocked;
}

function _rollUnlockProfile(profile) {
  const locked = ['angel', 'lich'].filter(id => !profile.charUnlocks?.[id]);
  if (!locked.length) return null;
  const id = locked[Math.floor(Math.random() * locked.length)];
  profile.charUnlocks[id] = true;
  return id;
}

// ─── Character powers ─────────────────────────────────────────────────────────
// Each character has 3 powers:
//   cooldown  — usable once every 30 s
//   wave      — usable once per wave (resets at wave end)
//   ultimate  — hidden until wave 100, then 1× per 10 waves
const CHARACTER_POWERS = {
  warrior: {
    cooldown: { name: 'Fortify',    icon: '🛡', desc: 'All towers heal to max HP; destroyed ones repaired free', cooldown: 30 },
    wave:     { name: 'War Cry',    icon: '📯', desc: 'All enemies on screen take 25 damage' },
    ultimate: { name: 'Last Stand', icon: '⚡', desc: 'All enemies take 200 dmg; all towers fully restored' },
  },
  engineer: {
    cooldown: { name: 'Patch Kit',    icon: '🔧', desc: 'All towers heal 30% max HP instantly', cooldown: 30 },
    wave:     { name: 'Free Build',   icon: '🏗', desc: 'Next tower placement costs 0 gold' },
    ultimate: { name: 'Mass Upgrade', icon: '⚙', desc: 'All towers instantly upgraded to level 5' },
  },
  alchemist: {
    cooldown: { name: 'Distill',       icon: '⚗', desc: 'Kill rewards ×3 for 30 seconds', cooldown: 30 },
    wave:     { name: 'Ferment',       icon: '🧪', desc: 'Kill rewards ×2 for this wave' },
    ultimate: { name: 'Transmutation', icon: '💎', desc: 'Convert 50% of all enemy HP on screen into gold' },
  },
  ranger: {
    cooldown: { name: 'Pinpoint',    icon: '🎯', desc: 'All projectiles deal ×2 damage for 8s', cooldown: 30 },
    wave:     { name: 'Salvo',       icon: '🏹', desc: 'All enemies on screen take 30 damage' },
    ultimate: { name: 'Arrow Storm', icon: '🌪', desc: 'All enemies take 150 damage instantly' },
  },
  pyromancer: {
    cooldown: { name: 'Combustion',    icon: '🔥', desc: 'Click to detonate: 80 AOE dmg in 120px radius', cooldown: 30 },
    wave:     { name: 'Scorched Earth',icon: '💥', desc: 'All enemies on screen take 80 damage' },
    ultimate: { name: 'Apocalypse',    icon: '☄', desc: 'All enemies take 300 damage instantly' },
  },
  merchant: {
    cooldown: { name: 'Quick Sale', icon: '💰', desc: 'Earn 80 gold immediately', cooldown: 30 },
    wave:     { name: 'Market Day', icon: '🪙', desc: 'Earn 5 gold per living enemy on screen' },
    ultimate: { name: 'Fort Knox',  icon: '🏦', desc: 'Build and upgrade costs capped at 10 gold for this wave' },
  },
  saboteur: {
    cooldown: { name: 'Detonate',   icon: '💣', desc: 'All active traps explode as bombs instantly', cooldown: 30 },
    wave:     { name: 'Free Traps', icon: '⚠', desc: '5 trap placements cost 0 gold this wave' },
    ultimate: { name: 'Demolish',   icon: '💀', desc: 'Instantly kill all enemies below 50% HP' },
  },
  oracle: {
    cooldown: { name: 'Slow Field',      icon: '🔮', desc: 'All enemies slowed to 30% speed for 10s', cooldown: 30 },
    wave:     { name: 'Time Dilation',   icon: '⌛', desc: 'All enemies slowed to 20% speed for 12s' },
    ultimate: { name: 'Temporal Freeze', icon: '❄', desc: 'All enemies frozen for 15 seconds' },
  },
  angel: {
    cooldown: { name: 'Healing Touch', icon: '✨', desc: 'All towers heal 35% max HP immediately', cooldown: 30 },
    wave:     { name: 'Sanctuary',     icon: '👼', desc: 'Towers take no damage for 10 seconds' },
    ultimate: { name: 'Miracle',       icon: '🌟', desc: 'All disabled towers rebuilt free; all towers to full HP' },
  },
  lich: {
    cooldown: { name: 'Soul Drain',   icon: '💀', desc: '5 leading enemies lose 40 HP; earn 10g per kill', cooldown: 30 },
    wave:     { name: 'Raise Dead',   icon: '🩸', desc: 'Click an enemy to ensorcell it — ally for 10s (25 dmg/s to others)' },
    ultimate: { name: 'Undead Horde', icon: '☠', desc: 'All living enemies become your allies for 15 seconds' },
  },
};

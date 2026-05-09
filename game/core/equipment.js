// equipment.js — Character panel: silhouette + equip slots + inventory + item effects (2B-7b)

const EQUIP_SLOTS = ['head', 'chest', 'lhand', 'rhand', 'lfoot', 'rfoot'];
const EQUIP_SLOT_LABELS = {
  head: 'Head', chest: 'Chest', lhand: 'L.Hand', rhand: 'R.Hand', lfoot: 'L.Foot', rfoot: 'R.Foot',
};

// ─── Item definitions ─────────────────────────────────────────────────────────

const ITEM_SELL_PRICE = 200;

const ITEM_POOL = [
  // ── Iron Guard set (defense / tower durability) ──
  { id:'ig_head',  name:'Iron Helm',        icon:'⛑',  setName:'Iron Guard', slot:'head',
    effect:{ towerHpMult:0.12 },           desc:'+12% max HP for newly built towers.' },
  { id:'ig_chest', name:'Iron Cuirass',     icon:'🛡',  setName:'Iron Guard', slot:'chest',
    effect:{ damageReduction:0.08 },       desc:'Towers take 8% less damage from enemies.' },
  { id:'ig_lhand', name:'Iron Buckler',     icon:'🔰',  setName:'Iron Guard', slot:'lhand',
    effect:{ selfRepairRate:1.0 },         desc:'All towers self-repair 1 HP/s.' },
  { id:'ig_rhand', name:'Iron Maul',        icon:'🔨',  setName:'Iron Guard', slot:'rhand',
    effect:{ towerDamageMult:0.08 },       desc:'+8% damage for newly built towers.' },
  { id:'ig_lfoot', name:'Iron Greaves',     icon:'🦺',  setName:'Iron Guard', slot:'lfoot',
    effect:{ repairCostReduction:0.15 },   desc:'-15% tower repair cost.' },
  { id:'ig_rfoot', name:'Iron Boots',       icon:'🥾',  setName:'Iron Guard', slot:'rfoot',
    effect:{ towerHpMult:0.08 },           desc:'+8% max HP for newly built towers.' },

  // ── Arcane set (offense / tower power) ──
  { id:'ar_head',  name:'Arcane Crown',     icon:'👑',  setName:'Arcane', slot:'head',
    effect:{ towerRangeMult:0.10 },        desc:'+10% attack range for newly built towers.' },
  { id:'ar_chest', name:'Arcane Robe',      icon:'🧥',  setName:'Arcane', slot:'chest',
    effect:{ towerDamageMult:0.12 },       desc:'+12% damage for newly built towers.' },
  { id:'ar_lhand', name:'Arcane Tome',      icon:'📖',  setName:'Arcane', slot:'lhand',
    effect:{ towerRangeMult:0.10 },        desc:'+10% range for newly built towers.' },
  { id:'ar_rhand', name:'Arcane Staff',     icon:'🪄',  setName:'Arcane', slot:'rhand',
    effect:{ towerDamageMult:0.12 },       desc:'+12% damage for newly built towers.' },
  { id:'ar_lfoot', name:'Arcane Slippers',  icon:'🧦',  setName:'Arcane', slot:'lfoot',
    effect:{ towerRangeMult:0.08 },        desc:'+8% range for newly built towers.' },
  { id:'ar_rfoot', name:'Arcane Boots',     icon:'👢',  setName:'Arcane', slot:'rfoot',
    effect:{ towerDamageMult:0.08 },       desc:'+8% damage for newly built towers.' },

  // ── Fortune set (economy / gold) ──
  { id:'fo_head',  name:'Fortune Cap',      icon:'🎩',  setName:'Fortune', slot:'head',
    effect:{ killRewardMult:0.15 },        desc:'+15% gold from enemy kills.' },
  { id:'fo_chest', name:'Merchant Coat',    icon:'🧣',  setName:'Fortune', slot:'chest',
    effect:{ goldMineMult:0.20 },          desc:'+20% gold mine output.' },
  { id:'fo_lhand', name:'Lucky Coin',       icon:'🪙',  setName:'Fortune', slot:'lhand',
    effect:{ killRewardMult:0.10 },        desc:'+10% gold from enemy kills.' },
  { id:'fo_rhand', name:'Trading Scale',    icon:'⚖',  setName:'Fortune', slot:'rhand',
    effect:{ sellRatioBonus:0.05 },        desc:'+5% tower sell value.' },
  { id:'fo_lfoot', name:'Lucky Charm',      icon:'🍀',  setName:'Fortune', slot:'lfoot',
    effect:{ goldMineMult:0.15 },          desc:'+15% gold mine output.' },
  { id:'fo_rfoot', name:'Coin Boots',       icon:'🥿',  setName:'Fortune', slot:'rfoot',
    effect:{ killRewardMult:0.12 },        desc:'+12% gold from enemy kills.' },
];

// 6-piece set bonuses (all 6 slots filled with items of the same set)
const SET_BONUSES = {
  'Iron Guard': {
    towerHpMult: 0.20, selfRepairRate: 3.0,
    desc: '🛡 Iron Guard (6/6): +20% tower HP, 3 HP/s self-repair.',
  },
  'Arcane': {
    towerDamageMult: 0.25, towerRangeMult: 0.15,
    desc: '✨ Arcane (6/6): +25% tower damage, +15% range.',
  },
  'Fortune': {
    killRewardMult: 0.25, freeTowerWave: 1,
    desc: '🪙 Fortune (6/6): +25% kill rewards, 1 free tower/wave.',
  },
};

// ─── Per-character visual theme ───────────────────────────────────────────────

const CHAR_VISUAL = {
  warrior:    { bodyColor: '#3498db', headColor: '#c7a76b', accentColor: '#ecf0f1' },
  engineer:   { bodyColor: '#27ae60', headColor: '#c7a76b', accentColor: '#f1c40f' },
  alchemist:  { bodyColor: '#8e44ad', headColor: '#c7a76b', accentColor: '#2ecc71' },
  ranger:     { bodyColor: '#229954', headColor: '#c7a76b', accentColor: '#a9dfbf' },
  pyromancer: { bodyColor: '#c0392b', headColor: '#c7a76b', accentColor: '#f39c12' },
  merchant:   { bodyColor: '#d4ac0d', headColor: '#c7a76b', accentColor: '#f9e79f' },
  saboteur:   { bodyColor: '#2c3e50', headColor: '#c7a76b', accentColor: '#e74c3c' },
  oracle:     { bodyColor: '#7d3c98', headColor: '#d7bde2', accentColor: '#5dade2' },
  angel:      { bodyColor: '#d5dbdb', headColor: '#fdebd0', accentColor: '#f1c40f' },
  lich:       { bodyColor: '#17202a', headColor: '#bdc3c7', accentColor: '#8e44ad' },
};

// ─── State ────────────────────────────────────────────────────────────────────

// Equipped items per slot (null = empty)
let equipped = {};
EQUIP_SLOTS.forEach(s => { equipped[s] = null; });

// 20-slot inventory chest
let inventory = new Array(20).fill(null);

// ─── Equipment bonuses ────────────────────────────────────────────────────────

function _zeroEquipBonuses() {
  return {
    towerHpMult: 0, towerDamageMult: 0, towerRangeMult: 0,
    damageReduction: 0, selfRepairRate: 0,
    killRewardMult: 0, goldMineMult: 0,
    repairCostReduction: 0, sellRatioBonus: 0,
    freeTowerWave: 0,
  };
}

let equipBonuses = _zeroEquipBonuses();

function refreshEquipBonuses() {
  const b = _zeroEquipBonuses();
  for (const slot of EQUIP_SLOTS) {
    const item = equipped[slot];
    if (!item?.effect) continue;
    for (const [key, val] of Object.entries(item.effect)) {
      if (key in b) b[key] += val;
    }
  }
  // 6-piece set bonus
  const setCount = _getSetCount();
  for (const [setName, count] of Object.entries(setCount)) {
    if (count === EQUIP_SLOTS.length) {
      const bonus = SET_BONUSES[setName];
      if (!bonus) continue;
      for (const [key, val] of Object.entries(bonus)) {
        if (key !== 'desc' && key in b) b[key] += val;
      }
    }
  }
  equipBonuses = b;
  _refreshSetBonusUI(setCount);
}

function _getSetCount() {
  const setCount = {};
  for (const slot of EQUIP_SLOTS) {
    const item = equipped[slot];
    if (item?.setName) setCount[item.setName] = (setCount[item.setName] || 0) + 1;
  }
  return setCount;
}

function getEquippedSetProgress() {
  return _getSetCount();
}

function getRandomDropItem() {
  return Object.assign({}, ITEM_POOL[Math.floor(Math.random() * ITEM_POOL.length)]);
}

function _refreshSetBonusUI(setCount) {
  const el = document.getElementById('equip-set-bonus');
  if (!el) return;
  const completedSet = Object.entries(setCount || {}).find(([_, c]) => c === EQUIP_SLOTS.length);
  if (completedSet) {
    el.textContent   = SET_BONUSES[completedSet[0]]?.desc || '';
    el.style.display = 'block';
  } else {
    el.style.display = 'none';
  }
}

// ─── Profile save / load ──────────────────────────────────────────────────────

/** Load inventory + equipped from a profile data object. */
function loadEquipState(profileData) {
  if (!profileData) return;
  if (Array.isArray(profileData.inventory)) {
    for (let i = 0; i < 20; i++) inventory[i] = profileData.inventory[i] ?? null;
  }
  if (profileData.equipped) {
    for (const slot of EQUIP_SLOTS) equipped[slot] = profileData.equipped[slot] ?? null;
  }
  refreshEquipBonuses();
  _refreshEquipUI();
  _refreshInventoryUI();
}

/** Save current inventory + equipped into the active profile. */
function saveEquipToProfile() {
  if (typeof loadActiveProfile !== 'function') return;
  const p = loadActiveProfile();
  if (!p) return;
  p.inventory = inventory.map(item => item ? Object.assign({}, item) : null);
  p.equipped  = {};
  for (const slot of EQUIP_SLOTS) p.equipped[slot] = equipped[slot] ? Object.assign({}, equipped[slot]) : null;
  if (typeof saveActiveProfile === 'function') saveActiveProfile(p);
}

// ─── Sell functions ───────────────────────────────────────────────────────────

function sellInventoryItem(index) {
  const item = inventory[index];
  if (!item || typeof gameConfirm !== 'function') return;
  hideTooltip();
  gameConfirm(
    `<span class="conf-title">💰 Sell Item</span>`
    + `Sell <strong>${item.icon} ${item.name}</strong>?`
    + `<br>Value: <span class="conf-cost">${ITEM_SELL_PRICE}g</span>`,
    () => {
      inventory[index] = null;
      if (typeof earnGold === 'function') earnGold(economy, ITEM_SELL_PRICE);
      refreshEquipBonuses();
      _refreshInventoryUI();
      saveEquipToProfile();
      if (typeof showMessage === 'function') showMessage(`${item.name} sold for ${ITEM_SELL_PRICE}g.`);
    }
  );
}

function sellEquippedItem(slot) {
  const item = equipped[slot];
  if (!item || typeof gameConfirm !== 'function') return;
  hideTooltip();
  gameConfirm(
    `<span class="conf-title">💰 Sell Equipped Item</span>`
    + `Unequip and sell <strong>${item.icon} ${item.name}</strong>?`
    + `<br>Value: <span class="conf-cost">${ITEM_SELL_PRICE}g</span>`,
    () => {
      equipped[slot] = null;
      if (typeof earnGold === 'function') earnGold(economy, ITEM_SELL_PRICE);
      refreshEquipBonuses();
      _refreshEquipUI();
      saveEquipToProfile();
      if (typeof showMessage === 'function') showMessage(`${item.name} sold for ${ITEM_SELL_PRICE}g.`);
    }
  );
}

// ─── Silhouette drawing ───────────────────────────────────────────────────────

function drawCharacterSilhouette(canvasEl, charId, level) {
  const ctx = canvasEl.getContext('2d');
  const W = canvasEl.width, H = canvasEl.height;
  ctx.clearRect(0, 0, W, H);

  const vis = CHAR_VISUAL[charId] || CHAR_VISUAL.warrior;
  const cx  = W / 2;

  // Subtle radial glow
  const grad = ctx.createRadialGradient(cx, H * 0.55, 4, cx, H * 0.55, H * 0.48);
  grad.addColorStop(0, vis.bodyColor + '28');
  grad.addColorStop(1, 'transparent');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // ── Body (draw lich cape behind everything) ──
  if (charId === 'lich') {
    ctx.fillStyle = '#8e44ad' + '88';
    _poly(ctx, [
      [cx - 14, H - 72], [cx - 22, H - 26], [cx, H - 18],
      [cx + 22, H - 26], [cx + 14, H - 72],
    ]);
  }

  ctx.fillStyle = vis.bodyColor;

  // Angel wings (behind body)
  if (charId === 'angel') {
    ctx.fillStyle = '#f1c40f' + 'aa';
    _poly(ctx, [[cx-14,H-66],[cx-36,H-76],[cx-30,H-52],[cx-14,H-58]]);
    _poly(ctx, [[cx+14,H-66],[cx+36,H-76],[cx+30,H-52],[cx+14,H-58]]);
    ctx.fillStyle = vis.bodyColor;
  }

  // Legs
  _poly(ctx, [[cx-4,H-26],[cx-12,H-2],[cx-19,H-2],[cx-10,H-26]]);
  _poly(ctx, [[cx+4,H-26],[cx+12,H-2],[cx+19,H-2],[cx+10,H-26]]);

  // Torso
  ctx.fillRect(cx - 14, H - 72, 28, 46);

  // Arms
  _poly(ctx, [[cx-14,H-68],[cx-20,H-46],[cx-26,H-48],[cx-19,H-72]]);
  _poly(ctx, [[cx+14,H-68],[cx+20,H-46],[cx+26,H-48],[cx+19,H-72]]);

  // Head
  ctx.beginPath();
  ctx.arc(cx, H - 86, 13, 0, Math.PI * 2);
  ctx.fillStyle = vis.headColor;
  ctx.fill();

  // Eyes
  ctx.fillStyle = charId === 'lich' ? '#8e44ad' : '#2c3e50';
  ctx.beginPath(); ctx.arc(cx - 4, H - 88, 2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 4, H - 88, 2, 0, Math.PI * 2); ctx.fill();

  // Per-character accent
  _drawAccent(ctx, charId, cx, H, vis);

  // Level indicator: row of dots at bottom
  const lvl = Math.min(level, 10);
  const dotsPerRow = 5;
  for (let i = 0; i < Math.min(lvl, dotsPerRow); i++) {
    ctx.beginPath();
    ctx.arc(cx - (Math.min(lvl, dotsPerRow) - 1) * 5 + i * 10, H - 8, 3, 0, Math.PI * 2);
    ctx.fillStyle = vis.accentColor;
    ctx.fill();
  }
  if (lvl > dotsPerRow) {
    for (let i = 0; i < lvl - dotsPerRow; i++) {
      ctx.beginPath();
      ctx.arc(cx - (lvl - dotsPerRow - 1) * 5 + i * 10, H - 3, 2, 0, Math.PI * 2);
      ctx.fillStyle = vis.accentColor + 'bb';
      ctx.fill();
    }
  }
}

function _poly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fill();
}

function _drawAccent(ctx, id, cx, H, vis) {
  ctx.fillStyle   = vis.accentColor;
  ctx.strokeStyle = vis.accentColor;
  ctx.lineWidth   = 1.5;

  switch (id) {
    case 'warrior': {
      ctx.beginPath();
      ctx.arc(cx - 22, H - 52, 8, Math.PI * 0.1, Math.PI * 0.9, false);
      ctx.lineTo(cx - 22, H - 40);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'engineer': {
      const gx = cx + 18, gy = H - 54;
      ctx.beginPath(); ctx.arc(gx, gy, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0f1e2d';
      ctx.beginPath(); ctx.arc(gx, gy, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = vis.accentColor;
      for (let a = 0; a < 6; a++) {
        ctx.save(); ctx.translate(gx, gy); ctx.rotate(a * Math.PI / 3);
        ctx.fillRect(-2, 7, 4, 5); ctx.restore();
      }
      break;
    }
    case 'alchemist': {
      ctx.beginPath(); ctx.arc(cx + 18, H - 46, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(cx + 15, H - 57, 6, 9);
      break;
    }
    case 'ranger': {
      ctx.beginPath();
      ctx.arc(cx + 22, H - 58, 12, Math.PI * 1.1, Math.PI * 1.9, false);
      ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + 22, H - 70); ctx.lineTo(cx + 22, H - 46);
      ctx.lineWidth = 1.5; ctx.stroke();
      break;
    }
    case 'pyromancer': {
      const flameX = cx, baseY = H - 99;
      ctx.fillStyle = '#f39c12';
      ctx.beginPath();
      ctx.moveTo(flameX, baseY - 8);
      ctx.quadraticCurveTo(flameX - 6, baseY - 2, flameX, baseY + 6);
      ctx.quadraticCurveTo(flameX + 6, baseY - 2, flameX, baseY - 8);
      ctx.fill();
      ctx.fillStyle = '#e74c3c';
      ctx.beginPath();
      ctx.moveTo(flameX, baseY - 4);
      ctx.quadraticCurveTo(flameX - 3, baseY + 1, flameX, baseY + 5);
      ctx.quadraticCurveTo(flameX + 3, baseY + 1, flameX, baseY - 4);
      ctx.fill();
      break;
    }
    case 'merchant': {
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(cx + 19, H - 46 - i * 6, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'saboteur': {
      ctx.beginPath(); ctx.arc(cx - 20, H - 52, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#f39c12'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - 14, H - 57);
      ctx.quadraticCurveTo(cx - 10, H - 64, cx - 7, H - 60);
      ctx.stroke();
      ctx.fillStyle = '#f1c40f';
      ctx.beginPath(); ctx.arc(cx - 7, H - 60, 2, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'oracle': {
      ctx.beginPath();
      ctx.arc(cx + 22, H - 46, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#5dade2' + '88'; ctx.fill();
      ctx.strokeStyle = '#5dade2'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + 19, H - 49, 3, 0, Math.PI * 2);
      ctx.fillStyle = '#fff'; ctx.fill();
      break;
    }
    default: break;
  }
}

// ─── Tooltip system ───────────────────────────────────────────────────────────

let _tooltipHideTimer = null;

function showTooltip(anchorEl, html) {
  clearTimeout(_tooltipHideTimer);
  const tooltip = document.getElementById('tooltip');
  if (!tooltip) return;
  tooltip.innerHTML = html;
  tooltip.style.visibility = 'hidden';
  tooltip.style.display    = 'block';

  requestAnimationFrame(() => {
    const ar  = anchorEl.getBoundingClientRect();
    const tr  = tooltip.getBoundingClientRect();
    const gap = 8;
    let left  = ar.left - tr.width - gap;
    if (left < 4) left = ar.right + gap;
    let top = ar.top;
    if (top + tr.height > window.innerHeight - 4) top = window.innerHeight - tr.height - 4;
    if (top < 4) top = 4;
    tooltip.style.left       = `${left}px`;
    tooltip.style.top        = `${top}px`;
    tooltip.style.visibility = 'visible';
  });
}

function hideTooltip() {
  clearTimeout(_tooltipHideTimer);
  const tooltip = document.getElementById('tooltip');
  if (tooltip) tooltip.style.display = 'none';
}

function _scheduleHide() {
  _tooltipHideTimer = setTimeout(hideTooltip, 180);
}

function _buildPowerTooltipHTML(powerType) {
  const charId = (typeof selectedCharacter !== 'undefined') ? selectedCharacter : null;
  const levels = (typeof _powerLevels     !== 'undefined') ? _powerLevels      : { cooldown:1, wave:1, ultimate:1 };
  const powers = (typeof CHARACTER_POWERS  !== 'undefined') ? CHARACTER_POWERS  : null;
  if (!charId || !powers) return '<div class="tt-desc">—</div>';

  const pw = powers[charId]?.[powerType];
  if (!pw) return '<div class="tt-desc">No power available.</div>';

  const lvl  = levels[powerType] || 1;
  const mult = [1, 1.5, 2][lvl - 1];
  const typeLabel = powerType === 'cooldown' ? '30s cooldown'
                  : powerType === 'wave'     ? 'Once per wave'
                  : 'Ultimate — wave 100';

  let html = `<div class="tt-title">${pw.icon} ${pw.name} <span class="tt-level">Lv${lvl}</span></div>`;
  html    += `<div class="tt-type">${typeLabel}</div>`;
  html    += `<div class="tt-desc">${pw.desc}</div>`;
  if (mult > 1) html += `<div class="tt-mult">Effect: ×${mult}</div>`;

  if (lvl < 3) {
    const cost = lvl === 1 ? '10,000g' : '20,000g';
    html += `<div class="tt-upgrade"><button class="tt-btn" onclick="upgradePower('${powerType}')">Upgrade Lv${lvl+1} — ${cost}</button></div>`;
  } else {
    html += `<div class="tt-maxlevel">Max level (Lv3)</div>`;
  }
  return html;
}

function _buildEquipTooltipHTML(slot) {
  const item = equipped[slot];
  if (!item) return `<div class="tt-title">${EQUIP_SLOT_LABELS[slot] || slot}</div><div class="tt-desc">Empty slot</div>`;
  let html = `<div class="tt-title">${item.icon || '?'} ${item.name || slot}</div>`;
  if (item.desc)    html += `<div class="tt-desc">${item.desc}</div>`;
  if (item.setName) {
    const sc = _getSetCount();
    html += `<div class="tt-set">${item.setName} set (${sc[item.setName] || 0}/6 equipped)</div>`;
  }
  html += `<div class="tt-upgrade"><button class="tt-btn" onclick="sellEquippedItem('${slot}')">💰 Sell — ${ITEM_SELL_PRICE}g</button></div>`;
  return html;
}

function _buildInvTooltipHTML(index) {
  const item = inventory[index];
  if (!item) return `<div class="tt-desc">Empty</div>`;
  let html = `<div class="tt-title">${item.icon || '?'} ${item.name || 'Item'}</div>`;
  if (item.desc)    html += `<div class="tt-desc">${item.desc}</div>`;
  if (item.setName) {
    const sc = _getSetCount();
    html += `<div class="tt-set">${item.setName} set (${sc[item.setName] || 0}/6 equipped)</div>`;
  }
  html += `<div class="tt-upgrade"><button class="tt-btn" onclick="sellInventoryItem(${index})">💰 Sell — ${ITEM_SELL_PRICE}g</button></div>`;
  return html;
}

// ─── Panel initialization ─────────────────────────────────────────────────────

function initCharPanel() {
  document.querySelectorAll('.equip-slot').forEach(el => {
    const lbl = document.createElement('span');
    lbl.className = 'slot-label';
    lbl.textContent = EQUIP_SLOT_LABELS[el.dataset.slot] || '';
    el.appendChild(lbl);
    el.addEventListener('dragover',  _onDragOver);
    el.addEventListener('drop',      _onEquipDrop);
    el.addEventListener('dragstart', _onEquipDragStart);
    el.addEventListener('mouseenter', () => showTooltip(el, _buildEquipTooltipHTML(el.dataset.slot)));
    el.addEventListener('mouseleave', _scheduleHide);
  });

  const chest = document.getElementById('inventory-chest');
  if (!chest) return;
  chest.innerHTML = '';
  for (let i = 0; i < 20; i++) {
    const slot = document.createElement('div');
    slot.className     = 'inv-slot';
    slot.dataset.index = i;
    slot.addEventListener('dragstart', _onInvDragStart);
    slot.addEventListener('dragover',  _onDragOver);
    slot.addEventListener('drop',      _onInvDrop);
    chest.appendChild(slot);
  }

  chest.addEventListener('mouseover', e => {
    const sl = e.target.closest('.inv-slot');
    if (!sl) return;
    showTooltip(sl, _buildInvTooltipHTML(parseInt(sl.dataset.index)));
  });
  chest.addEventListener('mouseleave', _scheduleHide);

  ['pw-cooldown', 'pw-wave', 'pw-ultimate'].forEach((id, i) => {
    const type = ['cooldown', 'wave', 'ultimate'][i];
    const el   = document.getElementById(id);
    if (!el) return;
    el.addEventListener('mouseenter', () => showTooltip(el, _buildPowerTooltipHTML(type)));
    el.addEventListener('mouseleave', _scheduleHide);
  });

  requestAnimationFrame(() => {
    const tt = document.getElementById('tooltip');
    if (tt) {
      tt.addEventListener('mouseenter', () => clearTimeout(_tooltipHideTimer));
      tt.addEventListener('mouseleave', _scheduleHide);
    }
  });

  refreshEquipBonuses();
  _refreshEquipUI();
  _refreshInventoryUI();
}

// ─── Drag-and-drop internals ──────────────────────────────────────────────────

let _dragSrc = null;

function _onInvDragStart(e) {
  const i = parseInt(e.currentTarget.dataset.index);
  if (!inventory[i]) { e.preventDefault(); return; }
  _dragSrc = { type: 'inv', index: i };
  e.dataTransfer.effectAllowed = 'move';
}

function _onEquipDragStart(e) {
  const slot = e.currentTarget.dataset.slot;
  if (!equipped[slot]) { e.preventDefault(); return; }
  _dragSrc = { type: 'equip', slot };
  e.dataTransfer.effectAllowed = 'move';
}

function _onDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
}

function _onInvDrop(e) {
  e.preventDefault();
  const destIdx = parseInt(e.currentTarget.dataset.index);
  if (!_dragSrc) return;
  if (_dragSrc.type === 'inv') {
    const tmp = inventory[destIdx];
    inventory[destIdx]        = inventory[_dragSrc.index];
    inventory[_dragSrc.index] = tmp;
  } else if (_dragSrc.type === 'equip') {
    // Unequip → inventory slot
    const srcItem = equipped[_dragSrc.slot];
    const dstItem = inventory[destIdx];
    inventory[destIdx]      = srcItem;
    equipped[_dragSrc.slot] = dstItem;
  }
  _dragSrc = null;
  refreshEquipBonuses();
  saveEquipToProfile();
  _refreshInventoryUI();
  _refreshEquipUI();
}

function _onEquipDrop(e) {
  e.preventDefault();
  const destSlot = e.currentTarget.dataset.slot;
  if (!_dragSrc) return;
  if (_dragSrc.type === 'inv') {
    // Inventory → equip slot (swap)
    const srcItem = inventory[_dragSrc.index];
    const dstItem = equipped[destSlot];
    equipped[destSlot]          = srcItem;
    inventory[_dragSrc.index]   = dstItem;
  } else if (_dragSrc.type === 'equip') {
    // Equip slot → equip slot (swap)
    const tmp              = equipped[destSlot];
    equipped[destSlot]     = equipped[_dragSrc.slot];
    equipped[_dragSrc.slot] = tmp;
  }
  _dragSrc = null;
  refreshEquipBonuses();
  saveEquipToProfile();
  _refreshEquipUI();
  _refreshInventoryUI();
}

// ─── UI refresh ───────────────────────────────────────────────────────────────

function updateCharPanel(charId, level) {
  const nameEl  = document.getElementById('cp-name');
  const levelEl = document.getElementById('cp-level');
  const cfg     = (typeof CHARACTER_CONFIG !== 'undefined') ? CHARACTER_CONFIG[charId] : null;
  if (nameEl)  nameEl.textContent  = cfg?.name || charId;
  if (levelEl) levelEl.textContent = `Lvl ${level}`;

  const canvas = document.getElementById('char-silhouette');
  if (canvas) drawCharacterSilhouette(canvas, charId, level);

  _refreshEquipUI();
  _refreshInventoryUI();
}

function _refreshEquipUI() {
  EQUIP_SLOTS.forEach(slot => {
    const el = document.getElementById(`slot-${slot}`);
    if (!el) return;
    const item = equipped[slot];
    el.classList.toggle('has-item', !!item);
    const lbl = EQUIP_SLOT_LABELS[slot] || '';
    el.innerHTML = (item ? `<span class="slot-icon">${item.icon}</span>` : '')
                 + `<span class="slot-label">${lbl}</span>`;
    el.setAttribute('draggable', String(!!item));
  });
}

function _refreshInventoryUI() {
  document.querySelectorAll('.inv-slot').forEach((el, i) => {
    const item = inventory[i];
    el.innerHTML = item ? `<span class="slot-icon">${item.icon || '?'}</span>` : '';
    el.classList.toggle('has-item', !!item);
    el.setAttribute('draggable', String(!!item));
  });
}

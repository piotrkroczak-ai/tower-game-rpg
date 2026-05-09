// profile.js — Multi-profile save/load system (2B-8)
// Single localStorage key stores all profiles as one JSON blob.

const SAVE_KEY    = 'td_save';
const MAX_PROFILES = 5;

// ─── Internal helpers ─────────────────────────────────────────────────────────

function _makeProfile(name) {
  return {
    name,
    profileXp:   0,
    charUnlocks: {},   // { angel: true, lich: true }
    ultUnlocks:  {},   // { warrior: true, ... }
    inventory:   new Array(20).fill(null),
    equipped:    { head: null, chest: null, lhand: null, rhand: null, lfoot: null, rfoot: null },
    lastChar:    'warrior',
  };
}

function _loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { active: null, profiles: {} };
}

function _writeSave(save) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {}
}

// ─── Public API ───────────────────────────────────────────────────────────────

function profileList() {
  return Object.keys(_loadSave().profiles);
}

function activeProfileName() {
  return _loadSave().active || null;
}

function loadActiveProfile() {
  const save = _loadSave();
  const name = save.active;
  if (!name || !save.profiles[name]) return null;
  return Object.assign(_makeProfile(name), save.profiles[name]);
}

function saveActiveProfile(data) {
  const save = _loadSave();
  if (!save.active) return;
  save.profiles[save.active] = data;
  _writeSave(save);
}

function createProfile(name) {
  name = (name || '').trim().slice(0, 16);
  if (!name) return false;
  const save = _loadSave();
  if (save.profiles[name]) return false;
  if (Object.keys(save.profiles).length >= MAX_PROFILES) return false;
  save.profiles[name] = _makeProfile(name);
  save.active = name;
  _writeSave(save);
  return true;
}

function switchProfile(name) {
  const save = _loadSave();
  if (!save.profiles[name]) return false;
  save.active = name;
  _writeSave(save);
  return true;
}

function deleteProfile(name) {
  const save = _loadSave();
  if (!save.profiles[name]) return;
  delete save.profiles[name];
  if (save.active === name) {
    const remaining = Object.keys(save.profiles);
    save.active = remaining.length > 0 ? remaining[0] : null;
  }
  _writeSave(save);
}

/** On first run: migrate pre-2B-8 localStorage keys into "Player 1". */
function migrateOrCreateDefault() {
  const save = _loadSave();
  if (Object.keys(save.profiles).length > 0) return;

  const profile = _makeProfile('Player 1');
  try {
    const oldXp = parseInt(localStorage.getItem('towerdefense_profile_xp') || '0');
    profile.profileXp = isNaN(oldXp) ? 0 : oldXp;
    if (localStorage.getItem('towerdefense_unlock_angel') === '1') profile.charUnlocks['angel'] = true;
    if (localStorage.getItem('towerdefense_unlock_lich')  === '1') profile.charUnlocks['lich']  = true;
    if (typeof CHARACTER_CONFIG !== 'undefined') {
      for (const id of Object.keys(CHARACTER_CONFIG)) {
        if (localStorage.getItem(`towerdefense_ult_${id}`) === '1') profile.ultUnlocks[id] = true;
      }
    }
  } catch {}

  save.profiles['Player 1'] = profile;
  save.active = 'Player 1';
  _writeSave(save);
}

// ─── UI helpers ───────────────────────────────────────────────────────────────

function _refreshProfileBar() {
  const sel    = document.getElementById('profile-select');
  const lvlEl  = document.getElementById('profile-lvl');
  const delBtn = document.getElementById('btn-del-profile');
  if (!sel) return;

  const list   = profileList();
  const active = activeProfileName();
  sel.innerHTML = '';
  for (const name of list) {
    const opt = document.createElement('option');
    opt.value       = name;
    opt.textContent = name;
    if (name === active) opt.selected = true;
    sel.appendChild(opt);
  }
  if (delBtn) delBtn.disabled = list.length <= 1;

  const p = loadActiveProfile();
  if (lvlEl && p) {
    const perLvl = (typeof PROFILE_XP_PER_LEVEL !== 'undefined') ? PROFILE_XP_PER_LEVEL : 5000;
    const lvl    = Math.floor(p.profileXp / perLvl);
    lvlEl.textContent = `Lv.${lvl}  ·  ${p.profileXp.toLocaleString()} XP`;
  }
}

/** Called when the profile <select> changes. */
function onProfileSelectChange(name) {
  switchProfile(name);
  const p = loadActiveProfile();
  if (p?.lastChar && typeof CHARACTER_CONFIG !== 'undefined' && CHARACTER_CONFIG[p.lastChar]) {
    if (typeof selectedCharacter !== 'undefined') selectedCharacter = p.lastChar;
  }
  if (typeof loadEquipState === 'function') loadEquipState(p);
  if (typeof populateCharacterSelect === 'function') populateCharacterSelect();
  _refreshProfileBar();
}

function showNewProfileDialog() {
  const overlay = document.getElementById('profile-name-overlay');
  const input   = document.getElementById('profile-name-input');
  if (!overlay) return;
  if (input) input.value = '';
  overlay.style.display = 'flex';
  if (input) setTimeout(() => input.focus(), 40);
}

function _confirmNewProfile() {
  const input = document.getElementById('profile-name-input');
  const name  = (input?.value || '').trim();
  if (!name) { if (input) input.focus(); return; }
  if (profileList().includes(name)) {
    if (input) input.select();
    return;
  }
  if (profileList().length >= MAX_PROFILES) {
    _cancelNewProfile();
    if (typeof showMessage === 'function') showMessage(`Max ${MAX_PROFILES} profiles reached.`);
    return;
  }
  _cancelNewProfile();
  createProfile(name);
  const p = loadActiveProfile();
  if (typeof loadEquipState === 'function') loadEquipState(p);
  if (typeof populateCharacterSelect === 'function') populateCharacterSelect();
  _refreshProfileBar();
}

function _cancelNewProfile() {
  const overlay = document.getElementById('profile-name-overlay');
  if (overlay) overlay.style.display = 'none';
}

function deleteActiveProfileUI() {
  const name = activeProfileName();
  if (!name || profileList().length <= 1) return;
  if (typeof gameConfirm === 'function') {
    gameConfirm(
      `<span class="conf-title">🗑 Delete Profile</span>`
      + `Delete <strong>${name}</strong>? All progress will be lost permanently.`,
      () => {
        deleteProfile(name);
        const p = loadActiveProfile();
        if (p?.lastChar && typeof CHARACTER_CONFIG !== 'undefined' && CHARACTER_CONFIG[p.lastChar]) {
          if (typeof selectedCharacter !== 'undefined') selectedCharacter = p.lastChar;
        }
        if (typeof loadEquipState === 'function') loadEquipState(p);
        if (typeof populateCharacterSelect === 'function') populateCharacterSelect();
        _refreshProfileBar();
      }
    );
  }
}

// ─── Game save slots ──────────────────────────────────────────────────────────
// 2 rolling auto-slots (auto0/auto1) + 5 manual slots per profile (manual0-4)

const GAME_AUTO_SLOTS   = 2;
const GAME_MANUAL_SLOTS = 5;

function saveGameSlot(slotKey, data) {
  const save = _loadSave();
  if (!save.active || !save.profiles[save.active]) return false;
  if (!save.profiles[save.active].gameSaves) save.profiles[save.active].gameSaves = {};
  const now = new Date();
  const dateStr = now.toLocaleDateString() + ' ' + now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  save.profiles[save.active].gameSaves[slotKey] = {
    data,
    date:  dateStr,
    wave:  data.waveNumber || 0,
    char:  data.character  || '',
    score: data.score      || 0,
  };
  _writeSave(save);
  return true;
}

function loadGameSlot(slotKey) {
  const save = _loadSave();
  if (!save.active) return null;
  return save.profiles[save.active]?.gameSaves?.[slotKey] || null;
}

function listGameSaves() {
  const save  = _loadSave();
  const slots = save.active ? (save.profiles[save.active]?.gameSaves || {}) : {};
  const result = [];
  for (let i = 0; i < GAME_AUTO_SLOTS; i++) {
    const key = `auto${i}`;
    const s   = slots[key];
    result.push({ key, label: `Auto ${String.fromCharCode(65 + i)}`, isAuto: true,
      date: s?.date || null, wave: s?.wave ?? null, char: s?.char || '', score: s?.score || 0 });
  }
  for (let i = 0; i < GAME_MANUAL_SLOTS; i++) {
    const key = `manual${i}`;
    const s   = slots[key];
    result.push({ key, label: `Slot ${i + 1}`, isAuto: false,
      date: s?.date || null, wave: s?.wave ?? null, char: s?.char || '', score: s?.score || 0 });
  }
  return result;
}

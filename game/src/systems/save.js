// Saving Ditbury: an autosave every minute of play and a proper save at Andrei's flat in Old
// Ditbury, both in localStorage, with the story, the arsenal, STREET REP, the workshop upgrades
// and the side activities' record. Settings live in their own key so a new game keeps them.

export const SAVE_KEY = 'ditbury-loaded/save-v1';
export const SETTINGS_KEY = 'ditbury-loaded/settings-v1';
export const AUTOSAVE_EVERY = 60;
// camera: a key of CHASE_VIEWS (render/chase-camera.js); hudSize: 'normal' or 'large' (ui/hud.js)
export const DEFAULT_SETTINGS = { sensitivity: 1, invertY: false, volume: 0.8, fov: 62, camera: 'standard', hudSize: 'normal' };

const store = {
  read(key) {
    try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; }
  },
  write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
  },
};

export function hasSave() {
  return !!store.read(SAVE_KEY);
}

// `card`: what the title screen's SAVE FILE card shows of this save beyond the state itself
// (the share of the city done, the district, the next job), made by the caller.
export function saveGame(state, where, card = null) {
  const p = state.player;
  const a = p.arsenal;
  const snapshot = {
    version: 1, where, time: state.time, hour: state.hour, money: state.money, card,
    player: { x: p.x, z: p.z, heading: p.heading, health: p.health, armor: p.armor, driveDistance: p.driveDistance ?? 0 },
    arsenal: { current: a.current, owned: a.owned, clip: a.clip, spare: a.spare },
    stats: state.stats,
    story: { done: state.story.done }, // a job in progress is not saved: it restarts from its ring
    progress: state.progress, // STREET REP, upgrades and every side activity's record
  };
  return store.write(SAVE_KEY, snapshot);
}

export function loadGame(state) {
  const s = store.read(SAVE_KEY);
  if (!s || s.version !== 1) return false;
  state.time = s.time;
  state.hour = s.hour;
  state.money = s.money;
  Object.assign(state.player, s.player, { mode: 'foot', car: null, vx: 0, vz: 0 });
  if (s.arsenal) Object.assign(state.player.arsenal, s.arsenal, { cooldown: 0, reloading: 0, bloom: 0 });
  Object.assign(state.stats, s.stats);
  state.story.done = [...(s.story?.done ?? [])];
  if (s.progress) {
    const pr = state.progress;
    Object.assign(pr, s.progress, { upgrades: { ...pr.upgrades, ...s.progress.upgrades } });
  }
  return s.where;
}

export function loadSettings() {
  return { ...DEFAULT_SETTINGS, ...(store.read(SETTINGS_KEY) ?? {}) };
}

export function storeSettings(settings) {
  store.write(SETTINGS_KEY, settings);
}

// One line for the title screen and pause menu: where and when the last save was made.
export function describeSave() {
  const s = store.read(SAVE_KEY);
  if (!s) return null;
  const h = Math.floor(s.hour);
  const m = Math.floor((s.hour - h) * 60);
  const where = s.where === 'safehouse' ? "Andrei's flat" : 'autosave';
  return `Last save: ${where}, ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} · $${Math.floor(s.money).toLocaleString('en-US')}`;
}

// The title screen's SAVE FILE card: where and when, cash, the story so far, STREET REP, and what
// the save itself noted (share of the city done, district, next job). Null with no save.
export function readSaveCard() {
  const s = store.read(SAVE_KEY);
  if (!s) return null;
  const h = Math.floor(s.hour);
  const m = Math.floor((s.hour - h) * 60);
  return {
    where: s.where === 'safehouse' ? "Andrei's flat, 14 Calle Mango" : 'Autosave', clock: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
    money: Math.floor(s.money), story: s.story?.done?.length ?? 0, rep: s.progress?.rep ?? 0, ...(s.card ?? {}),
  };
}

// Autosave timer and the safehouse door: saving there needs a clean record. `cardFor()` makes
// the save's title-card summary.
export function stepSaving(state, safehouse, dt, onSaved, cardFor = () => null) {
  state.autosaveIn = (state.autosaveIn ?? AUTOSAVE_EVERY) - dt;
  if (state.autosaveIn <= 0) {
    state.autosaveIn = AUTOSAVE_EVERY;
    if (state.wanted.stars === 0 && state.player.mode !== 'entering' && saveGame(state, 'auto', cardFor())) onSaved('auto');
  }
  const p = state.player;
  const atDoor = p.mode === 'foot' && Math.hypot(p.x - safehouse.x, p.z - safehouse.z) < 2.2;
  if (atDoor && !state.atSafehouse) {
    if (state.wanted.stars > 0) onSaved('hot');
    else if (saveGame(state, 'safehouse', cardFor())) onSaved('safehouse');
  }
  state.atSafehouse = atDoor;
}

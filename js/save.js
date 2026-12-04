import { DEFAULT_FORMATION, FORMATIONS, GAME } from './rules.js';

export const SAVE_KEY = 'touchline-cards.save';
const VERSION = 2;
const int = (value, fallback = 0, minimum = 0) => Number.isSafeInteger(value) && value >= minimum ? value : fallback;
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const cardId = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function freshSave(now = Date.now()) {
  return {
    version: VERSION, revision: 0, rewardAnchor: now,
    inventory: { normal: GAME.initialStock, guaranteed: 0 }, level: 1, xp: 0,
    owned: {}, team: { formation: DEFAULT_FORMATION, slots: {} }, reduceMotion: false
  };
}

function migrate(saved) {
  if (!record(saved) || ![1,VERSION].includes(saved.version)) throw new Error('存档格式无法读取，请保留当前浏览器数据。');
  if (saved.version === 1) {
    return {
      ...saved, version: VERSION, rewardAnchor: saved.rewardAnchor ?? saved.lastClaimAt,
      inventory: saved.inventory ?? {normal:saved.stock,guaranteed:saved.srStock},
      owned: saved.owned ?? saved.collection,
      team: saved.team ?? {formation:saved.formation,slots:saved.lineup}
    };
  }
  return saved;
}

export function readSave(storage = localStorage) {
  const raw = storage.getItem(SAVE_KEY);
  if (raw === null) return freshSave();
  const saved = migrate(JSON.parse(raw));
  const defaultSave = freshSave();
  const formation = Object.hasOwn(FORMATIONS,saved.team?.formation) ? saved.team.formation : DEFAULT_FORMATION;
  const slots = Object.fromEntries(FORMATIONS[formation].flatMap(({id}) => {
    const value = saved.team?.slots?.[id];
    return typeof value === 'string' && cardId.test(value) ? [[id,value]] : [];
  }));
  const owned = Object.fromEntries(Object.entries(record(saved.owned) ? saved.owned : {}).filter(([id,count]) => cardId.test(id) && int(count) > 0));
  return {
    version: VERSION, revision: int(saved.revision), rewardAnchor: int(saved.rewardAnchor,defaultSave.rewardAnchor,1),
    inventory: {normal:int(saved.inventory?.normal),guaranteed:int(saved.inventory?.guaranteed)},
    level: int(saved.level,1,1), xp: int(saved.xp), owned, team:{formation,slots},reduceMotion: saved.reduceMotion===true
  };
}

export async function transact(update) {
  function apply() {
    const next = readSave();
    const value = update(next);
    if (value !== null) {
      next.revision++;
      localStorage.setItem(SAVE_KEY,JSON.stringify(next));
    }
    return {state:next,value};
  }
  if (navigator.locks?.request) return navigator.locks.request(SAVE_KEY,apply);
  return apply();
}

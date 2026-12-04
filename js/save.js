import { DEFAULT_FORMATION, FORMATIONS, GAME, TIERS } from './rules.js?v=4';
import { PACKS } from './packs.js?v=4';

export const SAVE_KEY = 'touchline-cards.save';
const VERSION = 4;
const int = (value, fallback = 0, minimum = 0) => Number.isSafeInteger(value) && value >= minimum ? value : fallback;
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const cardId = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function freshSave(now = Date.now()) {
  return {
    version: VERSION, revision: 0, rewardAnchor: now,
    inventory: { ...packCounts(), normal: GAME.initialStock }, level: 1, xp: 0, pendingLevelRewards: {}, lastRound: null, lastTimedReward:null,
    owned: {}, team: { formation: DEFAULT_FORMATION, slots: {} }, reduceMotion: false
  };
}

function packCounts(counts) {
  return Object.fromEntries(Object.keys(PACKS).map(id=>[id,int(counts?.[id])]));
}

function readRound(round) {
  if (!record(round) || !Object.hasOwn(PACKS,round.pack) || !Array.isArray(round.cards) ||
      ![1,GAME.batchSize].includes(round.cards.length)) return null;
  const cards = round.cards.filter(card=>record(card) && typeof card.id==='string' && cardId.test(card.id) && TIERS.includes(card.rarity))
    .map(card=>({id:card.id,rarity:card.rarity,xp:int(card.xp),isNew:card.isNew===true}));
  return cards.length===round.cards.length ? {pack:round.pack,levels:int(round.levels),cards} : null;
}

function readTimedReward(reward) {
  if (!record(reward) || !int(reward.claimedAt,0,1) || !Array.isArray(reward.batches) || !reward.batches.length) return null;
  const batches=reward.batches.filter(batch=>record(batch) && Array.isArray(batch.packs) && batch.packs.every(id=>Object.hasOwn(PACKS,id)))
    .map(batch=>({normal:int(batch.normal),packs:batch.packs}));
  return batches.length===reward.batches.length?{claimedAt:reward.claimedAt,batches}:null;
}

function migrate(saved) {
  if (!record(saved) || ![1,2,3,VERSION].includes(saved.version)) throw new Error('存档格式无法读取，请保留当前浏览器数据。');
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
    inventory: packCounts(saved.inventory),
    pendingLevelRewards: Object.fromEntries(Object.entries(packCounts(saved.pendingLevelRewards)).filter(([,count])=>count>0)),
    lastRound: readRound(saved.lastRound),
    lastTimedReward:readTimedReward(saved.lastTimedReward),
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

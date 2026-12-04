import { DEFAULT_FORMATION, FORMATIONS, GAME, grantLevelMilestones, settleExperience, TIERS, validLineup } from './rules.js?v=10';
import { PACKS } from './packs.js?v=10';
import { DEFAULT_REVEAL_STYLE, REVEAL_STYLES } from './clues.js?v=10';

export const SAVE_KEY = 'touchline-cards.save';
const VERSION = 7;
const int = (value, fallback = 0, minimum = 0) => Number.isSafeInteger(value) && value >= minimum ? value : fallback;
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const cardId = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function freshSave(now = Date.now()) {
  return {
    version: VERSION, revision: 0, rewardAnchor: now,
    inventory: { ...packCounts(), normal: GAME.initialStock }, level: 1, xp: 0, pendingLevelRewards: {}, levelMilestones:{},lastRound: null, lastTimedReward:null,
    owned: {}, favorites:[], team: { formation: DEFAULT_FORMATION, lineups:{} }, reduceMotion: false, revealStyle:DEFAULT_REVEAL_STYLE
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
  const milestones=Array.isArray(round.milestones)?round.milestones.filter(level=>int(level,0,1)>0):[];
  return cards.length===round.cards.length ? {pack:round.pack,levels:int(round.levels),milestones,cards} : null;
}

function readTimedReward(reward) {
  if (!record(reward) || !int(reward.claimedAt,0,1) || !Array.isArray(reward.batches) || !reward.batches.length) return null;
  const batches=reward.batches.filter(batch=>record(batch) && Array.isArray(batch.packs) && batch.packs.every(id=>Object.hasOwn(PACKS,id)))
    .map(batch=>({normal:int(batch.normal),packs:batch.packs}));
  return batches.length===reward.batches.length?{claimedAt:reward.claimedAt,batches}:null;
}

function migrate(saved) {
  if (!record(saved) || ![1,2,3,4,5,6,VERSION].includes(saved.version)) throw new Error('存档格式无法读取，请保留当前浏览器数据。');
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

function loadSave(storage,players) {
  const raw = storage.getItem(SAVE_KEY);
  if (raw === null) return {state:freshSave(),needsWrite:true};
  const stored=JSON.parse(raw);
  const saved = migrate(stored);
  const defaultSave = freshSave();
  const formation = Object.hasOwn(FORMATIONS,saved.team?.formation) ? saved.team.formation : DEFAULT_FORMATION;
  const owned = Object.fromEntries(Object.entries(record(saved.owned) ? saved.owned : {}).filter(([id,count]) => cardId.test(id) && int(count) > 0));
  const storedLineups=record(saved.team?.lineups)?saved.team.lineups:{[formation]:saved.team?.slots};
  const lineups={};
  for (const [name,savedSlots] of Object.entries(storedLineups)) {
    if (!Object.hasOwn(FORMATIONS,name) || !record(savedSlots)) continue;
    const slots=Object.fromEntries(FORMATIONS[name].flatMap(({id})=>{
      const value=savedSlots[id];
      return typeof value==='string' && cardId.test(value) && Object.hasOwn(owned,value)?[[id,value]]:[];
    }));
    lineups[name]=players?validLineup({formation:name,slots},owned,players).slots:slots;
  }
  const levelMilestones=Object.fromEntries(Object.entries(record(saved.levelMilestones)?saved.levelMilestones:{}).filter(([level,entry])=>
    /^\d+$/.test(level) && int(Number(level),0,1)>0 && record(entry) && Object.hasOwn(PACKS,entry.pack)
  ).map(([level,{pack,claimed}])=>[level,{pack,claimed:claimed===true}]));
  const state = {
    version: VERSION, revision: int(saved.revision), rewardAnchor: int(saved.rewardAnchor,defaultSave.rewardAnchor,1),
    inventory: packCounts(saved.inventory),
    pendingLevelRewards: Object.fromEntries(Object.entries(packCounts(saved.pendingLevelRewards)).filter(([,count])=>count>0)),
    levelMilestones,
    lastRound: readRound(saved.lastRound),
    lastTimedReward:readTimedReward(saved.lastTimedReward),
    favorites:Array.isArray(saved.favorites)?[...new Set(saved.favorites.filter(id=>typeof id==='string' && Object.hasOwn(owned,id)))]:[],
    level: int(saved.level,1,1), xp: int(saved.xp), owned, team:{formation,lineups},reduceMotion: saved.reduceMotion===true,
    revealStyle:Object.hasOwn(REVEAL_STYLES,saved.revealStyle)?saved.revealStyle:DEFAULT_REVEAL_STYLE
  };
  const backfilled=grantLevelMilestones(state);
  return {state,legacyVersion:stored.version<VERSION,needsWrite:stored.version!==VERSION || backfilled.length>0 ||
    JSON.stringify(saved.team)!==JSON.stringify(state.team) || saved.revealStyle!==state.revealStyle};
}

export function readSave(storage=localStorage,players) {
  return loadSave(storage,players).state;
}

export async function transact(update,players,pools) {
  function apply() {
    const {state:next,needsWrite,legacyVersion}=loadSave(localStorage,players);
    if (legacyVersion) settleExperience(next,pools);
    const value = update(next);
    if (value !== null || needsWrite) {
      next.revision++;
      localStorage.setItem(SAVE_KEY,JSON.stringify(next));
    }
    return {state:next,value};
  }
  if (navigator.locks?.request) return navigator.locks.request(SAVE_KEY,apply);
  return apply();
}

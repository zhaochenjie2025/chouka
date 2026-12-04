import { LEVEL_MILESTONE, matchesTheme, PACKS, PROGRESSION, TIMED_REWARD } from './packs.js?v=10';
import { playerDimensions } from './profile.js?v=10';

export const TIERS = ['N', 'R', 'SR', 'SSR', 'UR'];
export const XP = { N: 1, R: 2, SR: 4, SSR: 10, UR: 25 };

export const GAME = {
  initialStock: 30,
  batchSize: 10, rarityStep: .02, maxRarityBoost: 1, teamSize: 11, maxAttribute: 100
};
export const POSITIONS = {
  GK: '门将', LB: '左后卫', CB: '中后卫', RB: '右后卫', LWB: '左翼卫', RWB: '右翼卫',
  DM: '后腰', CM: '中前卫', AM: '前腰', LM: '左前卫', RM: '右前卫', LW: '左边锋', RW: '右边锋', ST: '中锋'
};

const defense = [['lb','LB',12],['lcb','CB',38],['rcb','CB',62],['rb','RB',88]];
const keeper = [['gk','GK',50,88]];
const row = (spots, depth) => spots.map(spot => [...spot, depth]);
const wings = [['lw','LW',18],['st','ST',50],['rw','RW',82]];
const strikers = [['lst','ST',32],['rst','ST',68]];
const backThree = [['lcb','CB',24],['cb','CB',50],['rcb','CB',76]];
const backFive = [['lwb','LWB',10],['lcb','CB',30],['cb','CB',50],['rcb','CB',70],['rwb','RWB',90]];
const holdingPair = [['ldm','DM',36],['rdm','DM',64]];
const centerPair = [['lcm','CM',36],['rcm','CM',64]];
const narrowAttack = [['lam','AM',33],['ram','AM',67]];
const broadMidfield = [['lm','LM',12],['lcm','CM',37],['rcm','CM',63],['rm','RM',88]];
const patterns = {
  '4-3-3': [
    ...row(wings, 15),
    ['lcm','CM',25,39], ['dm','DM',50,52], ['ram','AM',75,39],
    ...row(defense, 68), ...keeper
  ],
  '4-4-2': [
    ...row(strikers, 15),
    ...row(broadMidfield, 41),
    ...row(defense, 68), ...keeper
  ],
  '3-5-2': [
    ...row(strikers, 14),
    ['lwb','LWB',11,43], ['lcm','CM',31,39], ['dm','DM',50,52],
    ['ram','AM',69,39], ['rwb','RWB',89,43],
    ...row(backThree, 70), ...keeper
  ],
  '4-2-3-1': [['st','ST',50,12],...row([['lm','LM',16],['am','AM',50],['rm','RM',84]],30),...row(holdingPair,49),...row(defense,68),...keeper],
  '4-1-4-1': [['st','ST',50,12],...row(broadMidfield,31),['dm','DM',50,50],...row(defense,68),...keeper],
  '4-3-1-2': [...row(strikers,12),['am','AM',50,31],...row([['lcm','CM',24],['dm','DM',50],['rcm','CM',76]],49),...row(defense,68),...keeper],
  '4-2-2-2': [...row(strikers,12),...row(narrowAttack,31),...row(holdingPair,49),...row(defense,68),...keeper],
  '3-4-3': [...row(wings,15),...row([['lwb','LWB',12],...centerPair,['rwb','RWB',88]],43),...row(backThree,68),...keeper],
  '3-4-2-1': [['st','ST',50,12],...row(narrowAttack,30),...row([['lwb','LWB',12],...centerPair,['rwb','RWB',88]],49),...row(backThree,68),...keeper],
  '5-3-2': [...row(strikers,15),...row([['lcm','CM',24],['dm','DM',50],['rcm','CM',76]],42),...row(backFive,68),...keeper],
  '5-2-3': [...row(wings,15),...row(centerPair,42),...row(backFive,68),...keeper]
};
export const FORMATIONS = Object.fromEntries(Object.entries(patterns).map(([name, spots]) => [
  name, spots.map(([id,position,x,y]) => ({ id,position,x,y }))
]));
export const DEFAULT_FORMATION = '4-3-3';

export function packPools(cards,today=new Date()) {
  const enabled = [...cards].filter(card=>card.enabled);
  return Object.fromEntries(Object.entries(PACKS).map(([id,config])=>{
    const minimum = TIERS.indexOf(config.minimum || 'N');
    const eligible = enabled.filter(card=>matchesTheme(card,config.filter,today));
    return [id,Object.fromEntries(TIERS.map((tier,index)=>[tier,index<minimum?[]:eligible.filter(card=>card.rarity===tier)]))];
  }));
}

export function probabilities(level, pack, pool) {
  const {minimum='N',rates=PACKS.normal.rates,urCap=PACKS.normal.urCap}=PACKS[pack];
  const allowed=TIERS.slice(TIERS.indexOf(minimum));
  const lowest=pool?allowed.find(tier=>pool[tier].length):minimum;
  const result=Object.fromEntries(TIERS.map(tier=>[tier,0]));
  if (!lowest) return result;
  const configured=allowed.map(tier=>rates[tier]??0);
  const total=configured.reduce((sum,rate)=>sum+rate,0);
  if (configured.some(rate=>!Number.isFinite(rate) || rate<0) || Math.abs(total-100)>1e-8) {
    throw new Error('卡包概率总和须为 100%：'+PACKS[pack].name);
  }
  const levels=Math.max(0,level-1);
  const boost=Math.min(GAME.maxRarityBoost,levels*GAME.rarityStep);
  const chances=Object.fromEntries(allowed.map((tier,index)=>[tier,configured[index]]));
  if (!Number.isFinite(urCap) || urCap<chances.UR) throw new Error('UR 概率上限无效：'+PACKS[pack].name);
  const urRate=level>=PROGRESSION.urCapLevel?urCap:chances.UR+(urCap-chances.UR)*levels/(PROGRESSION.urCapLevel-1);
  chances[minimum]-=urRate-chances.UR;
  chances.UR=urRate;
  if (minimum!=='SSR') {
    const extra=chances.SSR*boost;
    chances[minimum]-=extra;
    chances.SSR+=extra;
  }
  if (chances[minimum]<0) throw new Error('卡包最低档概率不足以支付等级加成：'+PACKS[pack].name);
  for (const tier of allowed) result[pool && !pool[tier].length?lowest:tier]+=chances[tier];
  return result;
}

export function rewardStatus(anchor, now = Date.now()) {
  const {interval,limit}=TIMED_REWARD;
  const elapsed = Math.max(0, now - anchor);
  const batches = Math.min(limit, Math.floor(elapsed / interval));
  return { batches, wait: batches === limit ? 0 : interval - elapsed % interval };
}

function canDistribute(id,pools) {
  const pack=PACKS[id];
  if (!pack.filter) return true;
  return pack.enabled && Boolean(pools[id].N.length || pools[id].R.length);
}

function weightedPack(choices,random) {
  let roll=random()*choices.reduce((sum,[,weight])=>sum+weight,0);
  return (choices.find(([,weight])=>(roll-=weight)<0) || choices.at(-1))[0];
}

export function claimReward(state,pools,now=Date.now(),random=Math.random) {
  const { batches } = rewardStatus(state.rewardAnchor, now);
  if (!batches) return null;
  const {normal,themes,guaranteed,guaranteedWeights,limit,interval}=TIMED_REWARD;
  const eligible=Object.keys(PACKS).filter(id=>PACKS[id].filter && canDistribute(id,pools));
  const weights=Object.entries(guaranteedWeights).filter(([,weight])=>weight>0);
  const awards=[];
  for (let batch=0;batch<batches;batch++) {
    let remaining=[];
    const packs=[];
    for (let index=0;index<themes;index++) {
      if (!remaining.length) remaining=[...eligible];
      const selected=remaining.length?remaining.splice(Math.floor(random()*remaining.length),1)[0]:'guaranteedR';
      packs.push(selected);
    }
    for (let index=0;index<guaranteed;index++) packs.push(weightedPack(weights,random));
    state.inventory.normal+=normal;
    for (const id of packs) state.inventory[id]++;
    awards.push({normal,packs});
  }
  state.rewardAnchor=batches===limit?now:state.rewardAnchor+batches*interval;
  state.lastTimedReward={claimedAt:now,batches:awards};
  return state.lastTimedReward;
}

export function grantLevelMilestones(state,after=0) {
  const {interval,pack}=LEVEL_MILESTONE;
  const granted=[];
  for (let level=(Math.floor(after/interval)+1)*interval;level<=state.level;level+=interval) {
    if (Object.hasOwn(state.levelMilestones,level)) continue;
    state.levelMilestones[level]={pack,claimed:false};
    granted.push(level);
  }
  return granted;
}

export function pendingMilestones(state) {
  return Object.entries(state.levelMilestones).filter(([,entry])=>!entry.claimed)
    .map(([level,{pack}])=>({level:Number(level),pack}));
}

export function claimLevelRewards(state) {
  const rewards = Object.fromEntries(Object.entries(state.pendingLevelRewards).filter(([,count])=>count>0));
  const milestones = pendingMilestones(state);
  if (!Object.keys(rewards).length && !milestones.length) return null;
  for (const [pack,count] of Object.entries(rewards)) state.inventory[pack] += count;
  for (const {level,pack} of milestones) {
    state.inventory[pack]++;
    state.levelMilestones[level].claimed=true;
  }
  state.pendingLevelRewards = {};
  return {rewards,milestones};
}

export function settleExperience(state,pools,random=Math.random) {
  const before=state.level;
  const gained=Math.floor(state.xp/PROGRESSION.xpPerLevel);
  if (!gained) return [];
  state.xp%=PROGRESSION.xpPerLevel;
  const choices=Object.entries(PACKS).filter(([id,pack])=>pack.weight>0 && canDistribute(id,pools))
    .map(([id,pack])=>[id,pack.weight]);
  for (let index=0;index<gained;index++) {
    const reward=weightedPack(choices,random);
    state.pendingLevelRewards[reward]=(state.pendingLevelRewards[reward]||0)+1;
  }
  state.level+=gained;
  return grantLevelMilestones(state,before);
}

export function openPacks(state, pack, count, pools, random = Math.random, rewardRandom = random) {
  const pool = pools[pack];
  if (!pool || ![1,GAME.batchSize].includes(count) || state.inventory[pack] < count || !TIERS.some(tier=>pool[tier].length)) return null;
  state.inventory[pack] -= count;
  const cards = [];
  const milestones = [];
  const before = state.level;
  for (let index = 0; index < count; index++) {
    const chances = probabilities(state.level,pack,pool);
    let roll = random() * 100;
    const drawable = TIERS.filter(tier=>chances[tier]>0);
    const rarity = drawable.find(tier=>(roll-=chances[tier])<0) || drawable.at(-1);
    const candidates = pool[rarity];
    const player = candidates[Math.floor(random()*candidates.length)];
    const isNew = !Object.hasOwn(state.owned, player.id);
    state.owned[player.id] = (state.owned[player.id] || 0) + 1;
    const xp = XP[rarity];
    state.xp += xp;
    milestones.push(...settleExperience(state,pools,rewardRandom));
    cards.push({player,isNew,xp});
  }
  const round = {
    pack, levels:state.level-before,milestones,
    cards:cards.map(({player,xp,isNew})=>({id:player.id,rarity:player.rarity,xp,isNew}))
  };
  state.lastRound = round;
  return { ...round, cards };
}

export function compatible(player, position) {
  return player.mainPosition === position || player.otherPositions.includes(position);
}

export function power(player) {
  return playerDimensions(player).reduce((total,{score})=>score===null?total:total+score,0);
}

export function validLineup(team, owned, players) {
  const seen = new Set();
  const slots = {};
  for (const spot of FORMATIONS[team.formation]) {
    const id = team.slots[spot.id];
    const player = players.get(id);
    if (player && Object.hasOwn(owned,id) && !seen.has(player.playerId) && compatible(player,spot.position)) {
      seen.add(player.playerId);
      slots[spot.id] = id;
    }
  }
  return { formation: team.formation, slots };
}

export function activeLineup(state, players) {
  const {formation,lineups}=state.team;
  return validLineup({formation,slots:lineups[formation]??{}},state.owned,players);
}

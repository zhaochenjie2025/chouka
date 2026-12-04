import { THEMES } from './themes.js?v=11';
import { ageAt } from './profile.js?v=11';

export const PROGRESSION = {xpPerLevel:15, urCapLevel:51};

export const PACKS = {
  normal: {name:'普通包', label:'STANDARD PACK', skin:'normal', group:'普通包', rates:{N:70,R:25,SR:4.994,SSR:.005,UR:.001}, urCap:.10, weight:52},
  guaranteedR: {name:'R 保底包', label:'R GUARANTEED', skin:'cyan', group:'保底包', minimum:'R', rates:{R:84,SR:15.7,SSR:.29,UR:.01}, urCap:.20, weight:13},
  guaranteed: {name:'SR 保底包', label:'SR GUARANTEED', skin:'violet', group:'保底包', minimum:'SR', rates:{SR:95,SSR:4.95,UR:.05}, urCap:.50, weight:6},
  guaranteedSSR: {name:'SSR 保底包', label:'SSR GUARANTEED', skin:'gold', group:'保底包', minimum:'SSR', rates:{SSR:95,UR:5}, urCap:10, weight:1},
  ...Object.fromEntries(Object.entries(THEMES).map(([id,config])=>[id,{...config,group:'主题包'}]))
};

export function matchesTheme(card, filter, today) {
  if (!filter) return true;
  if (card.deceased && (filter.careerStatus==='active' || filter.league)) return false;
  if (filter.league && (card.careerStatus!=='active' || card.clubStatus!=='confirmed' || !card.club)) return false;
  const {positions,minAge,maxAge,...profile}=filter;
  const age=minAge!==undefined || maxAge!==undefined?ageAt(card,today):null;
  return Object.entries(profile).every(([field,value])=>card[field]===value)
    && (!positions || positions.some(position=>[card.mainPosition,...card.otherPositions].includes(position)))
    && (minAge===undefined || (age!==null && age>=minAge))
    && (maxAge===undefined || (age!==null && age<=maxAge));
}

export const TIMED_REWARD = {
  interval:10*60*1000, limit:3, normal:10, themes:6, guaranteed:4,
  guaranteedWeights:{guaranteedR:89.9,guaranteed:10,guaranteedSSR:.1}
};
export const PACKS_PER_BATCH = TIMED_REWARD.normal + TIMED_REWARD.themes + TIMED_REWARD.guaranteed;
export const LEVEL_MILESTONE = {interval:10,pack:'guaranteedSSR'};

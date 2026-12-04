export const MIDFIELD = ['DM','CM','AM','LM','RM'];
export const ROOKIE_MAX_AGE = 21;

export const PACKS = {
  normal: {name:'普通包', label:'STANDARD PACK', skin:'normal', group:'基础与保底', weight:52},
  guaranteedR: {name:'R 保底包', label:'R GUARANTEED', skin:'cyan', group:'基础与保底', minimum:'R', weight:13},
  guaranteed: {name:'SR 保底包', label:'SR GUARANTEED', skin:'violet', group:'基础与保底', minimum:'SR', weight:6},
  guaranteedSSR: {name:'SSR 保底包', label:'SSR GUARANTEED', skin:'gold', group:'基础与保底', minimum:'SSR', weight:1},
  brazil: {name:'巴西球员包', label:'BRAZIL', skin:'green', group:'主题包', weight:5, description:'国籍为巴西', filter:{countryCode:'BRA'}},
  leftFoot: {name:'左脚球员包', label:'LEFT FOOT', skin:'cyan', group:'主题包', weight:5, description:'惯用脚为左脚', filter:{preferredFoot:'left'}},
  midfield: {name:'中场球员包', label:'MIDFIELD', skin:'green', group:'主题包', weight:5, description:'主位置或副位置为中场', filter:{positions:MIDFIELD}},
  rookie: {name:'新秀包', label:'ROOKIES', skin:'cyan', group:'主题包', weight:5, description:ROOKIE_MAX_AGE+' 岁及以下的现役球员', filter:{careerStatus:'active',maxAge:ROOKIE_MAX_AGE}},
  premier: {name:'英超球员包', label:'PREMIER LEAGUE', skin:'violet', group:'主题包', weight:5, description:'卡牌档案中的联赛为英超', filter:{league:'英超'}},
  retired: {name:'退役球员包', label:'RETIRED PLAYERS', skin:'gold', group:'主题包', weight:3, description:'球员档案标为退役', filter:{careerStatus:'retired'}}
};

export function matchesTheme(card, filter) {
  if (!filter) return true;
  const {positions,maxAge,...profile}=filter;
  return Object.entries(profile).every(([field,value])=>card[field]===value)
    && (!positions || positions.some(position=>[card.mainPosition,...card.otherPositions].includes(position)))
    && (maxAge===undefined || (Number.isInteger(card.age) && card.age<=maxAge));
}

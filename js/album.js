import { POSITION_GROUPS } from './themes.js?v=11';
import { ageAt, ATTRIBUTE_FIELDS } from './profile.js?v=11';

const positionGroups=new Map(Object.values(POSITION_GROUPS).flatMap(({positions},index)=>positions.map(position=>[position,index])));
export const searchTerm = value => value.trim().normalize('NFKC').toLowerCase();

export function matchesSearch(card,term) {
  if (!term) return true;
  const aliases=[card.alias,card.aliases].flat();
  return [card.name,card.latin,card.country,card.club,...aliases].some(value=>
    typeof value==='string' && searchTerm(value).includes(term)
  );
}
export const sortOptions = cards=>[
  ['rating','总评'],...ATTRIBUTE_FIELDS.filter(([field])=>cards.some(card=>Number.isFinite(card.attributes[field]))),
  ['age','年龄'],['position','主位置']
];

export function sortCollection(cards,field,direction,today=new Date()) {
  const reading = card=>{
    if (field==='rating') return card.rating;
    if (field==='age') return ageAt(card,today);
    if (field==='position') return positionGroups.get(card.mainPosition);
    return card.attributes[field];
  };
  const multiplier=field==='position' || direction==='asc'?1:-1;
  return cards.map(card=>({card,score:reading(card)})).sort((left,right)=>{
    const missingLeft=!Number.isFinite(left.score);
    const missingRight=!Number.isFinite(right.score);
    if (missingLeft || missingRight) return Number(missingLeft)-Number(missingRight) || left.card.number-right.card.number;
    return multiplier*(left.score-right.score) || left.card.number-right.card.number;
  }).map(({card})=>card);
}

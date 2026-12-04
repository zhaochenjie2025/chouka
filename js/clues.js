import { clubLabel } from './profile.js?v=11';

export const REVEAL_STYLES = {classic:'经典版',clues:'线索揭晓版'};
export const DEFAULT_REVEAL_STYLE = 'clues';

const flags=new Set('NOR BEL BRA ARG ENG POR NED GER JPN SEN EGY FRA POL CHN ESP GHA SWE MAR CRO KOR'.split(' '));

export function clueFor(player,phase) {
  if (phase==='country') {
    return {
      label:player.country || '国籍资料暂无',
      image:flags.has(player.countryCode)?'assets/flags/'+player.countryCode.toLowerCase()+'.png':null
    };
  }
  if (player.deceased) return {label:'已离世 · 无俱乐部',image:null};
  if (player.careerStatus==='retired') return {label:'已退役 · 无俱乐部',image:null};
  return {label:clubLabel(player),image:player.clubStatus==='confirmed' && player.club?player.clubBadge:null};
}

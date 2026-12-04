export const FIELD_ATTRIBUTES = [
  ['speed','速度'],['shooting','射门'],['passing','传球'],['dribbling','盘带'],['defense','防守'],['physical','身体']
];
export const KEEPER_ATTRIBUTES = [
  ['diving','扑救'],['reflexes','反应'],['handling','手控'],
  ['positioning','站位'],['rushing','出击'],['kicking','开球']
];
export const ATTRIBUTE_FIELDS = [...FIELD_ATTRIBUTES,...KEEPER_ATTRIBUTES];
export const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export function playerDimensions(card) {
  const keeper=card.mainPosition==='GK';
  const fields=keeper?KEEPER_ATTRIBUTES:FIELD_ATTRIBUTES;
  return fields.map(([key,label],index)=>({
    key,label,score:keeper?card.goalkeeperScores?.[key]??null:card.scores[index]
  }));
}

export function footLabel(foot) {
  return {left:'左脚',right:'右脚',both:'双脚'}[foot]??'未知';
}

export function weakFootLabel(foot,score) {
  if (foot==='both') return '不适用';
  return Number.isInteger(score)?score+' / 5':'暂无数据';
}

export function rarityForRating(rating) {
  if (rating>95) return 'UR';
  if (rating>=90) return 'SSR';
  if (rating>=80) return 'SR';
  return rating>=65?'R':'N';
}

export function clubLabel(player) {
  if (player.deceased) return '无俱乐部（已离世）';
  if (player.careerStatus==='retired') return '无俱乐部（已退役）';
  if (player.clubStatus==='free-agent') return '自由球员';
  return player.club || '未知';
}

export function validBirthDate(date) {
  if (typeof date!=='string' || !datePattern.test(date)) return false;
  const parsed = new Date(date+'T00:00:00Z');
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0,10)===date;
}

export function ageAt(card,today=new Date()) {
  if (!validBirthDate(card.birthDate)) return null;
  if (card.deceased) {
    if (!validBirthDate(card.deathDate)) return null;
    const [year,month,day]=card.deathDate.split('-').map(Number);
    today=new Date(year,month-1,day);
  }
  const [year,month,day]=card.birthDate.split('-').map(Number);
  const passed=today.getMonth()+1>month || (today.getMonth()+1===month && today.getDate()>=day);
  const age=today.getFullYear()-year-Number(!passed);
  return age<0?null:age;
}

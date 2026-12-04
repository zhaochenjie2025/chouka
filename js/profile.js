export const FIELD_ATTRIBUTES = [
  ['speed','速度'],['shooting','射门'],['passing','传球'],['dribbling','盘带'],['defense','防守'],['physical','身体']
];
export const KEEPER_ATTRIBUTES = [
  ['diving','门将扑救'],['handling','门将手控'],['kicking','门将长传'],
  ['reflexes','门将反应'],['keeperSpeed','门将速度'],['positioning','门将站位']
];
export const ATTRIBUTE_FIELDS = [...FIELD_ATTRIBUTES,...KEEPER_ATTRIBUTES];
export const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export function rarityForRating(rating) {
  if (rating>95) return 'UR';
  if (rating>=90) return 'SSR';
  if (rating>=80) return 'SR';
  return rating>=65?'R':'N';
}

export function clubLabel(player) {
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
  const [year,month,day]=card.birthDate.split('-').map(Number);
  const passed=today.getMonth()+1>month || (today.getMonth()+1===month && today.getDate()>=day);
  const age=today.getFullYear()-year-Number(!passed);
  return age<0?null:age;
}

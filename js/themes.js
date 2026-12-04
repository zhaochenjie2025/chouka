export const POSITION_GROUPS = {
  goalkeeper:{name:'门将',positions:['GK']},
  defense:{name:'后卫',positions:['LB','CB','RB','LWB','RWB']},
  midfield:{name:'中场',positions:['DM','CM','AM','LM','RM']},
  attack:{name:'前锋',positions:['LW','RW','ST']}
};
export const ROOKIE_MAX_AGE = 21;
const theme = (name,label,filter,description,skin='green',weight=5)=>({name,label,filter,description,skin,weight,enabled:true});
const country = (name,label,countryCode)=>theme(name+'球员包',label,{countryCode},'国籍为'+name);
const league = (name,label)=>theme(name+'球员包',label,{careerStatus:'active',league:name},'已确认现役，当前联赛为'+name,'violet');
const position = key=>{
  const {name,positions}=POSITION_GROUPS[key];
  return theme(name+'包',key.toUpperCase(),{positions},'主位置或副位置为'+name);
};

export const THEMES = {
  brazil: country('巴西','BRAZIL','BRA'),
  argentina: country('阿根廷','ARGENTINA','ARG'),
  france: country('法国','FRANCE','FRA'),
  england: country('英格兰','ENGLAND','ENG'),
  germany: country('德国','GERMANY','GER'),
  spain: country('西班牙','SPAIN','ESP'),
  premier: league('英超','PREMIER LEAGUE'),
  laLiga: league('西甲','LA LIGA'),
  serieA: league('意甲','SERIE A'),
  bundesliga: league('德甲','BUNDESLIGA'),
  ligue1: league('法甲','LIGUE 1'),
  forwards: position('attack'),
  midfield: position('midfield'),
  defenders: position('defense'),
  goalkeepers: position('goalkeeper'),
  leftFoot: theme('左脚球员包','LEFT FOOT',{preferredFoot:'left'},'档案惯用脚为左脚','cyan'),
  rightFoot: theme('右脚球员包','RIGHT FOOT',{preferredFoot:'right'},'档案惯用脚为右脚','cyan'),
  rookie: theme('新秀包','ROOKIES',{careerStatus:'active',maxAge:ROOKIE_MAX_AGE},ROOKIE_MAX_AGE+' 岁及以下的现役球员','cyan'),
  prime: theme('当打球员包','IN THEIR PRIME',{careerStatus:'active',minAge:ROOKIE_MAX_AGE+1,maxAge:29},'22–29 岁的现役球员','cyan'),
  veterans: theme('老将包','VETERANS',{careerStatus:'active',minAge:30},'30 岁及以上的现役球员','gold'),
  active: theme('现役球员包','ACTIVE PLAYERS',{careerStatus:'active'},'生涯状态为现役'),
  retired: theme('退役球员包','RETIRED PLAYERS',{careerStatus:'retired'},'生涯状态为退役','gold',3)
};

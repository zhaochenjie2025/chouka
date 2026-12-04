import { icons } from './art.js?v=11';
import { GAME, POSITIONS, TIERS } from './rules.js?v=11';
import { PACKS } from './packs.js?v=11';
import { FIELD_ATTRIBUTES, KEEPER_ATTRIBUTES, playerDimensions, rarityForRating, validBirthDate } from './profile.js?v=11';

const entities = {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
export const escapeHTML = value => String(value).replace(/[&<>"']/g, character => entities[character]);
export const pad = value => String(value).padStart(2,'0');
const identifier = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const portraitPath = /^assets\/players\/[a-z0-9/_-]+\.(?:avif|webp|png|svg|jpe?g)$/i;
const clubBadgePath = /^assets\/clubs\/[a-z0-9_-]+\.(?:avif|webp|png|svg|jpe?g)$/i;
const positive=value=>Number.isFinite(value) && value>0?value:null;
const footGrade=value=>Number.isInteger(value) && value>=1 && value<=5?value:null;
const validScore=score=>Number.isInteger(score) && score>=0 && score<=GAME.maxAttribute;

export function readPlayers(list) {
  if (!Array.isArray(list)) throw new Error('players.json 应包含一个球员数组。');
  const players = new Map();
  for (const [index, player] of list.entries()) {
    const row = index + 1;
    if (!player || !identifier.test(player.id ?? '') || players.has(player.id) || !identifier.test(player.playerId ?? player.id)) {
      throw new Error('第 '+row+' 张卡的 ID 缺失、重复或格式有误。');
    }
    const positions = player.otherPositions ?? [];
    const required = [player.name, player.country, player.description];
    if (!required.every(field=>typeof field === 'string' && field.trim()) ||
        typeof player.fictional !== 'boolean' || typeof player.enabled !== 'boolean' ||
        (player.countryCode!=null && !/^[A-Z]{3}$/.test(player.countryCode)) ||
        !Object.hasOwn(POSITIONS,player.mainPosition) || !Array.isArray(positions) ||
        !positions.every(position=>Object.hasOwn(POSITIONS,position)) ||
        (player.birthDate!=null && !validBirthDate(player.birthDate)) ||
        (player.preferredFoot!=null && !['left','right','both'].includes(player.preferredFoot)) ||
        (player.careerStatus!=null && !['active','retired'].includes(player.careerStatus)) ||
        (player.league!=null && (typeof player.league!=='string' || !player.league.trim())) ||
        (player.rating!=null && (!Number.isFinite(player.rating) || player.rating<0 || player.rating>100)) ||
        !portraitPath.test(player.portrait ?? '') ||
        !Array.isArray(player.scores) || player.scores.length !== FIELD_ATTRIBUTES.length ||
        !player.scores.every(score=>score===null || validScore(score)) ||
        (player.deathDate!=null && !validBirthDate(player.deathDate)) ||
        (player.enabled && (player.rating===null || (player.rating===undefined && player.scores.includes(null))))) {
      throw new Error('卡牌 '+player.id+' 的资料、位置、评分或画像路径有误。');
    }
    const deceased=player.deceased===true;
    const hasCurrentClub=!deceased && player.careerStatus==='active' && player.clubStatus==='confirmed' &&
      typeof player.club==='string' && player.club.trim();
    const card = {
      ...player, number:row, otherPositions:positions, playerId:player.playerId ?? player.id,
      countryCode:player.countryCode??null,birthDate:player.birthDate??null,preferredFoot:player.preferredFoot??null,
      league:hasCurrentClub?player.league??null:null,careerStatus:deceased?'retired':player.careerStatus??null,deceased,
      club:hasCurrentClub?player.club.trim():null,
      clubBadge:hasCurrentClub && clubBadgePath.test(player.clubBadge??'')?player.clubBadge:null,
      portraitPosition:/^\d{1,3}% \d{1,3}%$/.test(player.portraitPosition ?? '') ? player.portraitPosition : '50% 30%',
      rating:player.rating===undefined && !player.scores.includes(null)?Math.round(player.scores.reduce((total,score)=>total+score,0)/FIELD_ATTRIBUTES.length):player.rating??null,
      heightCm:positive(player.heightCm),
      weakFootFrequency:footGrade(player.weakFootFrequency), weakFootAccuracy:footGrade(player.weakFootAccuracy)
    };
    card.rarity=card.rating===null?null:rarityForRating(card.rating);
    if (card.mainPosition==='GK') {
      card.goalkeeperScores=Object.fromEntries(KEEPER_ATTRIBUTES.map(([key])=>{
        const score=player.goalkeeperScores?.[key];
        if (score!=null && !validScore(score)) throw new Error('卡牌 '+player.id+' 的门将属性 '+key+' 有误。');
        return [key,score??null];
      }));
    }
    card.attributes=Object.fromEntries(playerDimensions(card).map(({key,score})=>[key,score]));
    if (card.mainPosition!=='GK') {
      for (const [key] of FIELD_ATTRIBUTES) {
        if (!Object.hasOwn(player.attributes??{},key)) continue;
        const score=player.attributes[key];
        if (score!==null && !validScore(score)) throw new Error('卡牌 '+player.id+' 的属性 '+key+' 有误。');
        card.attributes[key]=score;
      }
    }
    players.set(card.id,card);
  }
  const available = new Set([...players.values()].filter(card=>card.enabled).map(card=>card.rarity));
  const missing = TIERS.filter(tier=>!available.has(tier));
  if (missing.length) throw new Error('以下稀有度缺少启用的卡牌：'+missing.join('、'));
  return players;
}

export function cardArt(player, locked = false, { eager = false } = {}) {
  if (locked) return `<span class="card-art empty"><span class="art-top"><small>NO. ${pad(player.number)}</small></span><span class="lock-icon">${icons.lock}</span><span class="art-bottom"><span>LOCKED</span></span></span>`;
  const name = escapeHTML(player.name);
  const identity = player.fictional ? '<small class="fiction-label">虚构球员</small>' : '<small>'+escapeHTML(player.countryCode??'未知')+'</small>';
  return `<span class="card-art${player.fictional?' illustrated':''}" data-rarity="${player.rarity}" style="--photo-pos:${player.portraitPosition}">
    <img src="${escapeHTML(player.portrait)}" alt="${player.portraitDefault?'通用球员卡面':name+'的球员画像'}" loading="${eager?'eager':'lazy'}">
    <span class="art-top"><span class="tier">${player.rarity??'未分档'}</span>${identity}</span>
    ${player.deceased?'<span class="card-deceased">已离世</span>':''}
    <span class="art-bottom"><span>${player.mainPosition}</span><strong>${player.rating??'—'}</strong></span>
  </span>`;
}

export function packWrapper(icons,id) {
  const {name,label,skin} = PACKS[id];
  return `<span class="pack" data-pack-skin="${skin}"><span class="seal seal-top"></span><span class="pack-emblem">${icons.ball}</span><strong class="pack-name">${escapeHTML(name)}</strong><span class="pack-en">${escapeHTML(label)}</span><span class="pack-count">1 CARD</span><span class="seal seal-bottom"></span></span>`;
}

export function packSealLayers(wrapper) {
  const cap='<span class="pack-cap">'+wrapper+'</span>';
  return '<span class="pack-seam"></span><span class="pack-seal-attached">'+cap+'</span><span class="pack-seal-lifted">'+cap+'</span>';
}

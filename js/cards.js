import { icons } from './art.js?v=3';
import { ATTRIBUTES, GAME, POSITIONS, TIERS } from './rules.js?v=3';
import { PACKS } from './packs.js?v=3';

const entities = {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
export const escapeHTML = value => String(value).replace(/[&<>"']/g, character => entities[character]);
export const pad = value => String(value).padStart(2,'0');
const identifier = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const portraitPath = /^assets\/players\/[a-z0-9/_-]+\.(?:avif|webp|png|svg|jpe?g)$/i;

export function readPlayers(list) {
  if (!Array.isArray(list)) throw new Error('players.json 应包含一个球员数组。');
  const players = new Map();
  for (const [index, player] of list.entries()) {
    const row = index + 1;
    if (!player || !identifier.test(player.id ?? '') || players.has(player.id) || !identifier.test(player.playerId ?? player.id)) {
      throw new Error('第 '+row+' 张卡的 ID 缺失、重复或格式有误。');
    }
    const positions = player.otherPositions ?? [];
    const required = [player.name, player.country, player.countryCode, player.description];
    if (!required.every(field=>typeof field === 'string' && field.trim()) ||
        typeof player.fictional !== 'boolean' || typeof player.enabled !== 'boolean' ||
        !Object.hasOwn(POSITIONS,player.mainPosition) || !Array.isArray(positions) ||
        !positions.every(position=>Object.hasOwn(POSITIONS,position)) ||
        (player.age!==undefined && (!Number.isInteger(player.age) || player.age<1)) ||
        (player.preferredFoot!==undefined && !['left','right','both'].includes(player.preferredFoot)) ||
        (player.careerStatus!==undefined && !['active','retired'].includes(player.careerStatus)) ||
        (player.league!==undefined && (typeof player.league!=='string' || !player.league.trim())) ||
        !TIERS.includes(player.rarity) || !portraitPath.test(player.portrait ?? '') ||
        !Array.isArray(player.scores) || player.scores.length !== ATTRIBUTES.length ||
        !player.scores.every(score=>Number.isInteger(score) && score>=0 && score<=GAME.maxAttribute)) {
      throw new Error('卡牌 '+player.id+' 的资料、位置、评分或画像路径有误。');
    }
    const card = {
      ...player, number:row, otherPositions:positions, playerId:player.playerId ?? player.id,
      portraitPosition:/^\d{1,3}% \d{1,3}%$/.test(player.portraitPosition ?? '') ? player.portraitPosition : '50% 30%',
      rating:Number.isInteger(player.rating) && player.rating>=0 && player.rating<=100
        ? player.rating : Math.round(player.scores.reduce((total,score)=>total+score,0)/ATTRIBUTES.length)
    };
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
  const identity = player.fictional ? '<small class="fiction-label">虚构球员</small>' : '<small>'+escapeHTML(player.countryCode)+'</small>';
  return `<span class="card-art${player.fictional?' illustrated':''}" data-rarity="${player.rarity}" style="--photo-pos:${player.portraitPosition}">
    <img src="${escapeHTML(player.portrait)}" alt="${name}的球员画像" loading="${eager?'eager':'lazy'}">
    <span class="art-top"><span class="tier">${player.rarity}</span>${identity}</span>
    <span class="art-bottom"><span>${player.mainPosition}</span><strong>${player.rating}</strong></span>
  </span>`;
}

export function packWrapper(icons,id) {
  const {name,label,skin} = PACKS[id];
  return `<span class="pack" data-pack-skin="${skin}"><span class="seal seal-top"></span><span class="pack-emblem">${icons.ball}</span><strong class="pack-name">${escapeHTML(name)}</strong><span class="pack-en">${escapeHTML(label)}</span><span class="pack-count">1 CARD</span><span class="seal seal-bottom"></span></span>`;
}

import { icons } from './art.js';
import { ATTRIBUTES, GAME, POSITIONS, TIERS } from './rules.js';

const entities = {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
export const escapeHTML = value => String(value).replace(/[&<>"']/g, character => entities[character]);
export const pad = value => String(value).padStart(2,'0');
const identifier = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const portraitPath = /^assets\/players\/[a-z0-9/_-]+\.(?:avif|webp|png|svg|jpe?g)$/i;

export function readPlayers(list) {
  if (!Array.isArray(list)) throw new Error('players.json 应包含一个球员数组。');
  const players = new Map();
  const pools = Object.fromEntries(TIERS.map(tier=>[tier,[]]));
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
    if (card.enabled) pools[card.rarity].push(card);
  }
  const missing = TIERS.filter(tier=>!pools[tier].length);
  if (missing.length) throw new Error('以下稀有度缺少启用的卡牌：'+missing.join('、'));
  return {players,pools};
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

export function packWrapper(icons) {
  return `<span class="pack"><span class="seal seal-top"></span><span class="pack-emblem">${icons.ball}</span><strong class="pack-name" data-pack-name>普通包</strong><span class="pack-en" data-pack-en>STANDARD PACK</span><span class="pack-count">1 CARD</span><span class="seal seal-bottom"></span></span>`;
}

import { cardArt, escapeHTML } from './cards.js?v=10';
import { activeLineup, compatible, FORMATIONS, GAME, POSITIONS, power } from './rules.js?v=10';

const format = new Intl.NumberFormat('zh-CN');
const tag = spot => spot.position+' · '+POSITIONS[spot.position];

export function lineupChoices(state, spotId, players) {
  const team = activeLineup(state,players);
  const spot = FORMATIONS[team.formation].find(item=>item.id===spotId);
  if (!spot) return null;
  const current = players.get(team.slots[spot.id]);
  const occupied = new Set(Object.entries(team.slots).filter(([id])=>id!==spot.id).map(([,id])=>players.get(id).playerId));
  const choices = [...players.values()].filter(card=>Object.hasOwn(state.owned,card.id) && card.id!==current?.id &&
    !occupied.has(card.playerId) && compatible(card,spot.position)).sort((left,right)=>power(right)-power(left));
  return {team,spot,current,choices};
}

export function setLineupCard(state, spotId, id, players, expectedFormation) {
  if (state.team.formation !== expectedFormation) return null;
  const selection = lineupChoices(state,spotId,players);
  if (!selection) return null;
  if (id === null && selection.current) {
    delete selection.team.slots[spotId];
    state.team.lineups[expectedFormation]=selection.team.slots;
    return {name:selection.current.name,removed:true};
  }
  const card = selection.choices.find(player=>player.id===id);
  if (!card) return null;
  state.team.lineups[expectedFormation]={...selection.team.slots,[spotId]:card.id};
  return {name:card.name,removed:false};
}

export function renderPitch(state, players) {
  const team = activeLineup(state,players);
  const cards = Object.values(team.slots).map(id=>players.get(id));
  const total = cards.reduce((sum,card)=>sum+power(card),0);
  document.getElementById('team-total').textContent = cards.length+' / '+GAME.teamSize+' · 总战力 '+format.format(total);
  for (const button of document.querySelectorAll('[data-formation]')) {
    button.setAttribute('aria-pressed',String(button.dataset.formation===team.formation));
  }
  document.getElementById('pitch-slots').innerHTML = FORMATIONS[team.formation].map(spot=>{
    const player = players.get(team.slots[spot.id]);
    const attributes = `data-spot="${spot.id}" style="--x:${spot.x}%;--y:${spot.y}%"`;
    if (!player) return `<button type="button" class="pitch-spot vacant" ${attributes} aria-label="${tag(spot)}，选择球员"><span class="pitch-plus" aria-hidden="true">+</span><span>${spot.position}</span></button>`;
    const name = escapeHTML(player.name);
    return `<button type="button" class="pitch-spot assigned" ${attributes} aria-label="${tag(spot)}，${name}，战力 ${power(player)}"><span class="pitch-card">${cardArt(player,false,{eager:true})}</span><span class="pitch-name" title="${name}">${name}</span></button>`;
  }).join('');
}

export function lineupDialog({spot,current,choices}) {
  return `<section class="dialog-pad lineup-dialog"><p class="section-tag">STARTING XI</p><h2 id="dialog-title">${tag(spot)}</h2>
    ${current?`<div class="current-player"><button type="button" class="current-card" data-action="lineup-detail" data-id="${current.id}">${cardArt(current,false,{eager:true})}<span><b>${escapeHTML(current.name)}</b><small>战力贡献 ${power(current)} · 查看详情</small></span></button><button type="button" class="secondary" data-action="remove">撤下</button></div>`:''}
    <h3>${current?'替换球员':'选择球员'}</h3>
    <div class="lineup-options">${choices.map(player=>`<button type="button" class="lineup-option" data-action="assign" data-id="${player.id}">
      ${cardArt(player,false,{eager:true})}<span class="candidate-name"><b>${escapeHTML(player.name)}</b><small>${POSITIONS[player.mainPosition]} · ${player.rarity} · 战力 ${power(player)}</small></span><span>上阵</span>
    </button>`).join('') || '<p class="empty-list">暂无已收集且可上阵的球员。</p>'}</div></section>`;
}

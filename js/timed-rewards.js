import { PACKS } from './packs.js?v=11';
import { escapeHTML, packWrapper } from './cards.js?v=11';

function awardIcons(id,icons,index,motion) {
  return `<li class="award-tile${motion?' award-flip':''}" style="--sequence:${index}">
    <span class="award-art">${packWrapper(icons,id)}<span class="award-back" aria-hidden="true">${icons.ball}</span></span>
    <span>${escapeHTML(PACKS[id].name)}</span>
  </li>`;
}

export function timedRewardSummary(reward) {
  const counts={};
  for(const {normal,packs} of reward.batches){
    if (normal) counts.normal=(counts.normal||0)+normal;
    for(const pack of packs) counts[pack]=(counts[pack]||0)+1;
  }
  return {counts,total:Object.values(counts).reduce((sum,count)=>sum+count,0)};
}

export function renderTimedReward(reward,batchIndex,icons,motion) {
  if (batchIndex===null) {
    const {counts,total}=timedRewardSummary(reward);
    const rows=Object.entries(PACKS).filter(([id])=>counts[id]).map(([id,{name}])=>`<div data-award-id="${id}"><dt>${escapeHTML(name)}</dt><dd>× ${counts[id]}</dd></div>`).join('');
    return `<section class="dialog-pad timed-reward"><p class="section-tag">TIMED REWARDS</p><h2 id="dialog-title">定时领取汇总</h2>
      <p class="award-total">${reward.batches.length} 批 · 共 ${total} 包</p>
      <dl class="claim-list">${rows}</dl><div class="scene-controls"><button type="button" class="primary" data-action="close">完成</button></div></section>`;
  }
  const {normal,packs}=reward.batches[batchIndex];
  const more=batchIndex+1<reward.batches.length;
  return `<section class="dialog-pad timed-reward"><p class="section-tag">TIMED REWARDS</p><h2 id="dialog-title">领取卡包</h2>
    <p class="award-total">第 ${batchIndex+1} / ${reward.batches.length} 批${normal?' · 普通包 × '+normal:''}</p>
    <ol class="award-grid">${packs.map((id,index)=>awardIcons(id,icons,index,motion)).join('')}</ol>
    <div class="scene-controls">${more?'<button type="button" class="primary" data-action="reward-next">下一批</button>':''}
    <button type="button" class="secondary" data-action="reward-summary">查看汇总</button></div></section>`;
}

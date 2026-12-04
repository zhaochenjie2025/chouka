import { GAME } from './rules.js';
import { cardArt, escapeHTML } from './cards.js';

export function createReveal({dialog,bodySlot,announce,icons,packWrapper,showDialog,reduceMotion}) {
let reveal = null;
let timer;
function packGraphic(type) {
  const graphic = packWrapper(icons);
  return type === 'guaranteed' ? graphic.replace('普通包','SR 保底包').replace('STANDARD PACK','SR GUARANTEED') : graphic;
}
const timing = {
  N:[130,310,460,580,815], R:[145,335,500,660,910], SR:[190,460,685,920,1410],
  SSR:[230,540,850,1300,2080], UR:[290,680,1030,1650,2720]
};
const timingsLabel = ['封口拉紧','撕开卡包','卡背出包','聚焦卡牌','翻面揭晓'];
const stageSteps = ['tension','tear','slide','focus','flip'];
const showTier = player=>`<span class="tier rarity-chip" data-rarity="${player.rarity}">${player.rarity}</span>`;
function clearTimer(){clearTimeout(timer);}
function startReveal(result,gesture=null){
  if(!result) return;
  clearTimer();
  const isBatch = result.cards.length>1;
  reveal = {
    ...result,gesture,direction:gesture?.direction||1,isBatch,premium:result.cards.map((card,index)=>['SSR','UR'].includes(card.player.rarity)?index:-1).filter(index=>index>=0),
    premiumIndex:0, phase:'begin'
  };
  if(reduceMotion()){
    finishReveal();
  } else if(isBatch){
    showBatch(false);
    timer=setTimeout(nextPremium,750);
  } else {
    playCard(result.cards[0]);
  }
}
function playCard(card){
  reveal.phase = 'playing';
  const player = card.player;
  const steps = timing[player.rarity];
  const [tear,slide,focus,flip,end] = steps;
  const pull = reveal.gesture?Math.min(105,tear):tear;
  const duration = [tear,slide-tear,focus-slide,flip-focus,end-flip,end];
  const timeNames = ['pull-time','tear-time','slide-time','focus-time','flip-time','show-time'];
  duration[0] = pull;
  const timeStyles = timeNames.map((name,index)=>'--'+name+':'+duration[index]+'ms').join(';');
  const delays = ['tear','slide','focus','flip'].map((name,index)=>'--'+name+'-at:'+steps[index]+'ms').join(';');
  const heading = reveal.isBatch?'十连重点揭晓 · 第 '+(reveal.premium[reveal.premiumIndex-1]+1)+' 张':reveal.sample?'特效预览':'开包揭晓';
  const gestureStyles = reveal.gesture?`;--start-x:${reveal.gesture.x}px;--start-y:${reveal.gesture.y}px;--start-angle:${reveal.gesture.angle}deg`:'';
  const wrapper = packGraphic(reveal.pack);
  bodySlot.innerHTML = `<section class="show scene" data-pack="${reveal.pack}" data-rarity="${player.rarity}" data-step="tension" style="${timeStyles};${delays};--direction:${reveal.direction}${gestureStyles}">
    <div class="scene-field" aria-hidden="true"></div><div class="scene-focus" aria-hidden="true"></div>
    <div class="scene-slice" aria-hidden="true"></div><div class="scene-impact" aria-hidden="true"></div>
    <header class="scene-head"><p class="section-tag">${heading}</p><h2 id="dialog-title">封口拉紧</h2></header>
    <div class="scene-stage" aria-hidden="true">
      <div class="tear-light"></div>
      <div class="scene-pack pack-split pack-base">${wrapper}</div>
      <div class="scene-pack pack-split pack-cap">${wrapper}</div>
      <div class="scene-card"><div class="scene-back"><span>${icons.ball}</span></div><div class="scene-front">${cardArt(player,false,{eager:true})}<span class="foil"></span></div></div>
      ${player.rarity==='SSR'?'<img class="burst-player'+(player.fictional?' illustrated':'')+'" src="'+escapeHTML(player.portrait)+'" alt="">':''}
    </div>
    <div class="scene-controls"><button class="secondary" type="button" data-action="skip">跳过动效</button></div>
  </section>`;
  showDialog('show');
  bodySlot.querySelector('[data-action=skip]').focus();
  const scene = bodySlot.querySelector('.scene');
  const started = performance.now();
  function advance(){
    const elapsed = performance.now()-started;
    const next = steps.findIndex(time=>time>elapsed);
    if(next===-1){
      if(reveal.isBatch) nextPremium();
      else finishReveal();
      return;
    }
    scene.dataset.step = stageSteps[next];
    scene.querySelector('h2').textContent = timingsLabel[next];
    timer = setTimeout(advance,Math.max(8,steps[next]-elapsed));
  }
  timer = setTimeout(advance,tear);
}
function nextPremium(){
  if(reveal.premiumIndex>=reveal.premium.length) finishReveal();
  else playCard(reveal.cards[reveal.premium[reveal.premiumIndex++]]);
}
function showBatch(finished){
  reveal.phase = finished?'finished':'quick';
  dialog.dataset.mode = 'batch';
  const quick = !finished && !reduceMotion();
  const tiles = reveal.cards.map(({player},index)=>{
    const mystery = !finished && reveal.premium.includes(index);
    if(mystery) return `<div class="batch-tile mystery" style="--slot:${index}"><span class="batch-mark">${icons.ball}</span><b>待揭晓</b></div>`;
    const tile = `${cardArt(player,false,{eager:true})}<span class="batch-name">${escapeHTML(player.name)}${player.fictional?'<small>虚构球员</small>':''}</span>`;
    return finished?`<button class="batch-tile" type="button" data-action="batch-detail" data-index="${index}">${tile}</button>`:`<div class="batch-tile" style="--slot:${index}">${tile}</div>`;
  });
  const xp = reveal.cards.reduce((sum,card)=>sum+(card.xp||0),0);
  const extra = reveal.levels?' · 升 '+reveal.levels+' 级，奖励 '+reveal.levels*GAME.levelPacks+' 包':'';
  const finalLine = reveal.sample?'样卡演示 · 库存、经验和图鉴保持原值':'10 张球员卡 · +'+xp+' XP'+extra+(reveal.guaranteed?' · SR 保底包 +'+reveal.guaranteed:'');
  const action = finished?'close':'skip';
  bodySlot.innerHTML = `<section class="dialog-pad batch-view${quick?' quick':''}"><p class="section-tag">${reveal.sample?'特效预览':'开包结果'}</p><h2 id="dialog-title">${finished?'十连结果':'十连快速揭晓'}</h2>
    <div class="batch-grid">${tiles.join('')}</div><p class="batch-note">${finished?finalLine:(reveal.premium.length?'即将重点揭晓 '+reveal.premium.length+' 张高稀有度卡':'正在整理结果')}</p>
    <div class="dialog-actions"><button class="secondary" type="button" data-action="${action}">${finished?'完成':'跳过动效'}</button></div></section>`;
  showDialog('batch');
  bodySlot.querySelector('[data-action='+action+']').focus();
}
function finishReveal(){
  clearTimer();
  if(!reveal) return;
  if(reveal.isBatch){
    showBatch(true);
    announce.textContent='十连结果已揭晓';
    return;
  }
  reveal.phase = 'finished';
  const {player,xp,isNew} = reveal.cards[0];
  const detail = reveal.sample?'样卡演示 · 库存、经验和图鉴保持原值':(isNew?'新卡入册':'重复卡')+' · +'+xp+' XP'+(reveal.levels?' · 升 '+reveal.levels+' 级，奖励 '+reveal.levels*GAME.levelPacks+' 包':'')+(reveal.guaranteed?' · SR 保底包 +'+reveal.guaranteed:'');
  bodySlot.innerHTML = `<section class="show finished-result" data-rarity="${player.rarity}">
    <header class="scene-head"><p class="section-tag">${reveal.sample?'特效预览':'开包结果'}</p><h2 id="dialog-title">${escapeHTML(player.name)}</h2></header>
    <div class="final-card">${cardArt(player,false,{eager:true})}</div><p class="result-gain">${showTier(player)} <span>${detail}</span></p>
    <div class="scene-controls"><button class="primary" type="button" data-action="result-detail">查看球员详情</button><button class="secondary" type="button" data-action="close">完成</button></div></section>`;
  showDialog('result');
  bodySlot.querySelector('[data-action=result-detail]').focus();
  announce.textContent=player.name+'，'+player.rarity+'，'+detail;
}


return {
  start:startReveal, finish:finishReveal,
  pick(index = 0) { return reveal ? {player:reveal.cards[index]?.player,sample:reveal.sample} : null; },
  get active() { return reveal !== null; },
  get animating() { return Boolean(reveal && reveal.phase !== 'finished'); },
  reset() { clearTimer(); reveal = null; }
};
}

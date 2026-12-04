import { icons, radar } from './art.js?v=4';
import { cardArt, escapeHTML, packWrapper, pad, readPlayers } from './cards.js?v=4';
import { claimLevelRewards, claimReward, changeFormation, experienceNeeded, GAME, openPacks, packPools, POSITIONS, power, probabilities, rewardStatus, TIERS } from './rules.js?v=4';
import { PACKS, PACKS_PER_BATCH, TIMED_REWARD } from './packs.js?v=4';
import { SAVE_KEY, readSave, transact } from './save.js?v=4';
import { lineupChoices, lineupDialog, renderPitch, setLineupCard } from './lineup.js?v=4';
import { createReveal } from './reveal.js?v=4';
import { sortCollection, sortOptions } from './album.js?v=4';
import { ageAt } from './profile.js?v=4';
import { renderTimedReward } from './timed-rewards.js?v=4';

const get = id => document.getElementById(id);
const actions = action => [...document.querySelectorAll('[data-action="'+action+'"]')];
const dialog = get('game-dialog');
const bodySlot = get('dialog-body');
const announce = get('announce');
const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
const packTrigger = document.querySelector('.pack-trigger');
const numberFormat = new Intl.NumberFormat('zh-CN',{maximumFractionDigits:8});
const routes = { opening:['opening','opening-odds'], collection:['collection'], lineup:['lineup'] };
let state, players, pools, focusedBeforeDialog, toastTimer, spotContext;
let pack = 'normal';
let rarityFilter = 'all';
let inventorySignature, timedResult, awardBatch, poolDate;
let busy = false;
let drag = null;
let suppressPackClick = false;

const reduceMotion = () => state.reduceMotion || systemMotion.matches;
const packEntries = Object.entries(PACKS);
const rewardCount = () => Object.values(state.pendingLevelRewards).reduce((sum,count)=>sum+count,0);
const hasCandidates = () => TIERS.some(tier=>pools[pack][tier].length);
const packGroups = [...new Set(packEntries.map(([,config])=>config.group))];

function updatePools(now) {
  const today=new Date(now);
  const date=today.toDateString();
  if (date===poolDate) return false;
  pools=packPools(players.values(),today);
  poolDate=date;
  return true;
}

function showDialog(mode='standard') {
  dialog.dataset.mode = mode;
  if (!dialog.open) {
    focusedBeforeDialog = document.activeElement;
    dialog.showModal();
  }
  bodySlot.scrollTop = 0;
  dialog.scrollTop = 0;
}
const reveal = createReveal({dialog,bodySlot,announce,icons,packWrapper,showDialog,reduceMotion});

function renderCollection() {
  const owned = [...players.values()].filter(card=>Object.hasOwn(state.owned,card.id));
  get('owned').textContent = pad(owned.length);
  get('total').textContent = '/ '+pad(players.size)+' 已收集';
  get('album-empty').hidden=Boolean(owned.length);
  get('album-toolbar').hidden=!owned.length;
  const field=get('sort-field').value;
  get('sort-direction-label').hidden=field==='position';
  const eligible=owned.filter(card=>rarityFilter==='all' || card.rarity===rarityFilter);
  const cards = sortCollection(eligible,field,get('sort-direction').value);
  get('card-grid').innerHTML = cards.map(card=>{
    const count = state.owned[card.id] || 0;
    const age=ageAt(card);
    const sortValue=field==='age'?' · '+(age===null?'年龄未知':age+' 岁'):
      field!=='rating' && field!=='position'?' · '+(card.attributes[field]??'未知'):'';
    return `<article class="collectible" data-rarity="${card.rarity}"><button type="button" data-player="${card.id}">
      ${cardArt(card)}<span class="card-caption"><b>${escapeHTML(card.name)}</b><small>${escapeHTML(card.country)} · ${POSITIONS[card.mainPosition]} · 持有 ${count} 张${sortValue}${card.enabled?'':' · 已停发'}</small></span>
    </button></article>`;
  }).join('') || (owned.length?'<p class="empty-list">此稀有度暂无已收藏卡牌。</p>':'');
}

function renderPackChoices() {
  const signature=packEntries.map(([id])=>state.inventory[id]).join(',');
  if (signature!==inventorySignature) {
    inventorySignature=signature;
    const entries=packGroups.map(group=>[group,packEntries.filter(([,config])=>config.group===group)
      .sort(([left],[right])=>Number(state.inventory[right]>0)-Number(state.inventory[left]>0))]);
    get('pack-inventory').innerHTML=entries.map(([group,list])=>`<section class="inventory-group" aria-label="${group}">
      <h3>${group}</h3><div>${list.map(([id,{name}])=>`<button type="button" data-pack="${id}"><span>${escapeHTML(name)}</span><strong>${state.inventory[id]}</strong></button>`).join('')}</div></section>`).join('');
    get('pack-picker').innerHTML=entries.map(([group,list])=>`<optgroup label="${group}">${list.map(([id,{name}])=>`<option value="${id}">${escapeHTML(name)} · ${state.inventory[id]} 包</option>`).join('')}</optgroup>`).join('');
  }
  get('pack-picker').value=pack;
  for (const row of get('pack-inventory').querySelectorAll('button')) row.setAttribute('aria-pressed',String(row.dataset.pack===pack));
}

function renderStatus(now=Date.now()) {
  for (const element of document.querySelectorAll('[data-level]')) element.textContent = pad(state.level);
  get('xp').textContent = state.xp+' / '+experienceNeeded(state.level)+' XP';
  get('xp-bar').max = experienceNeeded(state.level);
  get('xp-bar').value = state.xp;
  const {name,description} = PACKS[pack];
  packTrigger.setAttribute('aria-label','点击或横拖封口撕开'+name);
  const graphic = get('pack-graphic');
  if (graphic.dataset.pack !== pack) {
    const wrapper = packWrapper(icons,pack);
    graphic.innerHTML='<span class="pack-split pack-base">'+wrapper+'</span><span class="pack-split pack-cap">'+wrapper+'</span><span class="pack-seam"></span>';
    graphic.dataset.pack=pack;
  }
  renderPackChoices();
  const chances = probabilities(state.level,pack,pools[pack]);
  get('odds').innerHTML = TIERS.map(tier=>`<div data-rarity="${tier}"><dt>${tier}</dt><dd>${numberFormat.format(chances[tier])}%</dd></div>`).join('');
  get('odds-title').textContent = name+' · LV.'+pad(state.level);
  get('theme-detail').hidden = !description;
  const temporarilyPaused=description && (!PACKS[pack].enabled || !(pools[pack].N.length || pools[pack].R.length));
  get('theme-detail').textContent=description?description+(temporarilyPaused?' · 暂停发放':''):'';
  get('level-pending').textContent = '待领取卡包 × '+rewardCount();
  for (const button of actions('claim-level')) button.hidden = !rewardCount();
  actions('last-round')[0].hidden = !state.lastRound;
  get('recent-reward').hidden=!state.lastTimedReward;
  renderRewards(now);
}

function renderRewards(now=Date.now()) {
  const {batches,wait} = rewardStatus(state.rewardAnchor,now);
  const stock = state.inventory[pack];
  const drawable = hasCandidates();
  const seconds = Math.ceil(wait/1000);
  const countdown = pad(Math.floor(seconds/60))+':'+pad(seconds%60);
  get('clock').textContent = batches ? '可领取' : countdown;
  get('clock').classList.toggle('is-ready',Boolean(batches));
  get('reward-help').textContent = batches===TIMED_REWARD.limit
    ? '已攒满 '+TIMED_REWARD.limit+' 批 · 领取后重新计时'
    : batches ? '下一批 '+countdown : '每 '+TIMED_REWARD.interval/60000+' 分钟积攒 '+PACKS_PER_BATCH+' 包';
  get('claim').hidden = !batches;
  get('claim').disabled = busy;
  get('claim').textContent = '领取 '+batches*PACKS_PER_BATCH+' 包';
  for (const button of actions('claim-level')) button.disabled = busy;
  for (const button of actions('open')) button.disabled = busy || !drawable || stock < 1;
  for (const button of actions('batch')) button.disabled = busy || !drawable || stock < GAME.batchSize;
  actions('last-round')[0].disabled = busy;
  get('stock-hint').textContent = !drawable ? '暂无符合条件且启用的球员卡。' : stock===0
    ? pack==='normal' ? (batches?'库存已用完，请手动领包。':'库存已用完，下批 '+countdown)
      : '此卡包库存为 0。'
    : stock<GAME.batchSize ? '集满 '+GAME.batchSize+' 个同类卡包可十连。' : '十连消耗 '+GAME.batchSize+' 个'+PACKS[pack].name+'。';
}

function refresh() {
  renderStatus();
  renderCollection();
  renderPitch(state,players);
  document.documentElement.classList.toggle('reduce-motion',reduceMotion());
}
function navigate(scroll=false) {
  const requested = location.hash.slice(1);
  const active = Object.hasOwn(routes,requested) ? requested : 'opening';
  for (const section of document.querySelectorAll('.page')) section.hidden = !routes[active].includes(section.id);
  for (const link of document.querySelectorAll('.bottom-nav a')) {
    if (link.hash==='#'+active) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  if (scroll) window.scrollTo({top:0,behavior:'instant'});
}
function toast(message) {
  clearTimeout(toastTimer);
  get('toast').textContent = message;
  get('toast').hidden = false;
  toastTimer=setTimeout(()=>{get('toast').hidden=true;},4500);
}

async function update(mutation) {
  if (busy) return null;
  busy = true;
  renderRewards();
  try {
    const result = await transact(mutation);
    state = result.state;
    refresh();
    return result.value;
  } catch (error) {
    toast('存档无法写入。请检查浏览器存储设置后重试。');
    console.error(error);
    return null;
  } finally {
    busy = false;
    renderRewards();
  }
}

async function openSelected(count, gesture=null) {
  if (dialog.open || busy) return;
  const selected = pack;
  const result = await update(save=>openPacks(save,selected,count,pools));
  if (result) reveal.start({...result,pack:selected},gesture);
}

function progressDialog(focusMotion=false) {
  bodySlot.innerHTML = `<section class="dialog-pad"><h2 id="dialog-title">收藏者等级</h2><p>每升一级随机获得 1 个待领取卡包。</p>
    <div class="level-summary"><strong>LV.${pad(state.level)}</strong><span>${state.xp} / ${experienceNeeded(state.level)} XP</span></div>
    <progress aria-label="当前经验" max="${experienceNeeded(state.level)}" value="${state.xp}"></progress>
    <p class="level-pending">待领取卡包 × ${rewardCount()}</p>
    <button type="button" class="secondary" data-action="claim-level" ${rewardCount()?'':'hidden'}>领取升级奖励</button>
    <label class="motion-setting"><input type="checkbox" id="motion-setting" ${state.reduceMotion?'checked':''}>减少动态效果</label>
    <p class="setting-note">${systemMotion.matches?'系统已开启减少动态效果。':'减少动态效果时，卡牌仍会依序揭晓。'}</p></section>`;
  showDialog();
  if (focusMotion) get('motion-setting').focus();
}

function renderDetails(card,{onPitch=false}={}) {
  const count = state.owned[card.id] || 0;
  const age = ageAt(card);
  const other = card.otherPositions.filter(position=>position!==card.mainPosition).map(position=>POSITIONS[position]);
  const back = onPitch ? 'return-lineup' : reveal.active ? 'return-result' : null;
  bodySlot.innerHTML = `<div class="detail">${cardArt(card,false,{eager:true})}<div class="detail-copy">
    <p class="section-tag">${card.rarity} / NO. ${pad(card.number)}</p><h2 id="dialog-title">${escapeHTML(card.name)}</h2>
    ${card.latin?'<p class="roman">'+escapeHTML(card.latin)+'</p>':''}
    <p class="metadata">${escapeHTML(card.country)} · ${POSITIONS[card.mainPosition]} · ${age===null?'年龄未知':age+' 岁'}${card.fictional?' · 虚构球员':''} · 持有 ${count} 张${card.enabled?'':' · 已停发'}</p>
    ${other.length?'<p class="metadata">其他位置 '+other.join('、')+'</p>':''}
    ${onPitch?'<p class="power-detail">战力贡献 <strong>'+power(card)+'</strong></p>':''}
    <p class="bio">${escapeHTML(card.description)}</p>${radar(card.scores)}<p class="radar-note">六维游戏评分 / 满分 100</p>
    ${back?'<button type="button" class="text-button return-result" data-action="'+back+'">'+(onPitch?'返回阵容位置':'返回揭卡结果')+' '+icons.arrow+'</button>':''}
  </div></div>`;
  showDialog();
  dialog.querySelector('.dialog-close').focus();
}
function openLineup(spotId) {
  const selection = lineupChoices(state,spotId,players);
  if (!selection) return;
  spotContext = {id:spotId,formation:state.team.formation};
  bodySlot.innerHTML = lineupDialog(selection);
  showDialog();
  dialog.querySelector('.dialog-close').focus();
}
async function changeSpot(id) {
  if (!spotContext) return;
  const {id:spotId,formation} = spotContext;
  const result = await update(save=>setLineupCard(save,spotId,id,players,formation));
  if (result) {
    toast(result.name+(result.removed?'已撤下':'已上阵'));
    dialog.close();
  } else if (state.team.formation===formation) {
    openLineup(spotId);
  } else {
    dialog.close();
  }
}

function showLastRound() {
  if (!state.lastRound) return;
  const cards = state.lastRound.cards.map(entry=>{
    const player = players.get(entry.id);
    return {...entry,player:player?{...player,rarity:entry.rarity}:null};
  });
  reveal.start({...state.lastRound,cards},null,true);
}

async function collectLevelRewards() {
  const claimed = await update(claimLevelRewards);
  if (!claimed) return;
  const rows = Object.entries(claimed).map(([id,count])=>`<div><dt>${escapeHTML(PACKS[id].name)}</dt><dd>× ${count}</dd></div>`).join('');
  bodySlot.innerHTML = `<section class="dialog-pad"><h2 id="dialog-title">已领取升级奖励</h2><dl class="claim-list">${rows}</dl><button type="button" class="primary" data-action="close">完成</button></section>`;
  showDialog();
  bodySlot.querySelector('[data-action=close]').focus();
}

const commands = {
  open: () => openSelected(1),
  batch: () => openSelected(GAME.batchSize),
  'last-round': showLastRound,
  'claim-level': collectLevelRewards,
  skip: () => reveal.finish(),
  'result-detail': () => {
    const result = reveal.pick();
    if (result?.player) renderDetails(result.player);
  },
  'batch-detail': button => {
    const result = reveal.pick(Number(button.dataset.index));
    if (result?.player) renderDetails(result.player);
  },
  'return-result': () => reveal.finish(),
  'lineup-detail': button => renderDetails(players.get(button.dataset.id),{onPitch:true}),
  'return-lineup': () => spotContext && openLineup(spotContext.id),
  assign: button => changeSpot(button.dataset.id),
  remove: () => changeSpot(null),
  progress: () => progressDialog(),
  close: () => dialog.close(),
  claim: async () => {
    if (dialog.open) return;
    updatePools(Date.now());
    const result = await update(save=>claimReward(save,pools));
    if (result) showTimedReward(result,0);
  },
  'reward-next': () => timedResult && showTimedReward(timedResult,awardBatch+1),
  'reward-summary': () => (timedResult || state.lastTimedReward) && showTimedReward(timedResult || state.lastTimedReward,null)
};

function showTimedReward(reward,batchIndex) {
  timedResult=reward;
  awardBatch=batchIndex;
  bodySlot.innerHTML=renderTimedReward(reward,batchIndex,icons,!reduceMotion());
  showDialog('reward');
  bodySlot.querySelector('.scene-controls button').focus();
}

function bindControls() {
  document.addEventListener('click', async event=>{
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    const {action,player,spot,formation} = button.dataset;
    if (button===packTrigger && suppressPackClick && event.detail>0) {
      suppressPackClick=false;
      return;
    }
    if (action) {
      await commands[action]?.(button);
    } else if (button.dataset.pack) {
      pack=button.dataset.pack;
      renderStatus();
    } else if (player) {
      renderDetails(players.get(player));
    } else if (spot) {
      openLineup(spot);
    } else if (formation && formation!==state.team.formation) {
      const released = await update(save=>changeFormation(save,formation,players));
      if (released>0) toast(released+' 名球员已回到候选列表');
    }
  });
  document.addEventListener('change',async event=>{
    if (event.target.id==='rarity-filter') {
      rarityFilter=event.target.value;
      renderCollection();
    } else if (event.target.id==='sort-field' || event.target.id==='sort-direction') {
      renderCollection();
    } else if (event.target.id==='pack-picker') {
      pack=event.target.value;
      renderStatus();
    } else if (event.target.id==='motion-setting') {
      const checked=event.target.checked;
      await update(save=>{save.reduceMotion=checked;return checked;});
      progressDialog(true);
    }
  });
  dialog.addEventListener('close',()=>{
    if (dialog.open) return;
    reveal.reset();
    timedResult=null;
    const spot = spotContext?.id;
    spotContext=null;
    if (spot) document.querySelector('[data-spot="'+spot+'"]')?.focus();
    else if (focusedBeforeDialog?.isConnected && !focusedBeforeDialog.hidden && !focusedBeforeDialog.disabled) focusedBeforeDialog.focus();
    else if (!get('opening').hidden) get('pack-picker').focus();
  });
  dialog.addEventListener('cancel',event=>{
    if (!reveal.animating) return;
    event.preventDefault();
    reveal.finish();
  });
  dialog.addEventListener('click',event=>{
    if (event.target!==dialog || dialog.dataset.mode==='show') return;
    const bounds=dialog.getBoundingClientRect();
    if (event.clientX<bounds.left || event.clientX>bounds.right || event.clientY<bounds.top || event.clientY>bounds.bottom) dialog.close();
  });
  systemMotion.addEventListener('change',()=>{
    document.documentElement.classList.toggle('reduce-motion',reduceMotion());
    if (reduceMotion() && dialog.open && reveal.animating) reveal.simplify();
  });
  window.addEventListener('hashchange',()=>navigate(true));
  window.addEventListener('storage',event=>{
    if (event.key!==SAVE_KEY || busy) return;
    try {
      state=readSave();
      refresh();
    } catch (error) {
      toast('浏览器中的存档无法读取，请保留现有数据。');
      console.error(error);
    }
  });
  setInterval(()=>{
    const now=Date.now();
    if (updatePools(now)) refresh();
    else renderRewards(now);
  },500);
}

const dragOffsets = distance=>({
  x:Math.min(42,Math.max(-42,distance*.52)),
  y:-Math.min(15,Math.abs(distance)*.18),
  angle:Math.min(16,Math.max(-16,distance*.18))
});
function bindPackDrag() {
  packTrigger.addEventListener('pointerdown',event=>{
    if (event.button!==0 || packTrigger.disabled || drag) return;
    suppressPackClick=false;
    drag={id:event.pointerId,x:event.clientX,y:event.clientY};
    packTrigger.setPointerCapture(event.pointerId);
  });
  packTrigger.addEventListener('pointermove',event=>{
    if (drag?.id!==event.pointerId) return;
    const distance=event.clientX-drag.x;
    if (Math.abs(distance)<6 && !packTrigger.classList.contains('dragging')) return;
    const {x,y,angle}=dragOffsets(distance);
    packTrigger.classList.add('dragging');
    for (const [key,value] of Object.entries({'--drag-x':x+'px','--drag-lift':y+'px','--drag-angle':angle+'deg','--drag-energy':Math.min(.83,Math.abs(distance)/75)})) packTrigger.style.setProperty(key,value);
  });
  function endDrag(event) {
    if (drag?.id!==event.pointerId) return;
    const distance=event.clientX-drag.x;
    const vertical=event.clientY-drag.y;
    const release=event.type==='pointerup';
    suppressPackClick=release && Math.abs(distance)>=9;
    drag=null;
    packTrigger.classList.remove('dragging');
    for (const key of ['--drag-x','--drag-lift','--drag-angle','--drag-energy']) packTrigger.style.removeProperty(key);
    if (release && Math.abs(distance)>=42 && Math.abs(distance)>Math.abs(vertical)) {
      packTrigger.focus();
      openSelected(1,{...dragOffsets(distance),direction:Math.sign(distance)});
    }
  }
  for (const type of ['pointerup','pointercancel','lostpointercapture']) packTrigger.addEventListener(type,endDrag);
}

async function start() {
  try {
    const response=await fetch('./players.json',{cache:'no-cache'});
    if (!response.ok) throw new Error('无法读取 players.json。');
    players=readPlayers(await response.json());
    updatePools(Date.now());
    ({state}=await transact(save=>save.revision===0?true:null));
    for (const node of document.querySelectorAll('[data-icon]')) node.innerHTML=icons[node.dataset.icon];
    get('sort-field').innerHTML=sortOptions([...players.values()]).map(([field,label])=>`<option value="${field}">${label}</option>`).join('');
    refresh();
    navigate();
    bindControls();
    bindPackDrag();
    actions('progress')[0].disabled=false;
    get('setup-message').hidden=true;
  } catch (error) {
    get('setup-message').textContent=error instanceof SyntaxError?'players.json 或浏览器存档无法读取。':error.message;
    console.error(error);
  }
}
start();

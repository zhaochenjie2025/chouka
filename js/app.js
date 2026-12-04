import { icons, radar } from './art.js?v=11';
import { cardArt, escapeHTML, packSealLayers, packWrapper, pad, readPlayers } from './cards.js?v=11';
import { claimLevelRewards, claimReward, FORMATIONS, GAME, openPacks, packPools, pendingMilestones, POSITIONS, power, probabilities, rewardStatus, TIERS } from './rules.js?v=11';
import { LEVEL_MILESTONE, PACKS, PACKS_PER_BATCH, PROGRESSION, TIMED_REWARD } from './packs.js?v=11';
import { SAVE_KEY, readSave, transact } from './save.js?v=11';
import { lineupChoices, lineupDialog, renderPitch, setLineupCard } from './lineup.js?v=11';
import { createReveal } from './reveal.js?v=11';
import { REVEAL_STYLES } from './clues.js?v=11';
import { matchesSearch, searchTerm, sortCollection, sortOptions } from './album.js?v=11';
import { ageAt, clubLabel, footLabel, playerDimensions, weakFootLabel } from './profile.js?v=11';
import { renderTimedReward } from './timed-rewards.js?v=11';

const get = id => document.getElementById(id);
const actions = action => [...document.querySelectorAll('[data-action="'+action+'"]')];
const dialog = get('game-dialog');
const bodySlot = get('dialog-body');
const announce = get('announce');
const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
const packTrigger = document.querySelector('.pack-trigger');
const numberFormat = new Intl.NumberFormat('zh-CN',{maximumFractionDigits:8});
const urFormat = new Intl.NumberFormat('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:8});
const routes = { opening:['opening','opening-odds'], collection:['collection'], lineup:['lineup'] };
let state, players, pools, focusedBeforeDialog, toastTimer, spotContext;
let pack = 'normal';
let rarityFilter = 'all';
let albumView = 'owned';
let inventorySignature, timedResult, awardBatch, poolDate, previewStyle;
let busy = false;
let drag = null;
let suppressPackClick = false;

const reduceMotion = () => state.reduceMotion || systemMotion.matches;
const packEntries = Object.entries(PACKS);
const rewardCount = () => Object.values(state.pendingLevelRewards).reduce((sum,count)=>sum+count,0)+pendingMilestones(state).length;
const milestoneLabel = ({level,pack}) => 'Lv.'+level+' 里程碑 · '+PACKS[pack].name;
const milestoneRows = entries => entries.map(entry=>`<div><dt>${escapeHTML(milestoneLabel(entry))}</dt><dd>×1</dd></div>`).join('');
const hasCandidates = () => TIERS.some(tier=>pools[pack][tier].length);
const packGroups = [...new Set(packEntries.map(([,config])=>config.group))];
const effectOptions = Object.entries(REVEAL_STYLES).map(([id,name])=>`<option value="${id}">${name}</option>`).join('');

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
  dialog.setAttribute('aria-labelledby',bodySlot.querySelector('#scene-round-title')?'scene-round-title':'dialog-title');
  if (!dialog.open) {
    focusedBeforeDialog = document.activeElement;
    dialog.showModal();
  }
  bodySlot.scrollTop = 0;
  dialog.scrollTop = 0;
}
const reveal = createReveal({dialog,bodySlot,announce,icons,packWrapper,showDialog,reduceMotion});

function favoriteButton(card) {
  return `<button type="button" class="favorite-button" data-action="favorite" data-id="${card.id}" aria-label="收藏${escapeHTML(card.name)}" aria-pressed="${state.favorites.includes(card.id)}">${icons.star}</button>`;
}

async function toggleFavorite(button) {
  const id=button.dataset.id;
  const desired=button.getAttribute('aria-pressed')!=='true';
  const hadFocus=document.activeElement===button;
  const result=await update(save=>{
    if (!Object.hasOwn(save.owned,id) || !players.has(id) || save.favorites.includes(id)===desired) return null;
    save.favorites=desired?[...save.favorites,id]:save.favorites.filter(favorite=>favorite!==id);
    return true;
  });
  if (result && hadFocus && !button.isConnected) {
    (get('card-grid').querySelector('[data-action=favorite][data-id="'+id+'"]') || get('album-search')).focus({preventScroll:true});
  }
}

function renderCollection() {
  const owned = [...players.values()].filter(card=>Object.hasOwn(state.owned,card.id));
  const search=get('album-search').value;
  const term=searchTerm(search);
  const scope=albumView==='favorites'?owned.filter(card=>state.favorites.includes(card.id)):owned;
  const noCards=!owned.length && albumView==='owned' && !term && rarityFilter==='all';
  get('album-empty').hidden=!noCards;
  actions('clear-search')[0].hidden=!search;
  for (const button of document.querySelectorAll('[data-album-view]')) {
    button.setAttribute('aria-pressed',String(button.dataset.albumView===albumView));
  }
  const field=get('sort-field').value;
  get('sort-direction-label').hidden=field==='position';
  const eligible=scope.filter(card=>(rarityFilter==='all' || card.rarity===rarityFilter) && matchesSearch(card,term));
  const cards = sortCollection(eligible,field,get('sort-direction').value);
  const message=get('album-message');
  message.hidden=noCards || Boolean(cards.length);
  message.textContent=message.hidden?'':albumView==='favorites' && !scope.length?'暂无收藏':'未找到匹配的球员';
  get('card-grid').innerHTML = cards.map(card=>{
    const count = state.owned[card.id] || 0;
    const age=ageAt(card);
    const sortValue=field==='age'?' · '+(age===null?'年龄未知':age+' 岁'):
      field!=='rating' && field!=='position'?' · '+(card.attributes[field]??'未知'):'';
    return `<article class="collectible" data-rarity="${card.rarity}"><button type="button" data-player="${card.id}">
      ${cardArt(card)}<span class="card-caption"><b>${escapeHTML(card.name)}</b><small>${escapeHTML(card.country)} · ${POSITIONS[card.mainPosition]} · 持有 ${count} 张${sortValue}${card.enabled?'':' · 已停发'}</small></span>
    </button>${favoriteButton(card)}</article>`;
  }).join('');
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
  get('xp').textContent = state.xp+' / '+PROGRESSION.xpPerLevel+' XP';
  get('xp-bar').max = PROGRESSION.xpPerLevel;
  get('xp-bar').value = state.xp;
  const {name,description} = PACKS[pack];
  packTrigger.setAttribute('aria-label','点击或横拖卡包撕开'+name);
  get('reveal-style').value=state.revealStyle;
  const graphic = get('pack-graphic');
  if (graphic.dataset.pack !== pack) {
    const wrapper = packWrapper(icons,pack);
    graphic.innerHTML='<span class="pack-split pack-base">'+wrapper+'</span>'+packSealLayers(wrapper);
    graphic.dataset.pack=pack;
  }
  renderPackChoices();
  const chances = probabilities(state.level,pack,pools[pack]);
  get('odds').innerHTML = TIERS.map(tier=>`<div data-rarity="${tier}"><dt>${tier}</dt><dd>${(tier==='UR' && chances[tier]>0?urFormat:numberFormat).format(chances[tier])}%</dd></div>`).join('');
  get('odds-title').textContent = name+' · LV.'+pad(state.level);
  get('theme-detail').hidden = !description;
  const temporarilyPaused=description && (!PACKS[pack].enabled || !(pools[pack].N.length || pools[pack].R.length));
  get('theme-detail').textContent=description?description+(temporarilyPaused?' · 暂停发放':''):'';
  get('level-pending').textContent = '待领取卡包 × '+rewardCount();
  const milestoneLink=get('milestone-link');
  const milestones=pendingMilestones(state);
  milestoneLink.hidden=!milestones.length;
  milestoneLink.textContent=milestones.length===1?milestoneLabel(milestones[0])+' ×1':'里程碑待领取 × '+milestones.length;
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
  for (const button of bodySlot.querySelectorAll('[data-action=favorite]')) {
    button.setAttribute('aria-pressed',String(state.favorites.includes(button.dataset.id)));
  }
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
    const result = await transact(mutation,players,pools);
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
  const style=state.revealStyle;
  const result = await update(save=>openPacks(save,selected,count,pools));
  if (result) reveal.start({...result,pack:selected,style},gesture);
}

function showPreview() {
  previewStyle=previewStyle ?? state.revealStyle;
  bodySlot.innerHTML=`<section class="dialog-pad"><h2 id="dialog-title">预览特效</h2><div class="preview-panel">
    <label for="preview-style">演出版本</label><select id="preview-style">${effectOptions}</select>
    <div class="preview-buttons"><button type="button" class="secondary" data-action="preview-play" data-tier="SSR">播放 SSR</button><button type="button" class="primary" data-action="preview-play" data-tier="UR">播放 UR</button></div>
  </div></section>`;
  get('preview-style').value=previewStyle;
  showDialog();
  get('preview-style').focus();
}

function playPreview(button) {
  previewStyle=get('preview-style').value;
  const rarity=button.dataset.tier;
  const preferred=players.get(rarity==='SSR'?'mbappe':'messi');
  const player=preferred?.rarity===rarity?preferred:pools.normal[rarity][0];
  reveal.start({pack:'guaranteedSSR',cards:[{player}],style:previewStyle,sample:true});
}

function progressDialog(focusMotion=false) {
  const {interval,pack}=LEVEL_MILESTONE;
  const pending=milestoneRows(pendingMilestones(state));
  bodySlot.innerHTML = `<section class="dialog-pad"><h2 id="dialog-title">收藏者等级</h2><p>每升一级随机获得 1 个待领取卡包。每达到 ${interval} 的倍数等级，再获得 1 个待领取的${escapeHTML(PACKS[pack].name)}。</p>
    <div class="level-summary"><strong>LV.${pad(state.level)}</strong><span>${state.xp} / ${PROGRESSION.xpPerLevel} XP</span></div>
    <progress aria-label="当前经验" max="${PROGRESSION.xpPerLevel}" value="${state.xp}"></progress>
    <p class="level-pending">待领取卡包 × ${rewardCount()}</p>
    ${pending?'<dl class="claim-list">'+pending+'</dl>':''}
    <button type="button" class="secondary" data-action="claim-level" ${rewardCount()?'':'hidden'}>领取升级奖励</button>
    <label class="motion-setting"><input type="checkbox" id="motion-setting" ${state.reduceMotion?'checked':''}>减少动态效果</label>
    <p class="setting-note">${systemMotion.matches?'系统已开启减少动态效果。':'减少动态效果时，卡牌仍会依序揭晓。'}</p></section>`;
  showDialog();
  if (focusMotion) get('motion-setting').focus();
}

function cardStats(card,dimensions,incomplete) {
  const ratings=dimensions.map(({label,score})=>[label,score??'暂无数据']);
  const details=[
    ['身高（cm）',card.heightCm??'暂无数据'],['惯用脚',footLabel(card.preferredFoot)],
    ['非惯用脚使用频率',weakFootLabel(card.preferredFoot,card.weakFootFrequency)],
    ['非惯用脚准确度',weakFootLabel(card.preferredFoot,card.weakFootAccuracy)]
  ];
  const list=rows=>`<dl class="detail-stats">${rows.map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>`;
  return `<section class="card-stats"><h3>${card.mainPosition==='GK'?'门将六维':'球员六维'}</h3>${radar(dimensions)}
    <p class="radar-note">${incomplete?'评分资料不全 · 图中仅标出已知数值':'六维游戏评分 / 满分 100'}</p>
    ${list(ratings)}${card.mainPosition==='GK'?'<p class="metadata">开球衡量用脚发球的距离和落点控制。</p>':''}
    <h3>身体与用脚</h3>${list(details)}</section>`;
}

function renderDetails(card,{onPitch=false}={}) {
  const count = state.owned[card.id] || 0;
  const age = ageAt(card);
  const other = card.otherPositions.filter(position=>position!==card.mainPosition).map(position=>POSITIONS[position]);
  const back = onPitch ? 'return-lineup' : reveal.active ? 'return-result' : null;
  const dimensions=playerDimensions(card);
  const incomplete=dimensions.some(({score})=>score===null);
  const ageText=age===null?'年龄未知':(card.deceased?'享年 ':'')+age+' 岁';
  const portrait=card.portraitSource;
  const commons=portrait && /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/i.test(portrait.url);
  const license=commons && /^https?:\/\/(?:www\.)?creativecommons\.org\//i.test(portrait.licenseUrl)
    ? '<a href="'+escapeHTML(portrait.licenseUrl)+'" target="_blank" rel="noopener noreferrer">'+escapeHTML(portrait.license)+'</a>'
    : commons?escapeHTML(portrait.license):'';
  bodySlot.innerHTML = `<div class="detail">${cardArt(card,false,{eager:true})}<div class="detail-copy">
    <p class="section-tag">${card.rarity??'未分档'} / NO. ${pad(card.number)}</p><div class="detail-title"><h2 id="dialog-title">${escapeHTML(card.name)}</h2>${count && !reveal.preview?favoriteButton(card):''}</div>
    ${card.latin?'<p class="roman">'+escapeHTML(card.latin)+'</p>':''}
    <p class="metadata">${escapeHTML(clubLabel(card))}${card.league?' · '+escapeHTML(card.league):''}</p>
    ${card.deceased?'<p class="metadata deceased-note">已离世'+(card.deathDate?' · '+escapeHTML(card.deathDate):'')+'</p>':''}
    ${card.ratingBasis==='provisional'?'<p class="metadata">暂定游戏评分</p>':''}
    <p class="metadata">${escapeHTML(card.country)} · ${POSITIONS[card.mainPosition]} · ${ageText}${card.fictional?' · 虚构球员':''}${reveal.preview?'':' · 持有 '+count+' 张'}${card.enabled?'':' · 已停发'}</p>
    ${other.length?'<p class="metadata">其他位置 '+other.join('、')+'</p>':''}
    ${onPitch?'<p class="power-detail">战力贡献 <strong>'+power(card)+'</strong>'+(incomplete?' · 按已知评分计算':'')+'</p>':''}
    <p class="bio">${escapeHTML(card.description)}</p>${cardStats(card,dimensions,incomplete)}
    ${commons?'<p class="metadata portrait-credit"><a href="'+escapeHTML(portrait.url)+'" target="_blank" rel="noopener noreferrer">'+escapeHTML(portrait.author)+'</a> · '+license+' · 缩放显示</p>':''}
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
    return {...entry,player:player??null};
  });
  reveal.start({...state.lastRound,cards},null,true);
}

async function collectLevelRewards() {
  const claimed = await update(claimLevelRewards);
  if (!claimed) return;
  const rows = Object.entries(claimed.rewards).map(([id,count])=>`<div><dt>${escapeHTML(PACKS[id].name)}</dt><dd>× ${count}</dd></div>`).join('')+milestoneRows(claimed.milestones);
  bodySlot.innerHTML = `<section class="dialog-pad"><h2 id="dialog-title">已领取升级奖励</h2><dl class="claim-list">${rows}</dl><button type="button" class="primary" data-action="close">完成</button></section>`;
  showDialog();
  bodySlot.querySelector('[data-action=close]').focus();
}

const commands = {
  favorite:toggleFavorite,
  'clear-search':()=>{
    get('album-search').value='';
    renderCollection();
    get('album-search').focus();
  },
  open: () => openSelected(1),
  batch: () => openSelected(GAME.batchSize),
  preview: () => {previewStyle=state.revealStyle;showPreview();},
  'preview-play':playPreview,
  'return-preview':()=>{reveal.reset();showPreview();},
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
    } else if (button.dataset.albumView) {
      albumView=button.dataset.albumView;
      renderCollection();
    } else if (player) {
      renderDetails(players.get(player));
    } else if (spot) {
      openLineup(spot);
    } else if (Object.hasOwn(FORMATIONS,formation) && formation!==state.team.formation) {
      await update(save=>{save.team.formation=formation;return true;});
    }
  });
  get('album-search').addEventListener('input',renderCollection);
  document.addEventListener('change',async event=>{
    if (event.target.id==='rarity-filter') {
      rarityFilter=event.target.value;
      renderCollection();
    } else if (event.target.id==='sort-field' || event.target.id==='sort-direction') {
      renderCollection();
    } else if (event.target.id==='reveal-style') {
      const style=event.target.value;
      if (Object.hasOwn(REVEAL_STYLES,style)) await update(save=>{save.revealStyle=style;return true;});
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
    else if (!get('collection').hidden) get('album-search').focus();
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
      state=readSave(localStorage,players);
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

function bindPackDrag() {
  const graphic=get('pack-graphic');
  function clearTear(){
    graphic.style.removeProperty('--tear-length');
    graphic.style.removeProperty('--tear-lift');
    graphic.style.removeProperty('--tear-pressure');
    delete graphic.dataset.tearSide;
  }
  packTrigger.addEventListener('pointerdown',event=>{
    if (event.button!==0 || packTrigger.disabled || drag) return;
    suppressPackClick=false;
    const face=event.target.closest('.interactive-pack');
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,direction:0,face,
      threshold:Math.round(graphic.offsetWidth*.64)};
  });
  function move(event){
    if (drag?.id!==event.pointerId) return;
    const dx=event.clientX-drag.x;
    const dy=event.clientY-drag.y;
    if (Math.hypot(dx,dy)>=6) suppressPackClick=true;
    if (!drag.face) return;
    if (!drag.direction) {
      if (Math.abs(dy)>=8 && Math.abs(dy)>Math.abs(dx)) {drag.face=null;return;}
      if (Math.abs(dx)<6 || Math.abs(dx)<=Math.abs(dy)) return;
      drag.direction=Math.sign(dx);
      graphic.dataset.tearSide=drag.direction===1?'left':'right';
    }
    const fraction=Math.min(1,Math.max(0,dx*drag.direction/drag.threshold));
    const lift=fraction*14;
    graphic.style.setProperty('--tear-length',fraction*86+'%');
    graphic.style.setProperty('--tear-lift',lift+'px');
    graphic.style.setProperty('--tear-pressure',fraction);
    if (fraction<1) return;
    const gesture={direction:drag.direction,length:86,lift};
    drag=null;
    packTrigger.focus({preventScroll:true});
    openSelected(1,gesture).finally(clearTear);
  }
  function endDrag(event) {
    if (drag?.id!==event.pointerId) return;
    if (event.type==='pointerup') move(event);
    if (!drag) return;
    drag=null;
    clearTear();
  }
  window.addEventListener('pointermove',move);
  window.addEventListener('pointerup',endDrag);
  window.addEventListener('pointercancel',endDrag);
  window.addEventListener('blur',()=>{
    if (!drag) return;
    drag=null;
    clearTear();
  });
}

async function start() {
  try {
    const response=await fetch('./players.json',{cache:'no-cache'});
    if (!response.ok) throw new Error('无法读取 players.json。');
    players=readPlayers(await response.json());
    updatePools(Date.now());
    ({state}=await transact(()=>null,players,pools));
    for (const node of document.querySelectorAll('[data-icon]')) node.innerHTML=icons[node.dataset.icon];
    get('sort-field').innerHTML=sortOptions([...players.values()]).map(([field,label])=>`<option value="${field}">${label}</option>`).join('');
    get('reveal-style').innerHTML=effectOptions;
    get('formation-filters').innerHTML=Object.keys(FORMATIONS).map(formation=>`<button type="button" data-formation="${formation}">${formation}</button>`).join('');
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

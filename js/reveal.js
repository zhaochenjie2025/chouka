import { PACKS } from './packs.js?v=11';
import { cardArt, escapeHTML, packSealLayers } from './cards.js?v=11';
import { clueFor, DEFAULT_REVEAL_STYLE, REVEAL_STYLES } from './clues.js?v=11';

const timing = {
  N:[220,445,670,985,380,560], R:[240,480,725,1120,410,640],
  SR:[290,580,890,1540,590,850], SSR:[345,685,1045,1910,700,1040],
  UR:[410,815,1250,2440,850,1350]
};
const stageSteps = ['tension','tear','slide','focus','flip','hold'];
const rarityChip = rarity=>`<span class="tier rarity-chip" data-rarity="${rarity}">${rarity}</span>`;
const nameOf = card=>escapeHTML(card.player?.name || card.id);

export function createReveal({bodySlot,announce,icons,packWrapper,showDialog,reduceMotion}) {
  let round = null;
  let timer;

  function heading() {
    if (round.sample) return '特效预览 · '+REVEAL_STYLES[round.style];
    return round.cards.length>1 ? '第 '+(round.index+1)+' / '+round.cards.length+' 张' : PACKS[round.pack].name+' · 开包揭晓';
  }

  function scheduleNext(delay) {
    timer = setTimeout(()=>{
      if (round.index+1===round.cards.length) finish();
      else {
        round.index++;
        play();
      }
    },delay);
  }

  function openScene(){
    showDialog('show');
    bodySlot.querySelector('[data-action=skip]').focus({preventScroll:true});
  }

  function playSimple(card) {
    bodySlot.innerHTML = `<section class="show simple-scene" data-step="hold" data-rarity="${card.player.rarity}" data-reveal-style="${round.style}">
      <header class="scene-head"><p class="section-tag">${heading()}</p><h2 id="dialog-title">${nameOf(card)}</h2></header>
      <div class="final-card">${cardArt(card.player,false,{eager:true})}</div>
      <div class="scene-controls">${rarityChip(card.player.rarity)}<button class="secondary" type="button" data-action="skip">跳过演出</button></div>
    </section>`;
    openScene();
    announce.textContent=heading()+'，'+card.player.name+'，'+card.player.rarity;
    scheduleNext(round.cards.length===1 ? 530 : 630);
  }

  function playClues(card,phase='country') {
    const player=card.player;
    const final=phase==='card';
    const short=reduceMotion();
    const single=round.cards.length===1;
    const ur=player.rarity==='UR';
    const clue=final?null:clueFor(player,phase);
    const headingText=heading();
    const clueMarkup=clue?`<figure class="clue-identity">${clue.image?'<img src="'+escapeHTML(clue.image)+'" alt="">':''}
      <figcaption>${escapeHTML(clue.label)}</figcaption></figure>`:'';
    const resultMarkup=final?`<div class="clue-result">
      <div class="clue-card-frame">${cardArt(player,false,{eager:true})}</div>
      <h2 id="dialog-title">${nameOf(card)}</h2>${rarityChip(player.rarity)}
    </div>`:'';
    const skip='<button class="secondary" type="button" data-action="skip">跳过演出</button>';
    const done=round.sample?'<button class="secondary" type="button" data-action="return-preview">返回预览</button>':
      '<button class="secondary" type="button" data-action="close">完成</button>';
    const controls=final&&single?'<button class="primary" type="button" data-action="result-detail">查看球员详情</button>'+done:skip;
    bodySlot.innerHTML=`<section class="clue-scene" data-reveal-style="clues" data-rarity="${player.rarity}" data-clue="${phase}"${short?' data-quiet':''}>
      <header class="clue-header"><p class="section-tag" id="scene-round-title">${headingText}</p></header>
      <div class="clue-body">${clueMarkup}${resultMarkup}</div>
      <div class="scene-controls">${controls}</div>
    </section>`;
    const scene=bodySlot.querySelector('.clue-scene');
    scene.querySelector('.clue-identity img')?.addEventListener('error',event=>event.target.remove(),{once:true});
    if (final&&single) round.finished=true;
    showDialog(final&&single?'result':'show');
    scene.querySelector('.scene-controls button').focus({preventScroll:true});
    if (final) {
      announce.textContent=headingText+'，'+player.name+'，'+player.rarity;
      if (!single) scheduleNext(short?540:ur?1770:1280);
      return;
    }
    announce.textContent=clue.label;
    const hold=short?310:800;
    const fade=short?85:165;
    timer=setTimeout(()=>{
      scene.classList.add('clue-out');
      timer=setTimeout(()=>playClues(card,phase==='country'?'club':'card'),fade+(!short&&ur&&phase==='club'?260:0));
    },hold);
  }

  function play() {
    const card = round.cards[round.index];
    if (round.style==='clues' && ['SSR','UR'].includes(card.player.rarity)) {
      playClues(card);
      return;
    }
    if (reduceMotion()) {
      playSimple(card);
      return;
    }
    const player = card.player;
    const [tear,slide,focus,flip,turn,hold] = timing[player.rarity];
    const settle = flip+turn;
    const gesture = round.index===0 ? round.gesture : null;
    const times = {
      'pull-time':gesture?Math.min(150,tear):tear,
      'tear-time':slide-tear,'slide-time':focus-slide,'focus-time':flip-focus,
      'flip-time':turn,'show-time':settle+hold,'tear-at':tear,'slide-at':slide,'focus-at':focus,'flip-at':flip
    };
    const timeStyles = Object.entries(times).map(([key,value])=>'--'+key+':'+value+'ms').join(';');
    const gestureStyles=gesture?`;--start-length:${gesture.length}%;--tear-lift:${gesture.lift}px`:'';
    const direction=gesture?.direction||1;
    const pack = packWrapper(icons,round.pack);
    bodySlot.innerHTML = `<section class="show scene" data-rarity="${player.rarity}" data-step="tension" data-reveal-style="${round.style}" data-tear-side="${direction===1?'left':'right'}" style="${timeStyles};--direction:${direction}${gestureStyles}">
      <div class="scene-field" aria-hidden="true"></div><div class="scene-focus" aria-hidden="true"></div>
      <div class="scene-lights" aria-hidden="true"></div><div class="scene-impact" aria-hidden="true"></div>
      ${player.rarity==='UR'?'<img class="walkout-portrait" src="'+escapeHTML(player.portrait)+'" alt="">':''}
      <header class="scene-head"><p class="section-tag" id="scene-round-title">${heading()}</p><h2 id="dialog-title"></h2></header>
      <div class="scene-stage" aria-hidden="true">
        <div class="tear-light"></div><div class="scene-pack pack-split pack-base">${pack}</div><div class="scene-pack scene-seals">${packSealLayers(pack)}</div>
        <div class="scene-card"><div class="scene-back"><span>${icons.ball}</span></div><div class="scene-front">${cardArt(player,false,{eager:true})}<span class="foil"></span></div></div>
      </div>
      <div class="scene-controls"><button class="secondary" type="button" data-action="skip">跳过演出</button></div>
    </section>`;
    openScene();
    const scene = bodySlot.querySelector('.scene');
    const title = scene.querySelector('h2');
    const boundaries = [tear,slide,focus,flip,settle,settle+hold];
    const started = performance.now();
    function advance() {
      const elapsed = performance.now()-started;
      const next = boundaries.findIndex(time=>time>elapsed);
      if (next===-1) {
        scheduleNext(0);
        return;
      }
      scene.dataset.step = stageSteps[next];
      if (next===5) {
        title.textContent=player.name;
        announce.textContent=heading()+'，'+player.name+'，'+player.rarity;
      }
      timer=setTimeout(advance,Math.max(8,boundaries[next]-elapsed));
    }
    timer=setTimeout(advance,tear);
  }

  function start(result,gesture=null,summary=false) {
    if (!result) return;
    clearTimeout(timer);
    round = {...result,style:result.style??DEFAULT_REVEAL_STYLE,gesture,index:0,finished:false};
    if (summary) finish();
    else play();
  }

  function finish() {
    clearTimeout(timer);
    if (!round) return;
    round.finished = true;
    const pack = escapeHTML(PACKS[round.pack].name);
    const xp = round.cards.reduce((sum,card)=>sum+(card.xp??0),0);
    const rewardPacks=(round.levels||0)+(round.milestones?.length||0);
    const levels = round.levels ? ' · 升 '+round.levels+' 级，产生 '+rewardPacks+' 个待领卡包' : '';
    if (round.cards.length>1) {
      const tiles = round.cards.map((card,index)=>{
        const {player} = card;
        const art = player ? cardArt(player,false,{eager:true}) : rarityChip(card.rarity);
        const contents = `${art}<span class="batch-name"><small>第 ${index+1} 张</small>${nameOf(card)}${player?.fictional?'<small>虚构球员</small>':''}</span>`;
        return player ? `<button class="batch-tile" type="button" data-action="batch-detail" data-index="${index}">${contents}</button>` : `<div class="batch-tile missing-card">${contents}</div>`;
      });
      const added = round.cards.filter(card=>card.isNew).length;
      bodySlot.innerHTML = `<section class="dialog-pad batch-view"><p class="section-tag">${pack}</p><h2 id="dialog-title">十连结果</h2>
        <div class="batch-grid">${tiles.join('')}</div><p class="batch-note">${round.cards.length} 张球员卡 · ${added} 张新卡 · +${xp} XP${levels}</p>
        <div class="dialog-actions"><button class="secondary" type="button" data-action="close">完成</button></div></section>`;
      showDialog('batch');
      announce.textContent='十连结果已揭晓';
    } else {
      const card=round.cards[0];
      const rarity=card.player?.rarity || card.rarity;
      const details=card.player?'<button class="primary" type="button" data-action="result-detail">查看球员详情</button>':'';
      const art=card.player?cardArt(card.player,false,{eager:true}):'<p>该卡已从档案移除。</p>';
      const gain=round.sample?'特效预览':(card.isNew?'新卡入册':'重复卡')+' · +'+xp+' XP'+levels;
      bodySlot.innerHTML = `<section class="show finished-result" data-rarity="${rarity}">
        <header class="scene-head"><p class="section-tag">${round.sample?REVEAL_STYLES[round.style]:pack+' · 开包结果'}</p><h2 id="dialog-title">${nameOf(card)}</h2></header>
        <div class="final-card">${art}</div><p class="result-gain">${rarityChip(rarity)} <span>${gain}</span></p>
        <div class="scene-controls">${details}<button class="secondary" type="button" data-action="${round.sample?'return-preview':'close'}">${round.sample?'返回预览':'完成'}</button></div></section>`;
      showDialog('result');
      announce.textContent=(card.player?.name || card.id)+'，'+rarity+'，'+gain;
    }
    (bodySlot.querySelector('[data-action=result-detail]') || bodySlot.querySelector('[data-action=close]')).focus();
  }

  return {
    start,finish,
    simplify() {
      if (!round || round.finished) return;
      clearTimeout(timer);
      const phase=bodySlot.querySelector('[data-clue]')?.dataset.clue;
      if (phase) playClues(round.cards[round.index],phase);
      else play();
    },
    pick(index=0) { return round?.cards[index]; },
    get active() { return round!==null; },
    get animating() { return Boolean(round && !round.finished); },
    get preview() { return round?.sample===true; },
    reset() { clearTimeout(timer); round=null; }
  };
}

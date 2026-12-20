'use strict';

window.createPaiGow = function(wallet) {
  const {tiles,deal,splits,recommend,settle}=window.PaiGow;
  const table=document.querySelector('#paigow');
  const lobby=table.closest('.lobby');
  const exit=document.querySelector('#leave-table');
  const audio=window.lobbySound;
  const $=selector=>table.querySelector(selector);
  const key='slots.paigow.v1';
  const stakes=[10,50,100,500,1000];
  const fmt=n=>n.toLocaleString('zh-CN');
  let stake=100, round=null, picked=null;
  try {
    const saved=JSON.parse(localStorage.getItem(key));
    if(saved&&stakes.includes(saved.stake)&&[0,1,2].includes(saved.split)&&
      Array.isArray(saved.ids)&&saved.ids.length===8&&new Set(saved.ids).size===8&&
      saved.ids.every(i=>Number.isInteger(i)&&tiles[i])){
      stake=saved.stake;
      round={ids:saved.ids,split:saved.split};
    }
  } catch {}

  const wing='<svg aria-hidden="true"><use href="#wing"/></svg>';
  table.innerHTML=`
    <div class="pg-host"></div>
    <div class="pg-title">${wing}大牌九${wing}</div>
    <div class="pg-felt">
      <div class="pg-bank"></div>
      <div class="pg-status" role="status"></div>
      <div class="pg-player"></div>
      <div class="pg-actions"></div>
    </div>
    <button class="pg-help">玩法 · 牌谱</button>
    <dialog class="pg-rules" aria-label="牌九规则与牌谱"></dialog>`;
  const rules=$('.pg-rules');
  const faces=[[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]];
  function tile(id,interactive=false){
    if(id===null)return '<span class="pg-tile pg-back" aria-label="暗牌"><i>九</i></span>';
    const {pips,name}=tiles[id];
    const sides=pips.map((n,side)=>`<svg viewBox="0 0 36 36" aria-hidden="true">${faces[n].map((p,i)=>{
      const red=n===1||n===4||(pips[0]===6&&side===0&&i%2===0);
      return `<circle cx="${7+p%3*11}" cy="${7+Math.floor(p/3)*11}" r="${n===1?6:4.2}" fill="${red?'#ff5245':'#fff3da'}"/>`;
    }).join('')}</svg>`).join('');
    const label=name+'牌 '+pips.join('、');
    return interactive
      ?`<button class="pg-tile" data-tile="${id}" aria-pressed="${picked===id}" aria-label="${label}">${sides}</button>`
      :`<span class="pg-tile" aria-label="${label}">${sides}</span>`;
  }
  rules.innerHTML=`<div class="panel"><h3>大牌九 · 玩法</h3>
    <p>一副 32 张，庄闲各取四张。任选两张配成一墩，剩下两张为另一墩。系统将较弱的一墩放在前面。点「换配法」可轮看三种组合，「推荐」按两墩的综合牌力配牌。</p>
    <p>前墩对前墩，后墩对后墩。两墩都赢净赚一倍，各赢一墩退注，两墩都输扣下注额。庄家固定，不抽水。离桌保留未开牌的对局。</p>
    <h3>牌力从高到低</h3>
    <p>对子 ＞ 天王、地王 ＞ 天杠、地杠 ＞ 9 至 0 点。天牌或地牌配九为王，配八为杠。普通牌的总点数只取个位。至尊拆开时，每张可算 3 或 6，取较高结果。</p>
    <p>同点比最大单牌，仍同大或同为 0 点则庄胜。单牌按下表排序，至尊拆开后最小。</p>
    <div class="pg-guide">${tiles.map(({name},i)=>i%2?'':`<div>${tile(i)}${tile(i+1)}<small>${i===0?'至尊宝':'双'+name}</small></div>`).join('')}</div>
    <form method="dialog"><button class="return">知道了</button></form></div>`;
  rules.onclick=e=>{if(e.target===rules)rules.close();};
  function save(){
    try {
      if(round&&round.net===undefined)localStorage.setItem(key,JSON.stringify({stake,ids:round.ids,split:round.split}));
      else localStorage.removeItem(key);
    } catch {}
  }
  function row(title,hands,interactive=false,wins=null){
    return `<b class="pg-seat">${title}</b>`+[0,1].map(i=>{
      const h=hands?.[i];
      const result=wins?`<em class="${wins[i]?'won':'lost'}">${wins[i]?'胜':'负'}</em>`:'';
      return `<div class="pg-pair"><div>${(h?.tiles||[null,null]).map(id=>tile(id,interactive)).join('')}</div>
        <span>${i?'后墩':'前墩'}${h?' · '+h.label:''}${result}</span></div>`;
    }).join('');
  }
  const action=(id,label,style='')=>`<button class="pk-action ${style}" data-pg="${id}">${label}</button>`;
  function render(){
    const bank=$('.pg-bank'), player=$('.pg-player'), status=$('.pg-status'), actions=$('.pg-actions');
    const done=round?.net!==undefined;
    table.dataset.phase=!round?'bet':done?'done':'split';
    const enough=wallet.balance>=stake;
    const play=enough?action('deal',(done?'再来一局':'下注发牌')+' · '+fmt(stake)):action('topup','余额不足 · 去充值');
    if(!round){
      bank.innerHTML=row('庄家');
      status.textContent='四张分两墩　两墩皆胜赢一倍';
      player.innerHTML=`<div class="pg-betting"><span>请选择筹码</span><div class="pk-chips">${stakes.map(n=>
        `<button data-stake="${n}" aria-pressed="${stake===n}">${n}</button>`).join('')}</div></div>`;
      actions.innerHTML=play;
      return;
    }
    const hands=splits(round.ids)[round.split];
    const wins=done?hands.map((h,i)=>h.rank>round.bank[i].rank):null;
    bank.innerHTML=row('庄家',round.bank);
    player.innerHTML=row('你',hands,!done,wins);
    if(done){
      const net=round.net;
      const title=net>0?'双胜':net<0?'双负':'和局';
      status.innerHTML=`<b>${title}</b><span class="pg-profit">${net?(net>0?'+':'')+fmt(net)+' 金币':'退回 '+fmt(stake)+' 金币'}</span>`;
      actions.innerHTML=action('reset','调整下注','dark')+play;
    }else{
      status.textContent='下注 '+fmt(stake)+'　·　'+(picked!==null?'再选一张配成一墩':'点两张配牌，或使用推荐');
      actions.innerHTML=action('cycle','换配法','dark')+action('hint','推荐','dark')+action('open','开牌比点');
    }
  }
  function animate(selector,reveal=false){
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    table.querySelectorAll(selector).forEach((el,i)=>el.animate([
      {transform:reveal?'rotateY(90deg)':'translate(-70%, -45%) rotate(-12deg)',opacity:0},
      {transform:'none',opacity:1}
    ],{duration:260,delay:i*70,fill:'backwards',easing:'ease-out'}));
  }
  function start(){
    wallet.finishCollection();
    if(!wallet.changeCoins(-stake))return render();
    round={ids:deal(),split:0};
    picked=null;
    save();
    render();
    audio.play('shuffle');
    animate('.pg-felt .pg-tile');
  }
  function reveal(){
    const options=splits(round.ids.slice(4));
    round.bank=options[recommend(options)];
    round.net=stake*settle(splits(round.ids)[round.split],round.bank);
    picked=null;
    save();
    if(round.net>=0)wallet.changeCoins(stake+round.net);
    render();
    animate('.pg-bank .pg-tile',true);
    audio.play(round.net>0?'coinGain':round.net<0?'loss':'flip');
    if(round.net>0)wallet.collect(round.net,$('.pg-profit'));
  }
  table.addEventListener('click',e=>{
    const btn=e.target.closest('button');
    if(!btn||rules.contains(btn))return;
    const {pg,stake:amount,tile:id}=btn.dataset;
    if(btn.matches('.pg-help'))return rules.showModal();
    if(pg==='topup')return document.querySelector('.balance').click();
    if(pg==='deal'&&(!round||round.net!==undefined))return start();
    if(pg==='reset'){
      wallet.finishCollection();
      round=null;
    }else if(!round&&amount)stake=Number(amount);
    else if(round&&round.net===undefined){
      const options=splits(round.ids);
      if(pg==='open')return reveal();
      if(pg==='cycle')round.split=(round.split+1)%3;
      else if(pg==='hint')round.split=recommend(options);
      else if(id!==undefined){
        const n=Number(id);
        if(picked===null){
          picked=n;
          btn.setAttribute('aria-pressed','true');
          $('.pg-status').textContent='再选一张配成一墩';
          audio.play('select');
          return;
        }
        if(picked!==n)round.split=options.findIndex(pair=>pair.some(h=>h.tiles.includes(n)&&h.tiles.includes(picked)));
      }
      picked=null;
      save();
    }
    render();
    audio.play('toggle');
    if(pg==='hint')$('.pg-status').textContent='已按两墩综合牌力推荐　·　下注 '+fmt(stake);
  });
  function close(){
    wallet.finishCollection();
    picked=null;
    if(round?.net!==undefined)round=null;
    table.hidden=exit.hidden=true;
    lobby.classList.remove('playing','pg-on');
    document.querySelector('[data-game=paigow]').focus({preventScroll:true});
    audio.play('close');
  }
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!table.hidden&&!document.querySelector('dialog[open]'))close();
  });
  return {
    open(){
      exit.onclick=close;
      table.hidden=exit.hidden=false;
      lobby.classList.add('playing','pg-on');
      render();
      exit.focus({preventScroll:true});
    },
    refresh(){if(!table.hidden)render();}
  };
};

'use strict';

window.createDice = function (wallet) {
  const root=document.querySelector('#dice');
  const lobby=root.closest('.lobby');
  const back=document.querySelector('#leave-table');
  const rules=document.querySelector('#dice-rules');
  const engine=window.DiceEngine;
  const sound=window.lobbySound;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const stakes=[10,50,100,500,1000];
  const bets={small:'小',big:'大',triple:'围骰',odd:'单',even:'双'};
  const betTips={small:'4–10 点',big:'11–17 点',triple:'三枚同点',odd:'总和奇数',even:'总和偶数'};
  const fmt=n=>n.toLocaleString('zh-CN');
  const key='slots.dice.v2';
  const {rounds,yachtTarget,multipliers,yachtBet}=engine;
  const $=selector=>root.querySelector(selector);
  const blankCup=()=>({phase:'bet',choice:'big',stake:100,values:[1,2,3]});
  const blankYacht=()=>({multiplier:1,sheet:{},rolls:0,values:[1,2,3,4,5],held:Array(5).fill(false)});
  let cup=blankCup(), yacht=blankYacht(), best=0, selected=null;
  let mode='menu', model, frame, motion='', progress=1;
  const valid=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(x=>Number.isInteger(x)&&x>=1&&x<=6);
  try {
    // Keep pending wagers, but start separate records for the shorter game.
    const saved=JSON.parse(localStorage.getItem(key))??{cup:JSON.parse(localStorage.getItem('slots.dice.v1'))?.cup};
    if (saved) {
      const {cup:c,yacht:y}=saved;
      if (c&&stakes.includes(c.stake)&&Object.hasOwn(bets,c.choice)) {
        if(c.phase==='covered'&&valid(c.values,c.extra?4:3)) cup=c;
        if(c.phase==='bet'&&(c.extra||c.six)) cup={...blankCup(),choice:c.choice,stake:c.stake,extra:!!c.extra,six:!!c.six};
      }
      if (y&&valid(y.values,5)&&Array.isArray(y.held)&&y.held.length===5&&y.held.every(h=>typeof h==='boolean')&&
        [0,1,2,3].includes(y.rolls)&&y.sheet&&Object.entries(y.sheet).every(([k,n])=>engine.categories.some(a=>a.id===k)&&Number.isInteger(n)&&n>=0&&n<=50)) yacht=y;
      if(Number.isInteger(saved.best)&&saved.best>0) best=saved.best;
    }
  } catch {}
  const ongoingCup=()=>cup.phase==='covered'||(cup.phase==='bet'&&(cup.extra||cup.six));
  const ongoingYacht=()=>!engine.totals(yacht.sheet).over && (yacht.rolls || Object.keys(yacht.sheet).length);
  function save(){
    try {
      localStorage.setItem(key,JSON.stringify({
        cup:ongoingCup()?cup:undefined,
        yacht:ongoingYacht()?yacht:undefined,
        best
      }));
    } catch {}
  }
  const wing='<svg aria-hidden="true"><use href="#wing"/></svg>';
  const star='<svg aria-hidden="true"><use href="#fan"/></svg>';
  const miniCup=`<svg viewBox="0 0 104 102" aria-hidden="true">
    <g fill="#711522" stroke="#ffdc8a" stroke-width="3">
      <ellipse cx="52" cy="83" rx="46" ry="11"/>
      <path d="M17 77 29 26h46l12 51q-30 14-70 0Z"/>
      <ellipse cx="52" cy="26" rx="23" ry="6"/><ellipse cx="52" cy="19" rx="9" ry="4"/>
      <path d="M21 69q30 11 62 0M28 34q24 7 48 0" fill="none"/>
      <path d="m52 8 6 7-6 5-6-5Zm0 35 10 12-10 11-10-11Z" fill="#ffdb7d"/>
    </g></svg>`;
  const boat=`<svg viewBox="0 0 104 102" aria-hidden="true">
    <g fill="#ffdf90"><path d="M50 7v56H14Q41 39 50 7Zm6 6v50h30Q62 46 56 13Z"/>
    <path d="M5 68h94L84 82H20Z"/></g>
    <path d="M9 91q9-7 18 0t18 0t18 0t18 0q8-6 15 0" fill="none" stroke="#ffdf90" stroke-width="4"/></svg>`;
  root.innerHTML=`
    <div class="dc-welcome">
      <div class="dc-host"></div>
      <div class="dc-host-label">${wing}主持人　沈青禾${wing}</div>
      <div class="dc-invitation">
        <div class="dc-title">${wing} 骰子厅 ${wing}</div>
        <div class="dc-bubble">来得正好！今晚想玩哪一种？</div>
        <button class="dc-mode" data-mode="cup">${miniCup}<span><b>经典骰宝</b><small></small></span><i>›</i></button>
        <button class="dc-mode" data-mode="yacht">${boat}<span><b>快艇骰子</b><small></small></span><i>›</i></button>
      </div>
    </div>
    <div class="dc-table" hidden>
      <div class="dc-dealer" aria-hidden="true"></div>
      <div class="dc-nav"><button data-do="menu">‹ 换玩法</button><button data-do="rules">玩法规则</button></div>
      <div class="dc-play">
        <div class="dc-heading"></div>
        <div class="dc-stage">
          <div class="dc-rack" aria-hidden="true">${"<i></i>".repeat(5)}</div><div class="dc-model"></div>
          <button class="dc-lift" data-do="lift" aria-label="点击骰盅开盅" hidden></button>
          <div class="dc-holds"></div>
        </div>
        <div class="dc-info" role="status"></div>
        <div class="dc-controls"></div>
      </div>
      <div class="dc-score"></div>
    </div>`;
  const stage=$('.dc-model');
  const controls=$('.dc-controls');
  const status=$('.dc-info');
  const sheet=$('.dc-score');
  const holds=$('.dc-holds');
  const skills=window.createCupSkills(root,wallet,()=>cup,()=>{save();paint();});
  function title(text) { return wing+'<b>'+text+'</b>'+wing; }
  function action(id,text,disabled=false) {
    return `<button class="dc-action" data-do="${id}" ${disabled?'disabled':''}>${text}</button>`;
  }
  function chooseMode(next) {
    skills.hide();
    cancelAnimationFrame(frame);
    motion=''; progress=1;
    wallet.finishCollection();
    mode=next;
    root.dataset.mode=mode;
    $('.dc-welcome').hidden=next!=='menu';
    $('.dc-table').hidden=next==='menu';
    if(next==='menu') {
      if(!ongoingCup()) cup=blankCup();
      if(!ongoingYacht()) yacht=blankYacht();
      $('[data-mode=cup] small').textContent=cup.phase==='covered'?'继续上局 · 等你开盅':'猜大小、单双，押围骰';
      const {filled}=engine.totals(yacht.sheet);
      $('[data-mode=yacht] small').textContent=filled<rounds&&(filled||yacht.rolls)?'继续挑战 · 第 '+(filled+1)+' 轮':`两轮冲 ${yachtTarget} 分 · 可选倍率`;
      return;
    }
    if (model===undefined) {
      try { model=window.createDiceModel(stage); } catch { model=null; }
      if(!model) stage.classList.add('dc-fallback');
    }
    selected=null;
    $('.dc-heading').innerHTML=title(next==='cup'?'经典骰宝':'快艇骰子');
    if(next==='cup')skills.say('welcome');
    paint();
  }
  let previous,previousValues;
  const places=()=>window.yachtPlaces(yacht.values,yacht.held,yacht.rolls===3);
  function draw() {
    if(root.hidden||mode==='menu')return;
    const open=mode==='cup'&&cup.phase==='done';
    const values=mode==='cup'?cup.values:yacht.values;
    const excluded=mode==='cup'?(cup.result?.excluded??-1):-1;
    if(model) return model.paint({values,excluded,held:mode==='yacht'?yacht.held:[],motion,t:progress,open,rolls:yacht.rolls,previous,previousValues,places:mode==="yacht"?places():null});
    if(mode==='yacht'){
      delete stage.dataset.state;
      stage.style.transform="";
      stage.innerHTML=places().map(({x,z},i)=>{
        const p=motion==='roll'&&!yacht.held[i]?1-progress:0;
        return '<b style="left:'+(50+12.5*x+p*(24-12.5*x))+'%;top:'+(50+z*100/7+Math.sin(p*10+i)*16*p)+'%;rotate:'+p*720+'deg">'+'⚀⚁⚂⚃⚄⚅'[values[i]-1]+'</b>';
      }).join('');
      return;
    }
    // Software fallback for browsers where WebGL is unavailable.
    const covered=mode==='cup'&&!open&&(motion!=='lift'||progress<.64);
    const state=covered?'cup':values.join('')+':'+excluded;
    if(stage.dataset.state!==state){
      stage.dataset.state=state;
      stage.innerHTML=covered?miniCup:values.map((n,i)=>'<b class="'+(i===excluded?'dc-omitted':'')+'">'+'⚀⚁⚂⚃⚄⚅'[n-1]+'</b>').join('');
    }
    stage.style.transform=motion==='shake'?'translateX('+Math.sin(progress*22)*5+'%)':
      motion==='lift'&&covered?'translateY('+(-progress*115)+'%)':motion==='roll'?'translateY('+(-Math.abs(Math.sin(progress*10))*12)+'%)':'';
  }
  new ResizeObserver(draw).observe(stage);
  function animate(name,length,finish) {
    motion=name;progress=0;
    paint();
    const start=performance.now();
    function step(now){
      progress=reduced.matches?1:Math.min(1,Math.max(0,(now-start)/length));
      if(progress<1){draw();frame=requestAnimationFrame(step);return;}
      motion='';
      finish();
      paint();
      if(name==='lift'){
        const result=cup.result;
        skills.say(result.won?'win':'loss');
        sound.play(result.won?'coinGain':'loss');
        if(result.won)wallet.collect(result.net,$('.dc-profit'));
      }
    }
    frame=requestAnimationFrame(step);
  }
  function paint() {
    root.dataset.motion=motion;
    const classic=mode==='cup';
    holds.hidden=sheet.hidden=classic;
    $('.dc-lift').hidden=!classic||!!motion||cup.phase!=='covered';
    if(classic) paintCup();
    else paintYacht();
    draw();
  }
  function paintCup() {
    const {choice,stake,phase,values}=cup;
    const mark=bets[choice]+' · '+fmt(stake)+' 金币';
    root.dataset.cup=phase;
    skills.render(motion);
    if(motion){
      status.textContent={shake:'摇盅中…',lift:'开盅！',down:'准备下一局…'}[motion];
      controls.innerHTML='<div class="dc-ticket">已选　'+mark+'</div>';
    } else if (phase==='bet') {
      status.textContent=skills.active()||'请选择押注区域和筹码';
      controls.innerHTML=`<div class="dc-bets">${Object.entries(bets).map(([id,label])=>
        `<button data-bet="${id}" aria-pressed="${choice===id}"><b>${label}</b><span><span>${betTips[id]}</span><small>${id==='triple'?'1 赔 24':'1 赔 1'}</small></span></button>`).join('')}</div>
        <div class="dc-wager"><div class="dc-chips">${stakes.map((n,i)=>`<button data-chip="${n}" style="--chip:${['#316fa0','#06876c','#b83232','#73418b','#26253b'][i]}" aria-pressed="${n===stake}">${n}</button>`).join('')}</div>
        ${wallet.balance>=stake?action('shake','下注 '+fmt(stake)+' · 摇盅'):action('topup','余额不足 · 去充值')}</div>`;
    } else if (phase==='covered') {
      status.innerHTML='<span class="dc-ticket">已押　'+mark+'</span>';
      controls.innerHTML=action('lift','点击开盅')+'<small>'+(cup.changed?'已改点':cup.sight?'已透视 · 可改一枚':'开盅前可用特异功能')+'</small>';
    } else {
      const r=cup.result;
      const counted=values.filter((_,i)=>i!==r.excluded);
      const resultLabel=r.outcome==='triple'?'围骰':bets[r.outcome]+(r.sum%2?'单':'双');
      status.innerHTML=`<span>${counted.join(' + ')} = ${r.sum} 点　${resultLabel}</span><strong class="dc-profit ${r.won?'':'loss'}">${r.won?'+':''}${fmt(r.net)} 金币</strong>`;
      const omitted=values.length===4?' · '+values[r.excluded]+' 点未计入':'';
      controls.innerHTML='<div class="dc-ticket">本局押'+mark+omitted+'</div>'+action('again','再来一局');
    }
  }
  function shake() {
    if(cup.phase!=='bet'||!wallet.changeCoins(-cup.stake))return;
    skills.say();
    cup.values=engine.rollCup(cup.extra,cup.six);
    cup.phase='covered';
    save();
    sound.play('diceShake');
    animate('shake',1230,()=>sound.play('cupDown'));
  }
  function lift(){
    if(cup.phase!=='covered')return;
    cup.result=engine.sicbo(cup.values,cup.choice,cup.stake);
    sound.play('cupLift');
    animate('lift',1120,()=>{
      const {payout}=cup.result;
      cup.phase='done';
      if(payout)wallet.changeCoins(payout);
      save();
    });
  }

  function paintYacht(){
    const {values,rolls,held,sheet:record}=yacht;
    const {over,filled,total}=engine.totals(record);
    // Older saved games have no multiplier and finish without a wager.
    const {multiplier}=yacht;
    const {stake,net}=yachtBet(multiplier,total);
    const canPick=!!rolls&&!over&&!motion;
    const canHold=canPick&&rolls<3;
    const preview=canPick?engine.scores(values):{};
    const choice=engine.categories.find(c=>c.id===selected);
    const hints={
      choice:'五骰求和', four:'≥4 同加总', house:canPick&&preview.yacht?'五同求和':'3+2 求和',
      smallStraight:'连 4 得 15', largeStraight:'连 5 得 30', yacht:'全同得 50'
    };
    const row=(c,i)=>{
      const used=Object.hasOwn(record,c.id);
      const points=used?record[c.id]:preview[c.id];
      const hint=used?'本局已用':i<6?(canPick&&!used?`${i+1} × ${points/(i+1)} 颗`:'同点求和'):hints[c.id];
      const state=used?'已记':canPick?'可得':'';
      return `<button data-line="${c.id}" class="${used?'dc-used':points?'dc-possible':''}" title="${c.description}"
        aria-label="${c.label}，${c.description}${state?'，'+state+points+' 分':''}"
        aria-pressed="${selected===c.id}" ${used||!canPick?'disabled':''}>
        <span>${i<6?'<i>'+'⚀⚁⚂⚃⚄⚅'[i]+'</i>':''}${c.label}</span><small>${hint}</small><b>${points??'—'}</b></button>`;
    };
    const rows=engine.categories.map(row);
    const tip=over?'全部记分完成':choice?`${choice.label} · 待记入 ${preview[selected]} 分`:
      canPick?(rolls===3||held.every(Boolean)?'请点选一栏记分':'点选一栏记分，也可继续掷骰'):'掷骰后查看可得分';
    sheet.innerHTML=`<div class="dc-total"><b>${stake?`目标 ${yachtTarget} 分`:"计分表"}</b><small>已记 ${filled} / ${rounds}</small><span>总分 <strong>${total}</strong></span></div>
      <div class="dc-lines"><div><strong>点数区</strong>${rows.slice(0,6).join('')}</div><div><strong>组合区</strong>${rows.slice(6).join('')}</div></div>
      <div class="dc-summary">${canPick&&preview.four&&Object.hasOwn(record,'four')?
        '本轮符合四同，但该栏已记 '+record.four+' 分，不能再用':
        canPick&&preview.four?'符合四同 · '+values.join(' + ')+' = '+preview.four+' 分':
        over?'两轮合计 '+total+' 分':'每轮选一栏，两轮不能重复选同一栏'}</div>
      <div class="dc-legend"><span>＋ 可得</span>　✓ 已记　·　${tip}</div>`;
    const slots=places();
    holds.innerHTML=values.map((v,i)=>`<button style="left:${50+slots[i].x*12.5}%;top:${50+slots[i].z*100/7}%" data-hold="${i}" aria-pressed="${slots[i].rack}" aria-label="第 ${i+1} 颗，${v} 点，${slots[i].rack?'已保留':'未保留'}" ${!canHold?'disabled':''}></button>`).join('');
    if(over){
      status.innerHTML=stake?
        `<span>${total} 分 · ${net>0?'达标':'未达标'}</span><strong class="dc-profit ${net<0?'loss':''}">${net>0?'+':''}${fmt(net)} 金币</strong>`:
        `<span>挑战完成</span><strong class="dc-profit">${total} 分</strong>`;
      controls.innerHTML='<small>个人最高 '+best+' 分</small>'+action('restart','再来一局');
      return;
    }
    if(!filled&&!rolls){
      status.innerHTML=`<span>两轮 ≥ ${yachtTarget} 分</span><span>输赢 ±${fmt(stake)} 金币</span>`;
      controls.innerHTML=`<div class="dc-multipliers" role="group" aria-label="选择倍率">${multipliers.map(n=>
        `<button data-multiplier="${n}" aria-pressed="${multiplier===n}">${n}倍</button>`).join('')}</div>
        ${wallet.balance>=stake?action('roll','下注 '+fmt(stake)+' · 掷骰子'):action('topup','余额不足 · 去充值')}`;
      return;
    }
    status.innerHTML=`<span>${stake?multiplier+'倍 · '+fmt(stake)+' 金币':'免费局'}</span><span>第 ${filled+1} / ${rounds} 轮</span><span>还可掷 ${3-rolls} 次</span>`;
    let note=rolls===0?'掷出五颗骰子，开始本轮':rolls===3?'已掷三次，请选择计分栏':'点骰子保留，或直接选栏计分';
    if(choice) note=choice.label+' · '+choice.description;
    if(held.every(Boolean)&&!choice) note='已全部保留，请选择计分栏';
    if(motion==='roll') note='掷骰中…';
    const rolling=action('roll',rolls===0?'掷骰子':held.every(Boolean)?'已全部保留':'重掷 '+held.filter(v=>!v).length+' 颗',!!motion||rolls===3||held.every(Boolean));
    const confirm=choice?action('score','记入'+choice.label+'  '+preview[selected]+' 分'):'';
    controls.innerHTML=`<small>${note}</small><div class="dc-yacht-actions">${rolls<3?rolling:''}${confirm}</div>`;
  }
  function roll(){
    if(yacht.rolls>=3||yacht.held.every(Boolean)||engine.totals(yacht.sheet).over)return;
    if(!ongoingYacht()){
      const {stake}=yachtBet(yacht.multiplier,0);
      if(!stake||!wallet.changeCoins(-stake))return paintYacht();
    }
    selected=null;
    previous=places();
    previousValues=yacht.values;
    const fresh=engine.roll(5);
    yacht.values=yacht.values.map((n,i)=>yacht.held[i]?n:fresh[i]);
    yacht.rolls++;
    save();
    sound.play('diceRoll');
    animate('roll',2040,()=>sound.play('land'));
  }
  function score(){
    if(engine.totals(yacht.sheet).over||!yacht.rolls||!selected||Object.hasOwn(yacht.sheet,selected))return;
    yacht.sheet[selected]=engine.scores(yacht.values)[selected];
    selected=null;
    const {over,total}=engine.totals(yacht.sheet);
    if(over) {
      best=Math.max(best,total);
      const {payout,net}=yachtBet(yacht.multiplier,total);
      if(payout)wallet.changeCoins(payout);
      sound.play(net>0?'coinGain':net<0?'loss':'gong');
    } else {
      yacht.rolls=0;
      yacht.held.fill(false);
      sound.play('credit');
    }
    save();paint();
  }
  function help(){
    const classic=mode==='cup';
    rules.innerHTML=`<div class="panel">
      <h3 id="dice-rule-title">${classic?'经典骰宝':'快艇骰子'}</h3>
      ${classic?`
      <p>每局可押小、大、围骰、单或双中的一项。选好筹码后下注摇盅，停稳后点击盅身或开盅按钮。</p>
      <p>三骰合计 4 至 10 点为小，11 至 17 点为大。总点数为奇数是单，偶数是双。押中大小或单双净赢 1 倍。</p>
      <p>三颗同点为围骰，大小、单双均输，押中围骰净赢 24 倍。</p>
      <p>下注前可叠加「多一枚」和「六六大顺」。四骰只计三枚，优先选能押中的组合。六六大顺保证摇出至少一个 6。</p>
      <p>摇完后、开盅前，可用「特异功能」查看全部骰子，任选一枚改点。每种技能每局限用一次，使用时扣费。</p>
      <p>只使用大厅模拟金币。下注后即扣筹码，开盅后结算。中途离开会保留这局。</p>`:`
      <p>共 ${rounds} 轮，每轮最多掷 3 次。点击盘中的骰子移入上方保留槽，再次点击可取消。每次只重掷未保留的骰子。</p>
      <p>掷过一次就能计分。选一栏查看规则，再确认记分。每栏只能用一次，不符合牌型也可记 0 分。</p>
      <p>两轮得分相加即为总分。点数区只加对应点数，例如四个 1 和一个 3，选「一点」得 4 分，选「四同」得 7 分。组合区规则如下。</p>
      ${engine.categories.slice(6).map(c=>'<div><b>'+c.label+'</b>　'+c.description+'</div>').join('')}
      <p>两轮合计达到 ${yachtTarget} 分即赢。开局选 ${multipliers.join('、')} 倍，首次掷骰扣除 100 × 倍率枚模拟金币，之后倍率锁定。达标返还双倍下注额（含本金），未达标不返还。</p>
      <p>中途离开可续局，不重复扣款。进度与最高分保存在本机。</p>`}
      <form method="dialog"><button class="return">知道了</button></form></div>`;
    rules.showModal();
  }
  function close() {
    skills.hide();
    cancelAnimationFrame(frame);
    motion='';
    wallet.finishCollection();
    root.hidden=back.hidden=true;
    lobby.classList.remove('playing','dice-on');
    document.querySelector('[data-game=dice]').focus({preventScroll:true});
    sound.play('close');
  }
  root.addEventListener('click',e=>{
    if(e.target.closest('.dc-skills, .dc-skill-dialog'))return;
    const btn=e.target.closest('button');
    if(!btn||btn.disabled)return;
    const data=btn.dataset;
    if(data.mode){sound.play('select');return chooseMode(data.mode);}
    if(data.do==='menu'){sound.play('close');return chooseMode('menu');}
    if(motion)return;
    if(data.do==='topup')return document.querySelector('.balance').click();
    if(data.do==='rules')return help();
    if(mode==='cup'){
      if(data.do==='shake')return shake();
      if(data.do==='lift')return lift();
      if(data.do==='again'&&cup.phase==='done'){
        wallet.finishCollection();
        cup={...blankCup(),stake:cup.stake,choice:cup.choice,values:cup.values};
        save();
        return animate('down',510,()=>sound.play('cupDown'));
      }
      if(cup.phase!=='bet')return;
      if(data.bet)cup.choice=data.bet;
      if(data.chip)cup.stake=Number(data.chip);
    } else if(mode==='yacht'){
      if(data.multiplier && !ongoingYacht() && multipliers.includes(Number(data.multiplier))){
        yacht.multiplier=Number(data.multiplier);
      }
      if(data.do==='roll')return roll();
      if(data.do==='score')return score();
      if(data.do==='restart') yacht=blankYacht();
      if(data.hold!==undefined){
        previous=places();
        yacht.held[data.hold]=!yacht.held[data.hold];
        selected=null;
        save();
        sound.play('toggle');
        return animate('hold',180,()=>{});
      }
      if(data.line)selected=selected===data.line?null:data.line;
    }
    sound.play('toggle');
    save();paint();
  });
  document.addEventListener('keydown',e=>{
    if(root.hidden||e.key!=='Escape'||document.querySelector('dialog[open]'))return;
    if(skills.dismiss())return;
    if(mode==='menu') close();
    else chooseMode('menu');
  });
  return {
    open(){
      back.onclick=close;
      back.hidden=root.hidden=false;
      lobby.classList.add('playing','dice-on');
      chooseMode('menu');
      back.focus({preventScroll:true});
    },
    refresh(){if(!root.hidden&&mode!=='menu')paint();}
  };
};

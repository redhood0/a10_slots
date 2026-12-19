'use strict';

window.createCupSkills = function(root, wallet, getCup, update) {
  const lines = {
    welcome:['喂，等你等到骰子都圆啦！','贵客到！骰子，起立！','坐啦，今天我负责帅！'],
    win:['哇，连骰子都听你的？','失敬！原来你才是主角！','我一眨眼，你就赢啦？'],
    loss:['哎呀，骰子临时改剧本！','这铺算我抢戏啦！','别瞪我，骰子自己滚的！']
  };
  const skills = {
    extra:{name:'多一枚',fee:30,phase:'bet',tip:'摇四枚，择优计三枚',art:
      '<rect x="2" y="8" width="21" height="21" rx="5" fill="#7ee5ff"/><path stroke="#093451" stroke-width="4" stroke-linecap="round" d="M8 14h0m9 9h0"/><path stroke="#d0fbff" stroke-width="3.5" stroke-linecap="round" d="M24 2v12M18 8h12"/>'},
    six:{name:'六六大顺',fee:20,phase:'bet',tip:'至少摇出一个 6',art:
      '<rect x="3" y="3" width="26" height="26" rx="6" fill="#ffbb63"/><path stroke="#783321" stroke-width="4.6" stroke-linecap="round" d="M10 9h0m12 0h0M10 16h0m12 0h0M10 23h0m12 0h0"/>'},
    sight:{name:'特异功能',fee:50,phase:'covered',tip:'透视骰盅，可改一枚',art:
      '<path fill="#dfc9ff" d="M1 16Q16-5 31 16Q16 37 1 16Z"/><circle cx="16" cy="16" r="8" fill="#653bb2"/><path fill="white" d="M16 9L18 14L23 16L18 18L16 23L14 18L9 16L14 14Z"/>'}
  };
  const icon=id=>`<svg viewBox="0 0 32 32" aria-hidden="true">${skills[id].art}</svg>`;
  const table=root.querySelector('.dc-table');
  table.insertAdjacentHTML('beforeend',`
    <div class="dc-speech" role="status"></div>
    <div class="dc-skills pk-skill-dock" hidden>
      <button class="pk-skill-toggle" aria-controls="dc-skill-list" aria-expanded="false">
        <svg viewBox="0 0 32 32" aria-hidden="true"><path fill="#8cdfff" d="M17 1 4 19h10l-2 12 16-20H17Z"/></svg>技能
      </button>
      <div class="pk-skills" id="dc-skill-list" hidden></div>
    </div>
    <dialog class="dc-skill-dialog" aria-labelledby="dc-skill-name"></dialog>`);
  const dock=table.querySelector('.dc-skills');
  const toggle=dock.querySelector('button');
  const menu=dock.querySelector('.pk-skills');
  const dialog=table.querySelector('.dc-skill-dialog');
  const speech=table.querySelector('.dc-speech');
  let timer;
  function say(event) {
    clearTimeout(timer);
    const choices=lines[event];
    speech.textContent=choices?choices[Math.floor(Math.random()*choices.length)]:'';
    if(choices) timer=setTimeout(()=>say(),4000);
  }
  function expand(open) {
    menu.hidden=!open;
    toggle.setAttribute('aria-expanded',String(open));
  }
  function dismiss(){
    if(menu.hidden)return false;
    expand(false);
    toggle.focus({preventScroll:true});
    return true;
  }
  toggle.onclick=()=>expand(menu.hidden);
  document.addEventListener('pointerdown',e=>{
    if(!menu.hidden&&!dock.contains(e.target))expand(false);
  });
  dock.addEventListener('focusout',e=>{
    if(e.relatedTarget&&!dock.contains(e.relatedTarget))expand(false);
  });
  function active(){
    const cup=getCup();
    return Object.keys(skills).filter(id=>cup[id]).map(id=>skills[id].name+'已启用').join(' · ');
  }
  function render(motion){
    const cup=getCup();
    dock.hidden=!!motion||cup.phase==='done';
    if(dock.hidden) return expand(false);
    menu.innerHTML=Object.entries(skills).map(([id,s])=>{
      const ready=cup.phase===s.phase&&!cup.changed&&!cup[id];
      const label=cup[id]?(id==='sight'?(cup.changed?'已改点':'查看'):'已启用'):s.fee+' 金币';
      return `<button data-power="${id}" class="${cup[id]?'active':ready?'':'later'}" aria-describedby="dc-tip-${id}">
        ${icon(id)}<span>${s.name}</span><small>${label}</small>
        <span class="pk-tip" role="tooltip" id="dc-tip-${id}">${s.tip}</span></button>`;
    }).join('');
  }
  const button=(id,text,disabled=false)=>`<button data-cmd="${id}" class="pk-action ${id==='cancel'?'dark':''}" ${disabled?'disabled':''}>${text}</button>`;
  const heading=id=>`<h3 id="dc-skill-name">${icon(id)}${skills[id].name}</h3>`;
  function show(id){
    const cup=getCup(), s=skills[id];
    if(id==='sight'&&cup.sight)return inspect();
    const reason=cup[id]?'本局已启用':s.phase!==cup.phase?(s.phase==='bet'?'下注前使用':'摇盅后使用'):
      wallet.balance<s.fee?'金币不足':'';
    dialog.innerHTML=`<div class="panel">${heading(id)}<p>${s.tip}</p>
      ${reason?'<p class="pk-note">'+reason+'</p>':''}
      <div class="pk-buttons">${button('cancel',reason?'知道了':'取消')}${reason?'':button('buy','使用 · '+s.fee+' 金币')}</div></div>`;
    dialog.onclick=e=>{
      const cmd=e.target.dataset.cmd;
      if(cmd==='cancel')return dialog.close();
      if(cmd!=='buy'||reason||cup[id]||cup.phase!==s.phase)return;
      if(!wallet.changeCoins(-s.fee))return show(id);
      cup[id]=true;
      window.lobbySound.play('select');
      update();
      if(id==='sight')inspect();
      else dialog.close();
    };
    if(!dialog.open)dialog.showModal();
  }
  function die(n){
    const spots=[[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]][n-1];
    return `<svg viewBox="0 0 32 32" aria-hidden="true" fill="${n===1||n===4?'#c22834':'#20283c'}">
      <rect width="32" height="32" rx="6" fill="#fff4dc"/>
      ${spots.map(i=>`<circle cx="${7+i%3*9}" cy="${7+Math.floor(i/3)*9}" r="${n===1?5:3}"/>`).join('')}</svg>`;
  }
  function inspect(){
    const cup=getCup();
    let index=-1,face=0;
    dialog.innerHTML=`<div class="panel">${heading('sight')}
      <p>${cup.changed?'本局已改点':'选一枚骰子，再选新点数'}</p>
      <div class="dc-view">${cup.values.map((n,i)=>`<button data-die="${i}" aria-label="第${i+1}枚，${n}点" aria-pressed="false" ${cup.changed?'disabled':''}>${die(n)}</button>`).join('')}</div>
      ${cup.changed?'':`<div class="dc-faces">${[1,2,3,4,5,6].map(n=>`<button data-face="${n}" aria-label="改为${n}点" aria-pressed="false" disabled>${die(n)}</button>`).join('')}</div>`}
      <div class="pk-buttons">${button('cancel',cup.changed?'关闭':'暂不改点')}${cup.changed?'':button('apply','确认改点',true)}</div></div>`;
    dialog.onclick=e=>{
      const btn=e.target.closest('button');
      if(!btn||btn.disabled)return;
      const data=btn.dataset;
      if(data.cmd==='cancel')return dialog.close();
      if(cup.changed)return;
      if(data.die!==undefined){index=Number(data.die);face=0;}
      if(data.face)face=Number(data.face);
      if(data.cmd==='apply'&&index>=0&&face){
        cup.values[index]=face;
        cup.changed=true;
        window.lobbySound.play('toggle');
        dialog.close();
        update();
        return;
      }
      dialog.querySelectorAll('[data-die]').forEach((el,i)=>el.setAttribute('aria-pressed',String(index===i)));
      dialog.querySelectorAll('[data-face]').forEach(el=>{
        const n=Number(el.dataset.face);
        el.disabled=index<0||cup.values[index]===n;
        el.setAttribute('aria-pressed',String(face===n));
      });
      dialog.querySelector('[data-cmd=apply]').disabled=!face;
    };
    if(!dialog.open)dialog.showModal();
    else dialog.querySelector('button:enabled').focus();
  }
  menu.onclick=e=>{
    const btn=e.target.closest('[data-power]');
    if(!btn)return;
    dismiss();
    show(btn.dataset.power);
  };
  return {render,say,active,dismiss,hide(){say();expand(false);dock.hidden=true;dialog.close();}};
};

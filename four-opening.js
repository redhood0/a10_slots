'use strict';

// The host clock pauses with dialogs and saves elapsed time on leaving the table.
window.createFourOpening = function ({root, game, names, card, portrait, icon, firstCard}) {
  const layer = root.querySelector('.f-opening');
  const audio = window.lobbySound;
  const fanAt = 1770, revealAt = 3820, hideAt = 5050, gatherAt = 5630;
  const pilesAt = 6370, dealAt = 7240, step = 730, turnAt = dealAt + step*4;
  const clamp = n => Math.min(1,Math.max(0,n));
  const ease = n => n*n*(3-2*n);
  const mix = (a,b,t) => a+(b-a)*t;
  const order = Array.from({length:4},(_,n)=>(game.first+n)%4);
  const seats = [...root.querySelectorAll('.f-seat')];
  const tile = value => `<div class="fo-tile"><div class="fo-flip">${icon('deck')}${card(value)}</div></div>`;
  // Show the actual forty cards, in a display order independent of the shuffled stacks.
  const rows = game.seats.map(s => [...s.cards,...s.deck].sort((a,b) =>
    '♠♦♣♥'.indexOf(a.at(-1)) - '♠♦♣♥'.indexOf(b.at(-1)) ||
    window.FourEngine.score({cards:[a]}) - window.FourEngine.score({cards:[b]})));
  layer.innerHTML = `
    <div class="fo-draw">
      ${names.map((name,i)=>`<div class="fo-player fo-pos${i}">${portrait(i)}<b>${i ? name : '我 · '+name}</b></div>`).join('')}
      <div class="fo-wheel"><div class="fo-needle"></div><span>♠</span></div>
    </div>
    <div class="fo-fan" aria-hidden="true">${rows.map(row=>row.map(tile).join('')).join('')}</div>
    <div class="fo-banner"><div class="f-ribbon"><b>♠</b><span></span></div></div>
    <div class="fo-deal">
      <div class="f-pointer"></div>
      <div class="fo-flight" aria-hidden="true">${game.seats.map(s=>tile(s.cards[0] || s.deck[0])).join('')}</div>
      <div class="fo-plus"></div>
    </div>`;
  const find = s => layer.querySelector(s);
  const draw = find('.fo-draw'), wheel = find('.fo-needle'), fan = find('.fo-fan');
  const panels = [...layer.querySelectorAll('.fo-player')];
  const banner = find('.fo-banner'), caption = find('.f-ribbon span');
  const deal = find('.fo-deal'), arrow = find('.f-pointer'), plus = find('.fo-plus');
  const tiles = [...fan.children], flights = [...find('.fo-flight').children];
  layer.hidden = false;
  let tall, origin, piles, hands, labels, last, active, section;

  function resize() {
    tall = layer.clientWidth < 1200;
    origin = tall ? [485,635] : [741,402];
    // Read the table's own layout before its responsive transform is applied.
    function coordinate(el) {
      const style = getComputedStyle(el);
      return [parseFloat(style.left),parseFloat(style.top)];
    }
    piles = seats.map((el,i)=>{
      const pile = el.querySelector('.f-pile');
      return [...coordinate(pile), [0,90,180,-90][i], [98,89,77,67][i], [126,138,80,109][i]];
    });
    hands = seats.map((el,i)=>[...coordinate(el.querySelector('.f-hand')),
      [0,90,0,-90][i], [96,65,76,65][i], [120,125,74,125][i]]);
    labels = seats.map(el=>coordinate(el.querySelector('.f-points')));
  }
  resize();

  // Each pose is a center point, in-plane rotation and projected card size.
  function place(el, a, b, t, lift, flip) {
    const x = mix(a[0],b[0],t), y = mix(a[1],b[1],t) - lift;
    const w = mix(a[3],b[3],t)/96, h = mix(a[4],b[4],t)/124;
    el.style.transform = `translate3d(${x-48}px,${y-62}px,0) rotate(${mix(a[2],b[2],t)}deg) scale(${w},${h})`;
    el.firstElementChild.style.transform = 'rotateY(' + flip*180 + 'deg)';
  }
  function spread(i,k) {
    const d = k - 4.5;
    const [x,y] = hands[i];
    if (i===0) return [x+d*(tall?54:55),y-Math.cos(d*.4)*6,d*.9,96,120];
    if (i===2) return [x+d*(tall?34:44),y+Math.cos(d*.4)*5,-d*.7,76,76];
    const sign = i===1 ? 1 : -1;
    return [x-27*sign-d*4, y+sign*d*(tall?37:33), sign*90,66,122];
  }
  function distribute(ms) {
    const stack = [...origin,0,74,94];
    for (let index=0;index<tiles.length;index++) {
      const i = Math.floor(index/10), k = index%10;
      const n = k*4 + order.indexOf(i);
      const el = tiles[index];
      const progress = clamp((ms-fanAt-36*n)/390);
      const end = clamp((ms-gatherAt-27*k-i*12)/410);
      const turn = ease(clamp((ms-revealAt-41*k)/245)) - ease(clamp((ms-hideAt-27*k)/230));
      const row = spread(i,k);
      const lift = Math.sin(Math.PI*progress)*48 + Math.sin(Math.PI*end)*34 + Math.sin(Math.PI*turn)*14;
      el.style.zIndex = progress===0 ? 0 : progress<1 || end>0 && end<1 ? 50+n : k+1;
      if (end>0) place(el,row,piles[i],ease(end),lift,0);
      else place(el,stack,row,1-(1-progress)**2,lift,turn);
    }
  }
  function selectFirst(ms) {
    const angle = 180 + game.first*90;
    const progress = clamp(ms/1260);
    const rotation = angle - 900*(1-progress)**2;
    wheel.style.transform = 'rotate('+rotation+'deg)';
    const index = (Math.round((rotation-180)/90)+12)%4;
    if (active !== index) {
      panels.forEach((el,i)=>el.classList.toggle('chosen',i===index));
      active = index;
      audio.play('land');
    }
    draw.classList.toggle('settled',progress===1);
    draw.style.opacity = clamp((fanAt-ms)/160);
  }
  function initialDeal(ms) {
    const n = Math.min(3,Math.floor((ms-dealAt)/step));
    for (let k=0;k<n;k++) firstCard(order[k]);
    const i = order[n], dt = ms-dealAt-n*step;
    const t = clamp((dt-95)/335);
    arrow.style.setProperty('--turn', (180+90*(game.first+n) - (n ? 90*(1-ease(clamp(dt/145))) : 0))+'deg');
    flights.forEach((el,j)=>el.hidden = j!==i || t>=1 || t===0);
    if (t>0 && t<1) {
      place(flights[i],piles[i],hands[i],ease(t),Math.sin(Math.PI*t)*69,ease(clamp((t-.11)/.75)));
    }
    plus.hidden = t<1;
    if (t===1) {
      firstCard(i);
      const rise = clamp((dt-430)/300);
      plus.textContent = '+' + window.FourEngine.score(game.seats[i]);
      plus.style.left = labels[i][0]+'px';
      plus.style.top = (labels[i][1]-22-31*rise)+'px';
      plus.style.opacity = clamp((1-rise)*3);
    }
  }
  function render(elapsed) {
    const ms = elapsed * (game.round===1 ? 1 : 1.45);
    const next = ms<fanAt ? 'select' : ms<pilesAt ? 'fan' : ms<dealAt ? 'round' : ms<turnAt ? 'initial' : 'turn';
    if (section!==next) {
      section = next;
      root.dataset.opening = section;
      draw.hidden = section!=='select';
      fan.hidden = section!=='fan';
      deal.hidden = section!=='initial';
      banner.hidden = section!=='round' && section!=='turn';
      caption.textContent = next==='round' ? '第 '+game.round+' 轮 · 初始发牌' : '第 1 回合';
      if (next==='turn') order.forEach(firstCard);
    }
    function cue(time,name) {
      if (last!=null && last<time && ms>=time) audio.play(name);
    }
    cue(1260,'guard');
    for (let n=0;n<5;n++) cue(fanAt+n*330,'shuffle');
    cue(revealAt,'flip');
    cue(revealAt+255,'flip');
    cue(hideAt,'shuffle');
    cue(gatherAt,'shuffle');
    cue(pilesAt,'land');
    cue(turnAt,'guard');
    for (let n=0;n<4;n++) {
      cue(dealAt+n*step+95,'flip');
      cue(dealAt+n*step+430,'land');
    }
    last = ms;
    if (next==='select') selectFirst(ms);
    if (next==='fan') distribute(ms);
    if (next==='initial') initialDeal(ms);
    return ms >= turnAt+745;
  }
  function dispose() {
    delete root.dataset.opening;
    layer.replaceChildren();
    layer.hidden = true;
  }
  return {render, resize, dispose};
};

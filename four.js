'use strict';

window.createFour = function (wallet) {
  const engine = window.FourEngine;
  const root = document.querySelector('#four');
  const lobby = root.closest('.lobby');
  const exit = document.querySelector('#leave-table');
  const rules = document.querySelector('#four-rules');
  const audio = window.lobbySound;
  const $ = selector => root.querySelector(selector);
  const names = ['游客', '沈弈', '白霜', '桃乐'];
  const storageKey = 'slots.four.v2';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const icon = id => '<svg aria-hidden="true"><use href="#f-' + id + '"/></svg>';
  // Coordinates follow the inlaid lights on the 1672 x 941 background.
  const rim = [
    'M284 928H444C502 928 527 861 587 861 M1084 861C1144 861 1170 928 1227 928H1387',
    'M284 928H243Q173 928 192 848L228 719C237 652 324 677 336 600 M402 295C406 246 347 259 359 215L381 134Q391 99 447 99',
    'M447 99H563C613 99 606 140 666 140 M1005 140C1065 140 1059 99 1109 99H1225',
    'M1225 99Q1281 99 1291 134L1313 215C1325 259 1266 246 1270 295 M1336 600C1348 677 1435 652 1444 719L1480 848Q1499 928 1429 928H1387'
  ];
  const tableArt = `
    <svg class="f-art" viewBox="0 0 1672 941" aria-hidden="true">
      <defs>
        <symbol id="f-hit" viewBox="0 0 72 54">
          <g fill="currentColor"><rect x="29" y="3" width="40" height="48" rx="6"/><circle cx="12" cy="19" r="6"/>
          <path d="M8 27h19v4H16l4 20h-5l-4-15-4 15H2ZM10 9l9-7v5h9v5h-9v4Z"/></g>
          <path d="M35 4v46m5-46v46" stroke="#ffec18" stroke-width="2"/>
          <path d="m54 14 10 14-10 13-10-13Z" fill="#ffec18"/>
        </symbol>
        <symbol id="f-stand" viewBox="0 0 66 54">
          <g fill="none" stroke="currentColor" stroke-width="3"><rect x="2" y="4" width="29" height="46" rx="3"/>
          <circle cx="16" cy="27" r="8"/><path d="M11 38 21 16"/></g>
          <path d="M37 11h5v11h17v29h-5V35h-4v16h-5V27h-8Z" fill="currentColor"/><circle cx="53" cy="14" r="6" fill="currentColor"/>
        </symbol>
        <symbol id="f-deck" viewBox="0 0 96 124">
          <rect width="96" height="124" rx="5" fill="#fbf8f0"/>
          <rect x="3" y="3" width="90" height="118" rx="4" fill="#28477c"/>
          <path d="M3 78 68 3h20L3 98zm90-36L24 121H5L93 20Z" fill="#131e37"/>
          <path d="M3 32h90v4H3zm0 55h90v4H3z" fill="#5382b7"/>
          <path d="M45 4q24 11 9 49 22-12 39 7-15 20-39 9 12 34-4 51-21-18-8-51Q20 80 3 62q12-21 39-10Z" fill="#f8f5e9"/>
          <path d="m48 43 17 19-17 19-17-19Z" fill="#171b27"/>
          <path d="M8 18 14 8l6 10-6 9zm68 88 6-10 6 10-6 9Z" fill="#ef7299"/>
        </symbol>
      </defs>
      <g fill="none" stroke-linecap="round">
        ${rim.map((d,i)=>`<g class="f-light l${i}"><path d="${d}" stroke="currentColor" stroke-width="10"/><path d="${d}" stroke="white" stroke-width="4"/></g>`).join('')}
        <ellipse class="f-track" cx="830" cy="469" rx="329" ry="252" stroke-width="21" pathLength="100" stroke-dasharray="100"/>
      </g>
    </svg>`;

  const portrait = i => `<span class="f-portrait face${i}">${i ? '' : '<svg viewBox="0 0 64 64"><use href="#four-self"/></svg>'}</span>`;
  document.querySelector('.avatar svg').id = 'four-self';
  root.innerHTML = `
    <div class="f-board">
      <div class="f-room">${tableArt}</div>
      <div class="f-round"></div>
      <button class="f-help" aria-label="玩法规则">?</button>
      ${names.map((name,i)=>`<div class="f-seat s${i}">
        ${i ? `<div class="f-name">${portrait(i)}<span>${name}<small>AI</small></span></div>` : ''}
        <button class="f-pile" data-seat="${i}" aria-haspopup="dialog" aria-controls="four-library">${icon('deck')}<b></b></button>
        <div class="f-hand"></div>
        <div class="f-badge"></div>
        <div class="f-points"></div>
      </div>`).join('')}
      <div class="f-center" role="status"></div>
      <div class="f-controls">
        <button data-move="stand">停牌 ${icon('stand')}</button>
        <div class="f-risk"></div>
        <button data-move="hit">${icon('hit')} 抽牌</button>
      </div>
      <div class="f-opening" hidden></div>
      <button class="f-skip" hidden>跳过动画 <span>▶▶</span></button>
      <button class="f-chat" aria-label="发送表情">☻</button>
      <div class="f-emotes" hidden>${['😀','😎','🤔','😭'].map(face=>'<button>'+face+'</button>').join('')}</div>
      <div class="f-summary" hidden></div>
    </div>
    <dialog id="four-library" aria-labelledby="fl-title">
      <div class="fl-layout">
        <div class="fl-player"></div>
        <div class="fl-main">
          <div class="fl-nav">
            <button data-view="hand"><svg viewBox="0 0 32 32"><path fill="currentColor" d="M7 17V6a2 2 0 0 1 4 0v9h1V3a2 2 0 0 1 4 0v12h1V4a2 2 0 0 1 4 0v11h1V7a2 2 0 0 1 4 0v13q0 9-9 10-6 0-9-5L2 16q0-4 5 1Z"/></svg>手牌</button>
            <button data-view="deck"><svg viewBox="0 0 32 32"><path fill="none" stroke="currentColor" stroke-width="2.5" d="M4 4h16v24H4zM22 6l7 2-6 21"/><path fill="currentColor" d="m12 9 5 7-5 7-5-7Z"/></svg>牌库</button>
            <button class="fl-close" aria-label="关闭牌库">×</button>
          </div>
          <div class="fl-count" aria-live="polite"></div>
          <div class="fl-suits"></div>
          <div class="fl-key"></div>
        </div>
      </div>
    </dialog>`;
  const board = $('.f-board');
  const library = $('#four-library');
  const summary = $('.f-summary');
  const center = $('.f-center');
  const seats = [...root.querySelectorAll('.f-seat')];
  let game, timer, lastTime, opening;
  const cardsValid = a => Array.isArray(a) && a.every(c => /^(10|[2-9AJQK])[♥♦♣♠]$/.test(c));
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved && ['opening','decide','locked','show','deal','end','summary'].includes(saved.phase) &&
        (saved.phase !== 'opening' || [0,1,2,3].includes(saved.first)) &&
        Number.isInteger(saved.round) && Number.isInteger(saved.turn) && Number.isFinite(saved.ms) &&
        saved.seats.length === 4 && saved.seats.every(s => cardsValid(s.cards) && cardsValid(s.deck) &&
          s.limit === 21 && s.cards.length + s.deck.length === 10 && ['active','stand','bust'].includes(s.status))) game = saved;
  } catch {}

  function save() {
    try { localStorage.setItem(storageKey, JSON.stringify(game)); } catch {}
  }
  function size() {
    if (root.hidden) return;
    const w = root.clientWidth, h = root.clientHeight;
    const tall = w / h < 1.06;
    const width = tall ? 970 : 1482;
    const height = tall ? 1450 : 842;
    const scale = Math.min(w / width, h / height);
    const sy = Math.min(scale * (tall ? 1.07 : 1.16), h / height);
    lobby.classList.toggle('four-tall', tall);
    lobby.style.setProperty('--f-scale', scale);
    lobby.style.setProperty('--f-sy', sy);
    lobby.style.setProperty('--f-top', (h - height * sy) / 2 + 'px');
    lobby.style.setProperty('--f-width', width + 'px');
    board.style.height = height + 'px';
    opening?.resize();
  }
  new ResizeObserver(size).observe(root);

  const suitNames = { '♥':'红桃', '♦':'方块', '♣':'梅花', '♠':'黑桃' };
  function card(c) {
    const rank = c.slice(0,-1), suit = c.at(-1);
    const face = {J:'♞',Q:'♛',K:'♚'}[rank];
    return `<span class="f-card ${'♥♦'.includes(suit) ? 'red' : ''}${rank==='10' ? ' ten' : ''}" aria-label="${suitNames[suit] + rank}">
      <b>${rank}</b><i>${suit}</i><strong>${face || suit}</strong></span>`;
  }
  const ranks = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
  function inspectSeat(i, view = 'deck') {
    const s = game.seats[i];
    const full = view === 'deck';
    const total = s.cards.length + s.deck.length;
    const score = engine.score(s);
    const name = i ? names[i] : '我 · ' + names[i];
    library.dataset.seatIndex = i;
    library.querySelectorAll('[data-view]').forEach(btn => {
      btn.setAttribute('aria-pressed', btn.dataset.view === view);
    });
    $('.fl-player').innerHTML = `
      <div class="fl-id">${portrait(i)}<div><b id="fl-title">${name}</b><small>${['下方 · 自己','左侧 · AI','上方 · AI','右侧 · AI'][i]}</small></div></div>
      <div class="fl-stat"><div>当前点数</div><strong class="${score > 21 ? 'red' : ''}">${score}</strong> / 21</div>
      <div class="fl-stat"><div>牌库剩余</div><strong>${s.deck.length}</strong> / ${total} 张</div>
      <div class="fl-pause">Ⅱ　对局已暂停</div>`;
    $('.fl-count').innerHTML = full
      ? `<span>已抽出 ${s.cards.length} 张</span><b>剩余 ${s.deck.length} 张</b>`
      : `<b>手牌 ${s.cards.length} 张</b>`;
    // Sort a copy so that opening the library cannot change or expose draw order.
    const cards = s.cards.map(value=>({value, used:full}));
    if (full) cards.push(...s.deck.map(value=>({value, used:false})));
    cards.sort((a,b)=>ranks.indexOf(a.value.slice(0,-1)) - ranks.indexOf(b.value.slice(0,-1)));
    $('.fl-suits').innerHTML = ['♠','♦','♣','♥'].map(suit => {
      const row = cards.filter(c=>c.value.endsWith(suit));
      const count = row.filter(c=>!c.used).length;
      return `<div class="fl-row" aria-label="${suitNames[suit]} ${count} 张">
        <div class="fl-suit"><strong class="${'♥♦'.includes(suit) ? 'red' : ''}">${suit}</strong>${count} 张</div>
        <div class="fl-cards" style="--gaps:${Math.max(1,row.length-1)}">${row.map(({value,used})=>
          used ? `<span class="fl-used" title="本轮已抽出">${card(value)}</span>` : card(value)
        ).join('') || '<span class="fl-empty">—</span>'}</div>
      </div>`;
    }).join('');
    $('.fl-key').innerHTML = full ? '<span>可抽取</span><span>本轮已抽出</span>' : '';
    if (!library.open) library.showModal();
  }
  library.addEventListener('close', () => audio.play('close'));
  library.addEventListener('click', e => {
    if (e.target === library || e.target.closest('.fl-close')) return library.close();
    const tab = e.target.closest('[data-view]');
    if (!tab) return;
    audio.play('toggle');
    inspectSeat(Number(library.dataset.seatIndex),tab.dataset.view);
  });

  function paintSeat(s,i) {
    const el = seats[i], score = engine.score(s);
    const pile = el.querySelector('.f-pile');
    pile.querySelector('b').textContent = s.deck.length;
    pile.title = `查看${i ? names[i] : '我'}的牌库，剩余 ${s.deck.length} 张`;
    pile.setAttribute('aria-label',pile.title);
    const hand = el.querySelector('.f-hand');
    el.style.setProperty('--cards',s.cards.length);
    hand.style.setProperty('--gaps', Math.max(1, s.cards.length - 1));
    hand.innerHTML = s.cards.map(card).join('');
    const points = el.querySelector('.f-points');
    points.classList.toggle('bust', s.status === 'bust');
    points.classList.toggle('exact', score === s.limit);
    points.style.setProperty('--fill', Math.min(100,100 * score / s.limit) + '%');
    points.innerHTML = `<b>${score}</b><small>点数上限 ${s.limit}</small>`;
    paintMove(s,i);
  }
  function paintMove(s,i) {
    const badge = seats[i].querySelector('.f-badge');
    let state = s.status;
    if (state === 'active') {
      if (game.phase === 'show') state = game.moves[i];
      else if (game.phase === 'locked' || (game.phase === 'decide' && i && game.ms < 19800 - i * 320)) state = 'ready';
      else state = '';
    }
    badge.className = 'f-badge ' + state;
    badge.textContent = {stand:'⊘  停牌',bust:'✸  爆牌',hit:'◈  抽牌',ready:'✓  决策完成'}[state] || '';
    $('.l'+i).setAttribute('data-state', state);
  }
  function paintTimer() {
    const locked = game.phase === 'locked';
    const left = Math.ceil(game.ms / 1000);
    const clock = center.querySelector('.f-time');
    if (clock && clock.textContent !== String(left)) clock.textContent = left;
    $('.f-track').style.strokeDashoffset = 100 - Math.min(100, game.ms / (locked ? 30 : 200));
    if (!locked) game.seats.forEach((s,i)=> {
      if (i && s.status === 'active' && game.ms < 19800 - i * 320 && !seats[i].querySelector('.ready')) paintMove(s,i);
    });
  }

  function paint() {
    const {round, turn, phase, seats:players, moves} = game;
    const me = players[0];
    root.dataset.phase = phase;
    $('.f-round').innerHTML = `<b>21</b>点　 第${round}轮 · 第${turn}回合`;
    players.forEach(paintSeat);
    const choosing = phase === 'decide' || phase === 'locked';
    const canAct = choosing && me.status === 'active';
    $('.f-controls').hidden = !canAct;
    for (const button of root.querySelectorAll('[data-move]')) {
      button.disabled = !canAct;
      button.setAttribute('aria-pressed', moves[0] === button.dataset.move);
    }
    const risk = engine.risk(me);
    $('.f-risk').classList.toggle('high',risk >= 50);
    $('.f-risk').innerHTML = `<b>✸</b> 爆牌概率 <strong>${risk}%</strong>`;
    if (choosing) {
      center.innerHTML = '<div class="f-clock"><span>◷</span><b class="f-time"></b></div>' +
        (phase === 'locked' ? '<div class="f-locked">全员决策完成，即将发牌</div>' : '');
      paintTimer();
    } else if (phase === 'deal') {
      center.innerHTML = `<div class="f-pointer" style="--turn:${[180,270,0,90][game.target]}deg"></div>`;
    } else if (phase === 'show' || phase === 'end') {
      center.innerHTML = `<div class="f-ribbon"><b>♠</b><span>${phase === 'end' ? '结算阶段' : '第' + turn + '回合 · 发牌阶段'}</span></div>`;
    } else center.innerHTML = '';
    summary.hidden = phase !== 'summary';
    if (!summary.hidden) showSummary();
  }

  function showSummary() {
    const { round, seats:players, order } = game;
    summary.innerHTML = `<div class="f-results">
      <div class="f-heading">${round}轮点数小结 <span>♠ ♥ ♦ ♣</span></div>
      <div class="f-columns">点数<span>本局牌型</span></div>
      ${order.map(i=>{
        const s = players[i];
        return `<div class="f-result ${s.status === 'bust' ? 'out' : ''}">
          <b>${engine.score(s)}</b>${portrait(i)}
          <div class="f-who"><span><small>${i ? 'AI' : '你'}</small> ${names[i]}</span>
          <div>第 ${7 - s.reward} 名${s.status === 'bust' ? ' · 爆牌' : ''}</div></div>
          <div class="f-final-cards">${s.cards.map(card).join('')}</div>
          <strong class="f-reward r${i}"><svg viewBox="0 0 48 48"><use href="#gold-coin"/></svg>+${s.reward}</strong>
        </div>`;
      }).join('')}
      <div class="f-foot"><span>第 ${round} 轮结束　你获得 ${players[0].reward} 金币</span>
        <button data-next="home">返回大厅</button><button data-next="go">下一轮　▶</button>
      </div></div>`;
  }
  function phase(id, ms) {
    game.phase = id;
    game.ms = ms;
    save();
    paint();
  }
  function start() {
    const round = (game?.round || 0) + 1;
    game = { seats:engine.create(), round, turn:1, moves:[], first:Math.floor(Math.random()*4) };
    phase('opening',0);
    beginOpening();
  }
  function firstCard(i) {
    const seat = game.seats[i];
    if (seat.cards.length) return;
    engine.draw(seat);
    paintSeat(seat,i);
    save();
  }
  function beginOpening() {
    if (reduced.matches) return finishOpening();
    opening = window.createFourOpening({root, game, names, card, portrait, icon, firstCard});
    $('.f-skip').hidden = false;
    opening.render(game.ms);
  }
  function finishOpening() {
    opening?.dispose();
    opening = null;
    $('.f-skip').hidden = true;
    for (let i=0; i<4; i++) firstCard(i);
    decide();
  }
  function decide() {
    const players = game.seats;
    if (players.every(s => s.status !== 'active')) return phase('end', 1250);
    game.moves = players.map((s,i)=> i && s.status === 'active' ? engine.ai(s,i,players) : null);
    if (players[0].status !== 'active') phase('locked', 800);
    else phase('decide', 20000);
  }
  function choose(move) {
    if (!['locked','decide'].includes(game.phase) || game.seats[0].status !== 'active') return;
    if (game.moves[0] === move) return;
    game.moves[0] = move;
    audio.play('select');
    phase('locked', game.phase === 'locked' ? game.ms : 3000);
  }
  function fly(i,card,delay=0) {
    if (reduced.matches) return;
    const pile = seats[i].querySelector('.f-pile').getBoundingClientRect();
    const box = card.getBoundingClientRect();
    const dx = (pile.x + pile.width/2 - box.x - box.width/2) / Number(lobby.style.getPropertyValue('--f-scale'));
    const dy = (pile.y + pile.height/2 - box.y - box.height/2) / Number(lobby.style.getPropertyValue('--f-sy'));
    card.animate([
      {translate:dx+'px '+dy+'px',rotate:'-28deg',scale:'.6',opacity:0},
      {translate:(dx*.4)+'px '+(dy*.4-50)+'px',rotate:'-8deg',scale:'1.06',opacity:1, offset:.54},
      {translate:'0 0',rotate:'0deg',scale:'1',opacity:1}
    ], {duration:350, delay, easing:'ease-out',fill:'backwards'});
  }
  function dealOne() {
    const i = game.queue.shift();
    if (i === undefined) {
      if (game.seats.some(s=>s.status === 'active')) game.turn++;
      return decide();
    }
    game.target = i;
    const s = game.seats[i];
    engine.draw(s);
    phase('deal', reduced.matches ? 250 : 660);
    fly(i,seats[i].querySelector('.f-card:last-child'));
    audio.play(s.status === 'bust' ? 'slam' : 'toggle');
  }
  function advance() {
    switch (game.phase) {
      case 'decide':
        game.moves[0] = 'stand';
        phase('locked', 700);
        break;
      case 'locked':
        game.queue = [];
        for (let n=0; n<4; n++) {
          const i = ((game.first ?? 3) + n) % 4;
          if (game.moves[i] === 'stand') game.seats[i].status = 'stand';
          if (game.moves[i] === 'hit') game.queue.push(i);
        }
        audio.play('guard');
        phase('show', 1000);
        break;
      case 'show':
      case 'deal':
        dealOne();
        break;
      case 'end': {
        game.order = engine.settle(game.seats);
        const reward = game.seats[0].reward;
        wallet.changeCoins(reward);
        phase('summary', 0);
        audio.play(reward === 6 ? 'win' : 'credit');
        wallet.collect(reward,$('.r0'));
        break;
      }
    }
  }
  function tick(now) {
    timer = requestAnimationFrame(tick);
    if (!opening && now - lastTime < 70) return;
    const elapsed = Math.max(0, Math.min(250, now - lastTime));
    lastTime = now;
    if (game.phase === 'summary' || document.hidden || document.querySelector('dialog[open]')) return;
    if (opening) {
      game.ms += elapsed;
      if (reduced.matches || opening.render(game.ms)) finishOpening();
      return;
    }
    game.ms -= elapsed;
    if (game.ms <= 0) advance();
    else if (game.phase === 'decide' || game.phase === 'locked') paintTimer();
  }
  function close() {
    cancelAnimationFrame(timer);
    opening?.dispose();
    opening = null;
    save();
    wallet.finishCollection();
    root.hidden = exit.hidden = $('.f-emotes').hidden = true;
    lobby.classList.remove('playing','four-on','four-tall');
    document.querySelector('[data-game="blackjack-four"]').focus({preventScroll:true});
    audio.play('close');
  }
  root.addEventListener('click', e=>{
    if (library.contains(e.target)) return;
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.move) return choose(btn.dataset.move);
    if (btn.dataset.next === 'home') return close();
    audio.play('select');
    if (btn.matches('.f-skip') && opening) return finishOpening();
    if (btn.matches('.f-pile')) return inspectSeat(Number(btn.dataset.seat));
    if (btn.dataset.next === 'go') {
      wallet.finishCollection();
      start();
    } else if (btn.matches('.f-help')) rules.showModal();
    else if (btn.matches('.f-chat')) $('.f-emotes').hidden = !$('.f-emotes').hidden;
    else if (btn.closest('.f-emotes')) {
      $('.f-emotes').hidden = true;
      const bubble = document.createElement('div');
      bubble.className = 'f-bubble';
      bubble.textContent = btn.textContent;
      board.append(bubble);
      setTimeout(()=>bubble.remove(),1500);
    }
  });
  document.addEventListener('keydown', e=>{
    if (root.hidden || document.querySelector('dialog[open]') || e.repeat) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') choose('stand');
    if (e.key === 'ArrowRight') choose('hit');
  });
  window.addEventListener('pagehide',()=>{ if (!root.hidden) save(); });
  return {
    open() {
      exit.onclick = close;
      root.hidden = exit.hidden = false;
      lobby.classList.add('playing','four-on');
      size();
      if (!game || game.phase === 'summary') start();
      else {
        paint();
        if (game.phase === 'opening') beginOpening();
      }
      lastTime = performance.now();
      timer = requestAnimationFrame(tick);
      exit.focus({preventScroll:true});
    },
    refresh() {}
  };
};

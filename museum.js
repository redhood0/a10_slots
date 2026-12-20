'use strict';

(() => {
  const {suits, items, cards, halls, relics, start, phase, preview, turn, restore} = window.Museum;
  const icon = n => `<i class="mu-item" data-icon="${n}" aria-hidden="true" style="--x:${n%4};--y:${Math.floor(n/4)}"></i>`;
  const fmt = n => n.toLocaleString('zh-CN');
  const cardFace = c => `<span class="mu-rank">${c.label}</span><span class="mu-suit">${suits[c.suit]}</span>
    ${icon(c.icon)}<b>${items[c.icon]}</b>`;
  window.museumIcon = () => [14,33,12].map(id =>
    `<span class="mu-card mu-s${cards[id].suit}">${cardFace(cards[id])}</span>`).join('');

  window.createMuseum = function() {
    const table = document.querySelector('#museum');
    const lobby = table.closest('.lobby');
    const exit = document.querySelector('#leave-table');
    const audio = window.lobbySound;
    const key = 'slots.museum.v1';
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const $ = selector => table.querySelector(selector);
    const all = selector => [...table.querySelectorAll(selector)];
    let state, lastPlay, chosen = [], suitSort = false, busy = false, sequence = 0;
    const hall = () => halls[state.owned.length];
    const save = () => {
      try { localStorage.setItem(key,JSON.stringify(state)); } catch {}
    };
    const action = (name,label,style='') =>
      `<button data-mu="${name}" class="mu-btn ${style}">${label}</button>`;
    const wing = '<svg aria-hidden="true"><use href="#wing"/></svg>';
    table.innerHTML = `
      <div class="mu-scene"></div>
      <div class="mu-dust" aria-hidden="true">${Array.from({length:32},(_,i) =>
        `<i style="left:${i*37%100}%;top:${i*13%95}%;animation-delay:-${i*1.7}s"></i>`).join('')}</div>
      <div class="mu-brand">博物牌<small>夜展</small></div>
      <button data-mu="rules" class="mu-help">玩法 · 牌谱</button>
      <div class="mu-goal mu-plaque"></div>
      <div class="mu-cabinet mu-plaque"></div>
      <div class="mu-stage" aria-hidden="true"></div>
      <div class="mu-readout" role="status"></div>
      <div class="mu-hand" aria-label="手牌"></div>
      <div class="mu-bar">
        ${action('sort','', 'mu-small')}
        ${action('play','', 'mu-teal')}
        ${action('swap','', 'mu-red')}
        ${action('deck','', 'mu-small')}
      </div>
      <div class="mu-result" hidden></div>
      <dialog class="mu-dialog" aria-label="博物牌说明"></dialog>`;
    const dialog = $('.mu-dialog');
    const card = (c,active) => {
      const label = `${suits[c.suit]} ${c.label} ${items[c.icon]} · ${c.value} 点`;
      const attrs = `class="mu-card mu-s${c.suit}" data-id="${c.id}"`;
      return active
        ? `<button ${attrs} title="${label}" aria-label="${label}" aria-pressed="${chosen.includes(c.id)}">${cardFace(c)}</button>`
        : `<span ${attrs}>${cardFace(c)}</span>`;
    };
    function drawHand(newCards) {
      const ids = [...state.hand].sort((a,b) => {
        const x = cards[a], y = cards[b];
        return suitSort ? x.suit-y.suit || y.rank-x.rank : y.rank-x.rank || x.suit-y.suit;
      });
      chosen = ids.filter(id => chosen.includes(id));
      $('.mu-hand').innerHTML = ids.map(id => card(cards[id],true)).join('');
      all('.mu-hand button').forEach((el,i) => {
        el.style.setProperty('--angle', (i-3.5)*1.7+'deg');
        el.style.setProperty('--arc', (i-3.5)**2 * .18+'cqh');
        if (!reduced.matches && newCards.includes(+el.dataset.id)) {
          el.animate([{transform:'translate(110%,48%) rotate(22deg) scale(.65)',opacity:0},
            {transform:'none',opacity:1}],{duration:280,delay:i*32,fill:'backwards',easing:'ease-out'});
        }
      });
      $('[data-mu=sort]').textContent = suitSort ? '按点数排' : '按类别排';
      $('[data-mu=deck]').innerHTML = `<svg aria-hidden="true"><use href="#pk-deck"/></svg>牌库 ${state.deck.length}`;
    }
    function dashboard() {
      const {name,target,suit} = hall();
      $('.mu-goal').innerHTML = `<div class="mu-heading">第${'一二三四五'[state.owned.length]}厅 · ${name}</div>
        <div class="mu-total"><strong>${fmt(state.score)}</strong> / ${fmt(target)}</div>
        <div class="mu-meter"><i style="width:${Math.min(100,state.score/target*100)}%"></i></div>
        <div class="mu-feature">${icon(suit === null ? 1 : suit*4)}
          ${suit === null ? '全类' : suits[suit]}计分每张 <b>+${suit === null ? 6 : 12}</b></div>`;
      $('.mu-cabinet').innerHTML = `<div class="mu-heading">${wing}馆藏图鉴${wing}</div>
        <div class="mu-stamps">${suits.map((s,i) =>
          `<span data-suit="${i}" class="mu-s${i} ${state.collected.includes(i)?'lit':''}">${s}</span>`).join('')}</div>
        <div class="mu-set">${state.collected.length===4?'已集齐':'集齐四类'} · 倍率 <b>+3</b></div>
        <button data-mu="owned">珍藏 ${state.owned.length}/4 ${state.owned.map(i=>icon(relics[i].icon)).join('')} ›</button>`;
    }
    function formula(name,points,mult,total) {
      $('.mu-readout').innerHTML = `<b>${name}</b><span class="mu-pts">${points}</span>×<span class="mu-mult">${mult}</span>
        <strong>+${fmt(total)}</strong>`;
    }
    function updateSelection() {
      const score = preview(state,chosen);
      for (const el of all('.mu-hand button')) {
        const id = +el.dataset.id, picked = chosen.includes(id);
        el.setAttribute('aria-pressed',picked);
        el.classList.toggle('mu-extra',picked && !score?.hand.scoring.includes(cards[id]));
        el.disabled = !picked && chosen.length === 5;
      }
      if (score) formula(score.hand.name,score.points,score.mult,score.total);
      else if (lastPlay) $('.mu-readout').innerHTML =
        `上手 · ${lastPlay.hand.name} <b>${lastPlay.points} × ${lastPlay.mult}</b><strong>+${fmt(lastPlay.total)}</strong>`;
      else $('.mu-readout').innerHTML = `${wing}选 1–5 张牌，组合牌型得分${wing}`;
      const play = $('[data-mu=play]'), swap = $('[data-mu=swap]');
      play.innerHTML = `出牌 <b>${state.plays}</b>`;
      swap.innerHTML = `换牌 <b>${state.swaps}</b>`;
      play.disabled = !score;
      swap.disabled = !score || !state.swaps;
      all('.mu-stamps span').forEach((el,i) => el.classList.toggle('pending',
        !state.collected.includes(i) && Boolean(score?.collected.includes(i))));
    }
    function resultPanel() {
      const panel = $('.mu-result'), status = phase(state);
      panel.hidden = status === 'playing';
      for (const el of all('.mu-help,.mu-cabinet,.mu-hand,.mu-bar')) el.inert = !panel.hidden;
      if (panel.hidden) return;
      const choose = status === 'choose';
      const title = choose ? '展览成功' : status === 'win' ? '五厅圆满' : '展览未达标';
      const next = halls[state.owned.length+1];
      panel.innerHTML = `<div class="mu-summary mu-plaque">
        <div class="mu-headline">${wing}${title}${wing}</div>
        <p>${hall().name}　<strong>${fmt(state.score)}</strong> / ${fmt(hall().target)}</p>
        ${choose ? `<p>任选一件珍藏，效果持续至本局结束</p>
          <div class="mu-choices">${state.offers.map(id => {
            const {icon:n,text} = relics[id];
            return `<button data-relic="${id}">${icon(n)}<b>${items[n]}</b><span>${text}</span></button>`;
          }).join('')}</div>
          <small>下一厅 · ${next.name}　目标 ${fmt(next.target)}</small>` :
          `<div class="mu-end">${action('leave','返回大厅')}${action('again','再来一局','mu-teal')}</div>`}
        </div>`;
    }
    function render(newCards = state.hand) {
      busy = false;
      table.classList.remove('mu-busy');
      $('.mu-stage').replaceChildren();
      dashboard();
      drawHand(newCards);
      updateSelection();
      resultPanel();
    }

    function showInfo(which) {
      let text, title;
      if (which === 'deck') {
        title = '剩余牌库 · '+state.deck.length;
        text = suits.map((s,i) => `<div class="mu-deck mu-s${i}"><b>${s}</b>${cards.filter(c=>c.suit===i)
          .map(c=>`<span class="${state.deck.includes(c.id)?'left':''}">${c.label}</span>`).join('')}</div>`).join('')+
          '<p>亮色为还可以抽到的牌，按点数排列。</p>';
      } else if (which === 'owned') {
        title = '我的珍藏';
        text = state.owned.map(id => {
          const {icon:n,text} = relics[id];
          return `<div class="mu-owned">${icon(n)}<b>${items[n]}</b>${text}</div>`;
        }).join('') || '<p>每过一厅可挑选一件珍藏，后续展厅自动生效。</p>';
      } else {
        title = '博物牌 · 玩法';
        const examples = ['最高单张','两张同点','两组对子','三张同点','五张连号','五张同类','三条加对子','四张同点','同类顺子'];
        text = `<p>连续通过五厅即获胜。每厅重新洗牌，出牌 4 次、换牌 3 次。每次选 1–5 张，打出或换掉后补至 8 张。换牌不消耗出牌次数。</p>
          <p>得分 =（牌型底分 + 计分牌点数 + 加分）× 倍率。J、Q、K 算 10 点，A 算 11 点，可接在 2 前或 K 后。暗下的选牌随手打出，不计分。</p>
          <p>四类藏品相当于四种花色。每厅主推类别有加分。计分牌会点亮图鉴，集齐四类从当手起倍率 +3，进入下一厅重置。</p>
          <div class="mu-types">${window.MuseumHands.types.map(({name,base,mult},i)=>
            `<div><b>${name}</b>${examples[i]}<strong>${base} × ${mult}</strong></div>`).join('')}</div>
          <p>不消耗金币，自动保存进度。每厅达标后可选一件珍藏，最后一厅达标即通关。</p>`;
      }
      dialog.innerHTML = `<div class="mu-headline">${title}</div>${text}
        <form method="dialog">${action('back','继续游戏','mu-teal')}</form>`;
      dialog.showModal();
      dialog.scrollTop = 0;
      audio.play('select');
    }
    dialog.onclick = e => { if (e.target === dialog) dialog.close(); };
    dialog.onclose = () => audio.play('close');

    function pulse(el) {
      el.animate([{scale:'1'},{scale:'1.2',rotate:'-3deg',filter:'brightness(1.6)'},{scale:'1'}],
        {duration:240,easing:'ease-out'});
    }
    function burst(el) {
      const rect = el.getBoundingClientRect(), area = table.getBoundingClientRect();
      for (let i=0; i<18; i++) {
        const spark = document.createElement('i');
        spark.className = 'mu-spark';
        spark.style.left = rect.left-area.left + rect.width/2+'px';
        spark.style.top = rect.top-area.top + rect.height/2+'px';
        table.append(spark);
        const distance = area.height*(.045+Math.random()*.115);
        const x = Math.cos(i*2.4)*distance, y = Math.sin(i*2.4)*distance;
        spark.animate([{transform:'scale(0)'},{transform:`translate(${x}px,${y}px) rotate(90deg)`,offset:.55},
          {transform:`translate(${x*1.2}px,${y*1.2+18}px) scale(0)`}],{duration:470}).onfinish = () => spark.remove();
      }
    }
    const sleep = ms => new Promise(resolve=>setTimeout(resolve,ms));
    async function perform(swap) {
      const selected = all('.mu-hand [aria-pressed=true]');
      const result = turn(state,chosen,swap);
      if (!result) return;
      lastPlay = swap ? null : result;
      const fresh = state.hand.slice(-chosen.length);
      // Commit before starting animation so leaving or refreshing never replays a hand.
      save();
      busy = true;
      const token = ++sequence;
      table.classList.add('mu-busy');
      audio.play(swap ? 'shuffle' : 'flip');
      if (!reduced.matches && swap) {
        selected.forEach(el => el.animate({transform:['none','translateY(70%) rotate(16deg)'],opacity:[1,0]},
          {duration:200,fill:'forwards'}));
        await sleep(205);
        if (sequence !== token) return;
      } else if (!reduced.matches) {
        const stage = $('.mu-stage');
        stage.innerHTML = chosen.map(id => card(cards[id],false)).join('');
        all('.mu-stage .mu-card').forEach((el,i) => {
          const from = selected[i].getBoundingClientRect(), to = el.getBoundingClientRect();
          if (!result.hand.scoring.includes(cards[chosen[i]])) el.classList.add('mu-extra');
          el.animate([{transform:`translate(${from.x-to.x}px,${from.y-to.y}px) scale(1.2)`},
            {transform:'none'}],{duration:240,easing:'ease-out'});
        });
        let points = result.hand.base, mult = result.hand.mult;
        formula(result.hand.name,points,mult,points*mult);
        await sleep(245);
        if (sequence !== token) return;
        for (const [i,step] of result.steps.entries()) {
          points += step.points;
          mult += step.mult;
          formula(result.hand.name,points,mult,points*mult);
          const cardEl = step.card === undefined ? null : $(`.mu-stage [data-id="${step.card}"]`);
          const el = cardEl || $(step.catalog ? '.mu-set' : '[data-mu=owned]');
          if (cardEl) $(`[data-suit="${cards[step.card].suit}"]`).classList.add('lit');
          pulse(el);
          pulse($(step.mult ? '.mu-mult' : '.mu-pts'));
          const pop = document.createElement('span');
          pop.className = 'mu-pop';
          const name = cardEl || step.catalog ? '' : items[relics[step.relic].icon]+' ';
          pop.textContent = name + [step.points && '+'+step.points,step.mult && '倍率 +'+step.mult].filter(Boolean).join(' ');
          el.append(pop);
          pop.onanimationend = () => pop.remove();
          audio.play(cardEl ? 'museum'+i : 'credit');
          await sleep(cardEl ? 180 : 340);
          if (sequence !== token) return;
        }
        const total = $('.mu-readout strong');
        burst(total);
        pulse(total);
        dashboard();
        pulse($('.mu-total strong'));
        audio.play('slam');
        await sleep(430);
        if (sequence !== token) return;
      }
      chosen = [];
      render(fresh);
      const status = phase(state);
      if (status !== 'playing') audio.play(status === 'loss' ? 'loss' : status === 'win' ? 'win' : 'gong');
    }

    function close() {
      sequence++;
      chosen = [];
      table.hidden = exit.hidden = true;
      lobby.classList.remove('playing','mu-on');
      document.querySelector('[data-game=museum]').focus({preventScroll:true});
      audio.play('close');
    }
    function begin(owned) {
      chosen = [];
      lastPlay = null;
      state = start(owned);
      save();
      render();
      audio.play('shuffle');
    }
    table.addEventListener('click',e => {
      const button = e.target.closest('button');
      if (!button || busy || button.disabled || dialog.contains(button)) return;
      const {mu,id,relic} = button.dataset;
      const status = phase(state);
      if (mu === 'leave') return close();
      if (mu === 'again' && ['win','loss'].includes(status)) return begin([]);
      if (relic !== undefined && status === 'choose' && state.offers.includes(+relic)) {
        return begin([...state.owned,+relic]);
      }
      if (['rules','owned','deck'].includes(mu)) return showInfo(mu);
      if (status !== 'playing') return;
      if (mu === 'play' || mu === 'swap') return perform(mu === 'swap');
      if (mu === 'sort') {
        suitSort = !suitSort;
        drawHand([]);
      } else if (id !== undefined) {
        button.setAttribute('aria-pressed',!chosen.includes(+id));
        chosen = all('.mu-hand [aria-pressed=true]').map(el => +el.dataset.id);
      }
      updateSelection();
      audio.play('land');
    });
    document.addEventListener('keydown',e => {
      if (!table.hidden && e.key === 'Escape' && !document.querySelector('dialog[open]')) close();
    });
    return {
      open() {
        exit.onclick = close;
        lastPlay = null;
        table.hidden = exit.hidden = false;
        lobby.classList.add('playing','mu-on');
        try { state = restore(JSON.parse(localStorage.getItem(key))) || state; } catch {}
        if (!state) begin([]);
        else render();
        exit.focus({preventScroll:true});
      },
      refresh() {}
    };
  };
})();

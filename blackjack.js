'use strict';

window.createBlackjack = function (wallet) {
  const $ = selector => document.querySelector(selector);
  const table = $('#blackjack');
  const exit = $('#leave-table');
  const controls = $('.pk-controls');
  const audio = window.lobbySound;
  const speech = $('.pk-speech');
  const lines = {
    welcome: ['欢迎入座，祝你好运！', '欢迎来玩 21 点！', '来得正好，请入座！'],
    win: ['恭喜，这局你赢啦！', '漂亮！这局拿下了！', '好牌！恭喜你！'],
    loss: ['别灰心，下局看你的！', '差点运气，祝下局好运！', '这局可惜啦，下局加油！']
  };
  let speechTimer;
  function speak(event) {
    clearTimeout(speechTimer);
    const choices = lines[event];
    speech.textContent = choices ? choices[Math.floor(Math.random() * choices.length)] : '';
    if (choices) speechTimer = setTimeout(() => speak(), 4000);
  }
  const key = 'slots.pk.round';
  const fmt = n => n.toLocaleString('zh-CN');
  const ranks = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
  const value = c => Math.min(10, c % 13 + 1);
  const stakes = [10, 50, 100, 500, 1000];
  let bet = 100;
  let round = null;
  let timeout;
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved && stakes.includes(saved.bet) && saved.hands?.length && saved.deck?.length) {
      round = saved;
      bet = saved.bet;
    }
  } catch {}

  function score(cards) {
    const sum = cards.reduce((s, c) => s + value(c), 0);
    return sum <= 11 && cards.some(c => value(c) === 1) ? sum + 10 : sum;
  }

  function deal() {
    if (!wallet.changeCoins(-bet)) return;
    speak();
    const deck = Array.from({ length: 52 }, (_, i) => i);
    for (let i = 51; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    const player = deck.splice(-4);
    round = { deck, dealer: [player[1], player[3]], hands: [{ cards: [player[0], player[2]], stake: bet }],
      bet, index: 0, insurance: 0, phase: 'play' };
    if (value(round.dealer[0]) === 1) round.phase = 'insurance';
    else peek();
  }

  function peek() {
    round.phase = score(round.dealer) === 21 || score(round.hands[0].cards) === 21 ? 'dealer' : 'play';
  }

  function advance() {
    const r = round;
    r.index++;
    while (r.index < r.hands.length && score(r.hands[r.index].cards) === 21) r.index++;
    if (r.index >= r.hands.length) r.phase = 'dealer';
  }

  function settle() {
    const r = round;
    const house = score(r.dealer);
    const houseBJ = house === 21 && r.dealer.length === 2;
    let returned = houseBJ ? 3 * r.insurance : 0;
    let cost = r.insurance;
    for (const hand of r.hands) {
      const points = score(hand.cards);
      const natural = points === 21 && hand.cards.length === 2 && r.hands.length === 1;
      let rate;
      if (points > 21) rate = -1;
      else if (houseBJ) rate = natural ? 0 : -1;
      else if (natural) rate = 1.5;
      else rate = house > 21 ? 1 : Math.sign(points - house);
      hand.net = hand.stake * rate;
      cost += hand.stake;
      returned += hand.stake + hand.net;
    }
    r.net = returned - cost;
    r.phase = 'done';
    speak(r.net > 0 ? 'win' : r.net < 0 ? 'loss' : null);
    if (returned) wallet.changeCoins(returned);
    audio.play(r.net > 0 ? 'win' : r.net < 0 ? 'loss' : 'close');
  }

  function dealerTurn() {
    const r = round;
    const live = r.hands.some(h => score(h.cards) <= 21);
    const natural = r.hands.length === 1 && r.hands[0].cards.length === 2 && score(r.hands[0].cards) === 21;
    if (live && !natural && score(r.dealer) < 17) {
      r.dealer.push(r.deck.pop());
      audio.play('toggle');
    } else settle();
    update();
    if (r.phase === 'done' && r.net > 0) wallet.collect(r.net, $('.pk-prize'));
  }

  function update() {
    clearTimeout(timeout);
    try {
      if (round && round.phase !== 'done') localStorage.setItem(key, JSON.stringify(round));
      else localStorage.removeItem(key);
    } catch {}
    const previous = new Set(Array.from(table.querySelectorAll('.playing-card'), el => el.dataset.card));
    render();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      let delay = 0;
      for (const el of table.querySelectorAll('.playing-card')) {
        if (previous.has(el.dataset.card)) continue;
        el.animate([{ transform: 'translate(45%, -40%) rotate(10deg)', opacity: 0 },
          { transform: 'none', opacity: 1 }], { duration: 210, delay, easing: 'ease-out', fill: 'backwards' });
        delay += 55;
      }
    }
    if (round?.phase === 'dealer' && !table.hidden) timeout = setTimeout(dealerTurn, 640);
  }

  function play(action) {
    const r = round;
    if (r.phase === 'insurance') {
      if (action === 'insure') {
        if (!wallet.changeCoins(-bet / 2)) return;
        r.insurance = bet / 2;
      }
      peek();
      return;
    }
    const hand = r.hands[r.index];
    const cards = hand.cards;
    if (action === 'stand') return advance();
    if (action === 'split') {
      if (!wallet.changeCoins(-bet)) return;
      r.hands.push({ cards: [cards.pop(), r.deck.pop()], stake: bet });
      cards.push(r.deck.pop());
      if (value(cards[0]) === 1) r.phase = 'dealer';
      else if (score(cards) === 21) advance();
      return;
    }
    if (action === 'double') {
      if (!wallet.changeCoins(-hand.stake)) return;
      hand.stake *= 2;
    }
    cards.push(r.deck.pop());
    if (score(cards) >= 21 || action === 'double') advance();
  }

  function card(c) {
    if (c === null) return '<span class="playing-card back" aria-label="暗牌">♠</span>';
    const suit = Math.floor(c / 13);
    const symbol = '♠♥♦♣'[suit];
    const face = ranks[c % 13];
    const corner = '<b>' + face + '<br>' + symbol + '</b>';
    return '<span data-card="' + c + '" class="playing-card suit-' + suit + '" aria-label="' +
      ['黑桃','红桃','方块','梅花'][suit] + face + '">' + corner + '<i>' + symbol + '</i>' + corner + '</span>';
  }

  function row(cards, label, active = false) {
    return '<div class="pk-hand' + (active ? ' current' : '') + '"><div class="pk-cards" style="--count:' +
      cards.length + '">' + cards.map(card).join('') + '</div><span class="score">' + label + '</span></div>';
  }
  function action(id, text, disabled = false, style = '') {
    return '<button class="pk-action ' + style + '" data-act="' + id + '"' +
      (disabled ? ' disabled' : '') + '>' + text + '</button>';
  }
  const signed = n => (n > 0 ? '+' : '') + fmt(n);
  function result(r) {
    let title = r.net > 0 ? '你赢了' : r.net < 0 ? '本局落败' : '平局';
    if (r.hands.length === 1) {
      const cards = r.hands[0].cards;
      if (score(cards) > 21) title = '你爆牌了';
      else if (score(r.dealer) > 21) title = '荷官爆牌';
      else if (score(r.dealer) === 21 && r.dealer.length === 2) title = '荷官黑杰克';
      else if (score(cards) === 21 && cards.length === 2) title = '黑杰克';
    } else title = '两手合计';
    return title;
  }

  function render() {
    const r = round;
    const status = $('.pk-status');
    const dealer = $('#dealer-row');
    const hands = $('#hands');
    const phase = r?.phase || 'bet';
    const enough = wallet.balance >= bet;
    table.dataset.phase = phase;
    if (!r) {
      dealer.innerHTML = row([null, null], '荷官');
      status.textContent = '黑杰克赔 3:2　·　荷官 17 点停牌';
      hands.innerHTML = '<div class="pk-chips">' + stakes.map(n =>
        '<button data-chip="' + n + '" aria-pressed="' + (n === bet) + '">' + fmt(n) + '</button>').join('') + '</div>';
      controls.innerHTML = enough ? action('deal', '下注 ' + fmt(bet) + ' · 发牌') : action('topup', '余额不足 · 去充值');
      return;
    }
    const hidden = phase === 'play' || phase === 'insurance';
    const visible = hidden ? r.dealer.slice(0, 1) : r.dealer;
    dealer.innerHTML = row(hidden ? [...visible, null] : visible, '荷官 · ' + score(visible) + ' 点');
    hands.innerHTML = r.hands.map((h, i) => {
      const name = r.hands.length === 1 ? '你' : '第' + (i + 1) + '手';
      const caption = phase === 'done' ? signed(h.net) : '注 ' + fmt(h.stake);
      return row(h.cards, name + ' · ' + score(h.cards) + ' 点　' + caption, phase === 'play' && r.index === i);
    }).join('');
    if (phase === 'insurance') {
      status.textContent = '荷官明牌为 A · 是否买保险？';
      controls.innerHTML = action('pass', '不买', false, 'dark') + action('insure', '保险 ' + bet / 2, wallet.balance < bet / 2);
    } else if (phase === 'play') {
      const cards = r.hands[r.index].cards;
      status.textContent = (r.insurance ? '保险未中　' : '') + (r.hands.length === 1 ? '轮到你了' : '请操作第 ' + (r.index + 1) + ' 手');
      controls.innerHTML = action('hit','要牌') + action('stand','停牌',false,'red') +
        action('double','加倍',cards.length !== 2 || !enough,'dark') +
        action('split','分牌',r.hands.length !== 1 || cards.length !== 2 || !enough || value(cards[0]) !== value(cards[1]),'dark');
    } else if (phase === 'dealer') {
      status.textContent = '荷官开牌';
      controls.innerHTML = '';
    } else {
      status.textContent = result(r);
      const prize = document.createElement('span');
      prize.className = 'pk-prize';
      prize.textContent = r.net ? signed(r.net) + ' 金币' : '不输不赢';
      status.append(prize);
      controls.innerHTML = action('reset', '调整下注', false, 'dark') +
        (enough ? action('deal','再来一局 · ' + fmt(bet)) : action('topup','去充值'));
    }
  }

  controls.addEventListener('click', e => {
    const id = e.target.dataset.act;
    if (!id || e.target.disabled) return;
    audio.play('select');
    if (id === 'topup') return $('.balance').click();
    if (id === 'deal') deal();
    else if (id === 'reset') {
      speak();
      wallet.finishCollection();
      round = null;
    }
    else play(id);
    update();
  });
  $('#hands').addEventListener('click', e => {
    if (!e.target.dataset.chip) return;
    bet = Number(e.target.dataset.chip);
    audio.play('toggle');
    render();
  });
  $('.pk-help').onclick = () => $('#pk-rules').showModal();
  function close() {
    speak();
    clearTimeout(timeout);
    wallet.finishCollection();
    table.hidden = exit.hidden = true;
    $('.lobby').classList.remove('playing');
    $('[data-game="blackjack-pk"]').focus({ preventScroll: true });
    audio.play('close');
  }
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !table.hidden && !$('dialog[open]')) close();
  });
  return {
    open() {
      exit.onclick = close;
      table.hidden = exit.hidden = false;
      speak('welcome');
      $('.lobby').classList.add('playing');
      if (!round || round.phase === 'done') {
        round = null;
        bet = 100;
      }
      update();
      exit.focus({ preventScroll: true });
    },
    refresh() { if (!table.hidden) render(); }
  };
};

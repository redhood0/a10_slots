(() => {
  'use strict';

  // Sprite coordinates use the original sheet. New entries can also use a standalone image.
  const games = [
    { id: 'blackjack-pk', name: '21点（PK）', theme: 'sapphire', sprite: [0, 0], create: window.createBlackjack },
    { id: 'blackjack-four', name: '21点（4人场）', theme: 'jade', sprite: [1, 0], create: window.createFour },
    { id: 'dice', name: '掷骰子', theme: 'ruby', sprite: [2, 0], create: window.createDice },
    { id: 'paigow', name: '牌九', theme: 'ink', sprite: [0, 1], create: window.createPaiGow },
    { id: 'museum', name: '博物牌', theme: 'amber', create: window.createMuseum, renderIcon: window.museumIcon },
    { id: 'crickets', name: '斗蛐蛐', theme: 'amethyst', sprite: [2, 1], create: window.createCrickets }
  ];

  const audio = window.lobbySound;
  const template = document.querySelector('#game-template');
  const grid = document.querySelector('.games');
  const dialog = document.querySelector('#game-dialog');
  const recharge = document.querySelector('#recharge');

  function showGame(game, art) {
    audio.play('select');
    if (game.table) return game.table.open();
    dialog.querySelector('.prop').replaceWith(art.cloneNode());
    dialog.querySelector('h3').textContent = game.name;
    dialog.showModal();
  }

  for (const game of games) {
    const tile = template.content.firstElementChild.cloneNode(true);
    const art = tile.querySelector('.prop');
    tile.dataset.game = game.id;
    if (game.create) tile.removeAttribute('aria-haspopup');
    tile.classList.add(game.theme);
    tile.querySelector('.caption span').textContent = game.name;
    if (game.renderIcon) {
      art.classList.add('single');
      art.innerHTML = game.renderIcon();
    } else if (game.sprite) {
      const [x, y] = game.sprite;
      art.style.setProperty('--position', x * 50 + '% ' + y * 100 + '%');
    } else {
      art.style.backgroundImage = 'url("' + game.icon + '")';
      art.classList.add('single');
    }
    tile.addEventListener('pointerenter', e => {
      if (e.pointerType === 'mouse' && !dialog.open && !recharge.open) audio.play('hover');
    });
    tile.addEventListener('click', () => showGame(game, art));
    grid.append(tile);
  }

  for (const modal of [dialog, recharge, document.querySelector('#pk-rules'), document.querySelector('#cricket-rules'), document.querySelector('#four-rules'), document.querySelector('#dice-rules')]) {
    modal.addEventListener('click', e => {
      if (e.target === modal) modal.close();
    });
    modal.addEventListener('close', () => audio.play('close'));
  }

  const balance = document.querySelector('.balance');
  const coins = document.querySelector('#coins');
  const shopCoins = document.querySelector('#shop-coins');
  const packs = recharge.querySelector('.packs');
  const receipt = recharge.querySelector('.receipt');
  const coinKey = 'slots.lobby.coins';
  const format = new Intl.NumberFormat('zh-CN');
  const startingCoins = 1000;
  let total = startingCoins;
  let receiptTimer;
  let collection;

  function finishCollection() {
    if (!collection) return;
    cancelAnimationFrame(collection.frame);
    collection.tokens.forEach(token => token.remove());
    balance.classList.remove('collecting');
    coins.textContent = format.format(total);
    collection = null;
  }

  // The wallet has settled. Only animate the profit shown in the header.
  function collect(profit, source) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const start = total - profit;
    coins.textContent = format.format(start);
    const from = source.getBoundingClientRect();
    const icon = balance.querySelector('.coin-icon');
    const to = icon.getBoundingClientRect();
    const size = Math.max(19, to.width * .76);
    const dx = to.x + to.width / 2 - from.x - from.width / 2;
    const dy = to.y + to.height / 2 - from.y - from.height / 2;
    const tokens = Array.from({ length: 13 }, () => {
      const token = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      token.setAttribute('viewBox', '0 0 48 48');
      token.setAttribute('aria-hidden', 'true');
      token.classList.add('payout-coin');
      token.innerHTML = '<use href="#gold-coin"/>';
      Object.assign(token.style, {
        left: from.x + (from.width - size) / 2 + 'px',
        top: from.y + (from.height - size) / 2 + 'px',
        width: size + 'px', height: size + 'px', opacity: 0
      });
      document.body.append(token);
      return token;
    });
    const begin = performance.now();
    const flight = 430, stagger = 41;
    let lastPulse = -1;
    function animate(now) {
      const elapsed = now - begin;
      tokens.forEach((token, i) => {
        const t = (elapsed - i * stagger) / flight;
        if (t <= 0) return;
        if (t >= 1) return token.remove();
        const arc = 4 * t * (1 - t);
        const x = dx * t + size * arc * Math.sin(i * 2.4);
        const y = dy * t - arc * (Math.abs(dy) * .27 + size * Math.cos(i * 2.4));
        const spin = .16 + .84 * Math.abs(Math.cos(3 * Math.PI * t));
        token.style.opacity = Math.min(1, t * 9);
        token.style.transform = `translate(${x}px,${y}px) rotate(${t * 360}deg) scale(${spin},1)`;
      });
      const arrived = (elapsed - flight) / stagger;
      if (arrived >= 0) {
        balance.classList.add('collecting');
        const progress = Math.min(1, arrived / (tokens.length - 1));
        coins.textContent = format.format(start + Math.floor(profit * progress));
        const pulse = Math.floor(arrived / 3);
        if (pulse !== lastPulse) {
          lastPulse = pulse;
          icon.animate({ transform: ['scale(1)', 'scale(1.24)', 'scale(1)'] }, 150);
        }
        if (progress === 1) return finishCollection();
      }
      collection.frame = requestAnimationFrame(animate);
    }
    collection = { tokens, frame: requestAnimationFrame(animate) };
  }
  window.addEventListener('resize', finishCollection);

  function loadCoins() {
    total = startingCoins;
    try {
      const stored = localStorage.getItem(coinKey);
      if (stored !== null && Number.isSafeInteger(Number(stored)) && Number(stored) >= 0) {
        total = Number(stored);
      }
    } catch {
      // Storage may be disabled for local files.
    }
    renderCoins();
  }

  function renderCoins() {
    finishCollection();
    const value = format.format(total);
    coins.textContent = shopCoins.textContent = value;
    balance.setAttribute('aria-label', '模拟充值金币，当前余额 ' + value);
  }

  function changeCoins(amount) {
    if (total + amount < 0) return false;
    total += amount;
    renderCoins();
    try {
      localStorage.setItem(coinKey, String(total));
    } catch {
      // Keep the balance in memory for this visit.
    }
    return true;
  }

  function refreshTables() {
    for (const game of games) game.table?.refresh();
  }

  function addCoins(amount) {
    changeCoins(amount);
    refreshTables();
    audio.play('coinGain');
    receipt.textContent = '已到账 ' + format.format(amount) + ' 金币 · 未扣款';
    clearTimeout(receiptTimer);
    receiptTimer = setTimeout(() => { receipt.textContent = ''; }, 1800);
  }

  // Simulated yuan prices, with ten coins per yuan.
  const prices = [6, 30, 68, 98, 128, 198, 328, 648];
  prices.forEach((price, index) => {
    const amount = price * 10;
    const pack = document.createElement('button');
    pack.className = 'pack';
    const sprite = [null, 0, 1, 2, 3, 3, 4, 5][index];
    const art = document.createElement('span');
    art.className = 'treasure';
    art.setAttribute('aria-hidden', 'true');
    if (sprite === null) {
      art.innerHTML = '<svg viewBox="0 0 48 48"><use href="#gold-coin"/></svg>';
    } else {
      art.style.setProperty('--position', (sprite % 3) * 50 + '% ' + Math.floor(sprite / 3) * 100 + '%');
      art.classList.add('illustrated');
      if (price === 198) art.classList.add('double');
    }
    pack.innerHTML = '<span class="amount">+' + format.format(amount) +
      '<small>金币</small></span><span class="price">¥' + price + '</span>';
    pack.prepend(art);
    pack.addEventListener('click', () => addCoins(amount));
    packs.append(pack);
  });
  balance.addEventListener('click', () => {
    audio.play('select');
    receipt.textContent = '';
    recharge.showModal();
  });
  recharge.querySelector('.dismiss').addEventListener('click', () => recharge.close());
  window.addEventListener('storage', event => {
    if (event.key === coinKey) {
      loadCoins();
      refreshTables();
    }
  });
  loadCoins();
  const wallet = { get balance() { return total; }, changeCoins, collect, finishCollection };
  for (const game of games) {
    if (game.create) game.table = game.create(wallet);
  }

  const sound = document.querySelector('#sound');
  const fullscreen = document.querySelector('#fullscreen');
  function updateControls() {
    sound.setAttribute('aria-pressed', audio.enabled);
    sound.title = audio.enabled ? '关闭音效' : '开启音效';
    fullscreen.setAttribute('aria-pressed', Boolean(document.fullscreenElement));
    fullscreen.title = document.fullscreenElement ? '退出全屏' : '进入全屏';
  }
  sound.addEventListener('click', () => {
    audio.setEnabled(!audio.enabled);
    audio.play('toggle');
    updateControls();
  });
  fullscreen.hidden = !document.fullscreenEnabled;
  fullscreen.addEventListener('click', async () => {
    audio.play('toggle');
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      const notice = document.querySelector('.notice');
      notice.textContent = '当前窗口无法切换全屏';
      setTimeout(() => { notice.textContent = ''; }, 2500);
    }
  });
  document.addEventListener('fullscreenchange', updateControls);
  updateControls();
})();

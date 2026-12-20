'use strict';

window.createCrickets = function(wallet) {
  const $ = s => document.querySelector(s);
  const root = $('#crickets'), lobby = $('.lobby'), exit = $('#leave-table');
  const modal = $('#cricket-rules'), sound = window.lobbySound;
  const game = window.cricketEngine, art = window.cricketArt;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const key = 'slots.crickets.v1';
  const fmt = n => n.toLocaleString('zh-CN');
  const roundNames = ['第一阵','第二阵','决胜阵'];
  const impact = 870, interval = 1350;
  const teamNames = ['我方','对手'];
  let m = game.fresh(), paused = false, auto = true, speed = 1;
  let frame, previous, clock = 0, grassTime = Infinity;

  const ongoing = match => match.phase === 'fight' || match.phase === 'round' ||
    (match.phase === 'pick' && match.used?.length > 0);
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved && game.stakes.includes(saved.stake) && saved.order?.length === 3 &&
        ongoing(saved) && game.pair(saved).every(Boolean) &&
        saved.history?.every(record=>record.stats && record.ids && record.log) &&
        (saved.phase==='pick' || (saved.tactics && saved.bugs?.length===2))) {
      m = saved;
      auto = m.auto !== false;
      speed = m.speed === 2 ? 2 : 1;
    }
  } catch {}
  function save() {
    try {
      if (!ongoing(m)) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify({...m, auto, speed}));
    } catch { /* Keep playing in memory if storage is unavailable. */ }
  }

  const wing = '<svg aria-hidden="true"><use href="#wing"/></svg>';
  const coin = '<svg viewBox="0 0 48 48" aria-hidden="true"><use href="#gold-coin"/></svg>';
  const pot = (bug,i) => {
    const tag = i ? 'div' : 'button';
    return `<${tag} class="cc-pot" data-id="${bug.id}" ${i?'':'data-pick="'+bug.id+'"'}
      aria-label="${bug.name}，${bug.type}，绝招${bug.move}">
      <canvas aria-hidden="true"></canvas><span><b>${bug.name}</b><small>${bug.type}</small></span>
    </${tag}>`;
  };
  const team = i => `<div class="cc-side cc-${i}">
    <div class="cc-hud">
      <div class="cc-name"><small>${teamNames[i]}</small><b></b><em></em></div>
      ${['体力','斗性'].map(label=>`<div class="cc-meter"><span>${label}</span><i><u></u></i><strong></strong></div>`).join('')}
    </div>
    <div class="cc-pots">${game.roster.slice(i*3,i*3+3).map(b=>pot(b,i)).join('')}</div>
  </div>`;
  root.innerHTML = `
    <div class="cc-table"></div>
    <div class="cc-title">${wing}<span>斗蛐蛐</span>${wing}</div>
    <div class="cc-score"><span></span><b></b><span></span></div>
    <canvas class="cc-arena" aria-label="斗盆"></canvas>
    ${team(0)}${team(1)}
    <div class="cc-seal"></div>
    <div class="cc-float" hidden></div>
    <div class="cc-news" role="status"></div>
    <div class="cc-bar">
      <div class="cc-left">
        <div class="cc-bets" aria-label="本场彩头">
          <span>${coin}彩头</span>
          ${game.stakes.map(n=>`<button data-stake="${n}">${n?fmt(n):'试玩'}</button>`).join('')}
        </div>
        <span class="cc-cost"></span>
        <button data-act="pause"></button>
        <button data-act="log">战报</button>
      </div>
      <button class="cc-main"></button>
      <div class="cc-right">
        <button data-act="auto"><i></i>自动打草</button>
        <button data-act="speed" title="切换速度">1×</button>
        <button data-act="rules" aria-haspopup="dialog" aria-label="玩法规则" title="玩法规则">?</button>
      </div>
    </div>`;
  const arena = $('.cc-arena'), main = $('.cc-main'), news = $('.cc-news');
  const btn = act => root.querySelector('[data-act="'+act+'"]');
  const huds = root.querySelectorAll('.cc-hud');
  const pots = root.querySelectorAll('.cc-pot');
  const bets = root.querySelectorAll('[data-stake]');
  const seal = $('.cc-seal'), floating = $('.cc-float');
  const rules = `
    <p><b>选将</b>　每场三局两胜。每阵从我方虫罐中选一只出战，已出战的蛐蛐本场不能再用。</p>
    <p><b>克制</b>　猛牙克鸣翅，鸣翅克铁甲，铁甲克猛牙。克制时伤害提高 12%。猛牙善耗体力，鸣翅善挫斗性，铁甲体力最强。</p>
    <p><b>交锋</b>　双方自动攻击，每轮随机决定先手。每第三击发动绝招。体力或斗性先耗尽的一方落败。</p>
    <p><b>打草</b>　双方每阵各两次，每次恢复 3 点斗性。对手出现红圈时打草可抵挡约七成伤害，其他时机打草可使下一击增伤五成。默认自动打草，优先挡绝招，也可随时手动打草。</p>
    <p><b>彩头</b>　试玩免费。选择彩头后首阵开斗时扣一次模拟金币，整场获胜返还两倍。返回大厅或查看弹窗时对战暂停。</p>`;
  function showInfo(log) {
    modal.innerHTML = `<div class="panel"><h3 id="cricket-rules-title">${log?'斗蛐蛐 · 战报':'斗蛐蛐 · 玩法规则'}</h3>
      ${log?'<div class="cc-report"></div>':rules}
      <form method="dialog"><button class="return" autofocus>知道了</button></form></div>`;
    if (log) {
      const rounds = m.history.slice();
      if (m.phase==='fight') rounds.push({ ids: game.pair(m).map(b=>b.id), stats:m.bugs, log:m.log });
      rounds.forEach(({winner,reason,ids,stats,log:entries},index)=>{
        const details = document.createElement('details');
        details.open = index===rounds.length-1;
        const verdict = reason ? teamNames[winner]+'胜 · '+game.roster[ids[1-winner]].name+reason : '交锋中';
        const summary = document.createElement('summary');
        summary.textContent = roundNames[index]+'　'+verdict;
        const table = document.createElement('table');
        table.innerHTML = '<tr><th>出战</th><th>攻击</th><th>格挡</th><th>伤体力</th><th>挫斗性</th></tr>';
        stats.forEach((bug,i)=>{
          const row = table.insertRow();
          for (const value of [game.roster[ids[i]].name,bug.hits,bug.blocks,bug.damage,bug.pressure])
            row.insertCell().textContent = value;
        });
        const list = document.createElement('ol');
        for (const message of entries.length ? entries : ['双方正在试探']) {
          const item = document.createElement('li');
          item.textContent = message;
          list.append(item);
        }
        details.append(summary,table,list);
        $('.cc-report').append(details);
      });
    }
    modal.showModal();
    modal.scrollTop = 0;
  }

  function renderMeters() {
    const team = game.pair(m), stats = m.phase === 'pick' ? game.fighters(m) : m.bugs;
    huds.forEach((hud,i)=>{
      hud.querySelector('b').textContent = team[i].name;
      hud.querySelector('em').textContent = team[i].type + ' · ' + team[i].move;
      hud.querySelectorAll('.cc-meter').forEach((meter,j)=>{
        const attr = j ? 'will':'hp', n = stats[i][attr], max = team[i][attr];
        meter.querySelector('u').style.width = 100*n/max+'%';
        meter.querySelector('strong').textContent = n+'/'+max;
      });
    });
  }

  function renderPots() {
    const pair = game.pair(m);
    pots.forEach((pot,id)=>{
      const active = pair.some(b=>b.id===id);
      const used = m.used.includes(id) || m.order.slice(0,m.used.length).includes(id);
      pot.classList.toggle('cc-selected',active);
      pot.classList.toggle('cc-used',used);
      if (id<3) {
        pot.disabled = used || m.phase !== 'pick';
        pot.setAttribute('aria-pressed',active);
      }
    });
  }

  function renderAction() {
    const warning = m.phase==='fight' && game.warning(m);
    const ready = warning && m.grass && !m.boost && !m.shield && !paused;
    main.classList.toggle('cc-alert',Boolean(ready));
    main.disabled = false;
    let action, label;
    if (m.phase === 'pick') {
      const short = !m.used.length && wallet.balance < m.stake;
      action = short ? 'topup':'start';
      label = short ? '余额不足 · 充值' : '开　斗';
    } else if (m.phase === 'fight') {
      action = 'grass';
      label = paused?'已暂停':m.shield?'格挡中':m.boost?'蓄劲中':(ready?'打草格挡':'打草')+' · '+m.grass;
      main.disabled = paused || !m.grass || m.shield || m.boost || m.hit?.ko;
    } else if (m.phase === 'round') {
      action = 'next'; label = '下一阵';
    } else {
      action = 'reset'; label = '再来一场';
    }
    main.dataset.act = action;
    main.textContent = label;
    btn('auto').setAttribute('aria-pressed',auto);
    btn('speed').textContent = speed+'×';
    btn('pause').textContent = paused?'继续':'暂停';
    btn('pause').setAttribute('aria-pressed',paused);
  }

  function renderNews() {
    const team = game.pair(m);
    const left = team[0], right = team[1];
    const phase = m.phase;
    const win = m.attacker===0;
    seal.hidden = phase === 'fight' && !paused;
    seal.textContent = phase==='pick'?'斗':paused?'停':win?'胜':'败';
    seal.classList.toggle('cc-lost',!win && phase!=='pick');
    if (phase==='pick') {
      const hint = left.kind===right.kind?'势均力敌':left.beats===right.kind?'我方克制':'对手克制';
      news.innerHTML = `<b>${hint}</b><span>${left.type} 对 ${right.type}</span><small>选将后开斗 · 三局两胜</small>`;
    } else if (phase==='fight') {
      const warning = game.warning(m);
      news.textContent = paused ? '对战暂停' : m.shield ? '打草成功 · 准备格挡' :
        warning && !m.boost ? (game.heavy(m)?'绝招来袭':'对手蓄力')+(m.grass?' · 现在打草可格挡':'') :
        m.boost ? '打草成功 · 下一击增强' : m.log.at(-1) || '双方入盆 · 红圈亮起时打草格挡';
    } else {
      const result = m.history.at(-1);
      const prize = m.stake ? (win?'+':'−')+fmt(m.stake)+' 金币' : '免费试玩';
      news.innerHTML = phase==='done'
        ? `<b>${win?'我方获胜':'对手获胜'}</b><span>${m.score.join(' 比 ')}</span><strong>${prize}</strong>`
        : `<b>${win?'拿下一阵':'惜败一阵'}</b><span>${team[1-m.attacker].name}${result.reason}</span>`;
    }
  }

  function render() {
    root.dataset.phase = m.phase;
    const picking = m.phase === 'pick', placing = picking && !m.used.length;
    $('.cc-score b').textContent = roundNames[m.used.length];
    root.querySelectorAll('.cc-score span').forEach((s,i)=>{
      s.innerHTML = [0,1].map(n=>'<i class="'+(m.score[i]>n?'lit':'')+'"></i>').join('');
      s.setAttribute('aria-label',teamNames[i]+m.score[i]+'胜');
    });
    $('.cc-bets').hidden = !placing;
    bets.forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.stake)===m.stake));
    $('.cc-cost').hidden = placing;
    $('.cc-cost').innerHTML = m.stake?coin+fmt(m.stake):'免费试玩';
    btn('log').hidden = placing;
    btn('pause').hidden = m.phase!=='fight';
    if (m.phase!=='fight') floating.hidden = true;
    renderPots();
    renderMeters();
    renderAction();
    renderNews();
  }

  function grass() {
    const move = game.tickle(m);
    if (!move) return;
    grassTime = 0;
    sound.play('chirp');
    m.log.push('我方打草 · '+move);
    renderAction(); renderNews(); renderMeters(); save();
  }

  function settle() {
    game.finish(m);
    const won = m.attacker===0;
    if (m.phase==='done' && m.stake && won) wallet.changeCoins(m.stake*2);
    save();
    render();
    sound.play(won ? (m.phase==='done'&&m.stake?'coinGain':'credit'):'loss');
    if (m.phase==='done' && m.stake && won) wallet.collect(m.stake,news.querySelector('strong'));
  }

  function strike() {
    const hit = game.strike(m), actor = game.pair(m)[m.attacker];
    if (hit.enemyGrass) m.log.push('对手打草 · '+(m.attacker?'蓄劲':'格挡'));
    const move = hit.special ? actor.move+(hit.blocked?'被挡':'') : hit.blocked?'被格挡':hit.move;
    const detail = actor.name+' · '+move+'　体力 −'+hit.hp+'　斗性 −'+hit.will;
    m.log.push(detail);
    sound.play(hit.blocked?'guard':hit.crit||hit.special?'slam':'bite');
    floating.hidden = false;
    floating.classList.toggle('cc-on-left',m.attacker===1);
    floating.textContent = hit.move+(hit.hp>=hit.will?' · 体力 −':' · 斗性 −')+Math.max(hit.hp,hit.will);
    renderMeters(); renderAction(); renderNews(); save();
  }

  function tick(dt) {
    const warning = game.warning(m);
    m.time += dt;
    if (!warning && game.warning(m)) { renderAction(); renderNews(); }
    if (auto && game.warning(m) && m.time>=435 && m.grass && !m.shield && !m.boost &&
        (game.heavy(m) || m.bugs[1].hits>=3 || m.bugs[0].hp<45 || m.bugs[0].will<40)) grass();
    if (!m.hit && m.time>=impact) strike();
    if (m.time>=interval) {
      if (m.hit.ko) return settle();
      game.advance(m);
      renderAction(); renderNews();
    }
  }

  function loop(now) {
    const dt = Math.max(0,Math.min(80,now-previous))*speed;
    previous = now;
    if (!paused && !document.hidden && !$('dialog[open]')) {
      clock += dt;
      grassTime += dt;
      if (m.phase==='fight') tick(dt);
      if (!floating.hidden) {
        const t = (m.time-impact)/750;
        if (t<0) floating.hidden = true;
        else {
          floating.style.opacity = Math.min(1,(1-t)*2);
          floating.style.transform = reduced.matches?'none':'translateY('+(-t*85)+'%)';
        }
      }
      draw();
    }
    frame = requestAnimationFrame(loop);
  }
  function draw() {
    art.draw(arena,m,game.pair(m),reduced.matches?0:clock,reduced.matches,impact,grassTime);
  }
  function resize() {
    if (root.hidden) return;
    pots.forEach((p,i)=>art.portrait(p.querySelector('canvas'),i));
    draw();
  }
  new ResizeObserver(resize).observe(root);

  root.addEventListener('click',e=>{
    const button = e.target.closest('button');
    if (!button || button.disabled) return;
    const { act, pick, stake } = button.dataset;
    if (act==='rules' || act==='log') return showInfo(act==='log');
    if (act==='topup') return $('.balance').click();
    if (act==='grass') return grass();
    if (act==='start') {
      if (!m.used.length && m.stake && !wallet.changeCoins(-m.stake)) return renderAction();
      game.start(m);
      grassTime = Infinity;
      sound.play('gong');
    } else {
      if (pick!==undefined) m.selected = Number(pick);
      else if (stake!==undefined) m.stake = Number(stake);
      else if (act==='pause') paused = !paused;
      else if (act==='speed') speed = speed===1?2:1;
      else if (act==='auto') auto = !auto;
      else if (act==='next') game.next(m);
      else if (act==='reset') {
        wallet.finishCollection();
        m = game.rematch(m.stake);
      }
      sound.play(pick!==undefined?'chirp':'toggle');
    }
    render(); save();
  });

  function close() {
    cancelAnimationFrame(frame);
    wallet.finishCollection();
    save();
    root.hidden = exit.hidden = true;
    lobby.classList.remove('playing','cricket-mode');
    $('[data-game="crickets"]').focus({preventScroll:true});
    sound.play('close');
  }
  document.addEventListener('keydown',e=>{
    if (!root.hidden && e.key==='Escape' && !$('dialog[open]')) close();
  });
  window.addEventListener('pagehide',()=>{ if (!root.hidden) save(); });
  return {
    open() {
      if (!ongoing(m)) {
        m = game.fresh();
        paused = false;
        auto = true;
        speed = 1;
        grassTime = Infinity;
      }
      root.hidden = exit.hidden = false;
      lobby.classList.add('playing','cricket-mode');
      exit.onclick = close;
      render();
      resize();
      previous = performance.now();
      frame = requestAnimationFrame(loop);
      exit.focus({preventScroll:true});
    },
    refresh() { if (!root.hidden) renderAction(); }
  };
};

'use strict';

// A match is plain data so leaving the table can freeze even a pending strike.
window.cricketEngine = (() => {
  const breeds = [
    { type: '猛牙', move: '破甲咬', hp: 100, will: 88, bite: 19, roar: 10, beats: 2 },
    { type: '铁甲', move: '靠山撞', hp: 118, will: 96, bite: 17, roar: 12, beats: 0 },
    { type: '鸣翅', move: '惊雷鸣', hp: 96, will: 95, bite: 11, roar: 18, beats: 1 }
  ];
  const roster = ['碧玉牙','金钟罩','紫云仙','赤焰侯','玄铁将','霜月白'].map((name, id) =>
    ({ ...breeds[id % 3], id, name, kind: id % 3 }));
  const stakes = [0, 100, 500, 1000];
  const fresh = (stake = 0) => ({
    phase: 'pick', stake, selected: 0, used: [], order: [3,4,5], score: [0,0], history: []
  });
  const pair = m => [roster[m.selected], roster[m.order[m.used.length]]];
  const fighters = m => pair(m).map(({hp,will}) => ({hp,will,hits:0,damage:0,pressure:0,blocks:0}));
  const roll = () => .64 + Math.random() * .72;

  function start(m) {
    if (m.phase !== 'pick' || m.used.includes(m.selected)) return;
    m.phase = 'fight';
    m.bugs = fighters(m);
    m.log = [];
    m.grass = 2;
    // The opponent commits to a defensive or offensive tickle in exchanges 2 and 3.
    m.tactics = [null, Number(Math.random()<.5), Number(Math.random()<.2)];
    m.shield = m.boost = false;
    m.turn = m.time = 0;
    m.attacker = Math.random() < .5 ? 0 : 1;
    m.hit = null;
  }

  // Each pair of strikes gives both sides a turn, with initiative rolled anew.
  function advance(m) {
    m.time = 0;
    m.hit = null;
    m.turn++;
    m.attacker = m.turn % 2 ? 1 - m.attacker : Number(Math.random() < .5);
  }

  const heavy = m => m.bugs[m.attacker].hits % 3 === 2;
  const warning = m => m.attacker === 1 && !m.hit && m.time >= 160;
  function tickle(m) {
    if (m.phase !== 'fight' || !m.grass || m.shield || m.boost || m.hit?.ko) return;
    m.grass--;
    const player = m.bugs[0];
    player.will = Math.min(roster[m.selected].will, player.will + 3);
    if (warning(m)) m.shield = true;
    else m.boost = true;
    return m.shield ? '格挡' : '蓄劲';
  }

  function strike(m) {
    const a = m.attacker, d = 1 - a;
    const team = pair(m), actor = team[a], target = team[d];
    const special = heavy(m);
    const crit = Math.random() < .14;
    const enemyGrass = m.tactics[Math.floor(m.turn/2)] === a;
    if (enemyGrass) m.bugs[1].will = Math.min(team[1].will, m.bugs[1].will + 3);
    const blocked = a === 1 ? m.shield : enemyGrass;
    const boost = a === 0 ? m.boost : enemyGrass;
    const advantage = actor.beats === target.kind;
    const factor = (advantage ? 1.12 : 1) * (crit ? 1.45 : 1) * (special ? 1.35 : 1)
      * (blocked ? .28 : 1) * (boost ? 1.5 : 1);
    const victim = m.bugs[d];
    const hp = Math.min(victim.hp, Math.round(actor.bite * factor * roll()));
    const will = Math.min(victim.will, Math.round(actor.roar * factor * roll()));
    victim.hp -= hp;
    victim.will -= will;
    m.bugs[a].hits++;
    m.bugs[a].damage += hp;
    m.bugs[a].pressure += will;
    if (blocked) victim.blocks++;
    if (a === 0) m.boost = false;
    else m.shield = false;
    const move = blocked ? '格挡' : special ? actor.move : boost ? '奋击' : crit ? '暴击' : actor.kind === 2 ? '振翅' : '扑咬';
    m.hit = { hp, will, move, crit, blocked, special, enemyGrass, ko: !victim.hp || !victim.will };
    return m.hit;
  }

  function finish(m) {
    if (m.phase !== 'fight' || !m.hit?.ko) return;
    const a = m.attacker;
    m.score[a]++;
    m.history.push({
      winner: a, reason: m.bugs[1-a].hp ? '斗性耗尽' : '体力耗尽',
      ids: pair(m).map(b=>b.id), stats: m.bugs, log: m.log
    });
    m.phase = m.score[a] === 2 ? 'done' : 'round';
  }

  function next(m) {
    if (m.phase !== 'round') return;
    m.used.push(m.selected);
    m.selected = [0,1,2].find(i => !m.used.includes(i));
    m.phase = 'pick';
    m.bugs = m.hit = null;
  }

  function rematch(stake) {
    const m = fresh(stake);
    for (let i = m.order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [m.order[i], m.order[j]] = [m.order[j], m.order[i]];
    }
    return m;
  }
  return { roster, stakes, fresh, rematch, pair, fighters, start, advance, heavy, warning, tickle, strike, finish, next };
})();

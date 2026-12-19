'use strict';

window.cricketArt = (() => {
  // Each shell has a shadow, enamel, rim light and a second colour for its markings.
  const colors = [
    ['#04252a','#066564','#59f5c8','#ffbf46'],
    ['#521908','#cb5d0a','#ffd94d','#fff0a5'],
    ['#261036','#6b2b91','#e290ff','#f5bb6c'],
    ['#410d12','#ac2013','#ff6841','#ffcc57'],
    ['#0d0c1d','#28314c','#8895ba','#eda95b'],
    ['#203651','#789ab2','#efffff','#a8ffff']
  ];
  const tau = 2 * Math.PI;
  const paths = new Map();
  function shape(data) {
    if (!paths.has(data)) paths.set(data, new Path2D(data));
    return paths.get(data);
  }
  function insect(c, id, time, step = 0, spread = 0, jaw = 0) {
    const [dark,base,light,trim] = colors[id];
    const kind = id % 3;
    const ink = '#180e13';
    const phase = time * .005 + id;
    c.lineJoin = c.lineCap = 'round';
    function paint(p, fill, stroke = ink, w = 1.25) {
      if (typeof p === 'string') p = shape(p);
      if (fill) { c.fillStyle = fill; c.fill(p); }
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = w; c.stroke(p); }
    }
    function line(d, color, w) { paint(d,null,color,w); }
    function dot(x,y,rx,ry,fill,stroke,w) {
      const p = new Path2D();
      p.ellipse(x,y,rx,ry,0,0,tau);
      paint(p,fill,stroke,w);
    }
    function glaze(y, ...tones) {
      const g = c.createLinearGradient(0,-y,0,y);
      tones.forEach((color,i) => g.addColorStop(i/(tones.length-1),color));
      return g;
    }
    function both(fn) {
      for (const s of [-1,1]) {
        c.save();
        c.scale(1,s);
        fn(s);
        c.restore();
      }
    }
    function limb(x,y,u,v,r,color) {
      const p = new Path2D();
      p.moveTo(x,y); p.lineTo(u,v);
      line(p,ink,r + 1.6); line(p,color,r);
      line(p,'#ffe6ad77',r * .27);
    }

    // Paired articulated legs. Opposing tripods step together.
    both(s => {
      const stride = Math.sin(phase * 5) * s * step;
      const twitch = Math.sin(phase * 1.4 + s);
      const knee = -47 + stride * 7, height = 43 + stride * 5 + twitch;
      limb(knee,height,-80 - stride * 6,28,3,dark);
      c.save();
      c.translate(knee,height);
      c.rotate(.41 + stride * .16);
      paint('M0 0L-8 2 -6 5 -11 2 -15 2 -13 5 -19 1 -24 1 -23 4 -29 0 -39 0 -42 2 -53 1 -45 -1 -38 -2 -31 -2Z',dark,ink,.9);
      line('M-3 -1L-36 -1',trim,.7);
      c.restore();
      c.save();
      c.translate(-5,10);
      c.rotate(Math.atan2(10-height,-5-knee));
      c.scale(Math.hypot(knee+5,height-10)/54,1);
      paint('M2 0Q-3 -10 -18 -9Q-34 -8 -53 -3L-57 0 -53 3Q-33 7 -16 7Q-3 7 2 0Z',glaze(10,dark,base,light,base,dark,ink));
      line('M-47 -2Q-19 -10 -9 -5',trim,1.4);
      line('M-40 2l5 1 -4 -4m12 4 5 1 -4 -5m11 5 4 -1 -3 -4',dark,1.6);
      dot(-54,0,3.4,3,trim);
      c.restore();
      for (let i=0;i<2;i++) {
        const x = 10+i*17, k = x+5-stride*6, end = x+(i?17:-14)+stride*9;
        const y = 33-i*8+twitch;
        limb(x,9,k,y,5,base);
        limb(k,y,end,42-i*8,2.2,dark);
        limb(end,42-i*8,end+(i?9:-9),44-i*9,1.3,ink);
        dot(k,y,2.6,2.1,trim);
      }
    });

    c.save();
    c.scale(1,(kind===1?1.13:1) + .02*Math.sin(phase));
    both(() => {
      paint('M-54 4L-84 17Q-65 13 -52 10Z',dark);
      line('M-57 7L-72 13',trim,.75);
    });
    for (let i=0;i<7;i++) {
      dot(-56+i*7,0,12,10+i*1.4,glaze(18,ink,dark,base,dark,ink),ink,1);
    }
    both(s => {
      c.translate(6,0);
      c.rotate(spread * (kind===2?-.52:-.23));
      const wing = 'M2 -2Q-26 -4 -75 5Q-71 16 -40 19Q-7 24 2 11Z';
      paint(wing,glaze(21,ink,base,light,dark,base,s>0?base:light,base,dark,ink));
      line('M0 0Q-34 0 -72 6M-11 13Q-38 19 -63 11',trim,1.1);
      line('M-4 0Q-25 11 -69 7M-5 5Q-32 16 -64 9M-13 1Q-32 2 -51 6',light,.85);
      line('M-9 0L-13 4 -24 1 -28 7 -38 2 -44 7 -50 4 -55 7M-16 14L-25 8 -32 15 -41 10 -46 14 -54 10',ink+'99',.8);
      line('M-9 10Q-25 15 -40 13',light,1);
      if (kind===2) line('M-20 3L-33 5 -27 6 -44 10 -21 8 -25 6Z',trim,1.2);
      else if (kind===1) line('M-32 1Q-28 9 -37 16M-44 3Q-41 11 -48 14',trim,1.8);
      else paint('M-13 8L-31 10 -20 7 -35 8 -12 4Z',trim,null);
      line('M-53 5L-36 3','#fff9d299',1.35);
    });
    c.restore();

    // Fine moving feelers, palps and hooked mandibles emerge from under the head.
    c.save();
    c.translate(2*jaw,0);
    both(s => {
      const p = new Path2D();
      p.moveTo(42,10);
      const bend = 12*Math.sin(phase*1.5+s);
      p.bezierCurveTo(60,12,85,54+bend,124,42+bend);
      line(p,'#241015',1.35);
      line('M44 10Q56 13 73 28',dark,2);
      line('M46 10L52 14',trim,1.4);
      line('M48 11L56 14 58 10 65 14',ink,1.5);
      c.translate(43,6);
      c.rotate(jaw*.4);
      c.scale(kind===0?1.18:1,1);
      paint('M-2 -5Q17 -9 16 6L12 12 12 4 9 6 8 2 -1 5Z',glaze(9,trim,'#9b5423',ink,dark));
      line('M5 -4L11 -2 15 3',trim,1.3);
    });
    dot(34,0,17,17,glaze(18,ink,base,light,base,dark,ink,base));
    both(() => {
      dot(39,11.6,6,5.8,trim,ink,1);
      dot(40,11.8,5.4,5,'#100c17');
      dot(41,10,2.2,1.6,'#fff7cf',null);
      dot(37.5,13.4,.9,.9,light,null);
      line('M31 2L42 4 47 2',trim,1.5);
    });
    c.restore();

    c.scale(kind===1?1.08:1,kind===1?1.18:1);
    paint('M-2 -19Q11 -24 24 -17Q31 -1 24 17Q11 24 -2 19Q-9 0 -2 -19Z',glaze(22,ink,dark,base,light,base,dark,ink,base));
    line('M0 -18Q-6 1 0 18M22 -17Q28 0 22 17',trim,2.4);
    line('M3 -16Q11 -19 20 -15','#fffadb99',1.4);
    paint('M2 0L11 -7 21 0 11 7Z',dark,trim,1.3);
    paint('M6 0L11 -4 16 0 11 4Z',light,trim,.75);
    dot(11,-1.6,1.8,1,'#fff',null);
  }

  function resize(canvas) {
    const dpr = Math.min(devicePixelRatio || 1,2);
    const w = Math.round(canvas.clientWidth*dpr), h = Math.round(canvas.clientHeight*dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(w/1000,0,0,w/1000,0,h/2);
    ctx.clearRect(0,-500,1000,1000);
    return ctx;
  }
  function portrait(canvas,id) {
    const c = resize(canvas);
    c.translate(id<3?440:560,30);
    c.scale(id<3?4.9:-4.9,4.9);
    c.rotate(-.26);
    insect(c,id,0);
  }
  const clamp = x => Math.max(0,Math.min(1,x));
  function smooth(x) {
    const t = clamp(x);
    return t*t*(3-2*t);
  }
  function draw(canvas, m, team, clock, reduced, impact, grassTime) {
    const c = resize(canvas);
    const live = m.phase === 'fight', preview = m.phase === 'pick';
    const t = m.time - impact;
    const jump = live && !reduced ? smooth((t+165)/165)*(1-smooth(t/360)) : 0;
    const recoil = live && !reduced ? smooth(t/90)*(1-smooth((t-90)/340)) : 0;
    const rush = live && !reduced ? (m.turn ? 1 : smooth(m.time/500)) : 0;
    const swing = rush*Math.sin(clock*.0021)*.28;
    const angle = swing*(1-jump*.62);
    const scale = Math.min(1.56,canvas.height/canvas.width*3.85);
    const distance = 226-rush*76;
    const thrust = 2*distance-111*scale;
    const points = team.map((bug,i) => {
      const side = i ? -1 : 1, act = i === m.attacker;
      const lost = !live && !preview && !act;
      const r = distance + (lost?24:0) - (act ? jump*thrust*.76 : jump*thrust*.24 - recoil*53);
      return {x:500-side*r*Math.cos(angle), y:-side*r*Math.sin(angle),side,act,lost};
    });
    for (const [i,p] of points.entries()) {
      const {x,y,side,act,lost} = p;
      const load = live && act && !m.hit && m.time>=160;
      const leap = act ? Math.sin(jump*Math.PI) : 0;
      c.save();
      c.translate(x,y);
      c.rotate(angle);
      c.scale(side*scale,scale);
      if (lost) c.rotate(-.46);
      const shadow = c.createRadialGradient(0,0,0,0,0,73);
      shadow.addColorStop(0,'#180901ab'); shadow.addColorStop(1,'#30150000');
      c.save();
      c.translate(0,11+leap*6);
      c.scale(1.24,.52);
      c.fillStyle = shadow; c.fillRect(-75,-75,150,150);
      c.restore();
      if (load || (i===0 && (m.boost || m.shield) && live)) {
        c.strokeStyle = i===1 ? '#bf350e' : m.shield ? '#007e8e' : '#e88a09';
        c.lineWidth = 2;
        c.globalAlpha = reduced ? .9 : .65+.3*Math.sin(clock*.023);
        c.beginPath(); c.ellipse(0,0,79,52,0,0,tau); c.stroke();
        c.globalAlpha = 1;
      }
      c.translate(0,-leap*14);
      c.rotate((preview ? .08*side : 0) + (act?0:recoil*.34) + (lost?0:.035*Math.sin(clock*.004+i)));
      if (lost) c.globalAlpha = .56;
      insect(c,team[i].id,lost?0:clock,live && !reduced ? .38+jump : 0,
        act ? (load ? .28 : jump) : recoil,act ? jump : 0);
      c.restore();
    }
    if (live && m.hit && t < 375 && !reduced) {
      const p = points[1-m.attacker], f = t/375;
      c.save();
      c.translate(p.x+p.side*49*scale,p.y);
      c.globalAlpha = 1-f;
      c.strokeStyle = m.hit.blocked ? '#2ecaff' : '#ed6315';
      c.fillStyle = '#fffbd0';
      c.lineWidth = 2;
      for (let j=0;j<12;j++) {
        c.rotate(tau/12);
        const r = (j%2 ? 59 : 99)*f;
        c.beginPath();
        c.moveTo(r-3,0); c.lineTo(r+6,5); c.lineTo(r+38*(1-f),0); c.lineTo(r+6,-5);
        c.closePath(); c.fill(); c.stroke();
      }
      c.restore();
    }
    if (live && grassTime<510 && !reduced) {
      const f = Math.sin(grassTime/510*Math.PI);
      c.save();
      c.translate(points[0].x-62,points[0].y-17+(1-f)*365);
      c.rotate(-.78);
      c.strokeStyle = '#784010'; c.lineWidth = 11;
      c.beginPath(); c.moveTo(-420,0); c.lineTo(-65,0); c.stroke();
      c.strokeStyle = '#ffcb60'; c.lineWidth = 4; c.stroke();
      for (let j=-5;j<=5;j++) {
        c.beginPath(); c.moveTo(-65,0); c.quadraticCurveTo(-35,j*4,0,j*2); c.stroke();
      }
      c.restore();
    }
  }
  return { draw, portrait };
})();

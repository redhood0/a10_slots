(() => {
  'use strict';

  const key = 'slots.lobby.sound';
  const theme = document.querySelector('#theme');
  const music = document.querySelector('#music');
  // Each visit starts with music on. Muting lasts until the page is reloaded.
  let musicEnabled = true;
  theme.volume = .17;
  const Audio = window.AudioContext || window.webkitAudioContext;
  let enabled = true;
  let context;
  let lastHover = -Infinity;
  try {
    enabled = window.localStorage.getItem(key) !== 'off';
  } catch {
    // Local files can run without storage access.
  }

  function syncMusic() {
    music.setAttribute('aria-pressed', musicEnabled);
    music.title = (musicEnabled ? '关闭' : '开启') + '背景音乐《赌场职业 · Lo-fi Hip Hop》';
    if (!musicEnabled || document.hidden) theme.pause();
    else if (theme.paused) {
      theme.play().catch(error => {
        if (error.name === 'NotAllowedError' && musicEnabled && theme.paused) {
          music.title = '开始操作后将自动播放背景音乐';
        }
      });
    }
  }
  music.addEventListener('click', () => {
    musicEnabled = !musicEnabled;
    syncMusic();
  });
  // If autoplay was blocked, retry during a normal game interaction.
  function retryMusic(event) {
    if (musicEnabled && theme.paused && !music.contains(event.target)) syncMusic();
  }
  for (const event of ['pointerdown', 'touchend', 'keydown', 'click']) {
    document.addEventListener(event, retryMusic, { capture: true, passive: true });
  }
  document.addEventListener('visibilitychange', syncMusic);
  syncMusic();

  // Each partial is [Hz, peak gain, decay in seconds, optional delay, optional target Hz].
  const cues = {
    hover: [[523, .021, .056], [1572, .006, .034]],
    select: [[392, .045, .19], [1179, .013, .089], [659, .038, .31, .047],
             [1978, .008, .11, .047], [988, .014, .27, .084]],
    close: [[494, .033, .12], [330, .037, .18, .051]],
    credit: [[659, .04, .28], [988, .037, .32, .064], [1319, .032, .49, .127],
             [2644, .008, .23, .127], [1976, .013, .46, .19]],
    loss: [[330, .046, .29], [494, .016, .18], [247, .043, .28, .128],
           [196, .049, .49, .253], [147, .03, .52, .27]],
    toggle: [[659, .029, .105], [1537, .013, .054], [988, .016, .125, .026]],
    chirp: [3910, 4040, 4010, 3940].map((hz, i) => [hz, .012, .045, i * .038, hz + 180]),
    bite: [[690, .049, .065, 0, 310], [2330, .017, .034], [1050, .032, .048, .022, 470]],
    slam: [[225, .115, .24, 0, 64], [470, .054, .11, 0, 122], [1820, .022, .055, .009, 760]],
    shuffle: [[170, .017, .09, 0, 105], [195, .035, .13, .334, 115]],
    flip: [[265, .031, .094, .074, 136], [710, .014, .042, .074, 380]],
    land: [[190, .047, .13, 0, 80], [462, .018, .076], [267, .014, .061, .031]],
    diceShake: [],
    diceRoll: [],
    cupLift: [[1175, .034, .31, .145], [2790, .009, .11, .145], [1760, .024, .39, .215]],
    cupDown: [[163, .081, .19, 0, 88], [398, .045, .11], [903, .024, .065, .004]],
    guard: [[754, .048, .19], [1171, .031, .125], [2140, .016, .09], [760, .019, .16, .018]],
    gong: [[392, .058, 1.1, 0, 451], [396, .032, .89, 0, 456], [685, .031, .61, 0, 788],
           [1055, .021, .48], [1634, .015, .32], [2830, .009, .078]]
  };
  // A rising pentatonic chime for the contributing cards in an exhibit.
  [523,587,659,784,880].forEach((hz,i) => {
    cues['museum'+i] = [[hz,.061,.25],[hz*2,.026,.12],[hz*3.01,.012,.16]];
  });
  const cooldown = { chirp: .3, bite: .07, slam: .12, guard: .1, gong: .6 };
  const nextCue = {};

  // All game effects share a bus that can be retired even with strokes pending.
  let output;
  function effectsBus() {
    if (!output) {
      output = context.createGain();
      output.connect(context.destination);
    }
    return output;
  }

  // Shape filtered noise into the scrape and snap of each stroke.
  const paper = {
    select: { from: 3400, to: 1300, peak: .058, strokes: [0, .025, .06] },
    toggle: { from: 2800, to: 1200, peak: .052, strokes: [0, .032] },
    slam: { from: 2600, to: 320, peak: .12, strokes: [0, .041, .105] },
    cupLift: { from: 540, to: 1820, peak: .047, strokes: [0, .073, .11, .164] },
    cupDown: { from: 1350, to: 410, peak: .085, strokes: [0, .068] },
    shuffle: { from: 1300, to: 3700, peak: .083, strokes: [0, .052, .091, .124, .152, .176, .197, .215, .231, .25, .273, .301, .334, .39] },
    flip: { from: 1600, to: 3900, peak: .093, strokes: [0, .074, .105, .164] },
    land: { from: 2900, to: 710, peak: .102, strokes: [0, .031, .1] }
  };
  let noise;
  function playPaper({ from, to, peak, strokes }, now) {
    if (!noise) {
      noise = context.createBuffer(1, Math.ceil(context.sampleRate * .6), context.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const level = context.createGain();
    const end = now + strokes[strokes.length - 1];
    source.buffer = noise;
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(from, now);
    filter.frequency.exponentialRampToValueAtTime(to, end);
    level.gain.setValueAtTime(0, now);
    for (let i = 1; i < strokes.length; i++) {
      const start = now + strokes[i - 1];
      const duration = strokes[i] - strokes[i - 1];
      const strength = peak * (i % 2 ? 1 : .72);
      level.gain.linearRampToValueAtTime(strength, start + Math.min(.009, duration * .12));
      level.gain.exponentialRampToValueAtTime(strength * .33, start + duration * .55);
      level.gain.exponentialRampToValueAtTime(.0001, now + strokes[i]);
    }
    source.connect(filter).connect(level).connect(effectsBus());
    source.start(now, Math.random() * .18);
    source.stop(end);
  }

  // Synthesize one contact per surface and vary its pitch and timing for each die.
  function makeImpact(shaking) {
    const rate = context.sampleRate;
    const buffer = context.createBuffer(1, Math.ceil(rate * .073), rate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) {
      const t = i / rate;
      const phase = 2 * Math.PI * t;
      // Hollow wood or felt-damped tabletop, a hard edge and a brief noisy attack.
      const body = Math.sin(phase * (shaking ? 390 : 214)) + .55 * Math.sin(phase * (shaking ? 821 : 517));
      const click = Math.sin(phase * 1827) + .73 * Math.sin(phase * 3021) + .43 * Math.sin(phase * 4770);
      const tick = (Math.random() * 2 - 1) * Math.exp(-370 * t);
      samples[i] = .029 * body * Math.exp(-117 * t) + .029 * click * Math.exp(-298 * t) + .082 * tick;
    }
    return buffer;
  }
  const impacts = {};
  let diceOutput;
  function playDice(shaking, now) {
    const buffer = impacts[shaking] ??= makeImpact(shaking);
    diceOutput?.disconnect();
    diceOutput = context.createGain();
    diceOutput.connect(effectsBus());
    function impact(time, strength, pitch) {
      const source = context.createBufferSource();
      const level = context.createGain();
      source.buffer = buffer;
      source.playbackRate.value = pitch * (.82 + Math.random() * .36);
      level.gain.value = strength * (.73 + Math.random() * .32);
      source.connect(level).connect(diceOutput);
      source.start(now + time + Math.random() * .017);
    }
    for (let die = 0; die < 3; die++) {
      const pitch = .9 + die * .1;
      if (shaking) {
        // The dice strike opposite walls on each change of direction.
        [0, .203, .45, .75].forEach((time, stroke) => {
          impact(time + die * .013, 1 - stroke * .06, pitch);
          impact(time + .041 + die * .009, .39, pitch * 1.13);
          impact(time + .095 + stroke * .034 + die * .024, .72 - stroke * .05, pitch);
        });
      } else {
        // Each die slows and settles at a slightly different time.
        [0, .14, .244, .32, .377, .421, .456, .485].forEach((time, bounce) => {
          impact(.74 + die * .071 + time * (1 + die * .32), 1.1 * .78 ** bounce, pitch);
        });
      }
    }
  }

  // Decode optional recordings once. Until ready, keep the synthesized attack in sync.
  const samples = new Map();
  async function loadSample(name, base64) {
    try {
      const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
      const buffer = await context.decodeAudioData(bytes.buffer);
      let peak = 0;
      for (let i = 0; i < buffer.numberOfChannels; i++) {
        for (const x of buffer.getChannelData(i)) peak = Math.max(peak, Math.abs(x));
      }
      if (peak > .001) samples.set(name, { buffer, peak });
    } catch {
      // An invalid sample leaves the built-in effect available.
    }
  }

  // Qvantor, Coin Shower (CC0) https://freesound.org/people/Qvantor/sounds/878613/
  const payout = document.querySelector('#payout');
  payout.volume = .48;
  const coinGain = document.querySelector('#coin-gain');
  coinGain.volume = .5;
  function play(name) {
    if (!enabled) return;
    if (name === 'win' || name === 'coinGain') {
      const clip = name === 'coinGain' ? coinGain : payout;
      clip.currentTime = 0;
      clip.play().catch(() => {});
      return;
    }
    if (!Audio || !Array.isArray(cues[name])) return;
    try {
      // A pointer moving over a tile cannot grant audio playback permission.
      if (name === 'hover') {
        if (context?.state !== 'running' || context.currentTime - lastHover < .095) return;
        lastHover = context.currentTime;
      } else {
        if (!context) {
          context = new Audio();
          for (const [key, data] of Object.entries(window.lobbySamples || {})) loadSample(key, data);
        }
        if (context.state !== 'running') context.resume().catch(() => {});
      }

      const now = context.currentTime;
      if (cooldown[name]) {
        if (now < nextCue[name]) return;
        nextCue[name] = now + cooldown[name];
      }
      const sample = samples.get(name);
      if (sample) {
        const source = context.createBufferSource();
        const level = context.createGain();
        source.buffer = sample.buffer;
        level.gain.value = (name === 'cupDown' ? .13 : .085) / sample.peak;
        source.connect(level).connect(effectsBus());
        source.start(now);
        return;
      }
      if (paper[name]) playPaper(paper[name], now);
      if (name === 'diceShake' || name === 'diceRoll') playDice(name === 'diceShake', now);
      for (const [hz, peak, decay, delay = 0, target] of cues[name]) {
        const start = now + delay;
        const voice = context.createOscillator();
        const level = context.createGain();
        voice.frequency.value = hz;
        if (target) {
          voice.frequency.setValueAtTime(hz, start);
          voice.frequency.exponentialRampToValueAtTime(target, start + decay * .3);
        }
        level.gain.setValueAtTime(0, start);
        level.gain.linearRampToValueAtTime(peak, start + .003);
        level.gain.exponentialRampToValueAtTime(.00001, start + decay);
        voice.connect(level).connect(effectsBus());
        voice.start(start);
        voice.stop(start + decay);
      }
    } catch {
      // Playback is optional when browser audio is unavailable.
    }
  }

  window.lobbySound = {
    play,
    setEnabled(value) {
      enabled = Boolean(value);
      if (!enabled) {
        payout.pause();
        coinGain.pause();
        output?.disconnect();
        output = null;
        for (const name in nextCue) delete nextCue[name];
      }
      try {
        window.localStorage.setItem(key, enabled ? 'on' : 'off');
      } catch {
        // Keep the setting for this visit.
      }
    },
    get enabled() { return enabled; }
  };
})();

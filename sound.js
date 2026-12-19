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
    music.title = (musicEnabled ? '关闭' : '开启') + '背景音乐《霓虹慢步》';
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
    hover: [[530, .033, .059], [1265, .012, .033]],
    select: [[415, .064, .09], [982, .025, .052], [1175, .038, .32, .028],
             [2770, .009, .15, .028], [1760, .019, .24, .095]],
    close: [[510, .045, .075], [1215, .019, .044], [340, .04, .1, .052]],
    credit: [[988, .038, .15], [1319, .042, .21, .055], [1976, .032, .36, .11]],
    loss: [[330, .07, .25], [494, .025, .16], [277, .065, .26, .14],
           [196, .072, .48, .29], [147, .045, .46, .31]],
    toggle: [[880, .037, .19], [2090, .009, .092], [1320, .018, .16, .045]],
    chirp: [3910, 4040, 4010, 3940].map((hz, i) => [hz, .012, .045, i * .038, hz + 180]),
    bite: [[690, .049, .065, 0, 310], [2330, .017, .034], [1050, .032, .048, .022, 470]],
    slam: [[225, .115, .24, 0, 64], [470, .054, .11, 0, 122], [1820, .022, .055, .009, 760]],
    shuffle: [[170, .017, .09, 0, 105], [195, .019, .1, .245, 115]],
    flip: [[265, .027, .075, .055, 136]],
    land: [[190, .046, .105, 0, 80]],
    guard: [[754, .048, .19], [1171, .031, .125], [2140, .016, .09], [760, .019, .16, .018]],
    gong: [[392, .058, 1.1, 0, 451], [396, .032, .89, 0, 456], [685, .031, .61, 0, 788],
           [1055, .021, .48], [1634, .015, .32], [2830, .009, .078]]
  };
  const cooldown = { chirp: .3, bite: .07, slam: .12, guard: .1, gong: .6 };
  const nextCue = {};

  // Shape one filtered noise burst into the individual strokes of a card or deck.
  const paper = {
    shuffle: { from: 1900, to: 4300, peak: .085, strokes: [0, .05, .093, .13, .163, .192, .219, .244, .27, .303, .35] },
    flip: { from: 4200, to: 1500, peak: .105, strokes: [0, .055, .13] },
    land: { from: 2400, to: 900, peak: .09, strokes: [0, .05] }
  };
  let noise;
  function playPaper({ from, to, peak, strokes }, now) {
    if (!noise) {
      noise = context.createBuffer(1, Math.ceil(context.sampleRate * .4), context.sampleRate);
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
      level.gain.linearRampToValueAtTime(peak * (i % 2 ? .8 : 1), start + .003);
      level.gain.exponentialRampToValueAtTime(.0001, now + strokes[i]);
    }
    source.connect(filter).connect(level).connect(context.destination);
    source.start(now);
    source.stop(end);
  }

  // Qvantor, Coin Shower (CC0) https://freesound.org/people/Qvantor/sounds/878613/
  const payout = document.querySelector('#payout');
  payout.volume = .48;
  function play(name) {
    if (!enabled) return;
    if (name === 'win') {
      payout.currentTime = 0;
      payout.play().catch(() => {});
      return;
    }
    if (!Audio || !Array.isArray(cues[name])) return;
    try {
      // A pointer moving over a tile cannot grant audio playback permission.
      if (name === 'hover') {
        if (context?.state !== 'running' || context.currentTime - lastHover < .095) return;
        lastHover = context.currentTime;
      } else {
        context ??= new Audio();
        if (context.state !== 'running') context.resume().catch(() => {});
      }

      const now = context.currentTime;
      if (cooldown[name]) {
        if (now < nextCue[name]) return;
        nextCue[name] = now + cooldown[name];
      }
      if (paper[name]) playPaper(paper[name], now);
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
        voice.connect(level).connect(context.destination);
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
      if (!enabled) payout.pause();
      try {
        window.localStorage.setItem(key, enabled ? 'on' : 'off');
      } catch {
        // Keep the setting for this visit.
      }
    },
    get enabled() { return enabled; }
  };
})();

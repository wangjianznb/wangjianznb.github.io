/* ==========================================================
   会动的半分钟
   一段用照片剪的竖屏短片：卡点硬切 + 色块转场 + 快闪 + 呼吸感推拉
   音乐是浏览器现场合成的鼓点，没有音频文件
   ========================================================== */
(() => {
  'use strict';

  const stage = document.getElementById('shortStage');
  if (!stage) return;

  const sceneBox = document.getElementById('shortScenes');
  const bar = document.getElementById('shortBar');
  const flashEl = document.getElementById('fxFlash');
  const wipeEl = document.getElementById('fxWipe');
  const playBtn = document.getElementById('shortPlay');
  const againBtn = document.getElementById('shortAgain');
  const soundBtn = document.getElementById('shortSound');

  const BPM = 100;
  const BEAT = 60 / BPM;

  /* 每一格：img 图片 / beats 几拍 / trans 转场 / cap 字幕 */
  const SCENES = [
    {
      img: 'assets/photos/01-hero.jpg', pos: '50% 42%', beats: 2, trans: 'fade', dim: true, zoom: 1.08,
      cap: [{ t: '汪明鹤', cls: 'title' }, { t: '二十八岁', cls: 'sub' }]
    },
    {
      img: 'assets/photos/14-sunset.jpg', pos: '50% 38%', beats: 3, trans: 'flash', zoom: 1.12,
      cap: [{ t: '农历十月廿三', cls: 'lead' }, { t: '今年落在十二月一日', cls: 'lead' }]
    },
    {
      img: 'assets/photos/02-back-sea.jpg', pos: '50% 55%', beats: 3, trans: 'wipe', zoom: 1.13,
      cap: [{ t: '二十八年了，还没飞走' }]
    },
    {
      img: 'assets/photos/05-front.jpg', pos: '50% 40%', beats: 3, trans: 'slide', zoom: 1.1,
      cap: [{ t: '只是换了很多块石头站着' }]
    },
    {
      img: 'assets/photos/03-arms.jpg', pos: '50% 42%', beats: 4, trans: 'zoom', zoom: 1.16,
      cap: [{ t: '每次张开手' }, { t: '你都在替谁试一下' }, { t: '天到底有多宽' }]
    },
    {
      img: 'assets/photos/09-railing-side.jpg', pos: '50% 45%', beats: 3, trans: 'slide', zoom: 1.1,
      cap: [{ t: '在海边，你把手背在身后' }]
    },
    {
      img: 'assets/photos/06-together.jpg', pos: '50% 40%', beats: 3, trans: 'flash', zoom: 1.12,
      cap: [{ t: '那天风很吵，但笑得很清楚' }]
    },
    {
      img: 'assets/photos/12-street-arms.jpg', pos: '50% 50%', beats: 3, trans: 'wipe', zoom: 1.13,
      cap: [{ t: '换条街，也要张开手' }]
    },
    {
      img: 'assets/photos/13-elephant.jpg', pos: '50% 42%', beats: 3, trans: 'slide', zoom: 1.1,
      cap: [{ t: '标准游客照，但笑是真的' }]
    },
    {
      img: 'assets/photos/16-bridge.jpg', pos: '38% 46%', beats: 2, trans: 'flash', zoom: 1.14,
      cap: [{ t: '人群里最好认的那个' }]
    },
    {
      img: 'assets/photos/08-finale.jpg', pos: '50% 45%', beats: 5, trans: 'fade', zoom: 1.12,
      cap: [{ t: '祝名字里那只鹤' }, { t: '不急着飞' }, { t: '也不落下' }]
    },
    {
      img: null, beats: 6, trans: 'flash', end: true,
      cap: [{ t: '生日快乐', cls: 'mark' }, { t: '2026.12.01', cls: 'sub' }, { t: '我们还来', cls: 'lead' }]
    }
  ];

  const TOTAL = SCENES.reduce((a, s) => a + s.beats, 0) * BEAT;
  const STARTS = [];
  {
    let acc = 0;
    SCENES.forEach((s) => { STARTS.push(acc); acc += s.beats * BEAT; });
  }

  /* ---------- 建格子 ---------- */
  const els = SCENES.map((s, i) => {
    const el = document.createElement('div');
    el.className = 'scene trans-' + s.trans;
    if (s.dim) el.classList.add('is-dim');
    if (s.end) el.classList.add('scene-end');

    if (s.img) {
      const img = document.createElement('img');
      img.src = s.img;
      img.alt = '';
      img.decoding = 'async';
      img.style.objectPosition = s.pos || '50% 50%';
      el.appendChild(img);
      el.classList.add('kb');
      if (i % 2 === 1) el.classList.add('kb-out');
      el.style.setProperty('--kbdur', (s.beats * BEAT + 0.3).toFixed(2) + 's');
      el.style.setProperty('--kbscale', s.zoom || 1.12);
    }

    if (s.cap) {
      const cap = document.createElement('div');
      cap.className = 'cap';
      s.cap.forEach((line, k) => {
        const p = document.createElement('p');
        if (line.cls) p.className = line.cls;
        p.textContent = line.t;
        p.style.animationDelay = (0.15 + k * 0.24).toFixed(2) + 's';
        cap.appendChild(p);
      });
      el.appendChild(cap);
    }

    sceneBox.appendChild(el);
    return el;
  });

  /* ---------- 播放引擎 ---------- */
  let raf = 0;
  let t0 = 0;
  let cur = -1;
  let playing = false;
  const timers = [];

  function clearTimers() {
    while (timers.length) clearTimeout(timers.pop());
  }

  function fire(el) {
    if (!el) return;
    el.classList.remove('go');
    void el.offsetWidth;
    el.classList.add('go');
  }

  function show(i) {
    const prev = cur >= 0 ? els[cur] : null;
    const el = els[i];

    if (prev && prev !== el) {
      const slow = SCENES[i].trans === 'fade' || SCENES[i].trans === 'zoom';
      if (slow) {
        prev.classList.add('out');
        timers.push(setTimeout(() => prev.classList.remove('on', 'out'), 900));
      } else {
        prev.classList.remove('on', 'out');
      }
    }

    el.classList.add('on');
    cur = i;

    if (SCENES[i].trans === 'flash') fire(flashEl);
    if (SCENES[i].trans === 'wipe') fire(wipeEl);
  }

  function tick() {
    const t = (performance.now() - t0) / 1000;
    if (t >= TOTAL) { finish(); return; }

    let i = cur;
    while (i + 1 < SCENES.length && t >= STARTS[i + 1]) i++;
    if (i !== cur) show(i);

    bar.style.transform = 'scaleX(' + Math.min(1, t / TOTAL).toFixed(4) + ')';
    raf = requestAnimationFrame(tick);
  }

  function start() {
    if (playing) return;
    clearTimers();
    playing = true;
    cur = -1;
    els.forEach((el) => el.classList.remove('on', 'out'));
    stage.classList.remove('ended');
    stage.classList.add('playing');
    bar.style.transform = 'scaleX(0)';
    t0 = performance.now();
    startAudio();
    show(0);
    raf = requestAnimationFrame(tick);
  }

  function finish() {
    cancelAnimationFrame(raf);
    playing = false;
    bar.style.transform = 'scaleX(1)';
    stage.classList.remove('playing');
    stage.classList.add('ended');
  }

  function replay() {
    stopAudio();
    start();
  }

  /* ---------- 声音（现场合成） ---------- */
  let ac = null;
  let master = null;
  let muted = false;
  let noise = null;

  function ensureAudio() {
    if (ac) return ac;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    ac = new Ctx();
    master = ac.createGain();
    master.gain.value = 0.6;
    master.connect(ac.destination);
    return ac;
  }

  function noiseBuffer() {
    if (noise) return noise;
    const len = Math.floor(ac.sampleRate * 0.5);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    noise = buf;
    return buf;
  }

  function kick(t) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(46, t + 0.13);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.75, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.38);
  }

  function clap(t) {
    const src = ac.createBufferSource();
    src.buffer = noiseBuffer();
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1700;
    bp.Q.value = 0.9;
    const g = ac.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.16, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    src.connect(bp); bp.connect(g); g.connect(master);
    src.start(t); src.stop(t + 0.2);
  }

  function hat(t) {
    const src = ac.createBufferSource();
    src.buffer = noiseBuffer();
    const hp = ac.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7800;
    const g = ac.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.055, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
    src.connect(hp); hp.connect(g); g.connect(master);
    src.start(t); src.stop(t + 0.08);
  }

  function bass(t, f) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = 'sine';
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.16, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.95);
  }

  function pad(t, freqs) {
    freqs.forEach((f, i) => {
      const o = ac.createOscillator();
      const g = ac.createGain();
      const lp = ac.createBiquadFilter();
      o.type = i === 2 ? 'triangle' : 'sine';
      o.frequency.value = f;
      o.detune.value = (Math.random() - 0.5) * 7;
      lp.type = 'lowpass';
      lp.frequency.value = 780;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.045, t + 0.5);
      g.gain.linearRampToValueAtTime(0.028, t + 1.8);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.7);
      o.connect(lp); lp.connect(g); g.connect(master);
      o.start(t); o.stop(t + 2.8);
    });
  }

  const CHORDS = [
    [110.00, 130.81, 164.81],
    [87.31, 110.00, 130.81],
    [130.81, 164.81, 196.00],
    [98.00, 123.47, 146.83]
  ];
  const ROOTS = [55.00, 43.65, 65.41, 49.00];

  function startAudio() {
    const a = ensureAudio();
    if (!a) return;
    if (a.state === 'suspended') a.resume();
    if (muted) return;

    const t0a = a.currentTime + 0.08;
    const beats = Math.round(TOTAL / BEAT);

    for (let b = 0; b < beats; b++) {
      const t = t0a + b * BEAT;
      if (b % 4 === 0) kick(t);
      else if (b % 4 === 2) kick(t);
      if (b % 2 === 1) clap(t);
      hat(t + BEAT / 2);
      if (b % 4 === 3) hat(t + BEAT * 0.74);
    }

    for (let b = 0, k = 0; b < beats; b += 4, k++) {
      const t = t0a + b * BEAT;
      bass(t, ROOTS[k % ROOTS.length]);
      pad(t, CHORDS[k % CHORDS.length]);
    }
  }

  function stopAudio() {
    if (!ac || !master) return;
    master.gain.cancelScheduledValues(ac.currentTime);
    master.gain.setTargetAtTime(0, ac.currentTime, 0.1);
    setTimeout(() => {
      if (ac && master && !muted) master.gain.setTargetAtTime(0.6, ac.currentTime, 0.05);
    }, 260);
  }

  /* ---------- 交互 ---------- */
  function stopPlayback() {
    cancelAnimationFrame(raf);
    clearTimers();
    playing = false;
    stage.classList.remove('playing');
  }

  playBtn.addEventListener('click', (e) => { e.stopPropagation(); start(); });
  againBtn.addEventListener('click', (e) => { e.stopPropagation(); replay(); });

  stage.addEventListener('click', () => {
    if (stage.classList.contains('ended')) { replay(); return; }
    if (!playing) start();
  });

  soundBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    muted = !muted;
    soundBtn.setAttribute('aria-pressed', String(!muted));
    soundBtn.setAttribute('aria-label', muted ? '打开声音' : '关闭声音');
    if (ac && master) {
      master.gain.cancelScheduledValues(ac.currentTime);
      master.gain.setTargetAtTime(muted ? 0 : 0.6, ac.currentTime, 0.1);
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playing) {
      stopPlayback();
      stopAudio();
      stage.classList.add('ended');
    }
  });
})();

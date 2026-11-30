(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const eager = location.search.indexOf('eager') > -1;

  /* ==========================================================
     1. 照片墙（由 config.js 渲染）
     ========================================================== */
  const data = window.WMH || {};
  const groups = [
    { sel: '#grid-sea', list: Array.isArray(data.seaside) ? data.seaside : [] },
    { sel: '#grid-trip', list: Array.isArray(data.trip) ? data.trip : [] }
  ];
  const photos = groups.reduce((acc, g) => acc.concat(g.list), []);

  function makeShot(p, index) {
    const fig = document.createElement('figure');
    fig.className = 'shot';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'shot-open';
    btn.dataset.index = String(index);
    btn.setAttribute('aria-label', '查看大图：' + p.caption);

    const img = document.createElement('img');
    img.src = p.src;
    img.alt = p.alt || '';
    img.loading = eager ? 'eager' : 'lazy';
    img.decoding = 'async';
    if (p.w && p.h) { img.width = p.w; img.height = p.h; }

    btn.appendChild(img);

    const cap = document.createElement('figcaption');
    cap.textContent = p.caption;

    fig.append(btn, cap);
    return fig;
  }

  let offset = 0;
  groups.forEach((g) => {
    const el = $(g.sel);
    if (!el) return;
    g.list.forEach((p, i) => el.appendChild(makeShot(p, offset + i)));
    offset += g.list.length;
  });

  // 空镜：一整片海
  if (data.openSea) {
    const band = $('#band');
    const bandImg = $('#bandImg');
    const bandCap = $('#bandCap');
    if (band && bandImg) {
      bandImg.src = data.openSea.src;
      bandImg.alt = data.openSea.alt || '';
      bandImg.loading = 'lazy';
      bandImg.decoding = 'async';
      if (data.openSea.w && data.openSea.h) {
        bandImg.width = data.openSea.w;
        bandImg.height = data.openSea.h;
      }
      if (bandCap) bandCap.textContent = data.openSea.caption || '';
    }
  } else {
    const band = $('#band');
    if (band) band.hidden = true;
  }

  /* ==========================================================
     2. 灯箱
     ========================================================== */
  const lb = $('#lightbox');
  const lbImg = $('#lbImg');
  const lbCap = $('#lbCap');
  let current = 0;

  function showPhoto(i) {
    if (!photos.length) return;
    current = (i + photos.length) % photos.length;
    const p = photos[current];
    lbImg.src = p.src;
    lbImg.alt = p.alt || '';
    lbCap.textContent = p.caption + '　·　' + (current + 1) + ' / ' + photos.length;
  }

  function openLightbox(i) {
    showPhoto(i);
    lb.hidden = false;
    document.body.classList.add('locked');
    $('#lbClose').focus({ preventScroll: true });
  }

  function closeLightbox() {
    lb.hidden = true;
    document.body.classList.remove('locked');
  }

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.shot-open');
    if (btn) openLightbox(Number(btn.dataset.index));
  });

  $('#lbClose').addEventListener('click', closeLightbox);
  $('#lbPrev').addEventListener('click', () => showPhoto(current - 1));
  $('#lbNext').addEventListener('click', () => showPhoto(current + 1));
  lb.addEventListener('click', (e) => {
    if (e.target === lb) closeLightbox();
  });

  document.addEventListener('keydown', (e) => {
    if (lb.hidden) return;
    if (e.key === 'Escape') closeLightbox();
    else if (e.key === 'ArrowRight') showPhoto(current + 1);
    else if (e.key === 'ArrowLeft') showPhoto(current - 1);
  });

  let touchX = 0;
  lb.addEventListener('touchstart', (e) => {
    touchX = e.touches[0].clientX;
  }, { passive: true });
  lb.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 55) showPhoto(current + (dx < 0 ? 1 : -1));
  }, { passive: true });

  /* ==========================================================
     3. 声音（全部现场合成，没有音频文件）
     ========================================================== */
  let ac = null;
  let master = null;
  let musicTimer = null;
  let musicOn = false;

  function ensureAudio() {
    if (ac) return ac;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    ac = new Ctx();
    master = ac.createGain();
    master.gain.value = 0;
    master.connect(ac.destination);
    return ac;
  }

  function chime() {
    const a = ensureAudio();
    if (!a) return;
    if (a.state === 'suspended') a.resume();
    const t0 = a.currentTime + 0.02;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const t = t0 + i * 0.13;
      const o = a.createOscillator();
      const g = a.createGain();
      o.type = 'triangle';
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.075, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
      o.connect(g);
      g.connect(a.destination);
      o.start(t);
      o.stop(t + 1.6);
    });
  }

  const chords = [
    [261.63, 329.63, 392.00, 493.88],
    [220.00, 261.63, 329.63, 392.00],
    [174.61, 220.00, 261.63, 329.63],
    [196.00, 246.94, 293.66, 392.00]
  ];
  let chordIndex = 0;

  function playChord() {
    if (!ac || !master) return;
    const t0 = ac.currentTime + 0.05;
    const notes = chords[chordIndex % chords.length];
    chordIndex += 1;
    notes.forEach((f, i) => {
      const o = ac.createOscillator();
      const g = ac.createGain();
      const lp = ac.createBiquadFilter();
      o.type = 'sine';
      o.frequency.value = f * (i === 3 ? 2 : 1);
      o.detune.value = (Math.random() - 0.5) * 7;
      lp.type = 'lowpass';
      lp.frequency.value = 1100;
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(0.045, t0 + 0.9);
      g.gain.linearRampToValueAtTime(0.028, t0 + 3.4);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 5.6);
      o.connect(lp);
      lp.connect(g);
      g.connect(master);
      o.start(t0);
      o.stop(t0 + 5.8);
    });
  }

  const musicBtn = $('#music');
  musicBtn.addEventListener('click', () => {
    const a = ensureAudio();
    if (!a) return;
    if (a.state === 'suspended') a.resume();
    musicOn = !musicOn;
    musicBtn.setAttribute('aria-pressed', String(musicOn));
    musicBtn.setAttribute('aria-label', musicOn ? '关闭背景音乐' : '播放背景音乐');
    if (musicOn) {
      master.gain.cancelScheduledValues(a.currentTime);
      master.gain.setTargetAtTime(0.55, a.currentTime, 0.6);
      playChord();
      musicTimer = window.setInterval(playChord, 4800);
    } else {
      master.gain.cancelScheduledValues(a.currentTime);
      master.gain.setTargetAtTime(0, a.currentTime, 0.35);
      window.clearInterval(musicTimer);
      musicTimer = null;
    }
  });

  /* ==========================================================
     4. 彩带 / 烟花
     ========================================================== */
  const cv = $('#fx');
  const ctx = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1;
  let parts = [];
  let running = false;
  let lastT = 0;

  function sizeCanvas() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = cv.clientWidth;
    H = cv.clientHeight;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  sizeCanvas();
  window.addEventListener('resize', sizeCanvas);

  const palette = ['#f2b46b', '#e9d6b8', '#8ec3d8', '#f8f2e7', '#d98a5f', '#cfe4ee'];

  function tick(now) {
    if (!running) return;
    const dt = Math.min(2.6, (now - lastT) / 16.667 || 1);
    lastT = now;
    ctx.clearRect(0, 0, W, H);

    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.type === 'c') {
        p.rot += p.vr * dt;
        p.vx *= (1 - 0.004 * dt);
      } else {
        p.life -= p.decay * dt;
        p.vx *= (1 - 0.014 * dt);
        p.vy *= (1 - 0.014 * dt);
      }

      if (p.y > H + 80 || p.life <= 0) {
        parts.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      if (p.type === 'c') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.c;
        const w = p.w * Math.abs(Math.cos(p.rot * 1.3)) + 0.6;
        ctx.fillRect(-w / 2, -p.h / 2, w, p.h);
      } else {
        ctx.fillStyle = p.c;
        ctx.shadowBlur = 14;
        ctx.shadowColor = p.c;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, 6.2832);
        ctx.fill();
      }
      ctx.restore();
    }

    if (parts.length) {
      requestAnimationFrame(tick);
    } else {
      running = false;
      ctx.clearRect(0, 0, W, H);
    }
  }

  function runFx() {
    if (!running) {
      running = true;
      lastT = performance.now();
      requestAnimationFrame(tick);
    }
  }

  const sparkColors = ['#ffd79a', '#f2b46b', '#ffcf6b', '#f8e3c0', '#ffe9b8'];

  function burst(x, y) {
    const color = sparkColors[(Math.random() * sparkColors.length) | 0];
    const count = 46 + ((Math.random() * 22) | 0);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 0.9 + Math.random() * 4.6;
      parts.push({
        type: 's', x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        g: 0.055,
        r: 1.2 + Math.random() * 2.1,
        c: color,
        life: 1,
        decay: 0.011 + Math.random() * 0.013
      });
    }
  }

  function celebrate() {
    if (reduced) return;
    sizeCanvas();
    for (let i = 0; i < 150; i++) {
      parts.push({
        type: 'c',
        x: Math.random() * W,
        y: -30 - Math.random() * H * 0.55,
        vx: (Math.random() - 0.5) * 2.4,
        vy: 1.4 + Math.random() * 3.2,
        g: 0.05,
        w: 4 + Math.random() * 7,
        h: 7 + Math.random() * 11,
        rot: Math.random() * 6.2832,
        vr: (Math.random() - 0.5) * 0.32,
        c: palette[(Math.random() * palette.length) | 0],
        life: 1
      });
    }
    runFx();

    const spots = [[0.2, 0.3], [0.8, 0.22], [0.5, 0.16], [0.33, 0.44], [0.68, 0.4]];
    spots.forEach((s, i) => {
      window.setTimeout(() => {
        burst(W * s[0], H * s[1]);
        runFx();
      }, 180 + i * 280);
    });
  }

  /* ==========================================================
     5. 蛋糕 / 吹蜡烛
     ========================================================== */
  const stage = $('.wish-stage');
  const cakeBtn = $('#cakeBtn');
  const blowBtn = $('#blowBtn');
  let blown = false;

  function blow() {
    if (blown) {
      blown = false;
      stage.classList.remove('done');
      blowBtn.textContent = '吹蜡烛';
      return;
    }
    blown = true;
    stage.classList.add('done');
    blowBtn.textContent = '再吹一次';
    chime();
    celebrate();
  }

  cakeBtn.addEventListener('click', blow);
  blowBtn.addEventListener('click', blow);

  /* ==========================================================
     6. 滚动进度 + 入场显现
     ========================================================== */
  const bar = $('#progress');
  let ticking = false;

  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, window.scrollY / max) : 0;
      bar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
      ticking = false;
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  const revealEls = $$('.reveal');
  if ('IntersectionObserver' in window && !reduced) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('in'));
  }

  /* ==========================================================
     7. 小细节
     ========================================================== */
  // 键盘：在许愿区按空格也能吹蜡烛
  document.addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || !lb.hidden) return;
    const rect = stage.getBoundingClientRect();
    const inView = rect.top < window.innerHeight * 0.6 && rect.bottom > window.innerHeight * 0.4;
    if (!inView) return;
    if (document.activeElement === blowBtn || document.activeElement === cakeBtn) return;
    e.preventDefault();
    blow();
  });

  // 图片加载完成后淡入，避免闪白
  $$('.shot img').forEach((img) => {
    if (img.complete) return;
    img.style.opacity = '0';
    img.addEventListener('load', () => {
      img.style.transition = 'opacity .8s ease';
      img.style.opacity = '1';
    }, { once: true });
  });
})();




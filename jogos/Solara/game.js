(() => {
  'use strict';

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  const GOAL_SHARDS = 36;
  const BEST_KEY = 'solara_best_score_v1';

  const elScore = document.getElementById('hud-score');
  const elShards = document.getElementById('hud-shards');
  const elComboCard = document.getElementById('hud-combo-card');
  const elCombo = document.getElementById('hud-combo');
  const elDashFill = document.getElementById('hud-dash');
  const elLives = document.getElementById('hud-lives');
  const elTitleBest = document.getElementById('title-best');
  const elBtnMute = document.getElementById('btn-mute');
  const elIcoSound = document.getElementById('ico-sound');

  let W = 1280;
  let H = 720;
  let dpr = 1;

  const state = {
    mode: 'title', // title | playing | paused | victory | gameover
    endless: false,
    score: 0,
    shards: 0,
    best: loadBest(),
    lives: 3,
    combo: 0,
    comboTimer: 0,
    time: 0,
    dayPhase: 0, // cycles smoothly through dawn/day/dusk/twilight
    speed: 240,
    shake: 0,
    hitstop: 0,
    invuln: 0,
    flash: 0,
    dashEnergy: 100,
    dashTimer: 0,
    boostTimer: 0,
    muted: false,
  };

  const player = {
    x: 240,
    y: 360,
    vx: 0,
    vy: 0,
    tilt: 0,
    wingPhase: 0,
    scarf: Array.from({ length: 13 }, () => ({ x: 240, y: 360 })),
  };

  const input = {
    up: false,
    down: false,
    left: false,
    right: false,
    pointerActive: false,
    pointerX: 240,
    pointerY: 360,
  };

  // World pools & actors
  const MAX_PARTICLES = 180;
  const particles = Array.from({ length: MAX_PARTICLES }, () => ({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, r: 2, color: '#ffe38d', glow: false }));
  const motes = Array.from({ length: 58 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 1 + Math.random() * 2.2,
    sp: 0.015 + Math.random() * 0.04,
    ph: Math.random() * Math.PI * 2,
  }));
  const clouds = Array.from({ length: 12 }, (_, i) => ({
    x: (i / 12) * 1.35 - 0.15,
    y: 0.14 + Math.random() * 0.72,
    w: 120 + Math.random() * 190,
    h: 34 + Math.random() * 44,
    layer: i % 2 === 0 ? 0.26 : 0.52,
    alpha: i % 2 === 0 ? 0.24 : 0.34,
  }));
  const islands = Array.from({ length: 6 }, (_, i) => ({
    x: (i / 6) * 1.4,
    y: 0.58 + (i % 3) * 0.11,
    w: 120 + Math.random() * 130,
    h: 48 + Math.random() * 62,
    spire: Math.random() > 0.4,
    waterfall: Math.random() > 0.35,
    speed: 0.14 + (i % 2) * 0.08,
  }));
  const stars = Array.from({ length: 72 }, () => ({
    x: Math.random(),
    y: Math.random() * 0.62,
    r: 0.7 + Math.random() * 1.6,
    tw: Math.random() * Math.PI * 2,
  }));

  let shardItems = [];
  let windRings = [];
  let storms = [];
  let spawnShardT = 0.8;
  let spawnRingT = 3.2;
  let spawnStormT = 2.0;

  // Web Audio gentle harmonic synth
  let audioCtx = null;
  const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.5];

  function loadBest() {
    try {
      return Math.max(0, Number(localStorage.getItem(BEST_KEY) || 0) || 0);
    } catch {
      return 0;
    }
  }

  function saveBest(val) {
    try {
      localStorage.setItem(BEST_KEY, String(Math.floor(val)));
    } catch {
      // ignore storage errors
    }
  }

  function ensureAudio() {
    if (audioCtx) {
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    } catch {
      audioCtx = null;
    }
  }

  function playTone(freq, dur, vol, type, slideTo) {
    if (state.muted || !audioCtx) return;
    try {
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + dur);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol, now + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch {
      // ignore audio failures
    }
  }

  function sfxShard(combo) {
    const f = PENTATONIC[Math.min(PENTATONIC.length - 1, combo % PENTATONIC.length)];
    playTone(f, 0.32, 0.09, 'triangle');
    playTone(f * 1.5, 0.24, 0.04, 'sine');
  }

  function sfxDash() {
    playTone(280, 0.28, 0.09, 'triangle', 640);
    playTone(523.25, 0.36, 0.06, 'sine', 784);
  }

  function sfxRing() {
    playTone(392, 0.42, 0.08, 'sine', 880);
    playTone(587.33, 0.5, 0.06, 'triangle', 1174);
  }

  function sfxHit() {
    playTone(170, 0.32, 0.14, 'sawtooth', 62);
  }

  function sfxVictory() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      setTimeout(() => playTone(f, 0.65, 0.09, 'triangle'), idx * 110);
    });
  }

  function setState(next) {
    state.mode = next;
    document.body.dataset.state = next;
    if (next === 'title') {
      elTitleBest.textContent = `Recorde: ${Math.floor(state.best)} pts`;
    }
    syncHud();
  }

  function resize() {
    const nw = Math.max(320, window.innerWidth);
    const nh = Math.max(240, window.innerHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = nw;
    H = nh;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    player.y = Math.min(Math.max(player.y, 64), H - 64);
    player.x = Math.min(Math.max(player.x, 64), Math.max(160, W * 0.45));
  }

  function spawnParticle(x, y, vx, vy, maxLife, r, color, glow) {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = particles[i];
      if (!p.active) {
        p.active = true;
        p.x = x; p.y = y; p.vx = vx; p.vy = vy;
        p.life = 0; p.maxLife = maxLife;
        p.r = r; p.color = color; p.glow = Boolean(glow);
        return;
      }
    }
  }

  function burst(x, y, count, color, speed, glow) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.85);
      spawnParticle(x, y, Math.cos(a) * s, Math.sin(a) * s, 0.35 + Math.random() * 0.45, 2 + Math.random() * 3.8, color, glow);
    }
  }

  function resetRun(keepEndless) {
    state.endless = Boolean(keepEndless);
    state.score = 0;
    state.shards = 0;
    state.lives = 3;
    state.combo = 0;
    state.comboTimer = 0;
    state.speed = 245;
    state.shake = 0;
    state.hitstop = 0;
    state.invuln = 0;
    state.flash = 0;
    state.dashEnergy = 100;
    state.dashTimer = 0;
    state.boostTimer = 0;
    shardItems = [];
    windRings = [];
    storms = [];
    spawnShardT = 0.5;
    spawnRingT = 2.6;
    spawnStormT = 1.9;
    player.x = Math.min(260, W * 0.24);
    player.y = H * 0.48;
    player.vx = 0;
    player.vy = 0;
    player.tilt = 0;
    for (const s of player.scarf) { s.x = player.x; s.y = player.y; }
    syncHud();
  }

  function triggerDash() {
    if (state.mode !== 'playing') return;
    if (state.dashEnergy < 35 || state.dashTimer > 0) return;
    state.dashEnergy = Math.max(0, state.dashEnergy - 45);
    state.dashTimer = 0.34;
    state.invuln = Math.max(state.invuln, 0.38);
    state.flash = 0.22;
    state.shake = Math.max(state.shake, 5);
    burst(player.x - 10, player.y, 18, '#7cf7ea', 210, true);
    burst(player.x, player.y, 12, '#ffe082', 160, true);
    sfxDash();
  }

  function syncHud() {
    elScore.textContent = String(Math.floor(state.score));
    elShards.textContent = state.endless ? `${state.shards}` : `${state.shards} / ${GOAL_SHARDS}`;
    elDashFill.style.width = `${Math.round(state.dashEnergy)}%`;
    if (state.combo > 1) {
      elComboCard.style.display = 'flex';
      elCombo.textContent = `x${state.combo}`;
    } else {
      elComboCard.style.display = 'none';
    }
    const hearts = elLives.querySelectorAll('.hud-heart');
    hearts.forEach((h, i) => {
      h.classList.toggle('lost', i >= state.lives);
    });
  }

  // Smooth palette interpolation between 4 gorgeous sky phases
  const PALETTES = [
    { top: [18, 42, 102], mid: [104, 122, 178], low: [248, 178, 114], sun: [255, 224, 140], star: 0.32 }, // Dawn
    { top: [20, 88, 158], mid: [72, 162, 212], low: [246, 216, 154], sun: [255, 240, 176], star: 0.05 }, // Golden Day
    { top: [34, 30, 88], mid: [158, 76, 112], low: [250, 146, 86], sun: [255, 198, 110], star: 0.48 },   // Sunset
    { top: [10, 18, 52], mid: [28, 52, 108], low: [142, 102, 134], sun: [255, 218, 148], star: 0.92 },  // Starlit Twilight
  ];

  function lerp(a, b, t) { return a + (b - a) * t; }
  function lerpColor(c1, c2, t) {
    return `rgb(${Math.round(lerp(c1[0], c2[0], t))},${Math.round(lerp(c1[1], c2[1], t))},${Math.round(lerp(c1[2], c2[2], t))})`;
  }

  function spawnShardCluster() {
    const baseY = 90 + Math.random() * (H - 180);
    const count = 3 + Math.floor(Math.random() * 3);
    const arc = (Math.random() - 0.5) * 90;
    for (let i = 0; i < count; i++) {
      const t = i / Math.max(1, count - 1);
      shardItems.push({
        x: W + 60 + i * 54,
        y: Math.max(70, Math.min(H - 70, baseY + Math.sin(t * Math.PI) * arc)),
        r: 13,
        ph: i * 0.7 + Math.random(),
        got: false,
      });
    }
  }

  function spawnWindRing() {
    windRings.push({
      x: W + 90,
      y: 120 + Math.random() * (H - 240),
      ry: 58,
      rx: 20,
      used: false,
      ph: Math.random() * Math.PI * 2,
    });
  }

  function spawnStorm() {
    const y = 90 + Math.random() * (H - 180);
    const r = 24 + Math.random() * 18;
    storms.push({
      x: W + r + 50,
      y,
      r,
      baseY: y,
      bobAmp: 12 + Math.random() * 24,
      bobSp: 1.4 + Math.random() * 1.4,
      ph: Math.random() * Math.PI * 2,
      hit: false,
    });
  }

  function update(dt) {
    state.time += dt;

    if (state.mode === 'paused') return;

    if (state.hitstop > 0) {
      state.hitstop = Math.max(0, state.hitstop - dt);
      return;
    }

    const playing = state.mode === 'playing';
    const worldSpeed = playing
      ? state.speed + (state.dashTimer > 0 ? 290 : 0) + (state.boostTimer > 0 ? 170 : 0)
      : 90;

    state.dayPhase = (state.dayPhase + dt * (playing ? 0.018 : 0.008)) % 1;
    state.shake = Math.max(0, state.shake - dt * 26);
    state.flash = Math.max(0, state.flash - dt * 1.8);
    state.invuln = Math.max(0, state.invuln - dt);
    state.dashTimer = Math.max(0, state.dashTimer - dt);
    state.boostTimer = Math.max(0, state.boostTimer - dt);

    if (playing) {
      state.speed = Math.min(430, 245 + state.shards * 3.4);
      state.dashEnergy = Math.min(100, state.dashEnergy + dt * 14);
      state.score += dt * (worldSpeed * 0.045);

      if (state.comboTimer > 0) {
        state.comboTimer -= dt;
        if (state.comboTimer <= 0) state.combo = 0;
      }

      // Movement
      const moveSpeed = 385;
      let tx = 0;
      let ty = 0;
      if (input.pointerActive) {
        const dx = input.pointerX - player.x;
        const dy = input.pointerY - player.y;
        tx = Math.max(-1, Math.min(1, dx / 70));
        ty = Math.max(-1, Math.min(1, dy / 70));
      } else {
        if (input.left) tx -= 1;
        if (input.right) tx += 1;
        if (input.up) ty -= 1;
        if (input.down) ty += 1;
      }
      player.vx = lerp(player.vx, tx * moveSpeed * 0.72, Math.min(1, dt * 10));
      player.vy = lerp(player.vy, ty * moveSpeed, Math.min(1, dt * 10));
      player.x = Math.max(66, Math.min(W * 0.48, player.x + player.vx * dt));
      player.y = Math.max(58, Math.min(H - 58, player.y + player.vy * dt));
      player.tilt = lerp(player.tilt, player.vy * 0.0014, Math.min(1, dt * 10));

      // Gentle ambient trail
      if (Math.random() < (state.dashTimer > 0 ? 0.95 : 0.35)) {
        spawnParticle(
          player.x - 16,
          player.y + (Math.random() - 0.5) * 10,
          -worldSpeed * 0.45,
          (Math.random() - 0.5) * 28,
          0.42,
          state.dashTimer > 0 ? 3.5 : 2,
          state.dashTimer > 0 ? '#8efdf2' : '#ffe194',
          state.dashTimer > 0
        );
      }

      // Spawners
      spawnShardT -= dt;
      if (spawnShardT <= 0) {
        spawnShardCluster();
        spawnShardT = 2.0 + Math.random() * 1.1;
      }
      spawnRingT -= dt;
      if (spawnRingT <= 0) {
        spawnWindRing();
        spawnRingT = 5.4 + Math.random() * 2.5;
      }
      spawnStormT -= dt;
      if (spawnStormT <= 0) {
        spawnStorm();
        spawnStormT = Math.max(1.05, 2.35 - state.shards * 0.022) + Math.random() * 0.7;
      }

      // Update shards
      for (const s of shardItems) {
        s.x -= worldSpeed * dt;
        const bob = Math.sin(state.time * 3.4 + s.ph) * 6;
        const sy = s.y + bob;
        const dist = Math.hypot(player.x - s.x, player.y - sy);
        if (!s.got && dist < (state.dashTimer > 0 ? 64 : 42)) {
          s.got = true;
          state.shards += 1;
          state.combo += 1;
          state.comboTimer = 3.2;
          state.score += 25 * Math.min(8, 1 + Math.floor(state.combo / 3));
          state.dashEnergy = Math.min(100, state.dashEnergy + 12);
          burst(s.x, sy, 14, '#ffe184', 175, true);
          sfxShard(state.combo - 1);
          if (!state.endless && state.shards >= GOAL_SHARDS) {
            finishRun('victory');
            return;
          }
        }
      }
      shardItems = shardItems.filter((s) => !s.got && s.x > -60);

      // Update wind rings
      for (const r of windRings) {
        r.x -= worldSpeed * dt;
        if (!r.used && Math.abs(player.x - r.x) < 28 && Math.abs(player.y - r.y) < r.ry + 8) {
          r.used = true;
          state.boostTimer = 1.6;
          state.dashEnergy = Math.min(100, state.dashEnergy + 40);
          state.score += 80;
          state.flash = 0.16;
          burst(r.x, r.y, 20, '#85f8ee', 200, true);
          sfxRing();
        }
      }
      windRings = windRings.filter((r) => r.x > -90);

      // Update storm orbs
      for (const st of storms) {
        st.x -= (worldSpeed + 35) * dt;
        st.y = st.baseY + Math.sin(state.time * st.bobSp + st.ph) * st.bobAmp;
        const dist = Math.hypot(player.x - st.x, player.y - st.y);
        if (!st.hit && dist < st.r + 14) {
          if (state.dashTimer > 0) {
            st.hit = true;
            state.score += 60;
            burst(st.x, st.y, 20, '#ffe399', 220, true);
            sfxRing();
          } else if (state.invuln <= 0) {
            st.hit = true;
            state.lives -= 1;
            state.combo = 0;
            state.comboTimer = 0;
            state.invuln = 1.35;
            state.hitstop = 0.055;
            state.shake = 12;
            state.flash = 0.34;
            burst(player.x, player.y, 24, '#ff9885', 220, true);
            sfxHit();
            if (state.lives <= 0) {
              finishRun('gameover');
              return;
            }
          }
        }
      }
      storms = storms.filter((st) => !st.hit && st.x > -100);

      if (state.score > state.best) {
        state.best = state.score;
      }
      syncHud();
    } else {
      // Gentle idle hover for background canvas
      player.y = H * 0.48 + Math.sin(state.time * 1.6) * 20;
      player.tilt = Math.cos(state.time * 1.6) * 0.06;
    }

    player.wingPhase += dt * (state.dashTimer > 0 ? 18 : 7.5);

    // Articulated scarf physics
    player.scarf[0].x = player.x - 6;
    player.scarf[0].y = player.y - 2;
    for (let i = 1; i < player.scarf.length; i++) {
      const prev = player.scarf[i - 1];
      const cur = player.scarf[i];
      cur.x -= worldSpeed * dt * 0.42;
      cur.y += Math.sin(state.time * 8 + i * 0.6) * dt * 36;
      const dx = prev.x - cur.x;
      const dy = prev.y - cur.y;
      const dist = Math.hypot(dx, dy) || 1;
      const segLen = 9.5;
      if (dist > segLen) {
        cur.x = prev.x - (dx / dist) * segLen;
        cur.y = prev.y - (dy / dist) * segLen;
      }
    }

    // Clouds & islands parallax
    for (const c of clouds) {
      c.x -= (worldSpeed * c.layer * dt) / W;
      if (c.x * W + c.w < -40) c.x = 1.15;
    }
    for (const isl of islands) {
      isl.x -= (worldSpeed * isl.speed * dt) / W;
      if (isl.x * W + isl.w < -80) {
        isl.x = 1.12;
        isl.y = 0.56 + Math.random() * 0.24;
      }
    }

    // Particles
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
    }
  }

  function finishRun(result) {
    if (state.score >= state.best) {
      state.best = state.score;
    }
    saveBest(state.best);
    if (result === 'victory') {
      document.getElementById('v-score').textContent = String(Math.floor(state.score));
      document.getElementById('v-best').textContent = String(Math.floor(state.best));
      document.getElementById('v-shards').textContent = String(state.shards);
      sfxVictory();
    } else {
      document.getElementById('g-score').textContent = String(Math.floor(state.score));
      document.getElementById('g-best').textContent = String(Math.floor(state.best));
      document.getElementById('g-shards').textContent = String(state.shards);
    }
    setState(result);
  }

  function drawSky() {
    const pIdx = state.dayPhase * PALETTES.length;
    const i0 = Math.floor(pIdx) % PALETTES.length;
    const i1 = (i0 + 1) % PALETTES.length;
    const t = pIdx - Math.floor(pIdx);
    const p0 = PALETTES[i0];
    const p1 = PALETTES[i1];

    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, lerpColor(p0.top, p1.top, t));
    grad.addColorStop(0.55, lerpColor(p0.mid, p1.mid, t));
    grad.addColorStop(1, lerpColor(p0.low, p1.low, t));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Stars
    const starAlpha = lerp(p0.star, p1.star, t);
    if (starAlpha > 0.04) {
      ctx.fillStyle = '#fff9e6';
      for (const s of stars) {
        ctx.globalAlpha = starAlpha * (0.45 + 0.55 * Math.sin(state.time * 2 + s.tw));
        ctx.beginPath();
        ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Sun & Astrolabe Sanctuary in the distance
    const sx = W * 0.76;
    const sy = H * 0.42;
    const sunGrad = ctx.createRadialGradient(sx, sy, 8, sx, sy, Math.max(W, H) * 0.34);
    sunGrad.addColorStop(0, 'rgba(255, 248, 210, 0.92)');
    sunGrad.addColorStop(0.16, 'rgba(255, 214, 128, 0.48)');
    sunGrad.addColorStop(1, 'rgba(255, 190, 100, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle crepuscular sunbeams
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(state.time * 0.03);
    ctx.fillStyle = 'rgba(255, 232, 168, 0.065)';
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(W * 0.65, -36);
      ctx.lineTo(W * 0.65, 36);
      ctx.closePath();
      ctx.fill();
    }
    // Rotating celestial brass astrolabe rings
    ctx.strokeStyle = 'rgba(255, 228, 158, 0.34)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 118, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(-state.time * 0.08);
    ctx.beginPath();
    ctx.ellipse(0, 0, 152, 42, 0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(state.time * 0.14);
    ctx.beginPath();
    ctx.ellipse(0, 0, 134, 34, -0.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawIslands() {
    for (const isl of islands) {
      const x = isl.x * W;
      const y = isl.y * H;
      ctx.save();
      ctx.translate(x, y);

      // Waterfall with glowing mist plume
      if (isl.waterfall) {
        const wf = ctx.createLinearGradient(0, 4, 0, H * 0.44);
        wf.addColorStop(0, 'rgba(210, 246, 255, 0.56)');
        wf.addColorStop(0.65, 'rgba(180, 232, 252, 0.16)');
        wf.addColorStop(1, 'rgba(180, 232, 252, 0)');
        ctx.fillStyle = wf;
        ctx.fillRect(isl.w * 0.34, 4, 10, H * 0.44);
        ctx.fillStyle = 'rgba(245, 252, 255, 0.45)';
        ctx.fillRect(isl.w * 0.34 + 2, 4, 3, H * 0.34);
      }

      // Shadowed cliff strata
      const rockGrad = ctx.createLinearGradient(0, 0, 0, isl.h * 1.15);
      rockGrad.addColorStop(0, 'rgba(54, 62, 104, 0.86)');
      rockGrad.addColorStop(0.6, 'rgba(34, 40, 76, 0.88)');
      rockGrad.addColorStop(1, 'rgba(18, 22, 52, 0.72)');
      ctx.fillStyle = rockGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(isl.w, 0);
      ctx.lineTo(isl.w * 0.88, isl.h * 0.36);
      ctx.lineTo(isl.w * 0.68, isl.h * 0.86);
      ctx.lineTo(isl.w * 0.48, isl.h * 1.18);
      ctx.lineTo(isl.w * 0.3, isl.h * 0.78);
      ctx.lineTo(isl.w * 0.12, isl.h * 0.42);
      ctx.closePath();
      ctx.fill();

      // Sunlit rock facet
      ctx.fillStyle = 'rgba(116, 108, 152, 0.28)';
      ctx.beginPath();
      ctx.moveTo(isl.w * 0.48, isl.h * 1.18);
      ctx.lineTo(isl.w * 0.68, isl.h * 0.86);
      ctx.lineTo(isl.w * 0.88, isl.h * 0.36);
      ctx.lineTo(isl.w, 0);
      ctx.lineTo(isl.w * 0.56, 0);
      ctx.closePath();
      ctx.fill();

      // Lush grassy rim with warm golden-hour bounce light
      ctx.fillStyle = 'rgba(72, 128, 108, 0.88)';
      ctx.beginPath();
      ctx.roundRect(-4, -6, isl.w + 8, 11, 5);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 220, 146, 0.58)';
      ctx.beginPath();
      ctx.roundRect(-2, -6, isl.w + 4, 4, 2);
      ctx.fill();

      // Hanging vines / moss accents
      ctx.strokeStyle = 'rgba(84, 148, 122, 0.55)';
      ctx.lineWidth = 2;
      for (let v = 0; v < 3; v++) {
        const vx = isl.w * (0.18 + v * 0.28);
        const vh = 12 + ((v * 11) % 14);
        ctx.beginPath();
        ctx.moveTo(vx, 3);
        ctx.lineTo(vx + Math.sin(state.time * 1.8 + v) * 2.5, vh);
        ctx.stroke();
      }

      // Marble arch/spire temple ruin with glowing amber lantern
      if (isl.spire) {
        const tx = isl.w * 0.46;
        ctx.fillStyle = 'rgba(226, 214, 194, 0.52)';
        ctx.fillRect(tx, -34, 10, 29);
        ctx.fillRect(tx + 18, -22, 6, 17);
        ctx.fillStyle = 'rgba(248, 228, 184, 0.65)';
        ctx.beginPath();
        ctx.moveTo(tx - 4, -34);
        ctx.lineTo(tx + 5, -52);
        ctx.lineTo(tx + 14, -34);
        ctx.closePath();
        ctx.fill();
        // Warm sanctuary lantern glow
        const lx = tx + 21;
        const ly = -25;
        const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, 12);
        lg.addColorStop(0, 'rgba(255, 232, 148, 0.95)');
        lg.addColorStop(1, 'rgba(255, 190, 90, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lx, ly, 12, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawClouds() {
    for (const c of clouds) {
      const cx = c.x * W;
      const cy = c.y * H;
      const g = ctx.createLinearGradient(cx, cy - c.h * 0.65, cx, cy + c.h * 0.6);
      g.addColorStop(0, `rgba(255, 244, 222, ${c.alpha * 1.15})`);
      g.addColorStop(1, `rgba(255, 200, 168, ${c.alpha * 0.22})`);
      ctx.fillStyle = g;

      const puffs = [
        { ox: 0, oy: -4, rx: c.w * 0.34, ry: c.h * 0.56 },
        { ox: -c.w * 0.25, oy: 4, rx: c.w * 0.24, ry: c.h * 0.42 },
        { ox: c.w * 0.25, oy: 5, rx: c.w * 0.25, ry: c.h * 0.4 },
      ];
      for (const p of puffs) {
        ctx.beginPath();
        ctx.ellipse(cx + p.ox, cy + p.oy, p.rx, p.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawActors() {
    // Wind Rings
    for (const r of windRings) {
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.strokeStyle = 'rgba(116, 248, 238, 0.9)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, r.rx, r.ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 236, 170, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, r.rx * 1.25, r.ry * 1.12, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Golden Sun-Shards
    for (const s of shardItems) {
      const sy = s.y + Math.sin(state.time * 3.4 + s.ph) * 6;
      ctx.save();
      ctx.translate(s.x, sy);
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
      g.addColorStop(0, 'rgba(255, 246, 198, 0.95)');
      g.addColorStop(0.5, 'rgba(255, 200, 76, 0.42)');
      g.addColorStop(1, 'rgba(255, 190, 60, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(Math.sin(state.time * 2.4 + s.ph) * 0.2);
      ctx.fillStyle = '#fff8dc';
      ctx.strokeStyle = '#f5a623';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(10, 0);
      ctx.lineTo(0, 14);
      ctx.lineTo(-10, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Storm Orbs (Hazards)
    for (const st of storms) {
      ctx.save();
      ctx.translate(st.x, st.y);
      const sg = ctx.createRadialGradient(0, 0, st.r * 0.2, 0, 0, st.r * 1.65);
      sg.addColorStop(0, 'rgba(32, 18, 52, 0.96)');
      sg.addColorStop(0.55, 'rgba(130, 36, 68, 0.55)');
      sg.addColorStop(1, 'rgba(130, 36, 68, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(0, 0, st.r * 1.65, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1b112f';
      ctx.strokeStyle = '#ff6b7b';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, st.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.rotate(state.time * 2.2 + st.ph);
      ctx.strokeStyle = 'rgba(255, 130, 145, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-st.r * 0.55, 0);
      ctx.lineTo(st.r * 0.55, 0);
      ctx.moveTo(0, -st.r * 0.55);
      ctx.lineTo(0, st.r * 0.55);
      ctx.stroke();
      ctx.restore();
    }

    // Flowing luminous teal-gold scarf
    if (player.scarf.length > 1) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 0; i < player.scarf.length - 1; i++) {
        const a = player.scarf[i];
        const b = player.scarf[i + 1];
        const w = (1 - i / player.scarf.length) * (state.dashTimer > 0 ? 11 : 8);
        ctx.strokeStyle = state.dashTimer > 0
          ? `rgba(255, 224, 128, ${0.85 * (1 - i / player.scarf.length)})`
          : `rgba(88, 232, 220, ${0.85 * (1 - i / player.scarf.length)})`;
        ctx.lineWidth = Math.max(1.5, w);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Player Sky-Glider
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.tilt);
    if (state.invuln > 0 && Math.floor(state.time * 16) % 2 === 0 && state.dashTimer <= 0) {
      ctx.globalAlpha = 0.48;
    }

    // Aura glow
    const ag = ctx.createRadialGradient(0, 0, 4, 0, 0, state.dashTimer > 0 ? 52 : 34);
    ag.addColorStop(0, state.dashTimer > 0 ? 'rgba(255, 236, 160, 0.85)' : 'rgba(130, 245, 236, 0.42)');
    ag.addColorStop(1, 'rgba(130, 245, 236, 0)');
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.arc(0, 0, state.dashTimer > 0 ? 52 : 34, 0, Math.PI * 2);
    ctx.fill();

    // Glider wing
    const flap = Math.sin(player.wingPhase) * 3;
    ctx.fillStyle = '#fff5dc';
    ctx.strokeStyle = '#d99838';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.lineTo(-16, -18 + flap);
    ctx.lineTo(-8, 0);
    ctx.lineTo(-16, 16 - flap * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cloaked traveler silhouette
    ctx.fillStyle = '#182c58';
    ctx.beginPath();
    ctx.ellipse(2, -3, 10, 6, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe59f';
    ctx.beginPath();
    ctx.arc(10, -5, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawMotesAndParticles() {
    ctx.fillStyle = '#ffeeb8';
    for (const m of motes) {
      const mx = ((m.x - state.time * m.sp) % 1 + 1) % 1 * W;
      const my = ((m.y + Math.sin(state.time * 1.1 + m.ph) * 0.025) % 1 + 1) % 1 * H;
      ctx.globalAlpha = 0.25 + 0.4 * Math.abs(Math.sin(state.time * 1.8 + m.ph));
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = particles[i];
      if (!p.active) continue;
      const a = 1 - p.life / p.maxLife;
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function render() {
    ctx.save();
    if (state.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }
    drawSky();
    drawClouds();
    drawIslands();
    if (state.mode !== 'title') {
      drawActors();
    }
    drawMotesAndParticles();

    if (state.flash > 0.01) {
      ctx.fillStyle = `rgba(255, 244, 210, ${state.flash * 0.42})`;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  let lastTs = 0;
  function loop(ts) {
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000 || 0.016));
    lastTs = ts;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Input handlers
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k === 'arrowup' || k === 'w') input.up = true;
    else if (k === 'arrowdown' || k === 's') input.down = true;
    else if (k === 'arrowleft' || k === 'a') input.left = true;
    else if (k === 'arrowright' || k === 'd') input.right = true;
    else if (k === ' ' || k === 'shift') {
      if (state.mode === 'playing') {
        e.preventDefault();
        ensureAudio();
        triggerDash();
      }
    } else if (k === 'escape' || k === 'p') {
      if (state.mode === 'playing') setState('paused');
      else if (state.mode === 'paused') setState('playing');
    }
  });
  window.addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    if (k === 'arrowup' || k === 'w') input.up = false;
    else if (k === 'arrowdown' || k === 's') input.down = false;
    else if (k === 'arrowleft' || k === 'a') input.left = false;
    else if (k === 'arrowright' || k === 'd') input.right = false;
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (state.mode !== 'playing') return;
    ensureAudio();
    input.pointerActive = true;
    input.pointerX = e.clientX;
    input.pointerY = e.clientY;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!input.pointerActive) return;
    input.pointerX = e.clientX;
    input.pointerY = e.clientY;
  });
  window.addEventListener('pointerup', () => { input.pointerActive = false; });
  window.addEventListener('pointercancel', () => { input.pointerActive = false; });

  // UI Buttons
  document.getElementById('btn-start').addEventListener('click', () => {
    ensureAudio();
    resetRun(false);
    setState('playing');
  });
  document.getElementById('btn-pause').addEventListener('click', () => {
    if (state.mode === 'playing') setState('paused');
    else if (state.mode === 'paused') setState('playing');
  });
  document.getElementById('btn-resume').addEventListener('click', () => setState('playing'));
  document.getElementById('btn-restart-p').addEventListener('click', () => { resetRun(false); setState('playing'); });
  document.getElementById('btn-replay-v').addEventListener('click', () => { resetRun(false); setState('playing'); });
  document.getElementById('btn-replay-g').addEventListener('click', () => { resetRun(false); setState('playing'); });
  document.getElementById('btn-endless').addEventListener('click', () => { state.endless = true; setState('playing'); });
  document.getElementById('touch-dash').addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    ensureAudio();
    triggerDash();
  });
  elBtnMute.addEventListener('click', () => {
    state.muted = !state.muted;
    elIcoSound.innerHTML = state.muted
      ? '<path d="M11 5L6 9H2v6h4l5 4V5z"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>'
      : '<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>';
  });

  window.addEventListener('resize', resize);
  resize();
  setState('title');

  const params = new URLSearchParams(window.location.search);
  if (params.get('autostart') === '1') {
    resetRun(false);
    setState('playing');
  }

  requestAnimationFrame(loop);
})();

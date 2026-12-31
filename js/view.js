'use strict';
// Canvas 렌더. 게임 상태는 읽기만 한다 (fx 큐 비우기 제외). DOM HUD 는 ui.js.
// 비스듬한 시점: 땅 위 (x, y) → 화면 ((x - y) * 2, x + y). 타일 16 = 마름모 64×32
const View = (() => {
  const $ = id => document.getElementById(id);
  const canvas = $('game'), ctx = canvas.getContext('2d');
  const shade = document.createElement('canvas'), sctx = shade.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const T = RE.TILE, M = RE.MAP;
  const CHIPS = {
    tree: ['#d6a768', '#9a663a', '#6a9130'], oldtree: ['#c08a50', '#6e4a2e', '#3f6a3a'],
    rock: ['#b4afa2', '#857b6c', '#5a5249'], ore: ['#f9dc8a', '#c97e45', '#857b6c'],
    bush: ['#96bb44', '#557f2a', '#bd3b2e'], reed: ['#96bb44', '#6a9130', '#96653c'],
    branch: ['#d6a768', '#9a663a', '#6a9130'], pebble: ['#b4afa2', '#857b6c', '#8f8a80'],
    debris: ['#e2b654', '#9a663a', '#b9c2d2'], build: ['#e2b654', '#d6a768', '#f6f1df'], mob: ['#bd3b2e', '#7d8290', '#f6f1df'],
    dirt: ['#a67648', '#7d5434', '#c2955f'], splash: ['#cdeae6', '#a67648', '#4f93a2'],
  };
  const LINKS = new Set(['fence', 'wall', 'gate']), PATHS = new Set(['bridge']);
  const FLAT = new Set(['bridge', 'spikes', 'farm', 'rug', 'flowerbed']); // 바닥에 깔려 사람 밑에 그린다
  const SPLIT = [0.75, 0.84, 0.75, 0.84]; // 나무마다 흔들리는 윗부분의 끝
  const CH = ART.CHUNK; // 바닥 조각 (화면 좌표)
  const FOG = 128, FT = FOG / T; // 안개 조각 (땅 좌표)
  let scale = 2, ox = 0, oy = 0, shake = 0, flash = 0, fade = 0, time = 0, toastLeft = 0, bashAt = 0, parts = [];
  let map = null; // 판마다 새로 만드는 바닥·안개
  let shadeImg = null, lit = null, hover = null;
  let freeze = 0, bannerLeft = 0, stepAt = 0, stepSide = 1, prints = [], ghosts = [], dripIn = 0;
  const flashes = new Map(), whites = new WeakMap(); // 맞은 적을 하얗게
  let marks = new WeakMap(), snares = []; // 사람마다 상처·붕대·젖음, 물렸던 덫
  const wetted = new WeakMap(); // 바지가 젖은 그림은 한 번만 만든다
  const BLOOD = ['#c4222b', '#8f141c', '#ff5560'];
  let turns = new WeakMap(); // 사람이 화면에서 어느 쪽을 보는지
  const mobTurns = new Map();

  // 확대 단계 = 그림 1픽셀이 기기 화면 몇 픽셀인가. scale = CSS 픽셀로 환산한 값
  const ZOOMS = [1, 1.5, 2, 2.5, 3, 4, 5, 6], ZOOM_KEY = 'shell-of-a-life-zoom';
  let zoomed = 0; // 0 = 화면에 맞춘 기본값
  try { if (localStorage.getItem(ZOOM_KEY) === null) { const v = localStorage.getItem('ruin-ember-zoom'); if (v !== null) localStorage.setItem(ZOOM_KEY, v); } zoomed = Number(localStorage.getItem(ZOOM_KEY)) || 0; } catch { /* 기본값 */ }
  const shortSide = () => Math.min(innerWidth, innerHeight) * (window.devicePixelRatio || 1);
  const zoomLevels = () => { // 짧은 쪽에 그림 240~1200픽셀이 보이는 단계만
    const list = ZOOMS.filter(z => shortSide() / z >= 240 && shortSide() / z <= 1200);
    return list.length ? list : [1];
  };
  const zoomNow = () => {
    const want = zoomed || shortSide() / (Math.min(innerWidth, innerHeight) < 500 ? 780 : 620); // 폰은 조금 더 멀리서 봐 지도를 넓게
    return zoomLevels().reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a));
  };
  function zoom(step) { // +1 가까이, -1 멀리, 0 기본값
    const list = zoomLevels(), i = list.indexOf(zoomNow());
    zoomed = step ? list[Math.max(0, Math.min(list.length - 1, i + step))] : 0;
    try { localStorage.setItem(ZOOM_KEY, zoomed); } catch { /* 저장 없이 */ }
    resize();
  }

  function resize() {
    const k = zoomNow(), dpr = window.devicePixelRatio || 1;
    scale = k / dpr;
    canvas.width = Math.ceil(innerWidth / scale);
    canvas.height = Math.ceil(innerHeight / scale);
    shade.width = Math.ceil(canvas.width / 2); // 어둠은 절반 크기로 계산한다
    shade.height = Math.ceil(canvas.height / 2);
    canvas.style.width = `${canvas.width * scale}px`;
    canvas.style.height = `${canvas.height * scale}px`;
    ctx.imageSmoothingEnabled = false; // 크기를 바꾸면 초기화되므로 매번
    shadeImg = null;
  }
  addEventListener('resize', resize);
  resize();

  const itemPos = i => ({ x: i.tx * T + 8, y: i.ty * T + 8 });
  const iso = (x, y, z = 0) => [Math.round((x - y) * 2), Math.round(x + y - z)];
  const unIso = (sx, sy) => ({ x: (sy + sx / 2) / 2, y: (sy - sx / 2) / 2 });
  const tileOf = (x, y) => Math.max(0, Math.min(M - 1, (y / T) | 0)) * M + Math.max(0, Math.min(M - 1, (x / T) | 0));
  const known = (x, y) => !!map.shown[tileOf(x, y)];

  // ── 효과 ── (입자는 화면 좌표)
  const spark = (x, y, color, vx, vy, life, gravity = 440, size = 4) => parts.push({ x, y, color, vx, vy, life, gravity, size });
  function burst(x, y, colors, count, power = 1, z = 24) {
    const [sx, sy] = iso(x, y, z);
    for (let i = 0; i < count; i++) {
      spark(sx + (Math.random() - 0.5) * 22, sy + (Math.random() - 0.5) * 8, colors[i % colors.length], (Math.random() - 0.5) * 190 * power,
        (-55 - Math.random() * 140) * power, 0.35 + Math.random() * 0.35, 440, i % 3 ? 4 : 2);
    }
  }
  function toast(text) {
    $('toast').textContent = text;
    $('toast').classList.add('on');
    toastLeft = 2.8;
  }
  function banner(title, sub) {
    const el = $('banner');
    el.firstElementChild.textContent = title;
    el.lastElementChild.textContent = sub;
    el.classList.remove('on');
    void el.offsetWidth; // 애니메이션을 처음부터
    el.classList.add('on');
    bannerLeft = 2.6;
  }
  function floatText(text, x, y, kind = '', z = 56) {
    const [sx, sy] = iso(x, y, z), el = document.createElement('div');
    el.className = `float ${kind}`;
    el.textContent = text;
    el.style.left = `${(sx - ox) * scale}px`;
    el.style.top = `${(sy - oy) * scale}px`;
    document.body.append(el);
    setTimeout(() => el.remove(), 900);
  }
  // 동료가 혼자 겪는 일과, 내가 없는 곳의 일은 건너뛴다
  const PRIVATE = new Set(['toast', 'deny', 'panel', 'hurt', 'enter', 'askRaze']);
  const people = s => [s, ...s.crew];
  const spot = q => (q.inside ? q.out : q.player);
  function consume(s) {
    for (const e of s.fx.splice(0)) {
      if (e.who != null && e.who !== s.id && (PRIVATE.has(e.type) || e.where !== s.inside)) continue;
      switch (e.type) {
        case 'toast': toast(e.text); continue;
        case 'chat': UI.chat(s, e); if (e.by !== s.id) SFX.play('ping'); continue;
        case 'emote': faces.set(e.by, { k: e.k, until: time + 2.6 }); SFX.play('ping'); continue;
        case 'panel': UI.open(e.name, e); continue;
        case 'askRaze': UI.askRaze(e); continue;
        case 'gain': floatText(e.text, e.x, e.y); break;
        case 'hit': {
          const actor = people(s).find(q => q.id === e.who);
          if ((e.mat === 'dirt' || e.mat === 'splash') && RE.digger(s) && ['dig', 'fill'].includes(actor?.action?.kind)) continue;
          SFX.play(e.with || (e.mat !== 'mob' ? e.mat : e.sound));
          if (e.with === 'drill' && e.mat === 'ore') SFX.play('ore'); // 굴착기로 캐도 쇳돌은 쇳소리가 난다
          if (e.crit || e.team || e.back || e.combo) SFX.play('crit');
          burst(e.x, e.y, CHIPS[e.mat] || CHIPS.build, 9);
          if (e.damage) {
            flashes.set(e.id, 0.12);
            const word = e.combo ? { blast: '폭파 ', execute: '처형 ', cloud: '독 폭발 ' }[e.combo] : e.back ? '뒤치기 ' : e.team ? '협공 ' : e.crit ? '치명타 ' : '';
            floatText(word + e.damage, e.x + (Math.random() - 0.5) * 8, e.y, word ? 'crit' : 'dmg', 48);
          }
          if (e.crit) { // 잠깐 멈칫하고 충격파
            freeze = calm ? 0 : 0.08;
            const [sx, sy] = iso(e.x, e.y, 30);
            for (let i = 0; i < 20; i++) {
              const a = (i / 20) * Math.PI * 2;
              spark(sx, sy, i % 2 ? '#ffd25e' : '#fff3b0', Math.cos(a) * 280, Math.sin(a) * 180, 0.22, 0);
            }
          }
          continue;
        }
        case 'miss': floatText('회피!', e.x, e.y, 'miss', 68); break;
        case 'heal': burst(e.x, e.y, ['#ff8fb0', '#ffd0dc'], 6, 0.5, 44); break;
        case 'bandage': mark(people(s).find(q => q.id === e.who) || s).wrap = WRAP; break;
        case 'trapped': snares.push({ x: e.x, y: e.y, t: 0 }); burst(e.x, e.y, BLOOD, 30, 0.9, 14); break;
        case 'revive': burst(e.x, e.y, ['#ff8fb0', '#ffd25e', '#fff3b0'], 40, 1, 44); break;
        case 'down': break;
        case 'dodge': burst(e.x, e.y, ['#d6b98a', '#f6f1df'], 10, 0.5, 4); break;
        case 'thud': burst(e.x, e.y, ['#d6a768', '#f6f1df', '#9a663a'], 30, 1, 4); break;
        case 'open': burst(e.x, e.y, ['#ffd25e', '#fff3b0', '#e0404f'], 36); break;
        case 'howl': {
          const c = RE.clock(s.t);
          banner(c.storm ? '한파 폭풍' : `${c.day}일째 밤`, c.storm ? '대습격이 시작된다' : '어둠 속에서 무언가 온다');
          break;
        }
        case 'dawn': banner(`${RE.clock(s.t).day}일째 아침`, '살아남았다'); break;
        case 'built': case 'upgrade': burst(e.x, e.y, CHIPS.build, 48); break;
        case 'craft': burst(e.x, e.y, ['#f6f1df', '#ffd25e'], 16); break;
        case 'water': burst(e.x, e.y, ['#9fdcff', '#d8f3f9', '#5fb4e0'], 26, 0.6, 18); break;
        case 'purr': burst(e.x, e.y, ['#ff8fb0', '#ffd0dc'], 8, 0.4, 30); floatText('♥', e.x, e.y, '', 36); break;
        case 'learn': burst(e.x, e.y, ['#ffd25e', '#fff3b0', '#8fb8ff'], 40, 1, 44); break;
        case 'crunch': burst(e.x, e.y, ['#c9c2b4', '#8a8072'], 5, 0.4, 3); break;
        case 'place': burst(e.x, e.y, ['#d6a768', '#9a663a', '#f6f1df'], 10, 0.6, 4); break;
        case 'break': burst(e.x, e.y, ['#9a663a', '#857b6c', '#6b4327'], 22); break;
        case 'boom': burst(e.x, e.y, ['#ffe27a', '#f7a531', '#dd5a1f', '#3c2b2c'], 44, 1.3, 12); break;
        case 'cloud': burst(e.x, e.y, ['#b4e66e', '#7cbc3e', '#4a7f24'], 44, 1.1, 12); break;
        case 'sear': burst(e.x, e.y, ['#ffe27a', '#f7a531', '#dd5a1f'], 6, 0.5, 6); break;
        case 'fuse': burst(e.x, e.y, ['#ffe27a', '#f6f1df'], 8, 0.5, 20); break;
        case 'snap': burst(spot(s).x, spot(s).y, ['#b9c2d2', '#f6f1df', '#9a663a'], 18, 0.8, 30); break;
        case 'bash':
          burst(e.x, e.y, ['#d6a768', '#b9c2d2'], 4, 0.7);
          if (time - bashAt < 0.3) continue;
          bashAt = time;
          break;
        case 'die': burst(e.x, e.y, ['#553a78', '#bd3b2e', '#b9c2d2', '#2c1d45'], 26); SFX.play(`die_${e.kind}`); continue;
        case 'rubble': burst(e.x, e.y, ['#b4afa2', '#857b6c', '#8f8a80'], 30, 1, 10); break;
        case 'orebreak': burst(e.x, e.y, ['#cfd8e8', '#8a96ad', '#ffd25e'], 30, 1, 10); break;
        case 'splash': burst(e.x, e.y, ['#cdeae6', '#f6f1df', '#4f93a2'], 12, 0.7, 4); break;
        case 'till': case 'fill': burst(e.x, e.y, CHIPS.dirt, 20, 0.7, 4); break;
        case 'hurt': shake = 2; flash = 0.3; break;
        case 'sleep': fade = 1.6; break;
        case 'enter': fade = 0.45; parts = []; prints = []; ghosts = []; snares = []; break;
        default:
      }
      SFX.play(e.sound || e.type);
    }
  }

  // 배경음악 분위기: 곁에 적이 있으면 스산하게, 던전은 울리게, 아니면 낮·밤
  function moodOf(s, c) {
    if (s.over) return '';
    const p = s.player, near = !s.inside && s.mobs.some(m => (!RE.MOBS[m.type].wild || m.angry) && Math.hypot(m.x - p.x, m.y - p.y) < 170);
    if (near || (!s.dive && c.storm && c.night)) return 'danger';
    if (s.dive) return 'cave';
    return c.dark > 0.45 ? 'night' : 'day';
  }

  // ── 발소리와 둘레 소리: 보고 있는 사람의 자리에서 ──
  let stride = 0, chirpIn = 2, rainIn = 0, fireIn = 0;
  function ambience(s, dt) {
    const p = s.player;
    if (p.walk && !s.ride && !s.dash && (stride -= dt) <= 0) {
      stride = 0.3;
      const k = Math.floor(p.y / T) * M + Math.floor(p.x / T);
      SFX.play(s.inside ? 'step_wood' : s.water[k] === 2 ? 'step_water' : s.biome[k] === 6 ? 'step_snow' : s.biome[k] === 4 ? 'step_sand' : 'step');
    }
    const c = RE.clock(s.t), wetSky = c.rain || c.storm;
    if (!s.inside && !s.dive && (chirpIn -= dt) <= 0) {
      chirpIn = c.night ? 1.5 + Math.random() * 2 : 7 + Math.random() * 9;
      if (!wetSky) SFX.play(c.night ? 'cricket' : 'bird');
    }
    if (wetSky && !s.inside && !s.dive && (rainIn -= dt) <= 0) { rainIn = 0.4; SFX.play(c.storm ? 'gale' : 'rain'); }
    if ((fireIn -= dt) <= 0) {
      fireIn = 0.2 + Math.random() * 0.45;
      if (!s.inside && s.builds.some(b => b.type === 'campfire' && b.fuel > 0 && Math.hypot(b.tx * T + 8 - p.x, b.ty * T + 8 - p.y) < 70)) SFX.play('fire');
    }
  }

  // ── 몸에 남는 것: 상처의 피, 감는 붕대, 젖은 바지 ──
  const WRAP = 1.5, WET = 7;
  function mark(q) {
    let m = marks.get(q);
    if (!m) marks.set(q, m = { bleed: q.bleed || 0, drip: 0, wrap: 0, wet: 0 });
    return m;
  }
  const splat = (p, spread, life = 9) => prints.push({ x: p.x + (Math.random() - 0.5) * spread, y: p.y + (Math.random() - 0.5) * spread, life, blood: 2 + Math.random() * 4 });
  function body(s, q, dt) {
    const m = mark(q), p = q.player, here = q.inside === s.inside;
    m.wrap = Math.max(0, m.wrap - dt);
    const inWater = !q.inside && !q.ride && wades(s, p);
    if (inWater) {
      m.wet = WET;
      if (p.walk && !calm && Math.random() < dt * 14) burst(p.x, p.y, ['#cdeae6', '#f6f1df', '#4f93a2'], 3, 0.6, 6);
    } else if (m.wet > 0) {
      m.wet = Math.max(0, m.wet - dt);
      if (!calm && here && Math.random() < dt * m.wet * 1.4) { // 바짓단에서 떨어지는 물
        const [x, y] = iso(p.x, p.y, 16);
        spark(x + (Math.random() - 0.5) * 16, y, '#8fd0ea', 0, 10, 0.3, 500, 2);
      }
    }
    if (here && q.bleed > m.bleed + 1) { // 새 상처
      burst(p.x, p.y, BLOOD, 26, 0.8, 30);
      for (let i = 0; i < 7; i++) splat(p, 16);
    }
    m.bleed = q.bleed || 0;
    if (here && m.bleed > 0 && (m.drip -= dt) <= 0) {
      m.drip = 0.3;
      const [x, y] = iso(p.x, p.y, 28);
      spark(x + (Math.random() - 0.5) * 12, y, BLOOD[0], (Math.random() - 0.5) * 20, 0, 0.36, 420, 3);
      if (!q.inside) splat(p, 7);
    }
  }
  // 젖은 그림: 허리 아래를 물빛으로 어둡게
  function soaked(img) {
    let c = wetted.get(img);
    if (!c) {
      wetted.set(img, c = HD.make(img.width, img.height));
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = 'rgba(14,34,78,.5)';
      g.fillRect(0, 54, c.width, c.height - 54);
      g.fillStyle = 'rgba(150,215,240,.55)';
      for (const [x, y] of [[27, 58], [36, 62], [30, 70], [38, 55]]) g.fillRect(x + c.width / 2 - 32, y, 2, 3); // 물기
    }
    return c;
  }
  // 붕대를 감는 동안: 상처를 드러내고 → 뭉치를 세 바퀴 돌려 한 겹씩 감고 → 매듭을 짓는다. 발 기준 (x, y), tall = 앉은 사람의 상처 자리
  function wrapping(x, y, left, side, female) {
    const u = 1 - left / WRAP, cx = x + 11 * side, cy = y - (female ? 16 : 13);
    const dot = (px, py, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(px), Math.round(py), w, h); };
    const block = (px, py, w, h, c) => { dot(px - 1, py - 1, w + 2, h + 2, HD.OUT); dot(px, py, w, h, c); };
    const turns = Math.min(3, Math.max(0, (u - 0.12) / 0.68 * 3)); // 감은 바퀴 수
    for (const [dx, dy, w] of [[-3, -3, 5], [1, 0, 4], [-1, 3, 3]]) dot(cx + dx * side, cy + dy, w, 3, turns < 1.6 ? '#b4232a' : '#8e3a35'); // 상처
    for (let i = 0; i < Math.ceil(turns); i++) { // 감긴 겹: 비스듬한 흰 띠
      const bx = cx + (i - 1) * 3 * side, part = Math.min(1, turns - i);
      for (let k = 0; k < Math.round(8 * part); k++) {
        const px = bx + (k * 0.45 - 2) * side, py = cy - 4 + k;
        dot(px - 1, py, 4, 1, HD.OUT);
        dot(px, py, 2, 1, k % 4 === 3 ? '#d8cfb6' : '#f6f1df');
      }
    }
    if (turns > 1.6) dot(cx - side, cy, 3, 3, '#e0696b'); // 배어 나온 피
    if (u < 0.8) { // 뭉치를 쥔 손이 상처를 돈다. 뒤로 넘어갈 때는 작게 보인다
      const a = Math.max(0, u - 0.12) / 0.68 * Math.PI * 6 - Math.PI / 2, far = Math.sin(a) < 0;
      const hx = cx + Math.cos(a) * 9 * side, hy = cy + Math.sin(a) * 6;
      ctx.strokeStyle = '#f6f1df';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 3);
      ctx.quadraticCurveTo((cx + hx) / 2, (cy + hy) / 2 - 6, hx, hy);
      ctx.stroke();
      const size = far ? 3 : 4;
      block(hx - size / 2, hy - size / 2, size, size, '#f6f1df');
      dot(hx, hy, 1, 1, '#c9bd9e');
      block(hx - 1 + 3 * side, hy + 1, 3, 3, '#f0b88a');
      return;
    }
    const pop = Math.min(1, (u - 0.8) / 0.2); // 매듭과 반짝임
    block(cx + 2 * side, cy - 1, 2, 2, '#f6f1df');
    for (const k of [1, 2, 3]) { dot(cx + (3 + k) * side, cy - 1 - k, 1, 1, '#f6f1df'); dot(cx + (3 + k) * side, cy + 1 + k, 1, 1, '#f6f1df'); }
    for (const [dx, dy] of [[-14, -20], [15, -24], [2, -34]]) {
      const px = cx + dx, py = cy + dy - pop * 8;
      dot(px - 4, py - 1, 9, 3, '#9dff8a');
      dot(px - 1, py - 4, 3, 9, '#9dff8a');
    }
  }

  // ── 안개: 탐험 경계를 넓게 흐리게 (땅 좌표로 칠하고 비스듬히 눕혀 그린다) ──
  const PAD = 6; // 지도 밖으로 안개를 이어 칠하는 칸 수 (그 너머는 늘 꽉 덮인다)
  const fogKey = (cx, cy) => (cy + 64) * 1024 + cx + 64;
  // 둘레 5×5칸에 퍼뜨린 '가 본 정도'(0~1). 가장자리 바깥은 가장자리 칸이 이어진다고 본다
  const TENT = [1, 2, 3, 2, 1], inMap = v => Math.max(0, Math.min(M - 1, v));
  function soft(tx, ty) {
    let sum = 0;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) sum += map.shown[inMap(ty + j) * M + inMap(tx + i)] * TENT[i + 2] * TENT[j + 2];
    return sum / 81;
  }
  const ease = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  // 흐린 가장자리에 선 물체도 옅게 나타난다 (x, y는 화면의 발밑 자리)
  function haze(x, y) {
    const q = unIso(x, y), gx = q.x / T - 0.5, gy = q.y / T - 0.5, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
    const v = (soft(x0, y0) * (1 - fx) + soft(x0 + 1, y0) * fx) * (1 - fy) + (soft(x0, y0 + 1) * (1 - fx) + soft(x0 + 1, y0 + 1) * fx) * fy;
    return 0.25 + 0.75 * ease((v - 0.45) / 0.4);
  }
  function fogTile(tx, ty) {
    const cx = Math.floor(tx / FT), cy = Math.floor(ty / FT), g = map.fog.get(fogKey(cx, cy));
    if (!g) return; // 아직 안 만든 조각은 처음 만들 때 지금 모습으로 칠한다
    const img = g.createImageData(T, T);
    const near = [-1, 0, 1].map(dy => [-1, 0, 1].map(dx => soft(tx + dx, ty + dy))), mid = near[1][1];
    const flat = (mid === 0 || mid === 1) && near.every(row => row.every(n => n === mid)); // 둘레 3칸까지 모두 같다
    for (let y = 0; y < T; y++) {
      for (let x = 0; x < T; x++) {
        const wx = tx * T + x, wy = ty * T + y, i = (y * T + x) * 4;
        // 지도 끝: 경계선이 보이지 않게 가장자리부터 안개가 들쭉날쭉 짙어진다
        const inner = Math.min(wx, wy, RE.SIZE - wx, RE.SIZE - wy);
        if (flat && inner > 90 && mid) continue; // 다 가 본 곳: 투명
        let cover = 1;
        if (!flat || inner <= 90) {
          const gx = (wx + 0.5) / T - 0.5, gy = (wy + 0.5) / T - 0.5;
          const x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
          const u = x0 - tx + 1, v = y0 - ty + 1;
          const seen = (near[v][u] * (1 - fx) + near[v][u + 1] * fx) * (1 - fy) + (near[v + 1][u] * (1 - fx) + near[v + 1][u + 1] * fx) * fy;
          const level = seen + (ART.noise(wx, wy, 14, 33) - 0.5) * 0.3; // 가장자리가 구름처럼 들쭉날쭉
          const fade = inner > 90 ? 0 : (44 - inner) / 100 + (ART.noise(wx, wy, 26, 41) - 0.5) * 0.5 + (ART.noise(wx, wy, 9, 42) - 0.5) * 0.18;
          cover = Math.max(Math.min(1, fade), ease((0.9 - level) / 0.8));
        }
        if (!cover) continue;
        const color = ART.fogColor(wx, wy);
        img.data[i] = color[0];
        img.data[i + 1] = color[1];
        img.data[i + 2] = color[2];
        img.data[i + 3] = Math.round(cover * 255);
      }
    }
    g.putImageData(img, (tx - cx * FT) * T, (ty - cy * FT) * T);
    map.fogSeen++;
  }
  function fogChunk(cx, cy) {
    const k = fogKey(cx, cy);
    let g = map.fog.get(k);
    if (!g) {
      const c = document.createElement('canvas');
      c.width = c.height = FOG;
      map.fog.set(k, g = c.getContext('2d'));
      for (let ty = cy * FT; ty < (cy + 1) * FT; ty++) for (let tx = cx * FT; tx < (cx + 1) * FT; tx++) fogTile(tx, ty);
    }
    return g.canvas;
  }
  // 조각을 한 장에 이어 붙인 뒤 한 번에 눕혀 그린다 (조각마다 눕히면 이음새에 줄이 생긴다)
  function drawFog() {
    const r = reach(), at = v => Math.floor(v / FOG), x0 = at(r.x0), x1 = at(r.x1), y0 = at(r.y0), y1 = at(r.y1), parts = [], had = map.fog.size;
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) parts.push([fogChunk(cx, cy), (cx - x0) * FOG, (cy - y0) * FOG]);
    // 둘레 안개 조각은 한 프레임에 하나씩 미리 (걸을 때 한 줄을 한꺼번에 만들면 멈칫한다). 화면 밖이라 덮개는 다시 안 만든다
    if (map.fog.size === had) {
      const seen = map.fogSeen;
      ring: for (let cy = y0 - 1; cy <= y1 + 1; cy++) {
        for (let cx = x0 - 1; cx <= x1 + 1; cx++) if (!map.fog.has(fogKey(cx, cy))) { fogChunk(cx, cy); break ring; }
      }
      map.fogSeen = seen;
    }
    const veil = map.veil || (map.veil = document.createElement('canvas')), key = `${x0} ${x1} ${y0} ${y1} ${map.fogSeen}`;
    if (key !== map.veilKey) {
      map.veilKey = key;
      veil.width = (x1 - x0 + 1) * FOG;
      veil.height = (y1 - y0 + 1) * FOG;
      const g = veil.getContext('2d');
      for (const [img, x, y] of parts) g.drawImage(img, x, y);
    }
    ctx.save();
    ctx.setTransform(2, 1, -2, 1, -ox, -oy);
    ctx.drawImage(veil, x0 * FOG, y0 * FOG);
    ctx.restore();
  }
  function updateFog(s) {
    const dirty = map.dirty; // 다시 칠할 안개 칸은 모아 두고 프레임마다 3ms 만큼만 칠한다
    const span = v => [v <= 3 ? -PAD : v - 3, v >= M - 4 ? M - 1 + PAD : v + 3]; // 흐림이 번지는 3칸까지, 가장자리는 바깥까지 같이
    for (let i = 0; i < M * M; i++) {
      if (s.explored[i] === map.shown[i]) continue;
      map.shown[i] = s.explored[i];
      const [x0, x1] = span(i % M), [y0, y1] = span((i / M) | 0);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) dirty.add(fogKey(x, y));
    }
    const end = performance.now() + 3;
    for (const k of dirty) {
      dirty.delete(k);
      fogTile((k % 1024) - 64, ((k / 1024) | 0) - 64);
      if (performance.now() > end) break;
    }
  }
  function keep(snowy, k, c) {
    const kept = map.ground[snowy];
    kept.delete(k); // 방금 쓴 것은 뒤로: 먼저 만든 순서로 버리면 발밑 조각이 지워져 검은 네모가 생긴다
    kept.set(k, c);
    if (kept.size > 120) kept.delete(kept.keys().next().value); // 안 쓴 지 오래된 것부터 버려 메모리를 묶어 둔다
    return c;
  }
  // 조각 하나를 잡고 프레임마다 ms 만큼만 그린다. 다 되면 넣는다
  function bake(s, want, ms) {
    if (!map.job) {
      if (!want) return;
      map.job = { ...want, it: ART.groundSteps(s, want.snowy, want.cx, want.cy) };
    }
    const { it, snowy, k } = map.job, end = performance.now() + ms;
    do {
      const r = it.next();
      if (!r.done) continue;
      keep(snowy, k, r.value);
      map.job = null;
      return;
    } while (performance.now() < end);
  }
  // 고친 땅: 개간(풀 단계)·메움이 바뀌면 둘레의 바닥 조각을 다시 그린다. 새로 그릴 때까지는 옛 조각을 보여 준다
  function mend(s) {
    const sites = [s.cabin.x, s.cabin.y, s.bunker.x, s.bunker.y].join();
    if (map.sites !== sites) {
      for (const kept of map.ground) for (const old of kept.values()) old.stale = true;
      map.sites = sites;
      map.job = null; // 그리던 조각은 옛 땅이 섞인다
    }
    for (let k = 0; k < M * M; k++) {
      const v = (s.soil[k] ? 1 + RE.sodStage(s, k) : 0) | (s.filled[k] ? 8 : 0);
      if (v === map.patched[k]) continue;
      const [x, y] = iso((k % M) * T + 8, ((k / M) | 0) * T + 8);
      for (const kept of map.ground) {
        for (let cy = Math.floor((y - 48) / CH); cy <= Math.floor((y + 48) / CH); cy++) {
          for (let cx = Math.floor((x - 80) / CH); cx <= Math.floor((x + 80) / CH); cx++) {
            const old = kept.get(`${cx},${cy}`);
            if (old) old.stale = true;
          }
        }
      }
      map.patched[k] = v;
      map.job = null;
      if (s.filled[k] && !s.soil[k]) map.patches.add(k); else map.patches.delete(k); // 갓 메운 칸의 다진 흙
    }
  }
  // 화면에 걸친 바닥 조각 (pad = 둘레를 몇 겹 더)
  function overView(pad, fn) {
    for (let cy = Math.floor(oy / CH) - pad; cy <= Math.floor((oy + canvas.height) / CH) + pad; cy++) {
      for (let cx = Math.floor(ox / CH) - pad; cx <= Math.floor((ox + canvas.width) / CH) + pad; cx++) fn(cx, cy);
    }
  }
  // 화면에 걸친 땅 범위 (땅 좌표의 바깥 네모)
  function reach() {
    const W = canvas.width, H = canvas.height;
    return { x0: unIso(ox, oy).x, x1: unIso(ox + W, oy + H).x, y0: unIso(ox + W, oy).y, y1: unIso(ox, oy + H).y };
  }
  function build(s) {
    map = { state: s, ground: [new Map(), new Map()], fog: new Map(), fogSeen: 0, shown: new Uint8Array(M * M), patched: new Uint8Array(M * M), patches: new Set(), dirty: new Set() };
    parts = [];
    prints = [];
    ghosts = [];
    snares = [];
    marks = new WeakMap();
    turns = new WeakMap();
    mobTurns.clear();
    flashes.clear();
  }

  const whiteOf = img => {
    let w = whites.get(img);
    if (!w) {
      w = document.createElement('canvas');
      w.width = img.width;
      w.height = img.height;
      const g = w.getContext('2d');
      g.drawImage(img, 0, 0);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = '#fff';
      g.fillRect(0, 0, img.width, img.height);
      whites.set(img, w);
    }
    return w;
  };

  // ── 그리기 도구 ──
  function ellipse(x, y, rx, ry) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  function sprite(img, x, y, flip) {
    if (!flip) return ctx.drawImage(img, x, y);
    ctx.save();
    ctx.translate(x + img.width, y);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  }
  function scene(outdoor) { // 바깥에서만 안개 가장자리의 물체를 옅게 그린다
    const items = [], shadows = [];
    return {
      add(img, x, y, ax, ay, opt = {}) {
        const item = { img, x: Math.round(x - (opt.flip ? img.width - ax : ax)), y: Math.round(y - ay), base: opt.base ?? y, ...opt };
        if (outdoor) item.alpha = (item.alpha ?? 1) * haze(x, y); // 발밑 자리로 잰다. base 는 그리는 순서일 뿐이다
        items.push(item);
      },
      shadow(x, y, rx, ry) { shadows.push([x, y, rx, ry]); },
      custom(base, fn) { items.push({ base, fn }); },
      draw() {
        ctx.fillStyle = 'rgba(30,24,10,.3)';
        for (const sh of shadows) ellipse(...sh);
        items.sort((i, j) => i.base - j.base);
        for (const it of items) {
          if (it.fn) { ctx.globalAlpha = 1; it.fn(); continue; }
          const { img, x, y } = it;
          ctx.globalAlpha = it.alpha ?? 1;
          if (it.sway) { // 나무는 윗부분만 흔들린다
            const top = Math.round(img.height * it.split);
            ctx.drawImage(img, 0, 0, img.width, top, x + it.sway, y, img.width, top);
            ctx.drawImage(img, 0, top, img.width, img.height - top, x, y + top, img.width, img.height - top);
          } else if (it.water !== undefined) dipped(it.water, () => sprite(img, x, y, it.flip));
          else sprite(img, x, y, it.flip);
        }
        ctx.globalAlpha = 1;
      },
    };
  }

  // ── 주인공 ──
  const wades = (s, p) => {
    const k = tileOf(p.x, p.y);
    // 물가는 둥글게 그려진다. 칸이 여울이어도 눈밭·풀밭으로 보이는 구석에서는 잠기지 않는다
    return s.water[k] === RE.FORD && !s.grid.has(k) && ART.terrain(s).wet(p.x, p.y) > 0.5;
  };
  // 물에 잠긴 몸: 잘라 내지 않고 line 아래를 비치게 그린다 (자르면 숙였을 때 머리만 남는다)
  function dipped(line, draw) {
    const alpha = ctx.globalAlpha;
    for (const [top, k] of [[line - 1000, 1], [line, 0.4]]) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(-1e5, top, 2e5, 1000);
      ctx.clip();
      ctx.globalAlpha = alpha * k;
      draw();
      ctx.restore();
    }
  }
  // 화면에서 보는 쪽: 일할 때는 대상 쪽, 걸을 때는 가는 쪽, 그 밖에는 바라보는 방향이 바뀐 쪽
  // 떠 있는 것: 군주는 둥실, 박쥐는 파닥
  const floating = m => (m.type === 'boss' ? Math.round(Math.sin(time * 2.5) * 4) - 4 : m.type === 'bat' ? Math.round(Math.sin(time * 7 + m.id) * 4) : 0);

  function turn(q) {
    const p = q.player, face = q.face;
    let v = turns.get(q);
    if (!v) turns.set(q, v = { x: p.x, y: p.y, left: false, up: false, face: '', shift: [0, 0], dp: 0 });
    const dx = p.x - v.x, dy = p.y - v.y, step = Math.hypot(dx, dy), ref = q.action && q.action.ref;
    let to = null;
    if (q.action?.kind === 'sit') to = face; // 앉으면 의자가 향한 쪽
    else if (ref) { const at = ref.tx === undefined ? ref : itemPos(ref); to = [at.x - p.x, at.y - p.y]; }
    else if (step > 12) v.face = ''; // 문을 드나들 때처럼 순간 이동
    else if (step > 0.05) to = [dx, dy];
    if (!to && v.face !== `${face}`) to = face;
    if (to) {
      const sx = (to[0] - to[1]) * 2, sy = to[0] + to[1];
      if (Math.abs(sx) > Math.abs(sy) * 0.3) v.left = sx < 0;
      if (Math.abs(sy) > Math.abs(sx) * 0.3) v.up = sy < 0;
    }
    Object.assign(v, { x: p.x, y: p.y, face: `${face}` });
    return v;
  }
  // 지금 하는 동작(Pose 의 이름), 든 것, 한 바퀴 중 어디(u, 0 = 맞는 순간)
  function working(s, q) {
    if (q.swing > 0 && q.shooting) return { name: 'shoot', tool: 'bow', u: Pose.attack(1 - q.swing / 0.3) };
    if (q.swing > 0) {
      const held = RE.weapon(q.tools, q.held);
      const tool = held === 'rod' || (held === 'shovel' && q.tools.shovel > 1) ? null : held || null;
      return { name: tool === 'sword' ? 'slash' : tool === 'hammer' ? 'hammer' : RE.POWERED[tool] ? 'cut' : tool ? 'chop' : 'punch', tool, u: Pose.attack(1 - q.swing / 0.3) };
    }
    const a = q.action;
    if (!a || a.kind === 'sit') return null;
    const u = ((a.tick || 0) % 0.35) / 0.35;
    if (a.kind === 'water') return { name: 'reach', tool: null, u }; // 꽃은 맨손으로 물을 준다
    if (a.kind === 'till') return { name: 'chop', tool: 'hoe', u };
    if (a.kind === 'work' && a.site?.kind === 'raise' && !a.site.base) return { name: 'dig', tool: 'shovel', u }; // 터 다지기
    if (a.kind === 'dig' || a.kind === 'fill') return RE.digger(s) ? { name: 'reach', tool: null, u, digger: true } : { name: 'dig', tool: 'shovel', u };
    if (RE.POWERED[a.tool]) return { name: 'cut', tool: a.tool, u: (time * 9) % 1 };
    if (a.kind === 'raze') return { name: 'chop', tool: 'axe', u }; // 건물 해체
    const need = a.ref && a.ref.type in RE.NODES && RE.NODES[a.ref.type].tool;
    const tool = a.kind === 'revive' || a.kind === 'crop' ? null : !a.ref ? 'hammer' : need || null;
    return { name: !tool ? 'reach' : tool === 'hammer' ? 'hammer' : 'chop', tool, u };
  }
  // 휘두른 자리에 남는 잔상: 꼬리는 가늘고 날 쪽은 굵게
  function trail(name, up, u) {
    const now = Pose.amount(u), after = u < 0.07;
    if (!after && u < 0.8) return;
    const from = after ? 0.45 + u * 5 : Math.max(0, now - 0.5);
    if (now - from < 0.08) return;
    const at = (i, r) => {
      const [x, y, angle] = Pose.hand(name, up, from + ((now - from) * i) / 8);
      return [x + Math.sin(angle) * r, y - Math.cos(angle) * r];
    };
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) ctx.lineTo(...at(i, 34));
    for (let i = 8; i >= 0; i--) ctx.lineTo(...at(i, 34 - (13 * i) / 8));
    ctx.fillStyle = `rgba(255,246,220,${after ? 0.55 * (1 - u / 0.07) : 0.55})`;
    ctx.fill();
  }
  // 휘두르는 사람: 먼 팔 → 기울어진 몸 → 가까운 팔과 도구 (등지고 내리칠 때는 몸 뒤)
  function striking(s, q, busy, v, x, y) {
    const set = ART.doll(q.outfit, q.wear, q.tools.bag)[v.up ? 'back' : 'front'];
    const tier = busy.tool && busy.tool !== 'hammer' ? q.tools[busy.tool] || 1 : 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(v.left ? -1 : 1, 1);
    if (set.act) { // 새 그림: 동작 장면과 손에 쥔 도구
      const f = set.act(busy), icon = busy.tool && ART[busy.tool + (tier || 1)];
      const hold = () => {
        if (busy.name === 'shoot') return ART.holdBow(ctx, tier, f.hand[0], f.hand[1], busy.u >= 0.6 ? 7 : 0); // 놓기 전에는 당긴 채
        if (!icon) return;
        ctx.save();
        ctx.translate(...f.hand);
        ctx.rotate(f.turn);
        ctx.drawImage(icon, -8, -30, 38, 38); // 자루 끝을 손에
        ctx.restore();
      };
      if (f.behind) hold();
      ctx.drawImage(f.img, -f.ax, -f.ay);
      if (!f.behind) hold();
      return ctx.restore();
    }
    const f = ART.armFrame(q.outfit, v.up, busy.name, busy.tool, tier, ((busy.u * Pose.STEPS) | 0) % Pose.STEPS, q.wear);
    const p = f.pose, draw = img => ctx.drawImage(img.img, -img.ax, -img.ay);
    if (f.far) draw(f.far);
    if (p.under) draw(f.near);
    ctx.save();
    ctx.transform(1, 0, -p.lean, p.sy, 0, 0); // 발은 두고 윗몸만 기운다
    ctx.drawImage(f.far ? set.bare : set.work, -32, -78);
    ctx.restore();
    if (!p.under) draw(f.near);
    if (!calm && busy.tool && busy.name !== 'cut' && busy.name !== 'shoot') trail(busy.name, v.up, busy.u);
    ctx.restore();
  }
  // ── 굴착기 ──
  // 손에 든 동안 타고 다닌다. 팔은 길이가 정해진 붐·스틱·바가지를 관절로 풀어 긋는다
  // 동작표: [진행 0~1, 바가지 끝 앞거리, 높이, 바가지 각도(도: 0 앞, -90 아래), 담긴 흙]. R = 붐 밑에서 일하는 칸까지
  const RIG = {
    rest: () => [[0, 22, 14, -130, 0], [1, 22, 14, -130, 0]],
    // 파기: 뻗기 → 이빨 박기 → 끌어당기며 담기 → 들기 → 앞에 쏟기
    dig: R => [[0, 22, 14, -130, 0], [0.18, R + 9, 13, -45, 0], [0.3, R + 8, -3, -80, 0], [0.5, R - 4, -3, -150, 0.6],
      [0.62, R - 7, 5, -185, 1], [0.76, R, 30, -180, 1], [0.9, R + 10, 24, -55, 0], [1, 22, 14, -130, 0]],
    // 메우기: 발치의 흙 담기 → 들어 올려 뻗기 → 물 위에 쏟기
    fill: R => [[0, 22, 14, -130, 0], [0.16, 20, -1, -90, 0], [0.32, 10, 0, -170, 1], [0.5, 16, 29, -180, 1],
      [0.66, R + 2, 24, -172, 1], [0.82, R + 6, 14, -50, 0], [1, 22, 14, -130, 0]],
    swing: () => [[0, 30, 34, -20, 0], [0.4, 42, 3, -105, 0], [1, 22, 14, -130, 0]],
  };
  function sample(keys, p) {
    let i = 1;
    while (i < keys.length - 1 && keys[i][0] < p) i++;
    const a = keys[i - 1], b = keys[i], u = Math.max(0, Math.min(1, (p - a[0]) / (b[0] - a[0] || 1)));
    const t = u * u * (3 - 2 * u); // 유압답게 천천히 떼고 천천히 멈춘다
    return a.map((v, k) => v + (b[k] - v) * t);
  }
  function path(pts, width, color) { // 테두리를 두른 굵은 선
    for (const [c, w] of [[HD.OUT, width + 3], [color, width]]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    }
  }
  const ram = (a, b, tube = '#6b7280') => { // 유압 실린더: 굵은 통에서 가는 반짝이는 봉이 나온다
    const mid = [a[0] + (b[0] - a[0]) * 0.55, a[1] + (b[1] - a[1]) * 0.55];
    path([mid, b], 1.6, '#dfe6f2');
    path([a, mid], 3.4, tube);
  };
  // 운전석 얼굴. o.glass 가 있으면 창 안에서만 보인다
  function driver(q, back, o) {
    const [sx, sy] = o.seat, big = o.glass ? 20 : 16;
    ctx.save();
    if (o.glass) {
      ctx.beginPath();
      for (const [gx, gy] of o.glass) ctx.lineTo(gx, gy);
      ctx.clip();
      ctx.globalAlpha = 0.9;
    }
    ctx.drawImage((back ? ART.backFaces : ART.faces)[q.outfit], sx - big / 2, sy - big / 2 - 1, big, big);
    ctx.restore();
  }

  // 끝으로 갈수록 굵기가 달라지는 팔 마디: 테두리를 두르고 위는 밝게, 아래는 어둡게
  function beam(pts, widths) {
    const up = [], down = [];
    pts.forEach(([x, y], i) => {
      const [ax, ay] = pts[Math.max(0, i - 1)], [bx, by] = pts[Math.min(pts.length - 1, i + 1)], far = Math.hypot(bx - ax, by - ay) || 1;
      let nx = (by - ay) / far, ny = -(bx - ax) / far;
      if (ny > 0.01 || (Math.abs(ny) <= 0.01 && nx > 0)) { nx = -nx; ny = -ny; } // 빛은 왼쪽 위에서
      const w = widths[i] / 2;
      up.push([x + nx * w, y + ny * w]);
      down.push([x - nx * w, y - ny * w]);
    });
    const shape = [...up, ...down.slice().reverse()];
    ctx.beginPath();
    for (const [x, y] of shape) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.strokeStyle = HD.OUT;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = '#cf8630';
    ctx.fill();
    const stripe = (side, k, color, width) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      pts.forEach(([x, y], i) => ctx.lineTo(x + (side[i][0] - x) * k, y + (side[i][1] - y) * k));
      ctx.stroke();
    };
    stripe(down, 0.55, '#96551f', 2.2);
    stripe(up, 0.55, '#f2b654', 1.6);
  }

  // at(h, z) = 팔이 움직이는 세로 면의 점을 화면 좌표로. side = 바가지 폭 방향
  function digArm(at, side, tipH, tipZ, deg, load, art) {
    // 그림 팔은 몸통이 커서 마디도 길고 관절이 높다
    const [BOOM, STICK, BUCKET, high] = art ? [34, 28, 17, 20] : [26, 21, 12, 13], P = [0, high];
    const a = (deg * Math.PI) / 180, d = [Math.cos(a), Math.sin(a)], n = [-d[1], d[0]];
    let vx = tipH - d[0] * BUCKET - P[0], vz = tipZ - d[1] * BUCKET - P[1];
    const far = Math.hypot(vx, vz) || 1, len = Math.max(BOOM - STICK + 2, Math.min(BOOM + STICK - 0.5, far));
    vx *= len / far; vz *= len / far;
    const W = [P[0] + vx, P[1] + vz];
    const lift = Math.atan2(vz, vx) + Math.acos(Math.max(-1, Math.min(1, (BOOM * BOOM + len * len - STICK * STICK) / (2 * BOOM * len))));
    const E = [P[0] + BOOM * Math.cos(lift), P[1] + BOOM * Math.sin(lift)];
    const knee = [(P[0] + E[0]) / 2 - Math.sin(lift) * 5, (P[1] + E[1]) / 2 + Math.cos(lift) * 5]; // 굽은 붐
    const along = (from, to, t, up = 0) => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t + up];
    const tail = along(E, W, -0.26); // 스틱 뒤끝: 실린더가 미는 곳
    const bit = (u, v) => [W[0] + d[0] * u + n[0] * v, W[1] + d[1] * u + n[1] * v]; // 바가지 안 좌표: u 이빨 쪽, v 등 쪽
    const S = q => at(q[0], q[1]);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const earth = (u, v) => { // 바가지에 담긴 흙
      if (load <= 0.05) return;
      const [x, y] = S(bit(u, v));
      for (const [dx, dy, r, c] of [[0, 0, 5.5, '#6e4526'], [-2.5, -1.5, 3, '#a06a40'], [2.5, -1, 2.6, '#8a5c35']]) {
        ctx.fillStyle = c;
        ellipse(x + dx, y + dy * load, r * (0.5 + load / 2), r * 0.7 * load);
      }
    };
    if (art) { // 새 몸통에 맞춘 굵은 팔
      ram(at(8, high - 7), S(along(P, knee, 0.95)), '#b8741f');
      beam([S(P), S(knee), S(E)], [11, 10, 7]);
      ram(S(along(P, knee, 0.85, 7)), S(tail), '#b8741f');
      beam([S(tail), S(E), S(W)], [6, 9, 5]);
      ram(S(along(E, W, 0.25, 4)), S(bit(1, 7)), '#b8741f');
    } else {
      ram(at(6, 6), S(along(knee, E, 0.15)));
      path([S(P), S(knee), S(E)], 6, '#e2b654');
      path([S(along(P, knee, 0.2, 1.4)), S(knee), S(along(knee, E, 0.8, 1.4))], 1.2, '#f9dc8a');
      ram(S(along(P, knee, 0.85, 5)), S(tail));
      path([S(tail), S(E), S(W)], 4, '#d8a843');
      ram(S(along(E, W, 0.25, 3)), S(bit(1, 5)));
    }
    const big = BUCKET / 12; // 바가지 모양은 12 를 기준으로 그렸다
    const bowl = [[-2, -1.5], [1, 5], [6.5, 6.5], [10.5, 4], [13, 0], [9, -1], [5, -2.5], [1, -2.5]];
    const corner = ([u, v], offset) => { const [x, y] = S(bit(u * big, v * big)); return [x + side[0] * offset * big, y + side[1] * offset * big]; };
    const plate = (pts, color) => {
      ctx.fillStyle = color;
      ctx.strokeStyle = HD.OUT;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (const [x, y] of pts) ctx.lineTo(x, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };
    plate(bowl.map(p => corner(p, -4)), art ? '#3d3431' : '#4d525e'); // 먼 옆판
    for (let i = 0; i < 4; i++) plate([corner(bowl[i], -4), corner(bowl[i + 1], -4), corner(bowl[i + 1], 3), corner(bowl[i], 3)], art ? '#584c45' : '#6b7280'); // 등판
    earth(5.5 * big, -0.5 * big);
    plate(bowl.map(p => corner(p, 3)), art ? '#75665b' : '#8b919e');
    for (const u of [0, 3.4]) { // 이빨
      const [x, y] = S(bit(BUCKET + 0.5, (u - 0.5) * big)), [x2, y2] = S(bit(BUCKET + 4, (u - 1.5) * big));
      path([[x, y], [x2, y2]], 1.4, art ? '#d8cbb6' : '#dfe6f2');
    }
    for (const q of [P, E, W]) { // 핀
      const [x, y] = S(q);
      ctx.fillStyle = HD.OUT; ellipse(x, y, 2.4, 2.4);
      ctx.fillStyle = '#b9c2d2'; ellipse(x, y, 1.1, 1.1);
    }
    return S(bit(8, -1)); // 흙이 쏟아지는 곳
  }
  function excavator(s, q, sc, v, busy) {
    const a = q.action && (q.action.kind === 'dig' || q.action.kind === 'fill') ? q.action : null;
    const [x, y] = iso(q.player.x, q.player.y);
    const target = a && iso(a.tx * T + 8, a.ty * T + 8);
    const left = target && target[0] !== x ? target[0] < x : v.left, back = (target ? target[1] < y : v.up) ? 1 : 0;
    const body = ART.excavator[back], mirror = left ? -1 : 1;
    let e = [(left ? -2 : 2) / Math.sqrt(5), (back ? -1 : 1) / Math.sqrt(5)], R = 0;
    // 일할 때는 조금 물러나 앉아 바가지가 궤도 앞에서 움직이게
    for (const i of [0, 1]) v.shift[i] += ((a ? e[i] * 11 : 0) - v.shift[i]) * (calm ? 1 : 0.2);
    const ox = x - Math.round(v.shift[0]), oy = y - Math.round(v.shift[1]);
    const foot = [ox + body.foot[0] * mirror, oy + body.foot[1]];
    if (target) { // 팔은 일하는 칸을 똑바로 향한다
      const dx = target[0] - foot[0], dy = target[1] - foot[1], far = Math.hypot(dx, dy) || 1;
      e = [dx / far, dy / far];
      R = Math.max(14, Math.min(40, far));
    }
    const p = a ? Math.max(0, Math.min(1, 1 - a.left / a.total)) : q.swing > 0 ? 1 - q.swing / 0.3 : 0;
    const move = a ? a.kind : q.swing > 0 ? 'swing' : 'rest';
    const [, tipH, tipZ, deg, load] = sample(RIG[move](R), p);
    const walking = q.player.walk > 0, shiver = !calm && a && a.kind === 'dig' && p > 0.28 && p < 0.6 ? Math.round(Math.sin(time * 45)) : 0;
    const by = oy + shiver;
    const at = (h, z) => [foot[0] + e[0] * h, foot[1] + shiver + e[1] * h - z];
    const side = [-e[0] * 0.9, Math.abs(e[0]) * 0.45];
    let pour = null;
    const arm = () => { pour = digArm(at, side, tipH, tipZ, deg, load, ART.excavator.art); };
    const machine = () => {
      ctx.save();
      ctx.translate(ox, by);
      ctx.scale(mirror, 1);
      ctx.drawImage(body.img[walking ? ((q.player.walk * 10) | 0) % 2 : 0], -body.ax, -body.ay);
      driver(q, back, body);
      ctx.restore();
      if (calm || (!a && !walking)) return; // 배기 연기
      const [px, py] = body.pipe;
      for (let i = 0; i < 3; i++) {
        const age = (time * 1.4 + i / 3) % 1;
        ctx.fillStyle = `rgba(120,116,112,${0.45 * (1 - age)})`;
        ellipse(ox + px * mirror + age * 5, by + py - age * 18, 2 + age * 4, 2 + age * 3);
      }
    };
    sc.shadow(ox, oy, 42, 17);
    // 등 돌린 팔은 몸 뒤에, 이쪽을 보는 팔은 몸 앞에
    sc.custom(y, () => {
      if (back) { arm(); machine(); } else { machine(); arm(); }
      if (!a) { v.dp = 0; return; }
      const dump = a.kind === 'dig' ? 0.84 : 0.74, bite = a.kind === 'dig' ? 0.28 : 0.2;
      if (v.dp < bite && p >= bite) { // 이빨이 땅에 박히는 순간
        burst(a.kind === 'dig' ? a.tx * T + 8 : q.player.x, a.kind === 'dig' ? a.ty * T + 8 : q.player.y, CHIPS.dirt, 10, 0.55, 3);
        SFX.play('dirt');
      }
      if (v.dp < dump && p >= dump) { // 쏟는 순간
        for (let i = 0; i < 16; i++) spark(pour[0] + (Math.random() - 0.5) * 8, pour[1] + Math.random() * 5, CHIPS.dirt[i % 3], (Math.random() - 0.5) * 44, Math.random() * 40, 0.42, 520, i % 3 ? 4 : 2);
        SFX.play(a.kind === 'fill' ? 'splash' : 'dirt');
      }
      v.dp = p;
    });
  }
  // ── 탈것: 타고 있으면 차와 사람을 함께, 다른 일을 하느라 내리면 뒤에 세워 둔다 ──
  function vehicle(s, q, sc, v, parked) {
    const [px, py] = iso(q.player.x, q.player.y), back = v.up ? 1 : 0, mirror = v.left ? -1 : 1;
    const o = ART.rides[q.ride][back], going = !parked && q.player.walk > 0;
    // 일하는 동안 세워 둔 것은 사람을 가리지 않게 늘 뒤에. 트럭은 커서 더 멀리
    const [aside, behind] = !parked ? [0, 0] : q.ride === 'truck' ? [70, 34] : [52, 26];
    const x = px - mirror * aside, y = py - behind;
    sc.shadow(x, y, o.shadow, Math.round(o.shadow * 0.42));
    sc.custom(y, () => {
      const bob = !calm && going && q.ride !== 'bike' ? Math.round(Math.sin(time * 38)) : 0;
      ctx.save();
      ctx.translate(x, y + bob);
      ctx.scale(mirror, 1);
      const [sx, sy] = o.seat, truck = q.ride === 'truck', bike = q.ride === 'bike';
      const rider = !parked && !truck, coat = HD.C[HD.dress(HD.LOOKS[q.outfit], q.wear).coat], pants = HD.C.pants;
      // 상체를 핸들 쪽으로 숙인다. 그림이 깨지지 않게 돌리지 않고 비스듬히 민다
      const lean = bike ? 0.34 : 0.18, shoulder = [sx + 1 + lean * 15, sy - 14];
      const crank = going ? -q.player.walk * 9 : -0.7; // 페달은 가는 동안만 돈다
      const pedal = side => o.pt([-1 + Math.cos(crank + (side < 0 ? Math.PI : 0)) * 3.2, side * 3.5, 7 + Math.sin(crank + (side < 0 ? Math.PI : 0)) * 3]);
      // side 1 = 보는 쪽 다리·팔, -1 = 차 너머 (어두운 색)
      const leg = side => {
        const foot = bike ? pedal(side) : o.pt([2, side * 3.5, 7]), hip = [sx - 1, sy - 2];
        const dx = foot[0] - hip[0], dy = foot[1] - hip[1], far = Math.hypot(dx, dy) || 1;
        const out = Math.sqrt(Math.max(0, 13 * 13 - (Math.min(far, 26) / 2) ** 2)); // 무릎은 앞으로 굽는다
        path([hip, [hip[0] + dx / 2 + (dy / far) * out, hip[1] + dy / 2 - (dx / far) * out], foot], 4.6, pants[side > 0 ? 0 : 1]);
        path([[foot[0] - 1, foot[1]], [foot[0] + 4, foot[1] + 1]], 3.4, HD.C.leather[side > 0 ? 0 : 1]);
      };
      const arm = side => {
        const hand = o.pt([7, side * 3.5, bike ? 21 : 22]), from = [shoulder[0] + (side > 0 ? 0 : -3), shoulder[1] - (side > 0 ? 0 : 1)];
        path([from, [(from[0] + hand[0]) / 2 - 1, (from[1] + hand[1]) / 2 + 3], hand], 4, coat[side > 0 ? 0 : 1]);
        ctx.fillStyle = HD.C.skin[0];
        ellipse(hand[0], hand[1], 2.2, 2.2);
      };
      const crankArm = side => {
        if (!bike || o.art) return;
        const end = pedal(side);
        path([o.pt([-1, side * 1.5, 7]), end], 1.6, HD.C.metal[side > 0 ? 0 : 1]);
        path([[end[0] - 2.5, end[1] + 1], [end[0] + 2.5, end[1] + 1]], 2, HD.C.charcoal[0]);
      };
      ctx.lineCap = ctx.lineJoin = 'round';
      const set = rider && ART.doll(q.outfit, q.wear, q.tools.bag)[back ? 'back' : 'front'], sit = set && set.sit;
      crankArm(-1);
      if (rider && !sit) { leg(-1); arm(-1); }
      ctx.drawImage(o.img[going ? ((q.player.walk * 12) | 0) % 2 : 0], -o.ax, -o.ay);
      if (truck && !parked) driver(q, back, o);
      if (sit) ctx.drawImage(sit.img, sx - sit.ax, sy - sit.ay); // 앉은 장면에 다리·팔이 그려져 있다
      else if (rider) {
        ctx.save();
        ctx.transform(1, 0, -lean, 1, lean * sy, 0); // 엉덩이(sy)는 그대로, 위로 갈수록 앞으로
        ctx.beginPath();
        ctx.rect(sx - 40, sy - 90, 80, 90); // 다리는 따로 굽혀 그린다
        ctx.clip();
        ctx.drawImage(set.bare, sx - 32, sy + 22 - 78);
        ctx.restore();
        leg(1);
      }
      crankArm(1);
      if (rider && !sit) arm(1);
      ctx.restore();
    });
    if (going && !calm && q.ride !== 'bike' && Math.random() < 0.4) spark(x - mirror * 30, y - 4, '#d6b98a', -mirror * 30, -20 - Math.random() * 20, 0.4, 40, 4);
  }
  function carried(kind, x, y, left) {
    ctx.fillStyle = HD.OUT;
    if (kind === 'flash') {
      ctx.fillRect(x - 6, y + 6, 13, 9);
      ctx.fillStyle = '#7d828c';
      ctx.fillRect(x - 4, y + 8, 9, 5);
      ctx.fillStyle = '#fff6c8';
      ctx.fillRect(left ? x - 8 : x + 6, y + 7, 3, 7);
      return;
    }
    ctx.fillRect(x - 3, y - 1, 6, 20);
    ctx.fillStyle = '#9a663a';
    ctx.fillRect(x - 1, y + 1, 2, 16);
    ctx.fillStyle = HD.OUT;
    ctx.fillRect(x - 5, y - 3, 10, 7);
    const lick = calm ? 0 : Math.sin(time * 13 + x * 0.1) * 2;
    for (const [w, h, c] of [[8, 14, '#dd5a1f'], [6, 10, '#f7a531'], [3, 6, '#ffe27a']]) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(x - w, y - 2);
      ctx.quadraticCurveTo(x - w, y - h * 0.7, x + lick, y - 2 - h);
      ctx.quadraticCurveTo(x + w, y - h * 0.7, x + w, y - 2);
      ctx.quadraticCurveTo(x, y + 3, x - w, y - 2);
      ctx.fill();
    }
    if (!calm && Math.random() < 0.08) spark(x + ox, y + oy - 16, '#f7a531', (Math.random() - 0.5) * 12, -28, 0.7, -8, 2);
  }
  // 든 불: 사람보다 먼저 그려서, 들어 올린 손이 자루를 덮어 쥔 모습이 되게 한다
  function holding(v, x, y, lamp, grip, busy) {
    const torch = lamp !== 'flash' && ART.handTorch, side = v.left ? -1 : 1, hx = x + grip[0] * side, hy = y + grip[1];
    if (!torch) return carried(lamp, hx, hy - 8, v.left);
    if (busy) return ctx.drawImage(ART.torch[((time * 9) | 0) % 3], x - 24 * side - 16, y - 68); // 일하는 동안에는 옆 땅에 꽂아 둔다
    const t = torch[((time * 9) | 0) % torch.length], lean = (grip[0] < 0 ? -0.3 : 0.3) * side;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(lean);
    ctx.drawImage(t.img, -t.ax, -t.ay);
    ctx.restore();
    if (!calm && Math.random() < 0.05) spark(hx + ox + lean * 20, hy + oy - 22, '#f7a531', (Math.random() - 0.5) * 10, -24, 0.7, -8, 2);
  }
  function hero(s, q, sc, wading) {
    const held = q.held && q.tools[q.held] && !(q.held === 'shovel' && q.tools.shovel > 1) ? q.held : '';
    const p = q.player, set = ART.doll(q.outfit, q.wear, q.tools.bag, held, held ? q.tools[held] : 0), [x, y] = iso(p.x, p.y);
    if (q.down) { // 쓰러진 사람은 눕혀 그린다
      sc.shadow(x, y, 36, 12);
      return sc.custom(y, () => {
        const lie = set.front.lie;
        if (lie) return ctx.drawImage(lie.img, x - lie.ax, y - lie.ay + 8);
        ctx.save();
        ctx.translate(x, y - 12);
        ctx.rotate(Math.PI / 2);
        ctx.drawImage(set.front.blink, -32, -44);
        ctx.restore();
      });
    }
    const v = turn(q), side = set[v.up ? 'back' : 'front'], busy = working(s, q);
    // 파고 메울 때, 그리고 굴착기를 손에 든 동안 탄다 (나무 베기처럼 다른 일을 할 때는 내린다)
    const rides = busy?.digger || (q.held === 'shovel' && RE.digger(s) && (!busy || q.swing > 0));
    if (rides && !q.inside) return excavator(s, q, sc, v, busy);
    if (q.ride && !q.inside && !wading) {
      vehicle(s, q, sc, v, !!busy);
      if (!busy) return;
    }
    const m = mark(q), tying = m.wrap > 0 && !busy;
    let img = busy ? side.work : p.walk ? side.walk[((p.walk * 8) | 0) % 4] : !v.up && time % 3.7 < 0.13 ? side.blink : side.idle[((time * 1.5) | 0) % 2];
    const pose = q.action?.kind === 'sit' ? side.sit : tying && !p.walk && !wading && side.wrap; // 의자에 앉거나, 서 있으면 쭈그려 앉아 감는다
    if (!busy && !pose && m.wet > 0) img = soaked(img);
    if (!wading) sc.shadow(x, y, 20, 8);
    const at = y + (wading ? 10 : 0);
    const lamp = RE.lightOf(s, q), lit = lamp && lamp !== 'lamp';
    let grip = v.up ? [-12, -31] : [-11, -28];
    // 뒤에서 볼 때 도구를 들었으면 불은 가방 너머 손에 있다: 팔을 새로 그리지 않는다
    if (lit && !busy && !pose && !(v.up && q.held)) ({ img, grip } = ART.lampArm ? ART.lampArm(q.outfit, v.up, img) : { img, grip });
    if (q.dash && !calm && !(time - v.ghost < 0.06)) { // 매 프레임 남기면 겹겹이 뭉개진다
      v.ghost = time;
      ghosts.push({ img, x, y: at, flip: v.left, life: 0.16 });
    }
    if (lit) sc.custom(y - 0.5, () => holding(v, x, at, lamp, grip, busy || pose)); // 든 불은 도구 반대쪽 손에
    const swung = () => striking(s, q, busy, v, x, at);
    if (busy) return sc.custom(y, wading ? () => dipped(y, swung) : swung);
    if (pose) sc.add(pose.img, x, q.action?.kind === 'sit' ? at - 12 : at, pose.ax, pose.ay, { flip: v.left, base: q.action?.kind === 'sit' ? y + (v.up ? -1 : 1) : y }); // 뒤돌아 앉으면 등받이가 앞에
    else sc.add(img, x, at, img.width / 2, 78, { flip: v.left, base: y, water: wading ? y : undefined });
    if (tying) sc.custom(y + 1, () => wrapping(x, at - (pose ? 0 : 14), m.wrap, v.left ? -1 : 1, ART.sheetOf?.(q.outfit) === 3));
  }

  // ── 야외 ──
  function water(s) {
    const r = reach();
    ctx.fillStyle = 'rgba(215,245,255,.6)';
    for (let ty = Math.max(0, (r.y0 / T) | 0); ty < Math.min(M, r.y1 / T + 1); ty++) {
      for (let tx = Math.max(0, (r.x0 / T) | 0); tx < Math.min(M, r.x1 / T + 1); tx++) {
        if (s.water[ty * M + tx] !== RE.WATER) continue;
        const phase = (time * 0.55 + ART.rnd(tx, ty, 61)) % 1;
        if (phase > 0.45) continue;
        const [x, y] = iso(tx * T + 3 + ART.rnd(tx, ty, 62) * 10, ty * T + 3 + ART.rnd(tx, ty, 63) * 10);
        ctx.fillRect(x + ((phase * 18) | 0), y, phase < 0.3 ? 10 : 5, 2);
      }
    }
  }

  // 이웃과 이어지는 방향 (북 1 · 동 2 · 남 4 · 서 8)
  let planned = -1; // 지금 놓으려는 울타리·돌담 칸. 이웃이 미리 그쪽으로 팔을 낸다
  const maskOf = (s, b, types) => {
    const link = (dx, dy) => { const k = (b.ty + dy) * M + b.tx + dx; return (types === LINKS && k === planned) || types.has(s.grid.get(k)?.type); };
    return (link(0, -1) ? 1 : 0) | (link(1, 0) ? 2 : 0) | (link(0, 1) ? 4 : 0) | (link(-1, 0) ? 8 : 0);
  };

  // 깐 바닥: 화면에 걸친 칸만 그린다
  function floors(s, seen) {
    const xs = [], ys = [];
    for (const [x, y] of [[ox - 40, oy - 20], [ox + canvas.width + 40, oy - 20], [ox - 40, oy + canvas.height + 20], [ox + canvas.width + 40, oy + canvas.height + 20]]) {
      xs.push((y + x / 2) / 2 / T);
      ys.push((y - x / 2) / 2 / T);
    }
    const on = (tx, ty) => tx >= 0 && ty >= 0 && tx < M && ty < M && (s.paving[ty * M + tx] > 0 || (PATHS.has(s.grid.get(ty * M + tx)?.type)));
    for (let ty = Math.max(0, Math.floor(Math.min(...ys))); ty <= Math.min(M - 1, Math.ceil(Math.max(...ys))); ty++) {
      for (let tx = Math.max(0, Math.floor(Math.min(...xs))); tx <= Math.min(M - 1, Math.ceil(Math.max(...xs))); tx++) {
        const k = ty * M + tx, kind = s.paving[k];
        if (!kind) continue;
        const [x, y] = iso(tx * T + 8, ty * T + 8);
        if (!seen(x, y)) continue;
        const mask = (on(tx, ty - 1) ? 1 : 0) | (on(tx + 1, ty) ? 2 : 0) | (on(tx, ty + 1) ? 4 : 0) | (on(tx - 1, ty) ? 8 : 0);
        ctx.drawImage(ART.paveTile(kind, mask, tx, ty, kind === RE.PAVE.lawn && RE.bloomed(s, k)), x - 36, y - 20);
      }
    }
  }

  // 돌린 모습: 홀수 방향은 좌우로 뒤집는다. 울타리·돌담·문은 이웃을 보고 이어지므로 뒤집지 않는다
  const flipped = it => !!(it.rot & 1) && !LINKS.has(it.type);
  // 뒷모습이 따로 있는 것(의자)은 1·2 방향에서 뒷모습: 왼아래 → 왼위 → 오른위 → 오른아래
  const artOf = it => ((it.rot === 1 || it.rot === 2) && ART.backs?.[it.type]) || ART.placed(it.type);
  function building(s, sc, b) {
    const q = itemPos(b), [x, y] = iso(q.x, q.y), place = artOf(b), flip = flipped(b);
    if (!place) return;
    const flicker = ((time * 9 + b.tx) | 0);
    const add = (img, opt) => sc.add(img, x, y, place.ax, place.ay, { flip, ...opt });
    const shadow = (rx, ry) => sc.shadow(x, y, rx, ry);
    switch (b.type) {
      case 'fence': return add(ART.rails[maskOf(s, b, LINKS)]);
      case 'wall': return add(ART.wall[maskOf(s, b, LINKS)]);
      case 'gate': {
        const mask = maskOf(s, b, LINKS), vertical = mask ? (mask & 5 && !(mask & 10) ? 1 : 0) : b.rot & 1; // 홀로 선 문은 돌린 쪽
        const open = people(s).some(p => !p.inside && Math.hypot(p.player.x - q.x, p.player.y - q.y) < 22) ? 1 : 0;
        return add(ART.gate[vertical][open]);
      }
      case 'campfire':
        shadow(26, 12);
        if (b.fuel <= 0) return add(ART.embers);
        return add(ART.fire[flicker % ART.fire.length], { alpha: b.fuel < 20 && Math.sin(time * 12) < 0 ? 0.65 : 1 });
      case 'torch': shadow(8, 3); return add(ART.torch[flicker % 3]);
      case 'streetlamp': shadow(12, 5); return add(ART.streetlamp[RE.clock(s.t).dark > 0.2 ? 1 : 0].img);
      case 'bench': shadow(30, 13); return add(ART.bench);
      case 'furnace': shadow(30, 13); return add(ART.furnace[flicker % 2]);
      case 'tower': shadow(26, 12); return add(ART.tower);
      case 'ballista': shadow(21, 9); return add(ART.ballista);
      case 'firepot': shadow(14, 6); return add(ART.firepot);
      case 'flag': shadow(14, 6); return add(ART.flag[((time * 3 + b.tx) | 0) % 2]);
      case 'sapling': shadow(12, 5); return add(ART.sapling[b.half ? 1 : 0]);
      case 'quarry': shadow(32, 14); return add(ART.quarry[b.stock ? 1 : 0]);
      case 'solar': shadow(34, 15); return add(ART.solar.img);
      case 'generator':
        shadow(30, 13);
        if (b.fuel > 0 && !calm && Math.random() < 0.12) spark(x + (flip ? -16 : 16), y - 38, 'rgba(120,116,112,.7)', 8, -26, 0.9, -10, 4);
        return add(ART.generator[b.fuel > 0 ? flicker % 2 : 0].img);
      case 'robot': shadow(30, 13); add(ART.robotDock.img); return drone(s, sc, b);
      case 'tent': shadow(40, 18); return add(place.img);
      case 'tarp': { // 밑에 선 사람이 보이게 비친다
        const near = people(s).some(q => !q.inside && Math.hypot(q.player.x - itemPos(b).x, q.player.y - itemPos(b).y) < 34);
        shadow(38, 17);
        return add(place.img, { alpha: near ? 0.45 : 1 });
      }
      case 'purifier': shadow(22, 10); return add(ART.purifier[b.uses > 0 ? 0 : 1]);
      default: shadow(22, 10); return add(place.img); // 마당에 내놓은 가구·우물
    }
  }

  function status(m, x, y, top) {
    for (let i = 0; i < 4; i++) {
      const k = (time * 1.4 + i / 4) % 1, sway = Math.sin(time * 5 + i * 2) * 3;
      if (m.burn) { // 불: 몸에서 솟는 불꽃
        const fx = x - 15 + i * 10 + sway, fy = y - 10 - k * top * 0.6, r = 7 * (1 - k) + 2;
        ctx.fillStyle = HD.OUT; ellipse(fx, fy, r * 0.75 + 1.5, r + 1.5);
        ctx.fillStyle = k < 0.5 ? '#ffe27a' : '#ef7d35'; ellipse(fx, fy, r * 0.75, r);
      }
      if (m.venom) { // 독: 올라오는 거품
        const bx = x + 14 - i * 9 - sway, by = y - 6 - k * top * 0.8, r = 2.5 + k * 3;
        ctx.fillStyle = HD.OUT; ellipse(bx, by, r + 1.2, r + 1.2);
        ctx.fillStyle = '#9ad84a'; ellipse(bx, by, r, r);
      }
    }
    for (let i = 0; m.daze && i < 3; i++) { // 기절: 체력 막대 위를 도는 별
      const a = time * 6 + i * 2.1, sx = x + Math.cos(a) * 18, sy = y - top - 18 + Math.sin(a) * 6;
      ctx.fillStyle = HD.OUT; ellipse(sx, sy, 5.5, 5.5);
      ctx.fillStyle = '#ffe27a'; ellipse(sx, sy, 4, 4);
    }
  }

  const drones = new Map(); // 손님 화면에서도 부드럽게 따라간다
  function drone(s, sc, b) {
    const home = itemPos(b), bot = b.bot || { x: home.x, y: home.y, state: 'off' };
    const k = b.ty * M + b.tx;
    let v = drones.get(k);
    if (!v || Math.hypot(v.x - bot.x, v.y - bot.y) > 80) drones.set(k, v = { x: bot.x, y: bot.y });
    v.x += (bot.x - v.x) * 0.25;
    v.y += (bot.y - v.y) * 0.25;
    const off = bot.state === 'off', docked = Math.hypot(v.x - home.x, v.y - home.y) < 3 && (off || bot.state === 'idle');
    const [x, y] = iso(v.x, v.y);
    const lift = docked ? 16 : 40 + (calm ? 0 : Math.round(Math.sin(time * 4 + b.tx) * 3));
    if (!docked) sc.shadow(x, y, 14, 6);
    sc.custom(y + 1, () => {
      const frame = off ? 2 : calm || docked ? 0 : ((time * 14) | 0) % 2;
      ctx.drawImage(ART.drone[frame].img, x - ART.drone[frame].ax, y - lift - ART.drone[frame].ay + 4);
      if (bot.state === 'back') { ctx.fillStyle = HD.OUT; ctx.fillRect(x - 7, y - lift + 16, 14, 11); ctx.fillStyle = '#c3a472'; ctx.fillRect(x - 5, y - lift + 18, 10, 7); }
      if (bot.state === 'work' && !calm && Math.random() < 0.3) spark(x + (Math.random() - 0.5) * 12, y - 12, '#ffd25e', (Math.random() - 0.5) * 80, -30 - Math.random() * 60, 0.3, 400, 3);
    });
  }

  const camera = () => (calm ? 0 : (Math.random() - 0.5) * shake * 3);
  // 동굴: 돌벽은 내 앞을 가리면 비친다. 가운데 보물은 열 수 있으면 빛난다
  // 굴 안 장식 (칸 좌표). 지나가는 데 걸리지 않는다
  const DECOR = [['crystal', 0, 0], ['crystal', 4, 0], ['bones', 3, 4]];
  // 지상 입구의 돌바닥은 바위 안쪽에만 깐다
  let mouthFloor = null;
  // ── 던전 한 층 ──
  const deepTag = s => (s.dive ? `${s.dive.i}.${s.dive.floor}` : '');
  const TINTS = ['', 'rgba(70,110,190,.16)', 'rgba(60,150,90,.16)', 'rgba(190,90,50,.18)', 'rgba(170,30,90,.22)']; // 층마다 다른 빛깔
  const world = (u, v) => ({ x: (RE.DEEP_AT + u) * T + 8, y: (RE.DEEP_AT + v) * T + 8 });
  function deepScene(s) { // 바닥 한 장, 바닥에 닿은 벽, 장식과 횃불 자리
    const m = s.dive.map, open = (u, v) => m.plan[v]?.[u] === '.', walls = [];
    for (let v = -1; v <= m.size; v++) {
      for (let u = -1; u <= m.size; u++) {
        if (open(u, v) || ![-1, 0, 1].some(b => [-1, 0, 1].some(a => open(u + a, v + b)))) continue;
        const pick = (((u * 7 + v * 13) % 5) + 5) % 5, front = open(u - 1, v) || open(u, v - 1) || open(u - 1, v - 1); // 앞쪽 벽은 낮게
        walls.push({ ...world(u, v), pick, kind: front ? 0 : pick < 2 ? 2 : 1 });
      }
    }
    return {
      walls,
      floor: ART.caveFloor(m.plan, s.dive.floor, { dais: [m.stair[0] * 16 + 8, m.stair[1] * 16 + 8], pools: [], tint: TINTS[s.dive.floor - 1] }),
      decor: m.decor.map(([art, u, v]) => ({ art, n: (u + v) % 2, ...world(u, v) })),
      torches: m.torches.map(([u, v]) => world(u, v)),
    };
  }
  const deepChest = s => {
    const v = s.dive, c = s.surface.caves.find(c => c.i === v.i);
    return v.floor < 3 ? 'wood' : v.floor < RE.DEEPEST ? 'iron' : s.relics.includes(c.relic) && !v.loot ? 'gold' : 'relic';
  };
  function deepSprites(s, sc, seen, glints) {
    const v = s.dive, d = map.deep, [px, py] = iso(s.player.x, s.player.y);
    const put = (q, fn) => { const [x, y] = iso(q.x, q.y); if (known(q.x, q.y) && seen(x, y)) fn(x, y); };
    for (const w of d.walls) {
      put(w, (x, y) => {
        const o = ART.caveWall[w.kind], front = y > py && y - py < 90 && Math.abs(x - px) < 52;
        sc.shadow(x, y, 34, 15);
        sc.add(o.img, x + (w.pick - 2) * 3, y + ((w.pick * 2) % 5) - 2, o.ax, o.ay, { alpha: front ? 0.4 : 1 });
      });
    }
    for (const q of d.decor) {
      const o = q.art === 'bones' ? ART.bones : q.art === 'stalagmite' ? ART.stalagmites[q.n] : ART.crystals[q.n];
      put(q, (x, y) => sc.add(o.img, x, y, o.ax, o.ay, q.art === 'bones' ? { base: y - 1e4 } : {}));
    }
    for (const q of d.torches) put(q, (x, y) => sc.add(ART.torch[((time * 9 + q.x) | 0) % 3], x, y - 20, 16, 68, { base: y + 1 }));
    const down = ART.stairDown[v.open ? 1 : 0], up = ART.stairUp;
    put(RE.deepSpot(s, 'stair'), (x, y) => sc.add(down.img, x, y, down.ax, down.ay, { base: y - 12 }));
    put(RE.deepSpot(s, 'entry'), (x, y) => sc.add(up.img, x, y, up.ax, up.ay, { base: y - 4 }));
    put(RE.deepSpot(s, 'chest'), (x, y) => {
      const tier = deepChest(s), ch = ART.coffers[tier][v.loot ? 'spent' : 'closed'] || ART.coffers[tier].open;
      sc.shadow(x, y, Math.round(36 * RE.CHESTS[tier].size), Math.round(15 * RE.CHESTS[tier].size));
      sc.add(ch.img, x, y, ch.ax, ch.ay);
      if (v.open && !v.loot && (time * 1.4) % 1.6 < 0.3) glints.push([x + 12, y - 28]);
    });
  }

  function ruinSprites(s, sc, glints) { // 폐허와 절벽. 뒤에 서면 비쳐 보인다. 아직 안 뒤진 곳은 반짝인다
    if (!ART.ruins) return;
    const [px, py] = iso(s.player.x, s.player.y);
    for (const [i, r] of s.ruins.entries()) {
      const set = !r.off && ART.ruins[r.kind];
      if (!set) continue;
      const half = (RE.RUINS[r.kind].size * T) / 2, cx = r.tx * T + half, cy = r.ty * T + half, [x, y] = iso(cx, cy);
      if (x < ox - 140 || x > ox + canvas.width + 140 || y < oy - 80 || y > oy + canvas.height + 240 || !known(cx, cy)) continue;
      const zone = s.biome[r.ty * RE.MAP + r.tx], o = set[zone === 6 ? 1 : 0];
      const behind = py < y && py > y - o.ay && Math.abs(px - x) < o.img.width * 0.36;
      sc.add(o.img, x, y, o.ax, o.ay, { alpha: behind ? 0.42 : 1, base: y });
      if (RE.ruinJob(s, i) === 'search' && (time * 1.4 + i * 0.6) % 2.2 < 0.45) glints.push([x, y - Math.round(o.ay * 0.7)]);
    }
  }

  function caveSprites(s, sc, c, seen, glints) {
    const M = RE.MAP, [cx, cy] = [(c.tx + RE.CAVE / 2) * T, (c.ty + RE.CAVE / 2) * T], [mx, my] = iso(cx, cy);
    if (Math.abs(mx - ox - canvas.width / 2) > canvas.width / 2 + 480 || Math.abs(my - oy - canvas.height / 2) > canvas.height / 2 + 320) return;
    const [px, py] = iso(s.player.x, s.player.y);
    for (let ty = c.ty; ty < c.ty + RE.CAVE; ty++) {
      for (let tx = c.tx; tx < c.tx + RE.CAVE; tx++) {
        const wx = tx * T + 8, wy = ty * T + 8;
        if (!s.wall[ty * M + tx] || !known(wx, wy)) continue;
        const [x, y] = iso(wx, wy);
        if (!seen(x, y)) continue;
        const front = y > py && y - py < 90 && Math.abs(x - px) < 52;
        // 화면 앞쪽은 낮게, 뒤쪽은 높게 쌓아 계단이 보이게
        const pick = (tx * 7 + ty * 13) % 5, toward = wx - cx + wy - cy;
        const o = ART.caveWall[toward > 16 ? 0 : toward < -16 && pick < 2 ? 2 : pick < 4 ? 1 : 0];
        sc.shadow(x, y, 34, 15);
        sc.add(o.img, x + (pick - 2) * 3, y + ((pick * 2) % 5) - 2, o.ax, o.ay, { alpha: front ? 0.4 : 1 });
      }
    }
    for (const [art, u, v] of DECOR) {
      const q = RE.inCave(c, u, v), [x, y] = iso(q.x, q.y);
      if (!known(q.x, q.y) || !seen(x, y)) continue;
      const o = art === 'bones' ? ART.bones : art === 'stalagmite' ? ART.stalagmites[(u + v) % 2] : ART.crystals[(u + v) % 2];
      sc.add(o.img, x, y, o.ax, o.ay);
    }
    for (const u of [0, 4]) { // 입구 횃불
      const q = RE.inCave(c, u, 3), [x, y] = iso(q.x, q.y);
      if (known(q.x, q.y) && seen(x, y)) sc.add(ART.torch[((time * 9 + u) | 0) % 3], x, y - 20, 16, 68, { base: y + 1 });
    }
    const q = RE.mouthAt(c), [x, y] = iso(q.x, q.y); // 던전 입구. 비운 곳은 돌뚜껑이 덮인다
    if (!known(q.x, q.y) || !seen(x, y)) return;
    const d = s.delve[c.i], open = !(d && d.taken), o = ART.stairDown[open ? 1 : 0];
    sc.add(o.img, x, y, o.ax, o.ay, { base: y - 12 });
    if (open && (time * 1.4 + c.i) % 1.6 < 0.3) glints.push([x + 12, y - 20]);
  }

  function outdoor(s, c, dt) {
    const W = canvas.width, H = canvas.height, p = s.player, [px, py] = iso(p.x, p.y);
    ox = Math.round(px - W / 2 + camera());
    oy = Math.round(py - 30 - H / 2 + camera());
    const deep = s.dive, snowy = c.storm && !deep ? 1 : 0;

    ctx.save();
    ctx.translate(-ox, -oy);
    if (!deep) mend(s);
    // 화면 안에 보여 줄 그림이 아예 없을 때만 바로 만든다. 낡은 것과 둘레 것은 조금씩 그려 걸을 때 끊기지 않게
    const till = performance.now() + 30; // 멀리 볼 때 조각을 한꺼번에 만들면 멈칫해서, 남은 것은 다음 프레임에 만든다
    let want = null;
    if (!deep) overView(0, (cx, cy) => {
      const k = `${cx},${cy}`;
      if (map.job?.k === k && map.job.snowy === snowy && !map.ground[snowy].has(k)) bake(s, null, Infinity); // 그리던 것이 화면에 들어오면 마저 그린다
      let img = map.ground[snowy].get(k);
      if (img) {
        keep(snowy, k, img);
        if (img.stale) want ||= { snowy, k, cx, cy };
      } else {
        img = map.ground[1 - snowy].get(k); // 날씨가 바뀐 직후에는 다른 쪽 그림을 보여 준다
        if (!img && performance.now() < till) img = keep(snowy, k, ART.ground(s, snowy, cx, cy));
        else want ||= { snowy, k, cx, cy };
      }
      if (img) ctx.drawImage(img, cx * CH, cy * CH);
    });
    const seenWant = !!want; // 화면 안 것(눈이 막 왔거나 땅을 고쳤을 때)은 조금 더 서둘러 그린다
    if (!deep && !want) overView(1, (cx, cy) => { const k = `${cx},${cy}`; if (!map.ground[snowy].has(k)) want ||= { snowy, k, cx, cy }; });
    if (!deep) bake(s, want, seenWant ? 8 : 4);
    if (!snowy && !deep) water(s);
    const seen = (x, y) => x > ox - 120 && x < ox + W + 120 && y > oy - 60 && y < oy + H + 200;
    for (const k of map.patches) {
      const [x, y] = iso((k % M) * T + 8, ((k / M) | 0) * T + 8);
      if (seen(x, y)) ctx.drawImage(ART.fillTile[k & 1], x - 32, y - 16);
    }

    floors(s, seen);
    for (const b of [...s.builds].sort((a, z) => a.tx + a.ty - z.tx - z.ty)) { // 바닥에 깔리는 것
      if (!FLAT.has(b.type)) continue;
      const q = itemPos(b), [x, y] = iso(q.x, q.y);
      if (!seen(x, y)) continue;
      const bloom = b.type === 'flowerbed' && b.wet > s.t;
      const o = ART.placed(b.type, b.rot), img = bloom ? ART.flowerbedBloom : b.type === 'farm' ? ART.farm[b.stock ? 2 : b.half ? 1 : 0] : o.img;
      ctx.drawImage(img, x - o.ax, y - o.ay);
      if (bloom && !calm && (time * 1.7 + b.tx * 0.7 + b.ty * 0.3) % 2 < 0.5) { // 핀 꽃 위의 반짝임
        ctx.fillStyle = '#fffbe0';
        const sx = x + ((b.tx * 13) % 19) - 9, sy = y - 16 + ((b.ty * 7) % 11);
        ctx.fillRect(sx - 3, sy, 7, 1);
        ctx.fillRect(sx, sy - 3, 1, 7);
      }
    }

    for (const q of prints) {
      if (q.blood) {
        const [x, y] = iso(q.x, q.y);
        ctx.fillStyle = `rgba(135,14,22,${Math.min(0.85, q.life / 4)})`;
        ellipse(x, y, q.blood * 1.3, q.blood * 0.65);
        continue;
      }
      ctx.fillStyle = `rgba(${q.snow ? '90,120,170' : '70,44,14'},${Math.min(1, q.life / 2) * (q.snow ? 0.5 : 0.28)})`;
      const [x, y] = iso(q.x, q.y);
      ellipse(x, y, 5, 3);
    }

    for (const k of s.caves) { // 동굴의 돌바닥. 입구 방향마다 한 장씩 만들어 둔다
      const o = mouthFloor ||= ART.caveFloor(['#####', '#...#', '#...#', '#...#', '#####'], 0, { dais: [RE.CAVE * 8, RE.CAVE * 8], pools: [] });
      const [x, y] = iso(k.tx * T, k.ty * T);
      ctx.drawImage(o.img, x - o.ax, y - o.ay);
    }

    if (deep) {
      const o = map.deep.floor, [x, y] = iso(RE.DEEP_AT * T, RE.DEEP_AT * T);
      ctx.drawImage(o.img, x - o.ax, y - o.ay);
    }

    // 안개는 바닥까지만 덮는다. 그 위의 물체는 가 본 곳의 것만 그린다
    drawFog();

    const sc = scene(true), glints = [];
    const acting = s.action && s.action.ref;
    for (const n of s.nodes) {
      if (n.gone < 0 || !known(n.x, n.y)) continue; // 다 캔 자원은 사라진다
      const [x, y] = iso(n.x, n.y);
      if (!seen(x, y)) continue;
      const v = (n.x * 7 + n.y * 13) >> 4;
      const zone = s.biome[((n.y / T) | 0) * RE.MAP + ((n.x / T) | 0)], frost = snowy || zone === 6 ? 1 : 0; // 설원의 것은 늘 눈을 이고 있다
      const hit = acting === n ? Math.round(Math.sin(time * 24)) : 0;
      if (n.type === 'tree' || n.type === 'oldtree') {
        const old = n.type === 'oldtree', kind = zone === 6 || zone === 7 ? (v % 2 ? 1 : 3) : v % ART.trees.length; // 설원·폭풍골은 침엽수
        const o = old ? ART.oldtree[frost] : ART.trees[kind][frost];
        const behind = py < y && py > y - (old ? 140 : 120) && Math.abs(px - x) < (old ? 104 : 90); // 잎에 가려지면 비쳐 보이게
        const sway = calm || !c.storm ? 0 : Math.round(Math.sin(time * 5 + n.x * 0.07 + n.y * 0.03) * 2); // 나무는 폭풍 때만 흔들린다
        sc.shadow(x + 4, y, old ? 46 : 34, old ? 18 : 14);
        sc.add(o.img, x + hit, y, o.ax, o.ay, { alpha: behind ? 0.42 : 1, sway, split: old ? 0.72 : SPLIT[kind] });
      } else if (n.type === 'rock' || n.type === 'ore') {
        const stones = ART.stones[zone] || ART.rocks, o = n.type === 'ore' ? ART.ore[frost] : stones[v % stones.length][frost];
        sc.shadow(x + 3, y, 28, 11);
        sc.add(o.img, x + hit, y, o.ax, o.ay);
      } else if (n.type === 'bush') {
        const o = ART.bushes[RE.berryOf(n)][frost][n.gone ? 1 : 0];
        sc.shadow(x + 2, y, 24, 9);
        sc.add(o.img, x + hit, y, o.ax, o.ay);
      } else if (!n.gone) {
        const o = n.type === 'debris' ? ART.debris[v % ART.debris.length][frost] : n.type === 'branch' && ART.logs && v % 3 === 0 ? ART.logs[frost] : ART[n.type][frost];
        if (n.type === 'debris') { // 정체 모를 상자: 숨 쉬듯 빛나고 빛 알갱이가 오른다
          sc.shadow(x, y, 34, 13);
          if ((time + v * 0.37) % 2.2 < 0.4) glints.push([x + 10, y - 30]);
          const pulse = calm ? 0.6 : 0.5 + Math.sin(time * 2.4 + v * 2 + n.x) * 0.35;
          sc.custom(y - 1, () => {
            const g = ctx.createRadialGradient(x, y - 14, 4, x, y - 14, 42);
            g.addColorStop(0, `rgba(255,214,110,${0.34 * pulse})`);
            g.addColorStop(1, 'rgba(255,214,110,0)');
            ctx.fillStyle = g;
            ctx.fillRect(x - 42, y - 56, 84, 84);
          });
          if (!calm && Math.random() < dt * 1.5) spark(x + (Math.random() - 0.5) * 30, y - 16, '#ffe27a', 0, -12 - Math.random() * 12, 1.2, -6, 2);
        }
        // 바닥에 누운 것은 서 있는 것(사람·차)을 가리지 않는다
        sc.add(o.img, x + hit, y, o.ax, o.ay, n.type === 'branch' || n.type === 'pebble' ? { base: y - 1e4 } : {});
      }
    }

    const r = s.cabin, b = s.bunker;
    const mid = [r.x + r.w / 2, r.y + r.h / 2], [hx, hy] = iso(...mid), front = r.x + r.y + 40;
    if (known(...mid)) {
      const hidden = p.x < r.x + r.w && p.y < r.y + r.h && py < front && Math.abs(px - hx) < 100 && py > hy - 150;
      if (r.stage < 2 && (r.step ?? 2) < 3) { // 짓는 중: 말뚝 → 다진 땅 → 바닥
        const o = ART.lot[(r.step ?? 2) < 2 ? r.step : r.base === 'concrete' ? 3 : 2];
        sc.add(o.img, hx, hy, o.ax, o.ay, { base: r.x + r.y + 2 });
      } else {
        sc.shadow(hx + 14, hy + 8, 92, 42);
        sc.add((snowy ? ART.cabinSnow : ART.cabin)[r.stage], hx, hy, 116, 164, { alpha: hidden ? 0.55 : 1, base: front });
      }
      if (r.stage === 4 && !calm && Math.random() < dt * 2.5) spark(hx + 47 + Math.random() * 6, hy - 152, Math.random() < 0.5 ? '#c9c4cc' : '#a7a1ad', 8 + Math.random() * 8, -18 - Math.random() * 10, 2.2, -4, 4);
      if (r.stage === 4) { const [x, y] = iso(r.x - 6, r.y + r.h + 10); sc.add(ART.garden, x, y, 36, 32); }
      if (r.stage >= 3) { const [x, y] = iso(r.x + r.w + 10, r.y + 16); sc.add(ART.cellar[snowy].img, x, y, ART.cellar[snowy].ax, ART.cellar[snowy].ay); }
    }
    const hatch = [b.x + b.w / 2, b.y + b.h / 2];
    if (known(...hatch)) {
      const lid = ART.bunker[b.open ? 1 : 0][snowy], [x, y] = iso(...hatch);
      sc.add(lid.img, x, y, lid.ax, lid.ay, { base: b.x + b.y + 4 });
    }

    for (const c of s.caves) caveSprites(s, sc, c, seen, glints);
    ruinSprites(s, sc, glints);
    if (deep) deepSprites(s, sc, seen, glints);

    for (const q of s.builds) {
      const at = itemPos(q), [x, y] = iso(at.x, at.y);
      if (FLAT.has(q.type) || !seen(x, y)) continue;
      building(s, sc, q);
      if (q.type === 'campfire' && q.fuel > 0 && Math.random() < dt * 7) {
        spark(x + (Math.random() - 0.5) * 14, y - 24, Math.random() < 0.5 ? '#ffe27a' : '#f7a531',
          (Math.random() - 0.5) * 20, -40 - Math.random() * 32, 0.8 + Math.random() * 0.6, -12, 2);
      }
    }
    for (const m of s.mobs) {
      let t = mobTurns.get(m.id);
      if (!t) mobTurns.set(m.id, t = { x: m.x, y: m.y, left: m.flip });
      const sx = (m.x - t.x) - (m.y - t.y);
      if (Math.abs(sx) > 0.05) t.left = sx < 0;
      else if (m.type === 'archer' || m.type === 'spider') { // 서서 쏠 때는 사람 쪽을 본다
        const aim = people(s).map(spot).sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y))[0];
        t.left = aim.x - aim.y < m.x - m.y;
      }
      const went = Math.hypot(m.x - t.x, m.y - t.y);
      if (went > 0.05) { t.moved = time; if (went < 12) t.gone = (t.gone || 0) + went; } // 걸은 거리 (순간이동은 뺀다)
      t.x = m.x;
      t.y = m.y;
      if (!known(m.x, m.y)) continue;
      const k = ART.mobs[m.type], [x, y] = iso(m.x, m.y);
      sc.shadow(x, y, k.shadow, Math.round(k.shadow * 0.4));
      const lift = floating(m);
      const going = m.type === 'bat' || time - (t.moved || 0) < 0.15; // 서 있는 것은 다리를 젓지 않는다
      // 네발짐승은 걸은 거리만큼 발을 옮긴다. 그래야 발이 미끄러지지 않는다
      const frame = going ? k.frames[((k.idle ? (t.gone || 0) / 4 : m.walk * 8) | 0) % k.frames.length] : k.idle || k.frames[1];
      const lit = flashes.get(m.id) > 0 || (m.fuse > 0 && Math.sin(time * 30) > 0); // 터지기 직전에는 깜빡인다
      sc.add(lit ? whiteOf(frame) : frame, x, y + lift, k.ax, k.ay, { flip: t.left, base: y });
      if (m.burn || m.venom || m.daze) sc.custom(y + 0.5, () => status(m, x, y + lift, k.top));
    }
    if (!s.inside) guests(s, sc);
    for (const pile of s.drops) { // 가득 차서 남긴 자원: 자루와 가장 많은 것
      if (!known(pile.x, pile.y)) continue;
      const [x, y] = iso(pile.x, pile.y), most = Object.entries(pile.items).sort((a, b) => b[1] - a[1])[0];
      if (!most) continue;
      const bob = Math.round(Math.sin(time * 4 + pile.x) * 3);
      sc.shadow(x, y, 16, 6);
      sc.custom(y, () => {
        ctx.drawImage(ART.bag1, x - 16, y - 27, 32, 32);
        ctx.drawImage(ART[most[0]], x - 12, y - 52 + bob, 24, 24);
      });
    }
    const drop = s.crate;
    let smoke = null;
    if (drop) { // 보급 상자 (낙하 중에는 낙하산)
      const h = Math.max(0, drop.fall / RE.DROP_FALL), [gx, gy] = iso(drop.x, drop.y);
      const x = Math.round(gx + Math.sin(time * 2.2) * 16 * h), y = Math.round(gy - h * 320);
      const tier = drop.tier || 'iron', ch = ART.coffers[tier].closed, size = RE.CHESTS[tier].size;
      sc.shadow(gx, gy, Math.round((34 - h * 18) * size), Math.round((13 - h * 7) * size));
      if (!h && tier === 'gold' && time % 1.2 < 0.3) glints.push([gx + 10, gy - 26]);
      if (!h && known(drop.x, drop.y)) smoke = [gx, gy];
      sc.custom(h > 0 ? 1e9 : gy, () => {
        if (h > 0) { // 낙하산 천과 줄
          const top = y - 72;
          ctx.strokeStyle = HD.OUT;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          for (const dx of [-36, -13, 13, 36]) { ctx.moveTo(x + dx, top - 4); ctx.lineTo(x + dx * 0.25, y - 30); }
          ctx.stroke();
          ctx.drawImage(ART.chute.img, x - ART.chute.ax, top - ART.chute.ay);
        } else ctx.drawImage(ART.folded.img, x + 2, y + 6 - ART.folded.ay); // 내려앉은 천
        ctx.drawImage(ch.img, x - ch.ax, y - ch.ay);
        if (!h && Math.sin(time * 6) > 0) { ctx.fillStyle = '#ffe27a'; ctx.fillRect(x - 3, y - 36, 6, 6); }
      });
    }
    for (const q of snares) {
      const [x, y] = iso(q.x, q.y), o = ART.snare[q.t < 0.12 ? 0 : 1];
      sc.add(o.img, x, y + 2, o.ax, o.ay, { alpha: Math.min(1, 6 - q.t), base: y - 3 });
    }
    const out = people(s).filter(q => !q.inside);
    for (const q of out) hero(s, q, sc, wades(s, q.player));
    for (const g of ghosts) sc.add(g.img, g.x, g.y, g.img.width / 2, 78, { flip: g.flip, alpha: g.life * 1.8, base: g.y - 2 });
    sc.draw();

    ctx.strokeStyle = 'rgba(215,245,255,.75)';
    ctx.lineWidth = 2;
    for (const { player: w } of out) {
      if (!wades(s, w)) continue;
      const ring = ((time * 3) | 0) % 3, [x, y] = iso(w.x, w.y);
      ctx.beginPath();
      ctx.ellipse(x, y - 2, 18 + ring * 4, 7 + ring * 1.6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (s.fishing) line(s);
    for (const q of s.shots) { // 감시탑·쇠뇌의 살, 사람이 쏜 화살
      const k = 1 - q.t / 0.15, [ax, ay] = iso(q.x, q.y, q.z), [bx, by] = iso(q.tx, q.ty, 30), w = q.big ? 6 : 4;
      if (q.arrow) {
        const at = j => [ax + (bx - ax) * j, ay + (by - ay) * j];
        path([at(Math.max(0, k - 0.4)), at(k)], 2, '#e8d2a0');
        ctx.fillStyle = q.kind === 'farrow' ? '#ff9c33' : q.kind === 'parrow' ? '#9ad84a' : '#d5dbe6';
        ellipse(...at(k), q.kind && q.kind !== 'arrow' ? 4 : 2.6, q.kind && q.kind !== 'arrow' ? 4 : 2.6);
        continue;
      }
      for (let i = 0; i < (q.big ? 10 : 6); i++) {
        const j = Math.max(0, k - i * 0.05);
        ctx.fillStyle = i ? (q.big ? '#b9c2d2' : '#d6a768') : '#f6f1df';
        ctx.fillRect(Math.round(ax + (bx - ax) * j), Math.round(ay + (by - ay) * j), w, w);
      }
    }
    for (const a of s.arrows) { // 적이 쏜 화살·거미줄
      const [x, y] = iso(a.x, a.y, 24), [bx, by] = iso(a.x - a.vx * 0.09, a.y - a.vy * 0.09, 24);
      if (a.web) {
        ctx.fillStyle = 'rgba(246,241,223,.95)';
        ellipse(x, y, 6, 5);
        ctx.fillStyle = 'rgba(246,241,223,.5)';
        ellipse((x + bx) / 2, (y + by) / 2, 3, 3);
        continue;
      }
      for (const [c, w] of [[HD.OUT, 5], ['#ddd6c0', 2]]) {
        ctx.strokeStyle = c;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
    }
    for (const q of out) { // 발에 감긴 거미줄
      if (!(q.web > 0)) continue;
      const [x, y] = iso(q.player.x, q.player.y);
      ctx.strokeStyle = 'rgba(246,241,223,.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.moveTo(x, y - 14);
        ctx.lineTo(x + Math.cos(a) * 22, y + Math.sin(a) * 9);
      }
      ctx.ellipse(x, y - 5, 14, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = '#fff3b0';
    for (const [x, y] of glints) { ctx.fillRect(x - 5, y, 12, 2); ctx.fillRect(x, y - 5, 2, 12); }

    if (smoke) { // 멀리서도 보이는 붉은 신호 연기
      for (let i = 0; i < 9; i++) {
        const k = (time * 0.3 + i / 9) % 1;
        ctx.fillStyle = `rgba(232,70,84,${0.6 * (1 - k)})`;
        ellipse(smoke[0] + 12 + k * 28 + Math.sin(k * 7 + i) * 6, smoke[1] - 30 - k * 160, 4 + k * 11, 4 + k * 9);
      }
    }
    if (r.stage === 4 && known(...mid)) { // 굴뚝 연기
      for (let i = 0; i < 5; i++) {
        const k = (time * 0.35 + i / 5) % 1;
        ctx.fillStyle = `rgba(225,232,240,${0.55 * (1 - k)})`;
        ellipse(hx + 48 + k * 34 + Math.sin(k * 6 + i) * 4, hy - 108 - k * 70, 5 + k * 9, 4 + k * 7);
      }
    }
    particles(dt);
    ctx.restore();
  }

  function line(s) {
    const p = s.player, f = s.fishing, [x, y] = iso(p.x, p.y), v = turns.get(s) || { left: false, up: false }, m = v.left ? -1 : 1;
    const hand = [x + m * 14, y - 30], tip = [x + m * 44, y - (v.up ? 66 : 48)];
    const bite = f.phase === 'bite';
    const [ex, ey] = iso(f.tx * T + 8, f.ty * T + 8);
    const end = [ex, ey + (bite ? 4 : Math.sin(time * 3) * 2)];
    const dots = (a, b, color, sag, w) => {
      ctx.fillStyle = color;
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2) || 1;
      for (let i = 0; i <= n; i++) {
        const k = i / n;
        ctx.fillRect(Math.round(a[0] + (b[0] - a[0]) * k), Math.round(a[1] + (b[1] - a[1]) * k + Math.sin(k * Math.PI) * sag), w, w);
      }
    };
    dots(hand, tip, s.tools.rod > 1 ? '#b9c2d2' : '#d6a768', 0, 3);
    dots(tip, end, 'rgba(240,248,255,.8)', 12, 2);
    ctx.fillStyle = '#e0404f';
    ctx.fillRect(end[0] - 3, end[1] - (bite ? 0 : 4), 7, 4);
    ctx.fillStyle = '#f6f1df';
    if (!bite) ctx.fillRect(end[0] - 3, end[1], 7, 3);
    else { ctx.fillRect(end[0] - 12, end[1] + 3, 7, 2); ctx.fillRect(end[0] + 7, end[1] + 3, 7, 2); }
  }

  function particles(dt) {
    parts = parts.filter(q => (q.life -= dt) > 0);
    for (const q of parts) {
      q.vy += q.gravity * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      ctx.fillStyle = q.color;
      ctx.fillRect(q.x | 0, q.y | 0, q.size, q.size);
    }
  }

  // ── 실내 ──
  // 화면의 [lo, hi] 구간에 [min, max] 를 놓는다. 다 들어가면 가운데, 넘치면 따라간다
  const frameAxis = (pos, min, max, lo, hi) => (max - min <= hi - lo
    ? (min + max) / 2 - (lo + hi) / 2
    : Math.max(min - lo, Math.min(pos - (lo + hi) / 2, max - hi)));

  function windows(room, c) {
    for (const pane of room.glass) {
      const xs = pane.map(q => q[0]), ys = pane.map(q => q[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
      const frame = () => { ctx.beginPath(); pane.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); };
      ctx.save();
      frame();
      ctx.clip();
      ctx.fillStyle = c.storm ? '#56688a' : c.dark > 0.6 ? '#1d2a55' : c.dark > 0.05 ? '#f2a65a' : '#9fd0f0';
      ctx.fillRect(x0, y0, w, h);
      ctx.fillStyle = '#f6f1df';
      if (c.storm || c.rain) {
        for (let i = 0; i < 14; i++) ctx.fillRect(x0 + (((ART.rnd(i, x0, 71) * w + time * (c.storm ? 66 : 9)) % w) | 0), y0 + (((ART.rnd(i, x0, 72) * h + time * (c.storm ? 30 : 66)) % h) | 0), 2, c.storm ? 2 : 6);
      } else if (c.dark > 0.6) {
        for (let i = 0; i < 6; i++) ctx.fillRect(x0 + ((ART.rnd(i, x0, 73) * w) | 0), y0 + ((ART.rnd(i, x0, 74) * h) | 0), 2, 2);
      } else ellipse(x0 + w * 0.35, y0 + h * 0.4, 7, 4);
      ctx.restore();
      ctx.strokeStyle = HD.OUT; // 창살
      ctx.lineWidth = 2;
      frame();
      ctx.moveTo((pane[0][0] + pane[1][0]) / 2, (pane[0][1] + pane[1][1]) / 2);
      ctx.lineTo((pane[2][0] + pane[3][0]) / 2, (pane[2][1] + pane[3][1]) / 2);
      ctx.stroke();
    }
  }

  function indoor(s, c, dt) {
    const W = canvas.width, H = canvas.height, p = s.player, home = s[s.inside];
    const [w, h] = RE.roomSize(s);
    const tier = s.inside === 'cabin' ? home.stage : 0;
    const room = ART.room(w, h, home.floor, home.wallc, tier);
    const top = Math.min(H * 0.25, ($('goal').getBoundingClientRect().bottom + 6) / scale), low = Math.min(H * 0.4, ($('bottom').offsetHeight + 12) / scale);
    const [px, py] = iso(p.x, p.y);
    ox = Math.round(frameAxis(px, -h * 32 - 10, w * 32 + 10, 0, W));
    oy = Math.round(frameAxis(py - 40, -96, (w + h) * 16 + 14, top, H - low));
    ctx.save();
    ctx.translate(-ox, -oy);
    ctx.drawImage(room.img, -room.ax, -room.ay);
    windows(room, c);

    const sc = scene();
    const flicker = (time * 8) | 0;
    for (const kind of RE.fixtures(s)) {
      const [x, y] = iso(RE.fixtureX(s, kind), kind === 'hearth' ? 5 : 9), o = ART.fixtures[kind];
      sc.add(o.img, x, y, o.ax, o.ay);
      if (kind !== 'hearth') continue;
      sc.custom(y + 0.5, () => { // 벽난로 불
        for (let i = 0; i < 7; i++) {
          const tall = 8 + ((ART.rnd(i, flicker, 61) * 12) | 0), fx = x - 20 + i * 4;
          ctx.fillStyle = i % 2 ? '#f7a531' : '#ffe27a';
          ctx.fillRect(fx, y + Math.round((fx - x) / 2) + 6 - tall, 4, tall);
        }
        glow(x - 8, y - 6, 80 + (flicker % 2) * 6, 'rgba(255,150,60,0.28)');
      });
    }
    for (const i of home.items) {
      const q = itemPos(i), [x, y] = iso(q.x, q.y), o = artOf(i);
      if (i.type === 'rug') { const r = ART.placed(i.type, i.rot); ctx.drawImage(r.img, x - r.ax, y - r.ay); continue; }
      const swim = i.type === 'tank' && ART.tank[((time * 1.2) | 0) % 2];
      const img = i.type === 'mushbed' && i.stock ? ART.mushroomsUp : i.type === 'furnace' ? ART.furnace[flicker % 2] : swim ? swim.img : o.img;
      sc.shadow(x, y, 22, 10);
      sc.add(img, x, y, o.ax, o.ay, { flip: flipped(i) });
    }
    for (const q of people(s)) if (q.inside === s.inside) hero(s, q, sc, false);
    sc.draw();
    if (tier === 2 && (c.rain || c.storm)) { // 새는 지붕에서 떨어지는 물
      ctx.fillStyle = '#bfe2f4';
      ART.drips(w, h).forEach(([dx, dy], i) => {
        const [x, y] = iso(dx, dy);
        for (let k = 0; k < 2; k++) {
          const t = (time * (c.storm ? 1.6 : 1) + i * 0.37 + k * 0.5) % 1;
          ctx.fillRect(x, Math.round(y - 90 * (1 - t * t)), 2, 7);
        }
      });
    }
    particles(dt);
    ctx.restore();
  }

  // ── 빛과 어둠: 낮은 해상도에서 단계별 점묘. 빛은 땅에 누운 타원 ──
  function glow(x, y, radius, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.66);
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
    ctx.restore();
  }

  function darken(lights, base) {
    const W = shade.width, H = shade.height;
    if (base <= 0.01) return;
    if (!shadeImg) { shadeImg = sctx.createImageData(W, H); lit = new Float32Array(W * H); }
    lit.fill(0);
    for (const l of lights) {
      const cx = l.x / 2, cy = l.y / 2, rx = l.r / 2, ry = rx / 1.5;
      for (let y = Math.max(0, (cy - ry) | 0); y < Math.min(H, cy + ry); y++) {
        for (let x = Math.max(0, (cx - rx) | 0); x < Math.min(W, cx + rx); x++) {
          const d = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy) * 2.25) / rx;
          if (d >= 1) continue;
          const v = l.k * Math.min(1, (1 - d) * 2.2), i = y * W + x;
          if (v > lit[i]) lit[i] = v;
        }
      }
    }
    const data = shadeImg.data, STEPS = 6;
    for (let y = 0, i = 0; y < H; y++) {
      for (let x = 0; x < W; x++, i++) {
        const q = Math.floor(base * (1 - lit[i]) * STEPS + ART.bayer(x, y)) / STEPS;
        const j = i * 4;
        data[j] = 9;
        data[j + 1] = 11;
        data[j + 2] = 40;
        data[j + 3] = Math.min(238, q * 255);
      }
    }
    sctx.putImageData(shadeImg, 0, 0);
    ctx.drawImage(shade, 0, 0, W * 2, H * 2);
  }

  function lighting(s, c) {
    const W = canvas.width, H = canvas.height, p = s.player;
    const warm = [];
    const at = (x, y, z, r, k = 1) => {
      const [sx, sy] = iso(x, y, z);
      return { x: sx - ox, y: sy - oy, r, k };
    };
    const light = (q, z, r, k = 1) => warm.push(at(q.x, q.y, z, r + Math.sin(time * 9 + q.x) * 5, k));
    // 사람의 빛: 불이 없으면 제 발치만 어슴푸레, 횃불은 둥글게, 손전등은 바라보는 쪽으로 길게
    const own = people(s).filter(q => q.inside === s.inside).flatMap(q => {
      const kind = RE.lightOf(s, q), o = q.player;
      if (!kind) return [at(o.x, o.y, 26, 58, 0.3)];
      if (kind === 'torch' || kind === 'lamp') {
        light(o, 30, 120, 0.8); // 주황빛
        return [at(o.x, o.y, 30, 215 + Math.sin(time * 11) * 7)];
      }
      const [fx, fy] = q.face || [0, 1];
      return [[0, 120, 0.85], [34, 180, 1], [74, 210, 0.95]].map(([d, r, k]) => at(o.x + fx * d, o.y + fy * d, 30, r, k));
    });
    if (s.inside) {
      for (const i of s[s.inside].items) {
        if (i.type === 'lamp') light(itemPos(i), 30, 170);
        if (i.type === 'stove' || i.type === 'furnace') light(itemPos(i), 14, 130, 0.9);
      }
      if (s.inside === 'cabin' && RE.fixtures(s).includes('hearth')) light({ x: RE.fixtureX(s, 'hearth'), y: 6 }, 20, 190);
      darken([...own, ...warm], c.dark * 0.86);
    } else if (s.dive) {
      for (const q of map.deep.torches) light(q, 40, 130, 0.95);
      for (const q of map.deep.decor) if (q.art === 'crystal') light(q, 14, 42, 0.55);
      light(RE.deepSpot(s, 'entry'), 30, 90, 0.85);
      if (s.dive.open) { light(RE.deepSpot(s, 'stair'), 10, 80, 0.9); if (!s.dive.loot) light(RE.deepSpot(s, 'chest'), 20, 90, 0.9); }
      darken([...own, ...warm], 0.86); // 던전은 늘 어둡다
    } else {
      for (const b of s.builds) {
        if (b.type === 'campfire' && b.fuel > 0) light(itemPos(b), 12, 170);
        else if (b.type === 'torch') light(itemPos(b), 34, 130, 0.95);
        else if (b.type === 'lamp') light(itemPos(b), 26, 110, 0.9);
        else if (b.type === 'furnace') light(itemPos(b), 12, 90, 0.8);
        else if (b.type === 'tower') light(itemPos(b), 70, 130, 0.8);
        else if (b.type === 'streetlamp') light(itemPos(b), 30, 240);
      }
      for (const k of s.caves) for (const u of [0, 4]) light(RE.inCave(k, u, 3), 40, 110, 0.9);
      for (const k of s.caves) light(RE.mouthAt(k), 16, 80, 0.75); // 밤에도 입구가 보이게
      for (const k of s.caves) for (const [art, u, v] of DECOR) if (art === 'crystal') light(RE.inCave(k, u, v), 14, 42, 0.55); // 수정의 옅은 빛
      if (s.cabin.stage >= 3) warm.push(at(s.cabin.x + s.cabin.w / 2, s.cabin.y + s.cabin.h, 20, 150, 0.95));
      if (s.bunker.open) warm.push(at(s.bunker.x + s.bunker.w / 2, s.bunker.y + s.bunker.h / 2, 12, 110, 0.9));
      if (s.crate) warm.push(at(s.crate.x, s.crate.y, 20, 80, 0.85));
      darken([...own, ...warm], c.dark * 0.95);
      if (c.dark > 0 && c.dark < 0.8) { // 노을·새벽빛
        ctx.fillStyle = `rgba(255,105,45,${0.2 * Math.sin((Math.PI * c.dark) / 0.8)})`;
        ctx.fillRect(0, 0, W, H);
      }
    }

    ctx.globalCompositeOperation = 'lighter';
    const strength = (0.07 + (s.dive ? 1 : c.dark) * 0.17) * (c.storm && !s.inside && !s.dive ? 0.45 : 1);
    for (const l of warm) glow(l.x, l.y, l.r, `rgba(255,135,40,${strength})`);
    ctx.globalCompositeOperation = 'source-over';

    if (!s.inside && (c.night || s.dive)) { // 어둠 속에서 빛나는 눈
      for (const m of s.mobs) {
        if (!known(m.x, m.y)) continue;
        const k = ART.mobs[m.type], w = k.frames[0].width, flip = mobTurns.get(m.id)?.left, [x, y] = iso(m.x, m.y);
        const left = x - (flip ? w - k.ax : k.ax) - ox, up = y - k.ay - oy + floating(m); // 떠 있는 만큼 눈도 같이
        ctx.fillStyle = k.eye;
        for (const [ex, ey] of k.eyes) ctx.fillRect(left + (flip ? w - ex - 4 : ex), up + ey, 4, 3);
      }
    }
  }

  // ── 날씨와 떠다니는 것 ──
  function ambient(s, c) {
    const W = canvas.width, H = canvas.height;
    const wrap = (v, n) => ((v % n) + n) % n;
    if (!s.inside && !s.dive) {
      if (c.storm) {
        ctx.fillStyle = 'rgba(185,205,240,.1)';
        ctx.fillRect(0, 0, W, H);
        [[180, 140, 2, 0.5], [110, 250, 3, 0.8], [50, 400, 4, 1]].forEach(([count, speed, size, alpha], layer) => {
          ctx.fillStyle = `rgba(240,248,255,${alpha})`;
          for (let i = 0; i < count * Math.max(1, (W * H) / 4e5); i++) {
            const x = wrap(ART.rnd(i, layer, 90) * W * 3 + time * speed * 1.7 - ox * (0.4 + layer * 0.3), W);
            const y = wrap(ART.rnd(i, layer, 91) * H * 3 + time * speed * 0.55 + Math.sin(time * 3 + i) * 6 - oy * (0.4 + layer * 0.3), H);
            ctx.fillRect(x | 0, y | 0, size, size);
          }
        });
        ctx.fillStyle = 'rgba(230,240,255,.22)'; // 돌풍
        for (let i = 0; i < 16; i++) {
          ctx.fillRect(wrap(ART.rnd(i, 1, 92) * W * 2 + time * 660, W + 80) - 80 | 0, wrap(ART.rnd(i, 2, 92) * H + time * 80, H) | 0, 30, 2);
        }
      } else if (c.rain && ART.rain) { // 제미나이 비: 반투명하게 겹친다
        const area = Math.max(1, (W * H) / 4e5);
        // 바닥의 물결(44x22)과 튀는 물(40x30): 땅에 붙어 있고, 네 장을 넘긴 뒤 다른 자리로 간다
        for (const [count, rate, w, h, sy, seed] of [[14, 1.6, 44, 22, 120, 97], [22, 3, 40, 30, 90, 94]]) {
          ctx.globalAlpha = 0.55;
          for (let i = 0; i < count * area; i++) {
            const t = time * rate + i * 0.37, k = t | 0;
            const x = wrap(ART.rnd(i, k, seed) * W - ox, W) | 0, y = wrap(ART.rnd(i, k, seed + 1) * H - oy, H) | 0;
            ctx.drawImage(ART.rain, ((t - k) * 4 | 0) * w, sy, w, h, x - (w >> 1), y - (h >> 1), w, h);
          }
        }
        ctx.globalAlpha = 0.6; // 빗줄기: 그림 기운 그대로 왼쪽 아래로
        for (let i = 0; i < 80 * area; i++) {
          const x = (wrap(ART.rnd(i, 1, 93) * (W + 40) - time * 232 - ox, W + 40) | 0) - 40;
          const y = (wrap(ART.rnd(i, 2, 93) * (H + 90) + time * 580 - oy, H + 90) | 0) - 90;
          ctx.drawImage(ART.rain, (i % 6) * 40, 0, 40, 90, x, y, 40, 90);
        }
        ctx.globalAlpha = 1;
      } else if (c.dark > 0.55) { // 반딧불이
        for (let i = 0; i < 22; i++) {
          if (Math.sin(time * 2.2 + i * 1.9) < -0.1) continue;
          const x = wrap(ART.rnd(i, 1, 96) * W * 2 + Math.sin(time * 0.6 + i) * 28 - ox, W) | 0;
          const y = wrap(ART.rnd(i, 2, 96) * H * 2 + Math.cos(time * 0.5 + i * 2) * 20 - oy, H) | 0;
          ctx.fillStyle = 'rgba(215,255,130,.22)';
          ctx.fillRect(x - 2, y - 2, 7, 7);
          ctx.fillStyle = '#e9ff9d';
          ctx.fillRect(x, y, 3, 3);
        }
      } else { // 흩날리는 잎
        for (let i = 0; i < 11; i++) {
          const x = wrap(ART.rnd(i, 1, 97) * W * 2 + time * (18 + (i % 4) * 6) - ox, W) | 0;
          const y = wrap(ART.rnd(i, 2, 97) * H * 2 + time * (10 + (i % 3) * 4) + Math.sin(time * 2 + i) * 10 - oy, H) | 0;
          const turning = Math.sin(time * 5 + i) > 0;
          ctx.fillStyle = i % 3 ? '#c8923f' : '#96bb44';
          ctx.fillRect(x, y, turning ? 5 : 3, turning ? 3 : 5);
        }
      }
    }
    const vignette = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.hypot(W, H) * 0.58);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(20,14,8,.3)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
    if (s.hp < 25 && !s.over) {
      const beat = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.55);
      beat.addColorStop(0, 'rgba(0,0,0,0)');
      beat.addColorStop(1, `rgba(190,20,40,${0.34 + (calm ? 0 : 0.16 * Math.sin(time * 6))})`);
      ctx.fillStyle = beat;
      ctx.fillRect(0, 0, W, H);
    }
    if (flash > 0) {
      ctx.fillStyle = `rgba(200,30,50,${flash})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  // ── 어둠 위에 그리는 안내 ──
  const toWorld = (x, y) => unIso(x / scale + ox, y / scale + oy);
  // 건설 대상 칸: 마우스가 있으면 그 칸, 없으면 바라보는 앞 칸
  function aim(s) {
    const far = UI.mode.build && !UI.mode.remove && RE.BUILDS[UI.mode.type].home ? 2 : 1; // 거점 터는 내 발을 덮지 않게 한 칸 더 앞
    const at = hover ? toWorld(hover.x, hover.y) : { x: s.player.x + s.face[0] * T * far, y: s.player.y + s.face[1] * T * far };
    return { tx: Math.floor(at.x / T), ty: Math.floor(at.y / T) };
  }
  // 세상 자리가 지금 화면에서 어디인지
  const onScreen = (x, y, z = 0) => {
    const [sx, sy] = iso(x, y, z);
    return [sx - ox, sy - oy];
  };

  function guests(s, sc) { // 놀러 온 고양이와 상인
    const cat = s.cat, shop = s.trader;
    if (cat) {
      const [x, y] = iso(cat.x, cat.y), near = people(s).map(spot).find(q => Math.hypot(q.x - cat.x, q.y - cat.y) < 28);
      const moving = !near && Math.hypot(cat.to.x - cat.x, cat.to.y - cat.y) > 1.5, face = moving ? cat.to : near || s.player;
      sc.shadow(x, y, 14, 6);
      sc.add(moving ? ART.cat.walk[((time * 5) | 0) % 2] : ART.cat.sit, x, y, ART.cat.ax, ART.cat.ay, { flip: face.x - face.y < cat.x - cat.y, base: y });
    }
    if (shop) { // 사람 그림에 큰 배낭
      const [x, y] = iso(shop.x, shop.y), img = ART.doll(1, 'coat', 3).front.idle[((time * 1.5) | 0) % 2];
      sc.shadow(x, y, 20, 8);
      sc.add(img, x, y, img.width / 2, 78, { flip: s.player.x - s.player.y < shop.x - shop.y, base: y });
    }
  }
  function zoneNames(s) { // 상인과 가까운 구역 위에 이름을 띄운다
    if (s.inside) return;
    if (s.trader) {
      const [x, y] = onScreen(s.trader.x, s.trader.y, 86);
      tag('떠돌이 상인', x, y);
    }
    for (const z of RE.zoneStatus(s)) {
      const a = z.anchors.find(b => Math.hypot(b.tx * T + 8 - s.player.x, b.ty * T + 8 - s.player.y) < 110);
      if (!a) continue;
      const [x, y] = onScreen(a.tx * T + 8, a.ty * T + 8, z.id === 'plot' ? 18 : 70); // 밭은 낮아서 이름도 낮게
      tag(z.name, x, y);
    }
  }
  function tag(label, x, y) {
    const text = I18n.tr(label); // 그림 위 글은 화면 관찰자가 못 본다
    ctx.font = '800 10px NanumSquare, "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = HD.OUT;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(text, x, y);
  }
  function ghost(s) {
    const { tx, ty } = aim(s), home = !UI.mode.remove && RE.BUILDS[UI.mode.type].home;
    const wide = !UI.mode.remove && RE.BUILDS[UI.mode.type].pave === RE.PAVE.dirt && s.held === 'shovel' && RE.digger(s); // 굴착기 3×3
    const n = home ? RE.LOT[home] : wide ? 3 : 1, x0 =(tx - ((n - 1) >> 1)) * T, y0 = (ty - ((n - 1) >> 1)) * T, size = n * T;
    const [x, y] = onScreen(x0 + size / 2, y0 + size / 2);
    const sel = RE.BUILDS[UI.mode.type];
    const spin = !UI.mode.remove && !sel.floor && !sel.pave && RE.turnable(s, tx, ty); // 놓인 가구 위: 누르면 돈다
    const bad = !spin && (UI.mode.remove || RE.placeCheck(s, UI.mode.type, tx, ty));
    if (spin) tag('누르면 돌리기', x, y - 48);
    else if (!UI.mode.remove) {
      const it = { type: UI.mode.type, rot: LINKS.has(UI.mode.type) || RE.BUILDS[UI.mode.type].home ? 0 : UI.mode.rot };
      let o = artOf(it);
      if (LINKS.has(it.type)) { // 놓았을 때의 방향 그대로 보여 준다
        const mask = maskOf(s, { tx, ty }, LINKS), side = mask ? (mask & 5 && !(mask & 10) ? 1 : 0) : UI.mode.rot & 1;
        o = { ...o, img: it.type === 'fence' ? ART.rails[mask] : it.type === 'wall' ? ART.wall[mask] : ART.gate[side][0] };
        it.rot = 0;
      }
      ctx.save();
      ctx.globalAlpha = 0.65;
      if (flipped(it)) { ctx.translate(2 * x, 0); ctx.scale(-1, 1); }
      ctx.drawImage(o.img, x - o.ax, y - o.ay);
      ctx.restore();
    }
    const done = bad === '이미 다진 땅이다' || bad === '이미 깔려 있다'; // 방금 다진 칸은 잘못이 아니다
    const color = done ? '#e8ecf4' : bad ? '#ff6470' : spin ? '#8fd3ff' : '#ffd25e', flat = UI.mode.remove || !!sel.pave;
    ctx.beginPath();
    for (const [i, [dx, dy]] of [[0, -16], [32, 0], [0, 16], [-32, 0]].entries()) i ? ctx.lineTo(x + dx * n, y + dy * n) : ctx.moveTo(x + dx * n, y + dy * n);
    ctx.closePath();
    if (flat) { // 바닥은 그림만으로는 흙 위에서 안 보인다
      ctx.fillStyle = color + '55';
      ctx.fill();
    }
    ctx.lineWidth = 5;
    ctx.strokeStyle = HD.OUT;
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = color;
    ctx.stroke();
    if (flat) {
      const lift = y - 16 * n - 12 - Math.abs(Math.sin(time * 4)) * (calm ? 0 : 5);
      arrow(x, lift, color);
      if (bad && !done && !UI.mode.remove) tag(bad, x, lift - 14); // 왜 못 놓는지 그 자리에서 알린다
    }
  }

  const bar = (x, y, w, k, color) => {
    ctx.fillStyle = HD.OUT;
    ctx.fillRect(x - 2, y - 2, w + 4, 8);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, Math.max(0, Math.round(w * k)), 4);
  };
  // 머리 위의 아래 화살표
  const arrow = (x, y, color) => {
    ctx.beginPath();
    ctx.moveTo(x - 10, y - 8);
    ctx.lineTo(x + 10, y - 8);
    ctx.lineTo(x, y + 6);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.strokeStyle = HD.OUT;
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.fill();
  };

  const HEIGHT = { oldtree: 148, tree: 126, rock: 46, ore: 46, bush: 40, debris: 40, reed: 60 };
  function targetPoint(s, tg) {
    const up = (q, z) => iso(q.x, q.y, z);
    switch (tg.kind) {
      case 'node': return up(tg.ref, HEIGHT[tg.ref.type] || 26);
      case 'mob': return up(tg.ref, ART.mobs[tg.ref.type].top + 8);
      case 'cat': return up(tg.ref, 40);
      case 'trader': return up(tg.ref, 112);
      case 'water': return up(itemPos(tg.ref), 30);
      case 'enter': return up(RE.doorOut(s, tg.where), 84);
      case 'exit': return up(RE.doorIn(s), 96);
      case 'station': case 'bed': case 'fuel': return up(itemPos(tg.ref), 62);
      case 'well': return up(itemPos(tg.ref), 70);
      case 'cast': case 'drink': case 'till': case 'dig': case 'fill': return up({ x: tg.tx * T + 8, y: tg.ty * T + 8 }, 16);
      case 'tap': case 'hearth': return up({ x: RE.fixtureX(s, tg.kind === 'hearth' ? 'hearth' : RE.fixtures(s)[0]), y: 9 }, 80);
      case 'crate': return up(tg.ref, 56);
      case 'ruin': { const r = s.ruins[tg.i], half = (RE.RUINS[r.kind].size * T) / 2; return up({ x: r.tx * T + half, y: r.ty * T + half }, 70); }
      case 'mouth': return up(RE.mouthAt(s.caves.find(c => c.i === tg.i)), 48);
      case 'loot': return up(RE.deepSpot(s, 'chest'), 70);
      case 'stair': return up(RE.deepSpot(s, 'stair'), 48);
      case 'climb': return up(RE.deepSpot(s, 'entry'), 66);
      case 'crop': return up(itemPos(tg.ref), tg.ref.type === 'quarry' ? 84 : 36);
      case 'revive': { const q = s.crew.find(q => q.down > 0 && q.inside === s.inside); return q && up(q.player, 56); }
      case 'site': if (tg.ref) return up(itemPos(tg.ref), 48); return up({ x: s[tg.where].x + s[tg.where].w / 2, y: s[tg.where].y + s[tg.where].h / 2 }, tg.where === 'cabin' ? 150 : 56);
      default: return null;
    }
  }

  const heart = (x, y, color) => {
    ctx.fillStyle = color;
    ['.#.#.', '#####', '#####', '.###.', '..#..'].forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '#') ctx.fillRect(x - 7 + i * 3, y + j * 3, 3, 3); }));
  };
  const faces = new Map(); // 사람 번호 → 머리 위에 띄운 감정 표현
  function feelings(s) {
    for (const q of people(s)) {
      const f = faces.get(q.id);
      if (!f || q.inside !== s.inside) continue;
      if (time > f.until) { faces.delete(q.id); continue; }
      const [x, y] = onScreen(q.player.x, q.player.y, 102), bob = Math.round(Math.sin(time * 6) * 2);
      // 말풍선 상자 없이 그림만 띄운다. 처음 잠깐은 튀어 오른다
      const age = f.until - time > 2.4 ? (time - f.until + 2.6) / 0.2 : 1, size = Math.round(30 * (0.6 + 0.4 * age));
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(ART['emote_' + f.k], x - size / 2, y - size / 2 + 2 + bob, size, size);
      ctx.imageSmoothingEnabled = false;
    }
  }

  const progress = (p, a) => { // 작업 진행 막대
    if (a.kind === 'sit') return; // 쉬는 중에는 막대 대신 체력이 차오른다
    const [x, y] = onScreen(p.x, p.y, 96);
    ctx.fillStyle = HD.OUT;
    ctx.fillRect(x - 26, y, 52, 10);
    ctx.fillRect(x - 24, y - 2, 48, 14);
    const fill = Math.round(48 * (1 - a.left / a.total));
    ctx.fillStyle = a.kind === 'revive' ? '#ff8fb0' : '#ef7d35';
    ctx.fillRect(x - 24, y + 2, fill, 6);
    ctx.fillStyle = a.kind === 'revive' ? '#ffd0dc' : '#ffd25e';
    ctx.fillRect(x - 24, y + 2, fill, 2);
  };
  const TINT = ['#8fd8ff', '#ffd25e', '#b4e66e', '#ff9ec4']; // 사람 번호의 색 (0 = 방장)
  function mateMarks(s) {
    for (const m of s.crew) mateMark(s, m);
  }
  function mateMark(s, m) {
    if (m.inside !== s.inside) return;
    const p = m.player, [x, y] = onScreen(p.x, p.y);
    if (m.down) { // 구조 신호와 남은 시간
      const lift = Math.round(Math.sin(time * 8) * 4);
      ctx.fillStyle = HD.OUT;
      ctx.fillRect(x - 8, y - 66 + lift, 16, 34);
      ctx.fillStyle = '#ff6470';
      ctx.fillRect(x - 3, y - 62 + lift, 6, 17);
      ctx.fillRect(x - 3, y - 41 + lift, 6, 5);
      bar(x - 20, y + 16, 40, Math.max(0, m.down) / 45, '#ff6470');
    } else {
      arrow(x, y - 88, TINT[m.id]);
      if (m.job) { // 머리 위 직업 이름
        ctx.font = '700 12px NanumSquare, "Malgun Gothic", sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = HD.OUT;
        ctx.strokeText(I18n.tr(RE.nameOf(m)), x, y - 98);
        ctx.fillStyle = TINT[m.id];
        ctx.fillText(I18n.tr(RE.nameOf(m)), x, y - 98);
      }
      if (m.hp < RE.maxHp(s, m)) bar(x - 16, y + 12, 32, m.hp / RE.maxHp(s, m), '#ff6470');
      if (m.action) progress(p, m.action);
      const near = Math.hypot(p.x - s.player.x, p.y - s.player.y) < 28;
      if (near && !s.down) { // 온기
        const k = (time * 0.9) % 1, [mx, my] = onScreen((p.x + s.player.x) / 2, (p.y + s.player.y) / 2, 60 + k * 24);
        ctx.globalAlpha = 1 - k;
        heart(mx, my, '#ff8fb0');
        ctx.globalAlpha = 1;
      }
    }
  }

  function markers(s) {
    const W = canvas.width, H = canvas.height, p = s.player;
    if (!s.inside) {
      for (const n of s.nodes) { // 캐다 만 자원은 남은 양을 보여 준다
        if (!n.dug || n.gone || (s.action && s.action.ref === n)) continue;
        const [x, y] = onScreen(n.x, n.y);
        bar(x - 16, y + 14, 32, 1 - n.dug, '#ef7d35');
      }
      for (const m of s.mobs) {
        if (m.hp >= m.max || !known(m.x, m.y)) continue;
        const [x, y] = onScreen(m.x, m.y, ART.mobs[m.type].top);
        bar(x - 16, y - 4, 32, m.hp / m.max, '#ff6470');
      }
      for (const b of s.builds) {
        const max = RE.BUILDS[b.type].hp;
        if (b.hp >= max - 0.5) continue;
        const q = itemPos(b), [x, y] = onScreen(q.x, q.y, b.type === 'tower' ? 104 : 48);
        bar(x - 14, y, 28, b.hp / max, '#ffd25e');
      }
      const r = s.cabin, max = RE.HOUSE_HP[r.stage];
      if (r.stage >= 2 && r.hp < max) {
        const [x, y] = onScreen(r.x + r.w / 2, r.y + r.h / 2, 160);
        bar(x - 32, y, 64, r.hp / max, '#ffd25e');
      }
    }
    if (s.dodgeCd > 0) { // 회피 대기
      const [x, y] = onScreen(p.x, p.y);
      bar(x - 12, y + 14, 24, 1 - s.dodgeCd / RE.DODGE.cool, '#8fd8ff');
    }
    zoneNames(s);
    if (UI.mode.build) ghost(s);
    const tg = !UI.mode.build && !s.over && !s.action && RE.nearby(s);
    const at = tg && targetPoint(s, tg);
    if (tg && (tg.kind === 'till' || tg.kind === 'dig' || tg.kind === 'fill')) { // 어느 칸인지 마름모로 표시
      const [x, y] = iso(tg.tx * T + 8, tg.ty * T + 8);
      ctx.strokeStyle = '#ffd25e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (const [dx, dy] of [[0, -16], [32, 0], [0, 16], [-32, 0]]) ctx.lineTo(x - ox + dx, y - oy + dy);
      ctx.closePath();
      ctx.stroke();
    }
    if (at) arrow(at[0] - ox, Math.round(at[1] - oy + Math.sin(time * 6) * 3), '#ffd25e');
    if (tg && (tg.kind === 'stair' || (tg.kind === 'mouth' && tg.label !== '던전 들어가기'))) tag(tg.label, at[0] - ox, at[1] - oy - 14); // 왜 안 열리는지 상자 위에 보인다
    if (s.fishing && s.fishing.phase === 'bite') { // 입질 말풍선
      const [x, y] = onScreen(p.x, p.y, 112);
      ctx.fillStyle = HD.OUT;
      ctx.fillRect(x - 12, y - 4, 24, 32);
      ctx.fillStyle = '#f6f1df';
      ctx.fillRect(x - 9, y - 1, 18, 26);
      ctx.fillStyle = '#e0404f';
      ctx.fillRect(x - 3, y + 3, 6, 12);
      ctx.fillRect(x - 3, y + 18, 6, 4);
    }
    if (s.action) progress(p, s.action);
    feelings(s);
    mateMarks(s);
    const call = s.ping && s.ping.inside === s.inside ? s.ping : null;
    if (call) { // 동료가 가리킨 곳
      const k = (time * 1.6) % 1, r = 10 + k * 20, [x, y] = onScreen(call.x, call.y);
      ctx.strokeStyle = TINT[call.by] || '#8fd8ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r / 2, 0, 0, Math.PI * 2);
      ctx.stroke();
      heart(x, y - 76 + Math.round(Math.sin(time * 8) * 4), '#ffd25e');
    }
    if (s.inside) return;
    const spots = [['cabin', ART.house, 32, 32], ['bunker', ART.hatch, 32, 32]].filter(([k]) => s.known[k] && !s.dive)
      .map(([k, ...icon]) => [s[k].x + s[k].w / 2, s[k].y + s[k].h / 2, ...icon]);
    const mark = tier => { const img = ART.coffers[tier].closed.img; return [img, 36, Math.round((36 * img.height) / img.width)]; };
    if (s.crate) spots.push([s.crate.x, s.crate.y, ...mark(s.crate.tier || 'iron')]);
    for (const q of s.crew) spots.push([spot(q).x, spot(q).y, ART.faces[q.outfit], 32, 32, TINT[q.id]]);
    const stair = [ART.stairDown[1].img, 44, 36];
    if (s.dive && s.dive.open) { // 열린 계단과 상자 쪽
      const at = RE.deepSpot(s, 'stair'), box = RE.deepSpot(s, 'chest');
      spots.push([at.x, at.y, ...stair]);
      if (!s.dive.loot) spots.push([box.x, box.y, ...mark(deepChest(s))]);
    }
    for (const k of s.caves) { // 찾아낸, 아직 비우지 않은 동굴
      const h = RE.mouthAt(k), far = Math.hypot(h.x - s.player.x, h.y - s.player.y);
      if (far < 560 && known(h.x, h.y) && !(s.delve[k.i] && s.delve[k.i].taken)) spots.push([h.x, h.y, ...stair]);
    }
    for (const [wx, wy, icon, iw, ih, tint] of spots) {
      const [sx, sy] = onScreen(wx, wy, 20), dx = sx - W / 2, dy = sy - H / 2;
      if (Math.abs(dx) < W / 2 && Math.abs(dy) < H / 2) continue;
      const d = Math.hypot(dx, dy), k = Math.min((W * 0.43) / Math.abs(dx), (H * 0.27) / Math.abs(dy)); // 가장자리 쪽, HUD 안쪽
      const x = Math.round(W / 2 + dx * k), y = Math.round(H / 2 + dy * k);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(icon, x - iw / 2, y - ih / 2, iw, ih);
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = tint || '#ffd25e';
      ctx.fillRect(Math.round(x + (dx / d) * 24) - 3, Math.round(y + (dy / d) * 24) - 3, 6, 6);
    }
  }

  function render(s, dt, playing, female) {
    time += dt;
    shake = Math.max(0, shake - dt * 12);
    flash = Math.max(0, flash - dt);
    fade = Math.max(0, fade - dt * 1.6);
    freeze -= dt;
    if ((bannerLeft -= dt) <= 0) $('banner').classList.remove('on');
    const tag = deepTag(s);
    if (!map || map.state !== s || map.dive !== tag) {
      build(s);
      map.dive = tag;
      if (s.dive) {
        map.deep = deepScene(s);
        banner(`던전 ${s.dive.floor}층`, s.dive.floor === RE.DEEPEST ? '가장 깊은 곳, 주인이 기다린다' : '괴물을 모두 물리치면 아래층이 열린다');
      }
    }
    updateFog(s);
    consume(s);
    for (const q of people(s)) body(s, q, s.paused ? 0 : dt);
    snares = snares.filter(q => (q.t += dt) < 6);
    if (playing && !s.paused && !s.popups.length && !s.over) ambience(s, dt);
    const sky = RE.clock(s.t);
    SFX.music(moodOf(s, sky));
    SFX.rain(playing && !s.paused && !s.over && !s.inside && !s.dive && (sky.rain || sky.storm));
    // 피가 나면 처음에 한 번 크게, 그 뒤로 똑·두근을 되풀이한다. 상태만 보므로 함께하는 손님에게도 들린다
    if (!playing || !(s.bleed > 0) || s.over) dripIn = 0;
    else if (!dripIn) { SFX.play('bleed'); dripIn = 1.8; }
    else if (!s.paused && !s.popups.length && (dripIn -= dt) <= 0) { SFX.play('drip'); dripIn = 1.6; }
    for (const [id, t] of flashes) if (t - dt <= 0) flashes.delete(id); else flashes.set(id, t - dt);
    prints = prints.filter(q => (q.life -= dt) > 0);
    ghosts = ghosts.filter(g => (g.life -= dt) > 0);
    if ((toastLeft -= dt) <= 0) $('toast').classList.remove('on');
    const c = RE.clock(s.t);
    const p = s.player;
    if (p.walk && !s.inside && !s.dash && !s.ride && (stepAt -= dt) <= 0 && s.water[tileOf(p.x, p.y)] !== RE.FORD) {
      stepAt = 0.2;
      stepSide = -stepSide;
      prints.push({ x: p.x - s.face[1] * stepSide * 3, y: p.y + s.face[0] * stepSide * 3, life: 5, snow: c.storm && !s.dive });
    }
    ctx.fillStyle = s.dive ? '#0d0a12' : '#19212f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    planned = -1;
    if (playing && !s.inside && UI.mode.build && !UI.mode.remove && LINKS.has(UI.mode.type)) {
      const { tx, ty } = aim(s);
      if (!RE.placeCheck(s, UI.mode.type, tx, ty)) planned = ty * M + tx;
    }
    if (s.inside) indoor(s, c, dt);
    else outdoor(s, c, dt);
    lighting(s, c);
    ambient(s, c);
    if (playing && s.bleed > 0 && !s.over) { // 다친 동안 가장자리가 두근거린다
      const W = canvas.width, H = canvas.height, beat = calm ? 0 : Math.max(0, Math.sin(time * 5.2)) ** 3;
      const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) / 2);
      g.addColorStop(0, 'rgba(150,0,12,0)');
      g.addColorStop(1, `rgba(150,0,12,${0.4 + beat * 0.3})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    if (playing) {
      markers(s);
      UI.hud(s, c);
    } else ART.title($('titleArt').getContext('2d'), time, female);
    if (fade > 0) {
      ctx.fillStyle = `rgba(5,4,10,${Math.min(1, fade)})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }

  return {
    render, aim, banner, toWorld, zoom,
    point(x, y) { hover = x === null ? null : { x, y }; },
    frozen: () => freeze > 0,
    reset() {
      parts = [];
      prints = [];
      ghosts = [];
      shake = flash = fade = toastLeft = freeze = bannerLeft = dripIn = 0;
      hover = null;
      $('toast').classList.remove('on');
      $('banner').classList.remove('on');
    },
  };
})();

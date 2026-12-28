'use strict';
// Canvas 렌더. 게임 상태는 읽기만 한다 (fx 큐 비우기 제외). DOM HUD 는 ui.js.
const View = (() => {
  const $ = id => document.getElementById(id);
  const canvas = $('game'), ctx = canvas.getContext('2d');
  const shade = document.createElement('canvas'), sctx = shade.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const T = RE.TILE, M = RE.MAP;
  const CHIPS = {
    tree: ['#cda264', '#96703f', '#6ab251'], oldtree: ['#e0a070', '#8f432f', '#4f9e5c'],
    rock: ['#dee5ee', '#8793aa', '#626e87'], ore: ['#ffd25e', '#ef7d35', '#8793aa'],
    bush: ['#a6d668', '#448a47', '#e0404f'], reed: ['#8fbf5a', '#5f9c4a', '#a5714a'],
    branch: ['#cda264', '#96703f', '#6ab251'], pebble: ['#dee5ee', '#8793aa', '#aebaca'],
    debris: ['#ffd25e', '#96703f', '#bcc6d5'], build: ['#ffd25e', '#cda264', '#f3edda'], mob: ['#bb3f4c', '#7a869f', '#f3edda'],
  };
  const LINKS = new Set(['fence', 'wall', 'gate']), PATHS = new Set(['road', 'bridge']);
  const FLAT = new Set(['bridge', 'spikes', 'road', 'farm']); // 바닥에 깔려 사람 밑에 그린다
  const LEFT = new Set(['tree', 'oldtree', 'rock', 'ore']); // 캔 자리에 그루터기·부스러기가 남는다
  const CH = ART.CHUNK, CT = CH / T, ACROSS = RE.SIZE / CH; // 바닥·안개 조각
  let scale = 3, ox = 0, oy = 0, shake = 0, flash = 0, fade = 0, time = 0, toastLeft = 0, bashAt = 0, parts = [];
  let map = null; // 판마다 새로 만드는 바닥·안개
  let shadeImg = null, lit = null, hover = null;
  let freeze = 0, bannerLeft = 0, stepAt = 0, stepSide = 1, prints = [], ghosts = [];
  const flashes = new Map(), whites = new WeakMap(); // 맞은 적을 하얗게

  function resize() {
    scale = Math.max(2, Math.round(Math.min(innerWidth, innerHeight) / 200));
    canvas.width = shade.width = Math.ceil(innerWidth / scale);
    canvas.height = shade.height = Math.ceil(innerHeight / scale);
    canvas.style.width = `${canvas.width * scale}px`;
    canvas.style.height = `${canvas.height * scale}px`;
    ctx.imageSmoothingEnabled = false; // 크기를 바꾸면 초기화되므로 매번
    shadeImg = null;
  }
  addEventListener('resize', resize);
  resize();

  const itemPos = i => ({ x: i.tx * T + 8, y: i.ty * T + 8 });

  // ── 효과 ──
  const spark = (x, y, color, vx, vy, life, gravity = 220, size = 2) => parts.push({ x, y, color, vx, vy, life, gravity, size });
  function burst(x, y, colors, count, power = 1) {
    for (let i = 0; i < count; i++) {
      spark(x + (Math.random() - 0.5) * 8, y - 4, colors[i % colors.length], (Math.random() - 0.5) * 90 * power,
        (-25 - Math.random() * 65) * power, 0.35 + Math.random() * 0.35, 220, i % 3 ? 2 : 1);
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
  function floatText(text, x, y, kind = '') {
    const el = document.createElement('div');
    el.className = `float ${kind}`;
    el.textContent = text;
    el.style.left = `${(x - ox) * scale}px`;
    el.style.top = `${(y - oy) * scale}px`;
    document.body.append(el);
    setTimeout(() => el.remove(), 900);
  }
  // 동료가 혼자 겪는 일과, 내가 없는 곳의 일은 건너뛴다
  const PRIVATE = new Set(['toast', 'deny', 'panel', 'hurt', 'enter']);
  const people = s => (s.mate ? [s, s.mate] : [s]);
  const spot = q => (q.inside ? q.out : q.player);
  function consume(s) {
    for (const e of s.fx.splice(0)) {
      if (e.who != null && e.who !== (s.me || 0) && (PRIVATE.has(e.type) || e.where !== s.inside)) continue;
      switch (e.type) {
        case 'toast': toast(e.text); continue;
        case 'chat': UI.chat(s, e); if (e.by !== (s.me || 0)) SFX.play('ping'); continue;
        case 'panel': UI.open(e.name); continue;
        case 'gain': floatText(e.text, e.x, e.y - 20); break;
        case 'hit':
          SFX.play(e.crit || e.team ? 'crit' : e.mat === 'oldtree' ? 'tree' : e.mat);
          burst(e.x, e.y, CHIPS[e.mat] || CHIPS.build, 9);
          shake = Math.max(shake, e.mat === 'build' ? 2.4 : 1.5);
          if (e.damage) {
            flashes.set(e.id, 0.12);
            const word = e.team ? '협공 ' : e.crit ? '치명타 ' : '';
            floatText(word + e.damage, e.x + (Math.random() - 0.5) * 8, e.y - 16, word ? 'crit' : 'dmg');
          }
          if (e.crit) { // 잠깐 멈칫하고 충격파
            freeze = calm ? 0 : 0.08;
            shake = 4.5;
            for (let i = 0; i < 20; i++) {
              const a = (i / 20) * Math.PI * 2;
              spark(e.x, e.y - 6, i % 2 ? '#ffd25e' : '#fff3b0', Math.cos(a) * 130, Math.sin(a) * 90, 0.22, 0);
            }
          }
          continue;
        case 'miss': floatText('회피!', e.x, e.y - 24, 'miss'); break;
        case 'heal': burst(e.x, e.y - 8, ['#ff8fb0', '#ffd0dc'], 6, 0.5); break;
        case 'revive': burst(e.x, e.y - 8, ['#ff8fb0', '#ffd25e', '#fff3b0'], 40); break;
        case 'down': shake = 3; break;
        case 'dodge': burst(e.x, e.y + 6, ['#cdbb9a', '#f3edda'], 10, 0.5); break;
        case 'thud': burst(e.x, e.y + 4, ['#cda264', '#f3edda', '#96703f'], 30); shake = 3; break;
        case 'open': burst(e.x, e.y, ['#ffd25e', '#fff3b0', '#e0404f'], 36); break;
        case 'howl': {
          const c = RE.clock(s.t);
          banner(c.storm ? '한파 폭풍' : `${c.day}일째 밤`, c.storm ? '대습격이 시작된다' : '어둠 속에서 무언가 온다');
          break;
        }
        case 'dawn': banner(`${RE.clock(s.t).day}일째 아침`, '살아남았다'); break;
        case 'built': burst(e.x, e.y, CHIPS.build, 48); shake = 4; break;
        case 'craft': burst(e.x, e.y, ['#f3edda', '#ffd25e'], 16); break;
        case 'learn': burst(e.x, e.y - 8, ['#ffd25e', '#fff3b0', '#8fb8ff'], 40); break;
        case 'place': burst(e.x, e.y + 4, ['#cda264', '#96703f', '#f3edda'], 10, 0.6); break;
        case 'break': burst(e.x, e.y, ['#96703f', '#8793aa', '#63402c'], 22); shake = Math.max(shake, 2); break;
        case 'bash':
          burst(e.x, e.y, ['#cda264', '#dee5ee'], 4, 0.7);
          if (time - bashAt < 0.3) continue;
          bashAt = time;
          break;
        case 'die': burst(e.x, e.y, ['#553a78', '#bb3f4c', '#dee5ee', '#2c1d45'], 26); break;
        case 'splash': burst(e.x, e.y, ['#a4d8da', '#f3edda', '#397d94'], 12, 0.7); break;
        case 'hurt': shake = 4; flash = 0.3; break;
        case 'sleep': fade = 1.6; break;
        case 'enter': fade = 0.45; parts = []; prints = []; ghosts = []; break;
        default:
      }
      SFX.play(e.type);
    }
  }

  // ── 안개: 탐험 경계를 점묘로 부드럽게 ──
  function fogTile(tx, ty) {
    const g = map.fog.get(((ty / CT) | 0) * ACROSS + ((tx / CT) | 0));
    if (!g) return; // 아직 안 만든 조각은 처음 만들 때 지금 모습으로 칠한다
    const img = g.createImageData(T, T);
    const at = (x, y) => map.shown[Math.max(0, Math.min(M - 1, y)) * M + Math.max(0, Math.min(M - 1, x))];
    for (let y = 0; y < T; y++) {
      for (let x = 0; x < T; x++) {
        const wx = tx * T + x, wy = ty * T + y;
        const gx = (wx + 0.5) / T - 0.5, gy = (wy + 0.5) / T - 0.5;
        const x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
        const seen = (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
        const level = 1 - seen + (ART.bayer(wx, wy) - 0.5) * 0.45 + (ART.noise(wx, wy, 7, 33) - 0.5) * 0.25;
        const i = (y * T + x) * 4, color = ART.fogColor(wx, wy);
        img.data[i] = color[0];
        img.data[i + 1] = color[1];
        img.data[i + 2] = color[2];
        img.data[i + 3] = level > 0.64 ? 255 : level > 0.36 ? 150 : 0;
      }
    }
    g.putImageData(img, (tx % CT) * T, (ty % CT) * T);
  }
  function fogChunk(cx, cy) {
    const k = cy * ACROSS + cx;
    let g = map.fog.get(k);
    if (!g) {
      const c = document.createElement('canvas');
      c.width = c.height = CH;
      map.fog.set(k, g = c.getContext('2d'));
      for (let ty = cy * CT; ty < (cy + 1) * CT; ty++) for (let tx = cx * CT; tx < (cx + 1) * CT; tx++) fogTile(tx, ty);
    }
    return g.canvas;
  }
  function groundChunk(s, snowy, cx, cy) {
    const k = cy * ACROSS + cx;
    let c = map.ground[snowy].get(k);
    if (!c) map.ground[snowy].set(k, c = ART.ground(s, snowy, cx, cy));
    return c;
  }
  // 화면에 걸친 조각 (pad = 둘레를 몇 겹 더)
  function overView(W, H, pad, fn) {
    for (let cy = Math.max(0, Math.floor(oy / CH) - pad); cy <= Math.min(ACROSS - 1, Math.floor((oy + H) / CH) + pad); cy++) {
      for (let cx = Math.max(0, Math.floor(ox / CH) - pad); cx <= Math.min(ACROSS - 1, Math.floor((ox + W) / CH) + pad); cx++) fn(cx, cy);
    }
  }
  function updateFog(s) {
    const dirty = new Set();
    for (let i = 0; i < M * M; i++) {
      if (s.explored[i] === map.shown[i]) continue;
      map.shown[i] = s.explored[i];
      const tx = i % M, ty = (i / M) | 0;
      for (let y = Math.max(0, ty - 1); y <= Math.min(M - 1, ty + 1); y++) {
        for (let x = Math.max(0, tx - 1); x <= Math.min(M - 1, tx + 1); x++) dirty.add(y * M + x);
      }
    }
    for (const i of dirty) fogTile(i % M, (i / M) | 0);
  }
  function build(s) {
    map = { state: s, ground: [new Map(), new Map()], fog: new Map(), shown: new Uint8Array(M * M) };
    parts = [];
    prints = [];
    ghosts = [];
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
    for (let dy = -ry; dy <= ry; dy++) {
      const half = Math.round(rx * Math.sqrt(1 - (dy * dy) / ((ry + 0.5) * (ry + 0.5))));
      ctx.fillRect(x - half, y + dy, half * 2, 1);
    }
  }
  function sprite(img, x, y, flip) {
    if (!flip) return ctx.drawImage(img, x, y);
    ctx.save();
    ctx.translate(x + img.width, y);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  }
  function scene() {
    const items = [], shadows = [];
    return {
      add(img, x, y, ax, ay, opt = {}) {
        items.push({ img, x: Math.round(x - (opt.flip ? img.width - ax : ax)), y: Math.round(y - ay), base: opt.base ?? y, ...opt });
      },
      shadow(x, y, rx, ry) { shadows.push([Math.round(x), Math.round(y), rx, ry]); },
      custom(base, fn) { items.push({ base, fn }); },
      draw() {
        ctx.fillStyle = 'rgba(10,18,26,.3)';
        for (const sh of shadows) ellipse(...sh);
        items.sort((i, j) => i.base - j.base);
        for (const it of items) {
          if (it.fn) { ctx.globalAlpha = 1; it.fn(); continue; }
          const { img, x, y } = it;
          ctx.globalAlpha = it.alpha ?? 1;
          if (it.sway) { // 나무는 윗부분만 흔들린다
            const top = Math.round(img.height * 0.57);
            ctx.drawImage(img, 0, 0, img.width, top, x + it.sway, y, img.width, top);
            ctx.drawImage(img, 0, top, img.width, img.height - top, x, y + top, img.width, img.height - top);
          } else if (it.cut) ctx.drawImage(img, 0, 0, img.width, img.height - it.cut, x, y, img.width, img.height - it.cut); // 물에 잠긴 발
          else sprite(img, x, y, it.flip);
        }
        ctx.globalAlpha = 1;
      },
    };
  }

  // ── 주인공 ──
  const wades = (s, p) => {
    const k = ((p.y / T) | 0) * M + ((p.x / T) | 0);
    return s.water[k] === RE.FORD && !s.grid.has(k);
  };
  function hero(s, q, sc, wading) {
    const p = q.player, set = ART.player[q.outfit];
    const [fx, fy] = q.face, dir = fx ? 'side' : fy > 0 ? 'down' : 'up', flip = fx < 0;
    if (q.down) { // 쓰러진 사람은 눕혀 그린다
      sc.shadow(p.x, p.y + 4, 14, 3);
      return sc.custom(p.y + 4, () => {
        ctx.save();
        ctx.translate(Math.round(p.x), Math.round(p.y));
        ctx.rotate(Math.PI / 2);
        ctx.drawImage(set.blink, -10, -11);
        ctx.restore();
      });
    }
    let img;
    if (p.walk) img = set[dir].walk[((p.walk * 8) | 0) % 4];
    else img = dir === 'down' && time % 3.7 < 0.13 ? set.blink : set[dir].idle[((time * 1.5) | 0) % 2];
    const bob = p.walk && ((p.walk * 8) | 0) % 2 ? 1 : 0;
    if (!wading) sc.shadow(p.x, p.y + 5, 7, 2);
    const y = p.y + 6 - bob + (wading ? 2 : 0), turned = dir === 'side' && flip;
    if (q.dash && !calm) ghosts.push({ img, x: p.x, y, flip: turned, life: 0.2 });
    sc.add(img, p.x, y, 10, 22, { flip: turned, base: p.y + 5, cut: wading ? 4 : 0 });

    // 손·도구 휘두르기
    let kind = null, phase = 0;
    if (q.swing > 0) {
      kind = s.tools.sword ? 'sword' : s.tools.axe ? 'axe' : 'hand';
      const k = 1 - q.swing / 0.3;
      phase = k < 0.25 ? 0 : k < 0.5 ? 1 : 2;
    } else if (q.action) {
      const ref = q.action.ref, tool = ref && RE.NODES[ref.type].tool;
      kind = q.action.kind === 'revive' || q.action.kind === 'crop' ? 'hand' : !ref ? 'hammer' : tool || 'hand';
      const k = ((q.action.total - q.action.left + 0.25) % 0.35) / 0.35;
      phase = k < 0.25 ? 2 : k < 0.75 ? 0 : 1;
    }
    if (!kind) return;
    const frames = kind === 'hand' || kind === 'hammer' ? ART.swing[kind] : ART.swing[kind][s.tools[kind]];
    const turn = dir === 'side' ? flip : dir === 'up';
    const hx = p.x + (dir === 'side' ? (turn ? -3 : 3) : dir === 'down' ? 5 : -5);
    sc.add(frames[phase], hx, p.y - 1, 18, 20, { flip: turn, base: p.y + (dir === 'up' ? 4 : 6) });
  }

  // ── 야외 ──
  function water(s, W, H) {
    ctx.fillStyle = 'rgba(205,240,255,.6)';
    for (let ty = Math.max(0, (oy / T) | 0); ty < Math.min(M, (oy + H) / T + 1); ty++) {
      for (let tx = Math.max(0, (ox / T) | 0); tx < Math.min(M, (ox + W) / T + 1); tx++) {
        if (s.water[ty * M + tx] !== RE.WATER) continue;
        const phase = (time * 0.55 + ART.rnd(tx, ty, 61)) % 1;
        if (phase > 0.45) continue;
        ctx.fillRect(tx * T + 3 + ((ART.rnd(tx, ty, 62) * 6) | 0) + ((phase * 8) | 0), ty * T + 3 + ((ART.rnd(tx, ty, 63) * 10) | 0), phase < 0.3 ? 4 : 2, 1);
      }
    }
  }

  // 이웃과 이어지는 방향 (북 1 · 동 2 · 남 4 · 서 8)
  const maskOf = (s, b, types) => {
    const link = (dx, dy) => types.has(s.grid.get((b.ty + dy) * M + b.tx + dx)?.type);
    return (link(0, -1) ? 1 : 0) | (link(1, 0) ? 2 : 0) | (link(0, 1) ? 4 : 0) | (link(-1, 0) ? 8 : 0);
  };

  function building(s, c, sc, b) {
    const { x, y } = itemPos(b);
    const mask = maskOf(s, b, LINKS);
    const flicker = ((time * 9 + b.tx) | 0);
    switch (b.type) {
      case 'fence': sc.shadow(x, y + 6, 7, 2); return sc.add(ART.rails[mask], x, y + 6, 8, 20);
      case 'wall': sc.shadow(x, y + 7, 9, 2); return sc.add(ART.wall[mask], x, y + 6, 8, 20);
      case 'gate': {
        const vertical = mask & 5 && !(mask & 10) ? 1 : 0;
        const open = people(s).some(q => !q.inside && Math.hypot(q.player.x - x, q.player.y - y) < 22) ? 1 : 0;
        return sc.add(ART.gate[vertical][open], x, y + 6, 8, 20);
      }
      case 'campfire':
        sc.shadow(x, y + 3, 11, 3);
        if (b.fuel <= 0) return sc.add(ART.embers, x, y + 5, 10, 21);
        return sc.add(ART.fire[flicker % ART.fire.length], x, y + 5, 10, 21, { alpha: b.fuel < 20 && Math.sin(time * 12) < 0 ? 0.65 : 1 });
      case 'torch': sc.shadow(x, y + 6, 4, 1); return sc.add(ART.torch[flicker % 3], x, y + 6, 5, 23);
      case 'bench': sc.shadow(x, y + 6, 11, 3); return sc.add(ART.bench, x, y + 7, 11, 19);
      case 'furnace': sc.shadow(x, y + 6, 11, 3); return sc.add(ART.furnace[flicker % 2], x, y + 7, 11, 27);
      case 'tower': sc.shadow(x, y + 6, 15, 4); return sc.add(ART.tower, x, y + 7, 15, 45);
      case 'flag': sc.shadow(x, y + 5, 6, 2); return sc.add(ART.flag[((time * 3 + b.tx) | 0) % 2], x, y + 6, 7, 27);
      case 'sapling': {
        const img = ART.sapling[b.half ? 1 : 0];
        sc.shadow(x, y + 5, 5, 1);
        return sc.add(img, x, y + 7, img.width >> 1, img.height - 1);
      }
      case 'quarry': sc.shadow(x, y + 6, 12, 3); return sc.add(ART.quarry[b.stock ? 1 : 0], x, y + 8, 12, 23);
      default:
    }
  }

  function outdoor(s, c, dt) {
    const W = canvas.width, H = canvas.height, p = s.player;
    const jolt = calm ? 0 : shake;
    const clamp = (v, max) => Math.max(0, Math.min(v, max));
    ox = Math.round(clamp(p.x - W / 2, RE.SIZE - W) + (Math.random() - 0.5) * jolt * 2);
    oy = Math.round(clamp(p.y - H / 2, RE.SIZE - H) + (Math.random() - 0.5) * jolt * 2);
    const snowy = c.storm ? 1 : 0;

    ctx.fillStyle = '#0e1122';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(-ox, -oy);
    overView(W, H, 0, (cx, cy) => ctx.drawImage(groundChunk(s, snowy, cx, cy), cx * CH, cy * CH));
    let spare = 1; // 둘레 조각은 한 프레임에 하나씩 미리 그려 걸을 때 끊기지 않게
    overView(W, H, 1, (cx, cy) => { if (spare && !map.ground[snowy].has(cy * ACROSS + cx)) { spare = 0; groundChunk(s, snowy, cx, cy); } });
    if (!snowy) water(s, W, H);
    const seen = (x, y) => x > ox - 32 && x < ox + W + 32 && y > oy - 24 && y < oy + H + 64;

    for (const b of s.builds) { // 바닥에 깔리는 것
      if (!FLAT.has(b.type)) continue;
      const q = itemPos(b);
      if (!seen(q.x, q.y)) continue;
      const img = b.type === 'road' ? ART.roads[maskOf(s, b, PATHS)] : b.type === 'farm' ? ART.farm[b.stock ? 2 : b.half ? 1 : 0] : b.type === 'bridge' ? ART.bridge : ART.spikes;
      ctx.drawImage(img, q.x - 8, q.y - (b.type === 'spikes' ? 6 : 8));
    }

    for (const q of prints) {
      ctx.fillStyle = `rgba(${q.snow ? '60,90,140' : '34,20,10'},${Math.min(1, q.life / 2) * (q.snow ? 0.5 : 0.3)})`;
      ctx.fillRect(Math.round(q.x) - 1, Math.round(q.y), 3, 2);
    }

    const sc = scene(), glints = [];
    const acting = s.action && s.action.ref;
    for (const n of s.nodes) {
      if (!seen(n.x, n.y)) continue;
      if (n.gone < 0) { // 캔 자리: 건물이 서거나 새 자원이 나면 치운다
        const k = ((n.y / T) | 0) * M + ((n.x / T) | 0);
        if (!LEFT.has(n.type) || s.grid.has(k) || s.at.get(k) !== n) continue;
      }
      const v = (n.x * 7 + n.y * 13) >> 4, foot = n.y + 6;
      const hit = acting === n ? Math.round(Math.sin(time * 50)) : 0;
      if (n.type === 'tree' || n.type === 'oldtree') {
        const old = n.type === 'oldtree';
        if (n.gone) { sc.shadow(n.x, foot - 1, 8, 2); sc.add(ART.stumps[snowy].img, n.x, foot, 8, 12); continue; }
        const o = old ? ART.oldtree[snowy] : ART.trees[v % ART.trees.length][snowy];
        const behind = p.y < n.y && p.y > n.y - (old ? 50 : 36) && Math.abs(p.x - n.x) < (old ? 20 : 14);
        const covers = s.cabin.stage >= 3 && Math.abs(n.x - s.cabin.x + 12) < 24 && n.y > s.cabin.y + 36 && n.y < s.cabin.y + 80; // 지하 해치 가림
        const sway = calm ? 0 : Math.round(Math.sin(time * (c.storm ? 6 : 1.4) + n.x * 0.07 + n.y * 0.03) * (c.storm ? 1.6 : 0.65));
        sc.shadow(n.x + 2, foot - 1, old ? 19 : 13, old ? 5 : 4);
        sc.add(o.img, n.x + hit, foot, o.ax, o.ay, { alpha: behind || covers ? 0.42 : 1, sway });
      } else if (n.type === 'rock' || n.type === 'ore') {
        const o = n.gone ? ART.rubble[snowy] : n.type === 'ore' ? ART.ore[snowy] : ART.rocks[v % ART.rocks.length][snowy];
        if (!n.gone) sc.shadow(n.x + 1, foot - 1, 11, 3);
        sc.add(o.img, n.x + hit, foot, o.ax, o.ay);
      } else if (n.type === 'bush') {
        const o = ART.bushes[v % ART.bushes.length][snowy][n.gone ? 1 : 0];
        sc.shadow(n.x + 1, foot - 1, 10, 3);
        sc.add(o.img, n.x + hit, foot, o.ax, o.ay);
      } else if (!n.gone) {
        const o = n.type === 'debris' ? ART.debris[v % ART.debris.length][snowy] : ART[n.type][snowy];
        if (n.type === 'debris') {
          sc.shadow(n.x, foot - 1, 12, 3);
          if ((time + v * 0.37) % 2.2 < 0.4) glints.push([n.x + 3, n.y - 9]);
        }
        sc.add(o.img, n.x + hit, foot, o.ax, o.ay);
      }
    }

    const r = s.cabin, b = s.bunker;
    const hidden = p.y < r.y + 4 && p.y > r.y - 24 && Math.abs(p.x - r.x - 24) < 30;
    sc.shadow(r.x + 27, r.y + 46, 30, 6);
    if (r.stage === 4) sc.add(ART.garden, r.x - 22, r.y + 46, 12, 17);
    sc.add((snowy ? ART.cabinSnow : ART.cabin)[r.stage], r.x + 24, r.y + 48, 32, 62, { alpha: hidden ? 0.55 : 1, base: r.y + 46 });
    const lid = ART.bunker[b.open ? 1 : 0][snowy];
    sc.add(lid.img, b.x + 16, b.y + 26, lid.ax, lid.ay, { base: b.y + 12 });
    if (r.stage >= 3) sc.add(ART.cellar[snowy].img, r.x - 12, r.y + 46, ART.cellar[snowy].ax, ART.cellar[snowy].ay, { base: r.y + 30 });

    for (const q of s.builds) {
      const at = itemPos(q);
      if (!seen(at.x, at.y)) continue;
      building(s, c, sc, q);
      if (q.type === 'campfire' && q.fuel > 0 && Math.random() < dt * 7) {
        spark(at.x + (Math.random() - 0.5) * 6, at.y - 8, Math.random() < 0.5 ? '#ffd25e' : '#ef7d35',
          (Math.random() - 0.5) * 10, -20 - Math.random() * 16, 0.8 + Math.random() * 0.6, -6, 1);
      }
    }
    for (const m of s.mobs) {
      const k = ART.mobs[m.type];
      sc.shadow(m.x, m.y + 5, k.shadow, 3);
      const lift = m.type === 'boss' ? Math.round(Math.sin(time * 2.5) * 2) - 2 : 0;
      const frame = k.frames[((m.walk * 6) | 0) % 2];
      sc.add(flashes.get(m.id) > 0 ? whiteOf(frame) : frame, m.x, m.y + 6 + lift, k.ax, k.ay, { flip: m.flip, base: m.y + 6 });
    }
    const drop = s.crate;
    if (drop) { // 보급 상자 (낙하 중에는 낙하산)
      const h = Math.max(0, drop.fall / RE.DROP_FALL), x = Math.round(drop.x + Math.sin(time * 2.2) * 7 * h), y = Math.round(drop.y - h * 150);
      sc.shadow(drop.x, drop.y + 5, Math.round(9 - h * 5), 2);
      sc.custom(h > 0 ? RE.SIZE + 100 : drop.y + 6, () => {
        if (h > 0) {
          for (let dy = -10; dy <= 0; dy++) {
            const half = Math.round(15 * Math.sqrt(1 - (dy / 11) ** 2));
            for (let dx = -half; dx < half; dx++) {
              ctx.fillStyle = dy === 0 || dx === -half || dx === half - 1 ? '#1b1318' : Math.floor((dx + 15) / 6) % 2 ? '#f3edda' : '#d8343f';
              ctx.fillRect(x + dx, y - 26 + dy, 1, 1);
            }
          }
          ctx.fillStyle = 'rgba(27,19,24,.8)';
          for (let i = 0; i <= 14; i++) {
            ctx.fillRect(Math.round(x - 14 + (i * 8) / 14), y - 26 + i, 1, 1);
            ctx.fillRect(Math.round(x + 13 - (i * 8) / 14), y - 26 + i, 1, 1);
          }
        }
        ctx.drawImage(ART.crate, x - 8, y - 9);
        if (!h && Math.sin(time * 6) > 0) { ctx.fillStyle = '#fff3b0'; ctx.fillRect(x - 1, y - 11, 2, 2); }
      });
    }
    const out = people(s).filter(q => !q.inside);
    for (const q of out) hero(s, q, sc, wades(s, q.player));
    for (const g of ghosts) sc.add(g.img, g.x, g.y, 10, 22, { flip: g.flip, alpha: g.life * 2.2, base: g.y - 2 });
    sc.draw();

    for (const { player: w } of out) {
      if (!wades(s, w)) continue;
      ctx.fillStyle = 'rgba(215,245,255,.75)';
      const ring = ((time * 3) | 0) % 3;
      ctx.fillRect(w.x - 9 - ring, w.y + 3, 4, 1);
      ctx.fillRect(w.x + 5 + ring, w.y + 3, 4, 1);
    }
    if (s.fishing) line(s);
    for (const q of s.shots) { // 감시탑 화살
      const k = 1 - q.t / 0.15;
      for (let i = 0; i < 6; i++) {
        const j = Math.max(0, k - i * 0.05);
        ctx.fillStyle = i ? '#cda264' : '#f3edda';
        ctx.fillRect(Math.round(q.x + (q.tx - q.x) * j), Math.round(q.y + (q.ty - q.y) * j), 2, 2);
      }
    }

    ctx.fillStyle = '#fff3b0';
    for (const [x, y] of glints) { ctx.fillRect(x - 2, y, 5, 1); ctx.fillRect(x, y - 2, 1, 5); }

    if (drop && drop.fall <= 0) { // 멀리서도 보이는 붉은 신호 연기
      for (let i = 0; i < 9; i++) {
        const k = (time * 0.3 + i / 9) % 1;
        ctx.fillStyle = `rgba(232,70,84,${0.6 * (1 - k)})`;
        ellipse(Math.round(drop.x + 5 + k * 12 + Math.sin(k * 7 + i) * 3), Math.round(drop.y - 12 - k * 70), 2 + ((k * 5) | 0), 2 + ((k * 4) | 0));
      }
    }
    if (r.stage === 4) { // 굴뚝 연기
      for (let i = 0; i < 5; i++) {
        const k = (time * 0.35 + i / 5) % 1;
        ctx.fillStyle = `rgba(205,215,228,${0.55 * (1 - k)})`;
        ellipse(Math.round(r.x + 39 + k * 14 + Math.sin(k * 6 + i) * 2), Math.round(r.y - 14 - k * 30), 2 + ((k * 4) | 0), 2 + ((k * 3) | 0));
      }
    }
    particles(dt);
    overView(W, H, 0, (cx, cy) => ctx.drawImage(fogChunk(cx, cy), cx * CH, cy * CH));
    ctx.restore();
  }

  function line(s) {
    const p = s.player, f = s.fishing, [fx, fy] = s.face;
    const hand = { x: p.x + (fx || 0.5) * 5, y: p.y - 1 };
    const tip = { x: p.x + fx * 14 + (fx ? 0 : 7), y: p.y - 13 + (fy > 0 ? 8 : 0) };
    const bite = f.phase === 'bite';
    const end = { x: f.tx * T + 8, y: f.ty * T + 8 + (bite ? 2 : Math.sin(time * 3)) };
    const dots = (a, b, color, sag) => {
      ctx.fillStyle = color;
      const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y));
      for (let i = 0; i <= n; i++) {
        const k = i / n;
        ctx.fillRect(Math.round(a.x + (b.x - a.x) * k), Math.round(a.y + (b.y - a.y) * k + Math.sin(k * Math.PI) * sag), 1, 1);
      }
    };
    dots(hand, tip, s.tools.rod > 1 ? '#b4bdcf' : '#cda264', 0);
    dots(tip, end, 'rgba(240,248,255,.8)', 5);
    ctx.fillStyle = '#e0404f';
    ctx.fillRect(Math.round(end.x) - 1, Math.round(end.y) - (bite ? 0 : 2), 3, 2);
    ctx.fillStyle = '#f3edda';
    if (!bite) ctx.fillRect(Math.round(end.x) - 1, Math.round(end.y), 3, 1);
    else { ctx.fillRect(Math.round(end.x) - 5, Math.round(end.y) + 1, 3, 1); ctx.fillRect(Math.round(end.x) + 3, Math.round(end.y) + 1, 3, 1); }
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

  function indoor(s, c, dt) {
    const W = canvas.width, H = canvas.height, p = s.player, home = s[s.inside];
    const [w, h] = RE.roomSize(s);
    const tier = s.inside === 'cabin' ? home.stage : 0;
    const room = ART.room(w, h, home.floor, home.wallc, tier);
    const top = Math.min(H * 0.25, ($('goal').getBoundingClientRect().bottom + 6) / scale), low = Math.min(H * 0.4, ($('bottom').offsetHeight + 12) / scale);
    ox = Math.round(frameAxis(p.x, -8, room.width - 8, 0, W));
    oy = Math.round(frameAxis(p.y, -32, room.height - 32, top, H - low));
    ctx.fillStyle = '#07060c';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(-ox, -oy);
    ctx.drawImage(room, -8, -32);

    for (const x of [18 + 3, room.width - 54 + 3]) { // 창밖 (창틀 안쪽)
      const gx = x, gy = -22;
      ctx.fillStyle = c.storm ? '#56688a' : c.dark > 0.6 ? '#1d2a55' : c.dark > 0.05 ? '#f2a65a' : '#9fd0f0';
      ctx.fillRect(gx, gy, 14, 12);
      ctx.fillStyle = '#f3edda';
      if (c.storm || c.rain) {
        for (let i = 0; i < 6; i++) ctx.fillRect(gx + (((ART.rnd(i, x, 71) * 14 + time * (c.storm ? 30 : 4)) % 14) | 0), gy + (((ART.rnd(i, x, 72) * 12 + time * (c.storm ? 14 : 30)) % 12) | 0), 1, c.storm ? 1 : 3);
      } else if (c.dark > 0.6) {
        for (let i = 0; i < 3; i++) ctx.fillRect(gx + ((ART.rnd(i, x, 73) * 13) | 0), gy + ((ART.rnd(i, x, 74) * 11) | 0), 1, 1);
      } else ctx.fillRect(gx + 3, gy + 3, 6, 2);
      ctx.fillStyle = '#1b1318';
      ctx.fillRect(gx + 6, gy, 2, 12);
    }

    const sc = scene();
    const flicker = (time * 8) | 0;
    if (tier === 4) { // 벽난로 불
      const m = w * 8;
      for (let i = 0; i < 6; i++) {
        const tall = 4 + ((ART.rnd(i, flicker, 61) * 6) | 0);
        ctx.fillStyle = i % 2 ? '#ef7d35' : '#ffd25e';
        ctx.fillRect(m - 6 + i * 2, -2 - tall, 2, tall);
      }
      ctx.fillStyle = '#fff3b0';
      ctx.fillRect(m - 3, -4, 6, 2);
      glow(m, -4, 34 + (flicker % 2) * 3, 'rgba(255,150,60,0.28)');
    }
    if (tier === 2 && (c.rain || c.storm)) { // 새는 지붕에서 떨어지는 물
      ctx.fillStyle = '#9fd0f0';
      ART.drips(w, h).forEach(([x, y], i) => {
        for (let k = 0; k < 2; k++) {
          const t = (time * (c.storm ? 1.6 : 1) + i * 0.37 + k * 0.5) % 1;
          ctx.fillRect(x, Math.round(-24 + (y + 24) * t * t), 1, 3);
        }
      });
    }
    for (const i of home.items) {
      const q = itemPos(i);
      if (i.type === 'rug') { ctx.drawImage(ART.build.rug, q.x - 8, q.y - 8); continue; }
      const img = i.type === 'furnace' ? ART.furnace[flicker % 2] : i.type === 'tank' ? ART.tank[((time * 1.2) | 0) % 2] : ART.build[i.type];
      sc.shadow(q.x, q.y + 6, Math.min(10, img.width >> 1), 2);
      sc.add(img, q.x, q.y + 8, img.width >> 1, img.height - 1);
    }
    for (const q of people(s)) if (q.inside === s.inside) hero(s, q, sc, false);
    sc.draw();
    particles(dt);
    ctx.restore();
  }

  // ── 빛과 어둠: 낮은 해상도에서 단계별 점묘 ──
  function glow(x, y, radius, color) {
    const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function darken(lights, base) {
    const W = canvas.width, H = canvas.height;
    if (base <= 0.01) return;
    if (!shadeImg) { shadeImg = sctx.createImageData(W, H); lit = new Float32Array(W * H); }
    lit.fill(0);
    for (const l of lights) {
      const cx = l.x - ox, cy = l.y - oy;
      for (let y = Math.max(0, (cy - l.r) | 0); y < Math.min(H, cy + l.r); y++) {
        for (let x = Math.max(0, (cx - l.r) | 0); x < Math.min(W, cx + l.r); x++) {
          const d = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy)) / l.r;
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
    ctx.drawImage(shade, 0, 0);
  }

  function lighting(s, c) {
    const W = canvas.width, H = canvas.height, p = s.player;
    const warm = [];
    const light = (q, dy, r, k = 1) => warm.push({ x: q.x, y: q.y + dy, r: r + Math.sin(time * 9 + q.x) * 2, k });
    const friend = s.mate && s.mate.inside === s.inside ? s.mate.player : null;
    if (s.inside) {
      for (const i of s[s.inside].items) {
        if (i.type === 'lamp') light(itemPos(i), -8, 56);
        if (i.type === 'stove' || i.type === 'furnace') light(itemPos(i), 0, 50, 0.9);
      }
      darken([{ x: p.x, y: p.y - 4, r: 70, k: 0.8 }, ...(friend ? [{ x: friend.x, y: friend.y - 4, r: 60, k: 0.8 }] : []), ...warm], c.dark * 0.6);
    } else {
      for (const b of s.builds) {
        if (b.type === 'campfire' && b.fuel > 0) light(itemPos(b), -4, 58);
        else if (b.type === 'torch') light(itemPos(b), -10, 46, 0.95);
        else if (b.type === 'furnace') light(itemPos(b), 0, 32, 0.8);
        else if (b.type === 'tower') light(itemPos(b), -24, 48, 0.8);
      }
      if (s.cabin.stage >= 3) warm.push({ x: s.cabin.x + 24, y: s.cabin.y + 34, r: 56, k: 0.95 });
      if (s.bunker.open) warm.push({ x: s.bunker.x + 16, y: s.bunker.y + 20, r: 42, k: 0.9 });
      if (s.crate) warm.push({ x: s.crate.x, y: s.crate.y - 6, r: 30, k: 0.85 });
      darken([{ x: p.x, y: p.y - 4, r: RE.vision(c) * 1.3, k: 1 }, ...(friend ? [{ x: friend.x, y: friend.y - 4, r: RE.vision(c), k: 0.95 }] : []), ...warm], c.dark * 0.92);
      if (c.dark > 0 && c.dark < 0.8) { // 노을·새벽빛
        ctx.fillStyle = `rgba(255,105,45,${0.2 * Math.sin((Math.PI * c.dark) / 0.8)})`;
        ctx.fillRect(0, 0, W, H);
      }
    }

    ctx.globalCompositeOperation = 'lighter';
    const strength = (0.07 + c.dark * 0.17) * (c.storm && !s.inside ? 0.45 : 1);
    for (const l of warm) glow(l.x - ox, l.y - oy, l.r, `rgba(255,135,40,${strength})`);
    ctx.globalCompositeOperation = 'source-over';

    if (!s.inside && c.night) { // 어둠 속에서 빛나는 눈
      for (const m of s.mobs) {
        const k = ART.mobs[m.type], img = k.frames[0];
        const left = Math.round(m.x - (m.flip ? img.width - k.ax : k.ax) - ox);
        const up = Math.round(m.y + 6 - k.ay - oy);
        ctx.fillStyle = k.eye;
        for (const [ex, ey] of k.eyes) ctx.fillRect(left + (m.flip ? img.width - ex - 2 : ex), up + ey, 2, 1);
      }
    }
  }

  // ── 날씨와 떠다니는 것 ──
  function ambient(s, c) {
    const W = canvas.width, H = canvas.height;
    const wrap = (v, n) => ((v % n) + n) % n;
    if (!s.inside) {
      if (c.storm) {
        ctx.fillStyle = 'rgba(185,205,240,.1)';
        ctx.fillRect(0, 0, W, H);
        [[110, 70, 1, 0.5], [70, 125, 1, 0.8], [34, 200, 2, 1]].forEach(([count, speed, size, alpha], layer) => {
          ctx.fillStyle = `rgba(240,248,255,${alpha})`;
          for (let i = 0; i < count; i++) {
            const x = wrap(ART.rnd(i, layer, 90) * W * 3 + time * speed * 1.7 - ox * (0.4 + layer * 0.3), W);
            const y = wrap(ART.rnd(i, layer, 91) * H * 3 + time * speed * 0.55 + Math.sin(time * 3 + i) * 3 - oy * (0.4 + layer * 0.3), H);
            ctx.fillRect(x | 0, y | 0, size, size);
          }
        });
        ctx.fillStyle = 'rgba(230,240,255,.22)'; // 돌풍
        for (let i = 0; i < 12; i++) {
          ctx.fillRect(wrap(ART.rnd(i, 1, 92) * W * 2 + time * 330, W + 40) - 40 | 0, wrap(ART.rnd(i, 2, 92) * H + time * 40, H) | 0, 14, 1);
        }
      } else if (c.rain) {
        ctx.fillStyle = 'rgba(165,200,255,.55)';
        for (let i = 0; i < 90; i++) {
          const x = wrap(ART.rnd(i, 1, 93) * W * 2 + time * 60 - ox, W) | 0, y = wrap(ART.rnd(i, 2, 93) * H * 2 + time * 290 - oy, H) | 0;
          ctx.fillRect(x, y, 1, 3);
          ctx.fillRect(x + 1, y + 3, 1, 3);
        }
        for (let i = 0; i < 16; i++) { // 빗방울 튀김
          const k = (time * 7 + i * 0.37) | 0;
          ctx.fillRect((ART.rnd(i, k, 94) * W) | 0, (ART.rnd(i, k, 95) * H) | 0, 3, 1);
        }
      } else if (c.dark > 0.55) { // 반딧불이
        for (let i = 0; i < 16; i++) {
          if (Math.sin(time * 2.2 + i * 1.9) < -0.1) continue;
          const x = wrap(ART.rnd(i, 1, 96) * W * 2 + Math.sin(time * 0.6 + i) * 14 - ox, W) | 0;
          const y = wrap(ART.rnd(i, 2, 96) * H * 2 + Math.cos(time * 0.5 + i * 2) * 10 - oy, H) | 0;
          ctx.fillStyle = 'rgba(215,255,130,.22)';
          ctx.fillRect(x - 1, y - 1, 3, 3);
          ctx.fillStyle = '#e9ff9d';
          ctx.fillRect(x, y, 1, 1);
        }
      } else { // 흩날리는 잎
        for (let i = 0; i < 9; i++) {
          const x = wrap(ART.rnd(i, 1, 97) * W * 2 + time * (9 + (i % 4) * 3) - ox, W) | 0;
          const y = wrap(ART.rnd(i, 2, 97) * H * 2 + time * (5 + (i % 3) * 2) + Math.sin(time * 2 + i) * 5 - oy, H) | 0;
          const turn = Math.sin(time * 5 + i) > 0;
          ctx.fillStyle = i % 3 ? '#c8923f' : '#a6d668';
          ctx.fillRect(x, y, turn ? 2 : 1, turn ? 1 : 2);
        }
      }
    }
    const vignette = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.56);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(8,6,18,.42)');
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
  // 건설 대상 칸: 마우스가 있으면 그 칸, 없으면 바라보는 앞 칸
  function aim(s) {
    const at = hover
      ? { x: hover.x / scale + ox, y: hover.y / scale + oy }
      : { x: s.player.x + s.face[0] * T, y: s.player.y + s.face[1] * T };
    return { tx: Math.floor(at.x / T), ty: Math.floor(at.y / T) };
  }

  function ghost(s) {
    const { tx, ty } = aim(s), x = tx * T - ox, y = ty * T - oy;
    const bad = UI.mode.remove || RE.placeCheck(s, UI.mode.type, tx, ty);
    if (!UI.mode.remove) {
      const img = ART.build[UI.mode.type];
      ctx.globalAlpha = 0.65;
      ctx.drawImage(img, x + 8 - (img.width >> 1), y + (img.height > 16 ? 15 - img.height : 0));
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = bad ? '#ff6470' : '#b6f27a';
    for (const [dx, dy, w, h] of [[0, 0, 5, 1], [0, 0, 1, 5], [11, 0, 5, 1], [15, 0, 1, 5], [0, 15, 5, 1], [0, 11, 1, 5], [11, 15, 5, 1], [15, 11, 1, 5]]) ctx.fillRect(x + dx, y + dy, w, h);
  }

  const bar = (x, y, w, k, color) => {
    ctx.fillStyle = '#1b1318';
    ctx.fillRect(x - 1, y - 1, w + 2, 4);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, Math.max(0, Math.round(w * k)), 2);
  };

  function targetPoint(s, tg) {
    switch (tg.kind) {
      case 'node': return [tg.ref.x, tg.ref.y - (tg.ref.type === 'oldtree' ? 52 : tg.ref.type === 'tree' ? 38 : 14)];
      case 'mob': return [tg.ref.x, tg.ref.y - ART.mobs[tg.ref.type].top];
      case 'enter': { const d = RE.doorOut(s, tg.where); return [d.x, d.y - 22]; }
      case 'exit': { const d = RE.doorIn(s); return [d.x, d.y - 24]; }
      case 'station': case 'bed': case 'fuel': { const q = itemPos(tg.ref); return [q.x, q.y - 26]; }
      case 'cast': case 'drink': return [tg.tx * T + 8, tg.ty * T - 4];
      case 'tap': case 'hearth': return [RE.fixtureX(s, tg.kind === 'hearth' ? 'hearth' : RE.fixtures(s)[0]), -16];
      case 'crate': return [tg.ref.x, tg.ref.y - 22];
      case 'crop': { const q = itemPos(tg.ref); return [q.x, q.y - (tg.ref.type === 'quarry' ? 30 : 14)]; }
      case 'revive': return s.mate && [s.mate.player.x, s.mate.player.y - 19];
      case 'site': return [s[tg.where].x + s[tg.where].w / 2, s[tg.where].y - (tg.where === 'cabin' ? 16 : 8)];
      default: return null;
    }
  }

  const heart = (x, y, color) => {
    ctx.fillStyle = color;
    ['.#.#.', '#####', '#####', '.###.', '..#..'].forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '#') ctx.fillRect(x - 2 + i, y + j, 1, 1); }));
  };
  const progress = (p, a) => { // 작업 진행 막대
    const x = Math.round(p.x - ox) - 12, y = Math.round(p.y - oy) - 22;
    ctx.fillStyle = '#1b1318';
    ctx.fillRect(x, y, 24, 5);
    ctx.fillRect(x + 1, y - 1, 22, 7);
    const fill = Math.round(22 * (1 - a.left / a.total));
    ctx.fillStyle = a.kind === 'revive' ? '#ff8fb0' : '#ef7d35';
    ctx.fillRect(x + 1, y + 1, fill, 3);
    ctx.fillStyle = a.kind === 'revive' ? '#ffd0dc' : '#ffd25e';
    ctx.fillRect(x + 1, y + 1, fill, 1);
  };
  function mateMarks(s) {
    const m = s.mate;
    if (!m || m.inside !== s.inside) return;
    const p = m.player, x = Math.round(p.x - ox), y = Math.round(p.y - oy);
    if (m.down) { // 구조 신호와 남은 시간
      const lift = Math.round(Math.sin(time * 8) * 2);
      ctx.fillStyle = '#1b1318';
      ctx.fillRect(x - 3, y - 25 + lift, 7, 15);
      ctx.fillStyle = '#ff6470';
      ctx.fillRect(x - 1, y - 23 + lift, 3, 7);
      ctx.fillRect(x - 1, y - 14 + lift, 3, 2);
      bar(x - 10, y + 12, 20, Math.max(0, m.down) / 45, '#ff6470');
    } else {
      ctx.fillStyle = '#1b1318';
      ctx.fillRect(x - 4, y - 24, 9, 3);
      for (let i = 0; i < 3; i++) ctx.fillRect(x - 3 + i, y - 21 + i, 7 - i * 2, 1);
      ctx.fillStyle = '#8fd8ff';
      for (let i = 0; i < 3; i++) ctx.fillRect(x - 3 + i, y - 23 + i, 7 - i * 2, 1);
      if (m.hp < RE.maxHp(s)) bar(x - 8, y + 10, 16, m.hp / RE.maxHp(s), '#ff6470');
      if (m.action) progress(p, m.action);
      const near = Math.hypot(p.x - s.player.x, p.y - s.player.y) < 28;
      if (near && !s.down) { // 온기
        const k = (time * 0.9) % 1;
        ctx.globalAlpha = 1 - k;
        heart(Math.round((p.x + s.player.x) / 2 - ox), Math.round((p.y + s.player.y) / 2 - oy - 15 - k * 10), '#ff8fb0');
        ctx.globalAlpha = 1;
      }
    }
  }

  function markers(s) {
    const W = canvas.width, H = canvas.height, p = s.player;
    if (!s.inside) {
      for (const m of s.mobs) {
        if (m.hp < m.max) bar(Math.round(m.x - ox) - 8, Math.round(m.y - oy) - ART.mobs[m.type].top + 4, 16, m.hp / m.max, '#ff6470');
      }
      for (const b of s.builds) {
        const max = RE.BUILDS[b.type].hp;
        if (b.hp < max - 0.5) { const q = itemPos(b); bar(Math.round(q.x - ox) - 7, Math.round(q.y - oy) - 16, 14, b.hp / max, '#ffd25e'); }
      }
      const r = s.cabin, max = RE.HOUSE_HP[r.stage];
      if (r.stage >= 2 && r.hp < max) bar(Math.round(r.x - ox) + 8, Math.round(r.y - oy) - 20, 32, r.hp / max, '#ffd25e');
    }
    if (s.dodgeCd > 0) bar(Math.round(p.x - ox) - 6, Math.round(p.y - oy) + 10, 12, 1 - s.dodgeCd / RE.DODGE.cool, '#8fd8ff'); // 회피 대기
    if (UI.mode.build) ghost(s);
    const tg = !UI.mode.build && !s.over && !s.action && RE.nearby(s);
    const at = tg && targetPoint(s, tg);
    if (at) {
      const x = Math.round(at[0] - ox), y = Math.round(at[1] - oy + Math.sin(time * 6) * 1.5);
      ctx.fillStyle = '#1b1318';
      ctx.fillRect(x - 5, y - 5, 11, 3);
      for (let i = 0; i < 5; i++) ctx.fillRect(x - 4 + i, y - 2 + i, 9 - i * 2, 1);
      ctx.fillStyle = '#ffd25e';
      for (let i = 0; i < 4; i++) ctx.fillRect(x - 3 + i, y - 3 + i, 7 - i * 2, 1);
    }
    if (s.fishing && s.fishing.phase === 'bite') { // 입질 말풍선
      const x = Math.round(p.x - ox), y = Math.round(p.y - oy) - 28;
      ctx.fillStyle = '#1b1318';
      ctx.fillRect(x - 5, y - 2, 11, 15);
      ctx.fillStyle = '#f3edda';
      ctx.fillRect(x - 4, y - 1, 9, 13);
      ctx.fillStyle = '#e0404f';
      ctx.fillRect(x - 1, y + 1, 3, 6);
      ctx.fillRect(x - 1, y + 8, 3, 2);
    }
    if (s.action) progress(p, s.action);
    mateMarks(s);
    const call = s.ping && s.ping.inside === s.inside ? s.ping : null;
    if (call) { // 동료가 가리킨 곳
      const k = (time * 1.6) % 1, r = Math.round(5 + k * 9), x = Math.round(call.x - ox), y = Math.round(call.y - oy);
      ctx.fillStyle = call.by === (s.me || 0) ? '#8fd8ff' : '#ffd25e';
      for (let i = 0; i < 24; i++) ctx.fillRect(x + Math.round(Math.cos((i / 24) * 6.283) * r), y + Math.round((Math.sin((i / 24) * 6.283) * r) / 2), 2, 1);
      heart(x, y - 28 + Math.round(Math.sin(time * 8) * 2), '#ffd25e');
    }
    if (s.inside) return;
    const spots = [['cabin', ART.house], ['bunker', ART.hatch]].filter(([k]) => s.known[k]).map(([k, icon]) => [s[k], icon]);
    if (s.crate) spots.push([{ x: s.crate.x, y: s.crate.y, w: 0, h: 0 }, ART.crate]);
    if (s.mate) spots.push([{ ...spot(s.mate), w: 0, h: 0 }, ART.player[s.mate.outfit].down.idle[0], '#8fd8ff']);
    for (const [r, icon, tint] of spots) {
      const dx = r.x + r.w / 2 - ox - W / 2, dy = r.y + r.h / 2 - oy - H / 2;
      if (Math.abs(dx) < W / 2 && Math.abs(dy) < H / 2) continue;
      const d = Math.hypot(dx, dy), reach = Math.min((W * 0.43) / Math.abs(dx), (H * 0.27) / Math.abs(dy)); // 가장자리 쪽, HUD 안쪽
      const x = Math.round(W / 2 + dx * reach), y = Math.round(H / 2 + dy * reach);
      if (icon.height > 16) ctx.drawImage(icon, 2, 0, 16, 14, x - 8, y - 7, 16, 14); // 사람은 얼굴만
      else ctx.drawImage(icon, x - 8, y - 8);
      ctx.fillStyle = tint || '#ffd25e';
      ctx.fillRect(Math.round(x + (dx / d) * 11) - 1, Math.round(y + (dy / d) * 11) - 1, 3, 3);
    }
  }

  function render(s, dt, playing, female) {
    time += dt;
    shake = Math.max(0, shake - dt * 12);
    flash = Math.max(0, flash - dt);
    fade = Math.max(0, fade - dt * 1.6);
    freeze -= dt;
    if ((bannerLeft -= dt) <= 0) $('banner').classList.remove('on');
    if (!map || map.state !== s) build(s);
    consume(s);
    for (const [id, t] of flashes) if (t - dt <= 0) flashes.delete(id); else flashes.set(id, t - dt);
    prints = prints.filter(q => (q.life -= dt) > 0);
    ghosts = ghosts.filter(g => (g.life -= dt) > 0);
    if ((toastLeft -= dt) <= 0) $('toast').classList.remove('on');
    const c = RE.clock(s.t);
    updateFog(s);
    const p = s.player;
    if (p.walk && !s.inside && !s.dash && (stepAt -= dt) <= 0 && s.water[((p.y / T) | 0) * M + ((p.x / T) | 0)] !== RE.FORD) {
      stepAt = 0.2;
      stepSide = -stepSide;
      prints.push({ x: p.x + (s.face[0] ? 0 : stepSide * 3), y: p.y + 4 + (s.face[0] ? stepSide : 0), life: 5, snow: c.storm });
    }
    if (s.inside) indoor(s, c, dt);
    else outdoor(s, c, dt);
    lighting(s, c);
    ambient(s, c);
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
    render, aim, banner,
    toWorld: (x, y) => ({ x: x / scale + ox, y: y / scale + oy }),
    point(x, y) { hover = x === null ? null : { x, y }; },
    frozen: () => freeze > 0,
    reset() {
      parts = [];
      prints = [];
      ghosts = [];
      shake = flash = fade = toastLeft = freeze = bannerLeft = 0;
      hover = null;
      $('toast').classList.remove('on');
      $('banner').classList.remove('on');
    },
  };
})();

'use strict';
// CC0 팩(assets/cc0)의 그림으로 코드 그림을 덮는다. 시트는 Night Forest 색표에 맞춰 뽑아 두었다.
// 울타리·담·집처럼 방향이 있는 것은 팩 타일을 등각 면에 붙이고, 물건은 팩 그림을 그대로 세운다.
// 자전거·오토바이·굴착기는 어느 팩에도 없어 코드 그림 그대로다. pack.js 가 부른다.
const SKIN = async ({ load, canvas, mob }) => {
  const DIR = 'assets/cc0/';
  const meta = await (await fetch(DIR + 'atlas.json')).json();
  const sheet = await load('atlas.png', DIR);
  const N = meta.tileSize, cut = new Map();
  const T = name => {
    let t = cut.get(name);
    if (!t) {
      const i = meta.names.indexOf(name);
      if (i < 0) throw new Error('팩에 없는 타일: ' + name);
      cut.set(name, t = canvas(N, N, g => g.drawImage(sheet, -(i % meta.cols) * N, -((i / meta.cols) | 0) * N)));
    }
    return t;
  };
  const tile = t => (typeof t === 'string' ? T(t) : t);
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const hex = (r, g, b) => '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
  const data = c => c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  const recolor = (src, to) => canvas(src.width, src.height, g => {
    g.drawImage(src, 0, 0);
    const d = g.getImageData(0, 0, src.width, src.height), p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      const c = p[i + 3] && to(p[i], p[i + 1], p[i + 2]);
      if (c) p.set(rgb(c), i);
    }
    g.putImageData(d, 0, 0);
  });
  const ramp = (src, match, colors) => recolor(src, (r, g, b) => {
    const light = (r + g + b) / 3;
    return match(r, g, b) && colors[light < 130 ? 0 : light < 180 ? 1 : 2];
  });
  const metal = (r, g, b) => b - r >= 16 && g >= r && r + g + b > 260; // 푸른 회색 = 쇠
  const METALS = [null, ['#6e4830', '#968c7c', '#d6c8aa'], null, ['#426a72', '#50e0ec', '#dcfffa']];
  const tiered = (name, tier) => (METALS[tier] ? ramp(T(name), metal, METALS[tier]) : T(name));

  // 아래 가운데를 (cx, by) 에 두고 s배로
  const stamp = (g, t, cx, by, s = 4) => {
    const src = tile(t), w = src.width * s, h = src.height * s;
    g.drawImage(src, Math.round(cx - w / 2), Math.round(by - h), w, h);
  };
  const big = (t, s = 4) => canvas(N * s, N * s, g => stamp(g, t, N * s / 2, N * s, s));
  const obj = (w, h, ax, ay, draw) => ({ img: canvas(w, h, draw), ax, ay });
  const iso = (ax, ay) => (u, v, z = 0) => [ax + (u - v) * 2, ay + u + v - z]; // world.js 와 같은 좌표
  const art = (w, h, ax, ay, draw) => canvas(w, h, g => draw(g, iso(ax, ay)));

  // ── 등각 면: p0 → p1 이 타일 가로, p0 → p2 가 세로 ──
  const FLAT = Math.sqrt(5); // 바닥에서는 타일 한 점이 좌표 한 칸
  function para(g, t, p0, p1, p2, { shade = 0, edge = true, texel = 2, fit = false } = {}) {
    const [x, y] = p0, ux = p1[0] - x, uy = p1[1] - y, vx = p2[0] - x, vy = p2[1] - y;
    const w = fit ? N : Math.hypot(ux, uy) / texel, h = fit ? N : Math.hypot(vx, vy) / texel;
    g.save();
    g.transform(ux / w, uy / w, vx / h, vy / h, x, y);
    g.fillStyle = g.createPattern(tile(t), 'repeat');
    g.fillRect(0, 0, w, h);
    if (shade) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(24,18,32,${shade})`; g.fillRect(0, 0, w, h); }
    g.restore();
    if (edge) outline(g, [p0, p1, [p1[0] + vx, p1[1] + vy], p2]);
  }
  function outline(g, pts) {
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)));
    g.closePath();
    g.strokeStyle = '#202636';
    g.lineWidth = 1.5;
    g.stroke();
  }
  function tri(g, t, a, b, apex, opt) {
    g.save();
    g.beginPath();
    g.moveTo(...a); g.lineTo(...b); g.lineTo(...apex); g.closePath();
    g.clip();
    para(g, t, a, b, apex, { ...opt, edge: false });
    g.restore();
    outline(g, [a, b, apex]);
  }
  const flat = (g, p, u0, v0, u1, v1, t, z = 0, opt = {}) =>
    para(g, t, p(u0, v0, z), p(u1, v0, z), p(u0, v1, z), { texel: FLAT, ...opt });
  function box(g, p, u0, v0, u1, v1, z0, z1, side, top = side) {
    para(g, side, p(u0, v1, z1), p(u1, v1, z1), p(u0, v1, z0));
    para(g, side, p(u1, v1, z1), p(u1, v0, z1), p(u1, v1, z0), { shade: 0.3 });
    flat(g, p, u0, v0, u1, v1, top, z1);
  }

  // ── 자연물 ──
  const twice = v => [v, v]; // [보통, 눈] — 눈 덮인 그림은 팩에 없다
  const prop = (w, h, draw) => obj(w, h, w / 2, h - 4, draw);
  ART.ore = twice(prop(72, 64, g => { stamp(g, 'ore', 36, 64); stamp(g, 'iron', 46, 64, 2); }));
  ART.branch = twice(prop(48, 48, g => stamp(g, 'branch1', 24, 48, 3)));
  ART.pebble = twice(prop(48, 48, g => stamp(g, 'pebble', 24, 48, 3)));
  ART.reed = twice(prop(64, 64, g => stamp(g, 'reed0', 32, 64)));
  ART.debris = [['crate', 'barrel', 'pebble'], ['cart0', 'pebble', 'crate']].map(([a, b, c]) =>
    twice(prop(96, 64, g => { stamp(g, c, 68, 52, 3); stamp(g, a, 36, 60, 3); stamp(g, b, 60, 66, 3); })));
  const bush = big('bush');
  ART.bushes = Object.fromEntries([['berry', null], ['grape', '#764ab2'], ['ember', '#ffd45c']].map(([kind, color]) => {
    const full = { img: big(color ? recolor(T('fruitbush'), (r, g) => r > g + 70 && color) : T('fruitbush')), ax: 32, ay: 60 };
    return [kind, twice([full, { img: bush, ax: 32, ay: 60 }])];
  }));

  // ── 건물 ──
  const DIRS = [[0, -8, 1], [-8, 0, 8], [8, 0, 2], [0, 8, 4]]; // 북·서는 뒤, 동·남은 앞
  const beam = (g, p, u, v, r, z0, z1, t) =>
    box(g, p, Math.min(0, u) - (u ? 0 : r), Math.min(0, v) - (v ? 0 : r), Math.max(0, u) + (u ? 0 : r), Math.max(0, v) + (v ? 0 : r), z0, z1, t);
  const joined = (ay, post, arm) => Array.from({ length: 16 }, (_, mask) => art(84, 72, 42, ay, (g, p) => {
    const arms = d => { if (mask & d[2]) arm(g, p, d[0], d[1]); };
    DIRS.slice(0, 2).forEach(arms);
    post(g, p);
    DIRS.slice(2).forEach(arms);
  }));
  ART.rails = joined(48, (g, p) => box(g, p, -2, -2, 2, 2, 0, 26, 'planks'),
    (g, p, u, v) => { beam(g, p, u, v, 1, 8, 12, 'planks'); beam(g, p, u, v, 1, 18, 22, 'planks'); });
  ART.wall = joined(46, (g, p) => box(g, p, -5, -5, 5, 5, 0, 28, 'stone'),
    (g, p, u, v) => beam(g, p, u, v, 4, 0, 22, 'stone'));
  ART.gate = [0, 1].map(vertical => [0, 1].map(open => art(84, 72, 42, 48, (g, p) => {
    const at = k => (vertical ? [0, k] : [k, 0]);
    const post = k => { const [u, v] = at(k); box(g, p, u - 2, v - 2, u + 2, v + 2, 0, 28, 'planks'); };
    post(-8);
    const [u0, v0] = at(-8), [u1, v1] = open ? (vertical ? [13, -8] : [-8, 13]) : at(8);
    para(g, 'gate1', p(u0, v0, 24), p(u1, v1, 24), p(u0, v0, 0), { fit: true });
    post(8);
  })));
  ART.spikes = art(80, 56, 40, 32, (g, p) => {
    for (const [u, v] of [[-5, -5], [-5, 5], [5, -5], [0, 0], [5, 5]].sort((a, b) => a[0] + a[1] - b[0] - b[1])) {
      const [x, y] = p(u, v);
      g.drawImage(T('spike'), 0, 0, N, 11, x - 16, y - 18, 32, 22); // 손잡이는 땅속
    }
  });
  ART.bridge = art(72, 48, 36, 24, (g, p) => box(g, p, -8, -8, 8, 8, -4, 0, 'planks'));
  ART.roads = Array.from({ length: 16 }, (_, mask) => art(72, 40, 36, 20, (g, p) => {
    const opt = { edge: false };
    flat(g, p, -4, -4, 4, 4, 'cobble', 0, opt);
    for (const [u, v, bit] of DIRS) if (mask & bit)
      flat(g, p, u ? Math.min(0, u) : -3, v ? Math.min(0, v) : -3, u ? Math.max(0, u) : 3, v ? Math.max(0, v) : 3, 'cobble', 0, opt);
  }));
  const PLOT = [[-4, -4], [-4, 4], [4, -4], [4, 4]];
  ART.farm = [null, 'crop1', 'crop2'].map(crop => art(72, 56, 36, 34, (g, p) => {
    box(g, p, -7, -7, 7, 7, 0, 2, 'dirt');
    if (crop) for (const [u, v] of PLOT) stamp(g, crop, ...p(u, v, -2), 2);
  }));
  ART.fillTile = ['dirt', 'dirt2'].map(t => art(64, 32, 32, 16, (g, p) => flat(g, p, -8, -8, 8, 8, t, 0, { edge: false })));
  ART.torch = [0, 1, 2].map(f => canvas(32, 80, g => stamp(g, 'torch' + f, 16, 74)));
  ART.bench = art(96, 80, 48, 52, (g, p) => {
    box(g, p, -9, -6, 9, 6, 0, 12, 'planks');
    stamp(g, 'anvil', ...p(-4, 0, 10), 2);
    stamp(g, 't_hammer', ...p(6, 0, 11), 2);
  });
  ART.furnace = [0, 1].map(f => canvas(84, 96, g => stamp(g, 'furnace' + f, 42, 80, 5)));
  ART.tower = art(128, 184, 64, 150, (g, p) => {
    const leg = (u, v, z0, z1) => box(g, p, u - 2, v - 2, u + 2, v + 2, z0, z1, 'planks');
    for (const [u, v] of [[-13, -13], [-13, 13], [13, -13], [13, 13]]) leg(u, v, 0, 80);
    box(g, p, -18, -18, 18, 18, 80, 92, 'planks');
    for (const [u, v] of [[-15, -15], [-15, 15], [15, -15]]) leg(u, v, 92, 116);
    stamp(g, 't_bow', ...p(0, 0, 90), 2);
    leg(15, 15, 92, 116);
    const apex = p(0, 0, 142);
    tri(g, 'roof1', p(-20, 20, 114), p(20, 20, 114), apex);
    tri(g, 'roof1', p(20, 20, 114), p(20, -20, 114), apex, { shade: 0.3 });
  });
  ART.ballista = art(112, 104, 56, 80, (g, p) => {
    box(g, p, -11, -11, 11, 11, 0, 12, 'stone');
    stamp(g, 't_bow', ...p(0, 0, 8), 4);
    const [x, y] = p(0, 0, 40); // 눕힌 화살을 활에 메겨 쇠뇌처럼 보이게
    g.translate(x + 4, y);
    g.rotate(Math.PI / 4);
    g.drawImage(T('arrow'), -24, -24, 48, 48);
  });
  ART.firepot = canvas(64, 64, g => {
    stamp(g, 'pot', 32, 52);
    g.drawImage(T('torch0'), 4, 0, 8, 8, 20, 0, 24, 24);
  });
  ART.flag = [0, 1].map(f => canvas(96, 104, g => stamp(g, 'flag' + f, 40, 92, 4)));
  ART.sapling = [[0, 3], [1, 4]].map(([f, s]) => canvas(64, 64, g => stamp(g, 'sapling' + f, 28, 56, s)));
  ART.quarry = [0, 1].map(full => art(96, 112, 48, 76, (g, p) => {
    box(g, p, -13, -13, 13, 13, 0, 6, 'stone', 'dirt');
    stamp(g, 'ore', ...p(-6, -6, 4), 3);
    stamp(g, 'cart' + full, ...p(3, 3, 0), 3);
  }));
  ART.cellar = twice(obj(72, 52, 36, 32, g => {
    const p = iso(36, 32);
    box(g, p, -9, -9, 9, 9, 0, 4, 'stone');
    flat(g, p, -7, -7, 7, 7, 'cellar', 4, { fit: true });
  }));
  ART.garden = art(72, 52, 36, 32, (g, p) => {
    box(g, p, -9, -9, 9, 9, 0, 2, 'dirt');
    PLOT.forEach(([u, v], i) => stamp(g, 'veg' + i, ...p(u * 1.2, v * 1.2, -2), 2));
  });
  ART.bunker = [false, true].map(open => twice(obj(176, 128, 88, 78, g => {
    const p = iso(88, 78), half = (t, v0, v1) => para(g, t, p(-13, v1, 10), p(-13, v0, 10), p(13, v1, 10), { fit: true });
    box(g, p, -20, -20, 20, 20, 0, 10, 'stone');
    half(open ? 'dark1' : 'door3', 0, 13);
    half(open ? 'dark2' : 'door4', -13, 0);
    if (open) para(g, 'door3', p(-13, -16, 36), p(13, -16, 36), p(-13, -16, 10), { fit: true });
  })));

  const snowRoof = recolor(T('roof1'), (r, g, b) => r > b + 40 && (r > 200 ? '#dcfffa' : '#c6d8e4'));
  const house = (stage, snow) => art(232, 224, 116, 164, (g, p) => {
    const H = stage === 1 ? 24 : 52, wall = stage === 4 ? 'stone' : 'wallM', roof = snow ? snowRoof : 'roof1';
    flat(g, p, -30, -30, 30, 30, 'dirt', 0, { edge: false });
    if (stage === 1) { // 무너진 벽
      box(g, p, -26, -26, 26, -21, 0, H, wall);
      box(g, p, -26, -21, -21, 26, 0, H * 0.6, wall);
      stamp(g, 'crate', ...p(-4, 2), 3);
      stamp(g, 'barrel', ...p(12, -6), 3);
      box(g, p, -21, 21, -8, 26, 0, 12, wall);
      box(g, p, 21, -21, 26, -6, 0, 14, wall);
      return;
    }
    box(g, p, -26, -26, 26, 26, 0, H, wall, 'planks');
    para(g, 'door', p(-9, 26, 36), p(9, 26, 36), p(-9, 26, 0), { fit: true, edge: false });
    const win = stage === 4 ? 'swin' : 'window';
    for (const v of [19, -5]) para(g, win, p(26, v, 40), p(26, v - 14, 40), p(26, v, 14), { fit: true, shade: 0.15, edge: false });
    if (stage === 2) return;
    const R = H + 30;
    para(g, roof, p(-30, 0, R), p(30, 0, R), p(-30, -30, H - 2), { shade: 0.3 });
    tri(g, wall, p(26, 26, H), p(26, -26, H), p(26, 0, R - 4), { shade: 0.3 });
    para(g, roof, p(-30, 0, R), p(30, 0, R), p(-30, 30, H - 2));
    if (stage === 4) box(g, p, -18, -12, -8, -2, H + 18, R + 16, 'stone');
  });
  ART.cabin = [null, 1, 2, 3, 4].map(v => v && house(v, false));
  ART.cabinSnow = [null, 1, 2, 3, 4].map(v => v && house(v, true));

  // ── 물건: 가구·설비 ──
  const solo = (w, h, ay, t, s, by) => obj(w, h, w / 2, ay, g => stamp(g, t, w / 2, by, s));
  const rugTex = canvas(N * 3, N * 3, g => { for (let i = 0; i < 9; i++) g.drawImage(T('rug' + i), (i % 3) * N, ((i / 3) | 0) * N); });
  const solar = obj(80, 80, 40, 56, g => {
    const p = iso(40, 56);
    box(g, p, -2, -2, 2, 2, 0, 16, 'planks');
    para(g, 'mirror', p(-11, -8, 34), p(11, -8, 34), p(-11, 9, 14), { fit: true });
  });
  ART.solar = solar;
  ART.generator = [0, 1].map(f => solo(80, 80, 54, 'gen' + f, 4, 66));
  ART.robotDock = solo(64, 72, 50, 'dock', 3, 58);
  ART.drone = [0, 1, 2].map(f => obj(56, 44, 28, 22, g => stamp(g, 'robot', 28, 40 - f * 2, 2)));
  const tank = [0, 1].map(f => obj(72, 72, 36, 52, g => { stamp(g, 'mirror', 36, 62, 4); stamp(g, 'fish', 34 + f * 4, 46, 2); }));
  ART.tank = tank;
  ART.fixtures = { pump: solo(64, 96, 72, 'water_pot', 4, 78), barrel: solo(64, 72, 54, 'barrel', 4, 62), hearth: solo(112, 112, 84, 'hearth', 6, 98) };
  ART.crate = obj(72, 64, 36, 42, g => stamp(g, 'chest', 36, 50));
  const furniture = {
    bed: solo(104, 84, 52, 'bed', 5, 66),
    table: solo(80, 68, 44, 'table', 4, 54),
    chair: solo(64, 68, 46, 'chair', 4, 54),
    rug: obj(96, 56, 48, 28, g => flat(g, iso(48, 28), -11, -11, 11, 11, rugTex, 0, { fit: false, texel: FLAT * 22 / 48 })),
    lamp: solo(48, 80, 66, 'lamp', 3, 70),
    plant: obj(56, 76, 28, 58, g => { stamp(g, 'pot', 28, 68, 3); stamp(g, 'sapling0', 28, 42, 3); }),
    chest: solo(72, 60, 40, 'chest', 4, 50),
    stove: solo(72, 96, 72, 'stove', 4, 80),
    shelf: solo(64, 100, 78, 'shelf', 4, 86),
    tank: tank[0],
    trophy: obj(64, 92, 32, 72, g => { stamp(g, 'board_wall', 32, 70, 4); g.drawImage(ART.mobs.wolf.frames[0], 8, 12, 48, 51); }),
  };

  // ── 건설창 미리보기 ──
  const crop = src => {
    const d = data(src);
    let x0 = src.width, y0 = src.height, x1 = 0, y1 = 0;
    for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) if (d[(y * src.width + x) * 4 + 3]) {
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1);
    }
    return canvas(x1 - x0, y1 - y0, g => g.drawImage(src, -x0, -y0));
  };
  const previews = {
    road: ART.roads[10], bridge: ART.bridge, spikes: ART.spikes, farm: ART.farm[2], fence: ART.rails[10], wall: ART.wall[10], gate: ART.gate[0][0],
    flag: ART.flag[0], sapling: ART.sapling[1], quarry: ART.quarry[1], ballista: ART.ballista, firepot: ART.firepot, torch: ART.torch[0],
    tower: ART.tower, bench: ART.bench, furnace: ART.furnace[1], solar: solar.img, generator: ART.generator[1].img,
    robot: canvas(64, 72, g => { g.drawImage(ART.robotDock.img, 0, 0); g.drawImage(ART.drone[0].img, 4, 0); }),
    ...Object.fromEntries(Object.entries(furniture).map(([k, v]) => [k, v.img])),
  };
  for (const [k, img] of Object.entries(previews)) {
    const o = furniture[k];
    ART.place[k] = o ? { img, ax: o.ax, ay: o.ay } : { ...ART.place[k], img };
    ART.build[k] = crop(img);
  }

  // ── 손에 든 도구 ──
  const SWORDS = ['', 't_spear', 't_sword', 't_sword3']; // 돌창·철검·강철검은 모양이 다르다
  const toolOf = (tool, tier) => (tool === 'sword' ? T(SWORDS[tier] || SWORDS[1]) : tiered('t_' + tool, tier));
  const hold = (g, tool, tier, size) => {
    if (tool === 'rod') g.rotate(-Math.PI / 4); // 팩의 낚싯대는 비스듬히 그려져 있다
    g.drawImage(toolOf(tool, tier), -size / 2, -size * (tool === 'bow' ? 0.5 : 0.85), size, size); // 활은 가운데를 쥔다
  };
  ART.inHand = (tool, tier) => g => hold(g, tool, tier, 32);
  const arms = new Map();
  ART.armFrame = (look, up, name, tool, tier, step) => {
    const key = `${+up} ${name} ${tool} ${tier} ${step}`;
    let f = arms.get(key);
    if (!f) {
      const pose = Pose.pose(name, up, step / Pose.STEPS);
      arms.set(key, f = { pose, far: false, near: obj(128, 112, 64, 104, g => {
        g.translate(64, 104);
        if (tool) {
          g.save();
          g.translate(...pose.near[2]);
          g.rotate(pose.angle);
          hold(g, tool, tier, 40);
          g.restore();
        }
        if (name === 'shoot' && pose.s < 0.75) g.drawImage(ART.arrowShot, pose.near[2][0] - 16, pose.far[2][1] - 16, 32, 32); // 메긴 화살
      }) });
    }
    return f;
  };

  // ── 아이콘 48×48 ──
  const icon = (t, s = 3) => canvas(48, 48, g => stamp(g, t, 24, 48, s));
  const gold = (r, g, b) => r > 190 && g > 130 && b < 120;
  const ICON = {
    board: 'board', cell: 'cell', tire: 'tire', motor: 'motor', battery: 'battery', chain: 'chain', bar: 'bar', frame: 'frame', circuit: 'circuit',
    saw1: 't_saw', drill1: 't_drill', truck1: 'truck', bolt: 'cell', hoe1: 't_hoe', shovel1: 't_shovel',
    bag1: 'bag1', bag2: 'bag2', bag3: 'bag3', coat1: 'coat', armor1: 'armor', raincoat1: 'raincoat', overalls1: 'overalls', kit: 'kit',
    hunger: 'hunger', drop: 'drop', temp: 'temp', wood: 'wood', stone: 'pebble', grass: 'grass', iron: 'iron',
    berry: 'berry', grape: 'grape', ember: 'ember', sword1: 't_spear', sword2: 't_sword', sword3: 't_sword3', hammer1: 't_hammer',
    bow1: 't_bow', rod1: 't_rod', roast: 'cooked', cooked: 'cooked', grilled: 'grilled', fish: 'fish', stew: 'stew',
    hide: 'hide', page: 'page', bandage: 'bandage', note: 'note', house: 'house', hatch: 'cellar',
  };
  for (const [name, t] of Object.entries(ICON)) ART[name] = icon(t);
  const tan = (r, g, b) => r > 150 && b > 90 && ['#e8cc90', '#b08054']; // 흰 끈을 밧줄·구리색으로
  ART.rope = icon(recolor(T('wire'), (r, g, b) => tan(r, g, b) && tan(r, g, b)[0]));
  ART.wire = icon(recolor(T('wire'), (r, g, b) => tan(r, g, b) && tan(r, g, b)[1]));
  for (const tier of [1, 2, 3]) { ART['axe' + tier] = icon(tiered('t_axe', tier)); ART['pick' + tier] = icon(tiered('t_pick', tier)); }
  ART.bow2 = icon(ramp(T('t_bow'), (r, g, b) => r > b + 40, ['#426a72', '#6a9694', '#a4c8ba']));
  ART.rod2 = icon(recolor(T('t_rod'), (r, g, b) => r > 150 && '#50e0ec'));
  ART.ingot = icon(ramp(T('ingot'), gold, ['#64728c', '#8a9eb6', '#c6d8e4']));
  ART.steel = icon(ramp(T('ingot'), gold, ['#426a72', '#6a9694', '#dcfffa']));
  ART.hardwood = icon(recolor(T('wood'), (r, g, b) => r > b + 30 && (r > 160 ? '#845c3c' : '#4c302a')));
  ART.sun = icon(recolor(T('orb'), (r, g, b) => b > r + 40 && (g > 200 ? '#fff1be' : '#ffd058')));
  ART.moon = icon(recolor(T('orb'), (r, g, b) => b > r + 40 && (g > 200 ? '#f6eed2' : '#8a9eb6')));
  ART.dirt = art(48, 48, 24, 30, (g, p) => box(g, p, -8, -8, 8, 8, 0, 8, 'dirt'));
  ART.treasure = canvas(96, 96, g => stamp(g, 'chest', 48, 96, 6));
  ART.trap = canvas(96, 96, g => { for (const [x, y] of [[24, 62], [72, 62], [48, 76], [30, 90], [66, 90]]) g.drawImage(T('spike'), 0, 0, N, 11, x - 24, y - 30, 48, 33); });

  // ── 몬스터: 팩의 Night Forest 에 없는 것은 Tiny Creatures ──
  const archer = canvas(22, N, g => { g.drawImage(T('t_bow'), 8, 1); g.drawImage(T('archer'), 3, 0); }); // 활은 몸 뒤에서 비죽 나온다
  mob('ghoul', T('ghoul'), 4, [1, 16], '#c6ff6a', [[7, 8], [10, 8.5]]);
  mob('archer', archer, 4, [1, 16], '#ffb14a', [[9.5, 6], [13.5, 6]]);
  mob('bomber', recolor(T('bomber'), (r, g, b) => r > b + 40 && (r > 150 ? '#e87d30' : '#a81e32')), 4, [2, 15], '#ffe27a', [[12.5, 8.5], [12.5, 10.5]]);
  mob('spider', T('spider'), 4, [0, 16], '#ff5a4d', [[6.5, 10.5], [9.5, 10.5]]);
  mob('deer', T('deer'), 4, [1, 16], '', []);
  mob('boar', T('boar'), 4, [2, 15], '', []);
  ART.rides.truck = ART.rides.truck.map(o => ({ ...o, seat: [15, -50], img: [0, 1].map(f => canvas(136, 112, g => stamp(g, 'truck', 68, 82 - f * 2, 6))) }));

  // ── 바닥 장식·물결 ──
  const DECOR = [['flowerW', 'grass', 'flowerR', 'reed1'], ['mushroom', 'grass', 'reed1'], ['pebble'], ['reed0', 'mushroom'], ['bones', 'pebble'],
    ['grass', 'flowerW', 'pebble'], ['pebble'], ['flame', 'pebble'], ['flame', 'bones']];
  const storm = recolor(T('flame'), r => r > 150 && '#764ab2');
  const water = data(T('water')), base = hex(...water.slice(0, 3));
  Object.assign(ART.tiles, {
    ripple: (x, y) => { const i = (((y >> 1) & 15) * N + ((x >> 1) & 15)) * 4; return hex(water[i], water[i + 1], water[i + 2]) !== base; },
    decor(g, x, y, biome, k) {
      if (k > 0.05) return;
      const list = DECOR[biome] || DECOR[0], name = list[((k * 997) | 0) % list.length];
      g.drawImage(biome === 7 && name === 'flame' ? storm : T(name), x - 16, y - 28, 32, 32);
    },
  });

  // ── 집 안 ──
  const sample = name => { const d = data(T(name)); return (x, y) => { const i = ((((y | 0) % N + N) % N) * N + (((x | 0) % N + N) % N)) * 4; return hex(d[i], d[i + 1], d[i + 2]); }; };
  const wall = name => { const at = sample(name); return (u, z) => at(u, N - 1 - ((z / 2) | 0) % N); };
  ART.roomTex = {
    floor: ['planks', 'stone', 'brick'].map(sample),
    wall: ['wallM', 'stone', 'cobble'].map(wall),
    stamp: (g, name, p0, p1, p2) => para(g, name, p0, p1, p2, { fit: true }),
  };

  // ── 타이틀 일러스트 (180×100) ──
  const backdrop = canvas(180, 100, g => {
    ['#1e2a3a', '#242e40', '#28283c', '#2c4854'].forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * 19, 180, 24); });
    stamp(g, recolor(T('orb'), (r, gg, b) => b > r + 40 && (gg > 200 ? '#f6eed2' : '#c6d8e4')), 140, 40, 2);
    g.drawImage(ART.cabin[3], 96, 22, 93, 90);
    const pine = ART.trees[1][0].img;
    for (const [x, y, s] of [[-8, 30, 52], [16, 46, 36], [44, 52, 28], [150, 44, 40]]) g.drawImage(pine, x, y, s, s);
    g.fillStyle = '#243e3c';
    g.fillRect(0, 86, 180, 14);
    for (const [t, x] of [['grass', 12], ['flowerW', 40], ['reed1', 128], ['grass', 166]]) stamp(g, t, x, 100, 1);
  });
  ART.title = (g, time, female) => {
    g.imageSmoothingEnabled = false;
    g.drawImage(backdrop, 0, 0);
    g.fillStyle = '#f6eed2';
    for (let i = 0; i < 30; i++) if (Math.sin(time * 1.6 + i * 2.3) > -0.4) g.fillRect((HD.rnd(i, 1, 98) * 180) | 0, (HD.rnd(i, 2, 98) * 30) | 0, 1, 1);
    const who = (i, at) => ART.player[i].front.idle[((at * 1.5) | 0) % 2];
    g.drawImage(who(female ? 3 : 0, time), 20, 18);
    g.save();
    g.translate(164, 18);
    g.scale(-1, 1);
    g.drawImage(who(female ? 0 : 3, time + 1.3), 0, 0);
    g.restore();
    g.drawImage(ART.fire[((time * 9) | 0) % ART.fire.length], 58, 36);
  };
};

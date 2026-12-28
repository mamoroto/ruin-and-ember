'use strict';
// 새 화풍의 세상: 바닥(화면 좌표 조각), 자연물, 건물, 가구, 몬스터, 도구. ART 의 예전 그림을 덮어쓴다
(() => {
  const { C, OUT, rnd, noise, make, P, oval, poly, cel, line, strap, dot, sprite } = HD;
  const at = (ox, oy) => (u, v, z = 0) => [ox + (u - v) * 2, oy + u + v - z]; // u 오른쪽 아래, v 왼쪽 아래, z 위
  const face = (g, pts, color, lw = 1.6) => cel(g, poly(pts), [color], 0, lw);
  function box(g, p, u0, v0, u1, v1, z0, z1, c, lw = 1.6) {
    face(g, [p(u0, v1, z0), p(u1, v1, z0), p(u1, v1, z1), p(u0, v1, z1)], c[0], lw);
    face(g, [p(u1, v0, z0), p(u1, v1, z0), p(u1, v1, z1), p(u1, v0, z1)], c[1], lw);
    face(g, [p(u0, v0, z1), p(u1, v0, z1), p(u1, v1, z1), p(u0, v1, z1)], c[2], lw);
  }
  const post = (g, p, u, v, z0, z1, r = 1.5, c = C.wood) => box(g, p, u - r, v - r, u + r, v + r, z0, z1, c, 1.4);
  const both = draw => [draw(false), draw(true)]; // [보통, 눈]
  const rock = (g, x, y, w, h, c = C.rock, snow = false) => {
    cel(g, poly([[x - w, y - h * 0.2], [x - w * 0.7, y - h * 0.82], [x - w * 0.1, y - h], [x + w * 0.66, y - h * 0.86], [x + w, y - h * 0.24], [x + w * 0.56, y + h * 0.12], [x - w * 0.6, y + h * 0.1]]), c, Math.max(2, w * 0.2));
    line(g, c[1], 1.3, [x - w * 0.55, y - h * 0.62], [x - w * 0.02, y - h * 0.52], [x + w * 0.08, y - h * 0.08]);
    line(g, c[2], 1.3, [x - w * 0.6, y - h * 0.72], [x - w * 0.08, y - h * 0.9], [x + w * 0.5, y - h * 0.78]);
    if (snow) cel(g, poly([[x - w * 0.72, y - h * 0.76], [x - w * 0.1, y - h * 1.04], [x + w * 0.66, y - h * 0.88], [x + w * 0.4, y - h * 0.62], [x, y - h * 0.72], [x - w * 0.42, y - h * 0.58]]), C.snow, 1.6, 1.3);
  };
  // 잎 뭉치: 바깥 테두리 → 덩어리마다 음영 → 잔잎
  function foliage(g, blobs, c, seed, snow) {
    // 가장자리에 삐죽 나온 잎: 동그란 풍선처럼 보이지 않게
    const tips = blobs.flatMap(([x, y, r], i) => Array.from({ length: Math.round(r / 2.6) }, (_, k) => {
      const a = ((k + rnd(k, i, seed + 7) * 0.6) / Math.round(r / 2.6)) * Math.PI * 2;
      const tx = x + Math.cos(a) * r, ty = y + Math.sin(a) * r * 0.86;
      return [oval(tx, ty, r * 0.2 + 1.4, r * 0.1 + 0.8, a + 0.5), Math.cos(a) + Math.sin(a) * 1.4 < -0.3 ? c[2] : Math.sin(a) > 0.3 ? c[1] : c[0]];
    }));
    g.lineWidth = 4;
    g.strokeStyle = OUT;
    for (const [x, y, r] of blobs) g.stroke(oval(x, y, r, r * 0.86));
    for (const [tip] of tips) g.stroke(tip);
    for (const [tip, color] of tips) cel(g, tip, [color], 0, 0);
    for (const [x, y, r] of blobs) cel(g, oval(x, y, r, r * 0.86), c, r * 0.34, 0);
    blobs.forEach(([x, y, r], i) => {
      for (let k = 0; k < r * 1.3; k++) {
        const a = rnd(k, i, seed) * 6.3, d = Math.sqrt(rnd(k, i, seed + 1)) * r * 0.82;
        const lx = x + Math.cos(a) * d, ly = y + Math.sin(a) * d * 0.86, lit = (lx - x) + (ly - y) * 1.4 < -r * 0.2;
        g.fillStyle = lit ? c[2] : rnd(k, i, seed + 2) < 0.5 ? c[1] : c[0];
        g.fill(oval(lx, ly, 3.2, 1.8, lit ? -0.7 : 0.6));
      }
      if (snow && y < 74) cel(g, P(`M${x - r * 0.8} ${y - r * 0.36} Q${x - r * 0.4} ${y - r} ${x} ${y - r * 0.9} Q${x + r * 0.6} ${y - r * 0.82} ${x + r * 0.74} ${y - r * 0.3} Q${x + r * 0.3} ${y - r * 0.5} ${x} ${y - r * 0.34} Q${x - r * 0.4} ${y - r * 0.58} ${x - r * 0.8} ${y - r * 0.36} Z`), C.snow, 2, 1);
    });
  }

  // ── 나무·돌·덤불 ──
  const trunk = g => {
    cel(g, P('M46 123 Q53 112 51 84 L62 82 Q61 108 68 122 L61 119 L57 126 L53 119 Z'), C.wood, 4);
    line(g, C.wood[1], 1.3, [55, 116], [56, 102]);
    line(g, C.wood[1], 1.3, [59, 108], [58, 92]);
  };
  const oakTree = (leaf, seed) => both(snow => sprite(112, 132, 56, 122, g => {
    trunk(g);
    foliage(g, [[32, 66, 22], [80, 66, 22], [56, 72, 25], [40, 42, 23], [72, 42, 24], [56, 25, 21], [56, 50, 27]], leaf, seed, snow);
  }));
  const pine = both(snow => sprite(100, 140, 50, 130, g => {
    cel(g, P('M44 132 L46 104 L54 104 L57 132 L50 130 Z'), C.deep, 3);
    for (const [y, w, h] of [[112, 40, 40], [88, 33, 40], [64, 26, 38], [42, 18, 36]]) {
      const tip = y - h;
      cel(g, poly([[50, tip], [50 + w * 0.42, y - h * 0.46], [50 + w * 0.3, y - h * 0.44], [50 + w, y], [50 + w * 0.6, y - 5], [50 + w * 0.34, y + 5], [50, y - 3], [50 - w * 0.36, y + 5], [50 - w * 0.62, y - 5], [50 - w, y], [50 - w * 0.3, y - h * 0.44], [50 - w * 0.42, y - h * 0.46]]), C.pine, 6);
      line(g, C.pine[2], 1.4, [50 - w * 0.5, y - 9], [50 - 4, tip + 12]);
      if (snow) {
        cel(g, poly([[50, tip - 1], [50 + w * 0.34, y - h * 0.52], [50 + 4, y - h * 0.62], [50 - 6, y - h * 0.48], [50 - w * 0.34, y - h * 0.52]]), C.snow, 1.8, 1.2);
        for (const d of [-w, w]) cel(g, poly([[50 + d * 0.9, y - 3], [50 + d * 0.5, y - h * 0.4], [50 + d * 0.16, y - h * 0.3], [50 + d * 0.38, y - 8], [50 + d * 0.66, y - 6]]), C.snow, 1.8, 1.2); // 위층에 안 가리는 가지 끝
      }
    }
  }));
  const trees = [oakTree(C.leaf, 3), pine, oakTree(C.leaf2, 11)];
  const oldtree = both(snow => sprite(136, 150, 68, 138, g => {
    cel(g, P('M46 140 Q62 126 56 90 L60 78 L78 78 L80 92 Q76 126 92 138 L80 136 L74 144 L68 134 L58 142 Z'), C.deep, 6);
    cel(g, oval(67, 112, 6, 10), C.coal, 2);
    for (const x of [62, 73]) line(g, C.deep[1], 1.6, [x, 132], [x + 2, 98], [x, 88]);
    foliage(g, [[36, 74, 26], [100, 74, 26], [68, 82, 28], [46, 44, 27], [90, 44, 28], [68, 28, 24], [68, 58, 32]], C.pine, 23, snow);
    for (const [x, y] of [[36, 78], [98, 66], [58, 36]]) line(g, C.moss[2], 2, [x, y], [x + 2, y + 9]);
  }));
  const rockSet = (c, stone, moss) => [0, 1].map(v => both(snow => sprite(68, 56, 34, 42, g => {
    rock(g, v ? 38 : 30, 44, v ? 20 : 24, v ? 36 : 30, c, snow);
    rock(g, v ? 17 : 51, 47, 11, 15, stone, snow);
    if (moss && !snow) for (const [x, y] of v ? [[34, 12], [42, 11], [47, 16]] : [[20, 19], [28, 15], [34, 17]]) cel(g, oval(x, y, 6, 3.4), C.moss, 1.6, 1);
  })));
  const rocks = rockSet(C.rock, C.stone, true);
  // 땅마다 다른 돌빛: 바위산(누런 층암)·모래땅·고원(밝은 돌)·폭풍골(점판암)·화산(현무암)
  const PALE = rockSet(['#bdb6a8', '#8f887b', '#ded8ca'], ['#c9bda2', '#998e76', '#e6dcc4']);
  const stones = {
    2: rockSet(['#a98d62', '#7a6040', '#ceb388'], ['#b58a58', '#855f3a', '#d6ab76']),
    4: PALE, 5: PALE,
    7: rockSet(['#575d6e', '#3a3f4f', '#7b8396'], ['#4b5162', '#323746', '#6b7386']),
    8: rockSet(['#54434f', '#35283a', '#756172'], ['#47383f', '#2c2128', '#66525c']),
  };
  const ore = both(snow => sprite(68, 56, 34, 42, g => {
    rock(g, 32, 45, 25, 34, C.coal, snow);
    rock(g, 52, 47, 11, 16, C.coal, snow);
    for (const [x, y, r] of [[22, 32, 6], [39, 23, 5], [38, 40, 4.5], [53, 39, 3.5]]) {
      cel(g, poly([[x - r, y], [x - r * 0.3, y - r], [x + r, y - r * 0.4], [x + r * 0.5, y + r * 0.7], [x - r * 0.5, y + r * 0.6]]), C.rust, 2, 1.3);
      dot(g, C.gold[2], x - 2, y - 2, 2, 2);
    }
  }));
  // 열매 종류마다 덤불 모양과 열매 모양을 달리해 멀리서도 가려 본다
  const FRUIT = {
    berry: (g, x, y) => { cel(g, oval(x, y, 3.4), C.red, 1.4, 1.2); dot(g, '#ffc0b0', x - 2, y - 2); },
    grape: (g, x, y) => { for (const [a, b] of [[-2.6, -1.4], [2.6, -1.4], [0, 2.6]]) cel(g, oval(x + a, y + b, 2.7), C.plum, 1.2, 1); dot(g, '#dcc8f5', x - 3, y - 3); },
    ember: (g, x, y) => { cel(g, poly([[x, y - 6], [x + 3.6, y], [x, y + 3.4], [x - 3.6, y]]), C.fire, 1.4, 1.2); dot(g, '#fff3b0', x - 1, y - 1, 2, 2); },
  };
  const bushes = Object.fromEntries(Object.entries(FRUIT).map(([kind, fruit], v) => [kind, both(snow => both(gone => sprite(60, 48, 30, 40, g => {
    foliage(g, v === 1 ? [[16, 30, 12], [44, 30, 12], [30, 22, 16]] : [[18, 28, 14], [40, 30, 14], [30, 20, 12], [30, 32, 13]], [C.leaf, C.leaf2, C.pine][v], 31 + v, snow);
    if (!gone) for (const [x, y] of v === 1 ? [[16, 29], [30, 18], [43, 29], [30, 32]] : [[15, 27], [26, 17], [38, 22], [45, 32], [29, 33], [20, 36]]) fruit(g, x, y);
  })))]));
  // bushes[열매][snowy][gone]
  const debris = [0, 1].map(v => both(snow => sprite(72, 56, 36, 42, g => {
    const p = at(36, 40);
    box(g, p, -10, -3, 2, 7, 0, 10, v ? C.plank : C.metal);
    strap(g, C.wood[0], 4, [8, 44], [46, 22]);
    strap(g, C.plank[0], 4, [28, 46], [62, 34]);
    cel(g, poly([[38, 24], [58, 18], [62, 36], [44, 42]]), v ? C.rust : C.slate, 3);
    for (const [x, y] of [[43, 27], [56, 23], [57, 33]]) dot(g, C.steel[2], x, y, 2, 2);
    cel(g, oval(20, 45, 6, 3.6), C.metal, 1.6);
    if (snow) for (const [x, y] of [[28, 26], [50, 21], [16, 34]]) cel(g, oval(x, y, 8, 3), C.snow, 1.4, 1);
  })));
  const branch = both(snow => sprite(44, 28, 22, 18, g => {
    strap(g, C.wood[0], 3, [6, 20], [20, 14], [38, 10]);
    strap(g, C.wood[0], 2, [18, 15], [14, 7]);
    strap(g, C.wood[0], 2, [27, 12], [33, 19]);
    for (const [x, y] of [[13, 6], [34, 21], [39, 8]]) cel(g, oval(x, y, 4, 2.4, -0.6), snow ? C.snow : C.leaf2, 1.2, 1.2);
  }));
  const pebble = both(snow => sprite(40, 28, 20, 18, g => {
    rock(g, 14, 20, 8, 11, C.stone, snow);
    rock(g, 27, 22, 7, 8, C.rock, snow);
    rock(g, 24, 13, 5, 6, C.stone, snow);
  }));
  const reed = both(snow => sprite(44, 64, 22, 56, g => {
    for (let i = 0; i < 9; i++) { // 밑동은 모이고 위로 부채꼴로 휜다
      const side = (i - 4) / 4, x = 22 + side * 5, top = 10 + rnd(i, 1, 41) * 14 + Math.abs(side) * 12, tip = 22 + side * 17 + (rnd(i, 2, 41) - 0.5) * 6;
      strap(g, (snow ? C.straw : C.leaf2)[i % 3], 1.6, [x, 56], [x + side * 3, 56 - (56 - top) * 0.55], [x + (tip - x) * 0.65, top], [tip, top + Math.abs(side) * 6]);
      if (i % 3 === 1) cel(g, oval(x + (tip - x) * 0.65, top, 2.6, 6, side * 0.5), snow ? C.snow : C.tan, 1.2, 1.2);
    }
  }));

  // ── 집 (땅 48×48, 원점 = 바닥 가운데) ──
  function cabinArt(stage, snow) {
    return sprite(232, 224, 116, 164, g => {
      const p = at(116, 164), H = stage === 1 ? 26 : 56;
      const stone = stage === 4;
      face(g, [p(-26, -26), p(26, -26), p(26, 26), p(-26, 26)], stage === 1 ? C.deep[1] : C.stone[1]);
      const wall = (a, b, height, c, rough) => { // 바닥의 두 점 사이 벽
        const [u0, v0] = a, [u1, v1] = b, pts = [p(u0, v0), p(u1, v1)];
        for (let i = 6; i >= 0; i--) pts.push(p(u0 + (u1 - u0) * i / 6, v0 + (v1 - v0) * i / 6, height - (rough ? rnd(i, u0 + v1, 51) * 18 : 0)));
        face(g, pts, c, 2);
        for (let z = 9; z < height - (rough ? 16 : 3); z += 9) line(g, C.wood[1], 1.4, p(u0, v0, z), p(u1, v1, z));
      };
      if (stage === 1) { // 무너진 벽
        wall([-24, -24], [24, -24], 40, C.deep[0], true);
        wall([-24, -24], [-24, 24], 36, C.deep[0], true);
        for (const [u, v] of [[-8, -6], [6, 4], [12, -12]]) box(g, p, u - 8, v - 2, u + 8, v + 2, 0, 5, C.plank);
        wall([-24, 24], [-6, 24], 26, C.wood[0], true);
        wall([10, 24], [24, 24], 18, C.wood[0], true);
        wall([24, -24], [24, 24], 24, C.wood[1], true);
        for (const [u, v] of [[-24, 24], [24, 24], [24, -24], [-24, -24]]) post(g, p, u, v, 0, 30 + rnd(u, v, 52) * 16, 2.5, C.deep);
        rock(g, ...p(16, 30), 12, 14);
        if (snow) for (const [u, v] of [[-10, 8], [8, -8], [0, 20]]) cel(g, oval(...p(u, v, 3), 18, 7), C.snow, 2, 1.2);
        return;
      }
      wall([-24, 24], [24, 24], H, C.wood[0]);
      wall([24, -24], [24, 24], H, C.wood[1]);
      if (stone) for (const [a, b, c] of [[[-24, 24], [24, 24], C.stone[0]], [[24, -24], [24, 24], C.stone[1]]]) wall(a, b, 16, c);
      face(g, [p(24, -24, H), p(24, 24, H), p(24, 0, H + 26)], C.wood[1], 2);
      // 문(왼쪽 앞면)·창
      face(g, [p(-7, 24, 0), p(7, 24, 0), p(7, 24, 34), p(-7, 24, 34)], C.deep[1], 2);
      face(g, [p(-5, 24, 0), p(5, 24, 0), p(5, 24, 31), p(-5, 24, 31)], stage === 2 ? C.plank[1] : C.deep[0], 1.4);
      dot(g, C.gold[0], p(3, 24, 16)[0], p(3, 24, 16)[1], 3, 3);
      for (const [a, b] of [[[11, 24], [19, 24]], [[-19, 24], [-11, 24]]]) if (stage > 2 || a[0] > 0) {
        face(g, [p(...a, 18), p(...b, 18), p(...b, 34), p(...a, 34)], C.gold[0], 2.4);
        line(g, C.deep[1], 1.6, p((a[0] + b[0]) / 2, a[1], 18), p((a[0] + b[0]) / 2, a[1], 34));
      }
      face(g, [p(24, -8, 20), p(24, 8, 20), p(24, 8, 36), p(24, -8, 36)], C.glass[1], 2.4);
      line(g, C.deep[1], 1.6, p(24, 0, 20), p(24, 0, 36));
      for (const [u, v] of [[-24, 24], [24, 24], [24, -24]]) post(g, p, u, v, 0, H + 1, 2.4, C.deep);
      // 지붕: 용마루는 u 축
      const roof = stage === 2 ? C.canvas : stone ? C.slate : C.cloth, top = H + 28, eave = H - 3;
      face(g, [p(-28, 0, top), p(28, 0, top), p(28, -28, eave), p(-28, -28, eave)], roof[1], 2);
      cel(g, poly([p(-28, 0, top), p(28, 0, top), p(28, 29, eave), p(-28, 29, eave)]), roof, 4, 2.2);
      for (let k = 1; k < 5; k++) {
        const v = k * 5.8, z = top + (eave - top) * k / 5;
        line(g, roof[1], 1.6, p(-28, v, z), p(28, v, z));
        for (let u = -24 + (k % 2) * 4; u < 28; u += 9) line(g, roof[1], 1.3, p(u, v, z), p(u, v - 5.8, z - (eave - top) / 5));
      }
      strap(g, C.wood[0], 3, p(-29, 0, top), p(29, 0, top));
      strap(g, C.wood[0], 3, p(29, 0, top), p(29, 29, eave));
      if (stage === 2) for (const [u, v, w] of [[-12, 12, 9], [8, 18, 7]]) face(g, [p(u, v, top - v), p(u + w, v, top - v), p(u + w, v + 7, top - v - 7), p(u, v + 7, top - v - 7)], C.plank[0]);
      if (stone) box(g, p, 8, -16, 18, -6, H + 8, H + 48, C.stone);
      if (snow) {
        cel(g, poly([p(-28, 0, top + 2), p(28, 0, top + 2), p(28, 13, top - 12), p(14, 9, top - 8), p(0, 15, top - 14), p(-14, 9, top - 8), p(-28, 14, top - 13)]), C.snow, 3, 1.6);
        for (let u = -26; u < 28; u += 8) cel(g, poly([p(u, 29, eave), p(u + 3, 29, eave), p(u + 1.5, 29, eave - 9)]), C.snow, 1, 1);
      }
    });
  }
  const cabin = [null, 1, 2, 3, 4].map(v => v && cabinArt(v, false).img), cabinSnow = [null, 1, 2, 3, 4].map(v => v && cabinArt(v, true).img);
  const bunker = [false, true].map(open => both(snow => sprite(176, 128, 88, 78, g => {
    const p = at(88, 78);
    box(g, p, -18, -18, 18, 18, 0, 9, C.stone, 2);
    for (let i = -16; i < 16; i += 6) face(g, [p(i, 18, 1), p(i + 3, 18, 1), p(i + 6, 18, 8), p(i + 3, 18, 8)], C.gold[0], 1);
    cel(g, oval(...p(0, 0, 11), 30, 15), C.slate, 4, 2);
    cel(g, oval(...p(0, 0, 12), 24, 12), open ? C.coal : C.rust, 3, 2);
    if (open) {
      for (const k of [-3, 3, 9]) line(g, C.steel[1], 2, [78, 66 + k], [98, 66 + k]);
      cel(g, oval(88, 38, 24, 13, -0.08), C.metal, 4, 2);
      cel(g, oval(88, 37, 15, 8, -0.08), C.rust, 2, 1.4);
    } else {
      g.lineWidth = 3;
      g.strokeStyle = OUT;
      g.stroke(oval(88, 65, 12, 6));
      strap(g, C.steel[0], 2.4, [76, 66], [100, 66]);
      strap(g, C.steel[0], 2.4, [88, 59], [88, 73]);
    }
    for (const [u, v] of [[-14, -14], [14, -14], [14, 14], [-14, 14]]) cel(g, oval(...p(u, v, 10), 3, 1.8), C.steel, 1, 1.2);
    if (snow) for (const [u, v] of [[-13, 4], [6, -13], [13, 10]]) cel(g, oval(...p(u, v, 11), 14, 5), C.snow, 1.6, 1);
    else for (const [u, v] of [[-17, 16], [16, -16], [17, 12]]) cel(g, oval(...p(u, v, 7), 9, 5), C.moss, 2, 1.2);
  })));
  const cellar = both(snow => sprite(72, 52, 36, 32, g => {
    const p = at(36, 32);
    box(g, p, -9, -8, 9, 8, 0, 4, C.wood);
    for (const u of [-4, 1, 6]) line(g, C.wood[1], 1.4, p(u, -8, 4), p(u, 8, 4));
    cel(g, oval(...p(0, 4, 5), 4, 2.4), C.metal, 1, 1.4);
    if (snow) cel(g, oval(...p(-4, -4, 5), 10, 4), C.snow, 1.4, 1);
  }));
  const garden = sprite(72, 52, 36, 32, g => {
    const p = at(36, 32);
    box(g, p, -9, -9, 9, 9, 0, 7, C.wood);
    face(g, [p(-7, -7, 8), p(7, -7, 8), p(7, 7, 8), p(-7, 7, 8)], C.deep[1], 1);
    for (const [u, v, fruit] of [[-4, -3, C.red], [2, -5, C.gold], [3, 3, C.red], [-4, 4, C.gold]]) {
      const [x, y] = p(u, v, 12);
      cel(g, oval(x, y, 6, 4.6), C.leaf2, 2, 1.3);
      cel(g, oval(x + 1, y, 2.4), fruit, 1, 1);
    }
  }).img;

  // ── 땅 위에 짓는 것 (타일 = 마름모 64×32, 원점 = 칸 가운데) ──
  const DIRS = [[0, -8, 1], [-8, 0, 8], [8, 0, 2], [0, 8, 4]]; // 북·서는 뒤, 동·남은 앞
  const rails = Array.from({ length: 16 }, (_, mask) => sprite(84, 72, 42, 48, g => {
    const p = at(42, 48);
    const arm = ([u, v, bit]) => { if (mask & bit) for (const z of [9, 19]) strap(g, C.plank[0], 2.6, p(0, 0, z), p(u, v, z)); };
    DIRS.slice(0, 2).forEach(arm);
    post(g, p, 0, 0, 0, 25, 2.2);
    DIRS.slice(2).forEach(arm);
  }).img);
  const wall = Array.from({ length: 16 }, (_, mask) => sprite(84, 72, 42, 46, g => {
    const p = at(42, 46);
    const piece = (u0, v0, u1, v1) => {
      box(g, p, u0, v0, u1, v1, 0, 11, C.stone, 1.5);
      box(g, p, u0 + 0.3, v0 + 0.3, u1 - 0.3, v1 - 0.3, 11, 21, C.rock, 1.5);
    };
    const arm = bit => (mask & bit) && piece(...{ 1: [-4, -8, 4, -4], 8: [-8, -4, -4, 4], 2: [4, -4, 8, 4], 4: [-4, 4, 4, 8] }[bit]);
    arm(1); arm(8);
    piece(-4.6, -4.6, 4.6, 4.6);
    arm(2); arm(4);
  }).img);
  const gate = [0, 1].map(vertical => [0, 1].map(open => sprite(84, 72, 42, 48, g => {
    const p = at(42, 48), end = s => (vertical ? [0, s * 7] : [s * 7, 0]);
    post(g, p, ...end(-1), 0, 28, 2.4, C.deep);
    if (open) strap(g, C.plank[0], 3, p(...end(-1), 16), p(...(vertical ? [6, -7] : [-7, 6]), 16));
    else {
      for (const z of [8, 20]) strap(g, C.plank[0], 3.4, p(...end(-1), z), p(...end(1), z));
      for (const k of [-0.4, 0, 0.4]) strap(g, C.wood[0], 2.4, p(...end(k), 3), p(...end(k), 23));
    }
    post(g, p, ...end(1), 0, 28, 2.4, C.deep);
  }).img));
  const flame = (g, x, y, f, size) => {
    const sway = Math.sin(f * 1.7) * size * 0.18, tall = size * (1 + 0.16 * Math.sin(f * 2.3));
    for (const [c, k] of [[C.fire[1], 1], [C.fire[0], 0.68], [C.fire[2], 0.36]]) cel(g, P(`M${x - size * 0.6 * k} ${y} Q${x - size * 0.7 * k} ${y - tall * 0.6 * k} ${x + sway} ${y - tall * 1.5 * k} Q${x + size * 0.8 * k} ${y - tall * 0.5 * k} ${x + size * 0.6 * k} ${y} Q${x} ${y + size * 0.3 * k} ${x - size * 0.6 * k} ${y} Z`), [c], 0, k === 1 ? 1.4 : 0);
  };
  const pit = (g, lit) => {
    const ring = Array.from({ length: 9 }, (_, i) => [32 + Math.cos(i * 0.7) * 19, 50 + Math.sin(i * 0.7) * 9]).sort((a, b) => a[1] - b[1]);
    for (const [x, y] of ring.slice(0, 5)) rock(g, x, y + 3, 5.5, 8, C.stone);
    strap(g, C.deep[0], 4, [20, 46], [44, 54]);
    strap(g, C.deep[0], 4, [44, 46], [20, 54]);
    if (!lit) for (const [x, y] of [[28, 48], [37, 50], [32, 53]]) cel(g, oval(x, y, 4, 2.4), C.coal, 1, 1);
    return ring.slice(5);
  };
  const fire = Array.from({ length: 8 }, (_, f) => sprite(64, 68, 32, 50, g => {
    const front = pit(g, true);
    flame(g, 25, 49, f + 2, 8);
    flame(g, 40, 49, f + 5, 8);
    flame(g, 32, 51, f, 14);
    for (const [x, y] of front) rock(g, x, y + 3, 5.5, 8, C.stone);
  }).img);
  const embers = sprite(64, 68, 32, 50, g => { for (const [x, y] of pit(g, false)) rock(g, x, y + 3, 5.5, 8, C.stone); }).img;
  const torch = [0, 1, 2].map(f => sprite(32, 80, 16, 70, g => {
    post(g, at(16, 68), 0, 0, 0, 38, 1.6);
    cel(g, poly([[11, 30], [21, 30], [19, 38], [13, 38]]), C.metal, 2);
    flame(g, 16, 29, f * 2, 8);
  }).img);
  const bench = sprite(96, 80, 48, 52, g => {
    const p = at(48, 52);
    for (const [u, v] of [[-8, -6], [8, -6], [-8, 6], [8, 6]]) post(g, p, u, v, 0, 16, 1.4, C.deep);
    box(g, p, -10, -8, 10, 8, 15, 21, C.plank, 1.8);
    strap(g, C.wood[0], 2.4, p(-6, -2, 23), p(1, 3, 23));
    cel(g, poly([p(0, 1, 28), p(5, 1, 26), p(3, 6, 23), p(-1, 5, 25)]), C.metal, 2);
    box(g, p, 2, -6, 8, -2, 22, 27, C.slate, 1.4);
    strap(g, C.steel[0], 1.6, p(-8, 4, 23), p(-2, 7, 23));
  }).img;
  const furnace = [0, 1].map(f => sprite(84, 96, 42, 66, g => {
    const p = at(42, 66);
    box(g, p, -9, -9, 9, 9, 0, 20, C.stone, 1.8);
    box(g, p, -7, -7, 7, 7, 20, 32, C.rock, 1.8);
    box(g, p, -2, -6, 3, -1, 32, 48, C.stone, 1.6);
    face(g, [p(-5, 9, 2), p(5, 9, 2), p(5, 9, 13), p(0, 9, 17), p(-5, 9, 13)], C.coal[1], 2);
    face(g, [p(-3, 9, 2), p(3, 9, 2), p(2, 9, 9 + f * 2), p(-1, 9, 11 - f * 2)], C.fire[f], 0);
    for (const z of [7, 14]) line(g, C.stone[1], 1.3, p(9, -9, z), p(9, 9, z));
  }).img);
  const spikes = sprite(80, 56, 40, 32, g => {
    const p = at(40, 32);
    face(g, [p(-8, -8), p(8, -8), p(8, 8), p(-8, 8)], C.deep[0], 1.6);
    for (const [u, v] of [[-4, -5], [3, -5], [-5, 1], [1, 0], [6, 1], [-2, 5], [4, 6]]) {
      const [x, y] = p(u, v);
      cel(g, poly([[x - 3.6, y], [x + 1, y - 14], [x + 3.6, y]]), C.plank, 1.8, 1.4);
    }
  }).img;
  const tower = sprite(128, 184, 64, 150, g => {
    const p = at(64, 150);
    for (const [u, v] of [[-8, -8], [8, -8]]) strap(g, C.deep[0], 4, p(u * 1.4, v * 1.4), p(u, v, 84));
    for (const [u, v] of [[-8, 8], [8, 8]]) strap(g, C.wood[0], 4.4, p(u * 1.4, v * 1.4), p(u, v, 84));
    strap(g, C.wood[0], 2.4, p(-10, 10, 14), p(9, 9, 60));
    strap(g, C.wood[0], 2.4, p(10, 10, 14), p(-9, 9, 60));
    box(g, p, -13, -13, 13, 13, 84, 92, C.plank, 2);
    box(g, p, -13, 11, 13, 13, 92, 104, C.wood);
    box(g, p, 11, -13, 13, 11, 92, 104, C.wood);
    for (const [u, v] of [[-11, 11], [11, 11], [11, -11]]) post(g, p, u, v, 104, 124, 1.6, C.deep);
    face(g, [p(-16, -16, 122), p(16, -16, 122), p(0, 0, 148)], C.cloth[1], 2);
    face(g, [p(-16, 16, 122), p(16, 16, 122), p(0, 0, 148)], C.cloth[0], 2);
    face(g, [p(16, -16, 122), p(16, 16, 122), p(0, 0, 148)], C.cloth[1], 2);
  }).img;
  const ballista = sprite(112, 104, 56, 80, g => { // 큰 쇠뇌: 돌 받침 위의 나무 활
    const p = at(56, 80);
    box(g, p, -10, -10, 10, 10, 0, 10, C.stone, 1.8);
    post(g, p, 0, 0, 10, 26, 3.4, C.deep);
    box(g, p, -12, -3, 14, 3, 26, 32, C.wood, 1.8);
    for (const [c, w] of [[OUT, 8], [C.wood[2], 4.6]]) line(g, c, w, p(6, -18, 30), p(13, -8, 33), p(14, 0, 34), p(13, 8, 33), p(6, 18, 30));
    line(g, C.bone[2], 1.6, p(6, -18, 30), p(-8, 0, 34), p(6, 18, 30));
    strap(g, C.steel[0], 2.6, p(-9, 0, 34), p(17, 0, 34));
    face(g, [p(23, 0, 34), p(16, -3, 34), p(16, 3, 34)], C.steel[2], 1.2);
    dot(g, C.red[0], ...p(-9, 0, 37), 4, 3);
  }).img;
  const firepot = sprite(64, 64, 32, 46, g => { // 기름 항아리와 심지
    cel(g, P('M20 30 Q16 46 26 50 L38 50 Q48 46 44 30 Q42 24 38 24 L26 24 Q22 24 20 30 Z'), C.rust, 4, 2.2);
    cel(g, oval(32, 24, 9, 4), C.coal, 1.4, 1.8);
    line(g, C.canvas[2], 3, [21, 34], [43, 34]);
    line(g, C.canvas[1], 2, [32, 23], [35, 15]);
    cel(g, P('M35 16 Q29 12 34 5 Q35 9 38 10 Q41 12 39 16 Z'), C.fire, 2, 1.2);
  }).img;
  const bridge = sprite(72, 48, 36, 24, g => {
    const p = at(36, 24);
    for (let k = -8; k < 8; k += 4) box(g, p, k, -8.4, k + 3.6, 8.4, 0, 3, k % 8 ? C.plank : C.wood, 1.2);
    strap(g, C.deep[0], 2, p(-8, -8, 5), p(8, -8, 5));
    strap(g, C.deep[0], 2, p(-8, 8, 5), p(8, 8, 5));
  }, false).img;
  const roads = Array.from({ length: 16 }, (_, mask) => sprite(72, 40, 36, 20, g => {
    const p = at(36, 20), arms = DIRS.filter(d => mask & d[2]);
    for (const [c, w] of [[C.rust[1], 17], [C.canvas[1], 13]]) {
      cel(g, poly([p(-w / 3.4, -w / 3.4), p(w / 3.4, -w / 3.4), p(w / 3.4, w / 3.4), p(-w / 3.4, w / 3.4)]), [c], 0, 0);
      for (const [u, v] of arms) line(g, c, w, p(0, 0), p(u, v));
    }
    const stones = [[0, 0], ...arms.flatMap(([u, v]) => [[u * 0.45, v * 0.45], [u * 0.85, v * 0.85]]), [2, 2], [-2.4, -1]];
    stones.forEach(([u, v], i) => cel(g, oval(...p(u, v), 5 - (i % 2), 2.8 - (i % 2) * 0.6), C.stone, 1.2, 1));
  }, false).img);
  const flag = [0, 1].map(f => sprite(56, 104, 24, 90, g => {
    rock(g, 24, 94, 10, 10, C.stone);
    post(g, at(24, 90), 0, 0, 0, 78, 1.4, C.deep);
    cel(g, P(`M26 13 Q36 ${8 + f * 6} 50 ${16 - f * 3} L47 24 L51 ${32 + f * 2} Q37 ${40 - f * 7} 26 34 Z`), C.red, 3, 1.8);
    cel(g, oval(36, 24, 4), C.gold, 1, 1.2);
    cel(g, oval(24, 10, 3.4), C.gold, 1.4, 1.4);
  }).img);
  const sapling = [0, 1].map(big => sprite(56, 64, 28, 52, g => {
    cel(g, oval(28, 52, 14, 6), C.deep, 2);
    strap(g, C.wood[0], big ? 3 : 2, [28, 52], [27, big ? 28 : 40]);
    foliage(g, big ? [[19, 30, 9], [37, 28, 10], [28, 18, 11]] : [[22, 40, 5], [34, 38, 6], [28, 33, 5]], C.leaf2, 61, false);
  }).img);
  const farm = [0, 1, 2].map(stage => sprite(72, 56, 36, 34, g => {
    const p = at(36, 34);
    face(g, [p(-8, -8), p(8, -8), p(8, 8), p(-8, 8)], C.deep[0], 1.6);
    for (const v of [-5, 0, 5]) {
      line(g, C.deep[1], 3, p(-7, v), p(7, v));
      for (const u of [-5, 0, 5]) {
        const [x, y] = p(u, v);
        if (!stage) dot(g, C.straw[0], x, y - 1, 2, 2);
        else if (stage === 1) { line(g, C.leaf2[2], 2, [x, y], [x - 2, y - 6]); line(g, C.leaf2[0], 2, [x, y], [x + 3, y - 5]); }
        else { cel(g, oval(x, y - 5, 5.4, 4.6), C.leaf, 2, 1.2); cel(g, oval(x + 1, y - 5, 2.2), C.red, 1, 1); }
      }
    }
  }, false).img);
  const quarry = [0, 1].map(full => sprite(96, 112, 48, 76, g => {
    const p = at(48, 76);
    face(g, [p(-9, -9), p(9, -9), p(9, 9), p(-9, 9)], C.stone[1]);
    post(g, p, -8, -8, 0, 56, 1.8, C.deep);
    strap(g, C.wood[0], 3.4, p(-8, -8, 54), p(8, -8, 54));
    post(g, p, 8, -8, 0, 56, 1.8, C.deep);
    line(g, C.straw[1], 1.4, p(0, -8, 54), p(0, -8, 30));
    box(g, p, -3, -10, 3, -5, 22, 31, C.plank);
    if (full) for (const [u, v, w] of [[-4, 3, 9], [5, 2, 8], [0, 7, 10], [1, 2, 7]]) rock(g, ...p(u, v), w, w * 1.2);
    else rock(g, ...p(-3, 4), 6, 6);
  }).img);
  const crate = sprite(72, 64, 36, 42, g => {
    const p = at(36, 42);
    box(g, p, -9, -7, 9, 7, 0, 15, C.wood, 1.8);
    box(g, p, -9, -7, 9, 7, 15, 22, C.plank, 1.8);
    for (const u of [-6, 6]) strap(g, C.gold[0], 2.4, p(u, 7, 1), p(u, 7, 22), p(u, -7, 22));
    cel(g, poly([p(-2, 7, 12), p(2, 7, 12), p(2, 7, 19), p(-2, 7, 19)]), C.gold, 1.4, 1.6);
  });

  // ── 실내 가구 ──
  const piece = (w, h, ay, draw) => sprite(w, h, w / 2, ay, g => draw(g, at(w / 2, ay)));
  const bed = piece(104, 84, 52, (g, p) => {
    box(g, p, -11, -8, 11, 8, 0, 9, C.wood);
    box(g, p, -10, -7, 10, 7, 9, 14, C.cream);
    box(g, p, -2, -7.4, 10.4, 7.4, 12, 16, C.coral);
    box(g, p, -9, -5, -5, 5, 14, 18, C.snow);
    box(g, p, -12, -8, -10, 8, 0, 26, C.deep);
  });
  const table = piece(80, 68, 44, (g, p) => {
    for (const [u, v] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) post(g, p, u, v, 0, 15, 1.2, C.deep);
    box(g, p, -7, -7, 7, 7, 14, 19, C.plank, 1.8);
    cel(g, oval(...p(0, 1, 22), 6, 3.4), C.cream, 1.6);
    cel(g, oval(...p(-2, -3, 23), 3, 4), C.glass, 1.2);
  });
  const chair = piece(64, 68, 46, (g, p) => {
    for (const [u, v] of [[-3.5, -3.5], [3.5, -3.5], [-3.5, 3.5], [3.5, 3.5]]) post(g, p, u, v, 0, 11, 1, C.deep);
    box(g, p, -5, -5, 5, 5, 10, 14, C.plank);
    box(g, p, -5, -5, -3, 5, 14, 30, C.wood);
  });
  const rug = sprite(96, 56, 48, 28, g => {
    const p = at(48, 28);
    for (const [r, c] of [[11, C.cloth[0]], [8.4, C.gold[0]], [6.8, C.cloth[2]], [3, C.cream[0]]]) face(g, [p(-r, -r), p(r, -r), p(r, r), p(-r, r)], c, r === 11 ? 1.6 : 0);
  }, false);
  const lamp = piece(48, 80, 66, (g, p) => {
    cel(g, oval(24, 66, 9, 4.4), C.metal, 1.6);
    post(g, p, 0, 0, 0, 34, 1, C.slate);
    cel(g, poly([[16, 34], [32, 34], [29, 14], [19, 14]]), C.gold, 3);
    cel(g, oval(24, 13, 6, 3), C.metal, 1.2);
  });
  const plant = piece(56, 76, 58, (g, p) => {
    box(g, p, -4, -4, 4, 4, 0, 12, C.rust);
    foliage(g, [[19, 36, 9], [37, 36, 9], [28, 24, 12], [28, 38, 10]], C.leaf, 71, false);
  });
  const chest = piece(72, 60, 40, (g, p) => {
    box(g, p, -7, -5, 7, 5, 0, 11, C.wood);
    box(g, p, -7, -5, 7, 5, 11, 17, C.plank);
    for (const u of [-4.6, 4.6]) strap(g, C.gold[0], 2, p(u, 5, 1), p(u, 5, 17), p(u, -5, 17));
    cel(g, poly([p(-1.6, 5, 9), p(1.6, 5, 9), p(1.6, 5, 15), p(-1.6, 5, 15)]), C.gold, 1, 1.4);
  });
  const stove = piece(72, 96, 72, (g, p) => {
    box(g, p, -6, -6, 6, 6, 3, 26, C.slate);
    box(g, p, -7, -7, 7, 7, 26, 30, C.coal);
    box(g, p, -2, -4, 2, 0, 30, 56, C.coal);
    face(g, [p(-3.5, 6, 8), p(3.5, 6, 8), p(3.5, 6, 18), p(-3.5, 6, 18)], C.fire[0], 2);
    flame(g, ...p(0, 6, 9), 1, 5);
    for (const u of [-4, 4]) post(g, p, u, 4, 0, 3, 1, C.coal);
  });
  const shelf = piece(64, 100, 78, (g, p) => {
    box(g, p, -7, -4, 7, 4, 0, 50, C.wood);
    for (const z of [6, 21, 36]) {
      face(g, [p(-6, 4, z), p(6, 4, z), p(6, 4, z + 12), p(-6, 4, z + 12)], C.deep[1], 1.2);
      [C.red, C.navy, C.gold, C.mint, C.cream].forEach((c, i) => line(g, c[0], 3.4, p(-4.6 + i * 2.3, 4, z + 1), p(-4.6 + i * 2.3, 4, z + 8 + (i % 2) * 3)));
    }
  });
  const tank = [0, 1].map(f => piece(72, 72, 52, (g, p) => {
    box(g, p, -7, -5, 7, 5, 0, 12, C.deep);
    box(g, p, -7, -5, 7, 5, 12, 30, C.water);
    for (const [u, z, c] of [[-3, 19, C.fire], [3, 24, C.gold]]) {
      const [x, y] = p(u + (f ? 1.6 : 0), 5, z);
      cel(g, oval(x, y, 4, 2.4), c, 1, 1);
      cel(g, poly([[x - 3, y], [x - 7, y - 3], [x - 7, y + 3]]), c, 0, 1);
    }
    for (const u of [-4, 4]) dot(g, C.glass[2], ...p(u, 5, 26 - f * 2), 2, 2);
  }));
  const trophy = piece(64, 92, 72, (g, p) => {
    post(g, p, 0, 0, 0, 26, 2, C.deep);
    cel(g, poly([[20, 24], [44, 24], [42, 50], [32, 58], [22, 50]]), C.wood, 3);
    cel(g, poly([[23, 33], [25, 22], [30, 29], [34, 29], [39, 22], [41, 33], [38, 42], [32, 48], [26, 42]]), C.fur, 3, 1.6);
    for (const x of [28, 36]) dot(g, C.gold[2], x - 1, 34, 2.4, 2.4);
    cel(g, oval(32, 43, 3, 2.2), C.coal, 0.6, 1);
  });
  const pump = piece(64, 96, 72, (g, p) => {
    box(g, p, -5, -5, 5, 5, 0, 10, C.metal);
    post(g, p, 0, 0, 10, 40, 2, C.steel);
    strap(g, C.rust[0], 3, p(0, 0, 40), p(6, 0, 46), p(9, 0, 38));
    strap(g, C.steel[0], 3, p(0, 0, 30), p(0, 7, 27), p(0, 7, 20));
    cel(g, oval(...p(0, 7, 8), 8, 5), C.water, 2);
  });
  const barrel = piece(64, 72, 54, (g, p) => {
    cel(g, P('M18 22 Q12 40 18 54 Q32 62 46 54 Q52 40 46 22 Z'), C.wood, 6);
    for (const y of [30, 48]) strap(g, C.metal[0], 2.4, [16, y - 2], [32, y + 3], [48, y - 2]);
    cel(g, oval(32, 22, 14, 7), C.water, 3, 2);
  });
  const hearth = piece(112, 112, 84, (g, p) => {
    box(g, p, -14, -4, 14, 4, 0, 34, C.stone, 2);
    box(g, p, -16, -5, 16, 5, 34, 40, C.wood, 2);
    face(g, [p(-8, 4, 0), p(8, 4, 0), p(8, 4, 18), p(0, 4, 24), p(-8, 4, 18)], C.coal[1], 2);
    for (const z of [12, 24]) line(g, C.stone[1], 1.4, p(-14, 4, z), p(-9, 4, z));
  });

  // ── 몬스터: 오른쪽을 보고 걷는 4장 ──
  const walk = draw => [0, 1, 2, 3].map(f => draw(f, [4, 0, -4, 0][f], f % 2 ? -1 : 0));
  const wolf = walk((f, step, bob) => sprite(96, 72, 48, 62, g => {
    const leg = (x, dx, c) => cel(g, P(`M${x} 40 L${x + 8} 40 L${x + 6 + dx} 58 L${x + 9 + dx} 63 L${x + dx} 63 Z`), c, 2);
    leg(28, -step, C.slate);
    leg(58, step, C.slate);
    cel(g, P(`M24 ${32 + bob} Q10 ${24 + bob} 6 ${34 + bob} Q14 ${30 + bob} 22 ${42 + bob} Z`), C.fur, 3);
    cel(g, oval(44, 38 + bob, 26, 14, -0.05), C.fur, 6, 2);
    leg(20, step, C.fur);
    leg(50, -step, C.fur);
    cel(g, P(`M58 ${22 + bob} L60 ${8 + bob} L67 ${19 + bob} L74 ${9 + bob} L77 ${22 + bob} Q82 ${28 + bob} 92 ${33 + bob} L89 ${40 + bob} Q76 ${44 + bob} 66 ${43 + bob} Q54 ${38 + bob} 58 ${22 + bob} Z`), C.fur, 4, 2);
    cel(g, P(`M70 ${36 + bob} Q82 ${34 + bob} 90 ${36 + bob} L86 ${41 + bob} Q76 ${43 + bob} 68 ${42 + bob} Z`), C.bone, 2, 1);
    dot(g, C.red[2], 72, 27 + bob, 4, 3);
    dot(g, OUT, 89, 32 + bob, 4, 4);
    line(g, C.bone[2], 1.4, [78, 41 + bob], [80, 44 + bob]);
  }));
  const ghoul = walk((f, step, bob) => sprite(72, 92, 36, 82, g => {
    for (const [x, dx] of [[25, -step], [38, step]]) cel(g, P(`M${x} 58 L${x + 9} 58 L${x + 7 + dx} 78 L${x + 12 + dx} 83 L${x + dx - 1} 83 Z`), C.slate, 2.4);
    strap(g, C.rot[1], 5, [44, 40 + bob], [56, 48 + bob], [62, 46 + bob]);
    cel(g, P(`M22 ${36 + bob} Q36 ${28 + bob} 48 ${38 + bob} L47 ${62 + bob} L42 ${58 + bob} L37 ${65 + bob} L32 ${59 + bob} L26 ${64 + bob} L23 ${56 + bob} Z`), C.pants, 4, 2);
    cel(g, P(`M27 ${38 + bob} L36 ${36 + bob} L34 ${48 + bob} Z`), C.rot, 1.4, 1.2);
    strap(g, C.rot[0], 5.4, [28, 42 + bob], [44, 52 + bob], [56, 56 + bob]);
    cel(g, oval(40, 23 + bob, 13, 14, 0.2), C.rot, 4, 2);
    for (const [x, y] of [[40, 21], [49, 22]]) { cel(g, oval(x, y + bob, 3, 3.4), C.coal, 0.6, 1); dot(g, '#c6ff6a', x, y - 1 + bob, 2, 2); }
    cel(g, P(`M39 ${30 + bob} Q45 ${28 + bob} 50 ${31 + bob} L46 ${35 + bob} Z`), C.coal, 0.6, 1.2);
    line(g, C.rot[1], 1.4, [29, 14 + bob], [34, 10 + bob]);
  }));
  const golem = walk((f, step, bob) => sprite(128, 136, 64, 122, g => {
    rock(g, 44 - step, 122, 15, 28, C.slate);
    rock(g, 84 + step, 120, 15, 28, C.slate);
    rock(g, 100 - step, 96 + bob, 14, 36, C.rock);
    rock(g, 64, 96 + bob, 34, 60, C.stone);
    rock(g, 26 + step, 102 + bob, 17, 40, C.rock);
    rock(g, 70, 46 + bob, 18, 24, C.rock);
    for (const [x, y] of [[66, 34], [80, 34]]) { cel(g, oval(x, y + bob, 4.4, 3.4), C.coal, 0.6, 1.2); dot(g, C.fire[2], x - 1, y - 2 + bob, 3, 3); }
    line(g, C.fire[0], 3, [58, 60 + bob], [68, 72 + bob], [62, 82 + bob]);
    for (const [x, y] of [[40, 40], [92, 62], [20, 64]]) cel(g, oval(x, y + bob, 9, 5), C.moss, 2, 1.2);
  }));
  const boss = walk((f, step, bob) => sprite(168, 192, 84, 176, g => {
    cel(g, P(`M50 ${66 + bob} Q20 120 ${18 + step} 170 L44 160 L52 174 L68 160 L84 172 Z`), C.cloth, 8, 2.4);
    rock(g, 66 - step, 176, 16, 38, C.coal);
    rock(g, 106 + step, 174, 16, 38, C.coal);
    cel(g, P(`M52 ${70 + bob} Q84 ${56 + bob} 116 ${70 + bob} L122 ${132 + bob} Q84 ${150 + bob} 48 ${132 + bob} Z`), C.coal, 10, 2.4);
    cel(g, P(`M66 ${80 + bob} L104 ${80 + bob} L96 ${120 + bob} L74 ${120 + bob} Z`), C.slate, 5, 2);
    cel(g, oval(85, 100 + bob, 9, 11), C.fire, 3, 2);
    for (const [x, sx] of [[46, -1], [124, 1]]) { rock(g, x, 96 + bob, 20, 30, C.rock); cel(g, poly([[x - 6, 68 + bob], [x + sx * 16, 46 + bob], [x + 8, 70 + bob]]), C.bone, 3, 2); }
    strap(g, C.coal[0], 11, [48, 98 + bob], [34 - step, 124 + bob], [36 - step, 142 + bob]);
    strap(g, C.coal[0], 11, [122, 98 + bob], [140 + step, 120 + bob], [142 + step, 140 + bob]);
    strap(g, C.steel[0], 6, [142 + step, 170 + bob], [142 + step, 80 + bob]);
    cel(g, poly([[132 + step, 82 + bob], [142 + step, 46 + bob], [152 + step, 82 + bob]]), C.steel, 4, 2);
    cel(g, oval(90, 52 + bob, 20, 21), C.bone, 6, 2.4);
    cel(g, poly([[68, 40 + bob], [66, 12 + bob], [80, 30 + bob], [90, 8 + bob], [100, 30 + bob], [116, 14 + bob], [112, 42 + bob], [90, 34 + bob]]), C.gold, 4, 2.2);
    for (const x of [86, 101]) { cel(g, oval(x, 52 + bob, 5, 5.4), C.coal, 1, 1.4); dot(g, C.fire[0], x - 1, 51 + bob, 4, 4); }
    for (const x of [86, 92, 98]) line(g, OUT, 1.6, [x, 64 + bob], [x, 71 + bob]);
  }));
  const bat = walk(f => sprite(80, 72, 40, 64, g => { // 땅에서 떠 있다
    const up = [-10, 0, 9, 0][f], y = [28, 30, 33, 30][f];
    for (const s of [-1, 1]) {
      cel(g, poly([[40 + s * 6, y - 3], [40 + s * 22, y - 8 + up], [40 + s * 36, y + up * 1.3], [40 + s * 27, y + 3 + up * 0.6], [40 + s * 21, y + 1 + up * 0.5], [40 + s * 15, y + 9 + up * 0.3], [40 + s * 6, y + 7]]), C.charcoal, 3, 2);
      line(g, C.charcoal[1], 1.4, [40 + s * 7, y], [40 + s * 22, y - 5 + up], [40 + s * 35, y + up * 1.3]);
    }
    for (const s of [-1, 1]) cel(g, poly([[40 + s * 2, y - 8], [40 + s * 9, y - 17], [40 + s * 9, y - 5]]), C.charcoal, 1.4, 1.6);
    cel(g, oval(40, y + 1, 9, 10), C.charcoal, 3, 2);
    for (const x of [36, 43]) dot(g, C.red[2], x, y - 3, 3, 3);
    for (const x of [38, 42]) line(g, C.bone[2], 1.4, [x, y + 5], [x, y + 8]);
  }));
  const archer = walk((f, step, bob) => sprite(72, 92, 36, 82, g => {
    for (const [x, dx] of [[29, -step], [39, step]]) strap(g, C.bone[0], 3.4, [x + 2, 58], [x + 1 + dx, 70], [x + dx, 80], [x + 5 + dx, 80]);
    strap(g, C.leather[0], 7, [27, 36 + bob], [23, 56 + bob]); // 화살통
    for (const x of [21, 25, 29]) line(g, C.red[2], 2.4, [x, 29 + bob], [x + 1, 35 + bob]);
    strap(g, C.bone[0], 3.2, [36, 34 + bob], [36, 58 + bob]);
    for (const y of [41, 47, 53]) strap(g, C.bone[0], 2.4, [29, y + bob - 2], [36, y + bob + 1], [44, y + bob - 2]);
    strap(g, C.rot[1], 4, [30, 58 + bob], [42, 58 + bob]);
    cel(g, oval(37, 22 + bob, 12, 12), C.bone, 4, 2);
    cel(g, P(`M31 ${30 + bob} L45 ${30 + bob} L43 ${36 + bob} L34 ${36 + bob} Z`), C.bone, 1.4, 1.4);
    for (const x of [38, 45]) { cel(g, oval(x, 21 + bob, 2.8, 3.2), C.coal, 0.6, 1); dot(g, '#ffb14a', x - 1, 20 + bob, 2, 2); }
    cel(g, P(`M24 ${16 + bob} Q37 ${4 + bob} 50 ${17 + bob} L47 ${20 + bob} Q37 ${12 + bob} 28 ${21 + bob} Z`), C.slate, 3, 1.8);
    for (const [c, w] of [[OUT, 6], [C.wood[2], 3]]) line(g, c, w, [50, 27 + bob], [61, 36 + bob], [63, 48 + bob], [61, 60 + bob], [50, 69 + bob]);
    line(g, C.bone[2], 1.2, [50, 27 + bob], [46, 48 + bob], [50, 69 + bob]);
    strap(g, C.bone[0], 3, [36, 38 + bob], [50, 46 + bob], [62, 47 + bob]);
    line(g, C.wood[0], 1.8, [46, 47 + bob], [68, 47 + bob]);
    cel(g, poly([[71, 47 + bob], [65, 44 + bob], [65, 50 + bob]]), C.steel, 1, 1);
  }));
  const bomber = walk((f, step, bob) => sprite(80, 64, 40, 52, g => {
    for (const [x, dx] of [[24, -step], [36, step], [48, -step]]) strap(g, C.coal[0], 3, [x, 40], [x + dx, 46], [x + dx + 4, 52]);
    cel(g, oval(34, 32 + bob, 22, 17), C.rust, 6, 2.4);
    cel(g, oval(27, 29 + bob, 8, 8), C.fire, 3, 1.8); // 부풀어 빛나는 배
    cel(g, oval(42, 37 + bob, 5, 5), C.fire, 2, 1.4);
    line(g, C.rust[1], 1.8, [36, 16 + bob], [38, 32 + bob], [34, 48 + bob]);
    cel(g, oval(58, 36 + bob, 10, 9), C.coal, 3, 2);
    for (const y of [32, 38]) dot(g, '#ffe27a', 61, y + bob, 3, 3);
    line(g, C.coal[0], 2.4, [60, 28 + bob], [66, 18 + bob], [72, 20 + bob]);
    line(g, C.coal[0], 2.4, [55, 28 + bob], [54, 17 + bob], [59, 14 + bob]);
  }));
  const spider = walk((f, step, bob) => sprite(112, 72, 56, 56, g => {
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const x = 46 + i * 7, d = (i + (s > 0)) % 2 ? step : -step;
      strap(g, s > 0 ? C.charcoal[0] : C.charcoal[1], 3, [x, 38 + bob], [x + (i - 1.5) * 11 + d * 0.6, 22 + (s > 0 ? 8 : 0) + bob], [x + (i - 1.5) * 18 + d, s > 0 ? 58 : 50]);
    }
    cel(g, oval(40, 35 + bob, 19, 15), C.charcoal, 6, 2.4);
    cel(g, poly([[40, 27 + bob], [46, 35 + bob], [40, 44 + bob], [34, 35 + bob]]), C.moss, 2, 1.4);
    cel(g, oval(66, 39 + bob, 11, 10), C.charcoal, 3, 2);
    for (const [x, y, r] of [[71, 36, 4], [65, 34, 3], [75, 41, 3]]) dot(g, C.red[2], x - 1, y + bob - 1, r, r);
    for (const x of [70, 76]) line(g, C.bone[2], 1.8, [x, 46 + bob], [x - 1, 51 + bob]);
  }));
  const deer = walk((f, step, bob) => sprite(104, 104, 48, 90, g => {
    const leg = (x, dx, c) => strap(g, c, 4, [x, 62 + bob], [x + dx * 0.5, 76], [x + dx, 89]);
    leg(32, -step, C.tan[1]);
    leg(58, step, C.tan[1]);
    cel(g, P(`M22 ${52 + bob} Q14 ${46 + bob} 18 ${42 + bob} L26 ${50 + bob} Z`), C.cream, 2, 1.8);
    cel(g, oval(44, 58 + bob, 24, 13), C.tan, 6, 2.2);
    cel(g, oval(27, 55 + bob, 6, 7), C.cream, 2, 1);
    cel(g, P(`M56 ${52 + bob} L66 ${32 + bob} L77 ${36 + bob} L68 ${64 + bob} Z`), C.tan, 4, 2);
    for (const [c, x] of [[C.wood[1], 66], [C.wood[2], 72]]) {
      strap(g, c, 3, [x, 26 + bob], [x - 4, 14 + bob], [x - 12, 8 + bob]);
      strap(g, c, 2.4, [x - 4, 14 + bob], [x + 3, 5 + bob]);
      strap(g, c, 2.4, [x - 8, 11 + bob], [x - 9, 2 + bob]);
    }
    cel(g, poly([[66, 27 + bob], [59, 20 + bob], [70, 24 + bob]]), C.tan, 2, 1.6);
    cel(g, P(`M66 ${28 + bob} Q76 ${22 + bob} 82 ${30 + bob} L93 ${38 + bob} Q93 ${43 + bob} 87 ${43 + bob} L72 ${41 + bob} Q66 ${38 + bob} 66 ${28 + bob} Z`), C.tan, 3, 2);
    dot(g, OUT, 79, 31 + bob, 3, 3);
    dot(g, OUT, 90, 37 + bob, 3, 3);
    leg(27, step, C.tan[0]);
    leg(52, -step, C.tan[0]);
  }));
  const boar = walk((f, step, bob) => sprite(96, 72, 48, 62, g => {
    const leg = (x, dx, c) => strap(g, c, 5, [x, 46 + bob], [x + dx, 61]);
    leg(32, -step, C.boot[1]);
    leg(60, step, C.boot[1]);
    cel(g, P(`M20 ${30 + bob} Q10 ${26 + bob} 12 ${18 + bob} L16 ${28 + bob} Z`), C.boot, 1.4, 1.6);
    cel(g, oval(42, 38 + bob, 27, 18, -0.08), C.boot, 8, 2.4);
    for (let i = 0; i < 7; i++) cel(g, poly([[24 + i * 6, 23 + bob], [28 + i * 6, 12 + bob - (i % 2) * 2], [31 + i * 6, 23 + bob]]), C.coal, 1, 1.2);
    cel(g, P(`M60 ${27 + bob} Q76 ${24 + bob} 82 ${36 + bob} L90 ${42 + bob} L88 ${52 + bob} Q70 ${56 + bob} 60 ${48 + bob} Z`), C.boot, 4, 2);
    cel(g, poly([[64, 28 + bob], [61, 16 + bob], [72, 26 + bob]]), C.coal, 1.4, 1.6);
    cel(g, oval(89, 47 + bob, 4, 6), C.coral, 2, 1.6);
    dot(g, C.red[2], 76, 34 + bob, 3, 3);
    for (const x of [78, 84]) strap(g, C.bone[2], 2.4, [x, 52 + bob], [x + 4, 50 + bob], [x + 5, 43 + bob]);
    leg(26, step, C.boot[0]);
    leg(52, -step, C.boot[0]);
  }));
  const beast = (frames, ax, ay, shadow, top, eye, eyes = []) => ({ frames: frames.map(v => v.img), ax, ay, shadow, top, eye, eyes });
  const mobs = { // eyes = 밤에 빛나는 눈의 자리
    bat: beast(bat, 40, 64, 14, 48, '#ff5a4d', [[37, 27], [44, 27]]),
    archer: beast(archer, 36, 82, 18, 74, '#ffb14a', [[38, 21], [45, 21]]),
    bomber: beast(bomber, 40, 52, 22, 40, '#ffe27a', [[62, 33], [62, 39]]),
    spider: beast(spider, 56, 56, 34, 40, '#ff5a4d', [[72, 37], [66, 35]]),
    deer: beast(deer, 48, 90, 24, 86, ''),
    boar: beast(boar, 48, 62, 28, 50, ''),
    wolf: { frames: wolf.map(v => v.img), ax: 48, ay: 62, shadow: 26, top: 56, eye: '#ff5a4d', eyes: [[72, 27]] },
    ghoul: { frames: ghoul.map(v => v.img), ax: 36, ay: 82, shadow: 18, top: 72, eye: '#c6ff6a', eyes: [[39, 20], [48, 21]] },
    golem: { frames: golem.map(v => v.img), ax: 64, ay: 122, shadow: 40, top: 104, eye: C.fire[2], eyes: [[64, 32], [78, 32]] },
    boss: { frames: boss.map(v => v.img), ax: 84, ay: 176, shadow: 52, top: 164, eye: C.fire[2], eyes: [[84, 50], [99, 50]] },
  };

  // ── 휘두르는 팔과 도구: 자세(pose.js)를 그때그때 도트로 뽑아 둔다 ──
  // 도구 좌표: 손 = (24, 46), 위를 향함
  const METALS = [null, C.stone, C.steel, C.glass];
  const haft = (g, top) => strap(g, C.wood[0], 2.8, [24, 52], [24, top]);
  const TOOLS = {
    hammer: g => { haft(g, 16); cel(g, poly([[13, 8], [35, 8], [35, 19], [13, 19]]), C.metal, 3, 1.8); },
    axe: (g, c) => { haft(g, 10); cel(g, P('M25 9 Q38 6 40 4 Q45 17 40 28 Q36 22 25 21 Z'), c, 3, 1.8); },
    pick: (g, c) => { haft(g, 12); cel(g, P('M6 20 Q12 8 24 8 Q36 8 42 20 Q33 15 24 15 Q15 15 6 20 Z'), c, 2.4, 1.8); },
    sword: (g, c) => { haft(g, 34); cel(g, poly([[20, 34], [20, 10], [24, 3], [28, 10], [28, 34]]), c, 2.4, 1.6); strap(g, C.gold[0], 2.6, [17, 35], [31, 35]); },
    hoe: g => { haft(g, 9); cel(g, P('M21 8 L38 9 Q42 14 40 22 L34 20 L33 14 L21 14 Z'), C.metal, 2.4, 1.8); },
    shovel: g => { haft(g, 18); cel(g, P('M17 18 L17 9 Q24 -2 31 9 L31 18 Q24 21 17 18 Z'), C.metal, 2.6, 1.8); },
    rod: g => { strap(g, C.plank[0], 2, [24, 52], [24, 2]); line(g, '#f6f1df', 1.2, [24, 3], [30, 20]); cel(g, oval(27, 40, 3, 3), C.metal, 1.4, 1.3); },
  };
  // 걷거나 서 있을 때 손에 든 모습: 손 = (0, 0)
  const inHand = (tool, tier) => g => {
    g.scale(0.8, 0.8);
    g.translate(-24, -46);
    TOOLS[tool](g, METALS[tier] || C.metal);
  };
  function limb(g, L, [s, e, h]) { // 어깨 → 팔꿈치 → 손
    const coat = C[L.coat], turn = Math.atan2(h[1] - e[1], h[0] - e[0]) + Math.PI / 2;
    const near = k => [h[0] + (e[0] - h[0]) * k, h[1] + (e[1] - h[1]) * k];
    strap(g, coat[0], 7, s, e, h);
    line(g, coat[1], 2, [s[0] + 1.4, s[1] + 1.6], [e[0] + 1.4, e[1] + 1.6], [h[0] + 1, h[1] + 1.2]);
    line(g, coat[2], 1.2, [s[0] - 1.4, s[1] - 1.4], [e[0] - 1.4, e[1] - 1.4]);
    cel(g, oval(...s, 4.4, 4.4), coat, 1.6, 1.3);
    cel(g, oval(...near(0.34), 4.2, 2.3, turn), C[L.cuff || 'leather'], 1, 1.3); // 소맷단
    cel(g, oval(...h, 4.2, 4.2), C.glove, 1.6);
  }
  const arms = new Map();
  function armFrame(look, up, name, tool, tier, step, wear = '') {
    const key = `${look} ${+up} ${name} ${tool} ${tier} ${step} ${wear}`;
    let f = arms.get(key);
    if (f) return f;
    const L = HD.dress(HD.LOOKS[look], wear), pose = Pose.pose(name, up, step / Pose.STEPS);
    const draw = fn => sprite(128, 112, 64, 104, g => { g.translate(64, 104); fn(g); });
    f = {
      pose,
      far: pose.far && draw(g => limb(g, L, pose.far)),
      near: draw(g => {
        if (tool) {
          g.save();
          g.translate(...pose.near[2]);
          g.rotate(pose.angle);
          g.scale(0.88, 0.88);
          g.translate(-24, -46);
          TOOLS[tool](g, METALS[tier]);
          g.restore();
        }
        limb(g, L, pose.near);
      }),
    };
    arms.set(key, f);
    return f;
  }

  // ── 바닥: 화면 좌표 256px 조각. 화면 점 → 땅 좌표로 되돌려 색을 고르고, 풀·꽃은 위에 세워 그린다 ──
  const CHUNK = 256;
  // 땅 번호 순: 초원, 숲, 바위산, 늪, 모래땅, 고원, 설원, 폭풍골, 화산. tuft = 풀포기 빽빽함
  const DIRT = ['#d88f58', '#e59b63', '#eeaa70'], DIRT_EDGE = '#ab6c3e';
  // 긴 잎이 뻗은 풀포기 (시안의 앞쪽 수풀). 0·1 = 잎만, 2 = 흰 꽃이 핀 것
  const plants = [0, 1, 2].map(v => sprite(44, 36, 22, 31, g => {
    for (let i = 0; i < 11; i++) {
      const side = (i % 2 ? 1 : -1) * ((10 - i) / 10), tall = 11 + rnd(i, v, 91) * 14 + (1 - Math.abs(side)) * 5, reach = side * (13 + rnd(i, v, 92) * 7);
      const pts = [[22 + side * 4, 31], [22 + reach * 0.42, 31 - tall * 0.8], [22 + reach * 0.72, 31 - tall], [22 + reach, 31 - tall * (0.86 - Math.abs(side) * 0.25)]];
      line(g, '#57671f', 3.8, ...pts); // 검은 테두리 대신 진한 풀색이라야 바닥에 붙어 보인다
      line(g, ['#7f9030', '#a0aa38', '#c4c24c'][(i + v) % 3], 2, ...pts);
    }
    if (v === 2) for (const [x, y] of [[12, 16], [25, 9], [33, 19]]) { dot(g, '#fbf6e4', x - 3, y - 1, 7, 3); dot(g, '#fbf6e4', x - 1, y - 3, 3, 7); dot(g, '#f2b32f', x - 1, y - 1, 3, 3); }
  }, false).img);
  const WATER = ['#2d6076', '#39788d', '#4f93a2', '#cdeae6'], SHORE = ['#8f7046', '#c6a066'];
  const LAND = [
    { base: ['#8a9134', '#969733', '#a39f39'], lo: '#677024', hi: '#c6c04c', tuft: 0.55 },
    { base: ['#636f2a', '#6f792e', '#7b8333'], lo: '#465020', hi: '#a2a642', tuft: 0.55 },
    { base: ['#98853a', '#a69243', '#b39f4d'], lo: '#746526', hi: '#d6c060', tuft: 0.22, dirt: ['#9c6b3e', '#a87646', '#b4824f'], edge: '#7d5330', stone: ['#a98d62', '#ceb388'] },
    { base: ['#444a2c', '#4e5432', '#585e38'], lo: '#2e341e', hi: '#76823c', tuft: 0.4, dirt: ['#47333a', '#513b41', '#5b4448'], edge: '#35252c', water: ['#3b3450', '#494563', '#596066', '#8fa07a'], shore: ['#3a3038', '#4a4034'] },
    { base: ['#dcbd82', '#e6c992', '#efd6a2'], lo: '#8c9a3e', hi: '#b9c455', tuft: 0.07, water: ['#1b8ea6', '#27a6bc', '#45c2cc', '#eafcf8'], shore: ['#cfae74', '#f4e3b4'], stone: ['#c3a879', '#e6d3a4'] },
    { base: ['#879f38', '#94ab40', '#a2b749'], lo: '#647a24', hi: '#c6d85e', tuft: 0.3, dirt: ['#d2ba90', '#dcc69c', '#e6d2a9'], edge: '#b09870', stone: ['#b3aea2', '#dcd8cc'] },
    { base: ['#d3dcea', '#dfe7f2', '#ebf1f9'], lo: '#a8b6cf', hi: '#ffffff', tuft: 0.06, dirt: ['#b4bccd', '#c2c9d8', '#d0d6e3'], edge: '#9aa5bb', water: ['#6b96b8', '#7eaac8', '#96c0d8', '#e6f4fb'], shore: ['#aab8cf', '#bfcadb'] },
    { base: ['#23493a', '#2a5342', '#315d49'], lo: '#153227', hi: '#4f8e68', tuft: 0.34, dirt: ['#48332b', '#523b31', '#5c4437'], edge: '#332420', water: ['#27445e', '#33566f', '#46697e', '#a9c4d2'], shore: ['#33262a', '#463833'] },
    { base: ['#362c2f', '#403437', '#4a3c3e'], lo: '#6c2a1e', hi: '#b84e2c', tuft: 0.13, dirt: ['#6e2a22', '#7c3127', '#8a392b'], edge: '#501d1a', water: ['#23343c', '#2e444c', '#3b565c', '#8a9a98'], shore: ['#271f21', '#3a2c2a'], stone: ['#54434f', '#756172'] },
  ];
  const SNOW = 6;
  function terrain(s) {
    const M = RE.MAP, T = RE.TILE;
    const tile = (x, y) => Math.max(0, Math.min(M - 1, (y / T) | 0)) * M + Math.max(0, Math.min(M - 1, (x / T) | 0));
    const sites = [s.cabin, s.bunker].map(r => ({ x: r.x + r.w / 2, y: r.y + r.h / 2, r: r.w }));
    const wet = (x, y) => { // 타일 경계를 부드럽게 만든 물의 비율
      const gx = x / T - 0.5, gy = y / T - 0.5, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
      const w = (tx, ty) => (s.water[Math.max(0, Math.min(M - 1, ty)) * M + Math.max(0, Math.min(M - 1, tx))] ? 1 : 0);
      return (w(x0, y0) * (1 - fx) + w(x0 + 1, y0) * fx) * (1 - fy) + (w(x0, y0 + 1) * (1 - fx) + w(x0 + 1, y0 + 1) * fx) * fy + (noise(x, y, 6, 81) - 0.5) * 0.3;
    };
    const land = (x, y) => s.biome[tile(x + (noise(x, y, 11, 11) - 0.5) * 20, y + (noise(x, y, 11, 12) - 0.5) * 20)];
    const bare = (x, y, kind) => { // 흙이 드러난 정도 (0.62 넘으면 흙)
      let v = kind === 4 ? 0 : noise(x, y, 70, 7) * 0.68 + noise(x, y, 24, 8) * 0.24 + noise(x, y, 7, 9) * 0.08;
      if (kind === 2) v -= 0.08;
      for (const q of sites) {
        const d = Math.hypot(x - q.x, y - q.y) / q.r;
        if (d < 1.6) v = Math.max(v, 0.9 - d * 0.22 + (noise(x, y, 9, 13) - 0.5) * 0.3);
      }
      return v;
    };
    return { tile, wet, land, bare };
  }
  function ground(s, snowy, cx, cy) {
    const t = terrain(s), SIZE = RE.SIZE, ox = cx * CHUNK, oy = cy * CHUNK;
    const c = make(CHUNK, CHUNK), g = c.getContext('2d'), img = g.createImageData(CHUNK, CHUNK);
    const RGB = {};
    const rgb = h => RGB[h] || (RGB[h] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
    // 한 점의 색: 단색, 또는 [세 톤, 밝기] (톤은 픽셀마다 점묘로 고른다). cat = 무엇인지 (경계 찾기용)
    let cat = 0;
    const color = (x, y, sx, sy) => {
      cat = 1;
      if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return noise(sx, sy * 2, 40, 5) > 0.55 ? '#1c2636' : '#19212f';
      const w = t.wet(x, y);
      if (w > 0.34) {
        const pal = LAND[snowy ? SNOW : t.land(x, y)], water = pal.water || WATER;
        if (w <= 0.5) { cat = w > 0.46 ? 2 : 3; return (pal.shore || SHORE)[w > 0.46 ? 0 : 1]; }
        if (s.water[t.tile(x, y)] === RE.FORD) { const pebble = noise(x, y, 4, 83) > 0.7; cat = pebble ? 4 : 5; return pebble ? '#aeb6b8' : water[2]; }
        if (w < 0.57) { cat = 6; return water[3]; }
        const deep = w + (noise(x, y, 18, 82) - 0.5) * 0.4, level = deep > 0.92 ? 0 : deep > 0.74 ? 1 : 2;
        cat = 7 + level;
        return water[level];
      }
      const kind = t.land(x, y), dirt = t.bare(x, y, kind), pal = LAND[snowy ? SNOW : kind], path = pal.dirt || DIRT, rim = pal.edge || DIRT_EDGE;
      const k = noise(x, y, 26, 1) * 0.7 + noise(x, y, 8, 2) * 0.3, shown = snowy ? SNOW : kind;
      if (dirt > 0.62) {
        if (dirt < 0.64) { cat = 10; return rim; }
        cat = 20 + shown;
        return [path, k, rim];
      }
      cat = 40 + shown;
      return [pal.base, k];
    };
    const data = new Uint32Array(img.data.buffer), packed = {};
    const word = h => packed[h] || (packed[h] = rgb(h).reduce((v, n, i) => v | (n << (i * 8)), 255 << 24));
    // 2×2 칸의 가운데를 먼저 보고, 이웃과 다른 칸(경계)만 픽셀마다 다시 계산한다. 점묘는 늘 픽셀 단위
    const HALF = CHUNK / 2, ROW = HALF + 2, seen = new Array(ROW * ROW), cats = new Uint8Array(ROW * ROW);
    const sample = (px, py, size) => color((oy + py + size / 2 + (ox + px + size / 2) / 2) / 2, (oy + py + size / 2 - (ox + px + size / 2) / 2) / 2, ox + px, oy + py);
    const pixel = (r, px, py) => {
      if (typeof r === 'string') return word(r);
      const sx = ox + px, sy = oy + py, k = r[1] + (rnd(sx, sy, 3) - 0.5) * 0.12;
      return word(r[2] && rnd(sx >> 1, sy, 4) < 0.02 ? r[2] : r[0][k < 0.42 ? 0 : k < 0.6 ? 1 : 2]);
    };
    for (let j = 0; j < ROW; j++) {
      for (let i = 0; i < ROW; i++) {
        seen[j * ROW + i] = sample((i - 1) * 2, (j - 1) * 2, 2);
        cats[j * ROW + i] = cat;
      }
    }
    for (let j = 1; j <= HALF; j++) {
      for (let i = 1; i <= HALF; i++) {
        const n = j * ROW + i, c0 = cats[n], edge = cats[n - 1] !== c0 || cats[n + 1] !== c0 || cats[n - ROW] !== c0 || cats[n + ROW] !== c0;
        for (let q = 0; q < 4; q++) {
          const px = (i - 1) * 2 + (q & 1), py = (j - 1) * 2 + (q >> 1);
          data[py * CHUNK + px] = pixel(edge ? sample(px, py, 1) : seen[n], px, py);
        }
      }
    }
    g.putImageData(img, 0, 0);

    // 장식: 땅 위 7칸 격자마다 하나씩 (조각 이음새 너머까지 같은 자리에 찍힌다)
    const corners = [[ox, oy], [ox + CHUNK, oy], [ox, oy + CHUNK], [ox + CHUNK, oy + CHUNK]];
    const xs = corners.map(([x, y]) => (y + x / 2) / 2), ys = corners.map(([x, y]) => (y - x / 2) / 2), STEP = 7;
    const px = (color, x, y, w = 1, h = 1) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
    const list = [];
    for (let j = Math.floor(Math.min(...ys) / STEP) - 2; j <= Math.max(...ys) / STEP + 2; j++) {
      for (let i = Math.floor(Math.min(...xs) / STEP) - 2; i <= Math.max(...xs) / STEP + 2; i++) {
        const wx = (i + rnd(i, j, 21)) * STEP, wy = (j + rnd(i, j, 22)) * STEP;
        const x = Math.round((wx - wy) * 2 - ox), y = Math.round(wx + wy - oy);
        if (x < -24 || x > CHUNK + 24 || y < -5 || y > CHUNK + 32 || wx < 4 || wy < 4 || wx > SIZE - 4 || wy > SIZE - 4) continue;
        list.push([y, x, wx, wy, i, j]);
      }
    }
    list.sort((a, b) => a[0] - b[0]);
    // 땅이 갈라져 빛나는 틈 (화산의 용암, 폭풍골의 번개 맞은 돌)
    const crack = (x, y, glow, hot) => {
      const parts = [[-11, 1, 7], [-5, -1, 6], [0, 1, 8], [7, 3, 6], [0, -4, 2], [1, -6, 6]];
      for (const [dx, dy, w] of parts) px(OUT, x + dx - 1, y + dy - 1, w + 2, 4);
      for (const [dx, dy, w] of parts) { px(glow, x + dx, y + dy, w, 2); px(hot, x + dx + 1, y + dy, Math.max(1, w - 3), 1); }
    };
    const pool = (x, y, color, shine) => { px(color, x - 6, y - 2, 14, 5); px(color, x - 3, y - 4, 8, 9); px(shine, x - 2, y - 2, 6, 1); };
    for (const [y, x, wx, wy, i, j] of list) {
      if (t.wet(wx, wy) > 0.32) continue;
      const kind = t.land(wx, wy), dirt = t.bare(wx, wy, kind), k = rnd(i, j, 23), shown = snowy ? SNOW : kind, pal = LAND[shown];
      if (dirt > 0.62) {
        const [dark, light] = pal.stone || (shown === SNOW ? ['#9aa3b8', '#cbd3e2'] : ['#a48a68', '#cbb491']);
        if (k < 0.07) { px(pal.edge || DIRT_EDGE, x, y + 1, 6, 1); px(dark, x, y - 1, 5, 2); px(dark, x + 1, y - 2, 3, 1); px(light, x + 1, y - 2, 2, 2); } // 둥근 잔돌
        else if (k < 0.2) px(pal.edge || DIRT_EDGE, x, y, 3, 1);
        else if (shown === 7 && k > 0.94) pool(x, y, '#3a5a78', '#a9c8e0');
        else if (dirt < 0.66 && pal.tuft > 0.2) for (let b = 0; b < 4; b++) { // 흙 가장자리로 넘어온 풀
          const tall = 2 + ((rnd(i + b, j, 28) * 5) | 0);
          px(pal.lo, x + b * 2 - 4, y - tall + 1, 2, tall);
          px(pal.base[2], x + b * 2 - 4, y - tall, 1, 2);
        }
        continue;
      }
      const edge = dirt > 0.57; // 흙길 가장자리에는 풀이 빽빽하다
      if (shown === 8 && k > 0.95) crack(x, y, '#e8541c', '#ffcc4a');
      else if (shown === 7 && k > 0.978) crack(x, y, '#8a4ae0', '#d8b0ff');
      else if (!snowy && (kind === 0 || kind === 1 || kind === 5) && rnd(i, j, 29) < (edge ? 0.09 : 0.03)) g.drawImage(plants[k > 0.8 ? 2 : k > 0.4 ? 1 : 0], x - 22, y - 31);
      else if (k < (edge ? 0.85 : pal.tuft)) {
        const blades = 2 + ((rnd(i, j, 24) * (edge ? 4 : 3)) | 0);
        for (let b = 0; b < blades; b++) {
          const bx = x + b * 3 - blades, tall = 3 + ((rnd(i + b, j, 25) * 6) | 0), lean = (b - blades / 2) * 0.35;
          for (let h = 0; h < tall; h++) px(h > tall * 0.55 ? pal.hi : pal.lo, Math.round(bx + lean * h * 0.5), y - h, h < 2 ? 2 : 1, 1);
        }
      } else if (!snowy && (kind === 0 || kind === 1 || kind === 5) && k > 0.945) { // 작은 꽃: 초원 흰색, 숲 보라, 고원 노랑
        const petal = kind === 0 ? '#fbf6e4' : kind === 1 ? '#d9c4f0' : '#ffe36a';
        for (const [dx, dy] of [[0, 0], [7, 2], [2, -5], [-6, 3]]) { // 잔꽃 무리: 테두리 없이 작게
          if (dx && rnd(i + dx, j, 26) < 0.35) continue;
          px(pal.lo, x + dx - 1, y + dy + 1, 3, 3);
          px(petal, x + dx - 2, y + dy, 5, 1);
          px(petal, x + dx - 1, y + dy - 1, 3, 3);
          px('#f2b32f', x + dx, y + dy, 1, 1);
        }
      } else if (shown === SNOW) {
        if (k > 0.9) { px('#a8b6cf', x - 6, y - 1, 14, 3); px('#f7faff', x - 4, y - 4, 10, 4); px('#ffffff', x - 2, y - 5, 5, 1); }
      } else if (pal.stone && k > 0.9) { px(OUT, x - 1, y - 3, 9, 6); px(pal.stone[0], x, y - 3, 7, 4); px(pal.stone[1], x, y - 3, 4, 2); }
      else if (kind === 4 && k > 0.78) { px('#c4a268', x, y, 8, 1); px('#f8e6bb', x + 2, y - 1, 8, 1); }
      else if (kind === 3 && k > 0.93) { pool(x, y, '#3b3a52', '#7f7aa8'); if (rnd(i, j, 27) < 0.4) { px(OUT, x - 1, y, 7, 4); px('#6f8a34', x, y, 5, 2); } }
      else if (kind === 7 && k > 0.9) pool(x, y, '#27445e', '#8fb4cc');
      else if (kind === 1 && k > 0.9) { px(OUT, x - 3, y - 4, 8, 4); px('#c04a38', x - 2, y - 4, 6, 3); px('#f3e8d0', x - 1, y - 3); px('#f3e8d0', x, y, 2, 3); }
      else if (kind === 1 && k > 0.6) px(k > 0.75 ? '#b07c38' : '#7a5230', x, y, 4, 2);
    }
    return c;
  }

  // ── 실내: 마름모 바닥 + 뒤쪽 벽 두 면 (오른쪽 위 = y 0, 왼쪽 위 = x 0) ──
  const WALL = 88;
  const FLOORS = [
    (x, y) => { const row = (y / 5) | 0, k = x + row * 13; return y % 5 < 0.6 || k % 34 < 0.7 ? '#5c3a22' : ['#b07c47', '#bb864f', '#a67342'][(row + ((k / 34) | 0)) % 3]; },
    (x, y) => { const tx = x % 16, ty = y % 16; return tx < 0.8 || ty < 0.8 ? '#5d5a55' : rnd(x >> 1, y >> 1, 41) < 0.1 ? '#86827a' : (((x / 16) | 0) + ((y / 16) | 0)) % 2 ? '#9d998f' : '#94908a'; },
    (x, y) => { const tx = x % 16, ty = y % 16, flat = (((x / 16) | 0) + ((y / 16) | 0)) % 2; return (flat ? ty % 4 < 0.7 : tx % 4 < 0.7) || tx < 0.6 || ty < 0.6 ? '#3c221c' : flat ? '#83503c' : '#6f4032'; },
  ];
  const WALLS = [ // (벽을 따라 u, 바닥에서 z)
    (u, z) => (z % 11 < 1.2 ? '#5a3a23' : rnd(u >> 2, z >> 1, 42) < 0.08 ? '#80552f' : ['#9a663a', '#a36d3f'][((z / 11) | 0) % 2]),
    (u, z) => { const row = (z / 14) | 0, gx = (u + row * 7) % 14; return z % 14 < 1.4 || gx < 0.7 ? '#4f4b45' : rnd((u + row * 7) / 14, row, 43) < 0.45 ? '#8f8a80' : '#827d73'; },
    (u, z) => (z < 30 ? (u % 8 < 0.8 || z > 27 ? '#4a2e1e' : '#80532f') : z < 33 ? '#d6a768' : u % 10 < 5 ? '#546f8c' : '#5d7a98'),
  ];
  const darker = {};
  const dim = (hex, k = 0.72) => darker[hex + k] || (darker[hex + k] = '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join(''));
  const rooms = new Map();
  function room(w, h, floor, wallc, tier) {
    const id = [w, h, floor, wallc, tier].join();
    if (rooms.has(id)) return rooms.get(id);
    const W = w * 16, H = h * 16, ax = H * 2 + 8, ay = WALL + 8, door = (w >> 1) * 16 + 8;
    const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
    const L = (u, z = 0) => [ax - 2 * u, ay + u - z], R = (u, z = 0) => [ax + 2 * u, ay + u - z], F = (x, y, z = 0) => [ax + (x - y) * 2, ay + x + y - z];
    const glass = [];
    const { img } = sprite((W + H) * 2 + 16, W + H + WALL + 20, ax, ay, g => {
      const width = g.canvas.width, data = g.createImageData(width, g.canvas.height), rgbOf = {};
      const rgb = hex => rgbOf[hex] || (dot(g, hex, 0, 0, 0, 0), rgbOf[hex] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)));
      for (let py = 0; py < g.canvas.height; py++) {
        for (let px = 0; px < width; px++) {
          const sx = px + 0.5 - ax, sy = py + 0.5 - ay, x = (sy + sx / 2) / 2, y = (sy - sx / 2) / 2;
          let color = null;
          if (on(x, y)) {
            color = FLOORS[floor](x, y);
            if (x < 5 || y < 5) color = dim(color);
            if (Math.abs(x - door) < 10 && y > H - 7) color = y > H - 2 ? '#2a1a16' : '#8f2c3c';
          } else if (on((sy - 9 + sx / 2) / 2, (sy - 9 - sx / 2) / 2)) color = x >= W ? '#4a2e1e' : '#6b4327'; // 바닥 두께
          else if (sx >= 0 && sx <= W * 2 && sx / 2 - sy > 0 && sx / 2 - sy <= WALL) color = WALLS[wallc](sx / 2, sx / 2 - sy);
          else if (sx < 0 && sx >= -H * 2 && -sx / 2 - sy > 0 && -sx / 2 - sy <= WALL) color = dim(WALLS[wallc](-sx / 2, -sx / 2 - sy), 0.8);
          if (!color) continue;
          const i = (py * width + px) * 4, c = rgb(color);
          data.data[i] = c[0];
          data.data[i + 1] = c[1];
          data.data[i + 2] = c[2];
          data.data[i + 3] = 255;
        }
      }
      g.putImageData(data, 0, 0);
      strap(g, C.deep[1], 3, L(H, WALL), L(0, WALL), R(W, WALL));
      line(g, OUT, 2, L(H, 0), L(H, WALL));
      line(g, OUT, 2, R(W, 0), R(W, WALL));
      line(g, OUT, 2, L(0, 0), L(0, WALL));
      line(g, OUT, 2, L(H, 0), L(0, 0), R(W, 0));
      line(g, OUT, 1.6, F(0, H), F(W, H), F(W, 0));
      const quad = (side, u0, u1, z0, z1, c, lw = 1.6) => cel(g, poly([side(u0, z0), side(u1, z0), side(u1, z1), side(u0, z1)]), c, 0, lw);
      for (const [side, u] of [[L, H * 0.42], [R, W * 0.2], [R, W * 0.76]]) {
        quad(side, u - 2, u + 18, 34, 68, C.wood);
        quad(side, u + 1, u + 15, 38, 64, C.glass, 1.2);
        glass.push([side(u + 1, 38), side(u + 15, 38), side(u + 15, 64), side(u + 1, 64)].map(([x, y]) => [x - ax, y - ay]));
        quad(side, u - 3, u + 19, 31, 34, C.plank, 1.2);
        if (tier >= 3) for (const k of [-3, 15]) { quad(side, u + k, u + k + 4, 36, 70, C.cloth, 1.3); line(g, C.gold[0], 2, side(u + k, 46), side(u + k + 4, 46)); }
      }
      if (tier === 0) { // 벙커: 배관과 경고 띠
        strap(g, C.metal[0], 4, L(H, 76), L(0, 76), R(W, 76));
        for (let u = 6; u < W; u += 24) quad(R, u, u + 3, 72, 80, C.slate, 1);
        for (let u = 0; u < W - 6; u += 12) quad(R, u, u + 6, 1, 6, C.gold, 0);
        for (let u = 0; u < H - 6; u += 12) quad(L, u, u + 6, 1, 6, C.gold, 0);
      } else if (tier === 2) { // 덧댄 판자, 뚫린 지붕, 거미줄, 물웅덩이
        quad(R, W * 0.5, W * 0.5 + 16, 66, 76, C.coal);
        quad(L, H * 0.7, H * 0.7 + 16, 14, 24, C.plank);
        quad(R, W * 0.56, W * 0.56 + 20, 18, 28, C.plank);
        for (const k of [10, 18]) line(g, C.bone[0], 1, L(k, WALL - 2), L(0, WALL - k), R(k, WALL - 2));
        for (const [x, y] of drips(w, h)) cel(g, oval(...F(x, y), 14, 6), [C.water[1]], 0, 1.2);
      } else { // 3단계부터: 들보와 액자
        for (let u = 14; u < W; u += 30) strap(g, C.deep[0], 3, R(u, WALL - 1), R(u, WALL - 12));
        for (let u = 14; u < H; u += 30) strap(g, C.deep[0], 3, L(u, WALL - 1), L(u, WALL - 12));
        if (tier === 4) {
          quad(L, H * 0.75, H * 0.75 + 14, 40, 60, C.gold);
          quad(L, H * 0.75 + 2, H * 0.75 + 12, 43, 57, C.green, 1);
        }
      }
    }, false);
    const out = { img, ax, ay, glass };
    rooms.set(id, out);
    return out;
  }
  // 새는 지붕 아래 물방울이 떨어지는 자리 (바닥 좌표)
  const drips = (w, h) => [[w * 16 * 0.3, 20], [w * 16 * 0.74, h * 16 * 0.55]];

  // 투명한 여백을 잘라 낸 그림 (제작창·건설창 그림)
  function crop(img) {
    const { data } = img.getContext('2d').getImageData(0, 0, img.width, img.height);
    let x0 = img.width, y0 = img.height, x1 = 0, y1 = 0;
    for (let y = 0; y < img.height; y++) {
      for (let x = 0; x < img.width; x++) {
        if (!data[(y * img.width + x) * 4 + 3]) continue;
        x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1);
      }
    }
    const c = make(x1 - x0, y1 - y0);
    c.getContext('2d').drawImage(img, -x0, -y0);
    return c;
  }

  // ── 사람: 그림만 뽑아 두고, 얼굴은 따로 오려 둔다 ──
  const hero = (look, o) => {
    const h = HD.hero(HD.LOOKS[look], o);
    for (const v of [h.front, h.back]) Object.assign(v, { walk: v.walk.map(f => f.img), idle: v.idle.map(f => f.img), blink: v.blink.img, work: v.work.img, bare: v.bare.img });
    return h;
  };
  const player = HD.LOOKS.map((_, i) => hero(i)); // 가방도 옷도 없는 기본 모습
  // 옷·가방·손에 든 것이 다른 모습은 처음 쓸 때 만든다
  const dolls = new Map();
  function doll(look, wear = '', bag = 0, tool = '', tier = 0) {
    if (!wear && !bag && !tool) return player[look];
    const key = `${look} ${wear} ${bag} ${tool} ${tier}`;
    let d = dolls.get(key);
    if (!d) dolls.set(key, d = hero(look, { wear, bag, hold: tool && inHand(tool, tier) }));
    return d;
  }

  // ── 고친 땅: 마름모 한 칸(64×32) 위에 덧그린다 ──
  const diamond = poly([[32, 0], [64, 16], [32, 32], [0, 16]]);
  const patch = draw => sprite(64, 32, 32, 16, g => { g.clip(diamond); draw(g); }, false).img;
  const soilTile = [0, 1].map(v => patch(g => { // 개간한 비옥한 땅: 검은 흙 이랑
    cel(g, diamond, ['#5b3a24'], 0, 0);
    for (let k = -3; k <= 3; k++) {
      const x = 32 + k * 9, y = 16 - k * 4.5;
      line(g, '#3d2616', 3.4, [x - 18, y - 9], [x + 18, y + 9]);
      line(g, '#7d5434', 1.4, [x - 18, y - 12], [x + 18, y + 6]);
    }
    for (let i = 0; i < 9; i++) dot(g, '#9a7048', 10 + rnd(i, v, 71) * 44, 6 + rnd(i, v, 72) * 20, 2, 2);
  }));
  const fillTile = [0, 1].map(v => patch(g => { // 흙으로 메운 땅: 다진 흙과 자갈
    cel(g, diamond, ['#a67648'], 0, 0);
    for (let i = 0; i < 22; i++) {
      const x = 4 + rnd(i, v, 73) * 56, y = 2 + rnd(i, v, 74) * 28;
      dot(g, rnd(i, v, 75) > 0.5 ? '#8a5c35' : '#c2955f', x, y, rnd(i, v, 76) > 0.7 ? 4 : 2, 2);
    }
  }));
  // 굴착기 몸통: 앞(오른쪽 아래)·뒤(오른쪽 위)를 보는 두 방향, 무한궤도 두 칸. 팔은 화면에서 관절로 긋는다
  // f = 앞, s = 오른쪽. 운전석은 왼쪽(먼 쪽), 낮은 기관실이 오른쪽이라 팔이 운전석 앞에서 움직인다
  const excavator = (() => {
    const AX = 48, AY = 56, origin = at(AX, AY);
    const view = back => (f, s, z) => (back ? origin(s, -f, z) : origin(f, s, z));
    const draw = (back, step) => sprite(96, 80, AX, AY, g => {
      const p = view(back);
      const block = (f0, s0, f1, s1, z0, z1, c) => box(g, origin, ...(back ? [s0, -f1, s1, -f0] : [f0, s0, f1, s1]), z0, z1, c);
      for (const s of [-7, 7]) { // 무한궤도: 먼 쪽부터
        block(-12, s - 2.5, 12, s + 2.5, 0, 6, C.charcoal);
        for (let f = -11 + step * 2; f < 12; f += 4) line(g, C.charcoal[2], 1.4, p(f, s - 2.5, 6), p(f, s + 2.5, 6));
        for (const f of [-8.5, 0, 8.5]) cel(g, oval(...p(f, s + 2.5, 3), 2.6, 2.6), C.metal, 1.4, 1);
      }
      block(-10, -6.5, 8, 6.5, 6, 9, C.metal);
      const glass = () => { // 운전석: 보이는 두 면에 창
        const [u0, v0, u1, v1] = back ? [-7, -5, 0.5, 6] : [-6, -7, 5, 0.5];
        face(g, [origin(u0 + 1.2, v1, 16), origin(u1 - 1.2, v1, 16), origin(u1 - 1.2, v1, 27), origin(u0 + 1.2, v1, 27)], C.glass[0], 1.3);
        face(g, [origin(u1, v0 + 1.2, 16), origin(u1, v1 - 1.2, 16), origin(u1, v1 - 1.2, 27), origin(u1, v0 + 1.2, 27)], C.glass[1], 1.3);
        line(g, C.glass[2], 1.4, origin(u0 + 2.5, v1, 25), origin(u0 + 4.5, v1, 19));
      };
      const parts = {
        weight: () => block(-12, -7, -7, 7, 9, 18, C.gold),
        exhaust: () => block(-10, 3, -8, 5, 18, 26, C.charcoal),
        cab: () => { block(-6, -7, 5, 0.5, 9, 29, C.gold); glass(); block(-7, -8, 6, 1.5, 29, 31, C.gold); },
        hood: () => { block(-7, 0.5, 3, 7, 9, 15, C.gold); for (const f of [-4.5, -2.5, -0.5]) line(g, C.gold[1], 1.3, p(f, 7, 10.5), p(f, 7, 13.5)); },
        mount: () => block(3, 0.5, 8, 4.5, 9, 13, C.metal),
      };
      for (const k of back ? ['mount', 'cab', 'hood', 'weight', 'exhaust'] : ['weight', 'exhaust', 'cab', 'hood', 'mount']) parts[k]();
    }).img;
    const off = (back, f, s, z) => { const [x, y] = view(back)(f, s, z); return [x - AX, y - AY]; };
    return [0, 1].map(back => ({
      img: [draw(back, 0), draw(back, 1)], ax: AX, ay: AY,
      foot: off(back, 6.5, 2.5, 0), // 붐이 달린 곳 바로 아래 땅
      seat: off(back, back ? -6 : -0.5, back ? -3.25 : 0.5, 21.5), pipe: off(back, -9, 4, 27), // 운전석 창 가운데, 배기관 끝
    }));
  })();
  const faces = player.map(h => {
    const c = make(40, 40);
    c.getContext('2d').drawImage(h.front.idle[0], -13, 4);
    return c;
  });
  const backFaces = player.map(h => { const c = make(40, 40); c.getContext('2d').drawImage(h.back.idle[0], -13, 4); return c; });

  // ── ART 에 덮어쓴다 ──
  // 칸에 놓는 그림과 그 칸 가운데가 그림 안에서 어디인지
  const at2 = (img, ax, ay) => ({ img, ax, ay });
  const place = {
    road: at2(roads[10], 36, 20), bridge: at2(bridge, 36, 24), spikes: at2(spikes, 40, 32), farm: at2(farm[2], 36, 34),
    fence: at2(rails[10], 42, 48), wall: at2(wall[10], 42, 46), gate: at2(gate[0][0], 42, 48), flag: at2(flag[0], 24, 90), sapling: at2(sapling[0], 28, 52),
    quarry: at2(quarry[1], 48, 76), ballista: at2(ballista, 56, 80), firepot: at2(firepot, 32, 46), campfire: at2(fire[0], 32, 50), torch: at2(torch[0], 16, 70), tower: at2(tower, 64, 150),
    bench: at2(bench, 48, 52), furnace: at2(furnace[0], 42, 66), bed, table, chair, rug, lamp, plant, chest, stove, shelf, tank: tank[0], trophy,
  };
  const build = Object.fromEntries(Object.entries(place).map(([k, v]) => [k, crop(v.img)]));
  Object.assign(ART, {
    CHUNK, ground, terrain, trees, oldtree, rocks, stones, ore, bushes, debris, branch, pebble, reed, cabin, cabinSnow, bunker, cellar, garden,
    rails, wall, gate, fire, embers, torch, bench, furnace, spikes, tower, ballista, firepot, bridge, roads, flag, sapling, farm, quarry, crate,
    place, tank, fixtures: { pump, barrel, hearth }, mobs, armFrame, build, room, drips, player, faces, backFaces, doll, soilTile, fillTile, excavator,
  });
})();

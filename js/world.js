'use strict';
// 새 화풍의 세상: 바닥(화면 좌표 조각), 자연물, 건물, 가구, 몬스터, 도구. ART 의 예전 그림을 덮어쓴다
(() => {
  const { C, OUT, rnd, noise, make, P, oval, poly, cel, line, strap, dot, sprite } = HD;
  const at = (ox, oy) => (u, v, z = 0) => [ox + (u - v) * 2, oy + u + v - z]; // u 오른쪽 아래, v 왼쪽 아래, z 위
  const face = (g, pts, color, lw = 1.6) => cel(g, poly(pts), [color], 0, lw);
  // 가구 방향: (u, v) 를 90도씩 돌린다
  const TURN = [(u, v) => [u, v], (u, v) => [-v, u], (u, v) => [-u, -v], (u, v) => [v, -u]];
  const turned = (p, r) => {
    if (!r) return p;
    const q = (u, v, z) => p(...TURN[r](u, v), z);
    q.turn = TURN[r];
    q.base = p;
    return q;
  };
  function box(g, p, u0, v0, u1, v1, z0, z1, c, lw = 1.6) {
    if (p.turn) { // 돌린 상자도 보이는 세 면은 같다: 돌린 자리의 범위를 새로 잡는다
      const [a, b] = p.turn(u0, v0), [x, y] = p.turn(u1, v1);
      return box(g, p.base, Math.min(a, x), Math.min(b, y), Math.max(a, x), Math.max(b, y), z0, z1, c, lw);
    }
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
  // 잔해 = 정체 모를 상자. 흙에 반쯤 묻혔고 틈으로 빛이 샌다. 0 사슬로 봉인, 1 뚜껑이 들려 있다
  const debris = [0, 1].map(v => both(snow => sprite(80, 68, 40, 50, g => {
    const p = at(40, 45), steel = (w, ...pts) => strap(g, C.metal[0], w, ...pts);
    cel(g, P('M5 49 Q14 36 40 39 Q66 35 76 49 Q62 63 40 63 Q18 62 5 49 Z'), snow ? C.snow : C.deep, 3); // 파헤쳐진 흙
    box(g, p, -9, -6, 9, 6, -2, 11, C.wood);
    for (const z of [3, 7]) line(g, C.wood[1], 1.2, p(-9, 6, z), p(9, 6, z), p(9, -6, z));
    const lift = v ? 9 : 4.4; // 틈
    face(g, [p(-9, 6, 11), p(9, 6, 11), p(9, 6, 11 + lift), p(-9, 6, 11 + lift)], v ? '#241819' : '#ffe27a', v ? 1.2 : 0.6);
    face(g, [p(9, -6, 11), p(9, 6, 11), p(9, 6, 11 + lift), p(9, -6, 11 + lift)], v ? '#3c2b2c' : '#f7a531', v ? 1.2 : 0.6);
    if (v) { // 어둠 속에 번뜩이는 것과 비어져 나온 지도
      for (const [u, z, c] of [[-5, 13, '#ffe27a'], [-2, 14.5, '#f7a531'], [1.5, 12.6, '#ffe27a']]) { const [x, y] = p(u, 6.2, z); cel(g, oval(x, y, 2.6, 1.6), [c], 0, 1); }
      face(g, [p(3, 6.6, 13), p(8, 6.6, 15), p(8, 9.4, 4), p(3, 9.4, 3)], C.bone[0], 1.4);
      line(g, C.red[0], 1.4, p(4, 8, 10), p(7, 8.6, 7));
    }
    const top = 11 + lift;
    box(g, p, -9.6, -6.6, 9.6, 6.6, top, top + 4.4, C.plank);
    box(g, p, -9.6, -3.6, 9.6, 3.6, top + 4.4, top + 8, C.plank);
    for (const u of [-6, 6]) {
      steel(3, p(u, 6.2, -1), p(u, 6.2, 10.6));
      steel(3, p(u, 6.8, top), p(u, 6.8, top + 4.4), p(u, 3.8, top + 8), p(u, -3.6, top + 8));
    }
    if (!v) { // 사슬과 자물쇠
      for (let i = 0; i <= 11; i++) {
        const [x, y] = p(-9.4 + i * 1.7, 7.2, 10 - Math.sin((i / 11) * Math.PI) * 5);
        cel(g, oval(x, y, 2.8, 1.9, i % 2 ? 1 : -0.2), C.steel, 1, 1.2);
      }
    }
    const [lx, ly] = p(v ? -4 : 0, 7.4, v ? 6 : 6.4);
    cel(g, P(`M${lx - 6} ${ly - 4} L${lx + 6} ${ly - 4} L${lx + 5} ${ly + 5} L${lx} ${ly + 9} L${lx - 5} ${ly + 5} Z`), v ? C.rust : C.gold, 2);
    cel(g, oval(lx, ly, 1.9), [OUT], 0, 0);
    cel(g, poly([[lx - 1, ly + 1], [lx + 1, ly + 1], [lx + 1.8, ly + 5.4], [lx - 1.8, ly + 5.4]]), [OUT], 0, 0);
    cel(g, P('M8 53 Q16 45 26 52 Q34 55 40 59 Q26 63 14 60 Z'), snow ? C.snow : C.boot, 2.4); // 앞을 덮은 흙
    cel(g, P('M52 58 Q62 49 72 53 Q68 61 58 61 Z'), snow ? C.snow : C.boot, 2.4);
    if (v) { // 곁의 해골: 누가 먼저 왔었다
      cel(g, oval(68, 52, 6, 5), C.bone, 2, 1.4);
      for (const x of [66, 70]) cel(g, oval(x, 52, 1.4), [OUT], 0, 0);
      strap(g, C.bone[0], 2, [56, 60], [70, 61]);
    } else {
      strap(g, C.bone[0], 2.2, [10, 40], [20, 36]);
      for (const [x, y] of [[9, 39], [10, 42], [20, 34], [22, 37]]) cel(g, oval(x, y, 2), C.bone, 1, 1);
    }
    if (snow) for (const [x, y, w] of [[34, 18, 9], [50, 24, 7], [16, 52, 7]]) cel(g, oval(x, y + (v ? -5 : 1), w, 3), C.snow, 1.4, 1);
  })));
  // 쇠덫: [벌린, 다문]. 톱니 턱 두 짝, 옆의 용수철, 말뚝 사슬
  const jaws = (g, cx, cy, rx, ry, dir) => Array.from({ length: 11 }, (_, i) => { const t = (Math.PI * i) / 10; return [cx - rx * Math.cos(t), cy + dir * ry * Math.sin(t)]; });
  const tooth = (g, [x, y], dx, dy, c) => cel(g, poly([[x - dy * 0.3, y + dx * 0.3], [x + dx, y + dy], [x + dy * 0.3, y - dx * 0.3]]), c, 1, 1.1);
  const snare = [0, 1].map(shut => sprite(72, 52, 32, 32, g => {
    g.fillStyle = 'rgba(20, 14, 10, .3)';
    g.fill(oval(32, 36, 27, 10));
    for (let k = 0; k < 4; k++) cel(g, oval(52 + k * 3.6, 36 + k * 2.6, 2.8, 1.8, 0.6), C.metal, 1, 1.1); // 사슬
    face(g, [[64, 44], [68, 42], [69, 49], [66, 50]], C.wood[0], 1.4); // 말뚝
    const coil = x => { for (let k = 0; k < 3; k++) strap(g, C.metal[0], 1.8, [x - 4, 26 + k * 4.6], [x + 4, 29 + k * 4.6]); };
    strap(g, C.metal[0], 3, [9, 32], [55, 32]); // 바닥 틀
    if (!shut) {
      for (const dir of [-1, 1]) {
        const pts = jaws(g, 32, 32, 21, 11, dir);
        strap(g, C.metal[0], 3.2, ...pts);
        for (let i = 1; i < 10; i++) tooth(g, pts[i], (32 - pts[i][0]) * 0.1, -6, C.steel);
      }
      cel(g, oval(32, 32, 9, 4.6), C.rust, 1.6, 1.4); // 밟는 판
      line(g, C.rust[1], 1.4, [25, 32], [39, 32]);
      dot(g, C.steel[2], 30, 29, 4, 2);
    } else {
      for (const [cy, rx, ry, c, skip] of [[32, 18, 23, C.metal, 0], [36, 20, 20, C.steel, 1]]) {
        const pts = jaws(g, 32, cy, rx, ry, -1);
        strap(g, c[0], 3.6, ...pts);
        for (let i = 1 + skip; i < 10; i += 2) {
          const dx = 32 - pts[i][0], dy = cy - pts[i][1], k = 8 / (Math.hypot(dx, dy) || 1);
          tooth(g, pts[i], dx * k, dy * k, c);
        }
      }
      for (const [x, y] of [[27, 39], [36, 41]]) cel(g, oval(x, y, 2.4, 1.2), C.red, 1, 0);
      dot(g, C.red[0], 31, 22, 2, 4);
    }
    coil(9);
    coil(55);
  }));
  // 나뭇가지: 가늘게 갈라진 마른 가지 두 대가 엇갈려 떨어져 있다. 통나무처럼 굵지 않게
  const branch = both(snow => sprite(64, 44, 32, 30, g => {
    g.fillStyle = 'rgba(20, 14, 10, .3)';
    g.fill(oval(33, 33, 25, 6));
    const twigs = (color, w, paths) => {
      for (const [p, k] of paths) line(g, OUT, w * k + 2, ...p);
      for (const [p, k] of paths) line(g, color, w * k, ...p);
    };
    twigs(C.deep[2], 2.2, [[[[11, 23], [20, 27], [30, 26], [43, 32], [55, 34]], 1], [[[20, 27], [22, 19]], 0.6], [[[30, 26], [34, 20], [33, 16]], 0.6], [[[43, 32], [45, 38]], 0.6]]);
    twigs(C.wood[0], 3.2, [
      [[[9, 36], [18, 32], [26, 33], [35, 27], [46, 25], [53, 20]], 1],
      [[[18, 32], [15, 25], [17, 19]], 0.55], [[[35, 27], [31, 21], [27, 18]], 0.55],
      [[[46, 25], [47, 17], [51, 12]], 0.6], [[[46, 25], [55, 27], [60, 25]], 0.55], [[[26, 33], [32, 38]], 0.5],
    ]);
    line(g, C.wood[2], 1.2, [11, 35], [18, 31], [25, 32], [34, 26], [45, 24]);
    for (const [x, y] of [[21, 32], [39, 27]]) dot(g, C.wood[1], x, y, 3, 2); // 옹이
    for (const [x, y, a, c] of [[17, 17, -1.1, C.straw], [52, 11, 0.7, C.leaf2], [61, 24, 0.1, C.straw], [26, 16, -0.4, C.leaf2]]) cel(g, oval(x, y, 3.4, 1.8, a), snow ? C.snow : c, 1.2, 1.1);
    if (snow) for (const [x, y] of [[23, 30], [41, 23]]) cel(g, oval(x, y, 5, 2, -0.3), C.snow, 1, 1);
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
      house(g, p, stage, snow);
    });
  }
  // 2 임시 지붕(덧댄 판자·천막) → 3 통나무집(지붕널·덧창·꽃상자·빗물통) → 4 돌벽 거점(돌굴뚝·지붕창·쇠문·등불)
  function house(g, p, stage, snow) {
    const H = 56, top = H + 28, eave = H - 3;
    const L = (u, z) => p(u, 24, z), R = (v, z) => p(24, v, z); // 보이는 두 벽: 앞(왼쪽)·옆(오른쪽)
    const quad = (W, a, b, z0, z1, c, lw = 1) => face(g, [W(a, z0), W(b, z0), W(b, z1), W(a, z1)], c, lw);
    const lump = (x, y, rx, ry, c, lw = 1.3) => cel(g, oval(x, y, rx, ry), c, 1.6, lw);
    const logEnd = (x, y, r = 4.6) => { lump(x, y, r, r, C.plank); lump(x, y, r * 0.45, r * 0.45, C.tan, 1); };
    const walls = [[L, -24, 24, 0], [R, 24, -24, 1]]; // [면, 시작, 끝, 그늘]
    const pick = (list, a, b) => list[Math.floor(rnd(a, b, 61 + stage) * list.length)];
    for (const [W, a, b, side] of walls) {
      const span = (i, n) => a + (b - a) * i / n;
      if (stage === 2) { // 제각각인 판자
        for (let z = 0; z < H; z += 8) {
          let from = 0;
          while (from < 12) {
            const to = Math.min(12, from + 3 + Math.floor(rnd(z, from + side * 20, 62) * 5));
            quad(W, span(from, 12), span(to, 12), z, z + 8, side ? pick([C.wood[1], C.deep[0], C.deep[2]], z, from) : pick([C.wood[0], C.plank[1], C.deep[2]], z, from + 7));
            dot(g, C.coal[0], ...W(span(from + 0.4, 12), z + 4), 2, 2);
            from = to;
          }
        }
      } else if (stage === 3) { // 돌 기초 + 통나무
        for (let z = 8; z < H; z += 8) {
          quad(W, a, b, z, z + 8, side ? C.wood[1] : C.wood[0], 1.4);
          line(g, side ? C.wood[0] : C.wood[2], 1.8, W(a, z + 6), W(b, z + 6));
          line(g, side ? C.deep[1] : C.wood[1], 1.6, W(a, z + 1.5), W(b, z + 1.5));
          for (let k = 0; k < 2; k++) { const at = 0.15 + rnd(z, k + side * 5, 63) * 0.7; line(g, C.deep[1], 1.2, W(a + (b - a) * at, z + 3.5), W(a + (b - a) * (at + 0.08), z + 4)); }
        }
        for (let i = 0; i < 6; i++) quad(W, span(i, 6), span(i + 1, 6), 0, 8, side ? pick([C.stone[1], C.rock[1]], i, 1) : pick([C.stone[0], C.rock[0], C.stone[2]], i, 2), 1.4);
      } else { // 돌 아랫벽 + 회벽과 뼈대
        quad(W, a, b, 26, H, side ? C.canvas[1] : C.cream[0], 1.6);
        for (let i = 0; i <= 4; i++) line(g, C.deep[side ? 1 : 0], 3.2, W(span(i, 4), 26), W(span(i, 4), H));
        for (let i = 0; i < 4; i += 3) line(g, C.deep[side ? 1 : 0], 2.6, W(span(i, 4), i ? H : 26), W(span(i + 1, 4), i ? 26 : H));
        line(g, C.deep[side ? 1 : 0], 3.6, W(a, H - 1), W(b, H - 1));
        for (let row = 0; row < 4; row++) for (let i = -1; i < 6; i++) {
          const from = Math.max(0, i + (row % 2) / 2), to = Math.min(6, i + 1 + (row % 2) / 2);
          if (to <= from) continue;
          quad(W, span(from, 6), span(to, 6), row * 6.5, row * 6.5 + 6.5, side ? pick([C.stone[1], C.rock[1], C.metal[1]], row, i + 9) : pick([C.stone[0], C.rock[0], C.stone[2]], row, i + 9), 1.3);
        }
        line(g, C.deep[1], 3, W(a, 26), W(b, 26));
      }
    }
    // 박공
    face(g, [p(24, -24, H), p(24, 24, H), p(24, 0, H + 26)], stage === 4 ? C.canvas[1] : C.wood[1], 2);
    if (stage === 4) { line(g, C.deep[1], 3, p(24, 0, H), p(24, 0, H + 25)); line(g, C.deep[1], 2.4, p(24, -12, H), p(24, 0, H + 14)); line(g, C.deep[1], 2.4, p(24, 12, H), p(24, 0, H + 14)); }
    else for (let z = H + 6; z < H + 22; z += 6) line(g, C.deep[1], 1.4, R(24 - (z - H) * 0.92, z), R(-24 + (z - H) * 0.92, z));
    // 문
    if (stage === 2) { // 천막 문
      quad(L, -8, 8, 0, 34, C.coal[1], 2);
      face(g, [L(-7, 33), L(3, 33), L(1, 16), L(5, 1), L(-7, 1)], C.canvas[1], 1.4);
      for (const u of [-4, 0]) line(g, C.canvas[0], 1.4, L(u, 32), L(u + 1, 4));
      line(g, C.straw[1], 2, L(-9, 34), L(9, 34));
    } else {
      face(g, [L(-9, 0), L(9, 0), L(9, 33), L(5, 38), L(-5, 38), L(-9, 33)], stage === 4 ? C.stone[2] : C.plank[2], 2);
      face(g, [L(-6.5, 0), L(6.5, 0), L(6.5, 31), L(3.5, 35), L(-3.5, 35), L(-6.5, 31)], stage === 4 ? C.deep[1] : C.tan[0], 1.6);
      for (const u of [-2.5, 2]) line(g, stage === 4 ? C.coal[0] : C.tan[1], 1.4, L(u, 1), L(u, 34));
      for (const z of [9, 24]) { strap(g, C.metal[1], 2.6, L(-6, z), L(3, z)); for (const u of [-5, -1, 2]) dot(g, C.steel[0], L(u, z)[0], L(u, z)[1] - 1, 2, 2); }
      lump(...L(3.5, 16), 2.2, 2.6, C.gold, 1);
      box(g, p, -10, 24.5, 10, 30, 0, 3, stage === 4 ? C.stone : C.plank); // 디딤돌
    }
    // 창
    const pane = (W, a, b, z0, z1) => {
      quad(W, a - 1.5, b + 1.5, z0 - 2, z1 + 2, C.deep[1], 1.6);
      quad(W, a, b, z0, z1, C.gold[0], 1.2);
      quad(W, a, b, z0, z0 + (z1 - z0) * 0.4, C.fire[0], 0);
      line(g, C.gold[2], 2, W(a + 1.2, z1 - 3), W(a + 3, z1 - 7));
      line(g, C.deep[1], 1.8, W((a + b) / 2, z0), W((a + b) / 2, z1));
      line(g, C.deep[1], 1.8, W(a, (z0 + z1) / 2), W(b, (z0 + z1) / 2));
    };
    const bloom = (W, a, b, z) => { // 꽃상자
      quad(W, a - 2, b + 2, z - 6, z, C.tan[0], 1.4);
      for (let i = 0; i <= 4; i++) { const [x, y] = W(a + (b - a) * i / 4, z + 1); lump(x, y, 3.2, 2.8, C.leaf, 1); dot(g, [C.red[2], C.gold[2], C.cream[2]][i % 3], x - 1, y - 3, 3, 3); }
    };
    if (stage === 2) {
      pane(L, 12, 19, 18, 32);
      strap(g, C.plank[0], 3, L(11, 17), L(20, 33));
      quad(R, -7, 7, 20, 36, C.coal[1], 2);
      strap(g, C.plank[0], 3.4, R(-9, 22), R(9, 33));
      strap(g, C.plank[1], 3.4, R(-9, 34), R(9, 24));
    } else {
      const z0 = stage === 4 ? 30 : 22, z1 = stage === 4 ? 46 : 39;
      for (const [W, a, b] of [[L, 12, 19], [L, -19, -12], [R, -6, 6]]) {
        pane(W, a, b, z0, z1);
        if (stage === 3) for (const [from, to] of [[a - 5, a - 1.8], [b + 1.8, b + 5]]) { quad(W, from, to, z0 - 1, z1 + 1, C.green[0], 1.4); line(g, C.green[1], 1.2, W(from, (z0 + z1) / 2), W(to, (z0 + z1) / 2)); }
        else for (const k of [0.25, 0.75]) line(g, C.metal[1], 1.6, W(a + (b - a) * k, z0), W(a + (b - a) * k, z1));
        if (stage === 3) bloom(W, a, b, z0 - 2);
      }
    }
    // 모서리
    if (stage === 3) for (let z = 12; z < H; z += 8) { logEnd(...p(-24, 26, z)); logEnd(...p(26, 24, z)); logEnd(...p(26, -24, z)); }
    else for (const [u, v] of [[-24, 24], [24, 24], [24, -24]]) post(g, p, u, v, 0, H + 1, stage === 4 ? 2.8 : 2.2, stage === 4 ? C.stone : C.deep);
    // 지붕: 용마루는 u 축
    const slope = (u, k) => p(u, 29 * k, top + (eave - top) * k); // k = 0 용마루 → 1 처마
    const base = stage === 2 ? C.canvas : stage === 4 ? C.slate : C.cloth;
    face(g, [p(-28, 0, top), p(28, 0, top), p(28, -28, eave), p(-28, -28, eave)], base[1], 2);
    cel(g, poly([slope(-29, 0), slope(29, 0), slope(29, 1), slope(-29, 1)]), base, 4, 2.2);
    if (stage === 2) { // 바느질·덧댄 천·붙잡는 밧줄
      for (const [u, k, w, c] of [[-22, 0.25, 13, C.tan], [-4, 0.55, 15, C.olive], [12, 0.15, 11, C.coral], [16, 0.6, 10, C.gray]]) {
        face(g, [slope(u, k), slope(u + w, k), slope(u + w, k + 0.3), slope(u, k + 0.3)], c[0], 1.4);
        for (let i = 1; i < w; i += 3) dot(g, C.cream[2], ...slope(u + i, k + 0.02), 2, 2);
      }
      for (const u of [-18, 2, 22]) { strap(g, C.straw[0], 2, slope(u, 0), slope(u, 1.06)); lump(...slope(u, 1.1), 3.4, 3, C.stone); }
    } else for (let row = 6; row >= 0; row--) { // 지붕널: 처마부터 용마루로 겹쳐 올린다
      const k0 = row / 7, k1 = k0 + 1.25 / 7;
      for (let u = -29 - (row % 2) * 3; u < 29; u += 6) {
        const a = Math.max(-29, u), b = Math.min(29, u + 6), c = pick([base[0], base[0], base[1], base[2]], row, u + 40);
        if (b - a > 1) face(g, [slope(a, k0), slope(b, k0), slope(b, k1 - 0.035), slope((a + b) / 2, k1), slope(a, k1 - 0.035)], c, 1.1);
      }
    }
    strap(g, stage === 4 ? C.metal[0] : C.wood[0], 4, p(-30, 0, top), p(30, 0, top));
    strap(g, C.wood[0], 3.4, slope(29, 0), slope(29, 1.02));
    strap(g, C.wood[1], 3.4, slope(-29, 0), slope(-29, 1.02));
    strap(g, C.wood[1], 3, slope(-29, 1), slope(29, 1));
    if (stage === 4) { // 돌굴뚝·지붕창·깃발
      for (let z = H + 6; z < H + 50; z += 7) box(g, p, 8, -16, 18, -6, z, z + 7, [pick(C.stone, z, 1), C.stone[1], C.stone[2]], 1.3);
      box(g, p, 6.5, -17.5, 19.5, -4.5, H + 50, H + 54, C.rock);
      const [dx, dy] = slope(-8, 0.55);
      face(g, [[dx - 14, dy + 1], [dx + 12, dy + 14], [dx + 12, dy - 2], [dx - 1, dy - 19], [dx - 14, dy - 15]], C.wood[0], 1.8);
      face(g, [[dx - 8, dy - 9], [dx + 6, dy - 2], [dx + 6, dy + 8], [dx - 8, dy + 1]], C.gold[0], 1.4);
      line(g, C.deep[1], 1.6, [dx - 1, dy - 6], [dx - 1, dy + 4]);
      face(g, [[dx - 18, dy - 15], [dx - 1, dy - 25], [dx + 17, dy - 3], [dx + 12, dy], [dx - 1, dy - 19], [dx - 15, dy - 11]], C.metal[0], 1.8);
      const [fx, fy] = p(-28, 0, top);
      strap(g, C.deep[0], 2, [fx, fy], [fx, fy - 24]);
      face(g, [[fx + 1, fy - 24], [fx + 20, fy - 18], [fx + 1, fy - 11]], C.red[0], 1.6);
    } else if (stage === 3) box(g, p, 9, -14, 16, -7, H + 8, H + 36, C.rust); // 연통
    // 집 둘레: 지붕보다 앞에 선 것들
    const barrel = (u, v, c, water) => {
      const [x, y] = p(u, v);
      face(g, [[x - 11, y - 22], [x + 11, y - 22], [x + 13, y - 11], [x + 10, y + 1], [x - 10, y + 1], [x - 13, y - 11]], c[0], 1.8);
      for (const k of [-4, 3]) line(g, c[1], 1.3, [x + k, y - 21], [x + k * 1.1, y]);
      for (const k of [-17, -5]) strap(g, C.metal[0], 2, [x - 12, y + k], [x + 12, y + k]);
      lump(x, y - 22, 11, 4.4, water ? C.water : c, 1.6);
    };
    const lantern = u => {
      const [x, y] = L(u, 30);
      g.fillStyle = 'rgba(255, 200, 90, .28)';
      g.fill(oval(x, y + 5, 13, 13));
      line(g, C.metal[1], 2, [x + 2, y - 6], [x, y]);
      face(g, [[x - 4, y], [x + 4, y], [x + 4, y + 11], [x - 4, y + 11]], C.gold[2], 1.6);
      face(g, [[x - 5, y - 1], [x, y - 5], [x + 5, y - 1]], C.metal[0], 1.4);
    };
    const pile = (u, v) => { for (const [dv, z] of [[0, 4], [-6, 4], [-12, 4], [-3, 11], [-9, 11], [-6, 18]]) logEnd(...p(u, v + dv, z), 6); };
    if (stage === 2) {
      box(g, p, -28, 24, -18, 32, 0, 13, C.plank);
      line(g, C.plank[1], 1.6, p(-28, 32, 1), p(-18, 32, 12));
      lump(...p(19, 29, 6), 9, 8, C.canvas, 1.6);
      lump(...p(19, 29, 13), 3, 3, C.tan, 1.2);
      pile(29, -6);
    } else {
      lantern(stage === 4 ? -10.5 : 11);
      if (stage === 4) lantern(10.5);
      barrel(-23, 27, C.deep, true); // 빗물통
      strap(g, C.metal[0], 3, slope(-25, 1.02), p(-24, 29, 26));
      pile(30, -5);
      if (stage === 4) { barrel(29, 9, C.plank, false); box(g, p, 17, 26, 25, 33, 0, 10, C.wood); }
    }
    if (snow) {
      cel(g, poly([p(-28, 0, top + 2), p(28, 0, top + 2), slope(28, 0.45), slope(14, 0.3), slope(0, 0.52), slope(-14, 0.3), slope(-28, 0.48)]), C.snow, 3, 1.6);
      for (let u = -26; u < 28; u += 8) cel(g, poly([p(u, 29, eave), p(u + 3, 29, eave), p(u + 1.5, 29, eave - 9)]), C.snow, 1, 1);
    }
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
  // 가시 덫: 나무 틀 두른 구덩이에 쇠촉 말뚝
  const spikes = sprite(80, 56, 40, 32, g => {
    const p = at(40, 32);
    face(g, [p(-8, -8), p(8, -8), p(8, 8), p(-8, 8)], C.deep[1], 1.6);
    face(g, [p(-5.5, -5.5), p(5.5, -5.5), p(5.5, 5.5), p(-5.5, 5.5)], C.coal[1], 0);
    const beam = (u0, v0, u1, v1) => box(g, p, u0, v0, u1, v1, 0, 4, C.wood, 1.4);
    beam(-8, -8, 8, -6);
    beam(-8, -6, -6, 8);
    // 뒤에서 앞으로. 바깥 말뚝은 밖을 향해 눕는다
    for (const [u, v, lean, h] of [[-3.5, -3.5, -4, 17], [-4.5, 1, -7, 15], [1.5, -4, 3, 17], [0, 0.5, 0, 19], [-2, 4.5, -5, 15], [5, -2, 7, 16], [4.5, 2.5, 6, 16], [2.5, 5, 2, 15]]) {
      const [x, y] = p(u, v), tx = x + lean, ty = y - h;
      cel(g, poly([[x - 3.4, y], [tx - 1.6, ty + 6], [tx + 1.6, ty + 6], [x + 3.4, y]]), C.plank, 1.6, 1.4);
      cel(g, poly([[tx - 2.8, ty + 7], [tx + lean * 0.2, ty - 1], [tx + 2.8, ty + 7]]), C.steel, 1.2, 1.3);
      line(g, C.straw[0], 2, [x - 2.6, y - 4], [x + 2.6, y - 5]); // 묶은 새끼줄
    }
    beam(6, -6, 8, 8);
    beam(-6, 6, 6, 8);
    for (const [u, v] of [[-7, -7], [7, -7], [-7, 7], [7, 7]]) { const [x, y] = p(u, v, 4); dot(g, C.steel[2], x - 1, y - 1, 3, 2); }
  }).img;
  const tower = sprite(128, 184, 64, 150, g => {
    const p = at(64, 150);
    g.translate(64, 150); g.scale(0.66, 0.66); g.translate(-64, -150);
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
    g.translate(56, 80); g.scale(0.62, 0.62); g.translate(-56, -80); // 사람 허리 높이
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
  // 보물 상자: 둥근 뚜껑 + 금 띠 + 자물쇠. a = 길이 반, b = 폭 반, h = 몸통 높이, r = 뚜껑 높이
  function coffer(g, p, a, b, h, r) {
    const arc = u => Array.from({ length: 9 }, (_, i) => { const t = Math.PI * (1 - i / 8); return p(u, b * Math.cos(t), h + r * Math.sin(t)); }); // 뒤 → 앞
    const left = arc(-a), right = arc(a);
    box(g, p, -a, -b, a, b, 0, h, C.wood, 1.8);
    for (let i = 0; i < 8; i++) face(g, [left[i], right[i], right[i + 1], left[i + 1]], C.plank[i < 2 ? 1 : i < 5 ? 2 : 0], 0);
    for (const i of [3, 6]) line(g, C.plank[1], 1, left[i], right[i]); // 널빤지 이음새
    line(g, OUT, 1.8, ...left);
    line(g, OUT, 1.8, left[1], right[1]);
    face(g, right, C.plank[1], 1.8);
    for (const u of [-a * 0.62, a * 0.62]) strap(g, C.gold[0], 2.4, p(u, b, 1), ...arc(u).slice(1).reverse()); // 세로 금 띠
    strap(g, C.gold[0], 2.4, p(-a, b, h), p(a, b, h), p(a, -b, h)); // 뚜껑 테
    strap(g, C.gold[0], 2.2, p(-a, b, 1), p(a, b, 1), p(a, -b, 1));
    cel(g, poly([p(-2.4, b, h - 6), p(2.4, b, h - 6), p(2.4, b, h + 2), p(-2.4, b, h + 2)]), C.gold, 1.4, 1.6);
    dot(g, OUT, p(0, b, h - 2)[0] - 1, p(0, b, h - 2)[1] - 2, 2, 4); // 열쇠 구멍
  }
  const crate = sprite(72, 64, 36, 42, g => coffer(g, at(36, 42), 9, 7, 13, 8));

  // ── 실내 가구 ──
  // turn(r) = r(0~3) 방향 그림. 그리는 함수는 r 로 앞면이 보이는지(0·3) 안다
  const piece = (w, h, ay, draw) => {
    const make = r => sprite(w, h, w / 2, ay, g => draw(g, turned(at(w / 2, ay), r), r));
    const views = [make(0)];
    views[0].turn = r => views[r] || (views[r] = make(r));
    return views[0];
  };
  const depth = (r, u, v) => { const [a, b] = TURN[r](u, v); return a + b; }; // 클수록 앞 (나중에 그린다)
  const bed = piece(104, 84, 52, (g, p, r) => {
    const head = () => box(g, p, -12, -8, -10, 8, 0, 26, C.deep), far = depth(r, -11, 0) < 0;
    if (far) head();
    box(g, p, -11, -8, 11, 8, 0, 9, C.wood);
    box(g, p, -10, -7, 10, 7, 9, 14, C.cream);
    const cover = [[depth(r, 4.2, 0), () => box(g, p, -2, -7.4, 10.4, 7.4, 12, 16, C.coral)], [depth(r, -7, 0), () => box(g, p, -9, -5, -5, 5, 14, 18, C.snow)]];
    for (const [, draw] of cover.sort((a, b) => a[0] - b[0])) draw();
    if (!far) head();
  });
  const legs = (r, n) => [[-n, -n], [n, -n], [-n, n], [n, n]].sort((a, b) => depth(r, ...a) - depth(r, ...b)); // 뒤 다리부터
  const table = piece(80, 68, 44, (g, p, r) => {
    for (const [u, v] of legs(r, 5)) post(g, p, u, v, 0, 15, 1.2, C.deep);
    box(g, p, -7, -7, 7, 7, 14, 19, C.plank, 1.8);
    cel(g, oval(...p(0, 1, 22), 6, 3.4), C.cream, 1.6);
    cel(g, oval(...p(-2, -3, 23), 3, 4), C.glass, 1.2);
  });
  const chair = piece(64, 68, 46, (g, p, r) => {
    for (const [u, v] of legs(r, 3.5)) post(g, p, u, v, 0, 11, 1, C.deep);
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
  // 보관함: 보물상자와 헷갈리지 않게 뚜껑이 평평하고 앞에 손잡이·서랍·문이 보인다. 크기는 담는 양을 따른다
  const boxSides = (p, r, a, b) => { // 네 방향 모두에서 보이는 앞(뒤)면과 옆면
    const v = r === 1 || r === 2 ? -b : b, u = r < 2 ? a : -a, i = r % 2;
    return {
      front: r === 0 || r === 3, i, j: 1 - i, at: (x, z) => p(x, v, z), side: (y, z) => p(u, y, z),
      f: (u0, u1, z0, z1) => [p(u0, v, z0), p(u1, v, z0), p(u1, v, z1), p(u0, v, z1)],
      s: (v0, v1, z0, z1) => [p(u, v0, z0), p(u, v1, z0), p(u, v1, z1), p(u, v0, z1)],
    };
  };
  const feet = (g, p, a, b, z) => { for (const [u, v] of [[-a, -b], [a - 3, -b], [-a, b - 3], [a - 3, b - 3]]) box(g, p, u, v, u + 3, v + 3, 0, z, C.coal, 1.3); };

  // 나무 보관함: 널빤지 궤짝. 손구멍과 이름표
  const chest = piece(72, 64, 42, (g, p, r) => {
    const q = boxSides(p, r, 7, 6);
    box(g, p, -7, -6, 7, 6, 0, 12, C.wood, 1.8);
    for (const z of [4, 8]) { line(g, C.deep[1], 1.2, q.at(-7, z), q.at(7, z)); line(g, C.deep[1], 1.2, q.side(-6, z), q.side(6, z)); }
    for (const u of [-7, 5]) face(g, q.f(u, u + 2, 0, 12), C.deep[q.i], 1.2);
    for (const v of [-6, 4]) face(g, q.s(v, v + 2, 0, 12), C.deep[q.j], 1.2);
    face(g, q.s(-2, 2, 7, 9.6), C.coal[1], 1.4);
    if (q.front) {
      face(g, q.f(-2.8, 2.8, 3.6, 8.6), C.cream[0], 1.4);
      for (const z of [5.2, 7]) line(g, C.deep[1], 1, q.at(-1.6, z), q.at(1.6, z));
    }
    box(g, p, -7.8, -6.8, 7.8, 6.8, 12, 15, C.plank, 1.8);
    for (const v of [-2.3, 2.3]) line(g, C.plank[1], 1, p(-7.8, v, 15), p(7.8, v, 15));
  });

  // 철 보관함: 서랍 세 칸
  const iron = ['#848da0', '#5d6577', '#a7b0c2'];
  const lid = (g, p, a, b, z, c) => { // 윗면의 눌린 판과 모서리 못
    face(g, [p(-a, -b, z), p(a, -b, z), p(a, b, z), p(-a, b, z)], c, 1.3);
    for (const [u, v] of [[-a - 1, -b - 1], [a + 1, -b - 1], [a + 1, b + 1], [-a - 1, b + 1]]) { const [x, y] = p(u, v, z); dot(g, C.steel[2], x - 1, y - 1, 2, 2); }
  };
  const chest2 = piece(80, 76, 52, (g, p, r) => {
    const q = boxSides(p, r, 7.5, 6);
    feet(g, p, 7.5, 6, 2);
    box(g, p, -7.5, -6, 7.5, 6, 2, 27, iron, 1.8);
    for (const z of [19, 21.5, 24]) line(g, C.coal[0], 1.2, q.side(-3, z), q.side(3, z));
    if (q.front) for (const z of [4, 11.8, 19.6]) {
      face(g, q.f(-6.2, 6.2, z, z + 6), iron[q.i ? 0 : 2], 2);
      face(g, q.f(-2.4, 2.4, z + 2.2, z + 4.2), C.gold[2], 1.4);
    }
    box(g, p, -8.2, -6.6, 8.2, 6.6, 27, 29.5, C.slate, 1.8);
    lid(g, p, 5.8, 4.2, 29.5, iron[1]);
  });

  // 강철 금고: 두꺼운 몸통에 둥근 손잡이 바퀴와 다이얼
  const vault = ['#4c7390', '#35546e', '#6f98b4'];
  const chest3 = piece(96, 96, 68, (g, p, r) => {
    const q = boxSides(p, r, 9.5, 8);
    const ring = (x, z, rx) => Array.from({ length: 17 }, (_, k) => q.at(x + rx * Math.cos((k * Math.PI) / 8), z + rx * 2.2 * Math.sin((k * Math.PI) / 8)));
    feet(g, p, 9.5, 8, 4);
    box(g, p, -9.5, -8, 9.5, 8, 4, 34, vault, 2);
    face(g, q.s(-5.6, 5.6, 9, 29), vault[q.j], 1.6);
    for (const z of [6.6, 31.6]) for (const y of [-6.5, 0, 6.5]) { const [x, k] = q.side(y, z); dot(g, C.steel[2], x - 1, k - 1, 2, 2); }
    if (q.front) {
      face(g, q.f(-7.4, 7.4, 7, 31), vault[q.i ? 0 : 2], 2);
      face(g, q.f(-5.8, 5.8, 9.4, 28.6), vault[q.i], 1.4);
      for (const z of [11, 23]) face(g, q.f(-8.8, -7, z, z + 4), C.gold[0], 1.2);
      face(g, ring(1.4, 17, 3.2), C.coal[0], 1.4);
      line(g, C.steel[2], 2, ...ring(1.4, 17, 3.2));
      line(g, C.steel[2], 1.6, q.at(-1.8, 17), q.at(4.6, 17));
      line(g, C.steel[2], 1.6, q.at(1.4, 10), q.at(1.4, 24));
      face(g, ring(1.4, 17, 1), C.gold[0], 1.2);
      face(g, ring(-3.6, 24.4, 1.3), C.gold[0], 1.2);
    }
    box(g, p, -10.2, -8.6, 10.2, 8.6, 34, 37, C.slate, 2);
    lid(g, p, 7.4, 6, 37, vault[1]);
  });
  const stove = piece(72, 96, 72, (g, p, r) => {
    for (const [u, v] of legs(r, 4)) post(g, p, u, v, 0, 3, 1, C.coal);
    box(g, p, -6, -6, 6, 6, 3, 26, C.slate);
    box(g, p, -7, -7, 7, 7, 26, 30, C.coal);
    box(g, p, -2, -4, 2, 0, 30, 56, C.coal);
    if (r === 1 || r === 2) return; // 아궁이가 뒤로 돌았다
    face(g, [p(-3.5, 6, 8), p(3.5, 6, 8), p(3.5, 6, 18), p(-3.5, 6, 18)], C.fire[0], 2);
    flame(g, ...p(0, 6, 9), 1, 5);
  });
  const shelf = piece(64, 100, 78, (g, p, r) => {
    box(g, p, -7, -4, 7, 4, 0, 50, C.wood);
    for (const z of r === 1 || r === 2 ? [] : [6, 21, 36]) {
      face(g, [p(-6, 4, z), p(6, 4, z), p(6, 4, z + 12), p(-6, 4, z + 12)], C.deep[1], 1.2);
      [C.red, C.navy, C.gold, C.mint, C.cream].forEach((c, i) => line(g, c[0], 3.4, p(-4.6 + i * 2.3, 4, z + 1), p(-4.6 + i * 2.3, 4, z + 8 + (i % 2) * 3)));
    }
  });
  const tank = [0, 1].map(f => piece(72, 72, 52, (g, p, r) => {
    const front = r === 1 || r === 2 ? -5 : 5; // 어항은 어느 쪽에서나 물고기가 보인다
    box(g, p, -7, -5, 7, 5, 0, 12, C.deep);
    box(g, p, -7, -5, 7, 5, 12, 30, C.water);
    for (const [u, z, c] of [[-3, 19, C.fire], [3, 24, C.gold]]) {
      const [x, y] = p(u + (f ? 1.6 : 0), front, z);
      cel(g, oval(x, y, 4, 2.4), c, 1, 1);
      cel(g, poly([[x - 3, y], [x - 7, y - 3], [x - 7, y + 3]]), c, 0, 1);
    }
    for (const u of [-4, 4]) dot(g, C.glass[2], ...p(u, front, 26 - f * 2), 2, 2);
  }));
  const trophy = piece(64, 92, 72, (g, p) => {
    post(g, p, 0, 0, 0, 26, 2, C.deep);
    cel(g, poly([[20, 24], [44, 24], [42, 50], [32, 58], [22, 50]]), C.wood, 3);
    cel(g, poly([[23, 33], [25, 22], [30, 29], [34, 29], [39, 22], [41, 33], [38, 42], [32, 48], [26, 42]]), C.fur, 3, 1.6);
    for (const x of [28, 36]) dot(g, C.gold[2], x - 1, 34, 2.4, 2.4);
    cel(g, oval(32, 43, 3, 2.2), C.coal, 0.6, 1);
  });
  delete trophy.turn; // 방패는 돌려 그리면 어긋난다: 좌우 뒤집기만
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

  // ── 짓는 집터 (48×48): 0 말뚝과 줄, 1 다진 땅, 2 나무 바닥, 3 콘크리트 바닥 ──
  const lot = [0, 1, 2, 3].map(k => piece(212, 150, 86, (g, p) => {
    const R = 24, corners = [[-R, -R], [R, -R], [R, R], [-R, R]];
    const flat = (z, r = R) => [p(-r, -r, z), p(r, -r, z), p(r, r, z), p(-r, r, z)];
    if (k === 1) {
      cel(g, poly(flat(0, R + 2)), C.deep, 0, 2);
      face(g, flat(1), '#9a6a42', 1);
      for (let i = 0; i < 46; i++) { const [x, y] = p(rnd(i, 1, 71) * 44 - 22, rnd(i, 2, 71) * 44 - 22, 1); cel(g, oval(x, y, 3 + rnd(i, 3, 71) * 3, 1.4), [i % 3 ? '#7e5232' : '#b88457'], 0, 0); }
      for (const v of [-12, 0, 12]) line(g, '#7e5232', 1.2, p(-22, v, 1), p(22, v, 1));
    }
    if (k >= 2) {
      const c = k === 2 ? C.plank : C.stone;
      box(g, p, -R, -R, R, R, 0, 6, c, 2);
      if (k === 2) {
        for (let u = -18; u < R; u += 6) line(g, C.plank[1], 1.3, p(u, -R, 6), p(u, R, 6));
        for (let i = 0; i < 14; i++) dot(g, C.plank[1], ...p(-21 + (i % 7) * 6, i < 7 ? -16 : 14, 6), 3, 2);
      } else {
        for (const u of [-8, 8]) { line(g, C.stone[1], 1.4, p(u, -R, 6), p(u, R, 6)); line(g, C.stone[1], 1.4, p(-R, u, 6), p(R, u, 6)); }
        for (let i = 0; i < 60; i++) dot(g, i % 2 ? C.stone[1] : '#c9c4b8', ...p(rnd(i, 1, 72) * 44 - 22, rnd(i, 2, 72) * 44 - 22, 6), 2, 1);
      }
    }
    for (const [u, v] of corners) { // 모서리: 처음엔 말뚝, 바닥이 깔리면 기둥
      post(g, p, u, v, 0, k >= 2 ? 40 : 13, k >= 2 ? 1.6 : 1.2, k === 3 ? C.metal : C.wood);
    }
    if (k < 2) {
      for (let i = 0; i < 4; i++) line(g, '#efe3c2', 1.6, p(...corners[i], 11), p(...corners[(i + 1) % 4], 11));
      for (const [u, v] of corners) cel(g, poly([p(u, v, 13), p(u, v, 19), p(u + 5, v, 16)]), C.red, 1, 1.2);
    }
    if (k === 0) { strap(g, C.wood[0], 3, p(26, 8, 2), p(30, 2, 24)); cel(g, poly([p(25, 9, 5), p(29, 13, 2), p(24, 14, 0), p(21, 10, 3)]), C.metal, 2); } // 삽
    if (k === 2) for (let i = 0; i < 3; i++) box(g, p, 4, 27 + i * 0.5, 22, 30 + i * 0.5, i * 3, i * 3 + 2.6, C.plank, 1.3); // 남은 판자
    if (k === 3) for (const u of [8, 15]) box(g, p, u, 27, u + 5, 31, 0, 5, C.cream, 1.3); // 시멘트 포대
  }));

  // ── 태양광 가로등: [꺼짐, 켜짐] ──
  const streetlamp = [0, 1].map(on => piece(72, 132, 116, (g, p) => {
    box(g, p, -4, -4, 4, 4, 0, 6, C.stone);
    post(g, p, 0, 0, 6, 76, 1.8, C.charcoal);
    face(g, [p(-7, -5, 96), p(7, -5, 96), p(7, 5, 88), p(-7, 5, 88)], C.navy[1], 2); // 태양광 판
    for (const u of [-3, 2]) line(g, C.navy[2], 1.2, p(u, -5, 96), p(u, 5, 88));
    post(g, p, 0, 0, 76, 90, 1, C.metal);
    const [x, y] = p(0, 0, 72);
    cel(g, poly([[x - 11, y - 6], [x + 11, y - 6], [x + 7, y + 8], [x - 7, y + 8]]), on ? C.fire : C.glass, 2);
    cel(g, poly([[x - 13, y - 6], [x, y - 13], [x + 13, y - 6]]), C.metal, 2);
    if (on) cel(g, oval(x, y + 1, 5, 4), ['#fff6c8'], 0, 0);
  }));

  // ── 충전 설비와 AI 로봇 ──
  const solar = piece(80, 80, 56, (g, p) => {
    for (const u of [-5, 5]) { post(g, p, u, -4, 0, 20, 1, C.metal); post(g, p, u, 4, 0, 10, 1, C.metal); }
    const k = (u, t) => p(u, -7 + 14 * t, 26 - 15 * t); // 뒤가 높은 판
    face(g, [k(-9, 0), k(9, 0), k(9, 1), k(-9, 1)], C.metal[2], 2);
    face(g, [k(-8, 0.08), k(8, 0.08), k(8, 0.92), k(-8, 0.92)], C.navy[1], 1);
    for (const u of [-4, 0, 4]) line(g, C.navy[2], 1.2, k(u, 0.08), k(u, 0.92));
    for (const t of [0.36, 0.64]) line(g, C.navy[2], 1.2, k(-8, t), k(8, t));
    line(g, C.glass[2], 2, k(-6, 0.16), k(-3, 0.34));
    box(g, p, 7, 4, 10, 8, 0, 8, C.charcoal);
    dot(g, C.green[2], ...p(10, 6, 7), 3, 2);
  });
  const generator = [0, 1].map(on => piece(80, 80, 54, (g, p) => {
    for (const u of [-6, 6]) box(g, p, u - 1.5, -5, u + 1.5, 5, 0, 3, C.charcoal);
    box(g, p, -8, -5, 8, 5, 3, 15, C.olive);
    box(g, p, -7, -4, 1, 3, 15, 21, C.red);
    post(g, p, -3, -1, 21, 23, 1.2, C.metal);
    post(g, p, 5, -3, 15, 31, 1.6, C.charcoal);
    face(g, [p(-5, 5, 6), p(1, 5, 6), p(1, 5, 12), p(-5, 5, 12)], C.coal[0], 1.4);
    for (const z of [7.6, 9.4, 11]) line(g, C.metal[1], 1, p(-4, 5, z), p(0, 5, z));
    cel(g, oval(...p(4.5, 5, 10), 3, 3), C.bone, 1, 1.2);
    dot(g, on ? C.fire[2] : C.coal[2], ...p(8, 2, 12), 3, 3);
  }));
  const robotDock = piece(64, 72, 50, (g, p) => {
    box(g, p, -7, -7, 7, 7, 0, 4, C.slate);
    face(g, [p(-4.5, -4.5, 4), p(4.5, -4.5, 4), p(4.5, 4.5, 4), p(-4.5, 4.5, 4)], C.coal[0], 1.4);
    line(g, C.gold[0], 1.6, p(-4.5, 0, 4), p(4.5, 0, 4));
    line(g, C.gold[0], 1.6, p(0, -4.5, 4), p(0, 4.5, 4));
    post(g, p, -6, -6, 4, 24, 0.8, C.metal);
    cel(g, oval(...p(-6, -6, 26), 3, 3), C.glass, 1.2);
  });
  // 떠다니는 채집 로봇: [켜짐 두 장(날개), 꺼짐]
  const drone = [0, 1, 2].map(f => sprite(56, 44, 28, 22, g => {
    for (const x of [11, 45]) {
      strap(g, C.metal[0], 2.6, [28, 20], [x, 14]);
      const w = f === 1 ? 4 : 10;
      strap(g, C.steel[0], 1.8, [x - w, 11], [x + w, 11]);
      cel(g, oval(x, 14, 2.6, 2.2), C.charcoal, 1, 1);
    }
    for (const s of [-1, 1]) strap(g, C.charcoal[0], 2, [28 + s * 5, 29], [28 + s * 8, 35], [28 + s * 4, 39]);
    cel(g, oval(28, 23, 12, 9), C.steel, 4, 2);
    cel(g, P('M18 21 Q28 9 38 21 Z'), C.gold, 2, 1.6);
    cel(g, oval(31, 24, 5.4, 4.6), C.coal, 1, 1.4);
    if (f < 2) { cel(g, oval(32, 24, 3, 2.8), C.glass, 1, 0); dot(g, C.glass[2], 32, 22, 2, 2); } else dot(g, C.coal[2], 31, 23, 3, 2);
  }));

  // ── 탈것: 앞(오른쪽 아래)·뒤(오른쪽 위) 두 방향, 바퀴살 두 장. f = 앞, s = 오른쪽 ──
  const rides = (() => {
    // tall, wheelTall = 높이를 늘리는 비율: 이 시점에서 1:1 이면 바퀴가 눕혀 놓은 것처럼 납작해 보인다
    const make1 = (w, h, AX, AY, shadow, points, draw, tall = 1, wheelTall = tall) => [0, 1].map(back => {
      const origin = at(AX, AY), flat = (f, s, z) => (back ? origin(s, -f, z) : origin(f, s, z));
      const p = (f, s, z) => flat(f, s, z * tall);
      const block = (g, f0, s0, f1, s1, z0, z1, c) => box(g, origin, ...(back ? [s0, -f1, s1, -f0] : [f0, s0, f1, s1]), z0 * tall, z1 * tall, c);
      const wheel = (g, f, s, r, step, fat) => {
        const p = (f, s, z) => flat(f, s, z * wheelTall);
        const ring = k => { const a = (k / 14) * Math.PI * 2; return p(f + Math.cos(a) * r, s, r + Math.sin(a) * r); };
        strap(g, C.charcoal[0], fat, ...Array.from({ length: 16 }, (_, k) => ring(k)));
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI + step * 0.5, dx = Math.cos(a) * (r - 2), dz = Math.sin(a) * (r - 2);
          line(g, C.metal[2], 1, p(f + dx, s, r + dz), p(f - dx, s, r - dz));
        }
        cel(g, oval(...p(f, s, r), 2.4, 2.4), C.metal, 1, 1);
      };
      const off = q => { const [x, y] = p(...q); return [x - AX, y - AY]; };
      return {
        img: [0, 1].map(step => sprite(w, h, AX, AY, g => draw(g, p, block, wheel, step, !!back)).img),
        ax: AX, ay: AY, shadow, pt: off, seat: off(points.seat[back]), grip: off(points.grip), foot: off(points.foot),
      };
    });
    const both = q => [q, q];
    const bike = make1(96, 80, 48, 54, 24, { seat: both([-4, 0, 18]), grip: [7, 3, 21], foot: [-1, 3, 6] }, (g, p, block, wheel, step, back) => {
      const ends = back ? [10, -10] : [-10, 10];
      wheel(g, ends[0], 0, 7, step, 2.6);
      wheel(g, ends[1], 0, 7, step, 2.6);
      const tube = (a, b) => strap(g, C.red[0], 2.4, p(...a), p(...b));
      tube([-10, 0, 7], [-1, 0, 7]); tube([-10, 0, 7], [-4, 0, 16]); tube([-1, 0, 7], [-4, 0, 17]);
      tube([-1, 0, 7], [7, 0, 13]); tube([-4, 0, 16], [6, 0, 17]); tube([10, 0, 7], [6, 0, 21]);
      strap(g, C.charcoal[0], 3.4, p(-6.5, 0, 18), p(-2, 0, 18));
      strap(g, C.metal[0], 2.2, p(7, -4, 21), p(7, 4, 21));
      cel(g, oval(...p(-1, 0, 7), 3, 3), C.metal, 1, 1);
    }, 1.6);
    const moto = make1(112, 88, 56, 58, 30, { seat: both([-4, 0, 17]), grip: [7, 4, 22], foot: [2, 3.5, 7] }, (g, p, block, wheel, step, back) => {
      const front = () => wheel(g, 11, 0, 7, step, 5), rear = () => wheel(g, -11, 0, 7, step, 5);
      (back ? front : rear)();
      block(g, -8, -2.5, 6, 2.5, 7, 12, C.charcoal);
      block(g, -13, -2.5, -8, 2.5, 13, 16, C.red);
      block(g, -9, -3, 0, 3, 12, 15, C.coal);
      block(g, 0, -3, 7, 3, 12, 18, C.red);
      strap(g, C.steel[0], 2.6, p(-13, 3, 8), p(0, 3, 8));
      cel(g, oval(...p(-1, 3, 10), 3.4, 3.4), C.metal, 1.4, 1.2);
      (back ? rear : front)();
      strap(g, C.steel[0], 2.6, p(11, 0, 7), p(7, 0, 22));
      strap(g, C.charcoal[0], 2.6, p(7, -5, 22), p(7, 5, 22));
      cel(g, oval(...p(10, 0, 18), 3, 3.4), back ? C.metal : C.gold, 1.4, 1.2);
    }, 1.45);
    const truck = make1(136, 112, 68, 74, 46, { seat: [[4, 8, 23], [3, 8, 23]], grip: [0, 0, 0], foot: [0, 0, 0] }, (g, p, block, wheel, step, back) => {
      for (const f of back ? [12, -12] : [-12, 12]) wheel(g, f, -8, 6, step, 5);
      block(g, -19, -8, 19, 8, 6, 10, C.metal);
      const bed = () => {
        block(g, -18, -8, -4, 8, 10, 17, C.rust);
        face(g, [p(-16, -6, 17), p(-6, -6, 17), p(-6, 6, 17), p(-16, 6, 17)], C.rust[1], 1.2);
        for (const f of [-14, -11, -8]) line(g, C.rust[2], 1.2, p(f, 8, 11), p(f, 8, 16));
        if (back) for (const s of [-5.5, 5.5]) dot(g, C.red[2], ...p(-18, s, 14), 4, 3);
      };
      const cab = () => {
        block(g, -3, -8, 11, 8, 10, 30, C.navy);
        face(g, [p(-1, 8, 19), p(9, 8, 19), p(9, 8, 27), p(-1, 8, 27)], C.glass[1], 1.4);
        const end = back ? -3 : 11; // 앞유리 또는 뒷유리
        face(g, [p(end, -6, 19), p(end, 6, 19), p(end, 6, 27), p(end, -6, 27)], C.glass[0], 1.4);
        line(g, C.glass[2], 1.4, p(end, -3, 26), p(end, 1, 20));
        block(g, -4, -8.5, 12, 8.5, 30, 32, C.navy);
      };
      const hood = () => {
        block(g, 11, -7, 19, 7, 10, 17, C.navy);
        if (!back) {
          face(g, [p(19, -3, 11), p(19, 3, 11), p(19, 3, 15), p(19, -3, 15)], C.coal[0], 1.2);
          for (const s of [-5, 5]) cel(g, oval(...p(19, s, 13), 2.6, 2.6), C.gold, 1, 1);
        }
      };
      for (const part of back ? [hood, cab, bed] : [bed, cab, hood]) part();
      for (const f of back ? [12, -12] : [-12, 12]) wheel(g, f, 8, 6, step, 5);
    }, 1, 1.5);
    return { bike, moto, truck };
  })();

  // ── 몬스터: 오른쪽을 보고 걷는 4장 ──
  const walk = draw => [0, 1, 2, 3].map(f => draw(f, [4, 0, -4, 0][f], f % 2 ? -1 : 0));
  // 발톱·털 뭉치·이빨·수정
  const claws = (g, x, y, n = 3) => { for (let i = 0; i < n; i++) line(g, C.bone[2], 1.3, [x + i * 2.6, y - 1.4], [x + i * 2.6 + 1.8, y + 0.8]); };
  const tufts = (g, c, pts, h = 6, lean = -4) => { for (const [x, y] of pts) cel(g, poly([[x - 3, y + 1], [x + lean, y - h], [x + 3, y]]), c, 1, 1.1); };
  const fang = (g, x, y, w, h) => cel(g, poly([[x - w, y], [x + w, y], [x, y + h]]), C.bone, 0, 0.8);
  const crystal = (g, x, y, w, h, c) => {
    cel(g, poly([[x - w, y], [x - w * 0.5, y - h], [x + w * 0.4, y - h * 0.76], [x + w, y]]), c, 2.4, 1.6);
    line(g, c[2], 1.2, [x - w * 0.4, y - h * 0.84], [x - w * 0.56, y - 3]);
  };
  const wolf = walk((f, step, bob) => sprite(96, 72, 48, 62, g => {
    const leg = (x, dx, c) => {
      cel(g, P(`M${x} 40 Q${x + 12} 43 ${x + 7 + dx * 0.4} 51 L${x + 9 + dx} 59 L${x + 12 + dx} 63 L${x + dx - 1} 63 L${x + 2 + dx * 0.6} 53 Q${x - 3} 46 ${x} 40 Z`), c, 2);
      claws(g, x + 4 + dx, 62);
    };
    leg(28, -step, C.slate);
    leg(58, step, C.slate);
    cel(g, P(`M24 ${32 + bob} Q14 ${19 + bob} 4 ${25 + bob} L11 ${28 + bob} L3 ${35 + bob} L13 ${34 + bob} L8 ${42 + bob} Q17 ${40 + bob} 23 ${44 + bob} Z`), C.fur, 3);
    line(g, C.fur[2], 1.2, [8, 27 + bob], [15, 27 + bob], [21, 34 + bob]);
    cel(g, oval(44, 38 + bob, 26, 14, -0.05), C.fur, 6, 2);
    cel(g, P(`M27 ${45 + bob} Q44 ${55 + bob} 63 ${44 + bob} Q46 ${49 + bob} 27 ${45 + bob} Z`), C.bone, 2, 0.8);
    tufts(g, C.slate, [[31, 29], [38, 26], [45, 25], [52, 25], [58, 26]].map(([x, y]) => [x, y + bob]), 7, -5); // 곤두선 등갈기
    for (const x of [35, 41, 47]) line(g, C.fur[1], 1.2, [x, 33 + bob], [x - 3, 39 + bob], [x - 2, 45 + bob]);
    for (const [x, y] of [[30, 34], [40, 31], [52, 33]]) line(g, C.fur[2], 1.2, [x, y + bob], [x - 5, y + 2 + bob]);
    leg(20, step, C.fur);
    leg(50, -step, C.fur);
    cel(g, P(`M58 ${22 + bob} L60 ${6 + bob} L67 ${19 + bob} L75 ${7 + bob} L77 ${22 + bob} Q82 ${28 + bob} 93 ${32 + bob} L90 ${37 + bob} Q76 ${40 + bob} 66 ${40 + bob} Q54 ${36 + bob} 58 ${22 + bob} Z`), C.fur, 4, 2);
    cel(g, poly([[61, 19 + bob], [61.4, 11 + bob], [65, 20 + bob]]), C.wine, 0, 0.8);
    cel(g, poly([[71, 20 + bob], [74, 12 + bob], [75, 21 + bob]]), C.wine, 0, 0.8);
    cel(g, P(`M68 ${39 + bob} L90 ${37 + bob} L86 ${45 + bob} Q76 ${49 + bob} 69 ${45 + bob} Z`), C.coal, 0.6, 1.4); // 벌린 턱
    line(g, C.red[2], 2.6, [73, 45 + bob], [81, 43 + bob], [84, 45 + bob]);
    for (const [x, y] of [[74, 39], [79, 38.6], [85, 37.8]]) fang(g, x, y + bob, 1.6, 4.4);
    for (const [x, y] of [[77, 46], [83, 44]]) fang(g, x, y + bob, 1.4, -3.4);
    tufts(g, C.fur, [[60, 36], [63, 41], [68, 44]].map(([x, y]) => [x, y + bob]), 4, -8); // 목덜미 털
    line(g, OUT, 1.8, [68, 23 + bob], [78, 26.5 + bob]); // 찌푸린 눈두덩
    dot(g, C.red[2], 72, 27 + bob, 4, 3);
    dot(g, C.fire[2], 73, 27 + bob, 1.4, 1.4);
    dot(g, OUT, 89, 31 + bob, 5, 4);
    dot(g, C.fur[2], 90, 31 + bob, 2, 1);
    for (const x of [82, 86]) dot(g, C.fur[1], x, 34 + bob, 1.4, 1.4);
    line(g, C.coral[2], 1.2, [62, 26 + bob], [66, 31 + bob], [68, 36 + bob]); // 흉터
  }));
  const ghoul = walk((f, step, bob) => sprite(72, 92, 36, 82, g => {
    for (const [x, dx] of [[25, -step], [38, step]]) {
      cel(g, P(`M${x} 58 L${x + 9} 58 L${x + 8 + dx * 0.6} 69 L${x + 10 + dx * 0.7} 74 L${x + 6 + dx * 0.6} 72 L${x + 5 + dx * 0.6} 76 L${x + 2 + dx * 0.5} 71 Z`), C.slate, 2.4); // 해진 바지
      strap(g, C.rot[0], 3.6, [x + 4.5 + dx * 0.6, 73], [x + 4 + dx, 80]);
      cel(g, P(`M${x + dx + 1} 79 L${x + 8 + dx} 79 L${x + 13 + dx} 83 L${x + dx - 1} 83 Z`), C.rot, 1.4, 1.4);
      claws(g, x + 6 + dx, 83);
    }
    strap(g, C.rot[1], 5, [44, 40 + bob], [56, 48 + bob], [62, 46 + bob]);
    for (const [dx, dy] of [[5, -3], [6, 1], [4, 4]]) strap(g, C.bone[0], 1.4, [62, 46 + bob], [62 + dx, 46 + dy + bob]);
    cel(g, P(`M22 ${36 + bob} Q36 ${28 + bob} 48 ${38 + bob} L47 ${62 + bob} L42 ${58 + bob} L37 ${65 + bob} L32 ${59 + bob} L26 ${64 + bob} L23 ${56 + bob} Z`), C.pants, 4, 2);
    cel(g, P(`M26 ${38 + bob} L36 ${36 + bob} L35 ${45 + bob} L38 ${53 + bob} L32 ${50 + bob} L27 ${53 + bob} Z`), C.rot, 1.6, 1.2); // 찢긴 가슴
    for (const y of [41, 45, 49]) line(g, C.bone[2], 1.4, [28, y + 1 + bob], [33.5, y - 1 + bob]);
    cel(g, poly([[38, 45 + bob], [46, 44 + bob], [46, 53 + bob], [39, 54 + bob]]), C.leather, 1.6, 1.2); // 덧댄 천
    for (const [x, y] of [[39.5, 45.5], [44, 44.5], [44.5, 51.5], [40, 52]]) dot(g, C.bone[2], x, y + bob, 1.6, 1.6);
    strap(g, C.straw[0], 2.4, [24, 56 + bob], [46, 55 + bob]); // 새끼줄 허리띠
    strap(g, C.straw[1], 1.6, [34, 56 + bob], [32, 64 + bob]);
    strap(g, C.rot[0], 5.4, [28, 42 + bob], [44, 52 + bob], [56, 56 + bob]);
    cel(g, oval(44, 52 + bob, 3.4, 3.4), C.rot, 1.2, 1);
    strap(g, C.metal[0], 6.4, [49.5, 54 + bob], [52, 55 + bob]); // 끊어진 쇠고랑
    for (let i = 0; i < 3; i++) cel(g, oval(50 - i * 0.8, 60.5 + i * 3.6 + bob, i % 2 ? 1.2 : 2.2, 2.6), C.metal, 1, 1);
    for (const [dx, dy] of [[6, -2], [7, 2], [4, 5]]) strap(g, C.bone[0], 1.4, [56, 56 + bob], [56 + dx, 56 + dy + bob]);
    cel(g, oval(40, 23 + bob, 13, 14, 0.2), C.rot, 4, 2);
    cel(g, oval(28, 24 + bob, 2.8, 4), C.rot, 1.2, 1.2); // 귀
    cel(g, P(`M29 ${16 + bob} Q34 ${7 + bob} 46 ${10 + bob} L42 ${14 + bob} L38 ${12 + bob} L34 ${18 + bob} Z`), C.coal, 1, 1);
    for (const [a, b] of [[[30, 14], [25, 21]], [[35, 10], [29, 8]], [[45, 10], [50, 6]]]) line(g, C.coal[0], 1.6, [a[0], a[1] + bob], [b[0], b[1] + bob]);
    line(g, C.rot[1], 1.4, [31, 24 + bob], [34, 30 + bob]); // 움푹한 뺨
    line(g, OUT, 1, [32, 17 + bob], [38, 14 + bob]); // 꿰맨 자국
    for (const x of [33, 36]) line(g, OUT, 1, [x, 14.5 + bob], [x + 1, 18 + bob]);
    for (const [x, y] of [[40, 21], [49, 22]]) { cel(g, oval(x, y + bob, 3.2, 3.6), C.coal, 0.6, 1); dot(g, '#c6ff6a', x, y - 1 + bob, 2, 2); }
    line(g, OUT, 1.4, [36, 16 + bob], [43, 18.5 + bob]);
    cel(g, P(`M37 ${28 + bob} Q45 ${26 + bob} 51 ${29 + bob} L48 ${36 + bob} L40 ${35 + bob} Z`), C.coal, 0.6, 1.2); // 벌어진 입
    for (const x of [39, 42.6, 46.2]) fang(g, x + 0.5, 28.6 + bob, 1.3, 2.8);
    for (const x of [41.6, 45.4]) fang(g, x + 0.5, 35 + bob, 1.2, -2.4);
    line(g, C.moss[2], 1.2, [48, 35 + bob], [48.4, 40 + bob]); // 흘리는 침
  }));
  const golem = walk((f, step, bob) => sprite(128, 136, 64, 122, g => {
    rock(g, 44 - step, 122, 15, 28, C.slate);
    rock(g, 84 + step, 120, 15, 28, C.slate);
    for (const [x, s] of [[44 - step, 1], [84 + step, -1]]) line(g, C.fire[1], 1.6, [x, 100], [x + 3 * s, 108], [x - 2 * s, 114]);
    crystal(g, 40, 58 + bob, 6, 28, C.glass); // 등에 돋은 수정
    crystal(g, 50, 46 + bob, 4.6, 18, C.plum);
    crystal(g, 101, 66 + bob, 5.6, 22, C.glass);
    rock(g, 100 - step, 96 + bob, 14, 36, C.rock);
    rock(g, 64, 96 + bob, 34, 60, C.stone);
    for (const [pts, w] of [[[[58, 56], [68, 70], [62, 84], [66, 92]], 4], [[[68, 70], [80, 66], [86, 74]], 2.6], [[[62, 84], [50, 82], [44, 88]], 2.4]]) {
      const q = pts.map(([x, y]) => [x, y + bob]);
      line(g, C.fire[1], w, ...q);
      line(g, C.fire[2], w * 0.4, ...q);
    }
    cel(g, oval(66, 70 + bob, 7.4, 7.4), C.coal, 1.4, 1.6); // 가슴의 핵
    cel(g, oval(66, 70 + bob, 4.4, 4.4), C.fire, 1.6, 0);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; dot(g, C.fire[0], 65 + Math.cos(a) * 11, 69 + bob + Math.sin(a) * 11, 2.4, 2.4); }
    rock(g, 26 + step, 102 + bob, 17, 40, C.rock);
    for (const x of [16, 25, 34]) cel(g, oval(x + step, 100 + bob, 4.2, 3.6), C.stone, 1.4, 1.4); // 주먹 마디
    for (const x of [94, 101, 108]) cel(g, oval(x - step, 94 + bob, 3.4, 3), C.stone, 1.2, 1.2);
    rock(g, 70, 46 + bob, 18, 24, C.rock);
    cel(g, poly([[55, 27 + bob], [72, 21 + bob], [91, 26 + bob], [88, 30 + bob], [72, 27 + bob], [58, 31 + bob]]), C.slate, 2, 1.6); // 눈두덩
    for (const [x, y] of [[66, 34], [80, 34]]) { cel(g, oval(x, y + bob, 4.4, 3.4), C.coal, 0.6, 1.2); dot(g, C.fire[2], x - 1, y - 2 + bob, 3, 3); }
    cel(g, P(`M60 ${40 + bob} L87 ${39 + bob} L84 ${48 + bob} L64 ${49 + bob} Z`), C.slate, 2, 1.8); // 턱
    for (const x of [65, 71, 77, 82]) fang(g, x, 40 + bob, 2.2, 4);
    for (const x of [68, 75, 80]) fang(g, x, 48 + bob, 1.8, -3.4);
    for (const [x, y] of [[40, 40], [92, 62], [20, 64]]) {
      cel(g, oval(x, y + bob, 9, 5), C.moss, 2, 1.2);
      for (const [dx, dy] of [[-5, -3], [0, -4], [5, -2]]) cel(g, oval(x + dx, y + dy + bob, 2.4, 1.6, dx * 0.1), C.leaf2, 0.8, 0.8);
    }
    for (const [x, y] of [[36, 44], [94, 66], [82, 26]]) line(g, C.moss[0], 1.6, [x, y + bob], [x - 3, y + 9 + bob], [x - 1, y + 17 + bob]); // 늘어진 덩굴
    for (const [a, b, c] of [[[46, 52], [52, 58], [50, 66]], [[84, 82], [90, 88], [88, 94]], [[62, 30], [66, 26], [72, 28]]]) line(g, C.stone[1], 1.4, [a[0], a[1] + bob], [b[0], b[1] + bob], [c[0], c[1] + bob]);
  }));
  const boss = walk((f, step, bob) => sprite(168, 192, 84, 176, g => {
    cel(g, P(`M50 ${66 + bob} Q20 120 ${16 + step} 171 L30 158 L44 172 L52 160 L60 176 L68 160 L84 172 L96 150 Z`), C.cloth, 8, 2.4); // 해진 망토
    for (const [x, y] of [[34, 140], [46, 120], [40, 156]]) cel(g, oval(x, y, 4, 6, 0.4), C.coal, 1, 1.2);
    for (const x of [30, 42]) line(g, C.cloth[1], 1.8, [x + 20, 82 + bob], [x + 4, 120], [x - 6 + step, 156]);
    rock(g, 66 - step, 176, 16, 38, C.coal);
    rock(g, 106 + step, 174, 16, 38, C.coal);
    for (const x of [66 - step, 106 + step]) {
      cel(g, poly([[x - 9, 148], [x, 141], [x + 9, 148], [x + 5, 157], [x - 5, 157]]), C.metal, 3, 2); // 무릎 보호대
      for (const dx of [-8, 0, 8]) fang(g, x + dx, 170, 3, 8);
    }
    cel(g, P(`M52 ${70 + bob} Q84 ${56 + bob} 116 ${70 + bob} L122 ${132 + bob} Q84 ${150 + bob} 48 ${132 + bob} Z`), C.coal, 10, 2.4);
    cel(g, P(`M66 ${80 + bob} L104 ${80 + bob} L96 ${120 + bob} L74 ${120 + bob} Z`), C.slate, 5, 2);
    for (const [x, y] of [[70, 84], [99, 84], [76, 115], [93, 115], [56, 78], [112, 78], [54, 126], [114, 126]]) cel(g, oval(x, y + bob, 2.4, 2.4), C.gold, 1, 1); // 징
    for (const pts of [[[85, 100], [72, 90], [68, 82]], [[85, 100], [99, 92], [104, 84]], [[85, 100], [90, 114], [86, 122]], [[85, 100], [74, 108], [70, 118]]]) {
      line(g, C.fire[1], 2.6, ...pts.map(([x, y]) => [x, y + bob])); // 심장에서 번지는 금
    }
    cel(g, oval(85, 100 + bob, 10, 12), C.fire, 3, 2);
    cel(g, oval(85, 100 + bob, 4, 5), [C.fire[2]], 0, 0);
    for (let i = 0; i < 9; i++) { const t = i / 8; cel(g, oval(50 + t * 70, 74 + Math.sin(t * Math.PI) * 30 + bob, 3.6, 2.8, i % 2 ? 0.8 : -0.4), C.metal, 1, 1.2); } // 가슴에 두른 사슬
    strap(g, C.leather[1], 9, [50, 128 + bob], [84, 138 + bob], [120, 128 + bob]); // 해골 허리띠
    cel(g, oval(85, 138 + bob, 8, 8), C.bone, 2.4, 1.6);
    for (const x of [82, 88]) cel(g, oval(x, 137 + bob, 1.8, 2.2), [OUT], 0, 0);
    for (const x of [62, 108]) { cel(g, oval(x, 138 + bob, 4.4, 4.4), C.bone, 1.4, 1.4); dot(g, OUT, x - 2, 137 + bob, 1.6, 1.6); dot(g, OUT, x + 1, 137 + bob, 1.6, 1.6); }
    for (const [x, sx] of [[46, -1], [124, 1]]) {
      rock(g, x, 96 + bob, 20, 30, C.rock);
      cel(g, poly([[x - 6, 68 + bob], [x + sx * 17, 44 + bob], [x + 8, 70 + bob]]), C.bone, 3, 2);
      cel(g, poly([[x + sx * 6, 72 + bob], [x + sx * 27, 62 + bob], [x + sx * 14, 80 + bob]]), C.bone, 2, 1.8);
      line(g, C.fire[0], 2, [x - 8, 80 + bob], [x, 86 + bob], [x + 7, 80 + bob]);
    }
    strap(g, C.coal[0], 11, [48, 98 + bob], [34 - step, 124 + bob], [36 - step, 142 + bob]);
    strap(g, C.coal[0], 11, [122, 98 + bob], [140 + step, 120 + bob], [142 + step, 140 + bob]);
    for (const [x, sx] of [[36 - step, -1], [142 + step, 1]]) {
      cel(g, oval(x, 141 + bob, 9, 8), C.metal, 3, 2); // 건틀릿
      for (const dx of [-5, 0, 5]) fang(g, x + dx, 147 + bob, 2, 6);
      cel(g, poly([[x + sx * 6, 134 + bob], [x + sx * 16, 128 + bob], [x + sx * 9, 142 + bob]]), C.bone, 1.4, 1.4);
    }
    strap(g, C.wood[1], 6, [142 + step, 170 + bob], [142 + step, 72 + bob]);
    cel(g, poly([[132 + step, 76 + bob], [137 + step, 62 + bob], [142 + step, 40 + bob], [147 + step, 58 + bob], [160 + step, 62 + bob], [162 + step, 76 + bob], [150 + step, 86 + bob], [146 + step, 78 + bob], [134 + step, 84 + bob]]), C.steel, 4, 2); // 큰 언월도
    line(g, C.steel[1], 1.6, [142 + step, 46 + bob], [142 + step, 78 + bob]);
    for (const [dx, h] of [[-5, 14], [0, 19], [5, 12]]) line(g, C.red[0], 2.4, [142 + step, 84 + bob], [142 + step + dx, 84 + h + bob]);
    cel(g, oval(142 + step, 83 + bob, 6, 4.4), C.gold, 1.6, 1.4);
    cel(g, P(`M62 ${66 + bob} Q90 ${90 + bob} 118 ${66 + bob} L110 ${62 + bob} Q90 ${76 + bob} 70 ${62 + bob} Z`), C.fur, 4, 1.8); // 털 깃
    tufts(g, C.fur, [[68, 72], [76, 77], [86, 79], [96, 77], [106, 73], [113, 68]].map(([x, y]) => [x, y + bob]), -7, -1);
    cel(g, oval(90, 52 + bob, 20, 21), C.bone, 6, 2.4);
    for (const s of [-1, 1]) cel(g, P(`M${90 + s * 17} ${46 + bob} Q${90 + s * 34} ${44 + bob} ${90 + s * 33} ${26 + bob} Q${90 + s * 28} ${38 + bob} ${90 + s * 18} ${38 + bob} Z`), C.coal, 2, 1.8); // 뿔
    cel(g, poly([[68, 40 + bob], [66, 12 + bob], [80, 30 + bob], [90, 8 + bob], [100, 30 + bob], [116, 14 + bob], [112, 42 + bob], [90, 34 + bob]]), C.gold, 4, 2.2);
    for (const [x, y, c] of [[72, 31, C.red], [90, 24, C.glass], [109, 31, C.red]]) cel(g, poly([[x, y - 5 + bob], [x + 3.4, y + bob], [x, y + 4 + bob], [x - 3.4, y + bob]]), c, 1.4, 1.2); // 왕관 보석
    line(g, C.bone[1], 1.6, [96, 40 + bob], [99, 45 + bob], [96, 47 + bob]); // 금 간 이마
    for (const x of [86, 101]) { cel(g, oval(x, 52 + bob, 5.4, 5.8), C.coal, 1, 1.4); dot(g, C.fire[0], x - 1, 51 + bob, 4, 4); dot(g, C.fire[2], x, 52 + bob, 2, 2); }
    line(g, OUT, 2, [79, 45 + bob], [91, 49 + bob]);
    line(g, OUT, 2, [108, 46 + bob], [98, 49 + bob]);
    cel(g, poly([[92, 57 + bob], [95, 62 + bob], [90, 62 + bob]]), C.coal, 0.6, 1); // 콧구멍
    cel(g, P(`M80 ${64 + bob} L104 ${64 + bob} L100 ${74 + bob} L84 ${74 + bob} Z`), C.coal, 0.6, 1.6); // 벌린 턱
    for (const x of [83, 88, 93, 98, 102]) fang(g, x, 64 + bob, 2.2, 4.4);
    for (const x of [86, 91, 96]) fang(g, x, 73.4 + bob, 2, -3.6);
  }));
  const bat = walk(f => sprite(80, 72, 40, 64, g => { // 땅에서 떠 있다
    const up = [-10, 0, 9, 0][f], y = [28, 30, 33, 30][f];
    for (const s of [-1, 1]) {
      const q = (dx, dy) => [40 + s * dx, y + dy];
      cel(g, poly([q(6, -3), q(20, -11 + up * 0.8), q(37, up * 1.3), q(30, 1 + up * 0.8), q(31, 8 + up * 0.8), q(23, 2 + up * 0.5), q(21, 11 + up * 0.5), q(14, 5 + up * 0.3), q(11, 13), q(6, 7)]), C.charcoal, 3, 2);
      for (const end of [q(30, 1 + up * 0.8), q(23, 6 + up * 0.5), q(14, 8 + up * 0.3)]) line(g, C.charcoal[2], 1.2, q(20, -11 + up * 0.8), end); // 날개 뼈
      line(g, C.charcoal[2], 1.8, q(7, -2), q(20, -11 + up * 0.8), q(36, up * 1.3));
      line(g, C.bone[2], 1.4, q(20, -11 + up * 0.8), q(22, -15 + up * 0.8)); // 갈고리 발톱
    }
    for (const s of [-1, 1]) {
      cel(g, poly([[40 + s * 2, y - 7], [40 + s * 11, y - 20], [40 + s * 10, y - 4]]), C.charcoal, 1.4, 1.6);
      cel(g, poly([[40 + s * 5, y - 8], [40 + s * 9.6, y - 15], [40 + s * 8.6, y - 7]]), C.wine, 0, 0.6);
      line(g, C.charcoal[2], 1.6, [40 + s * 4, y + 9], [40 + s * 6, y + 14]);
      claws(g, 40 + s * 6 - 3, y + 15, 2);
    }
    cel(g, oval(40, y + 1, 9.6, 10.4), C.charcoal, 3, 2);
    tufts(g, C.fur, [[36, y + 8], [40, y + 10], [44, y + 8]], -4, 0); // 가슴 털
    for (const x of [36, 43]) { cel(g, oval(x + 1.5, y - 1.5, 2.6, 2.4), [OUT], 0, 0); dot(g, C.red[2], x, y - 3, 3, 3); dot(g, C.fire[2], x + 1, y - 3, 1.2, 1.2); }
    cel(g, oval(40, y + 1.6, 2.6, 1.8), C.coral, 0.6, 0.8);
    cel(g, P(`M36 ${y + 4} L44 ${y + 4} L42 ${y + 8} L38 ${y + 8} Z`), C.coal, 0.6, 1);
    for (const x of [37.6, 42.4]) fang(g, x, y + 4, 1.4, 5);
  }));
  const archer = walk((f, step, bob) => sprite(72, 92, 36, 82, g => {
    cel(g, P(`M26 ${32 + bob} L17 ${66 + bob} L22 ${62 + bob} L24 ${70 + bob} L29 ${60 + bob} L32 ${66 + bob} L34 ${40 + bob} Z`), C.wine, 3, 1.8); // 해진 망토
    for (const [x, dx] of [[29, -step], [39, step]]) {
      strap(g, C.bone[0], 3.4, [x + 2, 58], [x + 1 + dx, 70], [x + dx, 80], [x + 5 + dx, 80]);
      cel(g, oval(x + 1 + dx, 70, 2.8, 2.8), C.bone, 1, 1); // 무릎뼈
      line(g, C.leather[0], 2.4, [x + dx - 1, 75], [x + dx + 2, 74.4]);
    }
    strap(g, C.leather[0], 7, [27, 36 + bob], [23, 56 + bob]); // 화살통
    line(g, C.gold[0], 1.6, [23.6, 39 + bob], [29.6, 40.4 + bob]);
    for (const x of [20, 23.6, 27.2, 30.6]) { line(g, C.wood[0], 1.4, [x, 33 + bob], [x + 1, 37 + bob]); cel(g, poly([[x - 2.4, 27 + bob], [x, 33.4 + bob], [x + 2, 28 + bob]]), C.red, 0.8, 0.8); }
    strap(g, C.bone[0], 3.2, [36, 34 + bob], [36, 58 + bob]);
    for (const y of [41, 45.5, 50]) strap(g, C.bone[0], 2.2, [29, y + bob - 2], [36, y + bob + 1], [44, y + bob - 2]);
    cel(g, poly([[29, 56 + bob], [43, 56 + bob], [40, 63 + bob], [36, 60 + bob], [32, 63 + bob]]), C.bone, 2, 1.6); // 골반
    strap(g, C.rot[1], 4, [29, 57 + bob], [43, 57 + bob]);
    cel(g, poly([[29, 57 + bob], [34, 57 + bob], [33, 65 + bob], [28, 63 + bob]]), C.leather, 1.6, 1.2);
    cel(g, oval(37, 22 + bob, 12, 12), C.bone, 4, 2);
    cel(g, P(`M31 ${30 + bob} L47 ${30 + bob} L44 ${37 + bob} L34 ${37 + bob} Z`), C.bone, 1.4, 1.4);
    line(g, OUT, 1, [33, 31.6 + bob], [45, 31.6 + bob]);
    for (const x of [35, 38, 41, 44]) line(g, OUT, 1, [x, 30 + bob], [x, 34 + bob]); // 이빨
    cel(g, poly([[42, 24 + bob], [44, 27.6 + bob], [40.6, 27.6 + bob]]), C.coal, 0, 0.8);
    for (const x of [38, 45]) { cel(g, oval(x, 21 + bob, 3, 3.4), C.coal, 0.6, 1); dot(g, '#ffb14a', x - 1, 20 + bob, 2, 2); }
    cel(g, P(`M23 ${20 + bob} Q24 ${4 + bob} 39 ${6 + bob} Q49 ${8 + bob} 52 ${18 + bob} L47 ${17 + bob} Q38 ${10 + bob} 30 ${19 + bob} L28 ${32 + bob} Z`), C.slate, 3, 1.8); // 두건
    line(g, C.slate[2], 1.2, [29, 10 + bob], [39, 8 + bob], [47, 12 + bob]);
    cel(g, oval(30, 37 + bob, 6.4, 5), C.metal, 2, 1.6); // 어깨 보호대
    for (const dx of [-3, 2]) fang(g, 30 + dx, 33 + bob, 1.8, -4);
    for (const [c, w] of [[OUT, 6], [C.wood[2], 3]]) line(g, c, w, [50, 27 + bob], [61, 36 + bob], [63, 48 + bob], [61, 60 + bob], [50, 69 + bob]);
    for (const y of [35, 44, 52, 60]) line(g, C.leather[1], 2, [59, y + bob], [63.6, y + 1.4 + bob]);
    line(g, C.bone[2], 1.2, [50, 27 + bob], [46, 48 + bob], [50, 69 + bob]);
    strap(g, C.bone[0], 3, [36, 38 + bob], [50, 46 + bob], [62, 47 + bob]);
    strap(g, C.leather[0], 3, [46, 44 + bob], [54, 46.4 + bob]); // 손목 감개
    line(g, C.wood[0], 1.8, [46, 47 + bob], [68, 47 + bob]);
    cel(g, poly([[71, 47 + bob], [65, 43.6 + bob], [66.6, 47 + bob], [65, 50.4 + bob]]), C.steel, 1, 1);
    for (const s of [-1, 1]) line(g, C.red[2], 1.6, [49, 47 + bob], [45, 47 + s * 3 + bob]);
  }));
  const bomber = walk((f, step, bob) => sprite(80, 64, 40, 52, g => {
    for (const [x, dx] of [[24, -step], [36, step], [48, -step]]) {
      strap(g, C.coal[0], 3.2, [x, 40], [x + dx * 0.6 - 3, 44], [x + dx, 50], [x + dx + 5, 52]);
      cel(g, oval(x + dx * 0.6 - 3, 44, 2, 2), C.coal, 0.6, 1);
    }
    cel(g, oval(34, 32 + bob, 22, 17), C.rust, 6, 2.4);
    for (const [x, y, h] of [[20, 20, 7], [30, 15.6, 9], [41, 16, 8], [50, 21, 6], [13, 29, 6]]) cel(g, poly([[x - 3.4, y + 3 + bob], [x - 1, y - h + bob], [x + 3.4, y + 2 + bob]]), C.coal, 1.4, 1.4); // 등 가시
    for (const x of [22, 36, 47]) line(g, C.rust[1], 1.8, [x, 17 + bob], [x + 3, 32 + bob], [x - 1, 48 + bob]); // 껍질 마디
    line(g, C.fire[1], 2, [16, 34 + bob], [24, 38 + bob], [31, 44 + bob], [42, 45 + bob]); // 달아오른 핏줄
    line(g, C.fire[1], 1.6, [24, 38 + bob], [30, 32 + bob], [40, 34 + bob]);
    cel(g, oval(27, 29 + bob, 8.6, 8.6), C.fire, 3, 1.8);
    cel(g, oval(25.4, 27 + bob, 3, 3), [C.fire[2]], 0, 0);
    cel(g, oval(42, 38 + bob, 5.4, 5.4), C.fire, 2, 1.4);
    cel(g, oval(17, 38 + bob, 3.4, 3.4), C.fire, 1.4, 1.2);
    for (const [x, y] of [[36, 24], [46, 28], [22, 43]]) cel(g, oval(x, y + bob, 2, 2), C.rust, 0.8, 1);
    cel(g, oval(58, 36 + bob, 10.6, 9.6), C.coal, 3, 2);
    line(g, C.coal[2], 1.4, [51, 30 + bob], [57, 27 + bob], [64, 29 + bob]);
    for (const y of [32, 38]) { cel(g, oval(62.6, y + 1.5 + bob, 2.8, 2.6), [OUT], 0, 0); dot(g, '#ffe27a', 61, y + bob, 3, 3); }
    for (const [s, y] of [[-1, 41], [1, 45]]) strap(g, C.bone[0], 2.2, [63, y + bob], [69, y + 2 * s + bob], [70, y - 4 * s + bob]); // 집게턱
    line(g, C.coal[0], 2.4, [60, 28 + bob], [66, 18 + bob], [72, 20 + bob]);
    line(g, C.coal[0], 2.4, [55, 28 + bob], [54, 17 + bob], [59, 14 + bob]);
    for (const [x, y] of [[72, 20], [59, 14]]) cel(g, oval(x, y + bob, 2.6, 2.6), C.fire, 1, 1);
  }));
  const spider = walk((f, step, bob) => sprite(112, 72, 56, 56, g => {
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const x = 46 + i * 7, d = (i + (s > 0)) % 2 ? step : -step;
      const hip = [x, 38 + bob], knee = [x + (i - 1.5) * 11 + d * 0.6, 22 + (s > 0 ? 8 : 0) + bob], tip = [x + (i - 1.5) * 18 + d, s > 0 ? 58 : 50];
      const mid = [knee[0] + (tip[0] - knee[0]) * 0.55 + (i < 2 ? -2 : 2), knee[1] + (tip[1] - knee[1]) * 0.55];
      strap(g, s > 0 ? C.charcoal[0] : C.charcoal[1], 3.4, hip, knee, mid);
      strap(g, s > 0 ? C.charcoal[0] : C.charcoal[1], 2.2, mid, tip);
      cel(g, oval(...knee, 2.6, 2.6), C.charcoal, 1, 1); // 마디
      for (const t of [0.35, 0.65]) line(g, C.charcoal[2], 1, [knee[0] + (mid[0] - knee[0]) * t, knee[1] + (mid[1] - knee[1]) * t], [knee[0] + (mid[0] - knee[0]) * t + (i < 2 ? -3 : 3), knee[1] + (mid[1] - knee[1]) * t - 2]); // 털
      line(g, C.bone[1], 1.2, tip, [tip[0] + (i < 2 ? -2.4 : 2.4), tip[1] + 1]);
    }
    cel(g, oval(40, 35 + bob, 19, 15), C.charcoal, 6, 2.4);
    tufts(g, C.charcoal, [[27, 25], [34, 21.6], [42, 21], [50, 24], [23, 32]].map(([x, y]) => [x, y + bob]), 4.6, -3);
    cel(g, poly([[34, 27 + bob], [46, 27 + bob], [42, 35 + bob], [46, 44 + bob], [34, 44 + bob], [38, 35 + bob]]), C.red, 2, 1.4); // 모래시계 무늬
    for (const [x, y] of [[26, 33], [28, 41], [52, 33], [51, 42]]) cel(g, oval(x, y + bob, 2.6, 2), C.moss, 0.8, 1);
    line(g, C.charcoal[2], 1.4, [26, 28 + bob], [33, 24 + bob], [42, 23.6 + bob]);
    cel(g, oval(66, 39 + bob, 11.6, 10.6), C.charcoal, 3, 2);
    for (const [x, y, r] of [[71, 36, 4], [65, 34, 3], [75, 41, 3], [68, 30.6, 2], [74, 33, 2]]) { cel(g, oval(x + r / 2 - 1, y + bob - 1 + r / 2, r / 2 + 1, r / 2 + 1), [OUT], 0, 0); dot(g, C.red[2], x - 1, y + bob - 1, r, r); }
    dot(g, C.fire[2], 71, 36 + bob, 1.4, 1.4);
    for (const x of [69, 76]) strap(g, C.bone[2], 2, [x, 45 + bob], [x + 2, 49 + bob], [x - 1, 53 + bob]); // 독니
    dot(g, C.moss[2], 67, 54 + bob, 2, 3);
  }));
  const deer = walk((f, step, bob) => sprite(104, 104, 48, 90, g => {
    const leg = (x, dx, c) => {
      strap(g, c, 4.4, [x, 62 + bob], [x + dx * 0.5 + 1, 76]);
      strap(g, c, 3, [x + dx * 0.5 + 1, 76], [x + dx, 86]);
      cel(g, poly([[x + dx - 2.6, 85], [x + dx + 2.6, 85], [x + dx + 3.6, 90], [x + dx - 2.6, 90]]), C.coal, 1, 1.2); // 발굽
    };
    leg(32, -step, C.tan[1]);
    leg(58, step, C.tan[1]);
    cel(g, P(`M23 ${52 + bob} Q12 ${48 + bob} 16 ${40 + bob} L27 ${49 + bob} Z`), C.cream, 2, 1.8);
    cel(g, oval(44, 58 + bob, 24, 13), C.tan, 6, 2.2);
    cel(g, P(`M26 ${65 + bob} Q44 ${75 + bob} 64 ${63 + bob} Q46 ${68 + bob} 26 ${65 + bob} Z`), C.cream, 1.4, 0.8);
    cel(g, oval(26, 55 + bob, 6, 7), C.cream, 2, 1);
    line(g, C.tan[1], 3, [27, 47 + bob], [42, 45.6 + bob], [58, 49 + bob]); // 등줄기
    for (const [x, y] of [[34, 52], [40, 50], [47, 51], [38, 57], [45, 58], [53, 55], [31, 60]]) cel(g, oval(x, y + bob, 1.8, 1.4), [C.cream[2]], 0, 0);
    line(g, C.tan[1], 1.4, [52, 52 + bob], [56, 62 + bob], [54, 68 + bob]);
    cel(g, P(`M56 ${52 + bob} L66 ${32 + bob} L77 ${36 + bob} L68 ${64 + bob} Z`), C.tan, 4, 2);
    tufts(g, C.cream, [[68, 50], [65, 56], [62, 61]].map(([x, y]) => [x, y + bob]), -7, -2);
    for (const [c, x] of [[C.wood[1], 66], [C.wood[2], 73]]) {
      strap(g, c, 3.4, [x, 26 + bob], [x - 4, 15 + bob], [x - 13, 9 + bob], [x - 18, 3 + bob]);
      strap(g, c, 2.6, [x - 4, 15 + bob], [x + 3, 9 + bob], [x + 4, 2 + bob]);
      strap(g, c, 2.4, [x - 9, 12 + bob], [x - 8, 2 + bob]);
      strap(g, c, 2, [x - 13, 9 + bob], [x - 20, 11 + bob]);
      for (const [a, b] of [[-18, 3], [4, 2], [-8, 2]]) dot(g, C.bone[2], x + a - 1, b - 1 + bob, 2, 2);
    }
    cel(g, poly([[67, 28 + bob], [56, 19 + bob], [71, 23 + bob]]), C.tan, 2, 1.6);
    cel(g, poly([[65, 26 + bob], [59, 21 + bob], [69, 24 + bob]]), C.coral, 0, 0.6);
    cel(g, P(`M66 ${28 + bob} Q76 ${22 + bob} 82 ${30 + bob} L93 ${38 + bob} Q93 ${43 + bob} 87 ${43 + bob} L72 ${41 + bob} Q66 ${38 + bob} 66 ${28 + bob} Z`), C.tan, 3, 2);
    cel(g, P(`M80 ${38 + bob} L92 ${39 + bob} Q91 ${43 + bob} 86 ${43 + bob} L78 ${42 + bob} Z`), C.cream, 1, 0.8);
    cel(g, oval(80, 32.6 + bob, 2.6, 2.6), [OUT], 0, 0);
    dot(g, C.bone[2], 80, 31 + bob, 1.4, 1.4);
    cel(g, oval(91.6, 38.4 + bob, 2.6, 2.2), C.coal, 0.6, 1);
    line(g, OUT, 1, [84, 41.6 + bob], [90, 41 + bob]);
    leg(27, step, C.tan[0]);
    leg(52, -step, C.tan[0]);
  }));
  const boar = walk((f, step, bob) => sprite(96, 72, 48, 62, g => {
    const leg = (x, dx, c) => {
      strap(g, c, 6, [x, 46 + bob], [x + dx * 0.6, 54], [x + dx, 59]);
      cel(g, poly([[x + dx - 4, 57], [x + dx + 3, 57], [x + dx + 4.4, 62], [x + dx - 4, 62]]), C.coal, 1, 1.4); // 갈라진 발굽
      line(g, OUT, 1, [x + dx + 0.4, 59], [x + dx + 0.8, 62]);
    };
    leg(32, -step, C.boot[1]);
    leg(60, step, C.boot[1]);
    strap(g, C.boot[0], 2.2, [17, 32 + bob], [10, 28 + bob], [12, 20 + bob]);
    tufts(g, C.coal, [[12, 21 + bob]], 6, -2);
    cel(g, oval(42, 38 + bob, 27, 18, -0.08), C.boot, 8, 2.4);
    for (let i = 0; i < 9; i++) cel(g, poly([[20 + i * 5, 24 + bob - (i > 1 && i < 8 ? 1.4 : 0)], [20 + i * 5, 11 + bob - (i % 2) * 3], [27 + i * 5, 23 + bob]]), C.coal, 1, 1.2); // 뻣뻣한 갈기
    for (const [x, y] of [[26, 34], [34, 30], [44, 33], [52, 29], [31, 44], [47, 45]]) line(g, C.boot[2], 1.2, [x, y + bob], [x - 5, y + 2 + bob]);
    for (const [x, y] of [[24, 48], [38, 52], [50, 50]]) cel(g, oval(x, y + bob, 4, 2.4), C.rust, 0.8, 1); // 진흙
    line(g, C.coral[2], 1.4, [36, 30 + bob], [44, 40 + bob]); // 흉터
    line(g, C.coral[2], 1.4, [41, 29 + bob], [47, 37 + bob]);
    cel(g, P(`M60 ${27 + bob} Q76 ${24 + bob} 82 ${36 + bob} L90 ${42 + bob} L88 ${52 + bob} Q70 ${56 + bob} 60 ${48 + bob} Z`), C.boot, 4, 2);
    cel(g, poly([[64, 28 + bob], [59, 14 + bob], [73, 26 + bob]]), C.coal, 1.4, 1.6);
    cel(g, poly([[65, 26 + bob], [62, 18 + bob], [70, 25 + bob]]), C.coral, 0, 0.6);
    cel(g, oval(89, 47 + bob, 4.4, 6.4), C.coral, 2, 1.6);
    for (const y of [45, 50]) dot(g, OUT, 89, y + bob, 2, 2.6);
    line(g, OUT, 1.8, [71, 31 + bob], [81, 35 + bob]);
    cel(g, oval(77.6, 35.6 + bob, 3, 2.6), [OUT], 0, 0);
    dot(g, C.red[2], 76, 34 + bob, 3, 3);
    dot(g, C.fire[2], 77, 34 + bob, 1.2, 1.2);
    for (const [x, h] of [[77, 0], [83, 2]]) {
      cel(g, P(`M${x} ${53 + bob} Q${x + 9} ${55 + bob} ${x + 9 + h} ${40 + bob - h} Q${x + 5} ${49 + bob} ${x} ${49 + bob} Z`), C.bone, 2, 1.4); // 굽은 엄니
      line(g, C.bone[2], 1, [x + 4, 51 + bob], [x + 7.4, 46 + bob]);
    }
    for (const x of [66, 72]) line(g, C.boot[1], 1.2, [x, 46 + bob], [x + 4, 49 + bob]);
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
    bow: (g, c) => { // 손 (24, 46) 이 활 가운데를 쥔다
      strap(g, c === C.stone ? C.plank[0] : c[0], 2.6, [18, 27], [23, 35], [25, 46], [23, 57], [18, 65]);
      line(g, '#f6f1df', 1, [18, 27], [18, 65]);
      strap(g, C.leather[0], 3.6, [25, 42], [25, 50]);
    },
    hoe: g => { haft(g, 9); cel(g, P('M21 8 L38 9 Q42 14 40 22 L34 20 L33 14 L21 14 Z'), C.metal, 2.4, 1.8); },
    shovel: g => { haft(g, 18); cel(g, P('M17 18 L17 9 Q24 -2 31 9 L31 18 Q24 21 17 18 Z'), C.metal, 2.6, 1.8); },
    rod: g => { strap(g, C.plank[0], 2, [24, 52], [24, 2]); line(g, '#f6f1df', 1.2, [24, 3], [30, 20]); cel(g, oval(27, 40, 3, 3), C.metal, 1.4, 1.3); },
    saw: g => {
      cel(g, P('M20 36 L20 6 Q24 1 28 6 L28 36 Z'), C.steel, 2, 1.6);
      for (let y = 8; y < 36; y += 5) for (const [x, s] of [[20, -1], [28, 1]]) cel(g, poly([[x, y], [x + s * 3, y + 1], [x, y + 3]]), C.metal, 0, 1);
      line(g, C.steel[1], 1.4, [24, 7], [24, 34]);
      cel(g, poly([[16, 34], [33, 34], [32, 52], [17, 52]]), C.fire, 4, 1.8);
      strap(g, C.charcoal[0], 2.6, [16, 38], [10, 42], [13, 52], [18, 52]);
      cel(g, oval(25, 43, 4, 4), C.charcoal, 1.4, 1.2);
    },
    drill: g => {
      cel(g, poly([[20, 16], [24, 4], [28, 16]]), C.steel, 2, 1.4);
      cel(g, poly([[20, 16], [28, 16], [28, 22], [20, 22]]), C.metal, 2, 1.4);
      cel(g, poly([[16, 22], [32, 22], [31, 44], [17, 44]]), C.gold, 4, 1.8);
      for (const y of [27, 32, 37]) line(g, C.gold[1], 1.6, [19, y], [29, y]);
      cel(g, poly([[19, 44], [29, 44], [28, 54], [20, 54]]), C.charcoal, 2, 1.6);
    },
  };
  // 새 그림의 손에 드는 활: 손잡이(12, 19)를 쥐고 앞으로 휜 곡궁. 시위는 그릴 때 긋는다 (그림에 넣으면 굵어진다)
  const bows = [1, 2].map(tier => sprite(22, 38, 12, 19, g => {
    line(g, (tier > 1 ? C.deep : C.plank)[0], 2, [8, 4], [12, 6], [14, 11], [14, 15], [12, 19], [14, 23], [14, 27], [12, 32], [8, 34]);
    line(g, (tier > 1 ? C.red : C.leather)[0], 3, [12, 17], [12, 21]);
    if (tier > 1) for (const y of [4, 34]) dot(g, C.steel[2], 7, y - 1, 2, 2); // 강철 활 끝
  }));
  // pull > 0 이면 시위를 당긴 채 화살을 메긴다. (x, y) = 쥔 손
  function holdBow(g, tier, x, y, pull = 0) {
    const b = bows[tier > 1 ? 1 : 0], at = x + 2; // 몸에 덜 겹치게 조금 앞
    g.drawImage(b.img, at - b.ax, y - b.ay);
    line(g, '#d8d0b4', 1, [at - 4, y - 15], [at - 4 - pull, y], [at - 4, y + 15]);
    if (!pull) return;
    const nock = at - 4 - pull;
    strap(g, C.plank[2], 1, [nock, y], [at + 9, y]);
    cel(g, poly([[at + 9, y - 2.5], [at + 14, y], [at + 9, y + 2.5]]), C.steel, 0.8, 1);
    cel(g, poly([[nock - 1, y - 2.5], [nock + 4, y], [nock - 1, y + 2.5]]), C.red, 0, 0.8);
  }

  // 걷거나 서 있을 때 손에 든 모습: 손 = (0, 0)
  const inHand = (tool, tier) => g => {
    g.scale(0.8, 0.8);
    g.translate(-24, -46);
    (TOOLS[tool] || TOOLS.sword)(g, METALS[tier] || C.metal);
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
          (TOOLS[tool] || TOOLS.sword)(g, METALS[tier]); // 새 무기는 칼 자세를 빌린다
          g.restore();
        }
        if (name === 'shoot' && pose.s < 0.75) { // 메긴 화살
          const [hx, hy] = pose.far[2], [nx, ny] = pose.near[2];
          line(g, C.plank[0], 1.6, [hx, hy], [nx + 9, ny]);
          cel(g, poly([[nx + 8, ny - 2.8], [nx + 14, ny], [nx + 8, ny + 2.8]]), C.metal, 0, 1);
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
  // 비옥한 땅의 잔디: 둘레 땅 색에 초록을 섞어, 튀지 않으면서 알아볼 수 있게
  const blend = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
  const LUSH = { base: ['#628f2c', '#709e34', '#7ead3e'], lo: '#436b1e', hi: '#b4d455' };
  const TURF = LAND.map(p => ({ base: p.base.map((c, i) => blend(c, LUSH.base[i], 0.75)), lo: blend(p.lo, LUSH.lo, 0.6), hi: blend(p.hi, LUSH.hi, 0.6) }));
  const FURROW = ['#3d2616', '#7d5434', '#5b3a24', '#5b3a24']; // 골, 둔덕, 흙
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
      const stray = (noise(x, y, 9, 91) - 0.5) * 12; // 폐허를 잇는 흙길: 가장자리를 흩뜨린다
      if (s.trail && s.trail[tile(x + stray, y - stray)]) v = Math.max(v, 0.67 + (noise(x, y, 5, 92) - 0.5) * 0.14);
      for (const q of sites) {
        const d = Math.hypot(x - q.x, y - q.y) / q.r;
        if (d < 1.6) v = Math.max(v, 0.9 - d * 0.22 + (noise(x, y, 9, 13) - 0.5) * 0.3);
      }
      return v;
    };
    // 비옥한 땅: 칸 네모가 아니라 물가처럼 둥글고 울퉁불퉁한 자리. 풀 단계, 아니면 -1
    const plot = (x, y) => {
      if (!s.soil) return -1;
      const gx = x / T - 0.5, gy = y / T - 0.5, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
      let cover = 0, most = 0, near = -1;
      for (let i = 0; i < 4; i++) {
        const tx = x0 + (i & 1), ty = y0 + (i >> 1), k = ty * M + tx;
        if (tx < 0 || ty < 0 || tx >= M || ty >= M || !s.soil[k]) continue;
        const w = (i & 1 ? fx : 1 - fx) * (i >> 1 ? fy : 1 - fy);
        cover += w;
        if (w > most) { most = w; near = k; }
      }
      return near >= 0 && cover + (noise(x, y, 5, 61) - 0.5) * 0.3 + (noise(x, y, 1.6, 66) - 0.5) * 0.34 > 0.5 ? RE.sodStage(s, near) : -1; // 잔 노이즈로 가장자리를 흩뜨린다
    };
    return { tile, wet, land, bare, plot };
  }
  // 한 번에 그리면 20~35ms 라 걸을 때 화면이 멈칫한다. 중간에 yield 로 멈출 수 있게 해 두고 view.js 가 프레임마다 조금씩 돌린다
  function* groundSteps(s, snowy, cx, cy) {
    const t = terrain(s), SIZE = RE.SIZE, ox = cx * CHUNK, oy = cy * CHUNK;
    const c = make(CHUNK, CHUNK), g = c.getContext('2d', { willReadFrequently: true }), img = g.createImageData(CHUNK, CHUNK); // 다 그린 뒤 refart 가 다시 읽는다
    const RGB = {};
    const rgb = h => RGB[h] || (RGB[h] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
    // 한 점의 색: 단색, 또는 [세 톤, 밝기] (톤은 픽셀마다 점묘로 고른다). cat = 무엇인지 (경계 찾기용)
    let cat = 0;
    const color = (x, y, sx, sy) => {
      cat = 1;
      if (x < -128 || y < -128 || x >= SIZE + 128 || y >= SIZE + 128) return noise(sx, sy * 2, 40, 5) > 0.55 ? '#1c2636' : '#19212f'; // 그 안쪽 바깥은 땅을 이어 그리고 안개가 덮는다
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
      const grown = t.plot(x, y);
      if (grown >= 0) {
        // 자랄수록 풀 덤불이 번져 잔디가 된다
        if (grown === 3 || noise(x, y, 4.5, 63) > [2, 0.68, 0.46][grown]) { cat = 60 + shown; return [TURF[shown].base, k]; }
        const row = ((y % 4) + 4) % 4 | 0;
        cat = 11 + row;
        return grown && row === 1 && noise(x, y, 1.6, 64) > 0.7 ? '#a9c64e' : FURROW[row]; // 새싹
      }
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
      if (j % 4 === 3) yield;
    }
    for (let j = 1; j <= HALF; j++) {
      for (let i = 1; i <= HALF; i++) {
        const n = j * ROW + i, c0 = cats[n], edge = cats[n - 1] !== c0 || cats[n + 1] !== c0 || cats[n - ROW] !== c0 || cats[n + ROW] !== c0;
        for (let q = 0; q < 4; q++) {
          const px = (i - 1) * 2 + (q & 1), py = (j - 1) * 2 + (q >> 1);
          data[py * CHUNK + px] = pixel(edge ? sample(px, py, 1) : seen[n], px, py);
        }
      }
      if (j % 4 === 0) yield;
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
        if (x < -24 || x > CHUNK + 24 || y < -5 || y > CHUNK + 32 || wx < -96 || wy < -96 || wx > SIZE + 96 || wy > SIZE + 96) continue;
        list.push([y, x, wx, wy, i, j]);
      }
    }
    list.sort((a, b) => a[0] - b[0]);
    const pool = (x, y, color, shine) => { px(color, x - 5, y - 1, 11, 3); px(color, x - 3, y - 2, 7, 5); px(shine, x - 2, y - 1, 4, 1); }; // 작고 둥근 물웅덩이
    const pebble = (x, y, w, dark, light) => { // 테를 두른 둥근 잔돌
      px(OUT, x + 1, y - 4, w - 4, 1); px(OUT, x, y - 3, w - 2, 1); px(OUT, x - 1, y - 2, w, 2); px(OUT, x, y, w - 2, 1);
      px(dark, x + 1, y - 3, w - 4, 1); px(dark, x, y - 2, w - 2, 2); px(light, x + 1, y - 2, 2, 1);
    };
    const grass = (x, y, i, j, blades, { lo, hi }) => {
      for (let b = 0; b < blades; b++) {
        const bx = x + b * 3 - blades, tall = 3 + ((rnd(i + b, j, 25) * 6) | 0), lean = (b - blades / 2) * 0.35;
        for (let h = 0; h < tall; h++) px(h > tall * 0.55 ? hi : lo, Math.round(bx + lean * h * 0.5), y - h, h < 2 ? 2 : 1, 1);
      }
    };
    let drawn = 0;
    for (const [y, x, wx, wy, i, j] of list) {
      if (++drawn % 32 === 0) yield;
      if (t.wet(wx, wy) > 0.32) continue;
      const kind = t.land(wx, wy), dirt = t.bare(wx, wy, kind), k = rnd(i, j, 23), shown = snowy ? SNOW : kind, pal = LAND[shown];
      const grown = t.plot(wx, wy);
      if (grown >= 0) { // 다 자란 땅은 둘레보다 풀이 조금 더 빽빽하고 잔꽃이 핀다. 잔돌은 없다
        if (grown === 3 && k < 0.85) grass(x, y, i, j, 2 + ((rnd(i, j, 24) * 3) | 0), TURF[shown]);
        else if (grown === 3 && k > 0.9) { px('#fbf6e4', x - 2, y, 5, 1); px('#fbf6e4', x - 1, y - 1, 3, 3); px('#f2b32f', x, y, 1, 1); }
        continue;
      }
      if (dirt > 0.62) {
        const [dark, light] = pal.stone || (shown === SNOW ? ['#9aa3b8', '#cbd3e2'] : ['#a48a68', '#cbb491']);
        if (k < 0.07) pebble(x, y, 7, dark, light);
        else if (k < 0.2) px(pal.edge || DIRT_EDGE, x, y, 3, 1);
        else if (shown === 7 && k > 0.985) pool(x, y, '#3a5a78', '#a9c8e0');
        else if (dirt < 0.66 && pal.tuft > 0.2) for (let b = 0; b < 4; b++) { // 흙 가장자리로 넘어온 풀
          const tall = 2 + ((rnd(i + b, j, 28) * 5) | 0);
          px(pal.lo, x + b * 2 - 4, y - tall + 1, 2, tall);
          px(pal.base[2], x + b * 2 - 4, y - tall, 1, 2);
        }
        continue;
      }
      const edge = dirt > 0.57; // 흙길 가장자리에는 풀이 빽빽하다
      if (shown === 8 && k > 0.975) { px('#7e2416', x - 6, y, 7, 2); px('#d9541f', x - 4, y, 4, 1); px('#7e2416', x, y - 1, 6, 2); px('#f08a2c', x + 1, y - 1, 3, 1); } // 용암이 비치는 가는 틈
      else if (shown === 7 && k > 0.993) { px(pal.lo, x - 6, y, 6, 1); px(pal.lo, x, y - 1, 5, 1); px(pal.lo, x + 3, y + 1, 4, 1); } // 번개 맞은 틈은 어두운 실금으로
      else if (!snowy && (kind === 0 || kind === 1 || kind === 5) && rnd(i, j, 29) < (edge ? 0.09 : 0.03)) g.drawImage(plants[k > 0.8 ? 2 : k > 0.4 ? 1 : 0], x - 22, y - 31);
      else if (k < (edge ? 0.85 : pal.tuft)) grass(x, y, i, j, 2 + ((rnd(i, j, 24) * (edge ? 4 : 3)) | 0), pal);
      else if (!snowy && (kind === 0 || kind === 1 || kind === 5) && k > 0.945) { // 작은 꽃: 초원 흰색, 숲 보라, 고원 노랑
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
      } else if (pal.stone && k > 0.9) pebble(x, y, 9, pal.stone[0], pal.stone[1]);
      else if (kind === 4 && k > 0.78) { px('#c4a268', x, y, 8, 1); px('#f8e6bb', x + 2, y - 1, 8, 1); }
      else if (kind === 3 && k > 0.93) { pool(x, y, '#3b3a52', '#7f7aa8'); if (rnd(i, j, 27) < 0.4) { px(OUT, x - 1, y, 7, 4); px('#6f8a34', x, y, 5, 2); } }
      else if (kind === 7 && k > 0.975) pool(x, y, '#27445e', '#8fb4cc');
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
  const fillTile = [0, 1].map(v => patch(g => { // 흙으로 메운 땅: 다진 흙과 자갈
    cel(g, diamond, ['#a67648'], 0, 0);
    for (let i = 0; i < 22; i++) {
      const x = 4 + rnd(i, v, 73) * 56, y = 2 + rnd(i, v, 74) * 28;
      dot(g, rnd(i, v, 75) > 0.5 ? '#8a5c35' : '#c2955f', x, y, rnd(i, v, 76) > 0.7 ? 4 : 2, 2);
    }
  }));
  // ── 깐 바닥: 마름모 한 칸. mask = 바닥이 이어지는 쪽 (1 -y · 2 +x · 4 +y · 8 -x). 트인 쪽은 테두리(판석·데크·콘크리트)나 흩어진 가장자리(흙·자갈·잔디) ──
  const paved = new Map();
  const RIM = { 3: ['#6b6256', '#4d463d'], 4: ['#7a5230', '#54371f'], 5: ['#8d897f', '#66625a'] }; // 단단한 바닥의 [테두리, 옆면]
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const lit = (h, d) => rgb(h).map(v => Math.max(0, Math.min(255, v + d)));
  const one = (list, x, y, seed) => list[(rnd(x, y, seed) * list.length) | 0];
  function paveTile(kind, mask, tx = 0, ty = 0, bloom = false) {
    const turf = kind === 6 ? ART.turf : null, N = turf ? turf.size : 4, wrap = v => ((v % N) + N) % N;
    const ox = turf ? wrap((tx - ty) * 32) : wrap(tx), oy = turf ? wrap((tx + ty) * 16) : wrap(ty); // 잔디 무늬는 지형과 같이 화면에 고정
    const id = `${kind} ${mask} ${ox} ${oy} ${bloom ? 1 : 0} ${turf ? 1 : 0}`;
    let c = paved.get(id);
    if (c) return c;
    c = make(72, 40);
    const g = c.getContext('2d'), img = g.createImageData(72, 40), rim = RIM[kind];
    const spot = (px, py) => { const dx = px + 0.5 - 36, dy = py + 0.5 - 20; return [(dy + dx / 2) / 2, (dy - dx / 2) / 2]; }; // 칸 안의 세상 자리 -8..8
    const inside = (px, py) => {
      const [u, v] = spot(px, py);
      const lim = bit => 8 + (rim || mask & bit ? 0 : (noise(px + ox * 31, py + oy * 17, 3, 91) - 0.55) * 4);
      return v >= -lim(1) && u <= lim(2) && v <= lim(4) && u >= -lim(8);
    };
    const color = (px, py, u, v) => {
      const a = u + 8, b = v + 8, r = rnd(px + ox * 72, py + oy * 40, 3);
      if (kind === 1) { // 다진 흙
        if (r > 0.975) return rgb('#8a6440');
        if (r < 0.012) return rgb('#c7a579');
        const n = noise(px + ox * 31, py + oy * 17, 7, 5);
        return rgb(n > 0.62 ? '#b38b5e' : n < 0.34 ? '#9f784e' : '#a98155');
      }
      if (kind === 2) { // 자갈: 흙 위에 크기가 다른 조약돌을 흩어 놓는다 (칸마다 자리를 흔든 점 중 가까운 것)
        const X = px + ox * 72, Y = (py + oy * 40) * 1.5, gx = Math.floor(X / 6), gy = Math.floor(Y / 6);
        let best = 99, id = 0, ey = 0;
        for (let j = gy - 1; j <= gy + 1; j++) {
          for (let i = gx - 1; i <= gx + 1; i++) {
            const dx = X - (i + rnd(i, j, 4)) * 6, dy = Y - (j + rnd(i, j, 15)) * 6, d = Math.hypot(dx, dy) - rnd(i, j, 16) * 1.6;
            if (d < best) { best = d; id = (rnd(i, j, 17) * 5) | 0; ey = dy; }
          }
        }
        if (best > 2.1) return rgb(r > 0.8 ? '#8d7a5e' : '#7a6a52'); // 돌 사이 흙
        const stone = ['#b9b3a7', '#9f998d', '#857e72', '#cdc8bc', '#948a7a'][id];
        return lit(stone, ey < -1 ? 18 : ey > 1 ? -28 : 0);
      }
      if (kind === 3) { // 판석 2×2
        const lu = a % 8, lv = b % 8;
        if (lu < 0.7 || lv < 0.7) return rgb('#6b6256');
        const stone = one(['#aaa396', '#bbb4a5', '#9a9284'], ox * 2 + (a >= 8), oy * 2 + (b >= 8), 8);
        return lit(stone, lu < 1.7 || lv < 1.7 ? 16 : r > 0.92 ? -16 : 0);
      }
      if (kind === 4) { // 데크: 널이 x 축으로 이어진다
        const row = Math.floor(b / 4), lv = b % 4, joint = rnd(ox, oy * 4 + row, 10) * 16;
        if (lv < 0.55 || Math.abs(a - joint) < 0.45) return rgb('#6b4327');
        if (Math.abs(a - joint) < 1.3 && Math.abs(lv - 2) < 0.5) return rgb('#4a2f1c');
        return lit(one(['#b5844c', '#a87840', '#bd8d55'], oy * 4 + row, 1, 11), rnd(Math.floor(a * 1.5), row * 7 + oy, 12) > 0.8 ? -14 : 0);
      }
      if (kind === 5) { // 콘크리트 판
        if (a < 0.6 || b < 0.6) return rgb('#8f8b81');
        return rgb(a < 1.4 || b < 1.4 ? '#c8c4bb' : r > 0.94 ? '#a39f95' : r < 0.03 ? '#cbc8bf' : '#b6b2a8');
      }
      const mow = Math.floor(a / 4) & 1 ? 12 : -6; // 잔디: 깎은 줄무늬
      if (turf) {
        const i = (wrap(oy + py - 20) * N + wrap(ox + px - 36)) * 4;
        return [turf.data[i] + mow, turf.data[i + 1] + mow + 4, turf.data[i + 2] + mow].map(n => Math.max(0, Math.min(255, n)));
      }
      return lit(r > 0.9 ? '#93bd52' : r < 0.08 ? '#55802a' : '#74a03a', mow);
    };
    const put = (i, c3) => { img.data.set(c3, i * 4); img.data[i * 4 + 3] = 255; };
    for (let py = 0; py < 40; py++) {
      for (let px = 0; px < 72; px++) {
        const [u, v] = spot(px, py);
        if (inside(px, py)) {
          const edge = rim && ((!(mask & 1) && v < -7) || (!(mask & 2) && u > 7) || (!(mask & 4) && v > 7) || (!(mask & 8) && u < -7));
          put(py * 72 + px, edge ? rgb(rim[0]) : color(px, py, u, v));
        } else if (rim && inside(px, py - 3) && ((u > 8 && !(mask & 2)) || (v > 8 && !(mask & 4)))) put(py * 72 + px, rgb(rim[1])); // 아래쪽 옆면
      }
    }
    g.putImageData(img, 0, 0);
    if (bloom) {
      for (let i = 0; i < 4; i++) {
        const fx = 36 + Math.round((rnd(i, ox + oy * 3, 13) - 0.5) * 40), fy = 20 + Math.round((rnd(i, oy + ox * 5, 14) - 0.5) * 18);
        if (!inside(fx, fy)) continue;
        const petal = i & 1 ? '#f2a7b8' : '#f6f1df';
        for (const [x, y] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) dot(g, petal, fx + x, fy + y, 2, 2);
        dot(g, '#ffc83d', fx, fy, 2, 2);
      }
    }
    if (paved.size > 600) paved.clear();
    paved.set(id, c);
    return c;
  }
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

  // ── 마당 ──
  const flowerbed = sprite(72, 56, 36, 34, g => {
    const p = at(36, 34);
    face(g, [p(-7, -7), p(7, -7), p(7, 7), p(-7, 7)], C.deep[0], 1.6);
    [[-4, -4], [2, -5], [-5, 2], [0, 0], [-2, 5], [5, 0], [3, 5]].forEach(([u, v], i) => { // 뒤에서 앞으로
      const [x, y] = p(u, v);
      cel(g, oval(x, y - 2, 6, 3.6), C.leaf, 1.4, 1.2);
      cel(g, oval(x, y - 6, 3.4), [C.red, C.gold, C.cream, C.coral][i % 4], 1, 1.2);
      dot(g, C.straw[2], x - 1, y - 7, 2, 2);
    });
  }, false).img;
  const flowerbedBloom = sprite(72, 56, 36, 34, g => { // 물 먹고 활짝 핀 꽃밭: 흙이 젖고 송이가 크다
    const p = at(36, 34);
    face(g, [p(-7, -7), p(7, -7), p(7, 7), p(-7, 7)], C.coal[0], 1.6);
    [[-5, -5], [0, -6], [5, -4], [-6, 1], [-1, -1], [4, 1], [-3, 5], [2, 6], [6, 5]].forEach(([u, v], i) => {
      const [x, y] = p(u, v), c = [C.red, C.gold, C.cream, C.coral, C.plum][i % 5];
      cel(g, oval(x, y - 2, 6, 3.4), C.leaf2, 1.4, 1.2);
      for (const [dx, dy] of [[-2.6, 0], [2.6, 0], [0, -2.4], [0, 2]]) cel(g, oval(x + dx, y - 8 + dy, 2.6), c, 0.8, 1);
      dot(g, C.straw[2], x - 1, y - 9, 2, 2);
    });
  }, false).img;
  // 고양이: 앉은 모습(-1)과 걷는 두 장면(0, 1). 오른쪽을 본다
  const kitty = step => sprite(48, 40, 24, 36, g => {
    const sit = step < 0, fur = C.rust, hx = sit ? 27 : 33, hy = sit ? 16 : 19;
    strap(g, fur[0], 3, ...(sit ? [[16, 34], [9, 34], [7, 28]] : [[11, 24], [6, 18], [8, 11]]));
    if (!sit) [[14, 0], [19, 1], [27, 1], [32, 0]].forEach(([x, k]) => strap(g, fur[k === step ? 0 : 1], 2.6, [x, 28], [x + (k === step ? 3 : -2), 35]));
    cel(g, sit ? P('M15 36 Q12 23 21 20 Q31 19 32 27 L31 36 Z') : oval(22, 25, 12, 7), fur, 2.6);
    if (sit) for (const x of [24, 30]) cel(g, oval(x, 35, 2.8, 2), C.cream, 0.8, 1.2);
    for (const [x, y] of sit ? [[17, 26], [16, 30]] : [[16, 19], [21, 18]]) line(g, fur[1], 1.8, [x, y], [x + 3, y + (sit ? 1 : 4)]);
    cel(g, poly([[hx - 8, hy - 2], [hx - 6, hy - 12], [hx - 1, hy - 6]]), fur, 1.2, 1.4);
    cel(g, poly([[hx + 1, hy - 6], [hx + 6, hy - 12], [hx + 8, hy - 2]]), fur, 1.2, 1.4);
    cel(g, oval(hx, hy, 8.5, 7.5), fur, 2);
    cel(g, oval(hx + 1.5, hy + 3.5, 4.5, 3), C.cream, 0.8, 0);
    line(g, fur[1], 1.6, [hx - 1, hy - 6], [hx - 1, hy - 4]);
    line(g, fur[1], 1.6, [hx + 3, hy - 6], [hx + 3, hy - 4]);
    dot(g, OUT, hx - 3, hy - 2, 2, 3);
    dot(g, OUT, hx + 4, hy - 2, 2, 3);
    dot(g, C.coral[0], hx, hy + 2, 2, 1);
  }).img;
  const cat = { sit: kitty(-1), walk: [kitty(0), kitty(1)], ax: 24, ay: 36 };
  const well = sprite(80, 96, 40, 72, g => {
    const p = at(40, 72);
    box(g, p, -7, -7, 7, 7, 0, 12, C.stone, 1.8);
    face(g, [p(-5, -5, 12), p(5, -5, 12), p(5, 5, 12), p(-5, 5, 12)], C.glass[1], 1.6);
    line(g, C.glass[2], 1.4, p(-3, 2, 12), p(1, -2, 12));
    post(g, p, -6, 0, 12, 42, 1.3, C.deep);
    strap(g, C.straw[1], 1.4, p(0, 0, 44), p(0, 0, 26));
    box(g, p, -1.8, -1.8, 1.8, 1.8, 20, 27, C.wood, 1.4);
    post(g, p, 6, 0, 12, 42, 1.3, C.deep);
    face(g, [p(-10, -6, 38), p(10, -6, 38), p(10, 0, 50), p(-10, 0, 50)], C.plank[2], 1.8);
    face(g, [p(-10, 0, 50), p(10, 0, 50), p(10, 7, 38), p(-10, 7, 38)], C.plank[0], 1.8);
    face(g, [p(10, -6, 38), p(10, 0, 50), p(10, 7, 38)], C.plank[1], 1.8);
  }).img;

  const purifier = [true, false].map(ok => sprite(72, 96, 36, 76, g => {
    const p = at(36, 76);
    for (const [u, v] of [[-6, -6], [6, -6], [-6, 6]]) post(g, p, u, v, 0, 30, 1.3, C.deep);
    box(g, p, -7, -7, 7, 7, 28, 32, C.plank, 1.6); // 받침
    box(g, p, -5, -5, 5, 5, 32, 38, ok ? C.stone : C.coal, 1.4); // 자갈층
    box(g, p, -5, -5, 5, 5, 38, 43, ok ? C.coal : C.deep, 1.4); // 숯층
    box(g, p, -5, -5, 5, 5, 43, 50, ok ? C.leaf : C.rust, 1.4); // 풀 거름
    face(g, [p(-4, -4, 50), p(4, -4, 50), p(4, 4, 50), p(-4, 4, 50)], ok ? C.glass[1] : C.wood[1], 1.4);
    post(g, p, 6, 6, 0, 30, 1.3, C.deep);
    strap(g, C.steel[0], 2.2, p(0, 5, 30), p(0, 5, 15));
    box(g, p, -3.6, 1.6, 3.6, 8.4, 0, 12, C.wood, 1.6); // 물동이
    face(g, [p(-2.6, 2.6, 12), p(2.6, 2.6, 12), p(2.6, 7.4, 12), p(-2.6, 7.4, 12)], C.glass[ok ? 2 : 0], 1.2);
    if (ok) dot(g, C.glass[2], 35, 50, 2.4, 4);
  }).img);
  const dyed = (o, color) => {
    const c = HD.make(o.img.width, o.img.height), g = c.getContext('2d');
    g.drawImage(o.img, 0, 0);
    g.globalCompositeOperation = 'color';
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(o.img, 0, 0);
    return { img: c, ax: o.ax, ay: o.ay };
  };

  // ── 캠핑용품 ──
  const orange = ['#e8833a', '#b85a22', '#f6a95c'], sage = ['#7f9a5a', '#5b7240', '#a3bd77'];
  const tent = sprite(112, 96, 56, 68, g => {
    const p = at(56, 68);
    for (const [u, v] of [[-13, 11], [13, 11], [13, -11]]) line(g, C.straw[1], 1.2, p(u * 0.75, 0, 20), p(u, v, 0)); // 당김줄
    face(g, [p(-11, -10), p(11, -10), p(11, 0, 24), p(-11, 0, 24)], orange[1], 1.8); // 뒤 지붕
    face(g, [p(11, -10), p(11, 10), p(11, 0, 24)], orange[1], 1.8); // 앞 세모
    face(g, [p(11, -5), p(11, 5), p(11, 0, 17)], '#3a2620', 1.4); // 문
    face(g, [p(11, 0, 17), p(11, 5), p(11, 8, 4)], orange[2], 1.2); // 걷어 올린 자락
    face(g, [p(-11, 10), p(11, 10), p(11, 0, 24), p(-11, 0, 24)], orange[0], 1.8); // 앞 지붕
    line(g, orange[2], 1.6, p(-10, 1, 23), p(10, 1, 23));
    line(g, orange[1], 1.2, p(0, 10, 0), p(0, 0, 24));
  }).img;
  const campchair = piece(56, 60, 42, (g, p) => {
    for (const [u, v, w] of [[-3, -3, 3], [3, -3, -3]]) { strap(g, C.steel[1], 1.8, p(u, v, 0), p(w, v, 9)); strap(g, C.steel[1], 1.8, p(u, 3, 0), p(w, 3, 9)); }
    face(g, [p(-4, -4, 9), p(4, -4, 9), p(4, 4, 9), p(-4, 4, 9)], sage[0], 1.6);
    post(g, p, -4, -4, 9, 20, 0.7, C.steel); post(g, p, -4, 4, 9, 20, 0.7, C.steel);
    face(g, [p(-4, -4, 13), p(-4, 4, 13), p(-4, 4, 20), p(-4, -4, 20)], sage[1], 1.6);
  });
  const cookpot = sprite(56, 88, 28, 68, g => {
    const p = at(28, 68), top = p(0, 0, 36);
    for (const [u, v] of [[-6, -3], [6, -3], [0, 7]]) strap(g, C.deep[0], 2.6, p(u, v, 0), top);
    line(g, C.steel[0], 1.4, top, p(0, 0, 21));
    cel(g, oval(28, 68 - 20, 11, 9), C.coal, 3, 1.6);
    cel(g, oval(28, 68 - 27, 11, 4), C.metal, 1, 1.4);
    dot(g, C.steel[2], 27, 68 - 33, 3, 3);
    for (const dx of [-4, 3]) line(g, 'rgba(230,235,240,.75)', 1.6, [28 + dx, 34], [26 + dx, 28], [29 + dx, 22]);
  }).img;
  const tarp = sprite(128, 120, 64, 84, g => {
    const p = at(64, 84);
    post(g, p, -10, -10, 0, 40, 1, C.deep); post(g, p, 10, -10, 0, 40, 1, C.deep);
    post(g, p, -10, 10, 0, 30, 1, C.deep); post(g, p, 10, 10, 0, 30, 1, C.deep);
    face(g, [p(-13, -13, 43), p(13, -13, 43), p(13, 13, 30), p(-13, 13, 30)], sage[0], 1.8);
    face(g, [p(-13, 13, 30), p(13, 13, 30), p(13, 13, 26), p(-13, 13, 26)], sage[1], 1.4);
    for (const u of [-5, 4]) line(g, sage[2], 1.6, p(u, -12, 42), p(u, 12, 30));
  }).img;

  // ── 동굴 ──
  const dusk = ['#5d5566', '#453f52', '#7a7186'], moss = ['#5f6e52', '#47543f', '#7d8d6a'];
  const caveWall = [
    [[-6, -6, 1, 1, 7], [1, 0, 6, 5, 4]], [[0, -7, 6, -1, 9], [-6, 1, -1, 6, 4]], [[-4, -2, 4, 6, 6], [2, -6, 6, -2, 3]],
  ].map((tops, k) => sprite(72, 88, 36, 60, g => { // assets/ref/rock.png 를 못 읽었을 때 쓰는 벽
    const p = at(36, 60);
    box(g, p, -8, -8, 8, 8, 0, 18, dusk); // 낮아야 뒤에 선 것이 보인다
    for (const [u0, v0, u1, v1, h] of tops) box(g, p, u0, v0, u1, v1, 18, 18 + h - 2, k === 2 ? moss : dusk, 1.4);
    line(g, '#2f2a3a', 1.4, p(-8 + k * 3, 8, 15), p(-5 + k * 3, 8, 9), p(-6 + k * 3, 8, 4));
    line(g, '#2f2a3a', 1.2, p(8, -2 + k * 2, 13), p(8, 1 + k * 2, 7));
  }));
  // 동굴 바닥: 고르지 않은 돌바닥 한 장. plan 의 빈 칸을 덩어리로 이어 가장자리를 울퉁불퉁하게
  const caveFloor = (plan, k, { dais = [104, 104], pools = [[2.5, 8.5, 20], [10.2, 3.4, 15]], tint = '' } = {}) => {
    // 모서리 칸의 얼룩이 마름모 밖으로 나가므로 좌우에 여백을 둔다. 없으면 직선으로 잘린다
    const PAD = 24, N = plan.length * 16, p = (u, v) => [PAD + N * 2 + (u - v) * 2, u + v + 24];
    const img = make(N * 4 + PAD * 2, N * 2 + 48), g = img.getContext('2d');
    {
      const blob = (x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); };
      const cells = plan.flatMap((row, v) => [...row].map((ch, u) => ({ u, v, ch }))).filter(c => c.ch === '.');
      for (const { u, v } of cells) blob(...p(u * 16 + 8, v * 16 + 8), 52, 28, '#352d41');
      for (const { u, v } of cells) blob(...p(u * 16 + 8, v * 16 + 8), 42, 22, '#453c52');
      for (const { u, v } of cells) {
        for (let n = 0; n < 7; n++) {
          const [x, y] = p(u * 16 + rnd(u, v, n + k) * 16, v * 16 + rnd(v, u, n + 9 + k) * 16), r = rnd(u + n, v, 31 + k);
          if (n < 2) blob(x, y, 9 + r * 12, 4 + r * 5, r < 0.5 ? '#4d445b' : '#3d354a');
          else if (r < 0.55) { dot(g, '#6d6280', x, y, 3, 2); dot(g, '#2b2536', x, y + 2, 3, 1); }
          else if (r < 0.66) line(g, '#2a2435', 1.4, [x - 9, y - 2], [x - 2, y + 1], [x + 3, y - 1], [x + 10, y + 3]);
          else if (r < 0.69) { blob(x, y, 7, 4, '#3b4a3c'); dot(g, '#5d7050', x - 2, y - 1, 3, 2); }
        }
      }
      for (const [u, v, r] of pools) { // 고인 물
        const [x, y] = p(u * 16, v * 16);
        blob(x, y, r + 4, r * 0.5 + 2, '#2a2436'); blob(x, y, r, r * 0.5, '#27405c'); line(g, '#5d86a8', 1.4, [x - r * 0.5, y - 2], [x - r * 0.1, y - 3]);
      }
      const [cx, cy] = p(...dais); // 계단·상자를 올려 둔 돌 단
      blob(cx, cy + 3, 58, 29, '#2b2536'); blob(cx, cy, 54, 27, '#6a6078'); blob(cx, cy - 1, 42, 21, '#7b7089'); blob(cx, cy - 1, 32, 16, '#5b5169');
      for (let n = 0; n < 8; n++) { const a = (n * Math.PI) / 4; dot(g, '#9ef3ff', cx + Math.cos(a) * 48 - 1, cy + Math.sin(a) * 24 - 1, 3, 2); }
      if (tint) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = tint; g.fillRect(0, 0, img.width, img.height); } // 깊어질수록 빛깔이 달라진다
    }
    return { img, ax: PAD + N * 2, ay: 24 };
  };
  const crystals = [['#d6fbff', '#4fc6e0', '#22698f'], ['#f0dcff', '#a877e0', '#573294']].map(([hi, mid, lo]) => sprite(52, 60, 26, 48, g => {
    cel(g, oval(26, 49, 18, 7), C.coal, 2, 1.4);
    for (const [x, h, w, lean] of [[16, 24, 6, -5], [36, 20, 5, 6], [26, 38, 8, 1]]) {
      face(g, [[x - w, 48], [x - w + lean, 48 - h * 0.72], [x + lean, 48 - h], [x, 51]], mid, 1.4);
      face(g, [[x, 51], [x + lean, 48 - h], [x + w + lean, 48 - h * 0.72], [x + w, 48]], lo, 1.4);
      line(g, hi, 1.4, [x + lean, 50 - h], [x - w * 0.4 + lean * 0.4, 46]);
    }
  }));
  const stalagmites = [[34, 9], [24, 7]].map(([h, w]) => sprite(48, 56, 24, 46, g => {
    cel(g, oval(24, 46, w + 9, 6), C.coal, 2, 1.4);
    face(g, [[24 - w, 46], [21, 46 - h], [24, 48]], '#6d6480', 1.5);
    face(g, [[24, 48], [21, 46 - h], [24 + w, 46]], '#4a4258', 1.5);
    face(g, [[30, 47], [35, 47 - h * 0.5], [39, 47]], '#5a5169', 1.3);
  }));
  const bones = sprite(56, 36, 28, 24, g => {
    for (const [a, b] of [[[8, 24], [24, 18]], [[30, 28], [46, 22]], [[14, 16], [22, 27]]]) { line(g, C.bone[1], 3, a, b); for (const e of [a, b]) cel(g, oval(e[0], e[1], 2.4), C.bone, 1, 1.1); }
    cel(g, oval(34, 16, 8, 7), C.bone, 2, 1.4);
    cel(g, poly([[30, 20], [38, 20], [36, 25], [31, 25]]), C.bone, 1, 1.2);
    for (const x of [31, 37]) dot(g, OUT, x - 1, 14, 3, 3);
  });

  // 아래로 가는 계단: 돌 테를 두른 구멍으로 단이 내려가고 깊을수록 어둠에 잠긴다. [닫힘(쇠살문), 열림]
  const stairDown = [false, true].map(open => sprite(160, 112, 80, 52, g => {
    const p = at(80, 52), U = 16, V = 10, rect = (u0, v0, u1, v1, z = 0) => [p(u0, v0, z), p(u1, v0, z), p(u1, v1, z), p(u0, v1, z)];
    face(g, rect(-U - 5, -V - 5, U + 5, V + 5), '#2b2536', 2);
    face(g, rect(-U - 4, -V - 4, U + 4, V + 4, 2), '#a79dba', 1.6);
    for (const u of [-9, 1, 11]) for (const [a, b] of [[V, V + 4], [-V - 4, -V]]) line(g, '#5d5566', 1.4, p(u, a, 2), p(u, b, 2)); // 돌 이음매
    g.save();
    g.beginPath();
    rect(-U, -V, U, V, 2).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.clip();
    face(g, rect(-U, -V, U, V, 2), '#0d0a12', 1);
    face(g, [p(-U, -V, 2), p(U, -V, 2), p(U, -V, -36), p(-U, -V, -36)], '#776c8e', 1); // 건너편 벽: 밝아야 계단 옆모습이 드러난다
    for (const z of [-7, -16, -25]) line(g, '#5d5472', 1.2, p(-U, -V, z), p(U, -V, z));
    const TREAD = ['#ddd5e8', '#c3b9d6', '#a298b8', '#80769a'], RISER = ['#534c67', '#463f59', '#39334a', '#2c2739'];
    const EDGE = ['#ffffff', '#e4ddf2', '#aea5c2', '#776f8c'], run = (2 * U) / 4, drop = 8;
    for (let i = 0; i < 4; i++) { // 왼쪽 위(먼 쪽) 단부터
      const u = -U + i * run, high = 2 - i * drop, low = high - drop;
      face(g, [p(u, -V, high), p(u, V, high), p(u, V, low), p(u, -V, low)], RISER[i], 1);
      face(g, rect(u, -V, u + run, V, low), TREAD[i], 1);
      line(g, EDGE[i], 1.6, p(u + run, -V, low), p(u + run, V, low)); // 디딤판 끝
    }
    g.restore();
    line(g, '#1c1824', 2, p(-U, V, 2), p(-U, -V, 2), p(U, -V, 2), p(U, V, 2), p(-U, V, 2));
    if (!open) { // 쇠살문과 자물쇠
      for (let v = -V + 3; v < V; v += 6) { line(g, '#14111b', 3.4, p(-U, v, 4), p(U, v, 4)); line(g, '#8d849a', 1.2, p(-U, v, 5), p(U, v, 5)); }
      for (const u of [-8, 8]) line(g, '#14111b', 3.4, p(u, -V, 4), p(u, V, 4));
      box(g, p, -2.5, -2.5, 2.5, 2.5, 4, 9, ['#c9a24a', '#8f6f2a', '#ffe08a'], 1.4);
    }
    for (const u of [-U - 2, U + 2]) box(g, p, u - 1.5, -V - 4, u + 1.5, -V - 1, 2, 18, dusk, 1.4); // 뒤쪽 난간
    line(g, '#2b2536', 4, p(-U - 2, -V - 2.5, 17), p(U + 2, -V - 2.5, 17));
    line(g, '#c9a878', 1.8, p(-U - 2, -V - 2.5, 17.5), p(U + 2, -V - 2.5, 17.5));
  }));
  // 위로 가는 계단: 뒤로 갈수록 높아지는 돌계단 끝에 바깥빛이 드는 돌문
  const stairUp = sprite(160, 144, 64, 112, g => {
    const p = at(64, 112), W = 10, N = 6, rise = 6, run = 5, front = 10, back = front - N * run, top = N * rise;
    const pillar = (u0, u1) => box(g, p, u0, back - 5, u1, back, 0, top + 26, dusk, 1.4);
    pillar(-W - 5, -W);
    face(g, [p(-W, back - 2, top), p(W, back - 2, top), p(W, back - 2, top + 22), p(-W, back - 2, top + 22)], '#ffefb8', 1.4);
    pillar(W, W + 5);
    box(g, p, -W - 5, back - 5, W + 5, back, top + 22, top + 29, dusk, 1.4);
    for (let i = N - 1; i >= 0; i--) { // 먼(높은) 단부터 그려야 앞 단의 디딤판이 보인다
      const v = front - i * run, z = (i + 1) * rise, lit = i * 14;
      const tone = (r, gr, b) => `rgb(${r + lit},${gr + lit},${b + lit * 0.8})`;
      box(g, p, -W, v - run, W, v, 0, z, [tone(84, 77, 98), tone(58, 52, 72), tone(130, 121, 148)], 1.4);
      line(g, tone(176, 168, 190), 1.8, p(-W, v, z), p(W, v, z)); // 디딤판 끝
    }
    g.fillStyle = 'rgba(255,236,170,.18)'; // 문에서 쏟아지는 빛
    g.beginPath();
    [p(-W, back, top + 20), p(W, back, top + 20), p(W, front, rise), p(-W, front, rise)].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.fill();
  });

  const hoard = dyed(piece(96, 88, 56, (g, p) => coffer(g, p, 9, 7, 12, 7)), '#e3ab2c');
  // 등급 상자: assets/ref/chests.png 를 못 읽었을 때 쓰는 모습
  const coffers = Object.fromEntries(['wood', 'iron', 'gold', 'relic'].map((k, i) => [k, { closed: i < 2 ? crate : hoard, open: i < 2 ? crate : hoard, big: null }]));

  // ── 버섯 재배상 ──
  const bedTray = grown => sprite(72, 72, 36, 46, g => {
    const p = at(36, 46);
    box(g, p, -7, -6, 7, 6, 0, 7, C.wood);
    face(g, [p(-6, -5, 7), p(6, -5, 7), p(6, 5, 7), p(-6, 5, 7)], '#4a3527', 1.2);
    for (const [u, v, k] of [[-4, -3, 1], [1, -2, 0.8], [-1, 2, 1.1], [4, 2, 0.9], [-5, 3, 0.7]]) {
      const [x, y] = p(u, v, 7);
      if (!grown) { dot(g, '#c9b79a', x - 1, y - 2, 3, 2); continue; } // 갓 심은 균
      const h = 9 * k, r = 6 * k;
      cel(g, poly([[x - 2, y], [x + 2, y], [x + 2, y - h], [x - 2, y - h]]), C.cream, 2, 1.2);
      cel(g, oval(x, y - h, r, r * 0.6), C.red, 3, 1.4);
      dot(g, C.cream[2], x - r / 2, y - h - 2, 3, 2);
    }
  }).img;
  const mushbed = { img: bedTray(false), ax: 36, ay: 46 }, mushroomsUp = bedTray(true);
  mushbed.turn = () => mushbed;

  // ── ART 에 덮어쓴다 ──
  // 칸에 놓는 그림과 그 칸 가운데가 그림 안에서 어디인지
  const at2 = (img, ax, ay) => ({ img, ax, ay });
  const place = {
    level: at2(paveTile(1, 0), 36, 20), gravel: at2(paveTile(2, 0), 36, 20), road: at2(paveTile(3, 0), 36, 20), deck: at2(paveTile(4, 0), 36, 20), concrete: at2(paveTile(5, 0), 36, 20), lawn: at2(paveTile(6, 0), 36, 20),
    bridge: at2(bridge, 36, 24), spikes: at2(spikes, 40, 32), farm: at2(farm[2], 36, 34),
    fence: at2(rails[10], 42, 48), wall: at2(wall[10], 42, 46), gate: at2(gate[0][0], 42, 48), flag: at2(flag[0], 24, 90), sapling: at2(sapling[0], 28, 52),
    quarry: at2(quarry[1], 48, 76), ballista: at2(ballista, 56, 80), firepot: at2(firepot, 32, 46), campfire: at2(fire[0], 32, 50), torch: at2(torch[0], 16, 70), tower: at2(tower, 64, 150),
    bench: at2(bench, 48, 52), furnace: at2(furnace[0], 42, 66), solar, generator: generator[0], robot: robotDock, bed, table, chair, rug, lamp, plant, chest, stove, shelf, tank: tank[0], trophy, chest2, chest3, purifier: at2(purifier[0], 36, 76), tent: at2(tent, 56, 68), campchair, cookpot: at2(cookpot, 28, 68), tarp: at2(tarp, 64, 84), mushbed,
    streetlamp: streetlamp[0], house: at2(cabin[2], 116, 164), bunker: bunker[1][0], flowerbed: at2(flowerbed, 36, 34), well: at2(well, 40, 72),
  };
  const build = Object.fromEntries(Object.entries(place).map(([k, v]) => [k, crop(v.img)]));
  // 방향(rot 0~3)에 맞는 그림. 네 방향 그림이 없는 것은 홀수 방향에서 좌우로 뒤집는다
  const mirrored = new Map();
  const flip = o => {
    const c = HD.make(o.img.width, o.img.height), g = c.getContext('2d');
    g.translate(c.width, 0);
    g.scale(-1, 1);
    g.drawImage(o.img, 0, 0);
    return { img: c, ax: c.width - o.ax, ay: o.ay };
  };
  const placed = (type, rot = 0) => {
    const o = place[type];
    if (!o || !rot) return o;
    if (o.turn) return o.turn(rot);
    if (!(rot & 1)) return o;
    return mirrored.get(type) || mirrored.set(type, flip(o)).get(type);
  };
  Object.assign(ART, {
    CHUNK, groundSteps, ground: (...a) => { const it = ART.groundSteps(...a); let r; do r = it.next(); while (!r.done); return r.value; }, terrain, trees, oldtree, rocks, stones, ore, bushes, debris, snare, branch, pebble, reed, cabin, cabinSnow, bunker, cellar, garden,
    holdBow, purifier, caveWall, caveFloor, stairDown, stairUp, crystals, stalagmites, bones, hoard, mushroomsUp, rails, wall, gate, fire, embers, torch, bench, furnace, spikes, tower, ballista, firepot, bridge, paveTile, flag, sapling, farm, quarry, crate, coffers,
    place, placed, streetlamp, lot, cat, flowerbedBloom, tank, fixtures: { pump, barrel, hearth }, solar, generator, robotDock, drone, rides, mobs, armFrame, build, room, drips, player, faces, backFaces, doll, fillTile, excavator,
  });
})();

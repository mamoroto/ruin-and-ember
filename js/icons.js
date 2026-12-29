'use strict';
// 아이콘 48×48 (화면에서는 절반 안팎으로 줄여 쓴다) 와 발견 카드 96×96. 세상 그림과 같은 테두리·음영
(() => {
  const { C, OUT, P, oval, poly, cel, line, strap, dot, sprite } = HD;
  // 칸을 넘게 그린 그림은 안으로 밀고(크면 줄여) 그린다. 가장자리에서 잘리지 않게
  const fitted = (size, draw) => {
    const m = size / 2, d = sprite(size * 2, size * 2, 0, 0, g => { g.translate(m, m); draw(g); }).img.getContext('2d').getImageData(0, 0, size * 2, size * 2).data;
    let x0 = size * 2, y0 = x0, x1 = 0, y1 = 0;
    for (let i = 3; i < d.length; i += 4) {
      if (!d[i]) continue;
      const x = ((i >> 2) % (size * 2)) - m, y = (((i >> 2) / (size * 2)) | 0) - m;
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1);
    }
    const k = Math.min(1, (size - 2) / (x1 - x0), (size - 2) / (y1 - y0));
    const shift = (lo, hi) => {
      const a = m + (lo - m) * k, b = m + (hi - m) * k;
      return a < 1 ? 1 - a : b > size - 1 ? size - 1 - b : 0;
    };
    return sprite(size, size, 0, 0, g => {
      g.translate(m + shift(x0, x1), m + shift(y0, y1));
      g.scale(k, k);
      g.translate(-m, -m);
      draw(g);
    }).img;
  };
  // 마무리: 왼쪽 위는 빛, 오른쪽 아래는 그늘을 한 겹 더 얹어 입체로. 테두리 색 점은 그대로
  const polish = img => {
    const n = img.width, g = img.getContext('2d'), p = g.getImageData(0, 0, n, n), d = p.data, o = d.slice();
    const edge = (x, y) => { const i = (y * n + x) * 4; return x < 0 || y < 0 || x >= n || y >= n || !o[i + 3] || (o[i] === 42 && o[i + 1] === 26 && o[i + 2] === 22); }; // 바깥 또는 OUT
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (edge(x, y)) continue;
      let k = ((n - x - y) / n) * 0.2; // 비스듬한 그러데이션
      if (edge(x - 2, y) || edge(x, y - 2)) k += 0.3;
      else if (edge(x + 2, y) || edge(x, y + 2)) k -= 0.22;
      for (let c = 0, i = (y * n + x) * 4; c < 3; c++) d[i + c] = k > 0 ? o[i + c] + (255 - o[i + c]) * Math.min(k, 0.55) : o[i + c] * (1 + Math.max(k, -0.35));
    }
    g.putImageData(p, 0, 0);
    return img;
  };
  const icon = draw => polish(fitted(48, draw));
  const card = draw => polish(fitted(96, draw));
  const body = (g, path, c, d = 4) => cel(g, path, c, d, 2.8);
  const glint = (g, x, y, rx = 2.6, ry = rx) => { g.fillStyle = '#ffffff'; g.fill(oval(x, y, rx, ry, -0.7)); };

  const METALS = [null, ['#a39e92', '#736e65', '#cbc5b8'], C.steel, C.glass];
  const haft = (g, ...pts) => strap(g, C.wood[0], 4.6, ...pts);
  const axe = c => icon(g => {
    haft(g, [8, 42], [31, 17]);
    body(g, P('M26 9 L33 15 Q40 15 46 17 Q50 31 34 39 Q35 28 28 23 L21 18 Z'), c);
    line(g, c[2], 2.4, [44, 20], [45, 27], [41, 33], [37, 35]);
  });
  const pick = c => icon(g => {
    haft(g, [9, 42], [30, 19]);
    body(g, P('M7 19 Q14 6 28 9 Q42 12 43 38 Q37 24 28 19 Q19 15 7 19 Z'), c, 3);
  });
  const sword = c => icon(g => {
    body(g, poly([[18, 25], [38, 6], [44, 4], [42, 11], [23, 30]]), c, 3);
    line(g, c[1], 1.8, [23, 25], [39, 9]);
    haft(g, [8, 40], [18, 30]);
    strap(g, C.gold[0], 3.4, [15, 22], [27, 34]);
    body(g, oval(8, 40, 3.6), C.gold, 1.6);
  });
  const spear = icon(g => {
    haft(g, [7, 42], [31, 18]);
    body(g, poly([[28, 15], [44, 4], [34, 22]]), METALS[1], 2.6);
    for (const k of [0, 3.6]) line(g, C.straw[0], 2.2, [26 + k, 17 - k], [31 + k, 22 - k]);
  });
  const rod = (pole, grip) => icon(g => {
    strap(g, pole, 2.8, [7, 43], [21, 26], [34, 13], [43, 5]);
    strap(g, grip, 4.4, [7, 43], [13, 36]);
    line(g, '#f6f1df', 1.6, [43, 5], [43, 30]);
    body(g, oval(43, 34, 3.6, 4.6), C.red, 1.6);
    body(g, oval(19, 33, 4), C.metal, 1.8);
  });
  const bow = c => icon(g => {
    strap(g, c, 4.4, [9, 9], [26, 10], [34, 15], [38, 22], [39, 39]);
    line(g, '#f6f1df', 1.6, [9, 9], [39, 39]);
    strap(g, C.leather[0], 6, [31, 13], [35, 17]);
  });
  // tip = 살촉 색, extra = 살촉마다 덧그리는 것
  const arrowsWith = (tip, extra) => icon(g => {
    for (const [dx, dy] of [[-6, -4], [0, 0], [6, 4]]) {
      strap(g, C.plank[0], 2.2, [11 + dx, 37 + dy], [32 + dx, 16 + dy]);
      body(g, poly([[29 + dx, 14 + dy], [39 + dx, 9 + dy], [34 + dx, 19 + dy]]), tip, 1.5);
      line(g, C.red[0], 2.4, [8 + dx, 34 + dy], [13 + dx, 35 + dy], [14 + dx, 40 + dy]);
      if (extra) extra(g, 36 + dx, 12 + dy);
    }
  });
  const arrows = arrowsWith(C.metal);
  const fireArrows = arrowsWith(C.fire, (g, x, y) => {
    body(g, P(`M${x} ${y - 9} Q${x + 7} ${y - 2} ${x + 2} ${y + 2} Q${x - 4} ${y} ${x - 2} ${y - 4} Q${x + 1} ${y - 4} ${x} ${y - 9} Z`), C.fire, 1);
  });
  const VENOM = ['#7cbc3e', '#4a7f24', '#b4e66e'];
  const poisonArrows = arrowsWith(VENOM, (g, x, y) => body(g, P(`M${x + 4} ${y + 1} Q${x + 8} ${y + 7} ${x + 4} ${y + 9} Q${x} ${y + 7} ${x + 4} ${y + 1} Z`), VENOM, 1));
  const bullets = icon(g => {
    for (const x of [8, 20, 32]) {
      body(g, poly([[x, 22], [x + 9, 22], [x + 9, 42], [x, 42]]), C.gold, 3);
      body(g, P(`M${x + 1} 22 Q${x + 1} 9 ${x + 4.5} 6 Q${x + 8} 9 ${x + 8} 22 Z`), C.metal, 2);
      line(g, C.gold[1], 1.6, [x, 37], [x + 9, 37]);
    }
  });
  // 무기: 손잡이가 왼쪽 아래(10, 38)에 오고 날이 오른쪽 위를 향한다 (손에 든 그림이 이 자리를 쥔다)
  const dagger = c => icon(g => {
    body(g, poly([[18, 26], [31, 13], [38, 10], [35, 17], [22, 30]]), c, 2.4);
    line(g, c[1], 1.6, [22, 26], [33, 15]);
    haft(g, [10, 38], [18, 30]);
    strap(g, C.leather[0], 3.4, [14, 23], [25, 34]);
  });
  const twin = c => icon(g => {
    for (const m of [false, true]) {
      g.save();
      if (m) { g.translate(48, 0); g.scale(-1, 1); }
      body(g, poly([[17, 27], [36, 8], [43, 5], [40, 12], [21, 31]]), c, 2.6);
      line(g, c[1], 1.6, [22, 26], [37, 11]);
      haft(g, [8, 40], [17, 31]);
      strap(g, C.gold[0], 3, [14, 24], [24, 34]);
      g.restore();
    }
  });
  const long = c => icon(g => {
    body(g, poly([[15, 25], [39, 3], [47, 1], [45, 9], [23, 33]]), c, 4);
    line(g, c[1], 2, [21, 27], [41, 7]);
    haft(g, [5, 43], [17, 31]);
    strap(g, C.gold[0], 4, [10, 20], [28, 38]);
    body(g, oval(5, 43, 3.6), C.gold, 1.6);
  });
  const lance = c => icon(g => {
    haft(g, [4, 44], [34, 14]);
    body(g, poly([[30, 11], [46, 2], [37, 18], [33, 14]]), c, 2.6);
    strap(g, C.red[0], 2.6, [30, 18], [34, 26]);
    strap(g, C.red[0], 2.6, [30, 18], [24, 20]);
  });
  const mace = c => icon(g => {
    haft(g, [8, 42], [28, 22]);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, at = (r, t) => [33 + Math.cos(a + t) * r, 17 + Math.sin(a + t) * r];
      body(g, poly([at(9, -0.3), at(15, 0), at(9, 0.3)]), c, 1);
    }
    body(g, oval(33, 17, 10), c, 4);
    glint(g, 29, 13, 2.6, 2);
    strap(g, C.leather[0], 5, [9, 41], [15, 35]);
  });
  const gun = icon(g => {
    body(g, P('M3 40 L14 26 L22 30 L19 35 Q13 38 11 46 Z'), C.wood, 3);
    body(g, poly([[13, 27], [24, 18], [29, 23], [20, 32]]), C.metal, 2);
    strap(g, C.charcoal[0], 4.2, [24, 20], [45, 4]);
    strap(g, C.wood[0], 3.4, [26, 22], [34, 16]);
    body(g, poly([[20, 30], [25, 27], [29, 36], [24, 38]]), C.charcoal, 2);
    line(g, C.gold[0], 2, [18, 31], [22, 35]);
  });
  const hammer = icon(g => {
    haft(g, [10, 42], [28, 21]);
    body(g, poly([[20, 9], [28, 3], [45, 20], [39, 27], [33, 24], [23, 14]]), C.metal, 4);
  });

  const log = (g, x, y, c) => {
    body(g, poly([[x, y], [x + 20, y - 10], [x + 26, y], [x + 6, y + 10]]), c, 4);
    body(g, oval(x + 3, y + 5, 5.4, 6.4, -0.45), ['#d9ac72', '#b07e4c', '#efcf9a'], 2);
    line(g, c[1], 1.4, [x + 2, y + 6], [x + 4, y + 4]);
    line(g, c[1], 1.4, [x + 11, y], [x + 19, y - 4]);
  };
  const logs = c => icon(g => { log(g, 6, 29, c); log(g, 16, 36, c); log(g, 14, 17, c); });
  const bar = c => icon(g => {
    body(g, poly([[4, 26], [28, 13], [44, 22], [20, 36]]), [c[2], c[0]], 3);
    body(g, poly([[4, 26], [20, 36], [20, 43], [4, 33]]), [c[0], c[1]], 2);
    body(g, poly([[20, 36], [44, 22], [44, 29], [20, 43]]), [c[1]], 0);
    line(g, '#ffffff', 2.2, [12, 25], [27, 17]);
  });

  const meat = (g, x, y, r, c) => { body(g, oval(x, y, r, r * 0.85, -0.7), c, 3); line(g, c[1], 1.6, [x - r * 0.4, y + r * 0.1], [x + r * 0.2, y - r * 0.4]); };
  const roast = icon(g => {
    strap(g, C.plank[0], 2.6, [5, 43], [44, 6]);
    for (const [x, y] of [[17, 32], [25, 24], [33, 17]]) meat(g, x, y, 7.4, ['#c86a34', '#8c4220', '#eb9550']);
  });
  const fishShape = (g, c, belly) => {
    body(g, poly([[34, 24], [45, 14], [43, 24], [45, 34]]), c, 3);
    body(g, P('M5 24 Q14 10 27 13 Q37 16 38 24 Q37 32 27 35 Q14 38 5 24 Z'), c, 5);
    cel(g, P('M9 27 Q18 36 31 31 Q23 27 9 27 Z'), [belly], 0, 0);
    line(g, c[1], 1.8, [18, 17], [20, 24], [18, 31]);
    dot(g, OUT, 10, 20, 3.6, 3.6);
    dot(g, '#ffffff', 10, 20, 1.6, 1.6);
  };

  const flame = (g, x, y, s) => {
    for (const [c, k] of [[C.fire[1], 1], [C.fire[0], 0.66], [C.fire[2], 0.34]]) {
      cel(g, P(`M${x - s * k} ${y} Q${x - s * k} ${y - s * k} ${x} ${y - s * 2 * k} Q${x + s * k} ${y - s * k} ${x + s * k} ${y} Q${x} ${y + s * 0.6 * k} ${x - s * k} ${y} Z`), [c], 0, k === 1 ? 2.4 : 0);
    }
  };

  const shirt = (g, path, c) => body(g, P(path), c, 5);
  const hoe = icon(g => {
    haft(g, [8, 43], [33, 13]);
    body(g, P('M28 8 L36 6 Q46 16 41 31 L32 27 Q36 19 30 15 Z'), C.metal, 3);
  });
  const spade = icon(g => {
    haft(g, [12, 36], [31, 17]);
    strap(g, C.wood[0], 4.6, [6, 34], [14, 42]);
    body(g, P('M26 13 L35 4 Q46 4 44 15 L35 23 Z'), C.metal, 3);
    line(g, C.metal[1], 1.6, [31, 18], [40, 9]);
  });
  const digger = icon(g => {
    body(g, P('M3 36 Q3 31 9 31 L31 31 Q37 31 37 37 Q37 43 31 43 L9 43 Q3 43 3 36 Z'), C.coal, 3);
    for (const x of [10, 20, 30]) body(g, oval(x, 37, 3.2), C.metal, 1.4);
    body(g, poly([[7, 14], [21, 14], [24, 31], [7, 31]]), C.gold, 3);
    body(g, poly([[10, 17], [19, 17], [20, 24], [10, 24]]), C.glass, 2);
    strap(g, C.gold[0], 3.6, [23, 26], [33, 8], [41, 22]);
    body(g, P('M35 21 L46 21 L44 31 L41 28 L39 32 L37 28 L35 29 Z'), C.metal, 2);
  });
  const sack = icon(g => {
    body(g, P('M17 16 Q4 27 8 37 Q11 45 24 45 Q37 45 40 37 Q44 27 31 16 Z'), C.canvas, 6);
    body(g, P('M16 17 L12 6 Q18 10 24 6 Q30 10 36 6 L32 17 Z'), C.canvas, 3);
    strap(g, C.leather[0], 3.4, [15, 17], [33, 17]);
    body(g, poly([[18, 27], [30, 27], [29, 36], [19, 36]]), C.tan, 2);
  });
  const rucksack = icon(g => {
    body(g, P('M6 13 Q6 4 24 4 Q42 4 42 13 Q42 19 36 18 L12 18 Q6 19 6 13 Z'), C.olive, 4);
    for (const x of [14, 34]) strap(g, C.leather[1], 2.4, [x, 5], [x, 18]);
    body(g, P('M9 20 Q11 15 24 15 Q37 15 39 20 L42 41 Q42 45 36 45 L12 45 Q6 45 6 41 Z'), C.pack, 6);
    body(g, P('M10 20 Q24 13 38 20 L38 28 Q24 33 10 28 Z'), C.leather, 3);
    for (const x of [2, 39]) body(g, poly([[x, 29], [x + 7, 29], [x + 7, 40], [x, 40]]), C.leather, 2);
    body(g, poly([[16, 33], [32, 33], [31, 43], [17, 43]]), C.pack, 2);
    body(g, poly([[21, 25], [27, 25], [27, 32], [21, 32]]), C.gold, 1.4);
  });
  const parka = icon(g => {
    shirt(g, 'M14 11 L34 11 L45 22 L42 33 L36 30 L37 43 L11 43 L12 30 L6 33 L3 22 Z', C.navy);
    line(g, C.navy[1], 2.2, [24, 17], [24, 41]);
    body(g, P('M12 12 Q14 3 24 3 Q34 3 36 12 Q31 20 24 15 Q17 20 12 12 Z'), C.bone, 2.4);
    body(g, poly([[11, 39], [37, 39], [38, 45], [10, 45]]), C.bone, 2);
  });
  const vest = icon(g => {
    shirt(g, 'M13 9 L20 6 Q24 12 28 6 L35 9 L38 22 L36 43 L12 43 L10 22 Z', C.leather);
    line(g, C.leather[1], 2, [13, 30], [24, 34], [35, 30]);
    for (const x of [8, 40]) body(g, oval(x, 13, 7, 6), C.metal, 2.4);
    for (const [x, y] of [[17, 20], [30, 20], [17, 38], [30, 38]]) dot(g, C.gold[2], x, y, 3, 3);
  });
  const cape = icon(g => {
    shirt(g, 'M16 13 L32 13 Q40 20 45 43 Q24 49 3 43 Q8 20 16 13 Z', C.straw);
    body(g, P('M14 14 Q12 2 24 2 Q36 2 34 14 Q24 22 14 14 Z'), C.gold, 3);
    cel(g, oval(24, 11, 5.4, 5), [OUT], 0, 0);
    line(g, C.straw[1], 2, [24, 20], [24, 44]);
    for (const y of [26, 33, 40]) dot(g, OUT, 27, y, 3, 3);
  });
  const bibs = icon(g => {
    for (const [a, b] of [[[14, 4], [17, 20]], [[34, 4], [31, 20]]]) strap(g, C.navy[0], 4, a, b);
    shirt(g, 'M15 18 L33 18 L33 26 L37 26 L40 45 L27 45 L24 33 L21 45 L8 45 L11 26 L15 26 Z', C.navy);
    for (const x of [18, 30]) dot(g, C.gold[2], x - 2, 19, 3, 3);
    body(g, poly([[18, 23], [30, 23], [29, 29], [19, 29]]), C.navy, 1.6);
  });
  const mound = (g, c) => body(g, P('M4 42 Q8 26 18 24 Q22 14 30 19 Q40 22 44 42 Q24 46 4 42 Z'), c, 6);

  // ── 부품·전동 장비·탈것 ──
  const gear = (g, x, y, r, c, teeth = 8) => {
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      strap(g, c[0], 3.4, [x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8], [x + Math.cos(a) * r * 1.2, y + Math.sin(a) * r * 1.2]);
    }
    body(g, oval(x, y, r), c, 3);
    cel(g, oval(x, y, r * 0.36), [OUT], 0, 0);
  };
  const tyre = (g, x, y, r) => {
    body(g, oval(x, y, r), C.charcoal, 3);
    body(g, oval(x, y, r * 0.54), C.metal, 2);
    cel(g, oval(x, y, r * 0.18), [OUT], 0, 0);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; line(g, C.charcoal[2], 1.6, [x + Math.cos(a) * r * 0.68, y + Math.sin(a) * r * 0.68], [x + Math.cos(a) * r * 0.88, y + Math.sin(a) * r * 0.88]); }
  };
  const saw = icon(g => {
    body(g, P('M22 20 L43 8 Q48 9 46 15 L27 32 Z'), C.steel, 3);
    for (let i = 0; i < 6; i++) body(g, poly([[24 + i * 3.6, 18 - i * 2.1], [25 + i * 3.6, 13 - i * 2.1], [28 + i * 3.6, 16 - i * 2.1]]), C.metal, 1);
    body(g, P('M6 25 Q6 19 14 18 L26 19 Q31 23 29 32 L24 40 L10 40 Q4 36 6 25 Z'), ['#e8862c', '#a8561a', '#ffb45c'], 5);
    strap(g, C.charcoal[0], 4, [9, 19], [14, 8], [25, 10], [27, 20]);
    body(g, oval(17, 30, 5), C.charcoal, 2);
    strap(g, C.charcoal[0], 3.4, [8, 41], [20, 44]);
  });
  const drill = icon(g => {
    body(g, P('M10 12 Q10 8 15 8 L30 8 Q35 9 35 14 L35 24 L10 24 Z'), ['#e2b654', '#a8802d', '#f9dc8a'], 4);
    body(g, P('M13 23 L25 23 L22 42 L12 42 Z'), C.charcoal, 3);
    body(g, poly([[35, 12], [39, 12], [39, 22], [35, 22]]), C.metal, 2);
    body(g, poly([[39, 14], [47, 17], [39, 20]]), C.steel, 2);
    for (const x of [17, 22, 27]) line(g, '#a8802d', 2, [x, 12], [x, 20]);
    body(g, poly([[11, 38], [24, 38], [23, 45], [10, 45]]), C.slate, 2);
  });
  const rideIcon = (wheels, draw) => icon(g => { for (const [x, y, r] of wheels) tyre(g, x, y, r); draw(g); });
  const parts = {
    meat: icon(g => {
      body(g, P('M8 30 Q6 14 24 11 Q42 9 42 22 Q42 36 26 38 Q11 40 8 30 Z'), C.red, 5);
      body(g, P('M13 28 Q13 18 25 17 Q35 17 35 23 Q35 31 25 32 Q15 34 13 28 Z'), C.coral || C.red, 2);
      body(g, oval(22, 25, 5, 4), C.cream, 1);
    }),
    bbq: icon(g => {
      strap(g, C.plank[0], 3.4, [6, 43], [16, 33]);
      body(g, oval(27, 21, 16, 13, -0.7), C.wood, 6);
      for (const [a, b] of [[[20, 18], [30, 30]], [[27, 12], [37, 24]]]) line(g, C.deep[1], 2.4, a, b);
      body(g, oval(8, 41, 3.4), C.cream, 1);
    }),
    jerky: icon(g => {
      for (const [x, c] of [[9, C.rust], [21, C.wood], [31, C.rust]]) {
        body(g, P(`M${x} 9 Q${x + 9} 6 ${x + 9} 14 L${x + 7} 40 Q${x + 3} 44 ${x + 1} 39 L${x - 1} 16 Z`), c, 3);
        line(g, c[2], 1.4, [x + 3, 14], [x + 4, 34]);
      }
    }),
    mushroom: icon(g => {
      for (const [x, y, r] of [[18, 22, 13], [33, 29, 9]]) {
        body(g, poly([[x - r / 3, y], [x + r / 3, y], [x + r / 2.5, y + r + 3], [x - r / 2.5, y + r + 3]]), C.cream, 2);
        body(g, P(`M${x - r} ${y + 3} Q${x - r} ${y - r} ${x} ${y - r} Q${x + r} ${y - r} ${x + r} ${y + 3} Q${x} ${y + 7} ${x - r} ${y + 3} Z`), C.red, 4);
        dot(g, C.cream[2], x - r / 2, y - r / 2, 4, 3);
        dot(g, C.cream[2], x + r / 4, y - r / 4, 3, 2);
      }
    }),
    soup: icon(g => {
      body(g, P('M6 22 L42 22 Q40 42 24 42 Q8 42 6 22 Z'), C.wood, 5);
      body(g, oval(24, 22, 18, 6), C.straw, 2);
      body(g, oval(18, 21, 4, 3), C.red, 1);
      body(g, oval(29, 23, 3.4, 2.6), C.cream, 1);
      for (const x of [17, 27]) line(g, 'rgba(225,230,238,.85)', 2, [x, 14], [x - 2, 9], [x + 2, 4]);
    }),
    juice: icon(g => {
      body(g, poly([[13, 12], [35, 12], [32, 42], [16, 42]]), C.glass, 3);
      body(g, poly([[15, 22], [33, 22], [31, 40], [17, 40]]), C.red, 3);
      strap(g, C.gold[0], 2.6, [28, 24], [35, 4]);
      body(g, oval(15, 13, 6, 6), C.coral || C.red, 2);
    }),
    hotpot: icon(g => {
      body(g, P('M6 20 L42 20 L39 38 Q37 43 24 43 Q11 43 9 38 Z'), C.charcoal, 5);
      body(g, oval(24, 20, 18, 6), C.rust, 2);
      for (const [x, y, c] of [[16, 19, C.cream], [25, 21, C.red], [32, 18, C.straw]]) body(g, oval(x, y, 3.6, 2.8), c, 1);
      strap(g, C.steel[0], 3, [2, 24], [8, 24]);
      strap(g, C.steel[0], 3, [40, 24], [46, 24]);
      for (const x of [18, 28]) line(g, 'rgba(225,230,238,.85)', 2, [x, 12], [x - 2, 7], [x + 2, 2]);
    }),
    emote_heart: icon(g => {
      body(g, P('M24 42 C6 30 5 18 9 13 C15 6 22 10 24 16 C26 10 33 6 39 13 C43 18 42 30 24 42 Z'), C.red, 5);
      dot(g, C.cream[2], 13, 15, 4, 3);
    }),
    emote_laugh: icon(g => {
      body(g, oval(24, 24, 18), C.gold, 5);
      for (const x of [17, 31]) line(g, C.deep[1], 3, [x - 4, 20], [x, 16], [x + 4, 20]);
      body(g, P('M13 27 Q24 44 35 27 Z'), C.deep, 2);
    }),
    emote_cry: icon(g => {
      body(g, oval(24, 24, 18), C.gold, 5);
      for (const x of [17, 31]) { line(g, C.deep[1], 3, [x - 4, 19], [x + 4, 19]); body(g, P(`M${x} 22 Q${x + 5} 31 ${x} 33 Q${x - 5} 31 ${x} 22 Z`), C.glass, 2); }
      line(g, C.deep[1], 3, [17, 38], [24, 34], [31, 38]);
    }),
    emote_angry: icon(g => {
      body(g, oval(24, 24, 18), C.coral || C.red, 5);
      line(g, C.deep[1], 3.4, [12, 15], [21, 21]);
      line(g, C.deep[1], 3.4, [36, 15], [27, 21]);
      for (const x of [18, 30]) body(g, oval(x, 25, 3), C.deep, 1);
      line(g, C.deep[1], 3, [16, 37], [24, 32], [32, 37]);
    }),
    emote_thumb: icon(g => {
      body(g, P('M18 22 L24 8 Q30 6 30 13 L28 20 L39 20 Q43 23 40 27 Q43 31 39 34 Q41 39 35 40 L18 40 Z'), C.straw, 5);
      body(g, poly([[7, 22], [16, 22], [16, 41], [7, 41]]), C.glass, 3);
    }),
    emote_help: icon(g => {
      body(g, oval(24, 24, 18), C.red, 5);
      body(g, P('M20 11 L28 11 L26 28 L22 28 Z'), C.cream, 2);
      body(g, oval(24, 35, 4), C.cream, 1);
    }),
    gas: icon(g => {
      body(g, poly([[9, 13], [27, 13], [33, 7], [40, 7], [40, 43], [9, 43]]), C.red, 4);
      body(g, poly([[31, 3], [39, 3], [39, 8], [31, 8]]), C.metal, 1);
      body(g, poly([[13, 8], [25, 8], [25, 13], [13, 13]]), C.charcoal, 1);
      line(g, C.red[2], 3, [15, 20], [34, 37]);
      line(g, C.red[2], 3, [34, 20], [15, 37]);
    }),
    wire: icon(g => {
      for (const [w, c] of [[8, OUT], [4.6, '#c45947']]) { g.strokeStyle = c; g.lineWidth = w; g.stroke(oval(23, 26, 15, 11, -0.35)); g.stroke(oval(25, 25, 10, 7, -0.35)); }
      strap(g, C.red[0], 3.4, [34, 19], [41, 8]);
      strap(g, C.gold[0], 2.6, [41, 8], [44, 3]);
      strap(g, C.red[0], 3.4, [12, 33], [6, 43]);
      strap(g, C.gold[0], 2.6, [6, 43], [3, 46]);
    }),
    board: icon(g => {
      body(g, poly([[5, 15], [32, 5], [44, 29], [17, 41]]), ['#3f7a4a', '#285233', '#59a066'], 4);
      for (const [a, b] of [[[13, 17], [24, 27]], [[24, 27], [36, 23]], [[20, 34], [24, 27]], [[29, 12], [33, 19]]]) line(g, C.gold[0], 1.8, a, b);
      body(g, poly([[18, 17], [27, 13], [31, 22], [22, 26]]), C.coal, 2);
      for (const [x, y] of [[11, 18], [37, 26], [19, 35], [30, 10]]) body(g, oval(x, y, 2.6), C.gold, 1);
    }),
    cell: icon(g => {
      for (const [x, y] of [[9, 12], [24, 8]]) {
        body(g, poly([[x + 4, y - 4], [x + 9, y - 4], [x + 9, y], [x + 4, y]]), C.metal, 1);
        body(g, P(`M${x} ${y} L${x + 13} ${y} L${x + 13} ${y + 30} Q${x + 6.5} ${y + 35} ${x} ${y + 30} Z`), C.navy, 4);
        body(g, poly([[x, y + 7], [x + 13, y + 7], [x + 13, y + 16], [x, y + 16]]), C.gold, 2);
      }
    }),
    tire: icon(g => tyre(g, 24, 25, 18)),
    motor: icon(g => {
      body(g, P('M9 15 L33 15 Q39 15 39 26 Q39 37 33 37 L9 37 Z'), C.metal, 6);
      body(g, oval(9, 26, 5, 11), C.steel, 3);
      for (const x of [17, 23, 29]) line(g, C.metal[1], 2.6, [x, 17], [x, 35]);
      strap(g, C.steel[0], 4, [39, 26], [46, 26]);
      body(g, poly([[13, 37], [33, 37], [36, 43], [10, 43]]), C.charcoal, 2);
      strap(g, C.red[0], 2.4, [20, 15], [22, 6], [31, 5]);
    }),
    battery: icon(g => {
      body(g, poly([[13, 8], [20, 8], [20, 14], [13, 14]]), C.metal, 1);
      body(g, poly([[29, 8], [36, 8], [36, 14], [29, 14]]), C.red, 1);
      body(g, poly([[6, 14], [42, 14], [41, 42], [7, 42]]), C.charcoal, 5);
      body(g, poly([[9, 21], [39, 21], [39, 34], [9, 34]]), C.mint, 3);
      body(g, poly([[26, 16], [18, 29], [24, 29], [21, 39], [31, 25], [25, 25]]), C.gold, 2);
    }),
    chain: icon(g => {
      for (const [x, y] of [[12, 15], [24, 10], [36, 15], [39, 28], [30, 38], [18, 38], [9, 28]]) {
        body(g, oval(x, y, 7, 5.4, Math.atan2(y - 25, x - 24) + Math.PI / 2), C.metal, 2);
        cel(g, oval(x, y, 2.2), [OUT], 0, 0);
        const a = Math.atan2(y - 25, x - 24);
        body(g, poly([[x + Math.cos(a - 0.5) * 5, y + Math.sin(a - 0.5) * 5], [x + Math.cos(a) * 11, y + Math.sin(a) * 11], [x + Math.cos(a + 0.5) * 5, y + Math.sin(a + 0.5) * 5]]), C.steel, 1);
      }
    }),
    bar: icon(g => {
      body(g, P('M5 36 L36 7 Q44 3 45 11 Q46 16 41 20 L13 44 Z'), C.steel, 4);
      line(g, C.steel[1], 2.2, [12, 37], [37, 14]);
      for (const [x, y] of [[11, 38], [17, 33], [39, 11]]) cel(g, oval(x, y, 2.2), [OUT], 0, 0);
    }),
    frame: icon(g => {
      for (const pts of [[[7, 39], [18, 11], [36, 11], [41, 39], [7, 39]], [[18, 11], [27, 39], [36, 11]]]) strap(g, C.steel[0], 4.4, ...pts);
      for (const [x, y] of [[7, 39], [18, 11], [36, 11], [41, 39], [27, 39]]) body(g, oval(x, y, 4.2), C.metal, 2);
    }),
    circuit: icon(g => {
      for (let i = 0; i < 4; i++) for (const [a, b] of [[[15 + i * 6, 6], [15 + i * 6, 13]], [[15 + i * 6, 35], [15 + i * 6, 42]], [[6, 15 + i * 6], [13, 15 + i * 6]], [[35, 15 + i * 6], [42, 15 + i * 6]]]) strap(g, C.gold[0], 2.4, a, b);
      body(g, poly([[11, 11], [37, 11], [37, 37], [11, 37]]), C.coal, 5);
      body(g, poly([[17, 17], [31, 17], [31, 31], [17, 31]]), C.glass, 3);
      glint(g, 20, 20, 2.6, 1.8);
    }),
    saw1: saw,
    drill1: drill,
    bike1: rideIcon([[11, 32, 9.4], [37, 32, 9.4]], g => {
      strap(g, C.red[0], 3, [11, 32], [19, 18], [32, 18], [23, 32], [11, 32]);
      strap(g, C.red[0], 3, [23, 32], [17, 14]);
      strap(g, C.red[0], 3, [37, 32], [31, 11], [37, 9]);
      strap(g, C.charcoal[0], 3.4, [13, 13], [21, 13]);
      body(g, oval(23, 32, 3), C.metal, 1);
    }),
    moto1: rideIcon([[10, 33, 9], [38, 33, 9]], g => {
      strap(g, C.steel[0], 3, [38, 33], [31, 14], [37, 10]);
      body(g, P('M7 22 Q14 17 22 21 Q28 12 35 18 L31 30 L22 36 L13 30 Z'), C.red, 5);
      body(g, P('M7 21 Q15 16 24 21 L22 26 L10 26 Z'), C.charcoal, 2);
      body(g, oval(23, 31, 5.4), C.metal, 3);
      strap(g, C.steel[0], 2.6, [23, 36], [8, 40]);
      body(g, oval(36, 15, 3.4), C.gold, 1.4);
    }),
    truck1: rideIcon([[12, 36, 8], [37, 36, 8]], g => {
      body(g, poly([[2, 20], [21, 20], [21, 33], [2, 33]]), C.rust, 4);
      body(g, P('M21 9 L34 9 L40 20 L46 22 L46 33 L21 33 Z'), C.navy, 5);
      body(g, poly([[25, 12], [33, 12], [37, 20], [25, 20]]), C.glass, 2);
      body(g, oval(43, 26, 2.4), C.gold, 1);
      for (const x of [6, 11, 16]) line(g, C.rust[1], 2, [x, 23], [x, 30]);
    }),
    bolt: icon(g => { body(g, poly([[29, 3], [9, 27], [21, 27], [17, 45], [39, 19], [26, 19]]), C.gold, 6); glint(g, 24, 11, 2, 4); }),
  };

  const icons = {
    ...parts,
    htorch: icon(g => {
      strap(g, C.wood[0], 6, [14, 43], [27, 24]);
      body(g, poly([[20, 24], [29, 17], [35, 24], [26, 31]]), C.canvas, 2);
      body(g, P('M28 3 Q42 14 37 23 Q33 29 27 25 Q20 19 26 13 Q27 16 30 16 Q33 11 28 3 Z'), C.fire, 3);
      cel(g, oval(30, 21, 3.4, 4.4), [C.fire[2]], 0, 0);
    }),
    flash1: icon(g => {
      body(g, poly([[7, 33], [24, 16], [32, 24], [15, 41]]), C.charcoal, 3);
      body(g, poly([[22, 14], [30, 6], [42, 18], [34, 26]]), C.metal, 3);
      cel(g, poly([[31, 7], [41, 17], [38, 20], [28, 10]]), ['#fff6c8'], 0, 1.4);
      cel(g, oval(19, 30, 2.6), C.red, 1, 1.2);
      for (const [a, b] of [[[40, 8], [45, 4]], [[43, 14], [47, 13]], [[34, 5], [35, 1]]]) line(g, '#ffe27a', 2.4, a, b);
    }),
    hoe1: hoe, shovel1: spade, shovel2: digger, bag1: sack, bag3: rucksack, coat1: parka, armor1: vest, raincoat1: cape, overalls1: bibs,
    dirt: icon(g => {
      mound(g, ['#a06a40', '#6e4526', '#c2915c']);
      for (const [x, y, r] of [[15, 34, 3], [31, 30, 2.4], [27, 38, 2], [36, 37, 2.6]]) cel(g, oval(x, y, r), C.stone, 1, 1.4);
    }),
    kit: icon(g => { // 소지품: 나무 상자 (가방은 만들기 전에 없다)
      body(g, poly([[6, 19], [42, 19], [40, 43], [8, 43]]), C.wood, 5);
      body(g, poly([[4, 11], [44, 11], [42, 20], [6, 20]]), C.plank, 3);
      for (const x of [15, 33]) strap(g, C.metal[0], 3, [x, 12], [x, 42]);
      body(g, poly([[20, 17], [28, 17], [28, 27], [20, 27]]), C.gold, 1.6);
      for (const y of [31, 37]) line(g, C.wood[1], 2, [18, y], [30, y]);
    }),
    heart: icon(g => { body(g, P('M24 43 C11 33 4 26 4 17 C4 9 10 5 15.5 5 C19.5 5 22.5 8 24 12 C25.5 8 28.5 5 32.5 5 C38 5 44 9 44 17 C44 26 37 33 24 43 Z'), C.red, 6); glint(g, 13, 14, 4.4, 2.8); }),
    hunger: icon(g => {
      strap(g, C.bone[0], 4.6, [11, 37], [22, 26]);
      for (const [x, y] of [[7, 37], [11, 41]]) body(g, oval(x, y, 4), C.bone, 1.6);
      body(g, oval(29, 19, 15, 12.5, -0.75), ['#c4742f', '#8a4a1d', '#e8a04c'], 5);
      glint(g, 27, 12, 4, 2.2);
    }),
    drop: icon(g => { body(g, P('M24 4 C30 15 39 22 39 30 C39 39 32 44 24 44 C16 44 9 39 9 30 C9 22 18 15 24 4 Z'), ['#4fbbe4', '#2f7fb4', '#93e0f6'], 6); glint(g, 17, 29, 2.8, 5); }),
    temp: icon(g => {
      body(g, P('M13 28 L13 9 Q13 4 18.5 4 Q24 4 24 9 L24 28 Q29 31 29 36 Q29 45 18.5 45 Q8 45 8 36 Q8 31 13 28 Z'), ['#f3edda', '#bfb8a2', '#ffffff'], 4);
      strap(g, C.red[0], 3.6, [18.5, 14], [18.5, 36]);
      body(g, oval(18.5, 36, 5.6), C.red, 2);
      for (const y of [12, 20, 28]) strap(g, C.gold[0], 2.6, [32, y], [40, y]);
    }),
    wood: logs(C.wood),
    hardwood: logs(['#a5503a', '#6e2f24', '#cb7150']),
    stone: icon(g => {
      body(g, poly([[5, 34], [9, 20], [20, 9], [34, 11], [43, 23], [44, 36], [33, 42], [13, 42]]), C.stone, 7);
      line(g, C.stone[1], 2, [20, 10], [23, 24], [12, 30]);
      line(g, C.stone[1], 2, [23, 24], [38, 28]);
      line(g, C.stone[2], 2.4, [13, 20], [21, 13]);
    }),
    grass: icon(g => {
      for (const [x, y, k] of [[6, 9, -9], [14, 4, -5], [24, 3, 0], [34, 5, 5], [42, 11, 9]]) strap(g, k % 2 ? C.leaf2[0] : C.leaf2[2], 3, [24 + k * 0.5, 42], [(24 + x) / 2 + k * 0.3, 24], [x, y]);
      strap(g, C.straw[0], 5, [15, 34], [33, 34]);
    }),
    iron: icon(g => {
      body(g, poly([[4, 30], [20, 18], [34, 30], [30, 44], [10, 43]]), C.metal, 5);
      for (const [x, y] of [[13, 32], [25, 37]]) body(g, oval(x, y, 3.4), C.rust, 1.4);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        strap(g, C.steel[0], 5, [31 + Math.cos(a) * 8, 16 + Math.sin(a) * 8], [31 + Math.cos(a) * 12, 16 + Math.sin(a) * 12]);
      }
      body(g, oval(31, 16, 10), C.steel, 4);
      cel(g, oval(31, 16, 3.6), [OUT], 0, 0);
    }),
    berry: icon(g => {
      strap(g, C.wood[0], 2.4, [24, 6], [16, 22]);
      strap(g, C.wood[0], 2.4, [24, 6], [32, 24]);
      body(g, P('M25 8 Q34 0 44 6 Q36 16 25 8 Z'), C.leaf2, 3);
      for (const [x, y] of [[14, 28], [33, 29], [23, 37]]) { body(g, oval(x, y, 8.6), C.red, 4); glint(g, x - 3, y - 3, 2.4, 1.8); }
    }),
    grape: icon(g => {
      strap(g, C.wood[0], 2.4, [24, 4], [24, 16]);
      body(g, P('M25 9 Q34 0 44 8 Q36 18 25 9 Z'), C.leaf2, 3);
      for (const [x, y] of [[16, 20], [30, 19], [23, 27], [36, 27], [13, 30], [29, 35], [18, 37], [24, 43]]) { body(g, oval(x, y, 6), C.plum, 3); glint(g, x - 2, y - 2, 1.7, 1.3); }
    }),
    ember: icon(g => {
      strap(g, C.wood[0], 2.4, [24, 4], [14, 18]);
      strap(g, C.wood[0], 2.4, [24, 4], [34, 19]);
      body(g, P('M23 6 Q13 0 4 8 Q13 16 23 6 Z'), C.leaf2, 3);
      for (const [x, y] of [[13, 29], [35, 30], [24, 36]]) {
        body(g, P(`M${x} ${y - 13} Q${x + 10} ${y - 3} ${x + 8} ${y + 3} Q${x + 6} ${y + 9} ${x} ${y + 9} Q${x - 6} ${y + 9} ${x - 8} ${y + 3} Q${x - 10} ${y - 3} ${x} ${y - 13} Z`), C.fire, 4);
        glint(g, x - 3, y, 1.8, 2.6);
      }
    }),
    axe1: axe(METALS[1]), axe2: axe(METALS[2]), axe3: axe(METALS[3]),
    pick1: pick(METALS[1]), pick2: pick(METALS[2]), pick3: pick(METALS[3]),
    sword1: sword(METALS[1]), sword2: sword(METALS[2]), sword3: sword(METALS[3]),
    dagger1: dagger(METALS[2]), dagger2: dagger(METALS[3]), twin1: twin(METALS[2]), twin2: twin(METALS[3]),
    long1: long(METALS[2]), long2: long(METALS[3]), spear1: spear, spear2: lance(METALS[2]),
    mace1: mace(METALS[1]), mace2: mace(METALS[3]), gun1: gun,
    farrow: fireArrows, parrow: poisonArrows, bullet: bullets,
    hammer1: hammer,
    bow1: bow(C.plank[0]), bow2: bow(C.steel[0]), arrow: arrows,
    rod1: rod(C.plank[0], C.deep[0]),
    rod2: rod(C.steel[0], C.glass[1]),
    roast, cooked: roast,
    grilled: icon(g => {
      strap(g, C.plank[0], 2.6, [4, 44], [44, 5]);
      g.translate(24, 24);
      g.rotate(-Math.PI / 4);
      g.translate(-25, -24);
      fishShape(g, ['#d58a3a', '#965520', '#f2b45e'], '#f6d79a');
      for (const x of [23, 29]) line(g, '#6b3416', 2, [x, 17], [x + 3, 30]);
    }),
    fish: icon(g => fishShape(g, ['#6fb0dc', '#3f78a8', '#a9dcf4'], '#e8f6fc')),
    stew: icon(g => {
      for (const x of [17, 26, 34]) line(g, '#f6f1df', 2.6, [x, 15], [x + 3, 11], [x, 7], [x + 2, 3]);
      body(g, P('M5 25 Q5 43 24 43 Q43 43 43 25 Z'), C.metal, 6);
      body(g, oval(24, 25, 19, 7), ['#d5762f', '#97481b', '#f0a050'], 2);
      for (const [x, y, c] of [[17, 25, C.red], [28, 23, C.leaf2], [33, 27, C.gold]]) cel(g, oval(x, y, 3.4, 2.4), c, 1, 1.4);
    }),
    hide: icon(g => {
      body(g, P('M8 7 L17 12 Q24 7 31 12 L40 7 L37 18 Q42 24 37 30 L42 42 L31 37 Q24 43 17 37 L6 42 L11 30 Q6 24 11 18 Z'), C.tan, 5);
      for (const [x, y] of [[18, 19], [28, 23], [22, 30]]) line(g, C.tan[2], 1.8, [x, y], [x + 4, y + 1]);
    }),
    rope: icon(g => {
      for (const [w, c] of [[9, OUT], [5.4, C.straw[0]]]) { g.strokeStyle = c; g.lineWidth = w; g.stroke(oval(22, 21, 15, 13, -0.3)); g.stroke(oval(23, 22, 7.6, 6.4, -0.3)); }
      strap(g, C.straw[0], 5, [32, 30], [42, 43]);
      for (const [x, y] of [[10, 16], [18, 10], [30, 11], [36, 19], [14, 29], [25, 33]]) line(g, C.straw[1], 1.8, [x, y], [x + 3, y + 3]);
    }),
    ingot: bar(C.metal),
    steel: bar(['#7cc3e6', '#3f7fb0', '#c9ecfb']),
    page: icon(g => {
      body(g, poly([[9, 8], [38, 5], [41, 40], [12, 43]]), ['#4f66a8', '#35467a', '#6f88c8'], 4);
      for (const [a, b] of [[[15, 17], [33, 15]], [[16, 35], [35, 33]], [[18, 17], [19, 34]], [[31, 16], [32, 33]], [[19, 26], [31, 25]]]) line(g, '#e8f0ff', 1.8, a, b);
    }),
    bandage: icon(g => {
      body(g, P('M7 18 Q7 10 24 10 Q41 10 41 18 L41 33 Q41 41 24 41 Q7 41 7 33 Z'), ['#efe9d8', '#bbb29c', '#ffffff'], 5);
      body(g, oval(24, 18, 17, 8), ['#f8f4e8', '#cfc7b2', '#ffffff'], 2);
      cel(g, oval(24, 18, 5, 2.4), ['#8d8470'], 0, 1.4);
      for (const [a, b] of [[[20, 33], [28, 33]], [[24, 29], [24, 37]]]) line(g, C.red[0], 3.6, a, b);
    }),
    note: card(g => { // 두루마리 쪽지 + 밀랍 도장 + 씨앗 주머니
      const paper = ['#f0e0b8', '#c9ac76', '#fff5d6'];
      body(g, poly([[20, 16], [68, 16], [68, 74], [20, 74]]), paper, 7);
      for (const y of [16, 74]) {
        body(g, P(`M14 ${y - 7} H74 Q82 ${y} 74 ${y + 7} H14 Q6 ${y} 14 ${y - 7} Z`), paper, 5);
        body(g, oval(14, y, 5, 7), ['#c9ac76', '#9c7f4e', '#e6cf9c'], 2);
      }
      for (const [y, x] of [[30, 58], [38, 62], [46, 52], [54, 60], [62, 42]]) line(g, C.wood[1], 2.6, [28, y], [x, y]);
      strap(g, C.red[0], 4, [58, 62], [52, 84]);
      strap(g, C.red[0], 4, [62, 62], [66, 86]);
      body(g, oval(60, 62, 10), C.red, 3);
      body(g, oval(60, 62, 4.6), ['#a5322a', '#7a2018', '#d2584a'], 1.4);
      body(g, P('M68 62 Q62 58 68 54 H82 Q88 58 82 62 Q96 74 90 84 Q84 90 75 90 Q64 90 60 84 Q54 74 68 62 Z'), C.tan, 8);
      strap(g, C.leather[0], 3.4, [68, 62], [82, 62]);
      body(g, P('M75 62 Q68 46 79 40 Q88 50 75 62 Z'), C.leaf2, 3);
      for (const [x, y] of [[70, 76], [80, 80], [74, 84]]) body(g, oval(x, y, 3.2), C.red, 1.4);
      glint(g, 56, 58, 2.6, 1.8);
    }),
    house: icon(g => {
      body(g, poly([[9, 23], [39, 23], [39, 43], [9, 43]]), C.wood, 4);
      body(g, poly([[4, 24], [24, 5], [44, 24], [39, 27], [24, 13], [9, 27]]), C.cloth, 3);
      body(g, poly([[20, 30], [28, 30], [28, 43], [20, 43]]), C.deep, 2);
      for (const x of [12, 31]) cel(g, poly([[x, 30], [x + 5, 30], [x + 5, 36], [x, 36]]), [C.gold[0]], 0, 1.6);
    }),
    hatch: icon(g => {
      body(g, oval(24, 26, 20, 15), C.slate, 5);
      body(g, oval(24, 25, 14, 10), C.rust, 4);
      strap(g, C.steel[0], 2.6, [12, 25], [36, 25]);
      strap(g, C.steel[0], 2.6, [24, 17], [24, 33]);
      body(g, oval(24, 25, 4.4, 3.4), C.steel, 1.4);
    }),
    bag2: icon(g => {
      body(g, P('M17 13 Q17 4 24 4 Q31 4 31 13 L27 13 Q27 8 24 8 Q21 8 21 13 Z'), C.leather, 1.6);
      body(g, P('M9 17 Q11 11 24 11 Q37 11 39 17 L42 39 Q42 44 36 44 L12 44 Q6 44 6 39 Z'), C.pack, 6);
      body(g, P('M10 17 Q24 8 38 17 L38 25 Q24 31 10 25 Z'), C.leather, 3);
      body(g, poly([[14, 31], [34, 31], [33, 41], [15, 41]]), C.pack, 2);
      body(g, poly([[21, 23], [27, 23], [27, 30], [21, 30]]), C.gold, 1.4);
    }),
    sun: icon(g => {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2, at = r => [24 + Math.cos(a) * r, 24 + Math.sin(a) * r];
        strap(g, C.gold[0], 3, at(16), at(21));
      }
      body(g, oval(24, 24, 11.5), C.gold, 4);
      glint(g, 20, 20, 3.4, 2.4);
    }),
    moon: icon(g => {
      body(g, P('M28 4 Q8 8 8 26 Q10 44 29 44 Q37 43 43 36 Q24 38 21 24 Q20 11 28 4 Z'), ['#e8ecfa', '#b4bcd8', '#ffffff'], 5);
      for (const [x, y, r] of [[15, 25, 3], [23, 37, 2.4]]) cel(g, oval(x, y, r), ['#c4cbe4'], 0, 0);
    }),
  };

  // 벌린 보물 상자: 금화 더미·보석·진주, 반짝임
  const star = (g, x, y, r) => cel(g, P(`M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r} Z`), ['#fff6c8'], 0, 1.2);
  const treasure = card(g => {
    body(g, P('M13 40 Q11 7 48 6 Q85 7 83 40 Z'), C.wood, 8);
    cel(g, P('M20 40 Q19 14 48 13 Q77 14 76 40 Z'), C.coal, 3, 2.4);
    for (const x of [28, 48, 68]) line(g, C.coal[2], 1.6, [x, 17], [x, 38]);
    strap(g, C.gold[0], 3.4, [15, 36], [17, 17], [33, 8], [63, 8], [79, 17], [81, 36]);
    for (const [x, y, r] of [[25, 44, 8], [71, 44, 8], [34, 37, 9], [62, 37, 9], [48, 32, 10], [41, 42, 9], [56, 42, 9], [48, 45, 9]]) {
      body(g, oval(x, y, r, r * 0.66), C.gold, 3);
      line(g, C.gold[2], 1.4, [x - r * 0.5, y - r * 0.2], [x, y - r * 0.42]);
    }
    body(g, poly([[33, 27], [40, 20], [47, 27], [40, 38]]), C.red, 3);
    body(g, poly([[57, 24], [63, 20], [69, 24], [66, 33], [60, 33]]), C.glass, 3);
    for (let i = 0; i < 8; i++) cel(g, oval(18 + i * 2.6, 45 + Math.sin(i / 1.6) * 6 + i * 1.4, 2.4), C.bone, 1, 1);
    body(g, poly([[9, 46], [87, 46], [82, 87], [14, 87]]), C.wood, 9);
    for (const y of [59, 73]) line(g, C.wood[1], 2.2, [13, y], [83, y]);
    strap(g, C.gold[0], 6, [10, 48], [86, 48]);
    strap(g, C.gold[0], 5, [15, 84], [81, 84]);
    for (const x of [25, 71]) {
      strap(g, C.metal[0], 6, [x, 49], [x, 83]);
      for (const y of [55, 66, 77]) cel(g, oval(x, y, 1.6), C.steel, 1, 0);
    }
    body(g, poly([[38, 47], [58, 47], [58, 66], [48, 73], [38, 66]]), C.gold, 4);
    cel(g, oval(48, 56, 3.4), [OUT], 0, 0);
    cel(g, poly([[46, 57], [50, 57], [51.5, 65], [44.5, 65]]), [OUT], 0, 0);
    for (const [x, y, r] of [[12, 15, 8], [86, 24, 7], [74, 6, 5], [50, 22, 4]]) star(g, x, y, r);
  });
  // 장화를 문 쇠덫: 좌우 턱의 톱니가 파고들고 피가 고인다
  const trap = card(g => {
    strap(g, C.metal[0], 3.4, [76, 80], [86, 83], [80, 89], [90, 91]);
    for (const [x, y, r] of [[30, 87, 17], [62, 89, 13]]) cel(g, oval(x, y, r, 4.4), C.red, 2, 1.4);
    body(g, oval(48, 79, 36, 8), C.metal, 3);
    body(g, P('M35 8 L60 8 L58 52 Q60 60 70 61 Q84 63 83 75 L83 79 L34 79 Q32 66 36 52 Z'), C.boot, 6);
    strap(g, C.boot[2], 3.4, [35, 15], [60, 15]);
    for (const y of [24, 33]) line(g, C.straw[0], 2, [39, y], [55, y + 4]);
    for (const side of [-1, 1]) {
      const X = x => 48 + side * x;
      for (const [w, c] of [[11, OUT], [6.4, C.steel[1]]]) {
        g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round';
        g.stroke(P(`M${X(29)} 79 Q${X(48)} 46 ${X(23)} 31`));
      }
      line(g, C.steel[2], 1.8, [X(35), 64], [X(36), 52]);
      for (const [x, y] of [[26, 36], [33, 48], [35, 60], [33, 71]]) body(g, poly([[X(x), y - 5.5], [X(x - 19), y + 1], [X(x), y + 5]]), C.steel, 1.8);
    }
    for (const [x, y, h] of [[40, 45, 9], [56, 57, 11], [43, 70, 8], [23, 76, 6]]) body(g, P(`M${x} ${y - h} Q${x + 6} ${y + 1} ${x} ${y + 4} Q${x - 6} ${y + 1} ${x} ${y - h} Z`), C.red, 2.4);
    for (const x of [19, 77]) {
      body(g, oval(x, 79, 7, 7), C.rust, 3);
      cel(g, oval(x, 79, 2.2), C.steel, 1, 1);
    }
  });
  Object.assign(ART, icons, { treasure, trap });
})();

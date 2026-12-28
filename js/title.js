'use strict';
// 타이틀 일러스트: 폐허의 밤, 절벽 위에서 도끼를 짚고 선 생존자 (180×100, 코드로 그린 도트)
ART.title = (() => {
  const W = 180, H = 100;
  const { make, outline, rnd, noise } = ART.kit;

  // 계단 현상 없는 다각형 채우기 (캔버스 path 는 가장자리가 흐려진다)
  function poly(g, color, pts) {
    g.fillStyle = color;
    const ys = pts.map(p => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
      const cy = y + 0.5, xs = [];
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [x1, y1] = pts[i], [x2, y2] = pts[j];
        if ((y1 > cy) !== (y2 > cy)) xs.push(x1 + ((cy - y1) / (y2 - y1)) * (x2 - x1));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const a = Math.round(xs[k]), b = Math.round(xs[k + 1]);
        if (b > a) g.fillRect(a, y, b - a, 1);
      }
    }
  }
  const disc = (g, color, cx, cy, r) => {
    g.fillStyle = color;
    for (let y = -Math.ceil(r); y <= r; y++) {
      const half = Math.round(Math.sqrt(Math.max(0, r * r - y * y)));
      if (half) g.fillRect(Math.round(cx) - half, Math.round(cy) + y, half * 2, 1);
    }
  };

  // ── 배경 (한 번만) ──
  function backdrop() {
    return make(W, H, g => {
      const SKY = ['#0b0f26', '#141a3a', '#232452', '#3d2f5e', '#6b3b5c', '#a8504c', '#e07a45'];
      for (let y = 0; y < 80; y++) {
        for (let x = 0; x < W; x++) {
          const v = Math.min(SKY.length - 1, (y / 80) ** 1.5 * (SKY.length - 1) + ART.bayer(x, y) * 0.9);
          g.fillStyle = SKY[v | 0];
          g.fillRect(x, y, 1, 1);
        }
      }
      disc(g, 'rgba(230,236,255,.10)', 136, 24, 22);
      disc(g, 'rgba(230,236,255,.16)', 136, 24, 17);
      disc(g, '#e8ecfa', 136, 24, 13);
      disc(g, '#c4cbe4', 132, 20, 3.5);
      disc(g, '#c4cbe4', 141, 29, 2.5);
      disc(g, '#d2d8ee', 139, 18, 1.5);
      const ridge = (color, base, amp, cell, seed) => {
        g.fillStyle = color;
        for (let x = 0; x < W; x++) {
          const top = Math.round(base - noise(x, 0, cell, seed) * amp - noise(x, 0, 6, seed + 1) * 4);
          g.fillRect(x, top, 1, H - top);
        }
      };
      ridge('#2b2a52', 68, 24, 34, 201);
      // 무너진 도시
      for (const [x, w, top, cut] of [[108, 9, 44, 5], [120, 6, 53, 2], [129, 12, 39, 8], [146, 7, 50, 3], [158, 10, 46, 6], [8, 8, 55, 3], [20, 5, 60, 2]]) {
        poly(g, '#191a36', [[x, 80], [x, top + cut], [x + w * 0.35, top], [x + w * 0.5, top + cut * 0.8], [x + w, top + 2], [x + w, 80]]);
        g.fillStyle = '#3a3356';
        for (let wy = top + 8; wy < 72; wy += 5) for (let wx = x + 2; wx < x + w - 2; wx += 3) if (rnd(wx, wy, 7) < 0.45) g.fillRect(wx, wy, 1, 2);
      }
      ridge('#121a2c', 78, 10, 22, 205);
      for (let i = 0; i < 26; i++) { // 침엽수
        const x = (rnd(i, 1, 210) * W) | 0, h = 8 + rnd(i, 2, 210) * 12, y = 78 + rnd(i, 3, 210) * 8;
        poly(g, '#0d1422', [[x, y - h], [x + h * 0.32, y], [x - h * 0.32, y]]);
      }
      g.fillStyle = '#0d1422';
      g.fillRect(0, 84, W, H - 84);
      g.drawImage(ART.cabin[4], 118, 33);
      // 앞쪽 바위 절벽
      poly(g, '#1b1318', [[0, 90], [30, 86], [52, 90], [100, 87], [112, 92], [126, 100], [0, 100]]);
      poly(g, '#343a52', [[0, 91], [30, 87], [52, 91], [100, 88], [110, 93], [116, 100], [0, 100]]);
      poly(g, '#525a74', [[4, 92], [30, 88], [50, 92], [98, 89], [104, 92], [60, 94]]);
      poly(g, '#252a3e', [[20, 96], [46, 93], [70, 100], [24, 100]]);
      poly(g, '#252a3e', [[78, 95], [106, 93], [112, 100], [86, 100]]);
    });
  }

  // ── 인물: 점퍼 · 바지 · 배낭 · 짧은 목도리의 평범한 생존자 ──
  const C = {
    coat: '#4c5f86', dark: '#374564', light: '#667aa3', pants: '#5b5750', pantsLo: '#43403a',
    boot: '#6a452c', bootLo: '#43291c', skin: '#f2c29c', shade: '#cf9474', hair: '#4a2f26', hairHi: '#6e4a38',
    bag: '#8a6a45', bagLo: '#644a30', strap: '#5a3f2a', red: '#b4494b', redLo: '#82303a', eye: '#2b1b1a',
    steel: '#b4bdcf', steelHi: '#eef4ff', steelLo: '#69728c', wood: '#a5714a',
  };
  // ── 여자: 리본 포니테일 · 코랄 코트 · 치마 · 타이츠 ──
  const F = {
    coat: '#dd6f6c', dark: '#b04c55', light: '#f49a8c', skirt: '#474d74', skirtLo: '#33385a', tights: '#6a4a58', tightsLo: '#503845',
    boot: '#8c5737', bootLo: '#633c27', hair: '#4a2a26', hairHi: '#7a4636', shine: '#bd7f57', ribbon: '#ffd25e', ribbonLo: '#cc922a',
    collar: '#f3edda', lip: '#c94f5e', blush: '#f29a8e',
  };
  function woman(g) {
    // 뒤로 넘실거리는 포니테일
    poly(g, F.hair, [[84, 16], [91, 15], [97, 20], [100, 28], [99, 37], [95, 45], [91, 49], [94, 40], [93, 32], [90, 25], [86, 22]]);
    poly(g, F.hairHi, [[89, 18], [95, 21], [97, 29], [96, 37], [95, 30], [92, 23]]);
    // 다리: 타이츠와 부츠
    poly(g, F.tights, [[70, 72], [77, 72], [76, 86], [70, 86]]);
    poly(g, F.tights, [[81, 72], [88, 72], [89, 86], [83, 86]]);
    poly(g, F.tightsLo, [[75, 73], [77, 73], [76, 86], [74, 86]]);
    poly(g, F.tightsLo, [[86, 73], [88, 73], [89, 86], [87, 86]]);
    poly(g, F.boot, [[69, 82], [77, 82], [77, 92], [65, 92], [65, 89], [69, 87]]);
    poly(g, F.boot, [[82, 82], [90, 82], [90, 87], [94, 89], [94, 92], [82, 92]]);
    poly(g, F.bootLo, [[69, 82], [77, 82], [77, 85], [69, 85]]);
    poly(g, F.bootLo, [[82, 82], [90, 82], [90, 85], [82, 85]]);
    // 코트 (허리가 잘록한 짧은 코트)
    poly(g, F.coat, [[66, 43], [73, 39], [85, 39], [92, 43], [87, 56], [88, 62], [70, 62], [71, 56]]);
    poly(g, F.dark, [[85, 39], [92, 43], [87, 56], [88, 62], [83, 62], [85, 50]]);
    poly(g, F.light, [[66, 43], [71, 40], [72, 56], [71, 56]]);
    poly(g, F.collar, [[74, 39], [84, 39], [79, 49]]);
    poly(g, C.shade, [[77, 39], [81, 39], [79, 44]]);
    poly(g, C.strap, [[70, 57], [88, 57], [88, 61], [70, 61]]);
    poly(g, F.ribbon, [[77, 57], [81, 57], [81, 61], [77, 61]]);
    // 치마
    poly(g, F.skirt, [[70, 61], [88, 61], [94, 75], [64, 75]]);
    poly(g, F.skirtLo, [[82, 61], [88, 61], [94, 75], [86, 75]]);
    poly(g, F.skirtLo, [[73, 66], [75, 66], [73, 75], [70, 75]]);
    // 팔과 도끼
    poly(g, F.coat, [[66, 43], [71, 47], [68, 61], [62, 60], [63, 49]]);
    poly(g, F.light, [[66, 43], [68, 45], [65, 59], [62, 60], [63, 49]]);
    poly(g, F.collar, [[62, 58], [68, 59], [68, 61], [62, 60]]);
    poly(g, C.skin, [[62, 60], [67, 61], [66, 67], [63, 66]]);
    axe(g);
    poly(g, F.coat, [[89, 42], [94, 46], [101, 59], [95, 62], [88, 50]]);
    poly(g, F.collar, [[95, 59], [101, 57], [101, 59], [95, 62]]);
    poly(g, C.skin, [[96, 60], [101, 59], [102, 64], [98, 65]]);
    // 목과 얼굴 (갸름한 턱)
    poly(g, C.shade, [[76, 33], [82, 33], [82, 40], [76, 40]]);
    poly(g, C.skin, [[71, 22], [75, 19], [83, 19], [87, 22], [87, 30], [82, 36], [76, 36], [71, 30]]);
    poly(g, F.blush, [[72, 30], [75, 30], [75, 32], [72, 32]]);
    poly(g, F.blush, [[84, 30], [87, 30], [87, 32], [84, 32]]);
    poly(g, F.lip, [[77, 32], [82, 32], [81, 34], [78, 34]]);
    // 앞머리와 옆머리, 리본
    poly(g, F.hair, [[70, 29], [69, 20], [73, 15], [82, 13], [88, 16], [90, 23], [89, 31], [87, 38], [86, 27], [83, 21], [79, 24], [74, 25], [72, 29], [73, 36], [70, 34]]);
    poly(g, F.hairHi, [[74, 16], [82, 15], [86, 18], [77, 19]]);
    poly(g, F.shine, [[76, 16], [81, 15], [82, 16], [77, 17]]);
    poly(g, F.ribbon, [[84, 13], [90, 11], [89, 17]]);
    poly(g, F.ribbon, [[86, 16], [93, 17], [88, 20]]);
    poly(g, F.ribbonLo, [[84, 15], [88, 15], [88, 18], [85, 18]]);
  }
  function axe(g) { // 머리를 땅에 짚고 선 도끼
    poly(g, C.wood, [[97, 57], [100, 56], [103, 85], [100, 86]]);
    poly(g, C.steelLo, [[99, 80], [104, 81], [112, 76], [115, 83], [112, 91], [104, 87], [102, 90], [97, 90], [97, 81]]);
    poly(g, C.steel, [[100, 82], [105, 82], [112, 78], [113, 83], [105, 85], [100, 85]]);
    poly(g, C.steelHi, [[112, 76], [115, 83], [112, 91], [111, 89], [112, 83], [110, 78]]);
  }
  function figure(female) {
    const c = make(W, H, female ? woman : g => {
      // 배낭 (몸 뒤)
      poly(g, C.bag, [[61, 45], [69, 41], [70, 65], [61, 63]]);
      poly(g, C.bagLo, [[61, 55], [70, 56], [70, 65], [61, 63]]);
      // 바지와 부츠
      poly(g, C.pants, [[68, 65], [79, 65], [77, 86], [68, 86]]);
      poly(g, C.pants, [[78, 65], [90, 65], [91, 86], [82, 86]]);
      poly(g, C.pantsLo, [[76, 67], [79, 66], [77, 86], [74, 86]]);
      poly(g, C.pantsLo, [[86, 66], [90, 65], [91, 86], [87, 86]]);
      poly(g, C.boot, [[67, 84], [78, 84], [78, 92], [64, 92], [64, 89], [67, 87]]);
      poly(g, C.boot, [[81, 84], [92, 84], [92, 87], [96, 89], [96, 92], [81, 92]]);
      poly(g, C.bootLo, [[67, 84], [78, 84], [78, 87], [67, 87]]);
      poly(g, C.bootLo, [[81, 84], [92, 84], [92, 87], [81, 87]]);
      // 점퍼
      poly(g, C.coat, [[65, 43], [72, 39], [86, 39], [93, 43], [91, 67], [67, 67]]);
      poly(g, C.dark, [[86, 39], [93, 43], [91, 67], [84, 67], [87, 52]]);
      poly(g, C.light, [[65, 43], [70, 40], [69, 62], [67, 64]]);
      poly(g, C.dark, [[78, 44], [80, 44], [80, 66], [78, 66]]);
      poly(g, C.dark, [[67, 63], [91, 63], [91, 67], [67, 67]]);
      poly(g, C.dark, [[70, 56], [75, 56], [75, 58], [70, 58]]);
      poly(g, C.dark, [[83, 56], [88, 56], [88, 58], [83, 58]]);
      // 배낭 끈
      poly(g, C.strap, [[69, 41], [72, 40], [73, 56], [70, 57]]);
      poly(g, C.strap, [[86, 40], [89, 41], [88, 57], [85, 56]]);
      // 왼팔 (내린 팔)
      poly(g, C.coat, [[65, 43], [70, 47], [67, 62], [60, 61], [61, 49]]);
      poly(g, C.light, [[65, 43], [67, 45], [63, 60], [60, 61], [61, 49]]);
      poly(g, C.dark, [[60, 58], [67, 59], [67, 62], [60, 61]]);
      poly(g, C.skin, [[60, 61], [66, 62], [65, 68], [61, 67]]);
      axe(g);
      // 오른팔 (도끼 자루를 쥔 손)
      poly(g, C.coat, [[90, 42], [95, 46], [101, 59], [95, 62], [89, 50]]);
      poly(g, C.dark, [[95, 58], [101, 57], [101, 59], [95, 62]]);
      poly(g, C.skin, [[96, 59], [101, 58], [102, 64], [98, 65]]);
      // 목과 얼굴
      poly(g, C.shade, [[75, 33], [83, 33], [83, 40], [75, 40]]);
      poly(g, C.skin, [[71, 22], [75, 19], [83, 19], [87, 22], [87, 31], [83, 36], [75, 36], [71, 31]]);
      poly(g, C.shade, [[71, 25], [73, 27], [73, 33], [71, 31]]);
      poly(g, C.skin, [[69, 26], [71, 25], [71, 30], [70, 30]]);
      poly(g, C.shade, [[80, 29], [82, 31], [79, 31]]);
      poly(g, C.redLo, [[77, 33], [82, 33], [82, 34], [77, 34]]);
      // 짧고 단정한 머리
      poly(g, C.hair, [[70, 28], [70, 20], [74, 16], [83, 15], [87, 17], [89, 22], [88, 27], [86, 23], [81, 22], [75, 23], [73, 26], [72, 29]]);
      poly(g, C.hairHi, [[75, 17], [83, 16], [86, 19], [78, 19]]);
      // 눈썹
      poly(g, C.hair, [[74, 24], [78, 24], [78, 25], [74, 25]]);
      poly(g, C.hair, [[82, 24], [86, 24], [86, 25], [82, 25]]);
      // 짧은 목도리
      poly(g, C.red, [[71, 37], [79, 39], [87, 37], [89, 42], [79, 46], [69, 42]]);
      poly(g, C.redLo, [[70, 41], [79, 43], [88, 41], [86, 43], [79, 46], [72, 43]]);
      poly(g, C.red, [[81, 43], [86, 43], [86, 53], [81, 52]]);
      poly(g, C.redLo, [[81, 50], [86, 51], [86, 53], [81, 52]]);
    });
    outline(c);
    // 테두리 빛: 오른쪽은 달빛, 왼쪽은 불씨빛 (은은하게)
    const g = c.getContext('2d'), img = g.getImageData(0, 0, W, H), d = img.data;
    const src = d.slice();
    const empty = (x, y) => x < 0 || x >= W || src[(y * W + x) * 4 + 3] === 0;
    const tint = (i, r, gg, b, k) => { d[i] += (r - d[i]) * k; d[i + 1] += (gg - d[i + 1]) * k; d[i + 2] += (b - d[i + 2]) * k; };
    for (let y = 0; y < H; y++) {
      for (let x = 2; x < W - 2; x++) {
        const i = (y * W + x) * 4;
        if (!src[i + 3] || (src[i] === 27 && src[i + 1] === 19)) continue; // 비었거나 테두리
        if (empty(x + 2, y)) tint(i, 176, 200, 255, 0.35);
        else if (empty(x - 2, y)) tint(i, 255, 140, 60, 0.3);
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  let cache = null;
  return function draw(g, time, female) {
    if (!cache) cache = { back: backdrop(), body: [figure(false), figure(true)] };
    g.imageSmoothingEnabled = false;
    g.drawImage(cache.back, 0, 0);
    // 별
    g.fillStyle = '#f3edda';
    for (let i = 0; i < 30; i++) {
      if (Math.sin(time * 1.6 + i * 2.3) < -0.4) continue;
      const x = (rnd(i, 1, 98) * W) | 0, y = (rnd(i, 2, 98) * 36) | 0;
      if (Math.hypot(x - 136, y - 24) > 18) g.fillRect(x, y, 1, 1);
    }
    // 달 앞을 지나는 구름
    for (let i = 0; i < 3; i++) {
      const x = ((i * 74 + time * (2.5 + i)) % (W + 60)) - 30, y = 16 + i * 11;
      g.fillStyle = 'rgba(20,22,52,.62)';
      g.fillRect(x | 0, y, 30, 3);
      g.fillRect((x + 6) | 0, y - 2, 16, 2);
      g.fillRect((x + 10) | 0, y + 3, 24, 2);
    }
    g.drawImage(cache.body[female ? 1 : 0], 0, 0);
    // 눈 (가끔 깜빡임)
    g.fillStyle = C.eye;
    const shut = time % 3.7 < 0.13;
    for (const x of [75, 83]) g.fillRect(x, shut ? 28 : 26, 2, shut ? 1 : 3);
    if (female && !shut) { // 긴 속눈썹과 눈빛
      g.fillRect(74, 25, 3, 1);
      g.fillRect(83, 25, 3, 1);
      g.fillStyle = '#fff';
      for (const x of [75, 83]) g.fillRect(x, 26, 1, 1);
    }
    // 불씨와 눈
    for (let i = 0; i < 26; i++) {
      const k = (time * (0.09 + rnd(i, 5, 99) * 0.12) + rnd(i, 6, 99)) % 1;
      const x = rnd(i, 3, 99) * W + Math.sin(time * 2 + i) * 4 - k * 26, y = H - k * 92;
      g.fillStyle = k < 0.45 ? '#ffd25e' : k < 0.75 ? '#ef7d35' : '#b8432e';
      g.fillRect((x + W) % W | 0, y | 0, i % 5 ? 1 : 2, 1);
    }
    g.fillStyle = 'rgba(232,240,255,.75)';
    for (let i = 0; i < 36; i++) {
      const x = (((rnd(i, 7, 99) * W - time * (10 + (i % 4) * 5)) % W) + W) % W, y = (rnd(i, 8, 99) * H + time * (8 + (i % 3) * 5)) % H;
      g.fillRect(x | 0, y | 0, 1, 1);
    }
  };
})();

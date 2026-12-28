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

  // ── 인물: 게임 속 캐릭터를 3배로 키우고 도끼를 짚게 한다 ──
  const C = { steel: '#b4bdcf', steelHi: '#eef4ff', steelLo: '#69728c', wood: '#a5714a' };
  // Scale3x: 그냥 늘리면 생기는 큰 계단 모서리를 다듬는다
  function scale3x(src) {
    const w = src.width, h = src.height;
    const from = new Uint32Array(src.getContext('2d').getImageData(0, 0, w, h).data.buffer);
    return make(w * 3, h * 3, g => {
      const img = g.createImageData(w * 3, h * 3), to = new Uint32Array(img.data.buffer);
      const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : from[y * w + x]);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const A = at(x - 1, y - 1), B = at(x, y - 1), Cc = at(x + 1, y - 1), D = at(x - 1, y), E = at(x, y);
          const F = at(x + 1, y), G = at(x - 1, y + 1), H = at(x, y + 1), I = at(x + 1, y + 1);
          const o = [E, E, E, E, E, E, E, E, E];
          if (B !== H && D !== F) {
            if (D === B) o[0] = D;
            if ((D === B && E !== Cc) || (B === F && E !== A)) o[1] = B;
            if (B === F) o[2] = F;
            if ((D === B && E !== G) || (D === H && E !== A)) o[3] = D;
            if ((B === F && E !== I) || (H === F && E !== Cc)) o[5] = F;
            if (D === H) o[6] = D;
            if ((D === H && E !== I) || (H === F && E !== G)) o[7] = H;
            if (H === F) o[8] = F;
          }
          for (let k = 0; k < 9; k++) to[(y * 3 + ((k / 3) | 0)) * w * 3 + x * 3 + (k % 3)] = o[k];
        }
      }
      g.putImageData(img, 0, 0);
    });
  }
  function axe(g) { // 머리를 땅에 짚고 선 도끼
    poly(g, C.wood, [[93, 66], [96, 65], [103, 85], [100, 86]]);
    poly(g, C.steelLo, [[99, 80], [104, 81], [112, 76], [115, 83], [112, 91], [104, 87], [102, 90], [97, 90], [97, 81]]);
    poly(g, C.steel, [[100, 82], [105, 82], [112, 78], [113, 83], [105, 85], [100, 85]]);
    poly(g, C.steelHi, [[112, 76], [115, 83], [112, 91], [111, 89], [112, 83], [110, 78]]);
  }
  function figure(sprite) {
    const c = make(W, H, g => {
      g.drawImage(outline(make(W, H, axe)), 0, 0);
      g.drawImage(scale3x(sprite), 49, 26);
    });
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
    if (!cache) cache = { back: backdrop(), body: [0, 3].map(i => [figure(ART.player[i].down.idle[0]), figure(ART.player[i].blink)]) };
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
    g.drawImage(cache.body[female ? 1 : 0][time % 3.7 < 0.13 ? 1 : 0], 0, 0);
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

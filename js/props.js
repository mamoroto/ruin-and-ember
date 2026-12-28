'use strict';
// 보물 상자: 하늘에서 떨어지는 보급과 집 안 가구가 같이 쓴다 (둥근 뚜껑·금 띠·자물쇠)
ART.crate = ART.kit.spr([
  '................',
  '...kkkkkkkkkk...',
  '..kTyyTTTTyyTk..',
  '.kTtyyttttyytTk.',
  '.kttyyttttyyttk.',
  '.kttyyttttyyttk.',
  'kyyyyyyyyyyyyyyk',
  'koooookYYkoooook',
  'kttyytkYYktyyttk',
  'kttyyttkkttyyttk',
  'kttyyttttttyyttk',
  'knnyynnnnnnyynnk',
  'kyyyyyyyyyyyyyyk',
  '.kkkkkkkkkkkkkk.',
  '................',
  '................',
]);
// 건축물·가구·새 자원·괴물·실내 그림. sprites.js 의 도구(ART.kit)를 그대로 쓴다.
Object.assign(ART, (() => {
  const { PAL, make, pen, paint, outline, spr, obj, rnd, noise, tone, boulder, leaves, trunk, STONE, FROST } = ART.kit;
  // draw(px) 로 그리고 외곽선을 두른 그림
  const art = (w, h, draw, edge = true) => {
    const c = make(w, h, g => draw(pen(g), g));
    return edge ? outline(c) : c;
  };
  const block = (px, x, y, w, h, [hi, mid, lo]) => { // 윗면이 밝은 덩어리
    px(mid, x, y, w, h);
    px(hi, x, y, w, 1);
    px(lo, x, y + h - 1, w, 1);
  };
  const WOOD = ['#d9ac72', '#9d6641', '#63402c'];
  const WOOD2 = ['#b98a56', '#7c4e31', '#4a2e25'];
  const ROCK = ['#c6d0dc', '#7a869f', '#4c556f'];

  // ── 새 자원 ──
  const OLD = ['#0f2230', '#163a3c', '#1f5a48', '#2f7a52', '#4f9e5c', '#8cc46c'];
  const oldArt = pal => {
    const leaf = leaves([[13, 25, 11], [31, 25, 11], [22, 13, 13], [12, 16, 9], [33, 17, 9], [22, 29, 11]], pal, 71);
    const c = paint(44, 56, (x, y) => leaf(x, y) || trunk(x, y, 22, 31, 53, 6));
    const px = pen(c.getContext('2d'));
    px('#2a1a16', 19, 43, 6, 5);
    px('#ffd25e', 20, 45, 1, 1); px('#ffd25e', 23, 45, 1, 1); // 옹이 속 반짝임
    for (const [x, y] of [[17, 40], [18, 49], [26, 38], [27, 47]]) px('#8fbf5a', x, y, 2, 2);
    return outline(c);
  };
  const oldtree = obj(oldArt(OLD), 22, 53, oldArt(FROST));
  const oreBase = boulder([[12, 11, 9.5, 7.5], [6, 14, 4.5, 3.8], [18, 14, 4, 3.5]], false, 45);
  const vein = pen(oreBase.getContext('2d'));
  for (const [x, y] of [[8, 8], [10, 9], [14, 6], [16, 8], [13, 13], [17, 12], [6, 13], [9, 14]]) {
    vein('#8f3f2a', x - 1, y + 1, 3, 1); vein('#ef7d35', x, y, 2, 1); vein('#ffd25e', x, y);
  }
  const ore = obj(oreBase, 12, 17);
  const branch = obj(art(18, 12, px => {
    for (let i = 0; i < 13; i++) px('#96703f', 2 + i, 8 - (i >> 2), 2, 2);
    for (let i = 0; i < 6; i++) px('#6e4a31', 4 + i, 3 + i, 2, 2);
    px('#cda264', 2, 8, 2, 1); px('#6ab251', 13, 3, 3, 2); px('#448a47', 11, 2, 3, 2);
  }), 9, 10);
  const pebble = obj(boulder([[8, 15, 3.8, 2.8], [15, 14, 3.2, 2.6], [12, 17, 2.8, 1.8]], false, 55), 12, 17);
  const reed = obj(art(18, 22, px => {
    [[3, 8], [6, 4], [9, 7], [12, 3], [15, 9]].forEach(([x, top], i) => {
      px(i % 2 ? '#8fbf5a' : '#5f9c4a', x, top + 1, 1, 20 - top);
      px(i % 2 ? '#a5714a' : '#8b5a36', x - (i % 2), top - 1, 2, 4);
    });
  }), 9, 20);

  // ── 괴물 (늑대는 sprites.js) ──
  const GHOUL = ['.....kkkkkk.....', '....kGGGGGGk....', '...kGlllGGGGk...', '...kGkkGGkkGk...', '...kGkyGGykGk...', '...kGGGGGGGGk...', '....kGkwkwGk....', '.....kGGGGk.....', '...kkNnNNnNkk...', '..kGkNNnNNNkGk..', '..kGkNnNNnNkGk..', '.kGk.kNNNNk.kGk.', '.kk..kNnNNk..kk.'];
  const skin = { G: '#7ea88a', l: '#b9d9b8', y: '#ff5a4a', N: '#46344a', n: '#64506a' };
  const ghoul = [
    spr([...GHOUL, '.....kNNkNNk....', '....kGGk.kGGk...', '....kkk...kkk...'], 16, skin),
    spr([...GHOUL, '.....kNNNNk.....', '......kGGk......', '......kkkk......'], 16, skin),
  ];
  const lumpArt = (w, h, lumps, pal, seed) => paint(w, h, (x, y) => {
    for (let i = lumps.length - 1; i >= 0; i--) {
      const [cx, cy, rx, ry] = lumps[i];
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy > 1) continue;
      return dy > 0.72 || dx > 0.8 ? pal[1] : tone(pal, 0.54 - dx * 0.26 - dy * 0.4 + (noise(x, y, 4, seed) - 0.5) * 0.6);
    }
    return null;
  });
  const golem = [0, 2].map(step => {
    const c = lumpArt(30, 34, [[11, 29 - step, 4.5, 4], [19, 27 + step, 4.5, 4], [15, 19, 9.5, 8.5], [5, 20 + step, 4.5, 6.5], [25, 22 - step, 4.5, 6.5], [15, 8, 6.5, 6]], STONE, 66);
    const px = pen(c.getContext('2d'));
    px('#1b1318', 11, 7, 3, 3); px('#1b1318', 17, 7, 3, 3); px('#ff8a3a', 12, 8, 2, 1); px('#ff8a3a', 17, 8, 2, 1);
    for (const [x, y] of [[15, 16], [14, 17], [15, 18], [16, 19], [15, 20], [14, 21]]) px('#ffd25e', x, y, 2, 1);
    px('#4f8a45', 7, 14, 5, 2); px('#8fbf5a', 8, 14, 2, 1); px('#4f8a45', 20, 3 + step, 3, 2);
    return outline(c);
  });
  const CLOAK = ['#120d1e', '#1d1430', '#2c1d45', '#3f2a5e', '#553a78', '#6d4d8f'];
  const boss = [0, 1].map(f => {
    const c = paint(48, 54, (x, y) => {
      const dx = x + 0.5 - 24;
      const hood = (dx / 10) ** 2 + ((y - 17) / 10) ** 2;
      if (hood <= 1) return (dx / 6.5) ** 2 + ((y - 19) / 6.5) ** 2 <= 1 ? '#0a0712' : tone(CLOAK, 0.55 - dx / 30 - (y - 17) / 30);
      if (y >= 22 && y <= 50) {
        const half = 8 + (y - 22) * 0.5;
        if (Math.abs(dx) <= half && !(y > 44 && ((x + f * 2) % 7) < (y - 44) * 0.7)) {
          return tone(CLOAK, 0.52 - (dx / half) * 0.3 + (noise(x * 2, y * 0.5, 4, 77) - 0.5) * 0.7);
        }
      }
      return null;
    });
    const px = pen(c.getContext('2d'));
    for (let i = 0; i < 10; i++) { // 뿔
      const rise = Math.round(i * 0.9);
      px('#cda264', 14 - i, 12 - rise, 2, 2); px('#cda264', 32 + i, 12 - rise, 2, 2);
    }
    for (const x of [8, 39]) { px('#cda264', x, 2, 1, 4); px('#cda264', x - 2, 5, 3, 1); }
    px('#ff5a5a', 20, 18, 3, 2); px('#ff5a5a', 26, 18, 3, 2); px('#ffd0c0', 21, 18); px('#ffd0c0', 27, 18);
    px('#c2432e', 21, 30, 6, 6); px('#ef7d35', 22, 31, 4, 4); px(f ? '#fff3b0' : '#ffd25e', 23, 32, 2, 2);
    for (const [x, s] of [[9 - f, -1], [37 + f, 1]]) {
      px('#3f2a5e', x, 30, 3, 8);
      for (let k = 0; k < 3; k++) px('#dee5ee', x + k + (s > 0 ? 0 : 0), 38, 1, 3 + (k % 2));
    }
    return outline(c);
  });
  const mobs = {
    wolf: { frames: ART.wolf, ax: 12, ay: 14, eyes: [[19, 4]], eye: '#ff5a5a', shadow: 11, top: 16 },
    ghoul: { frames: ghoul, ax: 8, ay: 16, eyes: [[6, 4], [9, 4]], eye: '#ff6a5a', shadow: 7, top: 20 },
    golem: { frames: golem, ax: 15, ay: 32, eyes: [[12, 8], [17, 8]], eye: '#ffa04a', shadow: 14, top: 36 },
    boss: { frames: boss, ax: 24, ay: 50, eyes: [[20, 18], [26, 18]], eye: '#ff5a5a', shadow: 18, top: 56 },
  };

  // ── 건축물. mask: 1 북 · 2 동 · 4 남 · 8 서 ──
  const rails = [...Array(16)].map((_, mask) => art(16, 24, px => {
    const m = mask || 10;
    for (const y of [9, 14]) {
      if (m & 2) block(px, 9, y, 7, 3, WOOD);
      if (m & 8) block(px, 0, y, 7, 3, WOOD);
    }
    if (m & 1) { block(px, 7, 0, 2, 9, WOOD2); }
    if (m & 4) { block(px, 7, 18, 2, 6, WOOD2); }
    px('#7c4e31', 6, 6, 4, 14); px('#d9ac72', 6, 6, 4, 2); px('#a5714a', 6, 8, 1, 11); px('#4a2e25', 9, 8, 1, 12);
  }));
  const wall = [...Array(16)].map((_, mask) => art(16, 24, px => {
    const stone = (x, y, w, h) => {
      px('#4c556f', x, y, w, h);
      for (let row = 0; row * 4 < h; row++) {
        for (let i = -(row % 2) * 3; i < w; i += 6) {
          const left = Math.max(0, i), width = Math.min(w, i + 5) - left;
          if (width > 0) px(rnd(i + x, row + y, 31) < 0.5 ? '#8793aa' : '#7a869f', x + left, y + row * 4, width, Math.min(3, h - row * 4));
        }
      }
      px('#c6d0dc', x, y, w, 2);
    };
    if (mask & 1) stone(4, 0, 8, 10);
    if (mask & 4) stone(4, 14, 8, 10);
    if (mask & 8) stone(0, 8, 5, 12);
    if (mask & 2) stone(11, 8, 5, 12);
    stone(3, 6, 10, 14);
  }));
  const gateArt = (vertical, open) => art(16, 24, px => {
    const post = (x, y) => { px('#7c4e31', x, y, 3, 14); px('#d9ac72', x, y, 3, 2); px('#ffd25e', x + 1, y + 3, 1, 1); };
    if (vertical) {
      block(px, 6, 0, 4, 6, WOOD2); block(px, 6, 19, 4, 5, WOOD2);
      if (open) { block(px, 9, 7, 7, 2, WOOD); block(px, 9, 11, 7, 2, WOOD); }
      else { px('#9d6641', 7, 5, 3, 15); px('#d9ac72', 7, 5, 3, 1); for (let y = 8; y < 20; y += 3) px('#4a2e25', 7, y, 3, 1); }
    } else {
      post(0, 6); post(13, 6);
      if (open) { px('#9d6641', 3, 8, 2, 9); px('#9d6641', 11, 8, 2, 9); }
      else {
        px('#9d6641', 3, 8, 10, 11); px('#d9ac72', 3, 8, 10, 1);
        for (let x = 5; x < 13; x += 3) px('#63402c', x, 9, 1, 10);
        for (let i = 0; i < 10; i++) px('#cda264', 3 + i, 17 - i, 1, 2);
      }
    }
  });
  const gate = [false, true].map(v => [false, true].map(o => gateArt(v, o)));
  const stones = px => {
    for (let k = 0; k < 9; k++) {
      const x = Math.round(9 + Math.cos(k * 0.698) * 8), y = Math.round(18.5 + Math.sin(k * 0.698) * 3.5);
      px(PAL.k, x - 1, y - 1, 4, 4);
      px('#7a869f', x, y, 2, 2);
      px('#bcc6d5', x, y);
    }
  };
  const embers = art(20, 24, px => { // 꺼진 모닥불
    stones(px);
    for (let i = 0; i < 11; i++) { px('#3a2a24', 5 + i, 15 + Math.round(i * 0.35), 2, 2); px('#241a18', 5 + i, 19 - Math.round(i * 0.35), 2, 2); }
    px('#7a5a4a', 8, 17, 2, 1); px('#c2432e', 11, 18, 1, 1);
  }, false);
  const torch = [0, 1, 2].map(f => art(10, 24, px => {
    px('#7c4e31', 4, 9, 2, 14); px('#4a2e25', 5, 10, 1, 13); px('#452c24', 3, 8, 4, 3);
    px('#c2432e', 2, 3 + (f === 1 ? 1 : 0), 6, 6 - (f === 1 ? 1 : 0)); px('#ef7d35', 3, 2 + f % 2, 4, 6); px('#ffd25e', 4, 4, 2 + (f === 2 ? 1 : 0), 4);
    px('#fff3b0', 4, 6, 2, 2); px('#ffd25e', 3 + f, f, 1, 1);
  }));
  const bench = art(22, 20, px => {
    block(px, 2, 7, 18, 6, WOOD);
    px('#63402c', 3, 13, 3, 6); px('#63402c', 16, 13, 3, 6); px('#4a2e25', 6, 15, 10, 2);
    px('#bcc6d5', 4, 5, 7, 2); px('#7a869f', 4, 7, 7, 1); px('#96703f', 11, 5, 3, 2); // 톱
    px('#7a869f', 14, 3, 5, 3); px('#dee5ee', 14, 3, 5, 1); px('#96703f', 16, 6, 1, 4); // 망치
  });
  const furnace = [0, 1].map(f => art(22, 28, px => {
    for (let y = 7; y < 27; y++) {
      const half = y < 13 ? 5 + (y - 7) : 10;
      px('#69738e', 11 - half, y, half * 2, 1);
      px('#8793aa', 11 - half, y, half, 1);
    }
    for (let y = 11; y < 26; y += 5) for (let x = (y % 2) * 3 + 2; x < 19; x += 6) px('#4c556f', x, y, 1, 4);
    for (let y = 10; y < 27; y += 5) px('#4c556f', 2, y, 18, 1);
    block(px, 7, 1, 8, 7, ROCK); px('#241a18', 9, 1, 4, 3);
    px('#1b1318', 6, 17, 10, 9); px('#1b1318', 7, 16, 8, 1);
    px('#c2432e', 7, 19, 8, 7); px('#ef7d35', 8, 21 - f, 6, 5 + f); px('#ffd25e', 9, 23 - f, 4, 3 + f); px('#fff3b0', 10, 24, 2, 2);
  }));
  // 벌린 쇠덫: 위아래 턱의 톱니가 마주 보고, 양옆 경첩과 가운데 발판
  const jaws = (w, h, rx, ry, thick, depths) => paint(w, h, (x, y) => {
    const cx = w / 2, cy = h / 2, dx = (x + 0.5 - cx) / rx, far = Math.abs(y + 0.5 - cy);
    if (Math.abs(x + 0.5 - cx) > rx - thick && Math.abs(x + 0.5 - cx) <= rx + 1 && far <= thick) return far < 1 ? '#bcc6d5' : '#4c556f';
    if (Math.abs(dx) <= 1) {
      const edge = ry * Math.sqrt(1 - dx * dx);
      if (far <= edge && far > edge - thick) return far > edge - 1 ? '#c6d0dc' : '#69738e';
      if (far <= edge - thick && far > edge - thick - depths[x % depths.length]) return '#ffffff';
    }
    const plate = Math.hypot((x + 0.5 - cx) / (rx * 0.34), (y + 0.5 - cy) / (ry * 0.24));
    return plate <= 1 ? (plate < 0.55 ? '#e0404f' : '#96703f') : null;
  });
  const spikes = outline(jaws(16, 14, 7, 6.4, 2, [2, 0]));
  const tower = art(30, 46, px => {
    for (let y = 20; y < 45; y++) { px('#63402c', 3 + ((45 - y) >> 3), y, 3, 1); px('#63402c', 24 - ((45 - y) >> 3), y, 3, 1); }
    for (let i = 0; i < 18; i++) { px('#4a2e25', 6 + i, 25 + i, 2, 2); px('#4a2e25', 22 - i, 25 + i, 2, 2); }
    block(px, 1, 18, 28, 4, WOOD);
    for (let x = 2; x < 28; x += 5) px('#7c4e31', x, 12, 2, 6);
    block(px, 1, 11, 28, 2, WOOD2);
    px('#63402c', 4, 6, 2, 6); px('#63402c', 24, 6, 2, 6);
    for (let y = 0; y < 8; y++) px(y % 3 === 2 ? '#29345a' : '#55679f', 13 - y * 1.6, y, 4 + y * 3.2, 1);
    px('#2d3248', 11, 13, 8, 5); px('#bcc6d5', 9, 15, 12, 1); // 쇠뇌
    px('#96703f', 14, 10, 2, 8);
  });
  const bridge = art(16, 16, px => {
    px('#9d6641', 0, 0, 16, 16);
    for (let y = 0; y < 16; y += 4) { px('#d9ac72', 0, y, 16, 1); px('#63402c', 0, y + 3, 16, 1); px('#4a2e25', 2, y + 1, 1, 1); px('#4a2e25', 13, y + 1, 1, 1); }
  }, false);

  // ── 가구 ──
  const bed = art(16, 24, px => {
    block(px, 1, 2, 14, 5, WOOD2);
    block(px, 1, 6, 14, 15, ['#f3edda', '#d9d2bd', '#a8a08c']);
    px('#ffffff', 3, 7, 10, 4); px('#cfc8b4', 3, 10, 10, 1);
    block(px, 1, 11, 14, 10, ['#e46c64', '#bb3f4c', '#7c2a45']);
    px('#ffd25e', 1, 13, 14, 1); px('#63402c', 1, 21, 2, 2); px('#63402c', 13, 21, 2, 2);
  });
  const table = art(16, 18, px => {
    block(px, 1, 6, 14, 6, WOOD);
    px('#63402c', 2, 12, 2, 5); px('#63402c', 12, 12, 2, 5);
    px('#f3edda', 4, 3, 4, 4); px('#e46c64', 5, 4, 2, 2); px('#7a869f', 10, 6, 4, 2); px('#ffd25e', 11, 5, 2, 1);
  });
  const chair = art(14, 18, px => {
    block(px, 3, 1, 8, 9, WOOD2); px('#4a2e25', 6, 3, 2, 5);
    block(px, 2, 10, 10, 3, WOOD); px('#63402c', 3, 13, 2, 4); px('#63402c', 9, 13, 2, 4);
  });
  const rug = art(16, 16, px => {
    px('#8f2c47', 0, 1, 16, 14); px('#d24a52', 1, 2, 14, 12); px('#ffd25e', 2, 3, 12, 10); px('#384680', 3, 4, 10, 8);
    for (let k = 0; k < 4; k++) { px('#f3edda', 7 - k, 4 + k, 2 + k * 2, 1); px('#f3edda', 7 - k, 11 - k, 2 + k * 2, 1); }
    for (let x = 1; x < 16; x += 2) { px('#f3edda', x, 0); px('#f3edda', x, 15); }
  }, false);
  const lamp = art(12, 24, px => {
    px('#4c556f', 3, 21, 6, 2); px('#7a869f', 5, 10, 2, 11);
    for (let y = 0; y < 8; y++) px(y < 2 ? '#fff3b0' : y < 6 ? '#ffd25e' : '#ef7d35', 4 - (y >> 1), 2 + y, 4 + (y >> 1) * 2, 1);
    px('#96703f', 1, 10, 10, 1);
  });
  const plant = art(14, 20, px => {
    block(px, 3, 13, 8, 6, ['#e8905a', '#c2643a', '#86432f']); px('#c2643a', 2, 12, 10, 2);
    for (const [x, y, w, h] of [[2, 6, 5, 5], [7, 5, 5, 6], [4, 1, 6, 6], [5, 8, 5, 4]]) { px('#2f7046', x, y, w, h); px('#6ab251', x, y, w - 2, 2); }
    px('#e0404f', 4, 4, 2, 2); px('#e0404f', 9, 8, 2, 2);
  });
  const chest = ART.crate;
  const stove = art(16, 26, px => {
    px('#4c556f', 6, 0, 4, 10); px('#7a869f', 6, 0, 1, 10);
    block(px, 2, 9, 12, 13, ['#7a869f', '#4c556f', '#2d3248']); block(px, 1, 8, 14, 2, ROCK);
    px('#1b1318', 4, 13, 8, 6); px('#c2432e', 5, 14, 6, 4); px('#ffd25e', 6, 16, 4, 2); px('#fff3b0', 7, 17, 2, 1);
    px('#2d3248', 3, 22, 2, 3); px('#2d3248', 11, 22, 2, 3);
  });
  const shelf = art(16, 28, px => {
    block(px, 1, 1, 14, 26, WOOD2);
    const books = ['#bb3f4c', '#47527d', '#55a24e', '#ffd25e', '#8c5fa8', '#ef7d35', '#f3edda'];
    for (let row = 0; row < 3; row++) {
      px('#2a1a16', 2, 3 + row * 8, 12, 7);
      for (let x = 2, i = row * 5; x < 13; i++) {
        const w = 1 + (i % 2), h = 4 + ((i * 3) % 3);
        px(books[i % books.length], x, 10 + row * 8 - h, w, h);
        x += w + 1;
      }
    }
  });
  const tank = [0, 1].map(f => art(16, 22, px => {
    block(px, 2, 15, 12, 5, WOOD2);
    px('#bfe6f2', 1, 3, 14, 12); px('#3f8fb0', 2, 5, 12, 9); px('#dff5fb', 2, 4, 12, 1);
    px('#ef7d35', 4 + f * 3, 8, 4, 2); px('#c2432e', 3 + f * 3, 8, 1, 2); px('#ffd25e', 9 - f * 3, 11, 3, 2);
    px('#55a24e', 12, 9, 1, 5); px('#55a24e', 3, 11, 1, 3); px('#c9b48a', 2, 13, 12, 1);
    px('#ffffff', 11 + f, 6, 1, 1);
  }));
  const trophy = art(16, 24, px => {
    px('#63402c', 7, 15, 2, 7); block(px, 3, 21, 10, 3, WOOD2);
    block(px, 2, 3, 12, 14, WOOD);
    px('#7a869f', 4, 6, 8, 7); px('#4c556f', 4, 3, 2, 4); px('#4c556f', 10, 3, 2, 4);
    px('#bcc6d5', 6, 11, 4, 4); px('#1b1318', 7, 14, 2, 1);
    px('#ff5a5a', 5, 8, 2, 1); px('#ff5a5a', 9, 8, 2, 1);
  });

  // ── 땅 개척: 길·깃발·묘목·밭·채석장 ──
  // 길은 이웃 길 방향(북 1 · 동 2 · 남 4 · 서 8)으로 팔을 뻗는 16가지
  const roads = Array.from({ length: 16 }, (_, mask) => {
    const on = (x, y) => {
      const mx = x >= 3 && x <= 12, my = y >= 3 && y <= 12;
      return (mx && my) || (mx && y < 3 && !!(mask & 1)) || (my && x > 12 && !!(mask & 2)) || (mx && y > 12 && !!(mask & 4)) || (my && x < 3 && !!(mask & 8));
    };
    return paint(16, 16, (x, y) => {
      if (!on(x, y)) return null;
      if (!on(x - 1, y) || !on(x + 1, y) || !on(x, y - 1) || !on(x, y + 1)) return '#5e4630';
      const v = rnd(x, y, 60);
      return v < 0.1 ? '#c3ad84' : v < 0.2 ? '#7a5f40' : '#97794f';
    });
  });
  const flag = [0, 1].map(f => art(18, 28, px => {
    px('#7a869f', 3, 24, 8, 3); px('#bcc6d5', 3, 24, 8, 1);
    px('#63402c', 6, 3, 2, 22); px('#9d6641', 6, 3, 1, 22);
    px('#ffd25e', 5, 1, 4, 3);
    for (let i = 0; i < 8; i++) {
      const y = 5 + ((i + f * 2) % 4 < 2 ? 0 : 1);
      px('#d24a52', 8 + i, y, 1, 9 - (i >> 1)); px('#ff7a70', 8 + i, y, 1, 2);
    }
    px('#ffd25e', 10, 8, 3, 3);
  }));
  const sapling = [
    art(14, 16, px => { px('#6e4a31', 6, 8, 2, 6); px('#2f7046', 3, 6, 4, 3); px('#6ab251', 3, 6, 3, 1); px('#2f7046', 7, 4, 4, 4); px('#a5d768', 7, 4, 3, 1); px('#452c24', 4, 14, 6, 1); }),
    art(16, 22, px => { px('#6e4a31', 7, 12, 3, 8); px('#2f7046', 3, 8, 11, 7); px('#55a24e', 4, 5, 9, 6); px('#6ab251', 5, 3, 6, 5); px('#a5d768', 6, 3, 3, 2); px('#452c24', 4, 20, 9, 1); }),
  ];
  const farm = [0, 1, 2].map(stage => art(16, 16, px => {
    px('#63402c', 0, 0, 16, 16); px('#8a5f3c', 1, 1, 14, 14); px('#d9ac72', 0, 0, 16, 1);
    for (const y of [4, 8, 12]) {
      px('#4a2e25', 1, y, 14, 2);
      for (let x = 3; x < 14; x += 4) {
        if (!stage) px('#cda264', x, y);
        else if (stage === 1) { px('#6ab251', x, y - 1, 2, 2); px('#a5d768', x, y - 2); }
        else { px('#2f7046', x - 1, y - 2, 4, 3); px('#6ab251', x, y - 2, 2, 1); px('#e0404f', x, y - 1); px('#ff8a8a', x + 2, y); }
      }
    }
  }, false));
  const quarry = [0, 1].map(full => art(24, 24, px => {
    block(px, 2, 14, 20, 9, ROCK); px('#2d3248', 5, 16, 14, 5);
    px('#63402c', 3, 3, 2, 13); px('#63402c', 19, 3, 2, 13); block(px, 2, 2, 20, 3, WOOD);
    px('#c9b48a', 11, 5, 1, 7); block(px, 9, 11, 5, 4, WOOD2);
    if (full) for (const [x, y] of [[4, 13], [8, 16], [15, 13], [16, 17]]) { px('#c6d0dc', x, y, 4, 2); px('#7a869f', x, y + 2, 4, 2); }
  }));

  const build = {
    road: roads[10], flag: flag[0], sapling: sapling[0], farm: farm[2], quarry: quarry[1],
    campfire: ART.fire[0], fence: rails[10], gate: gate[0][0], torch: torch[0], bench, bridge, furnace: furnace[0], wall: wall[10],
    spikes, tower, bed, table, chair, rug, lamp, plant, chest, stove, shelf, tank: tank[0], trophy,
  };

  // ── 발견 카드 (32×32) ──
  const treasure = art(32, 32, px => {
    block(px, 5, 3, 22, 2, WOOD); block(px, 4, 5, 24, 8, WOOD2); // 열린 뚜껑 안쪽
    px('#2a1a16', 6, 7, 20, 7);
    px('#ffd25e', 4, 12, 24, 2);
    for (const [x, y, w] of [[7, 14, 18], [9, 12, 13], [12, 10, 8]]) { px('#ffd25e', x, y, w, 3); px('#fff3b0', x + 1, y, w - 4, 1); px('#ef7d35', x, y + 2, w, 1); }
    px('#e0404f', 10, 13, 3, 3); px('#ff8a8a', 10, 13, 1, 1); px('#5fc8e8', 20, 12, 3, 3); px('#dff5fb', 20, 12, 1, 1);
    block(px, 3, 17, 26, 12, WOOD);
    for (const y of [20, 24]) px('#63402c', 3, y, 26, 1);
    px('#ffd25e', 3, 16, 26, 2); px('#ef7d35', 3, 18, 26, 1); px('#ffd25e', 3, 27, 26, 2);
    for (const x of [7, 22]) { px('#ffd25e', x, 17, 3, 12); px('#fff3b0', x, 17, 1, 12); }
    px('#ffd25e', 13, 18, 6, 7); px('#fff3b0', 13, 18, 6, 1); px('#1b1318', 15, 20, 2, 2); px('#1b1318', 15, 22, 2, 2);
    for (const [x, y] of [[3, 8], [28, 6], [24, 1]]) { px('#fff3b0', x, y - 1, 1, 3); px('#fff3b0', x - 1, y, 3, 1); } // 반짝임
  });
  const trap = outline(jaws(32, 32, 14, 13, 3, [2, 4, 6, 4]));
  const chain = pen(trap.getContext('2d'));
  for (let i = 0; i < 4; i++) chain(i % 2 ? '#7a869f' : '#bcc6d5', 24 + i * 2, 24 + i * 2, 2, 2);

  // ── 실내: 바닥·벽 3종 ──
  const FLOORS = [
    (x, y) => { const row = (y / 8) | 0, joint = (x + row * 13) % 32 === 0; return y % 8 === 7 || joint ? '#5e3f2c' : ['#a9764a', '#b58052', '#9f6e45'][(row + (((x + row * 13) / 32) | 0)) % 3]; },
    (x, y) => { const tx = x % 16, ty = y % 16; return tx === 15 || ty === 15 ? '#4c556f' : tx === 0 || ty === 0 ? '#a7b3c8' : rnd(x >> 1, y >> 1, 41) < 0.12 ? '#737f99' : (((x / 16) | 0) + ((y / 16) | 0)) % 2 ? '#8793aa' : '#7f8ba3'; },
    (x, y) => { const tx = x % 16, ty = y % 16, flat = (((x / 16) | 0) + ((y / 16) | 0)) % 2; const line = flat ? ty % 4 === 3 : tx % 4 === 3; return line ? '#2e1c1a' : flat ? '#6a3f34' : '#5a342e'; },
  ];
  const WALLS = [
    (x, y) => { const band = y % 6; return band === 0 ? '#c98d57' : band === 5 ? '#4a2e25' : rnd(x >> 2, y, 42) < 0.12 ? '#63402c' : '#8f5e3c'; },
    (x, y) => { const row = (y / 8) | 0, gx = (x + row * 8) % 16; return y % 8 === 7 || gx === 15 ? '#2d3248' : y % 8 === 0 ? '#aebaca' : rnd((x + row * 8) >> 4, row, 43) < 0.5 ? '#7a869f' : '#69738e'; },
    (x, y) => (y > 20 ? (x % 6 === 0 || y === 21 ? '#4a2e25' : '#7c4e31') : y === 20 ? '#d9ac72' : x % 8 < 4 ? '#4f6a94' : '#587aa6'),
  ];
  const rooms = new Map();
  // 새는 지붕 아래 물방울이 떨어지는 자리 (바닥 좌표)
  const drips = (w, h) => [[(w * 16 * 0.2) | 0, 20], [(w * 16 * 0.74) | 0, (h * 16 * 0.55) | 0]];
  // tier: 집 단계 2~4, 벙커는 0. 좌표는 방 그림 기준 (바닥 왼쪽 위가 8, 32)
  function decorate(px, w, h, tier, W) {
    const windows = [26, W - 46];
    if (tier === 2) { // 임시 지붕: 덧댄 판자, 벽 틈, 거미줄, 바닥의 물웅덩이
      for (const x of [W - 24, 9]) for (let i = 0; i < 14; i++) px(i % 7 === 0 ? '#bcc6d5' : '#b98a56', x + i, x > 20 ? 6 + i : 28 - i, 2, 3);
      const gap = (W >> 1) - 7;
      px('#1b1318', gap, 3, 12, 4); px('#1b1318', gap + 3, 7, 6, 3); px('#55679f', gap + 2, 3, 8, 3);
      for (let i = 0; i < 9; i++) { px('#c6d0dc', 8 + i, 3 + i); px('#c6d0dc', 8, 3 + i); px('#c6d0dc', 8 + i, 11 - i); }
      for (const [x, y] of drips(w, h)) { px('#4c6a8c', x + 8 - 6, y + 32 - 1, 12, 3); px('#4c6a8c', x + 8 - 4, y + 32 - 2, 8, 5); px('#9fd0f0', x + 8 - 3, y + 32 - 1, 4, 1); }
      return;
    }
    if (tier === 0) { // 벙커: 배관, 경고 줄무늬, 정수 펌프
      px('#2d3248', 8, 3, W - 16, 4); px('#7a869f', 8, 4, W - 16, 1);
      for (let x = 20; x < W - 16; x += 28) px('#4c556f', x, 2, 4, 6);
      for (let x = 8; x < W - 8; x += 8) px('#ffd25e', x, 29, 4, 2);
      px('#2d3248', 11, 6, 4, 20); px('#7a869f', 12, 6, 1, 20); px('#bcc6d5', 11, 16, 10, 3); px('#bcc6d5', 19, 19, 2, 3);
      px('#e0404f', 11, 11, 6, 2); px('#1b1318', 9, 26, 15, 8); px('#69738e', 10, 27, 13, 6); px('#5fc8e8', 11, 27, 11, 2); px('#9fd0f0', 20, 23, 1, 2);
      return;
    }
    // 3단계부터: 천장 들보, 창가 커튼, 빗물통
    px('#4a2e25', 8, 3, W - 16, 3); px('#cda264', 8, 6, W - 16, 1);
    for (const x of windows) {
      px('#96703f', x - 4, 6, 28, 2);
      for (const cx of [x - 3, x + 17]) { px('#8f2c47', cx, 8, 6, 18); px('#d24a52', cx + 1, 8, 2, 16); px('#ffd25e', cx, 18, 6, 2); }
    }
    px('#1b1318', 9, 12, 15, 22); px('#9d6641', 10, 13, 13, 20); px('#d9ac72', 10, 13, 3, 20);
    for (const y of [17, 28]) { px('#7a869f', 10, y, 13, 2); px('#bcc6d5', 10, y, 5, 1); }
    px('#5fc8e8', 11, 14, 11, 2); px('#bcc6d5', 22, 23, 4, 2); px('#9fd0f0', 24, 25, 2, 3);
    if (tier < 4) return;
    // 4단계: 돌 벽난로, 액자, 등불, 현관 깔개
    const m = W >> 1;
    px('#1b1318', m - 15, 1, 30, 33); px('#7a869f', m - 14, 2, 28, 31);
    for (let y = 2; y < 33; y += 5) { px('#4c556f', m - 14, y, 28, 1); for (let x = m - 14 + (y % 10 ? 3 : 7); x < m + 12; x += 9) px('#4c556f', x, y, 1, 5); }
    px('#c6d0dc', m - 14, 2, 28, 1); px('#63402c', m - 17, 13, 34, 4); px('#d9ac72', m - 17, 13, 34, 1);
    px('#120a0a', m - 9, 19, 18, 14); px('#120a0a', m - 7, 18, 14, 1); px('#4a2e25', m - 7, 30, 14, 3);
    px('#ffd25e', m - 11, 8, 3, 5); px('#e0404f', m + 6, 8, 5, 5); px('#f3edda', m - 3, 6, 6, 7); px('#55a24e', m - 2, 9, 4, 3);
    for (const x of windows) for (const lx of [x - 8, x + 25]) if (lx > 26 && Math.abs(lx - m) > 18) { px('#96703f', lx + 1, 6, 1, 4); px('#1b1318', lx - 1, 10, 5, 7); px('#ffd25e', lx, 11, 3, 5); px('#fff3b0', lx + 1, 12, 1, 3); }
    const door = (w >> 1) * 16 + 8;
    px('#8f2c47', door - 4, h * 16 + 22, 24, 9); px('#ffd25e', door - 2, h * 16 + 24, 20, 5); px('#8f2c47', door, h * 16 + 25, 16, 3);
  }
  // 벽 32px + 바닥 h칸 + 아래 테두리 8px. 바닥 왼쪽 위는 (8, 32)
  function room(w, h, floor, wallc, tier) {
    const id = `${w}.${h}.${floor}.${wallc}.${tier}`;
    if (rooms.has(id)) return rooms.get(id);
    const W = w * 16 + 16, H = h * 16 + 40, door = (w >> 1) * 16 + 8;
    const c = paint(W, H, (x, y) => {
      if (x >= door && x < door + 16 && y >= H - 8) return '#241a18'; // 출입문
      if (x < 8 || x >= W - 8 || y >= H - 8) return x === 7 || x === W - 8 || y === H - 8 ? '#1b1318' : x < 2 || x >= W - 2 || y >= H - 2 ? '#2a1a16' : '#4a2e25';
      if (y < 32) return y < 3 ? '#2a1a16' : y >= 30 ? '#1b1318' : WALLS[wallc](x - 8, y - 3);
      const color = FLOORS[floor](x - 8, y - 32);
      return y < 36 || x < 11 ? shadeOf(color) : color; // 벽 그늘
    });
    const px = pen(c.getContext('2d'));
    for (const x of [26, W - 46]) { // 창틀 (유리는 화면에서 시간에 맞춰 칠한다)
      px('#1b1318', x, 7, 20, 18); px('#cda264', x + 1, 8, 18, 16); px('#1b1318', x + 3, 10, 14, 12);
      px('#96703f', x, 25, 20, 2);
    }
    decorate(px, w, h, tier, W);
    px('#d9ac72', door - 2, H - 10, 20, 2); px('#96703f', door, H - 8, 2, 8); px('#96703f', door + 14, H - 8, 2, 8);
    rooms.set(id, c);
    return c;
  }
  const dim = {};
  const shadeOf = hex => dim[hex] || (dim[hex] = '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.68).toString(16).padStart(2, '0')).join(''));

  const garden = art(24, 18, px => { // 나무틀을 두른 텃밭
    px('#9d6641', 1, 2, 22, 15); px('#d9ac72', 1, 2, 22, 1); px('#6e4a31', 3, 4, 18, 11);
    for (const [y, fruit] of [[4, '#e0404f'], [10, '#ffd25e']]) {
      px('#452c24', 4, y + 4, 16, 1);
      for (let x = 4; x < 19; x += 6) { px('#55a24e', x, y + 1, 4, 3); px('#a5d768', x, y, 1, 2); px('#a5d768', x + 3, y, 1, 2); px(fruit, x + 1, y + 2, 2, 1); }
    }
  });
  return { roads, flag, sapling, farm, quarry, garden, treasure, trap, drips, oldtree, ore, branch, pebble, reed, mobs, rails, wall, gate, embers, torch, bench, furnace, spikes, tower, bridge, tank, build, room };
})());

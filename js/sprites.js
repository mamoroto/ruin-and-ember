'use strict';
// 모든 그림은 코드로 만든다 (외부 에셋 없음). 광원은 항상 왼쪽 위.
const ART = (() => {
  const PAL = {
    k: '#1b1318', s: '#f4c7a1', S: '#d4956f', h: '#5a322a', H: '#94533a',
    q: '#e46c64', r: '#bb3f4c', R: '#7c2a45', w: '#f3edda', W: '#bcb29f',
    b: '#47527d', B: '#2c3255', n: '#6e4a31', N: '#452c24', t: '#96703f', T: '#cda264',
    o: '#ef7d35', O: '#c2432e', y: '#ffd25e', Y: '#fff3b0',
    g: '#55a24e', G: '#2f7046', l: '#a5d768',
    a: '#bcc6d5', d: '#7a869f', D: '#4c556f', e: '#2d3248',
  };

  // ── 도구 ──
  const make = (w, h, draw) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    if (draw) draw(c.getContext('2d'));
    return c;
  };
  const pen = g => (color, x, y, w = 1, h = 1) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const rnd = (x, y, seed = 0) => {
    let v = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041)) | 0;
    v = Math.imul(v ^ (v >>> 13), 1274126177);
    return ((v ^ (v >>> 16)) >>> 0) / 4294967296;
  };
  function noise(x, y, cell, seed) {
    const gx = x / cell, gy = y / cell, x0 = Math.floor(gx), y0 = Math.floor(gy);
    let fx = gx - x0, fy = gy - y0;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    const a = rnd(x0, y0, seed), b = rnd(x0 + 1, y0, seed), c = rnd(x0, y0 + 1, seed), d = rnd(x0 + 1, y0 + 1, seed);
    const top = a + (b - a) * fx;
    return top + (c + (d - c) * fx - top) * fy;
  }
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
  const bayer = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];

  const RGB = {};
  const rgb = c => RGB[c] || (RGB[c] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)));
  // fn(x, y) → '#rrggbb' 또는 null 로 픽셀을 채운다
  function paint(w, h, fn) {
    return make(w, h, g => {
      const img = g.createImageData(w, h), data = img.data;
      for (let y = 0, i = 0; y < h; y++) {
        for (let x = 0; x < w; x++, i += 4) {
          const color = fn(x, y);
          if (!color) continue;
          const v = rgb(color);
          data[i] = v[0];
          data[i + 1] = v[1];
          data[i + 2] = v[2];
          data[i + 3] = 255;
        }
      }
      g.putImageData(img, 0, 0);
    });
  }
  function alphaOf(c) {
    const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    return (x, y) => x >= 0 && y >= 0 && x < c.width && y < c.height && data[(y * c.width + x) * 4 + 3] > 0;
  }
  function outline(c) {
    const solid = alphaOf(c), px = pen(c.getContext('2d'));
    for (let y = 0; y < c.height; y++) {
      for (let x = 0; x < c.width; x++) {
        if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) px(PAL.k, x, y);
      }
    }
    return c;
  }
  // 윗면에 눈을 얹은 사본
  function snowcap(src) {
    const solid = alphaOf(src);
    return make(src.width, src.height, g => {
      g.drawImage(src, 0, 0);
      const px = pen(g);
      for (let x = 0; x < src.width; x++) {
        for (let y = 0; y < src.height; y++) {
          if (!solid(x, y) || solid(x, y - 1)) continue;
          const depth = 2 + ((rnd(x, y, 9) * 3) | 0);
          for (let k = 0; k < depth && solid(x, y + k); k++) px(k < depth - 1 ? '#f4f8fb' : '#b9cddf', x, y + k);
        }
      }
    });
  }
  // 월드 물체: [여름, 눈], ax·ay = 발밑 기준점
  const obj = (img, ax, ay, snow = snowcap(img)) => [{ img, ax, ay }, { img: snow, ax, ay }];
  const spr = (rows, width = 16, over = {}) => make(width, rows.length, g => {
    const px = pen(g);
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      const color = over[ch] || PAL[ch];
      if (color) px(color, x, y);
    }));
  });
  const icon = (rows, over) => make(16, 16, g => g.drawImage(spr(rows, 16, over), 0, (16 - rows.length) >> 1));

  // ── 나무 ──
  const LEAF = ['#142c30', '#1d4638', '#2b6440', '#448a47', '#6ab251', '#a6d668'];
  const PINE = ['#11232c', '#18373a', '#234f45', '#346b4b', '#508e55', '#7fb568'];
  const FROST = ['#223c47', '#38585f', '#5b7b83', '#93b0bd', '#cfe0e9', '#ffffff'];
  const tone = (pal, v) => pal[clamp(Math.floor(v * pal.length), 0, pal.length - 1)];

  // 원들의 합집합에 명암. 뒤에 적은 원이 앞에 온다.
  const leaves = (circles, pal, seed) => (x, y) => {
    for (let i = circles.length - 1; i >= 0; i--) {
      const [cx, cy, r] = circles[i];
      const dx = (x + 0.5 - cx) / r, dy = (y + 0.5 - cy) / r;
      if (dx * dx + dy * dy + (rnd(x, y, seed) - 0.5) * 0.3 > 1) continue;
      return tone(pal, 0.5 - dx * 0.24 - dy * 0.36 + (noise(x, y, 2.6, seed + i) - 0.5) * 0.7);
    }
    return null;
  };
  const trunk = (x, y, cx, top, bottom, half) => {
    if (y < top || y > bottom) return null;
    const flare = Math.max(0, y - bottom + 3);
    const left = cx - half - flare, right = cx + half + flare;
    if (x < left || x >= right) return null;
    if (y < top + 6) return '#3b241f'; // 잎 그늘
    const t = (x - left) / (right - left);
    return rnd(x, y >> 2, 4) < 0.18 ? '#4a2e25' : t < 0.34 ? '#a5714a' : t < 0.67 ? '#7c4e31' : '#573527';
  };
  const oak = (circles, pal, seed) => {
    const leaf = leaves(circles, pal, seed);
    return outline(paint(32, 42, (x, y) => leaf(x, y) || trunk(x, y, 16, 23, 39, 3)));
  };
  const TIERS = [[2, 15, 8], [9, 23, 10.5], [16, 31, 13], [23, 37, 14.5]]; // 꼭대기, 밑, 반폭
  const pine = (pal, seed) => outline(paint(32, 44, (x, y) => {
    for (let i = 0; i < TIERS.length; i++) {
      const [top, base, wide] = TIERS[i];
      if (y < top || y > base) continue;
      const half = (wide * (y - top + 1)) / (base - top + 1) + (rnd(x >> 1, y >> 1, seed) - 0.5) * 2.4;
      const dx = x + 0.5 - 16;
      if (Math.abs(dx) > half) continue;
      const under = i && y < TIERS[i - 1][1] + 3 ? 0.3 : 0;
      return tone(pal, 0.6 - (dx / wide) * 0.36 + (noise(x, y, 2.2, seed) - 0.5) * 0.55 - under - (y >= base - 1 ? 0.2 : 0));
    }
    return trunk(x, y, 16, 31, 41, 2);
  }));
  const OAK_A = [[9, 19, 7.5], [23, 19, 7.5], [16, 11, 9.5], [11, 14, 7], [21, 13, 7], [16, 21, 8.5]];
  const OAK_B = [[16, 10, 8], [8, 20, 7], [24, 18, 7], [19, 15, 9], [12, 16, 8], [17, 23, 7]];
  const trees = [
    obj(oak(OAK_A, LEAF, 3), 16, 40, oak(OAK_A, FROST, 3)),
    obj(pine(PINE, 11), 16, 42, pine(FROST, 11)),
    obj(oak(OAK_B, LEAF, 27), 16, 40, oak(OAK_B, FROST, 27)),
    obj(pine(PINE, 43), 16, 42, pine(FROST, 43)),
  ];
  const stumps = obj(outline(paint(16, 14, (x, y) => {
    const dx = (x + 0.5 - 8) / 6, dy = (y + 0.5 - 5) / 3.2, d = dx * dx + dy * dy;
    if (d <= 1) return d > 0.72 ? '#6e4a31' : Math.floor(Math.sqrt(d) * 5) % 2 ? '#b98a56' : '#d9ac72';
    const root = Math.max(0, y - 9);
    if (y >= 5 && y <= 11 && x >= 2 - root && x < 14 + root) return x < 6 ? '#8b5c3c' : x < 11 ? '#6e4531' : '#4a2e25';
    return null;
  })), 8, 12);

  // ── 바위 ──
  const STONE = ['#2a2f43', '#424b64', '#626e87', '#8793aa', '#aebaca', '#dee5ee'];
  const boulder = (lumps, moss, seed) => outline(paint(24, 20, (x, y) => {
    for (let i = lumps.length - 1; i >= 0; i--) {
      const [cx, cy, rx, ry] = lumps[i];
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy > 1 || y > 17) continue;
      if (moss && dy < -0.2 && noise(x, y, 3, seed + 2) > 0.52) return dy < -0.55 ? '#8fbf5a' : '#4f8a45';
      if (rnd(x, y, seed + 1) < 0.035) return STONE[1];
      return tone(STONE, 0.52 - dx * 0.26 - dy * 0.4 + (noise(x, y, 4.5, seed) - 0.5) * 0.75);
    }
    return null;
  }));
  const rocks = [
    obj(boulder([[11, 11, 9, 7.5], [17, 14, 5.5, 4.5]], false, 5), 12, 17),
    obj(boulder([[14, 10, 7, 8], [8, 13, 6, 5]], true, 15), 12, 17),
    obj(boulder([[12, 12, 9.5, 6], [7, 14, 4, 3.5]], true, 25), 12, 17),
  ];
  const rubble = obj(boulder([[6, 16, 3, 1.8], [10, 13.5, 2, 1.4], [13, 16.5, 3.5, 1.7], [17, 14, 1.6, 1.2], [19, 16.5, 2.4, 1.5]], false, 35), 12, 17);

  // ── 덤불: [변형][눈][빈 덤불] ──
  function bushArt(seed, pal, berries) {
    const leaf = leaves([[7, 11, 6], [17, 11, 6], [12, 8, 7], [12, 13, 6]], pal, seed);
    const c = paint(24, 20, (x, y) => (y < 18 ? leaf(x, y) : null));
    if (berries) {
      const px = pen(c.getContext('2d'));
      for (const [x, y] of [[5, 10], [11, 4], [17, 7], [9, 12], [15, 13], [19, 12]]) {
        px('#6e1a36', x, y, 3, 3);
        px('#e0404f', x, y, 2, 2);
        px('#ffc0b0', x, y);
      }
    }
    return outline(c);
  }
  const bushes = [7, 17].map(seed => [LEAF, FROST].map(pal => [true, false].map(full => ({ img: bushArt(seed, pal, full), ax: 12, ay: 17 }))));

  // ── 잔해 ──
  const wreck = draw => obj(outline(make(28, 22, g => draw(pen(g)))), 14, 18);
  const debris = [
    wreck(px => { // 부서진 상자
      px('#6e4a31', 2, 16, 13, 4); px('#cda264', 2, 16, 13, 1);
      px('#96703f', 10, 6, 14, 13); px('#cda264', 10, 6, 14, 2); px('#6e4a31', 10, 17, 14, 2);
      px('#6e4a31', 10, 6, 2, 13); px('#6e4a31', 22, 6, 2, 13);
      for (let i = 0; i < 10; i++) px('#cda264', 12 + i, 15 - Math.round(i * 0.7), 2, 2);
      for (const [x, y] of [[10, 7], [23, 7], [10, 17], [23, 17]]) px('#dee5ee', x, y);
      px('#96703f', 4, 12, 3, 5);
    }),
    wreck(px => { // 녹슨 드럼통
      for (let x = 0; x < 13; x++) {
        const edge = x === 0 || x === 12 ? 1 : 0;
        px(x < 3 ? '#a85a3c' : x < 8 ? '#86432f' : '#5c2d28', 8 + x, 5 + edge, 1, 14 - edge * 2);
      }
      px('#c8784a', 9, 4, 11, 2); px('#3a1e1e', 11, 4, 7, 1);
      for (const y of [8, 15]) { px('#7a869f', 8, y, 13, 2); px('#bcc6d5', 8, y, 4, 1); }
      px('#ef7d35', 17, 11, 2, 3); px('#c2432e', 11, 12, 3, 2);
      px('#6e4a31', 1, 18, 9, 2); px('#96703f', 19, 19, 8, 2);
    }),
    wreck(px => { // 수레바퀴
      for (let a = 0; a < Math.PI * 2; a += 0.12) px('#96703f', Math.round(11 + Math.cos(a) * 8), Math.round(11 + Math.sin(a) * 7), 2, 2);
      for (let k = 0; k < 6; k++) {
        for (let i = 1; i < 7; i++) px('#6e4a31', Math.round(11.5 + Math.cos(k * 1.047) * i), Math.round(11.5 + Math.sin(k * 1.047) * i * 0.88));
      }
      px('#7a869f', 10, 10, 4, 4); px('#bcc6d5', 10, 10, 2, 1);
      px('#6e4a31', 16, 17, 11, 3); px('#cda264', 16, 17, 11, 1);
    }),
  ];

  // ── 주인공: 점퍼 · 바지 · 배낭 · 짧은 목도리 (24×28). 옷 색은 OUTFITS 로 갈아입는다 ──
  const OUTFITS = [
    { name: '남색 점퍼', c: '#4c5f86', C: '#374564', z: '#667aa3', h: '#3b2620', H: '#634332', p: '#5b5750', P: '#43403a' },
    { name: '갈색 재킷', c: '#8c6449', C: '#684734', z: '#aa7f5f', h: '#241c1c', H: '#40322e', p: '#525d6c', P: '#3c4450' },
    { name: '회색 점퍼', c: '#7d8291', C: '#5b606f', z: '#9ea3b2', h: '#4a2f22', H: '#74503a', p: '#46484f', P: '#323338' },
  ];
  const GEAR = {
    r: '#b4494b', R: '#82303a', // 목도리
    e: '#2b1b1a', a: '#8a6a45', A: '#644a30', d: '#5a3f2a', n: '#6a452c', N: '#43291c',
  };
  const FRONT = [
    '........................', '........kkkkkkkk........', '.......kHHHHHHHHk.......', '......kHHHHHHHHHHk......',
    '......kHHHHhhhHHHk......', '......khhsssssshhk......', '......khsessssesSk......', '......kssessssesSk......',
    '.......ksssSSssk........', '.......krrrrrrRRk.......', '....kkccrrrrrRrrccCk....', '...kzzckzdcrrcdckcCCk...',
    '...kzcckzdccCcdckccCk...', '...kzcckzdccCcdckccCk...', '...kzcckzcccCccCkccCk...', '...kssskCCCCCCCCksssk...',
    '...kkkkkpppppPPPkkkkk...', '.......kpppppPPPk.......',
  ];
  const BACK = [
    '........................', '........kkkkkkkk........', '.......kHHHHHHHHk.......', '......kHHHHHHHHHHk......',
    '......kHHHHHHHHHHk......', '......kHHHHHHHHhhk......', '......khHHHHHHhhhk......', '......kshhhhhhhhsk......',
    '.......kshhhhhhsk.......', '.......krrrrrrRRk.......', '....kkccrrrrrRRrccCk....', '...kzzckkkkkkkkkkcCCk...',
    '...kzcckkaaaaaAkkccCk...', '...kzcckkaaaaAAkkccCk...', '...kzcckkddddddkkccCk...', '...kssskkaaaaAAkksssk...',
    '...kkkkkkkkkkkkkkkkkk...', '.......kpppppPPPk.......',
  ];
  const SIDE = [
    '........................', '.........kkkkkk.........', '.......kkHHHHHHk........', '......kHHHHHHHHHk.......',
    '......kHHHHHHhhhk.......', '......kHHHhssssssk......', '......kHHhssssessk......', '......khhhSsssessSk.....',
    '.......khSssssssk.......', '.......krrrrrrrk........', '....kkkkcrrrrRrck.......', '....kaaakzCCcrcck.......',
    '....kaaakzCCcccck.......', '....kaaAkzcCCccck.......', '....kaAAkzcCCccck.......', '....kkkkkzccsscck.......',
    '.......kCCCCCCCk........', '.......kppppPPPk........',
  ];
  const LEGS = [ // 서기, 왼발 들기, 오른발 들기
    ['.......kpppppPPPk.......', '.......kpppkkPPPk.......', '.......kpppkkPPPk.......', '.......kpppkkPPPk.......', '.......kpppkkPPPk.......',
      '.......kpppkkPPPk.......', '.......knnnkkNNNk.......', '.......knnnkkNNNk.......', '......knnnnkkNNNNk......', '......kkkkkkkkkkkk......'],
    ['.......kpppppPPPk.......', '.......kpppkkPPPk.......', '.......kpppkkPPPk.......', '.......kpppkkPPPk.......', '.......knnnkkPPPk.......',
      '.......knnnkkPPPk.......', '......knnnnkkNNNk.......', '......kkkkkkkNNNk.......', '............kNNNNk......', '............kkkkkk......'],
    ['.......kpppppPPPk.......', '.......kpppkkPPPk.......', '.......kpppkkPPPk.......', '.......kpppkkPPPk.......', '.......kpppkkNNNk.......',
      '.......kpppkkNNNk.......', '.......knnnkkNNNNk......', '.......knnnkkkkkkk......', '......knnnnk............', '......kkkkkk............'],
  ];
  const STRIDE = ['.......kppppPPPk........', '.......kpppPPPPk........', '......kpppkkPPPPk.......', '......kpppk.kPPPk.......', '.....kpppk...kPPPk......',
    '.....kpppk....kPPk......', '....knnnk.....kNNNk.....', '....knnnk.....kNNNk.....', '....knnnnk....kNNNNNk...', '....kkkkkk....kkkkkkk...'];
  const SIDE_LEGS = [ // 서기, 큰 걸음, 발 모으기
    ['.......kppppPPPk........', '........kpppPPk.........', '........kpppPPk.........', '........kpppPPk.........', '........kpppPPk.........',
      '........kpppPPk.........', '........knnnNNk.........', '........knnnNNk.........', '........knnnnnnk........', '........kkkkkkkk........'],
    STRIDE,
    ['.......kppppPPPk........', '........kpppPPk.........', '........kpppPPk.........', '.......kpppPPPk.........', '.......kpppkPPk.........',
      '......knnnkkPPk.........', '......knnnk.kNNk........', '......kkkkk.kNNk........', '...........kNNNNk.......', '...........kkkkkk.......'],
  ];
  // 여자: 리본으로 높게 묶은 포니테일 · 짧은 코트 · 치마 · 타이츠. 옷 색은 OUTFITS_F 로 갈아입는다
  const OUTFITS_F = [
    { name: '코랄 코트', c: '#dd6f6c', C: '#b04c55', z: '#f49a8c', h: '#4a2a26', H: '#7a4636', j: '#bd7f57', p: '#474d74', P: '#33385a', x: '#6a4a58', X: '#503845', u: '#ffd25e', U: '#cc922a' },
    { name: '크림 니트', c: '#e6d8ba', C: '#bba786', z: '#fbf3df', h: '#2b1d22', H: '#56363a', j: '#93615a', p: '#94496d', P: '#6c3252', x: '#463b4a', X: '#342c38', u: '#e0606c', U: '#a93e4e' },
    { name: '민트 점퍼', c: '#6fbca7', C: '#478b7d', z: '#9fe0ca', h: '#74431f', H: '#b06c32', j: '#e8ae62', p: '#5877a8', P: '#40588a', x: '#524c5c', X: '#3d3846', u: '#f58ea0', U: '#c05c74' },
  ];
  const GEAR_F = { q: '#f29a8e', m: '#c94f5e', n: '#8c5737', N: '#633c27' };
  const FRONT_F = [
    '........................', '........kkkkkkkk........', '......kkHHjjHHHHkuk.....', '.....kHHjjHHHHHHuuHk....',
    '.....kHHHHHhhHHHHkHHk...', '.....kHHhhssssHHhkHHk...', '.....kHhsssssssshkHHk...', '.....kHhseesseeshkHHk...',
    '.....kHhsewsswesHhkHk...', '.....kHhqsSmmSsqhkHhk...', '.....kHhkksssskkhkHhk...', '......kczwwsswwcCkHk....',
    '....kzckczcwwccCkcCk....', '....kzckczccyccCkcCk....', '....kzckkddyyddkkcCk....', '....ksskppppppppkssk....',
    '.....kkpppppppppPkk.....', '......kppppppppPPk......',
  ];
  const BACK_F = [
    '........................', '........kkkkkkkk........', '......kkHHHHHHHHkk......', '.....kHHHHHuuHHHHHk.....',
    '.....kHHHHuUUuHHHHk.....', '.....kHHHkHHHHkHHHk.....', '.....kHHkHHjjHHkHHk.....', '.....khhkHHjjHHkhhk.....',
    '......kskHHHHHHksk......', '.......kkHHHHHhkk.......', '.....kccckHHHhkcCCk.....', '....kzckckHHhkcCkcCk....',
    '....kzckaakHhkAAkcCk....', '....kzckaaakkAAAkcCk....', '....kzckkddddddkkcCk....', '....ksskppppppppkssk....',
    '.....kkpppppppppPkk.....', '......kppppppppPPk......',
  ];
  const SIDE_F = [
    '........................', '.........kkkkkk.........', '.......kkHHHHHHk........', '....kkkkuHjjHHHHk.......',
    '...kHHHkuHHHHhhhk.......', '..kHHHkkHHHhssssk.......', '..kHHk.kHHhsssssk.......', '..kHhk.kHhsssseesk......',
    '..khhk.khhssssewsk......', '...khk..khSssqsmk.......', '....kk...kssssk.........', '........kcwwsck.........',
    '.....kaakczccwck........', '.....kaAkzcCcccck.......', '.....kkkkzccsscck.......', '........kpppppppk.......',
    '.......kppppppppPk......', '.......kppppppPPPk......',
  ];
  const HEM = '.....kpppppppppPPPk.....', HEMLINE = '.....kkkkkkkkkkkkkk.....';
  const LEGS_F = [ // 서기, 왼발 들기, 오른발 들기
    [HEM, HEMLINE, '........kxxkkXXk........', '........kxxkkXXk........', '........kxxkkXXk........', '........kxxkkXXk........',
      '........knnkkNNk........', '........knnkkNNk........', '.......knnnkkNNNk.......', '.......kkkkkkkkkk.......'],
    [HEM, HEMLINE, '........kxxkkXXk........', '........kxxkkXXk........', '........kxxkkXXk........', '........knnkkXXk........',
      '.......knnnkkNNk........', '.......kkkkkkNNk........', '............kNNNk.......', '............kkkkk.......'],
    [HEM, HEMLINE, '........kxxkkXXk........', '........kxxkkXXk........', '........kxxkkXXk........', '........kxxkkNNk........',
      '........knnkkNNNk.......', '........knnkkkkkk.......', '.......knnnk............', '.......kkkkk............'],
  ];
  const SIDE_HEM = '......kpppppppPPPPk.....', SIDE_LINE = '......kkkkkkkkkkkkk.....';
  const STRIDE_F = [SIDE_HEM, '.....kkkkkkkkkkkkkkk....', '.......kxxk..kXXk.......', '......kxxk....kXXk......', '......kxxk....kXXk......',
    '.....kxxk......kXXk.....', '.....knnk......kNNk.....', '....knnk........kNNk....', '....knnnk.......kNNNNk..', '....kkkkk.......kkkkkk..'];
  const SIDE_LEGS_F = [ // 서기, 큰 걸음, 발 모으기
    [SIDE_HEM, SIDE_LINE, '.........kxxXXk.........', '.........kxxXXk.........', '.........kxxXXk.........', '.........kxxXXk.........',
      '.........knnNNk.........', '.........knnNNk.........', '.........knnnnnk........', '.........kkkkkkk........'],
    STRIDE_F,
    [SIDE_HEM, SIDE_LINE, '.........kxxXXk.........', '........kxxkXXk.........', '.......kxxk.kXXk........', '......knnk..kXXk........',
      '......knnk..kNNk........', '......kkkk..kNNk........', '............kNNNNk......', '............kkkkkk......'],
  ];
  const BODIES = { 남: [FRONT, BACK, SIDE, LEGS, STRIDE, SIDE_LEGS], 여: [FRONT_F, BACK_F, SIDE_F, LEGS_F, STRIDE_F, SIDE_LEGS_F] };
  const WEAR = [...OUTFITS.map(o => ({ ...o, sex: '남' })), ...OUTFITS_F.map(o => ({ ...o, sex: '여' }))]; // 0~2 남, 3~5 여

  const HERO_W = 24, HERO_H = 28;
  function hero(outfit) {
    const female = outfit.sex === '여';
    const pal = { ...GEAR, ...(female && GEAR_F), ...outfit };
    const [FRONT, BACK, SIDE, LEGS, STRIDE, SIDE_LEGS] = BODIES[outfit.sex];
    const frame = (body, legs) => spr([...body, ...legs], HERO_W, pal);
    const breathe = c => make(HERO_W, HERO_H, g => { // 윗몸만 1px 내려앉는다
      g.drawImage(c, 0, 0, HERO_W, 20, 0, 1, HERO_W, 20);
      g.drawImage(c, 0, 21, HERO_W, 7, 0, 21, HERO_W, 7);
    });
    const swap = rows => rows.map(r => r.replace(/[pPnNxX]/g, ch => (ch === ch.toLowerCase() ? ch.toUpperCase() : ch.toLowerCase())));
    const front = (body, legs) => {
      const still = frame(body, legs[0]);
      return { walk: [frame(body, legs[1]), still, frame(body, legs[2]), still], idle: [still, breathe(still)] };
    };
    const still = frame(SIDE, SIDE_LEGS[0]), pass = frame(SIDE, SIDE_LEGS[2]);
    const side = { walk: [frame(SIDE, STRIDE), pass, frame(SIDE, swap(STRIDE)), pass], idle: [still, breathe(still)] };
    const shut = FRONT.map((row, i) => { // 눈 깜빡임 (여자는 눈이 두 줄)
      if (!female) return i === 6 ? row.replace(/e/g, 's') : row;
      return i === 7 ? row.replace(/e/g, 's') : i === 8 ? row.replace(/w/g, 'e') : row;
    });
    return { down: front(FRONT, LEGS), up: front(BACK, LEGS), side, blink: frame(shut, LEGS[0]) };
  }
  const player = WEAR.map(hero);

  // ── 휘두르는 손·도구 3프레임 (회전축 18,20 / 오른쪽 향) ──
  const METAL = [null, ['#b4bdcf', '#69728c'], ['#eef4ff', '#8793aa'], ['#c8f4ff', '#3fa0d8']];
  const toolFrame = (angle, kind, tier) => outline(make(36, 36, g => {
    const px = pen(g), dx = Math.cos(angle), dy = Math.sin(angle);
    const at = (color, i, j) => px(color, Math.round(18 + dx * i - dy * j), Math.round(20 + dy * i + dx * j), 2, 2);
    if (kind === 'hand') return at(PAL.s, 6, 0);
    const [hi, lo] = METAL[tier];
    const grip = tier === 3 ? '#3b4a6b' : tier === 2 ? '#7a4a2e' : '#96703f';
    if (kind === 'sword' && tier > 1) {
      for (let i = 3; i <= 5; i++) at(grip, i, 0);
      for (let i = 7; i <= 15; i++) { at(lo, i, 1); at(hi, i, 0); }
      at(hi, 16, 0);
      for (let j = -3; j <= 3; j++) at('#ffd25e', 6, j);
      return;
    }
    const length = kind === 'sword' ? 13 : 11;
    for (let i = 2; i <= length; i++) at(i < 6 ? grip : '#cda264', i, 0);
    if (kind === 'sword') { // 돌창
      for (let i = 13; i <= 16; i++) for (let j = i < 15 ? -1 : 0; j <= (i < 15 ? 1 : 0); j++) at(j > 0 ? lo : hi, i, j);
      return;
    }
    if (kind === 'pick') {
      for (let j = -6; j <= 6; j++) at(j < 0 ? hi : lo, 11 - ((j * j) >> 3), j);
      return;
    }
    for (let i = 8; i <= 11; i++) for (let j = kind === 'hammer' ? -3 : 1; j <= 4; j++) at(j > 2 ? hi : lo, i, j);
  }));
  const ARC = [-2.1, -0.9, 0.45];
  const arcs = (kind, tier = 1) => ARC.map(a => toolFrame(a, kind, tier));
  const swing = { hand: arcs('hand'), hammer: arcs('hammer', 2) };
  for (const kind of ['axe', 'pick', 'sword']) swing[kind] = [null, arcs(kind, 1), arcs(kind, 2), arcs(kind, 3)];

  // ── 늑대 (24×15) ──
  const BEAST = [
    '.................k...k..', '................kdk.kdk.', '................kddkddk.', '...............kddddddk.',
    'kk............kddddrkdkk', 'kak..........kdddddddddk', 'kdak..kkkkkkkddddwwwkkk.', '.kdakkDDDDDDddddwwk.....',
    '..kddDDDDDDddddddk......', '...kddddddddddddak......', '....kdddddddddaak.......', '....kddaaaaaaddk........',
  ];
  const wolf = [
    spr([...BEAST, '...kddk.kdk..kdkkdk.....', '...kdk..kdk...kdkkdk....', '...kkk..kkk...kkk.kkk...'], 24),
    spr([...BEAST, '....kdk.kddk.kdk.kdk....', '....kdk..kdk.kdk.kdk....', '....kkk..kkk.kkk.kkk....'], 24),
  ];
  const wolfEye = { x: 19, y: 4 };

  // ── 모닥불 8프레임 (20×24) ──
  const fire = Array.from({ length: 8 }, (_, f) => make(20, 24, g => {
    const px = pen(g);
    for (let k = 0; k < 9; k++) { // 돌 테두리
      const x = Math.round(9 + Math.cos(k * 0.698) * 8), y = Math.round(18.5 + Math.sin(k * 0.698) * 3.5);
      px(PAL.k, x - 1, y - 1, 4, 4);
      px('#7a869f', x, y, 2, 2);
      px('#bcc6d5', x, y);
    }
    for (let i = 0; i < 11; i++) { // 엇갈린 장작
      px('#6e4a31', 5 + i, 15 + Math.round(i * 0.35), 2, 2);
      px('#452c24', 5 + i, 19 - Math.round(i * 0.35), 2, 2);
    }
    g.drawImage(paint(20, 24, (x, y) => {
      const h = (18 - y) / 15;
      if (h < 0 || h > 1) return null;
      const half = 5.6 * (1 - h ** 1.5) * (0.7 + noise(x * 1.3, y + f * 7, 3, 41) * 0.65);
      const d = Math.abs(x + 0.5 - (10 + Math.sin(f * 0.8 + h * 5) * h * 2.4)) / half;
      if (d > 1) return h > 0.65 && Math.abs(x - 10) < 4 && rnd(x, y + f * 31, 43) < 0.04 ? '#ffd25e' : null;
      return d < 0.35 && h < 0.4 ? '#fff3b0' : d < 0.65 && h < 0.65 ? '#ffd25e' : d < 0.85 ? '#ef7d35' : '#c2432e';
    }), 0, 0);
  }));

  // ── 오두막 64×64, 단계 1~4 ──
  const WOOD_OLD = ['#8d6c55', '#6b4b3b', '#432e28'];
  const WOOD = ['#c98d57', '#9d6641', '#63402c'];
  const WOOD_DARK = ['#9d7d67', '#765847', '#47342d'];
  function cabinArt(stage) {
    return outline(make(64, 64, g => {
      const px = pen(g);
      const logs = (x, y, w, h, pal) => {
        for (let i = 0; i < h; i++) {
          for (let k = 0; k < w; k++) {
            const band = (y + i) % 5;
            const grain = band > 0 && band < 4 && rnd((x + k) >> 2, y + i, 5) < 0.14;
            px(band === 0 ? pal[0] : band === 4 || grain ? pal[2] : pal[1], x + k, y + i);
          }
        }
      };
      const logEnds = (x, y, h, pal) => {
        for (let i = y; i + 4 <= y + h; i += 5) {
          px(PAL.k, x, i, 5, 5);
          px(pal[1], x + 1, i + 1, 3, 3);
          px(pal[0], x + 2, i + 2);
        }
      };
      const ragged = (x, bottom, w, min, max, pal, seed) => { // 부서진 벽
        for (let k = 0; k < w; k++) {
          const h = Math.round(min + rnd((x + k) >> 1, seed, 6) * (max - min));
          logs(x + k, bottom - h, 1, h, pal);
          px(pal[0], x + k, bottom - h);
        }
      };
      const masonry = (x, y, w, h) => {
        px('#2d3248', x, y, w, h);
        for (let row = 0; row * 5 < h; row++) {
          for (let i = -(row % 2) * 4; i < w; i += 8) {
            const left = Math.max(0, i), width = Math.min(w, i + 7) - left;
            if (width <= 0) continue;
            px(rnd(i, row, 8) < 0.5 ? '#7a869f' : '#69738e', x + left, y + row * 5, width, Math.min(4, h - row * 5));
            px('#bcc6d5', x + left, y + row * 5, width, 1);
          }
        }
      };
      // 사다리꼴 지붕. pal = [밝음, 중간, 어두움, 틈]
      const roof = (top, bottom, half0, half1, pal, thatch) => {
        for (let y = top; y <= bottom; y++) {
          const half = Math.round(half0 + ((half1 - half0) * (y - top)) / (bottom - top));
          for (let x = 32 - half; x < 32 + half; x++) {
            const row = Math.floor((y - top) / 4), line = (y - top) % 4;
            let color;
            if (thatch) color = pal[Math.min(3, ((rnd(x, (y + (x & 1) * 2) >> 2, 12) * 3) | 0) + ((y - top) % 7 === 6 ? 1 : 0))];
            else if (line === 3 || (x + row * 3) % 6 === 0) color = pal[3];
            else color = line === 0 ? pal[0] : x > 32 + half * 0.2 ? pal[2] : pal[1];
            px(color, x, y);
          }
          px(pal[3], 32 - half, y);
          px(pal[3], 31 + half, y);
        }
        px(pal[0], 32 - half0, top, half0 * 2, 2);
        if (thatch) for (let x = 32 - half1; x < 32 + half1; x++) px(pal[1], x, bottom + 1, 1, 1 + ((rnd(x, 3, 13) * 3) | 0));
        else px(pal[3], 32 - half1, bottom + 1, half1 * 2, 2);
      };

      if (stage === 1) {
        px('#4b3629', 12, 38, 40, 22); // 드러난 마루
        for (let x = 12; x < 52; x += 5) px('#36261f', x, 38, 1, 22);
        for (let y = 38; y < 60; y++) {
          for (let x = 12; x < 52; x++) {
            const n = noise(x, y, 5, 61);
            if (n > 0.66) px(n > 0.75 ? '#4f8a45' : '#3a6b3c', x, y);
            else if (n < 0.22) px('#241a18', x, y);
          }
        }
        ragged(12, 41, 14, 6, 17, WOOD_OLD, 1);
        ragged(30, 41, 12, 3, 13, WOOD_OLD, 2);
        masonry(43, 22, 10, 22); // 무너진 굴뚝
        for (let k = 0; k < 10; k++) g.clearRect(43 + k, 22, 1, (rnd(k >> 1, 2, 16) * 9) | 0);
        ragged(8, 61, 6, 10, 28, WOOD_OLD, 3);
        logEnds(5, 45, 16, WOOD_OLD);
        ragged(51, 61, 6, 5, 18, WOOD_OLD, 4);
        ragged(16, 62, 13, 2, 8, WOOD_OLD, 5);
        for (let i = 0; i < 30; i++) { // 쓰러진 들보
          const y = 38 + Math.round(i * 0.5);
          px(PAL.k, 18 + i, y, 2, 6);
          px('#96703f', 18 + i, y + 1, 2, 2);
          px('#6e4a31', 18 + i, y + 3, 2, 2);
        }
        for (const [x, y] of [[34, 56], [39, 58], [20, 50], [45, 46], [30, 44], [56, 58]]) {
          px(PAL.k, x - 1, y - 1, 6, 5);
          px('#7a869f', x, y, 4, 3);
          px('#bcc6d5', x, y, 3, 1);
        }
        px('#cda264', 39, 51, 10, 2);
        px('#6e4a31', 39, 53, 10, 1);
        return;
      }

      if (stage === 2) {
        px('#33251f', 12, 36, 40, 24);
        logs(12, 36, 40, 11, WOOD_OLD);
        ragged(8, 61, 8, 19, 25, WOOD_OLD, 7);
        logEnds(5, 41, 20, WOOD_OLD);
        ragged(48, 61, 8, 17, 24, WOOD_OLD, 8);
        logEnds(54, 41, 20, WOOD_OLD);
        ragged(16, 61, 9, 6, 12, WOOD, 9); // 새로 쌓는 앞벽
        for (const x of [25, 39]) {
          px(PAL.k, x - 1, 34, 5, 28);
          px('#96703f', x, 34, 3, 27);
          px('#cda264', x, 34, 1, 27);
        }
        roof(14, 36, 12, 27, ['#cdbb62', '#a2964a', '#7b7338', '#585431'], true);
        for (let y = 23; y < 30; y++) px('#2a1f1a', 18 + ((rnd(y, 1, 14) * 3) | 0), y, 6, 1); // 구멍
        px(PAL.k, 35, 19, 14, 11); // 덧댄 천
        px('#8a9bb0', 36, 20, 12, 9);
        px('#aebaca', 36, 20, 12, 2);
        px('#69738e', 36, 27, 12, 2);
        for (let x = 37; x < 48; x += 3) { px(PAL.k, x, 21); px(PAL.k, x, 27); }
        return;
      }

      const fort = stage === 4, wall = fort ? WOOD_DARK : WOOD;
      logs(12, 34, 40, fort ? 19 : 27, wall);
      logEnds(8, 35, fort ? 19 : 26, wall);
      logEnds(51, 35, fort ? 19 : 26, wall);
      if (fort) {
        masonry(8, 52, 48, 10);
        px('#4c556f', 12, 38, 40, 3);
        px('#7a869f', 12, 38, 40, 1);
        for (let x = 14; x < 51; x += 6) px('#dee5ee', x, 39);
      }
      masonry(42, fort ? 2 : 8, 9, 22); // 굴뚝
      px('#4c556f', 41, fort ? 1 : 7, 11, 3);
      if (fort) {
        roof(10, 34, 14, 29, ['#8194c6', '#55679f', '#404f80', '#29345a'], false);
        for (let x = 18; x < 46; x++) px('#f4f8fb', x, 9, 1, 2 + ((rnd(x, 2, 15) * 3) | 0));
        px(PAL.k, 20, 0, 2, 10); // 깃발
        px('#bb3f4c', 22, 1, 9, 5);
        px('#e46c64', 22, 1, 9, 2);
      } else roof(12, 34, 12, 28, ['#d9a564', '#ad7543', '#8b5a36', '#5c3a29'], false);

      // 문
      px(PAL.k, 25, 41, 14, 20);
      px(fort ? '#69738e' : '#a5714a', 26, 42, 12, 18);
      for (let x = 29; x < 38; x += 4) px(fort ? '#4c556f' : '#7c4e31', x, 42, 1, 18);
      px(fort ? '#bcc6d5' : '#452c24', 26, 45, 12, 2);
      px(fort ? '#bcc6d5' : '#452c24', 26, 54, 12, 2);
      px('#ffd25e', 34, 50, 2, 2);
      px('#7a869f', 24, 60, 16, 2);
      // 불 켜진 창
      for (const x of [13, 39]) {
        px(PAL.k, x, 41, 12, 12);
        px('#96703f', x + 1, 42, 10, 10);
        px('#ffb347', x + 2, 43, 8, 8);
        px('#ffe08a', x + 2, 43, 8, 5);
        px('#fff3b0', x + 3, 44, 3, 2);
        px('#6e4a31', x + 5, 43, 2, 8);
        px('#6e4a31', x + 2, 46, 8, 2);
        px('#cda264', x, 52, 12, 2);
      }
      if (fort) {
        px(PAL.k, 56, 38, 7, 10); // 랜턴
        px('#69738e', 57, 39, 5, 2);
        px('#ffd25e', 57, 41, 5, 5);
        px('#fff3b0', 58, 42, 2, 3);
        for (const [x, y] of [[50, 57], [56, 57], [53, 52]]) { // 장작더미
          px(PAL.k, x, y, 7, 6);
          px('#9d6641', x + 1, y + 1, 5, 4);
          px('#cda264', x + 2, y + 2, 3, 2);
        }
      }
    }));
  }
  const cabin = [null, ...[1, 2, 3, 4].map(cabinArt)];
  const cabinSnow = [null, ...cabin.slice(1).map(snowcap)];

  // ── 숨겨진 지하 해치 (오두막 3단계부터 옆 바닥에) ──
  const cellar = obj(outline(make(22, 18, g => {
    const px = pen(g);
    px('#4c556f', 1, 5, 20, 12);
    px('#7a869f', 1, 5, 20, 11);
    px('#bcc6d5', 1, 5, 20, 1);
    px('#100c12', 4, 8, 14, 7);
    px('#ef7d35', 5, 14, 12, 1);
    px('#ffd25e', 8, 13, 6, 1);
    px('#96703f', 8, 8, 1, 7);
    px('#96703f', 13, 8, 1, 7);
    for (const y of [9, 12]) px('#cda264', 9, y, 4, 1);
    px('#96703f', 4, 1, 14, 5); // 젖혀 둔 뚜껑
    px('#cda264', 4, 1, 14, 1);
    px('#6e4a31', 4, 5, 14, 1);
    for (const x of [8, 13]) px('#6e4a31', x, 2, 1, 3);
    px('#dee5ee', 10, 3, 2, 1);
  })), 11, 15);

  // ── 벙커 해치 40×40: [열림][눈] ──
  function bunkerArt(open) {
    return outline(make(40, 40, g => {
      const px = pen(g);
      const disc = (color, cx, cy, rx, ry) => {
        for (let dy = -ry; dy <= ry; dy++) {
          const half = Math.round(rx * Math.sqrt(1 - (dy * dy) / (ry * ry)));
          px(color, cx - half, cy + dy, half * 2 + 1, 1);
        }
      };
      px('#69738e', 2, 10, 36, 26); // 콘크리트 기단
      px('#8793aa', 3, 9, 34, 25);
      px('#aebaca', 3, 9, 34, 2);
      for (let i = 0; i < 40; i++) px('#737f99', 4 + ((rnd(i, 1, 20) * 31) | 0), 12 + ((rnd(i, 2, 20) * 20) | 0), 2, 1);
      for (let x = 2; x < 38; x++) for (let y = 34; y < 37; y++) px(((x + y) >> 2) % 2 ? '#ffd25e' : '#2d3248', x, y); // 경고 띠
      for (let i = 0; i < 8; i++) { px('#4c556f', 4 + i, 14 + (i >> 1)); px('#4c556f', 30 + (i >> 1), 24 + i); }
      disc(PAL.k, 20, 21, 15, 11);
      disc('#4c556f', 20, 21, 14, 10);
      disc('#7a869f', 20, 20, 13, 9);
      disc(PAL.k, 20, 21, 11, 8);
      if (open) {
        disc('#0b0910', 20, 21, 10, 7);
        for (let y = 17; y <= 27; y += 3) px('#ffd25e', 16, y, 9, 1);
        px('#96703f', 16, 15, 1, 13);
        px('#96703f', 24, 15, 1, 13);
        disc(PAL.k, 20, 7, 12, 7);
        disc('#7c4e31', 20, 7, 11, 6);
        disc('#a85a3c', 20, 6, 9, 4);
        disc('#4c556f', 20, 7, 4, 2);
      } else {
        disc('#86432f', 20, 21, 10, 7);
        disc('#a85a3c', 20, 20, 9, 6);
        for (let i = 0; i < 16; i++) px(rnd(i, 3, 21) < 0.5 ? '#ef7d35' : '#5c2d28', 13 + ((rnd(i, 4, 21) * 13) | 0), 16 + ((rnd(i, 5, 21) * 9) | 0), 2, 1);
        for (let a = 0; a < 6.3; a += 0.15) px(PAL.k, Math.round(19.5 + Math.cos(a) * 6), Math.round(19.5 + Math.sin(a) * 4.4), 2, 2);
        px('#bcc6d5', 14, 20, 13, 2);
        px('#bcc6d5', 19, 16, 2, 10);
        px('#dee5ee', 19, 19, 2, 2);
      }
      for (const [x, y] of [[7, 21], [31, 21], [20, 30]]) { px('#dee5ee', x, y, 2, 1); px(PAL.k, x, y + 1, 2, 1); }
      for (let i = 0; i < 30; i++) { // 이끼
        const left = i < 16;
        const x = left ? 3 + ((rnd(i, 6, 22) * 7) | 0) : 29 + ((rnd(i, 7, 22) * 7) | 0);
        const y = left ? 28 + ((rnd(i, 8, 22) * 6) | 0) : 9 + ((rnd(i, 9, 22) * 5) | 0);
        px(rnd(i, 1, 23) < 0.5 ? '#4f8a45' : '#8fbf5a', x, y, 2, 1);
      }
    }));
  }
  const bunker = [obj(bunkerArt(false), 20, 30), obj(bunkerArt(true), 20, 30)];

  // ── 아이콘 16×16 (HUD·카드) ──
  const icons = {
    heart: icon(['..kkkk....kkkk..', '.kqqrrk..krrrrk.', 'kqwwrrrkkrrrrrRk', 'kqwrrrrrrrrrrrRk', 'kqrrrrrrrrrrrrRk', 'kqrrrrrrrrrrrRRk', '.krrrrrrrrrrrRk.', '..krrrrrrrrrRk..', '...krrrrrrrRk...', '....krrrrrRk....', '.....krrrRk.....', '......krRk......', '.......kk.......']),
    hunger: icon(['.......kkkkk....', '.....kkTTTTtk...', '....kTTwTTtttk..', '....kTwTTtttttk.', '....kTTTtttttnk.', '....kTTttttttnk.', '.....kttttttnk..', '....kkktttnnk...', '...kwwkkkkkk....', '..kwwk..........', 'kkwwk...........', 'kwwWk...........', '.kkWk...........', '...k............']),
    drop: icon(['.......kk.......', '......kaak......', '......kaak......', '.....kaaaak.....', '....kaaaaaak....', '....kawaaaak....', '...kawaaaaabk...', '...kawaaaaabk...', '...kaaaaaaabk...', '....kaaaaabk....', '.....kbbbbk.....', '......kkkk......'], { a: '#5fc8e8', b: '#3f7fb0' }),
    temp: icon(['......kkk.......', '.....kwwwk......', '.....kwqwk..yy..', '.....kwqwk......', '.....kwrwk..yy..', '.....kwrwk......', '.....kwrwk..yy..', '.....kwrwk......', '....kwqrrwk.....', '...kwqqrrrwk....', '...kwqrrrrwk....', '...kwrrrrRwk....', '....kwrrRwk.....', '.....kwwwk......', '......kkk.......']),
    wood: icon(['.....kkkkkkk....', '....kTTkTTTtk...', '...kTnnTkttttk..', '...kTnnTknnnnk..', '..kkkTTkkkkkkk..', '.kTTkkkkTTkTTtk.', 'kTnnTktkTnnTtttk', 'kTnnTktkTnnTnnnk', '.kTTkkk.kTTkkkk.']),
    stone: icon(['......kkkk......', '....kkawwak.....', '...kawwaaadk....', '..kawaaaaaddkk..', '..kaaaaakaadadk.', '.kaaaaakaaaaaddk', '.kaaakaaaaadddDk', 'kaaaaaaaaddddDDk', 'kdaaddddddddDDek', '.kDDDDDDDDDDeek.', '..kkkkkkkkkkkk..']),
    grass: icon(['..k...k....k....', '.klk.klk..klk...', '.klgk.klk.kgk.k.', '..klgkklgkklgklk', '..klggklggklggk.', '...klggklgklgk..', '...klGgklgkgGk..', '....kgGgggGgk...', '....kTTTTTTTk...', '....ktttttttk...', '....kgGGgGGGk...', '...kgGk.kGkGGk..', '...kk...k...kk..']),
    iron: icon(['....k...kk......', '...kak.kaak.....', '...kadkkawdk....', '....kaaaaddkk...', '..kkaaDDDadaak..', '.kawaaD..Daddk..', '..kkaaD..Dakk...', '...kaaDDDaddk...', '..kaokaaaddkdk..', '..kook.kddk.k...', '...kk...kk......']),
    berry: icon(['.........kk.....', '.......kklk.....', '......kgglk.....', '......kk.k......', '...kkk.k..kkk...', '..kqrrk..kqrrk..', '.kqwrrrk.kwrrrk.', '.krrrrRk.krrrRk.', '..krRRk.kkRRRk..', '...kkkkqrrkkk...', '......kqwrrk....', '......krrrRk....', '.......kRRk.....', '........kk......']),
    axe: icon(['.......kkk......', '......kaaak.....', '.....kawaaak....', '.....kawaaaakk..', '......kaaadkTk..', '.......kkddTtk..', '.........kTtkk..', '........kTtk....', '.......kTtk.....', '......kTtk......', '.....kTtk.......', '....kTtk........', '...kTtk.........', '...knk..........', '....k...........']),
    roast: icon(['.............kk.', '............kTk.', '.........kkkTk..', '........kyorkk..', '.......kyooOk...', '.....kk.koOOk...', '....kyorkkkk....', '...kyooOk.......', '..k.koOOk.......', '..kTkkkk........', '.kTk............', 'kTk.............', 'kk..............']),
    sun: icon(['.......yy.......', '..y....yy....y..', '...y........y...', '......yyyy......', '....yYYYyyyo....', '...yYYYyyyyyo...', 'yy.yYYyyyyyyo.yy', 'yy.yYyyyyyyyo.yy', '...yyyyyyyyoo...', '...yyyyyyyooo...', '....yyyyyooo....', '......oooo......', '...y........y...', '..y....yy....y..', '.......yy.......']),
    moon: icon(['......kkkk......', '....kkwwwk......', '...kwwwak.......', '..kwwwak........', '..kwwak.........', '.kwwwak.........', '.kwdwak.........', '.kwwwaak........', '.kwwwwaak....kk.', '..kwwdwaakkkkak.', '..kwwwwwaaaaaak.', '...kkwwwwwaaak..', '.....kkkkkkkk...']),
    bandage: icon(['.....kkkkkk.....', '...kkwwwwwwkk...', '..kwwwwwwwwwwk..', '..kwwkkkkkkwwk..', '..kwkWWWWWWkwk..', '..kwwkkkkkkwwk..', '..kwwwwrrwwwwk..', '..kWwwrrrrwwWk..', '..kWWwwrrwwWWk..', '...kkWWWWWWkkwk.', '.....kkkkkkkwwk.', '............kk..']),
    note: icon(['...kkkkkkkkk....', '..kwwwwwwwwwk...', '..kwnnnnnnwwk...', '..kwwwwwwwwwk...', '..kwnnnnnwwwk...', '..kwwwwwwwwwk...', '..kwnnnnnnnwk...', '..kwwwwwwwwwk...', '..kwnnnnwwwwk...', '..kwwwwwwkrrk...', '..kwwwwwkrqrk...', '..kWWWWWkrrrk...', '...kkkkkkkkk....']),
    house: icon(['.......kk.......', '.....kkyykk.....', '...kkyyyyyykk...', '.kkyyyyyyyyyykk.', 'kyykkkkkkkkkkyyk', '.kkTTTTTTTTTTkk.', '..kTyyTkkTyyTk..', '..kTyyTknTyyTk..', '..kTTTTknTTTTk..', '..kkkkkkkkkkkk..']),
    hatch: icon(['.....kkkkkk.....', '...kkaaaaaakk...', '..kaddooooddak..', '.kadooorrooodak.', '.kaorrrkkrrrodk.', '.kaorkkkkkkrodk.', '.kaorrrkkrrrodk.', '.kadooorrooodak.', '..kaddooooddak..', '...kkaaaaaakk...', '.....kkkkkk.....']),
  };

  const metal = tier => ({ a: METAL[tier][0], d: METAL[tier][1], w: '#ffffff' });
  const AXE = ['.......kkk......', '......kaaak.....', '.....kawaaak....', '.....kawaaaakk..', '......kaaadkTk..', '.......kkddTtk..', '.........kTtkk..', '........kTtk....', '.......kTtk.....', '......kTtk......', '.....kTtk.......', '....kTtk........', '...kTtk.........', '...knk..........', '....k...........'];
  const PICK = ['....kkkkkkk.....', '..kkaaaaaaakk...', '.kaawwwwaaaaak..', '.kdk..kkkTtaaak.', '.kk.....kTtkaak.', '........kTtk.kak', '.......kTtk..kdk', '......kTtk....kk', '.....kTtk.......', '....kTtk........', '...kTtk.........', '..kTtk..........', '..knk...........', '...k............'];
  const SPEAR = ['............kkk.', '...........kwaak', '..........kwaak.', '..........kadk..', '.........kyykk..', '........kTtk....', '.......kTtk.....', '......kTtk......', '.....kTtk.......', '....kTtk........', '...kTtk.........', '..kTtk..........', '.kTtk...........', '.kk.............'];
  const SWORD = ['.............kk.', '............kwak', '...........kwadk', '..........kwadk.', '.........kwadk..', '........kwadk...', '..kk...kwadk....', '..kyk.kwadk.....', '...kykwadk......', '....kyadk.......', '....kTyyk.......', '...kTtkkyk......', '..kTtk..kk......', '.kyyk...........', '.kyk............', '..k.............'];
  const ROD = ['..............kk', '.............kTk', '............kTkw', '...........kTk.w', '..........kTk..w', '.........kTk...w', '........kTk....w', '.......kTk.....w', '......kTk......w', '.....kTk......kw', '....kTk.......kk', '...kTk.......kr.', '..kTtk.......kk.', '.kyyk...........', '.kyk............', '..k.............'];
  const BAR = ['................', '.......kkkkkk...', '.....kkwwwwwak..', '....kwwwwwaaak..', '...kaaaaaaadak..', '..kaaaaaaaddk...', '.kkkkkkkkkddk...', '.kaaaaaaakdk....', '.kddddddddk.....', '.kddddddddk.....', '..kkkkkkkk......'];
  for (let tier = 1; tier <= 3; tier++) {
    icons['axe' + tier] = icon(AXE, metal(tier));
    icons['pick' + tier] = icon(PICK, metal(tier));
    icons['sword' + tier] = icon(tier === 1 ? SPEAR : SWORD, metal(tier));
  }
  Object.assign(icons, {
    hammer1: icon(['......kkk.......', '.....kaaak......', '....kawaaak.....', '...kawaaaaak....', '..kwaaaaaaddk...', '...kkaaaaddk....', '.....kkTddk.....', '......kTtkk.....', '.....kTtk.......', '....kTtk........', '...kTtk.........', '..kTtk..........', '..knk...........', '...k............']),
    rod1: icon(ROD),
    rod2: icon(ROD, { T: '#b4bdcf', t: '#69728c', y: '#3fa0d8' }),
    fish: icon(['.........kk.....', '.......kkaakk...', '..kk..kaaaaaak..', '..kak.kawaaaaak.', '..kaakaaaaakaak.', '..kaaaaaaaaaaak.', '..kaakddddddddk.', '..kak.kddddddk..', '..kk...kkddkk...', '.........kk.....'], { a: '#9fd4f0', d: '#4f87b5' }),
    hide: icon(['..kk........kk..', '..kTk..kk..kTk..', '...kTkkTTkkTk...', '....kTTTTTTk....', '...kTTwTTTTtk...', '...kTTTTTTttk...', '...kTTTTTTttk...', '....kTTTTttk....', '...kTtkttktTk...', '..kTk..kk..kTk..', '..kk........kk..']),
    hardwood: icon(['.....kkkkkkk....', '....kTTkTTTtk...', '...kTnnTkttttk..', '...kTnnTknnnnk..', '..kkkTTkkkkkkk..', '.kTTkkkkTTkTTtk.', 'kTnnTktkTnnTtttk', 'kTnnTktkTnnTnnnk', '.kTTkkk.kTTkkkk.'], { T: '#c46a48', t: '#8f432f', n: '#5c2a22' }),
    rope: icon(['......kkkk......', '....kkTTTTkk....', '...kTTkkkkTTk...', '..kTTk.kk.kTtk..', '..kTk.kTTk.kTk..', '..kTk.kTtk.kTk..', '..kTTk.kk.kTtk..', '...kTTkkkkTtk...', '....kkTTTTtk....', '......kkkkTtk...', '..........kTtk..', '...........kk...']),
    ingot: icon(BAR),
    steel: icon(BAR, { a: '#8fd2ee', d: '#3f7fb0', w: '#e8fbff' }),
    page: icon(['...kkkkkkkkk....', '..kbbbbbbbbbk...', '..kbwwwwbbbbk...', '..kbwbbwbwwbk...', '..kbwbbwbbbbk...', '..kbwwwwbwbbk...', '..kbbbbbbwbbk...', '..kbwwwwwwbbk...', '..kbbbbbbbbbk...', '..kBBBBBBBBBk...', '...kkkkkkkkk....']),
    grilled: icon(['.............kk.', '............kTk.', '.........kkkTk..', '......kkkyykk...', '....kkyyoooOk...', '..kkyyooooOOk...', '.kyyoooooOOk....', '.kkooOOOOOk.....', '...kkkkOkk......', '...kTkkk........', '..kTk...........', '.kTk............', '.kk.............']),
    stew: icon(['.....w...w......', '......w...w.....', '.....w...w......', '................', '..kkkkkkkkkkkk..', '.koooyooOooooOk.', '.kddddddddddddk.', '..kaaaaaaaaddk..', '..kaaaaaaaaddk..', '...kaaaaaaddk...', '....kkkkkkkk....']),
    bag: icon(['......kkkk......', '.....kNkkNk.....', '....kkkkkkkk....', '...kTTTTTTTtk...', '..kTTTTTTTTttk..', '..kTkkkkkkkkTk..', '..kTktttyttkTk..', '..kTktttyttkTk..', '..kTkkkkkkkkTk..', '..kttttttttttk..', '...kkkkkkkkkk...']),
  });
  icons.cooked = icons.roast;

  // ── 바닥: 지도 전체를 한 장으로 미리 그린다 ──
  function terrain(s, snowy) {
    const SIZE = RE.SIZE;
    const GRASS = snowy ? ['#b2c5d8', '#c2d3e2', '#d2e0eb', '#e2ecf4'] : ['#2f5b3d', '#376942', '#407646', '#4c8549'];
    const DIRT = snowy ? ['#8c8d99', '#a2a3ae'] : ['#66503b', '#796045'];
    const sites = [s.cabin, s.bunker].map(r => ({ x: r.x + r.w / 2, y: r.y + r.h * 0.7, r: r.w * 0.85 }));
    const M = RE.MAP, T = RE.TILE;
    const RIVER = snowy ? ['#7fa9c6', '#93bcd5', '#aacee2', '#e6f4fb'] : ['#1f4766', '#2a5f80', '#397d94', '#a4d8da'];
    const SAND = snowy ? ['#c3cfda', '#d5dee7'] : ['#8d7c55', '#ab9a6c'];
    const tileAt = (x, y) => s.water[((y / T) | 0) * M + ((x / T) | 0)];
    const at = (tx, ty) => (s.water[Math.max(0, Math.min(M - 1, ty)) * M + Math.max(0, Math.min(M - 1, tx))] ? 1 : 0);
    const cover = (x, y) => { // 타일 경계를 부드럽게 만든 물의 비율
      const gx = (x + 0.5) / T - 0.5, gy = (y + 0.5) / T - 0.5, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
      return (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
    };
    const ground = paint(SIZE, SIZE, (x, y) => {
      const wob = noise(x, y, 11, 2), b = bayer(x, y) - 0.5;
      const wet = cover(x, y) + (noise(x, y, 6, 81) - 0.5) * 0.28;
      if (wet > 0.5) {
        // 경계를 흔들어 네모난 여울이 되지 않게
        if (tileAt(x + Math.round((noise(x, y, 7, 85) - 0.5) * 22), y) === RE.FORD) { // 여울: 얕은 물과 디딤돌
          const pebble = noise(x, y, 4, 83);
          return pebble > 0.7 ? (noise(x, y - 1, 4, 83) > 0.66 ? '#8793aa' : '#c6d0dc') : RIVER[pebble < 0.3 ? 1 : 2];
        }
        const deep = wet + (noise(x, y, 18, 82) - 0.5) * 0.3 + b * 0.06;
        return deep > 0.9 ? RIVER[0] : deep > 0.72 ? RIVER[1] : deep > 0.57 ? RIVER[2] : RIVER[3];
      }
      if (wet > 0.3) return SAND[noise(x, y, 4, 84) + b * 0.4 > 0.5 ? 1 : 0];
      let bare = noise(x, y, 56, 7) * 0.74 + noise(x, y, 13, 8) * 0.26; // 흙 드러난 곳
      for (const c of sites) {
        const dx = x - c.x, dy = (y - c.y) * 1.25, d2 = dx * dx + dy * dy;
        if (d2 < c.r * c.r * 2.2) bare = Math.max(bare, 1.28 - (Math.sqrt(d2) / c.r) * 0.5 + (wob - 0.5) * 0.3);
      }
      if (bare + b * 0.07 > 0.7) return DIRT[noise(x, y, 5, 9) + b * 0.35 > 0.5 ? 1 : 0];
      const t = noise(x, y, 44, 1) * 0.6 + wob * 0.4 + b * 0.09;
      const i = t < 0.38 ? 0 : t < 0.52 ? 1 : t < 0.66 ? 2 : 3;
      return GRASS[rnd(x, y, 3) < 0.03 ? Math.min(3, i + 1) : i];
    });

    const px = pen(ground.getContext('2d'));
    const FLOWERS = ['#f3edda', '#ffd25e', '#e88bb4', '#8fb8ff'];
    for (let n = 0; n < 5600; n++) {
      const x = (rnd(n, 1, 50) * (SIZE - 8)) | 0, y = (rnd(n, 2, 50) * (SIZE - 8)) | 0, kind = rnd(n, 3, 50);
      if (cover(x + 3, y) > 0.2) continue;
      if (kind < 0.56) { // 풀포기
        const hi = snowy ? '#9fb2a8' : '#69a352', lo = snowy ? '#7d938f' : '#27502f';
        px(lo, x, y - 2, 1, 3); px(hi, x + 2, y - 4, 1, 5); px(lo, x + 4, y - 2, 1, 3); px(hi, x + 5, y - 3); px(lo, x, y + 1, 5, 1);
      } else if (kind < 0.69) { // 자갈
        px(snowy ? '#69738e' : '#2a4030', x, y + 2, 4, 1); px('#8793aa', x, y, 4, 2); px('#c6d0dc', x, y, 2, 1);
      } else if (snowy) {
        if (kind > 0.88) px('#ffffff', x, y, 3, 1);
      } else if (kind < 0.83) { // 들꽃
        const c = FLOWERS[(rnd(n, 4, 50) * 4) | 0];
        px('#2b5c36', x + 1, y + 2, 1, 2); px(c, x, y + 1, 3, 1); px(c, x + 1, y, 1, 3); px('#ef7d35', x + 1, y + 1);
      } else if (kind < 0.855) { // 버섯
        px('#bb3f4c', x, y, 5, 2); px('#bb3f4c', x + 1, y - 1, 3, 1); px('#f3edda', x + 1, y); px('#f3edda', x + 3, y + 1); px('#f3edda', x + 2, y + 2, 1, 2);
      } else { // 낙엽·잔가지
        px(kind < 0.93 ? '#a8753a' : '#6e4a31', x, y, 3, 1); px('#c8923f', x + 1, y + 1, 2, 1);
      }
    }
    // 거점 둘레의 폐허 흔적 (밟고 지나가는 바닥 장식)
    sites.forEach((c, k) => {
      for (let n = 0; n < 16; n++) {
        const a = rnd(n, k, 70) * Math.PI * 2, d = c.r * (0.7 + rnd(n, k, 71) * 0.6);
        const x = Math.round(c.x + Math.cos(a) * d), y = Math.round(c.y + Math.sin(a) * d * 0.7);
        if (n % 2) { px('#4a382c', x, y + 2, 9, 1); px('#8a6a52', x, y, 9, 2); px('#b08a68', x, y, 9, 1); }
        else { px('#3c3a40', x, y + 3, 5, 1); px('#7a869f', x, y, 5, 3); px('#bcc6d5', x, y, 3, 1); }
      }
    });
    return ground;
  }

  // ── 안개 무늬 (지도 크기, 한 번만 생성) ──
  let fogData = null;
  function fogImage() {
    if (!fogData) {
      const FOG = ['#0e1122', '#13182d', '#1a2039', '#232c49'];
      fogData = paint(RE.SIZE, RE.SIZE, (x, y) => {
        const t = noise(x, y, 50, 31) * 0.62 + noise(x, y, 16, 32) * 0.38 + (bayer(x, y) - 0.5) * 0.14;
        return FOG[t < 0.4 ? 0 : t < 0.55 ? 1 : t < 0.7 ? 2 : 3];
      }).getContext('2d').getImageData(0, 0, RE.SIZE, RE.SIZE);
    }
    return fogData;
  }

  return {
    ...icons,
    rnd, noise, bayer, terrain, fogImage, OUTFITS: WEAR, trees, stumps, rocks, rubble, bushes, debris, cellar, player, swing, wolf, wolfEye, fire, cabin, cabinSnow, bunker,
    kit: { PAL, make, pen, paint, outline, spr, obj, rnd, noise, tone, boulder, leaves, trunk, STONE, FROST },
  };
})();

'use strict';
// 아이콘·발견 카드·안개 무늬. 세상 그림은 world.js, 사람은 art.js (외부 에셋 없음)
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
  const spr = (rows, width = 16, over = {}) => make(width, rows.length, g => {
    const px = pen(g);
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      const color = over[ch] || PAL[ch];
      if (color) px(color, x, y);
    }));
  });
  const icon = (rows, over) => make(16, 16, g => g.drawImage(spr(rows, 16, over), 0, (16 - rows.length) >> 1));

  const METAL = [null, ['#b4bdcf', '#69728c'], ['#eef4ff', '#8793aa'], ['#c8f4ff', '#3fa0d8']];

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

  // ── 안개 무늬 ──
  const FOG = ['#0e1122', '#13182d', '#1a2039', '#232c49'].map(rgb);
  const fogColor = (x, y) => {
    const t = noise(x, y, 50, 31) * 0.62 + noise(x, y, 16, 32) * 0.38 + (bayer(x, y) - 0.5) * 0.14;
    return FOG[t < 0.4 ? 0 : t < 0.55 ? 1 : t < 0.7 ? 2 : 3];
  };

  // ── 발견 카드에 쓰는 덩어리 ──
  const art = (w, h, draw) => outline(make(w, h, g => draw(pen(g), g)));
  const block = (px, x, y, w, h, [hi, mid, lo]) => { // 윗면이 밝은 덩어리
    px(mid, x, y, w, h);
    px(hi, x, y, w, 1);
    px(lo, x, y + h - 1, w, 1);
  };
  const WOOD = ['#d9ac72', '#9d6641', '#63402c'], WOOD2 = ['#b98a56', '#7c4e31', '#4a2e25'];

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

  return {
    ...icons, treasure, trap, rnd, noise, bayer, fogColor,
    OUTFITS: [{ name: '남색 점퍼' }, { name: '갈색 재킷' }, { name: '회색 점퍼' }, { name: '코랄 코트' }, { name: '크림 니트' }, { name: '민트 점퍼' }], // HD.LOOKS 와 같은 차례
  };
})();

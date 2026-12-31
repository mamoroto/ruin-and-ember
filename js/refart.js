'use strict';
// 레퍼런스 화풍 그림(assets/ref, 출처는 README.txt)을 코드 그림 위에 덮어쓴 뒤 main.js 를 켠다.
// 아직 안 만든 것(건물·도구 아이콘)은 코드 그림이 남는다. 못 불러오면 전부 코드 그림.
(() => {
  const DIR = 'assets/ref/';
  const V = document.currentScript?.src.split('?')[1] || ''; // index.html 의 판 번호: 옛 그림·코드가 섞이지 않게
  const load = name => new Promise((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => no(new Error(name));
    i.src = `${DIR}${name}.png?${V}`;
  });
  const make = (w, h, draw) => {
    const c = HD.make(w, h), g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingEnabled = false;
    draw(g);
    return c;
  };
  // 점마다 색을 바꾼다. fn(r, g, b, x, y) 가 [r, g, b] 를 돌려주면 덮는다
  const repaint = (src, fn) => make(src.width, src.height, g => {
    g.drawImage(src, 0, 0);
    const d = g.getImageData(0, 0, src.width, src.height), p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      if (!p[i + 3]) continue;
      const to = fn(p[i], p[i + 1], p[i + 2], (i / 4) % src.width, ((i / 4) / src.width) | 0);
      if (to) p.set(to, i);
    }
    g.putImageData(d, 0, 0);
  });
  const hsv = (r, g, b) => {
    const max = Math.max(r, g, b), c = max - Math.min(r, g, b);
    const h = !c ? 0 : max === r ? ((g - b) / c + 6) % 6 : max === g ? (b - r) / c + 2 : (r - g) / c + 4;
    return [h * 60, max ? c / max : 0];
  };
  // 외곽선 통일: 테가 옅은 그림은 바깥 한 점을 진하게, 그 안쪽 점은 반쯤 눌러 나무·바위와 같은 선을 낸다.
  // 크기와 기준점은 그대로다. 가는 가지처럼 안쪽이 없는 점은 색이 남게 덜 누른다.
  const INK = [20, 12, 6];
  function inked(src) {
    const W = src.width, H = src.height, d = src.getContext('2d').getImageData(0, 0, W, H).data;
    const open = (x, y) => x < 0 || y < 0 || x >= W || y >= H || d[(y * W + x) * 4 + 3] < 128;
    const rim = (x, y) => !open(x, y) && (open(x - 1, y) || open(x + 1, y) || open(x, y - 1) || open(x, y + 1));
    const inner = (x, y) => !open(x, y) && !rim(x, y);
    let edge = 0, dark = 0;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (!rim(x, y)) continue;
        const i = (y * W + x) * 4;
        edge++;
        if (lumaOf(d[i], d[i + 1], d[i + 2]) < 60) dark++;
      }
    }
    if (dark >= edge * 0.95) return src; // 이미 진한 테가 있다
    return repaint(src, (r, g, b, x, y) => {
      if (open(x, y)) return null;
      const k = rim(x, y) ? (inner(x - 1, y) || inner(x + 1, y) || inner(x, y - 1) || inner(x, y + 1) ? 0.85 : 0.45)
        : rim(x - 1, y) || rim(x + 1, y) || rim(x, y - 1) || rim(x, y + 1) ? 0.4 : 0;
      return k ? [...[r, g, b].map((v, i) => Math.round(v * (1 - k) + INK[i] * k)), 255] : null;
    });
  }
  // 고목(단단한 목재): 같은 결의 나무에 단풍 든 잎 + 두 배 굵은 옹이 줄기. 멀리서도 한눈에 갈린다
  const AUTUMN = [[52, [96, 36, 30]], [82, [150, 58, 30]], [118, [204, 100, 32]], [999, [244, 164, 50]]];
  function elder(src) {
    const W = src.width, H = src.height;
    const leafy = (r, g, b) => { const [h, s] = hsv(r, g, b); return h >= 40 && h <= 175 && s > 0.2; };
    const bark = y => y > H * 0.6;
    const crown = repaint(src, (r, g, b, x, y) => (leafy(r, g, b) ? [...AUTUMN.find(([to]) => lumaOf(r, g, b) < to)[1], 255] : bark(y) ? [0, 0, 0, 0] : null));
    const trunk = repaint(src, (r, g, b, x, y) => (leafy(r, g, b) || !bark(y) || Math.abs(x - W / 2) > W * (y < H * 0.82 ? 0.16 : 0.34) ? [0, 0, 0, 0] : null));
    return make(136, 166, g => {
      const dot = (color, x, y, w, h) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
      const tw = Math.round(W * 1.9), th = Math.round(H * 0.4 * 1.45);
      g.drawImage(trunk, 0, H * 0.6, W, H * 0.4, 68 - tw / 2, 166 - th, tw, th);
      // 옹이구멍과 이끼
      for (const [x, y, w] of [[64, 122, 8], [60, 126, 16], [58, 130, 20], [58, 134, 20], [60, 138, 16], [64, 142, 8]]) dot('#2a1614', x, y, w, 4);
      for (const [x, y] of [[50, 150], [54, 154], [82, 146], [84, 150], [44, 160], [90, 158]]) { dot('#5f7f2c', x, y, 6, 4); dot('#88a83c', x, y, 4, 2); }
      g.drawImage(crown, 0, 0, W, H, 0, 0, 136, 156);
      for (const [x, y, c] of [[20, 156, '#cc6420'], [34, 162, '#f4a432'], [100, 160, '#963a1e'], [114, 154, '#cc6420'], [76, 163, '#f4a432']]) { dot(c, x, y, 6, 3); dot(c, x + 2, y - 2, 3, 2); } // 낙엽
    });
  }
  const shade = (color, luma, mid = 100) => color.map(v => Math.min(255, Math.round((v * luma) / mid)));
  const lumaOf = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b;

  // ── 사람 ──
  // 4장의 시트에 없는 두 모습은 3번(포니테일)의 자주색 옷을 갈아입힌다
  const LOOKS = [[0], [1], [2], [3], [3, [222, 206, 166]], [3, [112, 186, 150]]];
  const WEARS = { coat: [72, 92, 140], armor: [142, 152, 170], raincoat: [232, 190, 52], overalls: [72, 118, 180] };
  const wine = (r, g, b) => { const [h, s] = hsv(r, g, b); return (h >= 335 || h <= 9) && s > 0.45; };
  const cloth = (r, g, b) => { // 살갗·가죽·외곽선이 아닌 옷감. 크림색 셔츠는 옷감
    const [h, s] = hsv(r, g, b), luma = lumaOf(r, g, b);
    const leather = h >= 8 && h <= 45 && s > 0.24, cream = luma > 170 && h >= 30 && h <= 50 && s < 0.45;
    return luma > 45 && (!leather || cream);
  };
  // 장면 16개의 [머리 가운데 x, y, 허리 y]. 시트 4장이 같은 자세라 표 하나를 같이 쓴다.
  // 갈아입는 것은 상체뿐: 머리(머리카락·모자)와 바지(가죽색과 섞여 얼룩이 진다)는 그대로 둔다
  const BODY = [...Array(8).fill([56, 40, 72]), [62, 47, 76], [65, 45, 76], [49, 44, 74], [64, 48, 76], [59, 39, 70], [54, 39, 70], [63, 63, 84], [33, 73, 112]];
  const kept = (x, y) => {
    const i = ((y / 112) | 0) * 4 + ((x / 112) | 0), [hx, hy, waist] = BODY[i], cx = x % 112, cy = y % 112;
    return cy > waist || (i === 15 && cx > 62) || ((cx - hx) / 17) ** 2 + ((cy - hy) / 14) ** 2 < 1;
  };
  // 손 자리(발 기준)와 도구를 돌리는 각도(도). 도구 아이콘은 오른쪽 위를 향해 그려져 있다
  const HANDS = {
    front: { idle: [13, -27, 0], raise: [6, -71, -70], strike: [20, -28, 88], crouch: [14, -6, 95] },
    back: { idle: [13, -28, 0], raise: [-7, -74, -55], strike: [19, -24, 70], crouch: [14, -8, 90] },
  };
  let sheets;
  const dressed = new Map(), dolls = new Map();
  function sheet(look, wear) {
    const key = `${look} ${wear}`;
    let c = dressed.get(key);
    if (!c) {
      const [n, color] = LOOKS[look] || LOOKS[0], worn = WEARS[wear];
      c = sheets[n];
      if (color || worn) c = repaint(c, (r, g, b, x, y) => {
        if (kept(x, y)) return null;
        if (color && wine(r, g, b)) return shade(worn || color, lumaOf(r, g, b), 90);
        return worn && cloth(r, g, b) && shade(worn, lumaOf(r, g, b));
      });
      dressed.set(key, c);
    }
    return c;
  }
  const cell = (src, i) => make(112, 112, g => g.drawImage(src, -(i % 4) * 112, -((i / 4) | 0) * 112));
  const KNEE = 88; // 무릎 줄 (칸 안 자리)
  const split = img => { // 두 다리 사이: 신발 높이에서 점이 가장 적은 세로줄
    const d = img.getContext('2d').getImageData(0, 0, 112, 112).data;
    const count = x => { let n = 0; for (let y = KNEE + 4; y < 112; y++) if (d[(y * 112 + x) * 4 + 3]) n++; return n; };
    let best = 56;
    for (let x = 48; x <= 64; x++) if (count(x) < count(best) || (count(x) === count(best) && Math.abs(x - 56) < Math.abs(best - 56))) best = x;
    return best;
  };
  const lifted = (img, left) => make(112, 112, g => {
    const at = split(img), x = left ? 0 : at, w = left ? at : 112 - at;
    g.drawImage(img, 0, 0);
    g.clearRect(x, KNEE, w, 112 - KNEE);
    g.drawImage(img, x, KNEE, w, 112 - KNEE, x, KNEE - 4, w, 112 - KNEE);
  });
  const swapped = img => {
    const at = split(img);
    return repaint(img, (r, g, b, x, y) => (y > 80 && lumaOf(r, g, b) > 30 ? shade([r, g, b], x < at ? 128 : 74) : null));
  };

  // 시트의 치켜들기 장면은 두 팔을 만세처럼 벌린 자세다.
  // 목 위는 팔이 없는 서 있는 장면의 머리를 얹고, 머리 위에서 두 손을 모아 쥔 팔을 새로 그린다
  const TONES = [ // 시트마다 등진 치켜들기 칸에서 소매·살갗·장갑 색을 뽑는 자리
    [[33, 52], [32, 43], [36, 36]], [[33, 47], [31, 36], [33, 31]], [[34, 50], [37, 38], [37, 36]], [[39, 48], [36, 42], [34, 36]],
  ];
  function limb(g, parts) { // 외곽선을 먼저 다 깔고 속을 채운다. 점 단위라 도트 그림과 결이 같다
    for (const edge of [1.3, 0]) {
      for (const [[ax, ay], [bx, by], r, [cr, cg, cb]] of parts) {
        const dx = bx - ax, dy = by - ay, span = dx * dx + dy * dy || 1, grow = r + edge;
        for (let y = Math.floor(Math.min(ay, by) - grow); y <= Math.max(ay, by) + grow; y++) {
          for (let x = Math.floor(Math.min(ax, bx) - grow); x <= Math.max(ax, bx) + grow; x++) {
            const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / span)), ox = x - ax - dx * t, oy = y - ay - dy * t;
            if (Math.hypot(ox, oy) > grow) continue;
            const light = ox + oy < -r * 0.5 ? 1.18 : ox + oy > r * 0.5 ? 0.76 : 1; // 왼쪽 위에서 비추는 빛
            g.fillStyle = edge ? '#1d1012' : `rgb(${Math.min(255, cr * light) | 0},${Math.min(255, cg * light) | 0},${Math.min(255, cb * light) | 0})`;
            g.fillRect(x, y, 1, 1);
          }
        }
      }
    }
  }
  function gather(src, n, back) {
    const i = back ? 10 : 8, rest = back ? 4 : 0, [hx, hy] = BODY[i], [ix, iy] = BODY[rest], cut = hy + 15;
    const tone = cell(src, 10).getContext('2d');
    const [sleeve, skin, glove] = TONES[n].map(([x, y]) => [...tone.getImageData(x, y, 1, 1).data]);
    const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const arms = g => {
      for (const side of [-1, 1]) {
        const shoulder = [hx + side * 11, hy + 15], elbow = [hx + side * 17, hy + 1], hand = [hx + side * 4, hy - 16], wrist = mix(elbow, hand, 0.55);
        limb(g, [[shoulder, elbow, 4.4, sleeve], [elbow, wrist, 3.8, sleeve], [wrist, hand, 3, skin], [hand, hand, 4.2, glove]]);
      }
    };
    const body = cell(src, i), head = cell(src, rest);
    const torso = make(112, 112, t => {
      t.drawImage(body, 0, cut, 112, 112 - cut, 0, cut, 112, 112 - cut);
      t.drawImage(body, hx - 9, hy, 18, cut - hy, hx - 9, hy, 18, cut - hy); // 목과 가슴 (벌린 팔은 이 너비 밖)
      const d = t.getImageData(0, cut - 1, 112, 2).data; // 잘린 윗변에 외곽선을 둘러 그림처럼 닫는다
      t.fillStyle = '#1d1012';
      for (let x = 0; x < 112; x++) if (!d[x * 4 + 3] && d[(112 + x) * 4 + 3]) t.fillRect(x, cut - 1, 1, 1);
    });
    return make(112, 112, g => {
      if (!back) arms(g); // 앞에서 보면 두 팔이 머리 뒤로 넘어간다
      g.drawImage(torso, 0, 0);
      for (let y = -17; y <= 17; y++) { // 머리는 타원으로 오려 얹는다: 직선으로 자르면 자국이 남는다
        const half = Math.round(18 * Math.sqrt(1 - (y / 17.5) ** 2));
        g.drawImage(head, ix - half, iy + y, half * 2, 1, hx - half, hy + y, half * 2, 1);
      }
      if (back) arms(g);
    });
  }

  // 도구를 쥔 손에 아이콘의 자루 끝(10, 38)을 맞춘다
  function grip(g, icon, x, y, deg, size) {
    g.save();
    g.translate(x, y);
    g.rotate((deg * Math.PI) / 180);
    g.drawImage(icon, -size * 0.21, -size * 0.79, size, size);
    g.restore();
  }
  function side(look, wear, back, held) {
    const src = sheet(look, wear), at = back ? 4 : 0, hands = HANDS[back ? 'back' : 'front'];
    const W = held ? 96 : 64; // 든 도구가 64폭 밖으로 나간다
    const step = img => make(W, 84, g => {
      g.drawImage(img, W / 2 - 56, -22); // 칸의 발(56,102) → 틀의 (W/2,80). 더 올리면 뒷머리가 잘린다
      if (held) held(g, W / 2 + hands.idle[0], 80 + hands.idle[1], hands.idle[2]);
    });
    const still = step(cell(src, at)), feet = cell(src, at), stride = cell(src, at + 1);
    const walk = [step(stride), step(lifted(feet, true)), step(swapped(stride)), step(lifted(feet, false))];
    const pose = (i, ay = 102) => ({ img: cell(src, i), ax: 56, ay });
    const raise = { img: gather(src, (LOOKS[look] || LOOKS[0])[0], back), ax: 56, ay: 102 };
    const poses = { idle: pose(at), raise, strike: pose(back ? 11 : 9), crouch: pose(14) };
    return {
      walk, idle: [still, still], blink: still, work: still, bare: still,
      sit: pose(back ? 13 : 12, 72), lie: pose(15), wrap: pose(14),
      // 일하는 동작: busy.u 는 0 에서 맞고, 다시 들어 올렸다가 내려친다
      act(busy) {
        const k = busy.name === 'shoot' ? 'strike' : Pose.scene(busy.name, busy.u); // 쏠 때는 팔을 앞으로 뻗는다
        const [x, y, deg] = hands[k];
        return { ...poses[k], hand: [x, y], turn: (deg * Math.PI) / 180, behind: back };
      },
    };
  }
  function doll(look, wear = '', bag = 0, tool = '', tier = 0) {
    const key = `${look} ${wear} ${tool} ${tier}`;
    let d = dolls.get(key);
    if (!d) {
      const icon = tool && (ART[tool + (tier || 1)] || ART[tool + 1]);
      const held = tool === 'bow' ? (g, x, y) => ART.holdBow(g, tier, x, y) : icon && ((g, x, y, deg) => grip(g, icon, x, y, deg, 30));
      dolls.set(key, d = { front: side(look, wear, false, held), back: side(look, wear, true, held) });
    }
    return d;
  }

  // ── 자연물 ──
  const snowy = src => {
    const solid = src.getContext('2d').getImageData(0, 0, src.width, src.height).data;
    const open = (x, y) => y < 0 || !solid[(y * src.width + x) * 4 + 3];
    return repaint(src, (r, g, b, x, y) => {
      const luma = lumaOf(r, g, b);
      if (luma < 45) return null;
      if (open(x, y - 4) || (y < src.height * 0.55 && luma > 105 && HD.rnd(x >> 1, y >> 1, 7) < 0.55)) return shade([226, 236, 250], Math.max(150, luma), 160);
      return null;
    });
  };
  const red = (r, g, b) => r > 110 && r > g * 1.8 && r > b * 1.5;
  const berries = (src, color) => repaint(src, (r, g, b) => red(r, g, b) && shade(color, r, 190));

  async function swap() {
    // 큰 그림은 한꺼번에 받기 시작한다 (차례로 기다리면 통신 왕복만큼 첫 화면이 늦는다)
    const looks = Promise.all([0, 1, 2, 3].map(n => load('look' + n))), big = Promise.all(['turf', 'soil', 'items', 'chests', 'rain'].map(load));
    const meta = await (await fetch(DIR + 'meta.json')).json();
    sheets = (await looks).map(i => make(i.width, i.height, g => g.drawImage(i, 0, 0)));
    const prop = {};
    await Promise.all(Object.keys(meta).map(async name => {
      const i = await load(name), m = meta[name];
      prop[name] = { img: inked(make(m.w, m.h, g => g.drawImage(i, 0, 0))), ax: m.ax, ay: m.ay };
    }));
    const [turf, soil, items, chests, rain] = await big;
    ART.rain = rain; // 빗줄기 40x90 여섯(y 0), 튀는 물 40x30 넷(y 90), 물결 44x22 넷(y 120)
    // 등급 상자: 152px 칸에 4등급 × 3줄(닫힘·열림·보상 창), 칸 아래에 붙여 그려 두었다
    const CELL = 152, part = (t, row, w, h) => make(w, h, g => g.drawImage(chests, t * CELL + ((CELL - w) >> 1), row * CELL + CELL - h, w, h, 0, 0, w, h));
    const stand = img => ({ img, ax: img.width >> 1, ay: img.height - Math.round(img.width * 0.24) }); // 바닥 가운데
    ART.coffers = Object.fromEntries([['wood', 36, 34, 38, 45, 100], ['iron', 45, 43, 48, 54, 118], ['gold', 56, 55, 60, 65, 134], ['relic', 68, 65, 69, 75, 150]]
      .map(([tier, w, h, ow, oh, big], t) => [tier, { closed: stand(part(t, 0, w, h)), open: stand(part(t, 1, ow, oh)), big: part(t, 2, big, big) }]));
    // 아이템·도구 그림: 96px 칸, 한 줄에 10개, 목록 순서대로. 아이템은 칸 가운데 48, treasure·note(보상 창 그림)는 칸 전체
    const ITEM_ART = [
      'wood stone grass iron hardwood dirt rope ingot steel hide page bandage wire board cell tire gas motor battery chain bar frame circuit htorch arrow farrow parrow bullet treasure note bag1 bag2 bag3 kit flash1 drill1',
      'berry grape ember fish mushroom meat cooked grilled bbq jerky stew soup juice hotpot coat1 armor1 raincoat1 overalls1 saw1 hammer1 rod1 rod2 bike1 moto1 truck1',
      'axe1 axe2 axe3 pick1 pick2 pick3 sword1 sword2 sword3 dagger1 dagger2 twin1 twin2 long1 long2 spear1 spear2 mace1 mace2 bow1 bow2 gun1 hoe1 shovel1 shovel2',
    ].join(' ').split(' ');
    ITEM_ART.forEach((k, i) => {
      const s = k === 'treasure' || k === 'note' ? 96 : 48, pad = (96 - s) / 2;
      ART[k] = make(s, s, g => g.drawImage(items, (i % 10) * 96 + pad, ((i / 10) | 0) * 96 + pad, s, s, 0, 0, s, s));
    });

    ART.doll = doll;
    ART.sheetOf = look => (LOOKS[look] || LOOKS[0])[0]; // 그림 시트 번호 (3 = 포니테일)
    ART.player = LOOKS.map((_, i) => doll(i));
    ART.faces = ART.backFaces = ART.player.map(p => make(40, 40, g => g.drawImage(p.front.idle[0], 14, 0, 36, 36, 2, 2, 36, 36)));

    const both = o => [o, { ...o, img: snowy(o.img) }]; // [평소, 눈 덮임]
    const grown = (o, w, h) => ({ img: make(w, h, g => g.drawImage(o.img, 0, 0, w, h)), ax: Math.round((o.ax * w) / o.img.width), ay: Math.round((o.ay * h) / o.img.height) });
    const tree = both(prop.tree), pine = both(prop.pine);
    ART.trees = [tree, pine, prop.oak ? both(prop.oak) : tree, prop.fir ? both(prop.fir) : pine];
    if (prop.logs) ART.logs = both(prop.logs);
    ART.ruins = Object.fromEntries(Object.keys(RE.RUINS).filter(k => prop[k]).map(k => [k, both(prop[k])])); // 폐허·절벽 [평소, 눈]
    ART.oldtree = both({ img: elder(prop.tree.img), ax: Math.round((prop.tree.ax * 136) / prop.tree.img.width), ay: Math.round((prop.tree.ay * 166) / prop.tree.img.height) });
    ART.stones = {};
    ART.ore = both(prop.ore);

    ART.rocks = [prop.rock, prop.boulder, prop.rocktall, prop.rockflat, prop.rockmoss].filter(Boolean).map(both);

    // 동굴 바위벽: 들판 바위를 어둡게 물들여 모양 셋으로 (0 앞줄과 기둥, 1 옆, 2 뒷줄)
    const dim = o => ({ ...o, img: make(o.img.width, o.img.height, g => {
      g.drawImage(o.img, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = 'rgba(52,34,92,.3)';
      g.fillRect(0, 0, o.img.width, o.img.height);
    }) });
    const bigger = (o, k) => grown(o, Math.round(o.img.width * k), Math.round(o.img.height * k));
    ART.caveWall = [dim(prop.rockmoss || prop.rock), dim(bigger(prop.boulder || prop.rock, 1.2)), dim(bigger(prop.rocktall || prop.rock, 1.15))];

    // 던전: 계단, 수정, 석순, 깨진 항아리 더미
    if (prop.stairpit && prop.stairgrate) ART.stairDown = [prop.stairgrate, prop.stairpit]; // [닫힘, 열림]
    if (prop.stairup) ART.stairUp = prop.stairup;
    const twin = o => { // 같은 그림을 좌우로 뒤집고 조금 작게
      const w = Math.round(o.img.width * 0.8), h = Math.round(o.img.height * 0.8);
      return { ax: w - Math.round(o.ax * 0.8), ay: Math.round(o.ay * 0.8), img: make(w, h, g => {
        g.translate(w, 0);
        g.scale(-1, 1);
        g.drawImage(o.img, 0, 0, w, h);
      }) };
    };
    if (prop.crystal) ART.crystals = [prop.crystal, twin(prop.crystal)];
    if (prop.stalag) ART.stalagmites = [prop.stalag, twin(prop.stalag)];
    if (prop.rubble) ART.bones = prop.rubble;

    for (const c of Object.values(ART.coffers)) {
      const o = c.open;
      c.spent = { ...o, img: make(o.img.width, o.img.height, g => { g.filter = 'grayscale(.85) brightness(.55)'; g.drawImage(o.img, 0, 0); }) };
    }
    // 정체 모를 상자: 흙에 묻힘, 뿌리에 감김, 웅덩이에 잠김, 잔해에 깔림
    ART.debris = [0, 1, 2, 3].map(i => prop['debris' + i]).filter(Boolean).map(both);
    if (prop.chute) { ART.chute = prop.chute; ART.folded = prop.folded; } // 보급 낙하산: 펼친 것, 내려앉은 것
    if (prop.branch) ART.branch = both(prop.branch);
    if (prop.rockflat) ART.pebble = both(grown(prop.rockflat, 30, 22));
    if (prop.catsit) { // 고양이는 한 장이라 걸을 때는 폴짝
      const hop = { img: prop.catsit.img, ax: prop.catsit.ax, ay: prop.catsit.ay + 2 };
      ART.cat = { sit: prop.catsit.img, walk: [prop.catsit.img, make(hop.img.width, hop.img.height, g => g.drawImage(hop.img, 0, -2))], ax: prop.catsit.ax, ay: prop.catsit.ay };
    }
    if (prop.snare) { // 덫: 벌어진 것, 닫힌 것(뒤쪽 턱을 세워 두 겹)
      const o = prop.snare, w = o.img.width, half = Math.round(o.img.height * 0.4);
      ART.snare = [o, { ax: o.ax, ay: half - 2, img: make(w, half, g => {
        g.drawImage(o.img, 0, 0, w, half, 3, 0, w, half);
        g.drawImage(o.img, 0, 0, w, half, 0, 0, w, half);
      }) }];
    }
    if (prop.trap) ART.trap = make(100, 100, g => g.drawImage(prop.trap.img, (100 - prop.trap.img.width) >> 1, (100 - prop.trap.img.height) >> 1)); // 덫에 걸린 창의 그림
    const bush = prop.bush;
    for (const [kind, color] of [['berry', null], ['grape', [150, 84, 196]], ['ember', [255, 170, 44]]]) {
      const full = color ? { ...bush, img: berries(bush.img, color) } : bush;
      const bare = { ...bush, img: berries(bush.img, [104, 140, 46]) }; // 딴 덤불
      ART.bushes[kind] = [[full, bare], [{ ...full, img: snowy(full.img) }, { ...bare, img: snowy(bare.img) }]];
    }
    ART.reed = both(prop.grass);
    // 몬스터: 그림이 있는 것만 바꾼다. 한 장뿐이라 걷기는 들썩임 (서 있을 때는 frames[1])
    // EYES = 밤에 빛나는 눈(4×3 칸의 왼쪽 위, 그림 안 좌표)
    const EYES = { wolf: [[57, 28], [63, 30]], bat: [[45, 30], [52, 30]], spider: [[46, 28], [56, 25]], bomber: [[43, 30], [52, 28]], ghoul: [[29, 17], [38, 17]], archer: [[26, 15], [33, 18]], golem: [[56, 22], [70, 22]], boss: [[44, 40], [58, 39]] };
    // 네발짐승: 다리 네 개를 잘라 대각선끼리 번갈아 내딛는다. [왼쪽, 오른쪽, 엉덩이, 발끝] (그림 안 좌표)
    // 순서: 가까운 뒷다리, 먼 뒷다리, 가까운 앞다리, 먼 앞다리
    const LEGS = {
      deer: { swing: 5, lift: 4, legs: [[1, 16, 64, 88], [16, 30, 67, 86], [30, 42, 68, 94], [42, 53, 68, 92]] },
      boar: { swing: 4, lift: 3, legs: [[9, 22, 40, 55], [24, 37, 43, 53], [37, 50, 45, 62], [53, 65, 47, 59]] },
      wolf: { swing: 5, lift: 3, legs: [[7, 19, 32, 49], [25, 35, 31, 45], [35, 48, 42, 62], [50, 63, 42, 57]] },
    };
    const STEP = [[1, 0], [0, 0], [-1, 0], [0, 1]]; // [앞뒤, 들기]: 디디고 뒤로 밀다가 들어서 앞으로
    const walkCycle = (img, { swing, lift, legs }) => {
      const body = make(img.width, img.height, g => {
        g.drawImage(img, 0, 0);
        for (const [x0, x1, y0, y1] of legs) g.clearRect(x0, y0 + 2, x1 - x0, y1 - y0 - 2);
      });
      const frame = n => make(img.width + swing * 2, img.height + 2, g => { // n < 0 = 서 있는 모습
        const bob = n > 0 && n % 2 ? 1 : 0;
        const leg = i => {
          const [x0, x1, y0, y1] = legs[i], [go, up] = n < 0 ? [0, 0] : STEP[(n + (i === 1 || i === 2 ? 2 : 0)) % 4], h = y1 - y0;
          for (let r = 0; r < h; r++) { // 아래로 갈수록 많이 움직이게 한 줄씩 민다
            const t = r / (h - 1);
            g.drawImage(img, x0, y0 + r, x1 - x0, 1, swing + x0 + Math.round(go * swing * t), 2 + y0 + r - Math.round(up * lift * t + bob * (1 - t)), x1 - x0, r < h - 1 ? 2 : 1); // 2줄로 그려 틈을 메운다
          }
        };
        leg(1);
        leg(3);
        g.drawImage(body, swing, 2 - bob);
        leg(0);
        leg(2);
      });
      return { frames: STEP.map((_, n) => frame(n)), idle: frame(-1) };
    };
    for (const name of Object.keys(ART.mobs)) {
      if (!prop[name]) continue;
      const { img, ax, ay } = prop[name], gait = LEGS[name], side = gait ? gait.swing : 0;
      const bob = dy => make(img.width, img.height + 2, g => g.drawImage(img, 0, dy));
      ART.mobs[name] = { ...ART.mobs[name], ...(gait ? walkCycle(img, gait) : { frames: [bob(0), bob(2)] }), ax: ax + side, ay: ay + 2, top: ay, ...(EYES[name] && { eyes: EYES[name].map(([x, y]) => [x + side, y + 2]) }) };
    }
    // shortcut: 개구리 그림이 올 때까지 늑대거미를 작고 푸르게 쓴다. 그림을 받으면 이 블록을 지우고 prop 에 frog 를 넣는다
    const sp = ART.mobs.spider, small = f => f && make(Math.round(f.width * 0.5), Math.round(f.height * 0.5), g => { g.filter = 'hue-rotate(90deg) saturate(1.8)'; g.drawImage(f, 0, 0, Math.round(f.width * 0.5), Math.round(f.height * 0.5)); });
    ART.mobs.frog = { ...sp, frames: sp.frames.map(small), idle: small(sp.idle), ax: sp.ax / 2, ay: sp.ay / 2, top: sp.top / 2, shadow: sp.shadow / 2, eyes: undefined };

    // 탈것: 앞(0)·뒤(1) 한 장씩. seat = 앉은 사람 엉덩이 자리, 트럭은 얼굴이 보이는 창 가운데 (모두 발 기준)
    // glass = 창 모양. art = 페달·바퀴가 그림에 있어 코드로 덧그리지 않는다
    const RIDES = {
      bike: [{ seat: [-8, -35] }, { seat: [-5, -28] }],
      moto: [{ seat: [-7, -28] }, { seat: [-3, -22] }],
      truck: [{ seat: [14, -33], glass: [[-2, -37], [21, -46], [33, -33], [4, -20]], shadow: 50 }, { seat: [25, -35], glass: [[17, -39], [27, -43], [34, -32], [21, -28]], shadow: 50 }],
    };
    for (const [kind, views] of Object.entries(RIDES)) {
      ART.rides[kind] = ART.rides[kind].map((o, i) => {
        const p = prop[kind + i];
        return p ? { ...o, ...views[i], img: [p.img, p.img], ax: p.ax, ay: p.ay, art: true } : o;
      });
    }

    // 굴착기: 몸통(팔 뗀 것). 팔은 view.js 가 그린다. foot = 붐 밑 땅 점, pipe = 배기구, glass = 운전석 창 (모두 발 기준)
    if (prop.excavator0 && prop.excavator1) {
      const CAB = [
        { seat: [10, -40], foot: [14, 8], pipe: [-28, -46], glass: [[1, -49], [14, -54], [16, -23], [4, -19]] },
        { seat: [6, -37], foot: [18, -1], pipe: [-28, -31], glass: [[1, -45], [8, -46], [12, -24], [1, -28]] },
      ];
      ART.excavator = Object.assign(CAB.map((view, i) => {
        const p = prop['excavator' + i];
        return { ...ART.excavator[i], ...view, img: [p.img, p.img], ax: p.ax, ay: p.ay };
      }), { art: true });
    }

    // 설비·가구: 그림이 있는 것은 코드 그림 대신 쓴다. 불·물·엔진처럼 움직이는 것은 그림을 조금 바꿔 만든다
    for (const k of Object.keys(ART.place)) {
      if (!prop[k]) continue;
      ART.place[k] = { ...prop[k] };
      ART.build[k] = prop[k].img;
    }
    // 집: 단계마다 따로 그린 그림과 눈 덮인 그림
    for (let i = 1; i <= 4; i++) {
      if (prop['house' + i]) ART.cabin[i] = prop['house' + i].img;
      if (prop['snowhouse' + i]) ART.cabinSnow[i] = prop['snowhouse' + i].img;
    }
    if (prop.house2) { ART.place.house = { ...prop.house2 }; ART.build.house = prop.house2.img; }
    if (prop.myhouse) ART.house = prop.myhouse.img; // '내 집이 생겼다' 알림과 지도 표시
    // 뒷모습: 돌리면 등받이가 보인다
    ART.backs = {};
    for (const k of ['campchair', 'chair']) if (prop[k + 'back']) ART.backs[k] = prop[k + 'back'];
    const flame = (r, g, b) => r > 190 && g > 70 && r > b + 90; // 밝은 주황·노랑
    // 불꽃 층만 떼어 키를 바꾸고 좌우로 흔들어 그 위에 다시 그린다
    const burning = (img, n, floor) => {
      const hot = make(img.width, img.height, g => {
        g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, img.width, img.height), p = d.data;
        for (let i = 0; i < p.length; i += 4) if (i / 4 / img.width >= floor || !flame(p[i], p[i + 1], p[i + 2])) p[i + 3] = 0;
        g.putImageData(d, 0, 0);
      });
      return Array.from({ length: n }, (_, f) => make(img.width, img.height, g => {
        g.drawImage(img, 0, 0);
        const tall = 1 + 0.1 * Math.sin((f / n) * Math.PI * 4);
        for (let y = 0; y < floor; y++) {
          const up = 1 - y / floor, sway = Math.round(Math.sin((f / n) * Math.PI * 2 + y * 0.4) * 2 * up);
          g.drawImage(hot, 0, y, img.width, 1, sway, floor - (floor - y) * tall, img.width, 1.6);
        }
      }));
    };
    if (prop.campfire) {
      const { img } = prop.campfire, floor = Math.round(img.height * 0.66);
      ART.fire = burning(img, 8, floor);
      ART.embers = make(img.width, img.height, g => { // 꺼진 불: 불꽃은 지우고 바닥에는 죽은 재를 남긴다
        g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, img.width, img.height), p = d.data;
        for (let i = 0; i < p.length; i += 4) {
          if (!flame(p[i], p[i + 1], p[i + 2])) continue;
          if (i / 4 / img.width < floor * 0.72) p[i + 3] = 0;
          else p.set([92, 62, 54], i);
        }
        g.putImageData(d, 0, 0);
      });
    }
    if (prop.torch) { // 횃불은 32×80 판에 밑동을 (16, 70)에 맞춘다 (동굴 횃불이 같은 기준을 쓴다)
      const { img, ax, ay } = prop.torch;
      ART.torch = burning(img, 3, Math.round(img.height * 0.34)).map(f => make(32, 80, g => g.drawImage(f, 16 - ax, 70 - ay)));
      ART.place.torch = { img: ART.torch[0], ax: 16, ay: 70 };
    }
    if (prop.furnace) ART.furnace = burning(prop.furnace.img, 2, Math.round(prop.furnace.img.height * 0.75));
    if (prop.bench) ART.bench = prop.bench.img;
    if (prop.solar) ART.solar = ART.place.solar;
    if (prop.robot) ART.robotDock = ART.place.robot;
    if (prop.drone) { // 가로 4장: 날개 A·B, 꺼짐, 상자 운반
      const { img, ax, ay } = prop.drone, w = img.width / 4;
      ART.drone = [0, 1, 2, 3].map(i => ({ img: make(w, img.height, g => g.drawImage(img, i * w, 0, w, img.height, 0, 0, w, img.height)), ax, ay }));
    }
    if (prop.generator) { // 돌아갈 때는 몸통이 한 점 떤다
      const { img } = prop.generator;
      ART.generator = [ART.place.generator, { ...ART.place.generator, img: make(img.width, img.height, g => { g.drawImage(img, 0, -1); }) }];
    }
    if (prop.streetlamp) {
      const { img } = prop.streetlamp;
      ART.streetlamp = [ART.place.streetlamp, { ...ART.place.streetlamp, img: make(img.width, img.height, g => {
        g.drawImage(img, 0, 0);
        const x = img.width * 0.82, y = img.height * 0.19, glow = g.createRadialGradient(x, y, 1, x, y, 13);
        glow.addColorStop(0, 'rgba(255,244,190,.95)');
        glow.addColorStop(1, 'rgba(255,214,110,0)');
        g.fillStyle = glow;
        g.fillRect(x - 13, y - 13, 26, 26);
      }) }];
    }
    if (prop.purifier) { // 다 쓴 정수기: 병의 물이 비어 흐려진다
      const { img } = prop.purifier;
      ART.purifier = [img, repaint(img, (r, g, b) => (b > r + 25 && b > 110 ? shade([150, 132, 110], (r + g + b) / 3, 160) : null))];
    }
    if (prop.tank) { // 거품만 오르내린다
      const { img, ax, ay } = prop.tank;
      ART.tank = [0, 1].map(f => ({ ax, ay, img: make(img.width, img.height, g => {
        g.drawImage(img, 0, 0);
        g.fillStyle = '#eafaff';
        for (const [x, y] of [[0.34, 0.44], [0.4, 0.3], [0.62, 0.38]]) g.fillRect(Math.round(img.width * x), Math.round(img.height * y) - f * 4, 2, 2);
      }) }));
    }

    // 두 모습을 오가는 것(버섯·꽃)은 키를 맞춰 기준점을 같게 둔다
    const padTop = (o, h) => ({ ax: o.ax, ay: o.ay + h - o.img.height, img: make(o.img.width, h, g => g.drawImage(o.img, 0, h - o.img.height)) });
    for (const [bed, full, key] of [['mushbed', 'mushup', 'mushroomsUp'], ['flowerbed', 'bloom', 'flowerbedBloom']]) {
      if (!prop[bed] || !prop[full]) continue;
      ART.place[bed] = padTop(prop[bed], prop[full].img.height);
      ART[key] = prop[full].img;
    }
    if (prop.mushbed && prop.flowerbed && prop.garden) { // 밭: 빈 흙 → 싹 → 다 자란 채소
      ART.farm = [prop.mushbed, prop.flowerbed, prop.garden].map(o => make(72, 56, g => g.drawImage(o.img, 36 - o.ax, 34 - o.ay)));
      ART.place.farm = { img: ART.farm[2], ax: 36, ay: 34 };
      ART.build.farm = prop.garden.img;
    }
    if (prop.garden) ART.garden = prop.garden.img;
    if (prop.cellar) ART.cellar = both(prop.cellar);
    if (prop.sapling) {
      const { img } = prop.sapling, w = img.width, h = img.height;
      ART.sapling = [make(w, h, g => g.drawImage(img, w * 0.2, h * 0.4, w * 0.6, h * 0.6)), img];
    }

    // 울타리·돌벽·문: 가로 한 칸 그림 하나를 반으로 잘라 이웃이 있는 쪽으로 팔을 낸다 (세로는 좌우로 뒤집는다)
    const mirror = img => make(img.width, img.height, g => {
      g.translate(img.width, 0);
      g.scale(-1, 1);
      g.drawImage(img, 0, 0);
    });
    // 울타리 키 늘리기: 땅선(2:1 기울기)에서 cut 높이의 한 줄을 extra 만큼 되풀이해 말뚝만 길어진다. 가로대 두께는 그대로
    const raise = ({ img, ax, ay }, cut, extra) => {
      const src = img.getContext ? img : make(img.width, img.height, g => g.drawImage(img, 0, 0));
      const from = src.getContext('2d').getImageData(0, 0, img.width, img.height);
      return { ax, ay: ay + extra, img: make(img.width, img.height + extra, g => {
        const to = g.createImageData(img.width, img.height + extra);
        for (let x = 0; x < img.width; x++) {
          const ground = Math.round(ay + (x - ax) / 2);
          for (let y = 0; y < img.height + extra; y++) {
            const h = ground + extra - y, was = h <= cut ? h : h <= cut + extra ? cut : h - extra, sy = ground - was;
            if (sy >= 0 && sy < img.height) to.data.set(from.data.subarray((sy * img.width + x) * 4, (sy * img.width + x) * 4 + 4), (y * img.width + x) * 4);
          }
        }
        g.putImageData(to, 0, 0);
      }) };
    };
    const joined = ({ img, ax, ay }, cx, cy, post) => {
      const turned = mirror(img), tx = img.width - ax;
      return Array.from({ length: 16 }, (_, mask) => make(84, 72, g => {
        const half = (src, sx, right) => {
          const x = right ? sx - 1 : 0, w = right ? src.width - x : sx + 1;
          g.drawImage(src, x, 0, w, src.height, cx - sx + x, cy - ay, w, src.height);
        };
        if (!mask) return g.drawImage(img, cx - ax, cy - ay);
        if (mask & 8) half(img, ax, 0);
        if (mask & 1) half(turned, tx, 1);
        if (post && mask !== 5 && mask !== 10) post(g, cx, cy); // 모서리·갈림·끝에는 기둥을 세워 이음새를 가린다
        if (mask & 2) half(img, ax, 1);
        if (mask & 4) half(turned, tx, 0);
      }));
    };
    if (prop.fence) prop.fence = raise(prop.fence, 8, 12);
    // 울타리 기둥 = 문 그림의 왼쪽 기둥 (x 2~8, 그 가운데 땅선에 세운다)
    const gatePost = prop.gate && ((g, cx, cy) => g.drawImage(prop.gate.img, 2, 0, 7, prop.gate.img.height, cx - 3, cy - Math.round(prop.gate.ay + (5 - prop.gate.ax) / 2), 7, prop.gate.img.height));
    for (const [name, key, cx, cy, post] of [['fence', 'rails', 42, 48, gatePost], ['wall', 'wall', 42, 46]]) {
      if (!prop[name]) continue;
      ART[key] = joined(prop[name], cx, cy, post);
      ART.place[name] = { img: ART[key][10], ax: cx, ay: cy };
      ART.build[name] = prop[name].img;
    }
    if (prop.gate) { // 열리면 양쪽 기둥만 남는다
      const { img, ax, ay } = prop.gate, w = img.width, h = img.height, post = Math.round(w * 0.24);
      const closed = make(84, 72, g => g.drawImage(img, 42 - ax, 48 - ay));
      const open = make(84, 72, g => {
        for (const x of [0, w - post]) g.drawImage(img, x, 0, post, h, 42 - ax + x, 48 - ay, post, h);
      });
      ART.gate = [[closed, open], [mirror(closed), mirror(open)]];
      ART.place.gate = { img: closed, ax: 42, ay: 48 };
      ART.build.gate = img;
    }
    if (prop.flag) { // 깃대 오른쪽 천만 물결친다
      const { img } = prop.flag, pole = prop.flag.ax + 2;
      ART.flag = [0, 1].map(f => make(img.width, img.height, g => {
        g.drawImage(img, 0, 0, pole, img.height, 0, 0, pole, img.height);
        for (let x = pole; x < img.width; x++) g.drawImage(img, x, 0, 1, img.height, x, Math.round(Math.sin(x * 0.3 + f * Math.PI) * 1.5 * Math.min(1, (x - pole) / 12)), 1, img.height);
      }));
    }
    for (const k of ['tower', 'ballista', 'firepot']) if (prop[k]) ART[k] = prop[k].img;
    if (prop.quarry) { // 캘 돌이 없으면 매달린 돌을 지운다
      const { img } = prop.quarry, w = img.width, h = img.height;
      ART.quarry = [repaint(img, (r, g, b, x, y) => (x > w * 0.68 && y > h * 0.45 && Math.max(r, g, b) - Math.min(r, g, b) < 36 && r > 60 ? [0, 0, 0, 0] : null)), img];
      ART.place.quarry = { ...prop.quarry };
    }
    for (const k of ['pump', 'barrel', 'hearth']) if (prop[k]) ART.fixtures[k] = { ...prop[k] };

    if (prop.handtorch) { // 손에 드는 횃불 (기준점 = 쥐는 자리)
      const { img, ax, ay } = prop.handtorch;
      ART.handTorch = burning(img, 6, 13).map(f => ({ img: f, ax, ay }));
    }
    // 불 든 팔: 늘어뜨린 손은 소매색으로 지우고, 팔을 몸 옆으로 들어 새로 그린다. grip = 쥔 자리(발 기준)
    const raised = new Map();
    ART.lampArm = (look, back, img) => {
      let c = raised.get(img);
      if (c) return c;
      const female = (LOOKS[look] || LOOKS[0])[0] === 3, side = back ? 1 : -1, cx = img.width / 2, cy = 78;
      const [hx, hy] = back ? [12, -31] : female ? [-7, -26] : [-11, -28], [sx, sy] = back ? [9, -38] : [female ? -6 : -9, -36];
      const sleeve = [...img.getContext('2d').getImageData(cx + sx, cy + sy, 1, 1).data];
      const shoulder = [cx + sx, cy + sy - 1], elbow = [cx + hx + side * 2, cy + hy - 3], hand = [cx + hx + side * 9, cy + hy - 7];
      const out = repaint(img, (r, g, b, x, y) => (Math.hypot(x - cx - hx, y - cy - hy) < 6 && r > 150 && g > 90 && r > b + 40 ? sleeve.slice(0, 3) : null));
      limb(out.getContext('2d'), [[shoulder, elbow, 3.4, sleeve], [elbow, hand, 2.6, sleeve], [hand, hand, 3, [240, 184, 138]]]);
      raised.set(img, c = { img: out, grip: [hand[0] - cx, hand[1] - cy] });
      return c;
    };

    // 바닥: 원래 조각에서 풀빛·흙빛 점만 새 무늬로 바꾼다. 무늬는 화면 좌표에 고정
    const pixels = img => make(img.width, img.height, g => g.drawImage(img, 0, 0)).getContext('2d').getImageData(0, 0, img.width, img.height).data;
    const G = pixels(turf), S = pixels(soil), N = turf.width, steps = ART.groundSteps, wrap = v => ((v % N) + N) % N;
    ART.turf = { data: G, size: N }; // 깐 잔디도 같은 무늬를 쓴다
    const sorted = new Map(); // 색 → 0 그대로 · 1 풀 · 2 흙. 색 가짓수는 몇 안 된다
    const sort = (r, g, b) => {
      if (g >= r * 0.92 && g > b * 1.25) return 1;
      const [hue, sat] = hsv(r, g, b); // 흙빛만: 모래(더 노랗다)와 용암(훨씬 진하다)은 그대로 둔다
      return hue >= 15 && hue <= 34 && sat > 0.35 && sat < 0.72 ? 2 : 0;
    };
    ART.groundSteps = function* (s, snow, cx, cy) {
      const c = yield* steps(s, snow, cx, cy);
      yield;
      if (snow) return c;
      const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height), p = d.data;
      for (let y = 0; y < c.height; y++) {
        if (y % 32 === 31) yield;
        const row = wrap(y + cy * ART.CHUNK) * N;
        for (let x = 0; x < c.width; x++) {
          const i = (y * c.width + x) * 4;
          if (p[i + 3] < 255) continue;
          const key = (p[i] << 16) | (p[i + 1] << 8) | p[i + 2];
          let kind = sorted.get(key);
          if (kind === undefined) sorted.set(key, kind = sort(p[i], p[i + 1], p[i + 2]));
          if (!kind) continue;
          const from = kind === 1 ? G : S, k = (row + Math.min(Math.max(wrap(x + cx * ART.CHUNK), 1), N - 2)) * 4; // 무늬 그림의 양 끝 열은 색이 튀어 세로줄이 된다
          p[i] = from[k]; p[i + 1] = from[k + 1]; p[i + 2] = from[k + 2];
        }
      }
      g.putImageData(d, 0, 0);
      return c;
    };
  }

  swap()
    .catch(e => console.warn('새 그림을 못 불러 코드 그림을 씁니다', e))
    .finally(() => document.body.appendChild(Object.assign(document.createElement('script'), { src: `js/main.js?${V}` })));
})();

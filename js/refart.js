'use strict';
// 레퍼런스 화풍 그림(assets/ref, 출처는 README.txt)을 코드 그림 위에 덮어쓴 뒤 main.js 를 켠다.
// 아직 안 만든 것(건물·도구 아이콘)은 코드 그림이 남는다. 못 불러오면 전부 코드 그림.
(() => {
  const DIR = 'assets/ref/';
  const load = name => new Promise((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => no(new Error(name));
    i.src = DIR + name + '.png';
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
    front: { idle: [13, -27, 0], raise: [-10, -66, -70], strike: [20, -28, 88], crouch: [14, -6, 95] },
    back: { idle: [13, -28, 0], raise: [-17, -66, -55], strike: [19, -24, 70], crouch: [14, -8, 90] },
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
    const poses = { idle: pose(at), raise: pose(back ? 10 : 8), strike: pose(back ? 11 : 9), crouch: pose(14) };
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
    const meta = await (await fetch(DIR + 'meta.json')).json();
    sheets = (await Promise.all([0, 1, 2, 3].map(n => load('look' + n)))).map(i => make(i.width, i.height, g => g.drawImage(i, 0, 0)));
    const prop = {};
    await Promise.all(Object.keys(meta).map(async name => {
      const i = await load(name), m = meta[name];
      prop[name] = { img: make(m.w, m.h, g => g.drawImage(i, 0, 0)), ax: m.ax, ay: m.ay };
    }));
    const [turf, soil, items, chests] = await Promise.all([load('turf'), load('soil'), load('items'), load('chests')]);
    // 등급 상자: 152px 칸에 4등급 × 3줄(닫힘·열림·보상 창), 칸 아래에 붙여 그려 두었다
    const CELL = 152, part = (t, row, w, h) => make(w, h, g => g.drawImage(chests, t * CELL + ((CELL - w) >> 1), row * CELL + CELL - h, w, h, 0, 0, w, h));
    const stand = img => ({ img, ax: img.width >> 1, ay: img.height - Math.round(img.width * 0.24) }); // 바닥 가운데
    ART.coffers = Object.fromEntries([['wood', 36, 34, 38, 45, 100], ['iron', 45, 43, 48, 54, 118], ['gold', 56, 55, 60, 65, 134], ['relic', 68, 65, 69, 75, 150]]
      .map(([tier, w, h, ow, oh, big], t) => [tier, { closed: stand(part(t, 0, w, h)), open: stand(part(t, 1, ow, oh)), big: part(t, 2, big, big) }]));
    // 아이템 그림: 96px 칸 6×6, 아래 순서대로. 아이템은 칸 가운데 48, 뒤의 둘(보상 창 그림)은 칸 전체
    'wood stone grass iron berry grape ember fish hide hardwood rope ingot steel page cooked grilled stew bandage dirt arrow farrow parrow bullet htorch wire board cell tire motor battery chain bar frame circuit treasure note'.split(' ').forEach((k, i) => {
      const s = i < 34 ? 48 : 96, pad = (96 - s) / 2;
      ART[k] = make(s, s, g => g.drawImage(items, (i % 6) * 96 + pad, ((i / 6) | 0) * 96 + pad, s, s, 0, 0, s, s));
    });

    ART.doll = doll;
    ART.player = LOOKS.map((_, i) => doll(i));
    ART.faces = ART.backFaces = ART.player.map(p => make(40, 40, g => g.drawImage(p.front.idle[0], 14, 0, 36, 36, 2, 2, 36, 36)));

    const both = o => [o, { ...o, img: snowy(o.img) }]; // [평소, 눈 덮임]
    const grown = (o, w, h) => ({ img: make(w, h, g => g.drawImage(o.img, 0, 0, w, h)), ax: Math.round((o.ax * w) / o.img.width), ay: Math.round((o.ay * h) / o.img.height) });
    const tree = both(prop.tree), pine = both(prop.pine), rock = both(prop.rock);
    ART.trees = [tree, pine, tree];
    ART.oldtree = both({ img: elder(prop.tree.img), ax: Math.round((prop.tree.ax * 136) / prop.tree.img.width), ay: Math.round((prop.tree.ay * 166) / prop.tree.img.height) });
    ART.rocks = [rock, rock];
    ART.stones = {};
    ART.ore = both(prop.ore);

    // 동굴 바위벽: 들판 바위를 어둡게 물들여 크기 셋으로 (0 앞줄과 기둥, 1 옆, 2 뒷줄)
    const stone = { ...prop.rock, img: make(prop.rock.img.width, prop.rock.img.height, g => {
      g.drawImage(prop.rock.img, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = 'rgba(52,34,92,.3)';
      g.fillRect(0, 0, prop.rock.img.width, prop.rock.img.height);
    }) };
    const sized = k => grown(stone, Math.round(stone.img.width * k), Math.round(stone.img.height * k));
    const low = sized(0.9), wide = sized(1.2), cap = sized(0.82), rise = 28;
    const pile = { ax: wide.ax, ay: wide.ay + rise, img: make(wide.img.width, wide.img.height + rise, g => {
      g.drawImage(wide.img, 0, rise);
      g.drawImage(cap.img, (wide.img.width - cap.img.width) >> 1, 0);
    }) };
    ART.caveWall = [low, wide, pile];

    // 정체 모를 상자: 상자를 흙에 반쯤 묻고 해골과 뼈를 곁들인다
    const mystery = (o, k) => {
      const w = Math.round(o.img.width * k), h = Math.round(o.img.height * k), shown = Math.round(h * 0.84);
      const W = 92, H = shown + 22, cx = W / 2, floor = H - 11;
      return { ax: cx, ay: floor, img: make(W, H, g => {
        const oval = (x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); };
        oval(cx, floor, w * 0.76, 10, '#24170f');
        oval(cx, floor - 1, w * 0.68, 8, '#5a3d27');
        g.drawImage(o.img, 0, 0, o.img.width, o.img.height * 0.84, cx - (w >> 1), floor - shown, w, shown);
        for (const [dx, rx] of [[-0.38, 10], [-0.12, 13], [0.18, 11], [0.42, 8]]) { // 앞에 덮인 흙
          oval(cx + w * dx, floor + 1, rx, 5, '#24170f');
          oval(cx + w * dx - 1, floor, rx - 2, 3, '#7a5536');
        }
        const sx = cx - w * 0.6, sy = floor - 2; // 해골
        oval(sx, sy, 8, 7, '#24170f'); oval(sx, sy - 1, 7, 6, '#e8e0c6');
        g.fillStyle = '#e8e0c6'; g.fillRect(sx - 3, sy + 3, 7, 4);
        g.fillStyle = '#24170f'; g.fillRect(sx - 4, sy - 2, 3, 3); g.fillRect(sx + 2, sy - 2, 3, 3); g.fillRect(sx - 1, sy + 5, 1, 2); g.fillRect(sx + 1, sy + 5, 1, 2);
        g.strokeStyle = '#24170f'; g.lineWidth = 5; g.lineCap = 'round';
        g.beginPath(); g.moveTo(cx + w * 0.46, floor + 5); g.lineTo(cx + w * 0.74, floor - 1); g.stroke();
        g.strokeStyle = '#e8e0c6'; g.lineWidth = 3; g.stroke();
        for (const [x, y] of [[cx + w * 0.46, floor + 5], [cx + w * 0.74, floor - 1]]) oval(x, y, 3, 3, '#e8e0c6');
      }) };
    };
    for (const c of Object.values(ART.coffers)) {
      const o = c.open;
      c.spent = { ...o, img: make(o.img.width, o.img.height, g => { g.filter = 'grayscale(.85) brightness(.55)'; g.drawImage(o.img, 0, 0); }) };
    }
    ART.debris = [mystery(ART.coffers.iron.closed, 1.15), mystery(ART.coffers.wood.closed, 1.3)].map(both);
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

    // 바닥: 원래 조각에서 풀빛·흙빛 점만 새 무늬로 바꾼다. 무늬는 화면 좌표에 고정
    const pixels = img => make(img.width, img.height, g => g.drawImage(img, 0, 0)).getContext('2d').getImageData(0, 0, img.width, img.height).data;
    const G = pixels(turf), S = pixels(soil), N = turf.width, ground = ART.ground, wrap = v => ((v % N) + N) % N;
    ART.turf = { data: G, size: N }; // 깐 잔디도 같은 무늬를 쓴다
    const sorted = new Map(); // 색 → 0 그대로 · 1 풀 · 2 흙. 색 가짓수는 몇 안 된다
    const sort = (r, g, b) => {
      if (g >= r * 0.92 && g > b * 1.25) return 1;
      const [hue, sat] = hsv(r, g, b); // 흙빛만: 모래(더 노랗다)와 용암(훨씬 진하다)은 그대로 둔다
      return hue >= 15 && hue <= 34 && sat > 0.35 && sat < 0.72 ? 2 : 0;
    };
    ART.ground = (s, snow, cx, cy) => {
      const c = ground(s, snow, cx, cy);
      if (snow) return c;
      const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height), p = d.data;
      for (let y = 0; y < c.height; y++) {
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
    .finally(() => document.body.appendChild(Object.assign(document.createElement('script'), { src: 'js/main.js' })));
})();

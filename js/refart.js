'use strict';
// 레퍼런스 화풍 그림(assets/ref, 출처는 README.txt)을 코드 그림 위에 덮어쓴 뒤 main.js 를 켠다.
// 아직 안 만든 것(건물·몬스터·탈것·아이콘)은 코드 그림이 남는다. 못 불러오면 전부 코드 그림.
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
  function side(look, wear, back, icon) {
    const src = sheet(look, wear), at = back ? 4 : 0, hands = HANDS[back ? 'back' : 'front'];
    const W = icon ? 96 : 64; // 든 도구가 64폭 밖으로 나간다
    const step = img => make(W, 84, g => {
      g.drawImage(img, W / 2 - 56, -22); // 칸의 발(56,102) → 틀의 (W/2,80). 더 올리면 뒷머리가 잘린다
      if (icon) grip(g, icon, W / 2 + hands.idle[0], 80 + hands.idle[1], hands.idle[2], 30);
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
        const k = Pose.scene(busy.name, busy.u);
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
      dolls.set(key, d = { front: side(look, wear, false, icon), back: side(look, wear, true, icon) });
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
    const [turf, soil] = await Promise.all([load('turf'), load('soil')]);

    ART.doll = doll;
    ART.player = LOOKS.map((_, i) => doll(i));
    ART.faces = ART.backFaces = ART.player.map(p => make(40, 40, g => g.drawImage(p.front.idle[0], 14, 0, 36, 36, 2, 2, 36, 36)));

    const both = o => [o, { ...o, img: snowy(o.img) }]; // [평소, 눈 덮임]
    const grown = (o, w, h) => ({ img: make(w, h, g => g.drawImage(o.img, 0, 0, w, h)), ax: Math.round((o.ax * w) / o.img.width), ay: Math.round((o.ay * h) / o.img.height) });
    const tree = both(prop.tree), pine = both(prop.pine), rock = both(prop.rock);
    ART.trees = [tree, pine, tree];
    ART.oldtree = both(grown(prop.tree, 136, 166));
    ART.rocks = [rock, rock];
    ART.stones = {};
    ART.ore = both(prop.ore);
    const bush = prop.bush;
    for (const [kind, color] of [['berry', null], ['grape', [150, 84, 196]], ['ember', [255, 170, 44]]]) {
      const full = color ? { ...bush, img: berries(bush.img, color) } : bush;
      const bare = { ...bush, img: berries(bush.img, [104, 140, 46]) }; // 딴 덤불
      ART.bushes[kind] = [[full, bare], [{ ...full, img: snowy(full.img) }, { ...bare, img: snowy(bare.img) }]];
    }
    ART.reed = both(prop.grass);
    if (prop.wolf) { // 몬스터: 그림이 있는 것만 바꾼다. 한 장뿐이라 걷기는 들썩임
      const { img, ax, ay } = prop.wolf;
      const bob = dy => make(img.width, img.height + 2, g => g.drawImage(img, 0, dy));
      ART.mobs.wolf = { ...ART.mobs.wolf, frames: [bob(0), bob(2)], ax, ay: ay + 2, eyes: [[57, 30], [63, 32]] };
    }

    // 바닥: 원래 조각에서 풀빛·흙빛 점만 새 무늬로 바꾼다. 무늬는 화면 좌표에 고정
    const pixels = img => make(img.width, img.height, g => g.drawImage(img, 0, 0)).getContext('2d').getImageData(0, 0, img.width, img.height).data;
    const G = pixels(turf), S = pixels(soil), N = turf.width, ground = ART.ground, wrap = v => ((v % N) + N) % N;
    ART.ground = (s, snow, cx, cy) => {
      const c = ground(s, snow, cx, cy);
      if (snow) return c;
      const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height), p = d.data;
      for (let y = 0; y < c.height; y++) {
        for (let x = 0; x < c.width; x++) {
          const i = (y * c.width + x) * 4, r = p[i], gr = p[i + 1], b = p[i + 2];
          if (p[i + 3] < 255) continue;
          const green = gr >= r * 0.92 && gr > b * 1.25;
          // 흙빛만: 모래(더 노랗다)와 용암(훨씬 진하다)은 그대로 둔다
          const [hue, sat] = green ? [0, 0] : hsv(r, gr, b), brown = hue >= 15 && hue <= 34 && sat > 0.35 && sat < 0.72;
          if (!green && !brown) continue;
          const from = green ? G : S, k = (wrap(y + cy * ART.CHUNK) * N + wrap(x + cx * ART.CHUNK)) * 4;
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

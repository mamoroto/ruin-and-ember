'use strict';
// 화풍: 곡선으로 그린 뒤 그 그림에 쓴 색만 남겨 또렷한 도트로 만든다 (굵은 갈색 테두리, 왼쪽 위에서 드는 빛).
// 땅 위 좌표 (u, v) → 화면 ((u - v) * 2, u + v). 타일 16 = 마름모 64×32.
const HD = (() => {
  const OUT = '#2a1a16';
  let used = new Set([OUT]);
  const rgbs = {};
  const rgb = c => rgbs[c] || (rgbs[c] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)));
  const make = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.ceil(w), height: Math.ceil(h) });
  const rnd = (x, y, s = 0) => {
    let v = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
    v = Math.imul(v ^ (v >>> 13), 1274126177);
    return ((v ^ (v >>> 16)) >>> 0) / 4294967296;
  };
  const noise = (x, y, cell, s) => {
    const gx = x / cell, gy = y / cell, x0 = Math.floor(gx), y0 = Math.floor(gy);
    let fx = gx - x0, fy = gy - y0;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    const a = rnd(x0, y0, s), b = rnd(x0 + 1, y0, s), c = rnd(x0, y0 + 1, s), d = rnd(x0 + 1, y0 + 1, s);
    const top = a + (b - a) * fx;
    return top + (c + (d - c) * fx - top) * fy;
  };

  // ── 붓 ────────────────────────────────────────────────
  const P = d => new Path2D(d);
  const oval = (x, y, rx, ry = rx, rot = 0) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); return p; };
  const poly = pts => { const p = new Path2D(); pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; };
  const use = c => { used.add(c); return c; };
  // c = [바탕, 그늘, 빛]. 그늘은 오른쪽 아래, 빛은 왼쪽 위 가장자리에 남는다
  function cel(g, path, c, d = 2.2, line = 1.7) {
    g.save();
    g.fillStyle = use(c[0]);
    g.fill(path);
    g.clip(path);
    for (const [color, k] of [[c[1], -d], [c[2], d * 0.55]]) {
      if (!color || !d) continue;
      const rest = new Path2D();
      rest.rect(-400, -400, 900, 900);
      rest.addPath(path, new DOMMatrix([1, 0, 0, 1, k, k]));
      g.fillStyle = use(color);
      g.fill(rest, 'evenodd');
    }
    g.restore();
    if (line) { g.lineWidth = line; g.lineJoin = 'round'; g.strokeStyle = OUT; g.stroke(path); }
  }
  const line = (g, color, w, ...pts) => {
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.lineWidth = w;
    g.strokeStyle = use(color);
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  };
  const strap = (g, color, w, ...pts) => { line(g, OUT, w + 2, ...pts); line(g, color, w, ...pts); };
  const dot = (g, color, x, y, w = 1, h = 1) => { g.fillStyle = use(color); g.fillRect(x, y, w, h); };

  // 쓴 색 가운데 가장 가까운 색으로 맞춰 흐린 가장자리를 없앤다. rim = 바깥 테두리를 한 겹 더
  function crisp(c, rim) {
    const g = c.getContext('2d'), img = g.getImageData(0, 0, c.width, c.height), d = img.data, W = c.width;
    const pal = [...used].map(rgb), memo = new Map();
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 120) { d[i + 3] = 0; continue; }
      d[i + 3] = 255;
      const k = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
      let best = memo.get(k);
      if (!best) {
        let near = 1e9;
        for (const p of pal) {
          const v = (p[0] - d[i]) ** 2 + (p[1] - d[i + 1]) ** 2 + (p[2] - d[i + 2]) ** 2;
          if (v < near) { near = v; best = p; }
        }
        memo.set(k, best);
      }
      d[i] = best[0];
      d[i + 1] = best[1];
      d[i + 2] = best[2];
    }
    if (rim) {
      const solid = new Uint8Array(d.length / 4), edge = rgb(OUT);
      for (let i = 0; i < solid.length; i++) solid[i] = d[i * 4 + 3] ? 1 : 0;
      for (let i = 0; i < solid.length; i++) {
        if (solid[i]) continue;
        const x = i % W;
        if ((x > 0 && solid[i - 1]) || (x < W - 1 && solid[i + 1]) || solid[i - W] || solid[i + W]) d.set([...edge, 255], i * 4);
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  }
  function sprite(w, h, ax, ay, draw, rim = true) {
    used = new Set([OUT]);
    const c = make(w, h), g = c.getContext('2d', { willReadFrequently: true });
    draw(g);
    crisp(c, rim);
    return { img: c, ax, ay };
  }

  // ── 색 ────────────────────────────────────────────────
  const C = {
    skin: ['#f4c296', '#d4936a', '#ffdcb4'],
    brown: ['#7b4a2b', '#4f2d1c', '#a86b3b'], auburn: ['#a84b2b', '#6f2c1e', '#d26e3a'], dark: ['#43313a', '#2a1e26', '#66505a'], blond: ['#e6b352', '#b37e34', '#fad77d'],
    navy: ['#44586f', '#2e3d50', '#5c748e'], tan: ['#96653c', '#6b442a', '#b78252'], gray: ['#6f6b62', '#4d4a44', '#8b877c'],
    coral: ['#c45947', '#8e3a32', '#e27c5e'], cream: ['#dac89f', '#ac9770', '#f2e5c2'], mint: ['#5e8f68', '#406849', '#7eb084'],
    pants: ['#5d5142', '#3f362c', '#776955'], slate: ['#54514c', '#3a3835', '#6d6962'], olive: ['#77783a', '#525427', '#989a4f'],
    boot: ['#5e3b25', '#3c2516', '#7d5435'], leather: ['#97673b', '#694224', '#bb8950'], pack: ['#9d6f3d', '#6e4826', '#c29055'],
    glove: ['#5d4638', '#3d2d25', '#775c49'], red: ['#bd3b2e', '#84241f', '#e05b41'], green: ['#5f7f35', '#415a26', '#80a149'],
    straw: ['#deb766', '#ac8540', '#f4d98f'], gold: ['#e2b654', '#a8802d', '#f9dc8a'], glass: ['#7cb9cb', '#4b8096', '#d8f3f9'],
    wood: ['#9a663a', '#6b4327', '#c08a50'], deep: ['#6e4a2e', '#4a3020', '#8a6040'], plank: ['#b5844c', '#85592f', '#d6a768'],
    stone: ['#8f8a80', '#625d5a', '#b4afa2'], rock: ['#857b6c', '#5a5249', '#a89e8a'], metal: ['#7d828c', '#535762', '#a5abb6'], steel: ['#b9c2d2', '#7a839a', '#eef4ff'],
    moss: ['#728a30', '#4f6320', '#99b140'], leaf: ['#557f2a', '#3a5a1e', '#7ba63a'], leaf2: ['#6a9130', '#4a6a22', '#96bb44'], pine: ['#3f6a3a', '#2b4a2a', '#5a8a4a'],
    snow: ['#e6edf8', '#b9c8e4', '#ffffff'], canvas: ['#c3a472', '#94764e', '#dcc190'], cloth: ['#9a3b46', '#6c2532', '#c0545c'], water: ['#4f93a8', '#35708a', '#7cbccb'],
    fire: ['#f7a531', '#dd5a1f', '#ffe27a'], coal: ['#3c2b2c', '#241819', '#584040'], bone: ['#ddd6c0', '#a9a18c', '#f6f1df'], fur: ['#7d7470', '#544d4e', '#a19791'],
    rot: ['#7d9a70', '#546b50', '#a3bd8f'], plum: ['#7a4fb0', '#4f317a', '#a982da'], rust: ['#a0592f', '#6d3a21', '#c97e45'],
    charcoal: ['#474450', '#2f2d37', '#66626e'], wine: ['#9b3b38', '#6b2529', '#bf574a'], forest: ['#4f5b44', '#364030', '#6a785a'], strap: ['#bd8a3f', '#86602b', '#e2b360'],
  };

  // ── 사람 (64×84, 발바닥 32,78) ────────────────────────
  // 앞 = 오른쪽 아래를 보고 선 모습, 뒤 = 오른쪽 위를 보는 모습. 왼쪽은 화면에서 뒤집는다
  const LOOKS = [
    { hair: 'spiky', tint: 'brown', coat: 'charcoal', shirt: 'cream', pants: 'pants', scarf: 'red', cuff: 'cream' },
    { hair: 'cap', tint: 'brown', coat: 'tan', shirt: 'cream', pants: 'slate', beard: true },
    { hair: 'tousle', tint: 'dark', coat: 'gray', shirt: 'navy', pants: 'pants', scarf: 'olive', glasses: true },
    { hair: 'pony', tint: 'auburn', coat: 'wine', shirt: 'cream', pants: 'forest', scarf: 'red', cuff: 'cream', girl: true },
    { hair: 'hat', tint: 'auburn', coat: 'cream', shirt: 'mint', pants: 'pants', girl: true },
    { hair: 'long', tint: 'dark', coat: 'mint', shirt: 'cream', pants: 'slate', scarf: 'green', girl: true },
  ];

  // 옷: 색을 갈아입히고 덧옷은 gear() 가 그린다
  const WEAR = {
    coat: { coat: 'navy', cuff: 'bone', scarf: null },
    armor: { coat: 'charcoal', cuff: 'leather', scarf: null },
    raincoat: { coat: 'straw', cuff: 'straw', scarf: null },
    overalls: { coat: 'cream', cuff: 'cream', pants: 'navy', scarf: null },
  };
  const dress = (L, wear) => (WEAR[wear] ? { ...L, ...WEAR[wear], wear } : L);

  function legs(g, L, back, stride, lift) {
    const pants = C[L.pants];
    // [바지, 장화, 앞뒤(1 = 가까운 발), 장화 끈]
    const list = back
      ? [['M23.5 49 L31.5 49 L30.5 68 L23.5 68 Z', 'M22 66 L31 66 Q32 69 35 70.5 Q36 74 33 75 L24 75 Q21 74 21 70 Z', -1, [23, 69, 30, 69]], ['M33.5 50 L41.5 50 L41.5 70 L33.5 70 Z', 'M33 69 L42 69 Q43 72 46 73 Q48 77 44 78 L35 78 Q32 77 32 73 Z', 1, [34, 72, 41, 72]]]
      : [['M33.5 49 L41.5 49 L41.5 68 L34 68 Z', 'M34 66 L42 66 Q43 69 46 71 Q48 74 44 75.5 L35 75.5 Q33 74.5 33 71 Z', -1, [35, 69, 41, 69]], ['M23.5 50 L32 50 L31 71 L23.5 71 Z', 'M22 69 L31 69 Q32 72 35 73.5 Q37 77 33 78 L24 78 Q21 77 21 74 Z', 1, [23, 72, 30, 72]]];
    for (const [leg, boot, side, [x1, y1, x2, y2]] of list) {
      g.save();
      g.translate(stride * side, lift === side ? -3 : 0);
      cel(g, P(leg), pants);
      line(g, pants[1], 1.2, [x1 + 1, 59], [x1 + 5, 60.5]); // 무릎 주름
      cel(g, P(boot), C.boot);
      line(g, C.boot[2], 1.4, [x1, y1], [x2, y2]);
      g.restore();
    }
  }

  function arm(g, L, side, swing) { // side: -1 화면 왼쪽, 1 오른쪽
    g.save();
    g.translate(swing, Math.abs(swing) > 1 ? -1 : 0);
    const coat = C[L.coat];
    cel(g, P(side < 0 ? 'M25 39 Q18 40 16 47 L14 55 Q16 59 22 58 L25 49 Q27 43 25 39 Z' : 'M39 39 Q46 40 48 47 L51 55 Q49 58 44 58 L41 49 Z'), coat);
    const hx = side < 0 ? 18 : 47.5;
    cel(g, poly([[hx - 4.2, 53.6], [hx + 4.2, 54.6], [hx + 3.8, 58.4], [hx - 4.2, 57.4]]), C[L.cuff || 'leather'], 1, 1.3);
    cel(g, oval(hx, 61, 3.9, 4.1), C.glove, 1.6);
    g.restore();
  }

  function torso(g, L, back, bag) {
    const coat = C[L.coat];
    cel(g, P(L.girl ? 'M25 38 Q32 35 40 38 Q43 40 43 45 L41 51 L45 60 Q33 65 20 60 L24 51 L22 44 Q22 40 25 38 Z' : 'M24 38 Q32 35 41 38 Q45 40 45 45 L44 58 Q33 63 21 59 L20 45 Q20 40 24 38 Z'), coat, 3);
    if (!back) {
      cel(g, P('M33 39 L40 40 L38 55 L33 57 Z'), C[L.shirt], 1.6, 1.3);
      line(g, coat[1], 1.4, [31, 40], [33, 50], [32, 59]);
      line(g, coat[2], 1.2, [41, 42], [41, 50]);
      dot(g, C.gold[0], 29, 46, 2, 2);
    }
    cel(g, P('M21 51 Q33 56 45 50 L45 54 Q33 60 21 55 Z'), C.leather, 1.2, 1.3);
    if (!back) cel(g, poly([[33, 53], [38, 52.4], [38, 57], [33, 57.6]]), C.gold, 1, 1.2);
    if (!bag) return; // 허리 주머니도 가방을 만든 뒤에
    cel(g, P(back ? 'M36 54 L44 52 L44 60 Q40 62 36 61 Z' : 'M21 53 L29 55 L29 61 Q25 64 21 60 Z'), C.pack, 1.6, 1.4);
    line(g, C.pack[1], 1.2, back ? [36, 57] : [22, 56], back ? [44, 55] : [28, 58]);
  }

  // 가방 단계: 1 천 가방(작은 자루) · 2 가죽 배낭 · 3 큰 배낭(담요까지)
  function packFront(g, bag) { // 앞에서 보이는 등짐 (몸 뒤, 왼쪽)
    if (!bag) return;
    if (bag === 1) {
      cel(g, P('M17 42 Q11 45 11 52 L13 58 Q17 62 24 59 L28 56 L27 42 Q22 39 17 42 Z'), C.canvas, 2.6);
      cel(g, P('M13 45 Q20 39 28 43 L27 47 Q20 51 13 48 Z'), C.tan, 1.6, 1.4);
      return;
    }
    g.save();
    g.translate(20, 46);
    g.scale(bag > 2 ? 1.22 : 1.06, bag > 2 ? 1.16 : 1.02);
    g.translate(-23, -46);
    if (bag > 2) cel(g, P('M12 31 Q21 27 30 31 L30 39 Q21 43 12 39 Z'), C.olive, 1.6);
    cel(g, P('M14 39 Q10 41 10 46 L11 56 Q12 61 18 61 L27 60 L28 38 Q20 36 14 39 Z'), C.pack, 3);
    cel(g, P('M11 40 Q19 36 29 39 L28 47 Q19 50 11 46 Z'), C.leather, 2);
    cel(g, P('M9 48 Q7 50 7 53 L8 57 Q10 59 13 58 L13 48 Z'), C.pack, 1.6, 1.4);
    cel(g, poly([[17, 44], [21, 44], [21, 49], [17, 49]]), C.gold, 1, 1.2);
    line(g, C.pack[1], 1.3, [13, 54], [24, 55]);
    g.restore();
  }
  function packBack(g, bag) { // 뒤에서 보이는 등짐
    if (!bag) return;
    if (bag === 1) {
      strap(g, C.strap[0], 2.4, [25, 36], [37, 47]);
      cel(g, P('M24 45 Q32 42 40 45 Q43 48 42 53 L41 58 Q40 61 36 61 L28 61 Q23 60 23 56 L22 51 Q22 46 24 45 Z'), C.canvas, 2.8);
      cel(g, P('M23 46 Q32 42 41 46 L40 50 Q32 55 24 50 Z'), C.tan, 1.6, 1.4);
      return;
    }
    if (bag > 2) {
      cel(g, P('M16 33 Q32 26 48 33 L48 41 Q32 47 16 41 Z'), C.olive, 2);
      cel(g, P('M42 45 Q50 46 49 54 Q48 61 42 59 Z'), C.pack, 2, 1.4);
    }
    strap(g, C.strap[0], 2.4, [25, 34], [25, 42]);
    strap(g, C.strap[0], 2.4, [39, 34], [39, 42]);
    cel(g, P('M21 39 Q32 35 43 39 Q46 41 45 47 L44 57 Q43 62 38 62 L26 62 Q20 61 20 56 L19 46 Q19 40 21 39 Z'), C.pack, 3.4);
    cel(g, P('M20 40 Q32 35 44 40 L44 47 Q32 53 20 47 Z'), C.leather, 2);
    cel(g, P('M24 51 Q32 54 40 51 L40 58 Q32 61 24 58 Z'), C.pack, 1.8, 1.4);
    for (const x of [26, 36]) { strap(g, C.leather[1], 1.6, [x + 1, 44], [x + 1, 50]); cel(g, poly([[x, 46], [x + 3, 46], [x + 3, 49], [x, 49]]), C.gold, 0.8, 1); }
  }

  function scarf(g, L, back) {
    if (!L.scarf) return;
    const c = C[L.scarf];
    cel(g, P(back ? 'M23 34 Q32 40 43 34 Q47 37 44 40 Q34 46 22 40 Q20 37 23 34 Z' : 'M23 35 Q33 42 44 35 Q49 38 46 42 Q36 49 23 43 Q19 39 23 35 Z'), c, 2.4);
    if (back) return;
    cel(g, P('M26 42 L33 44 L31 54 L28 51 L25 53 Z'), c, 1.8, 1.5);
    line(g, c[1], 1.3, [27, 40], [34, 43], [42, 40]);
  }

  function gear(g, L, back) { // 옷 위에 덧입는 것
    if (L.wear === 'coat') { // 두툼한 방한복: 털 깃과 털 밑단
      cel(g, P('M21 56 Q32 62 44 55 L45 60 Q33 68 20 61 Z'), C.bone, 1.6, 1.3);
      cel(g, P('M22 34 Q32 30 43 34 Q48 39 43 43 Q33 48 22 43 Q18 38 22 34 Z'), C.bone, 2.4);
      if (!back) line(g, C.navy[1], 1.6, [33, 46], [32, 57]);
    } else if (L.wear === 'armor') { // 가죽 가슴판과 쇠 어깨받이
      cel(g, P('M24 39 Q33 36 42 39 L43 54 Q33 59 23 54 Z'), C.tan, 2.6);
      for (const [x, y] of [[28, 44], [38, 43], [28, 51], [38, 50]]) dot(g, C.gold[2], x, y, 2, 2);
      line(g, C.tan[1], 1.6, [24, 47], [33, 50], [42, 46]);
    } else if (L.wear === 'raincoat') { // 무릎까지 오는 노란 우비, 뒤에는 젖힌 모자
      cel(g, P('M23 39 Q32 36 42 39 L48 63 Q33 69 17 63 Z'), C.straw, 3);
      if (back) cel(g, P('M23 35 Q27 51 33 52 Q40 51 43 35 Q33 40 23 35 Z'), C.gold, 2.4);
      else {
        line(g, C.straw[1], 1.6, [33, 42], [33, 64]);
        for (const y of [46, 53, 60]) dot(g, OUT, 35, y, 2, 2);
        cel(g, P('M23 35 Q33 43 43 35 L43 40 Q33 47 23 40 Z'), C.gold, 1.6, 1.3);
      }
    } else if (L.wear === 'overalls') { // 멜빵 작업복
      cel(g, P(back ? 'M24 49 Q32 52 42 48 L43 58 Q33 63 22 58 Z' : 'M27 46 L40 45 L44 58 Q33 63 22 59 Z'), C.navy, 2);
      for (const [a, b] of back ? [[[26, 37], [39, 49]], [[40, 37], [27, 49]]] : [[[26, 38], [28, 47]], [[41, 38], [39, 46]]]) strap(g, C.navy[0], 2.2, a, b);
      if (!back) { for (const x of [28, 38]) dot(g, C.gold[2], x, 47, 2, 2); line(g, C.navy[1], 1.4, [30, 52], [37, 52]); }
    }
  }

  function face(g, L, blink) {
    const skin = C.skin;
    cel(g, P('M20 24 Q20 11 34 11 Q47 11 47 24 Q47 31 45 34 Q42 40 35 40 Q26 40 23 35 Q20 31 20 24 Z'), skin, 2.6);
    cel(g, oval(23, 29, 2.8, 3.6), skin, 1.4, 1.4);
    line(g, skin[1], 1.2, [22.6, 28], [23.8, 30.2]);
    for (const [x, y] of [[35.6, 28.4], [43, 28]]) {
      if (blink) { line(g, OUT, 1.3, [x - 1.8, y + 0.6], [x + 1.6, y + 0.4]); continue; }
      dot(g, OUT, x - 1.5, y - 2.6, 3, 5.4);
      dot(g, '#ffffff', x - 1.2, y - 2.2, 1.3, 1.6);
      if (L.girl) dot(g, OUT, x + 1.2, y - 3.6, 1.5, 1.5);
    }
    line(g, C[L.tint][1], 1.3, [33.4, 23.2], [37.8, 22.6]);
    line(g, C[L.tint][1], 1.3, [41.4, 22.4], [45, 23]);
    line(g, skin[1], 1.2, [40.4, 31], [41.2, 31.6]);
    dot(g, use('#ea9a7c'), 31, 32.6, 3.6, 1.8);
    line(g, use('#8e4434'), 1.3, [39, 35.4], [42, 35]);
    if (L.beard) {
      cel(g, P('M25 32 Q29 36 36 33.6 Q40 32 45 33 Q45 40 36 43 Q27 42 25 32 Z'), C[L.tint], 2, 1.4);
      line(g, C[L.tint][1], 1.2, [38, 36], [42, 35.6]);
    }
    if (L.glasses) {
      for (const [x, r] of [[35.6, 3.9], [43.4, 3.2]]) { g.lineWidth = 1.2; g.strokeStyle = OUT; g.stroke(oval(x, 28.2, r, 4)); dot(g, C.glass[2], x - r + 1, 25.6, 1.4, 1.4); }
      line(g, OUT, 1.3, [39.2, 27.4], [40.4, 27.4]);
      line(g, OUT, 1.3, [32, 27.4], [25, 27]);
    }
  }

  const shine = (g, c, ...pts) => line(g, c[2], 1.6, ...pts);
  // 머리: tail = 몸 뒤로 늘어지는 부분, top = 얼굴 위
  const HAIR = {
    spiky: {
      top(g, c, back) {
        cel(g, P(back
          ? 'M19 27 Q14 14 24 10 L23 5 L30 8 L36 3 L39 8 L47 6 L45 11 L51 13 L47 17 Q50 24 46 30 L43 27 L42 35 L37 32 L35 39 L30 35 L25 39 L24 33 L19 35 L21 30 Z'
          : 'M18 28 Q14 14 24 10 L23 4 L30 8 L36 2 L39 8 L47 5 L45 11 L52 12 L47 17 Q50 22 47 27 L45 19 L41 23 L39 17 L34 23 L32 18 L27 26 L26 21 Q24 24 25 31 L21 36 L21 30 Z'), c, 3);
        if (back) for (const [x, y] of [[24, 24], [31, 27], [38, 24], [28, 32]]) line(g, c[1], 1.4, [x, y - 4], [x + 2, y], [x + 1, y + 4]);
        shine(g, c, [24, 14], [29, 11], [33, 12]);
        shine(g, c, [37, 9], [42, 11]);
        line(g, c[1], 1.3, [30, 17], [36, 14], [42, 16]);
      },
    },
    tousle: {
      top(g, c, back) {
        cel(g, P(back
          ? 'M18 28 Q14 9 33 8 Q50 8 49 24 L45 29 L43 27 Q43 34 38 37 L33 35 L29 39 L26 35 L20 35 Q17 32 18 28 Z'
          : 'M18 29 Q13 9 33 7 Q51 7 49 24 L45 20 L43 25 L40 17 L35 22 L32 17 L27 24 L26 21 Q24 25 25 31 L20 35 Z'), c, 3);
        shine(g, c, [23, 16], [28, 11], [35, 10]);
        if (back) { shine(g, c, [23, 23], [28, 21]); for (const x of [27, 34, 41]) line(g, c[1], 1.4, [x, 17], [x + 1, 26], [x - 2, 33]); }
        line(g, c[1], 1.3, [29, 16], [36, 13], [44, 17]);
      },
    },
    cap: {
      top(g, c, back) {
        cel(g, P(back ? 'M19 22 Q17 34 24 38 L32 36 L38 37 Q46 34 47 24 Z' : 'M19 22 Q17 33 22 38 L25 37 L24 31 L28 27 L27 21 Z'), c, 2.4);
        cel(g, P('M18 23 Q17 7 33 7 Q49 7 49 20 Q34 17 18 25 Z'), C.leather, 3);
        if (!back) cel(g, P('M33 19 Q47 15 54 20 Q47 24 35 22 Z'), C.leather, 1.6, 1.5);
        strap(g, C.deep[1], 2.4, [18.5, 18], [33, 13.5], [48.5, 14]);
        for (const x of back ? [] : [32, 43]) {
          cel(g, oval(x, 13, 5, 4.6), C.gold, 1.6, 1.5);
          cel(g, oval(x, 13, 3, 2.8), C.glass, 1.2, 1);
          dot(g, '#ffffff', x - 2, 11, 1.6, 1.4);
        }
      },
    },
    pony: {
      tail(g, c, back) {
        if (!back) cel(g, P('M24 13 Q9 11 8 27 Q8 39 15 48 Q14 37 18 32 Q22 28 22 22 Z'), c, 3);
      },
      top(g, c, back) {
        cel(g, P(back
          ? 'M19 27 Q16 9 33 8 Q49 8 48 24 L44 32 Q38 38 30 38 Q21 37 19 27 Z'
          : 'M19 31 Q15 9 34 8 Q50 8 48 25 L46 30 Q45 19 38 15 Q34 22 26 23 Q24 27 24 33 L21 37 Z'), c, 3);
        shine(g, c, [23, 16], [29, 11], [36, 10]);
        if (back) {
          cel(g, P('M28 17 Q42 13 43 26 Q48 40 41 54 L39 47 L35 52 Q36 42 31 38 Q24 28 28 17 Z'), c, 3);
          shine(g, c, [30, 23], [33, 31]);
          line(g, c[1], 1.3, [37, 22], [41, 34], [39, 45]);
          cel(g, oval(33, 16, 5, 3), C.red, 1.2, 1.3);
        } else {
          cel(g, P('M45 22 Q50 30 46 39 Q43 33 44 24 Z'), c, 1.4, 1.4);
          cel(g, oval(22, 16, 3, 3.6), C.red, 1.2, 1.3);
        }
      },
    },
    hat: {
      tail(g, c) {
        for (const [x, y, r] of [[21, 36, 4.6], [19, 42, 4.3], [18.5, 48, 4], [18.5, 54, 3.4]]) cel(g, oval(x, y, r, r * 0.9, -0.5), c, 1.8, 1.5);
        cel(g, oval(19, 58, 2.6, 1.8), C.red, 1, 1.2);
        cel(g, P('M17 59 L22 59 L20 65 L17 64 Z'), c, 1, 1.3);
      },
      top(g, c, back) {
        cel(g, P(back ? 'M20 22 Q18 34 28 38 L38 37 Q47 32 46 22 Z' : 'M20 24 Q18 32 22 37 L25 34 L24 28 Q30 20 40 20 L45 22 L47 27 L47 18 Z'), c, 2.4);
        cel(g, oval(33, 18.5, 22, 7.4, -0.06), C.straw, 2.4);
        cel(g, P('M22 18 Q21 4 34 4 Q47 4 45 17 Q34 22 22 18 Z'), C.straw, 3);
        cel(g, P('M22 14 Q34 19 45 13 L45 17 Q34 23 22 18 Z'), C.green, 1.2, 1.3);
        for (const [x, y] of [[27, 8], [33, 7], [39, 9], [14, 19], [50, 17], [24, 23], [42, 23]]) line(g, C.straw[1], 1, [x, y], [x + 2.5, y + 1]);
      },
    },
    long: {
      tail(g, c, back) {
        if (back) return;
        cel(g, P('M24 16 Q11 28 13 44 Q13 56 20 60 Q28 58 26 46 L27 30 Z'), c, 3);
        cel(g, P('M43 18 Q51 30 50 44 Q48 50 44 47 Q45 36 42 28 Z'), c, 2, 1.5);
      },
      top(g, c, back) {
        cel(g, P(back
          ? 'M19 26 Q16 8 33 8 Q50 8 48 26 Q47 38 50 50 L44 49 L43 56 L37 50 L32 57 L27 50 L21 56 L20 49 L14 51 Q18 38 19 26 Z'
          : 'M19 32 Q14 8 34 8 Q51 8 48 27 L45 26 Q43 16 36 15 Q32 22 24 24 Q23 30 24 38 L20 40 Z'), c, 3.4);
        shine(g, c, [23, 17], [29, 11], [37, 10]);
        if (back) {
          shine(g, c, [22, 26], [27, 23], [32, 26], [37, 23], [43, 26]);
          for (const [x, x2] of [[28, 27], [35, 37], [42, 45]]) line(g, c[1], 1.3, [x, 28], [x2, 40], [x - 1, 49]);
        }
        cel(g, oval(back ? 40 : 24, back ? 18 : 15, 3, 2.4, 0.6), C.green, 1, 1.2);
        dot(g, C.gold[2], back ? 39 : 23, back ? 17 : 14, 1.6, 1.6);
      },
    },
  };

  // frame: { stride, lift, bob, swing, blink, noArm, bare } — bare: 두 팔 다 뺀다 (두 손 휘두르기)
  // o: { wear: 옷, bag: 가방 단계, hold: 손 (0,0) 에서 위로 도구를 그리는 함수 }
  function person(base, back, f, o) {
    const L = dress(base, o.wear), bag = o.bag || 0;
    return sprite(64, 84, 32, 78, g => {
      const hair = HAIR[L.hair], tint = C[L.tint];
      // 시안의 3등신: 머리는 줄이고 몸통은 올린다. 부품 좌표는 그대로 두고 묶음째 옮긴다
      const group = (px, py, sx, sy, to) => fn => { g.save(); g.translate(px, to + (f.bob || 0)); g.scale(sx, sy); g.translate(-px, -py); fn(); g.restore(); };
      const upper = group(32, 36, 0.93, 0.94, 29), head = group(33, 40, 0.82, 0.78, 30);
      const hold = () => { // 화면 왼쪽 손에 든 도구: 손보다 먼저 그려 손이 자루를 감싼다
        if (!o.hold) return;
        const swing = f.swing || 0;
        g.save();
        g.translate(18 + swing, 61 - (Math.abs(swing) > 1 ? 1 : 0));
        g.rotate(back ? -0.4 : -0.55);
        o.hold(g);
        g.restore();
      };
      head(() => hair.tail && hair.tail(g, tint, back));
      if (!back) upper(() => { packFront(g, bag); if (!f.bare) arm(g, L, 1, -(f.swing || 0)); });
      else if (!f.bare) upper(() => arm(g, L, 1, -(f.swing || 0)));
      legs(g, L, back, f.stride || 0, f.lift || 0);
      upper(() => {
        torso(g, L, back, bag);
        gear(g, L, back);
        if (back) { if (!f.noArm) { hold(); arm(g, L, -1, f.swing || 0); } packBack(g, bag); }
        else {
          if (bag > 1) {
            strap(g, C.strap[0], 3.4, [26, 39], [28, 46], [30, 52]);
            strap(g, C.strap[0], 2.4, [41, 39], [42, 49]);
          } else if (bag) strap(g, C.strap[0], 2.4, [27, 39], [34, 46], [41, 53]);
          if (!f.noArm) { hold(); arm(g, L, -1, f.swing || 0); }
        }
        scarf(g, L, back);
        if (L.wear === 'armor') for (const x of [22.5, 42.5]) cel(g, oval(x, 41, 6, 4.8), C.metal, 2, 1.5); // 어깨받이는 팔 위에
      });
      head(() => {
        if (back) cel(g, P('M28 30 Q40 28 44 34 L37 40 L30 38 Z'), C.skin, 2);
        else face(g, L, f.blink);
        hair.top(g, tint, back);
      });
      if (back && L.hair === 'long') upper(() => { g.translate(0, 4); packBack(g, bag); }); // 긴 머리에 배낭이 묻히지 않게
      head(() => {
        if (back && L.hair !== 'long') { // 돌아선 옆얼굴 조금
          cel(g, P('M45 24 Q50 29 47 35 L43 38 Q45 31 43 27 Z'), C.skin, 1.4, 1.3);
          cel(g, oval(43.5, 29.5, 2.4, 3), C.skin, 1.1, 1.2);
        }
        if (L.hair === 'hat' && back) hair.tail(g, tint, back);
      });
    });
  }
  const WALK = [{ stride: 3, swing: -3 }, { lift: -1, bob: -2 }, { stride: -3, swing: 3 }, { lift: 1, bob: -2 }];
  const hero = (L, o = {}) => Object.fromEntries([['front', false], ['back', true]].map(([name, back]) => [name, {
    walk: WALK.map(f => person(L, back, f, o)),
    idle: [person(L, back, {}, o), person(L, back, { bob: 1 }, o)],
    blink: person(L, back, { blink: true }, o),
    work: person(L, back, { noArm: true, stride: 2 }, o),
    bare: person(L, back, { noArm: true, bare: true, stride: 2 }, o),
  }]));

  return { OUT, C, rnd, noise, make, P, oval, poly, cel, line, strap, dot, sprite, LOOKS, hero, dress };
})();

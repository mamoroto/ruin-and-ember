'use strict';
// 안개 무늬와 난수. 세상 그림은 world.js, 사람은 art.js, 아이콘·카드는 icons.js (외부 에셋 없음)
const ART = (() => {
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

  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));

  // ── 안개 무늬 ──
  const FOG = ['#0e1122', '#13182d', '#1a2039', '#232c49'].map(rgb);
  const fogColor = (x, y) => {
    const t = noise(x, y, 50, 31) * 0.62 + noise(x, y, 16, 32) * 0.38 + (bayer(x, y) - 0.5) * 0.14;
    return FOG[t < 0.4 ? 0 : t < 0.55 ? 1 : t < 0.7 ? 2 : 3];
  };

  return {
    rnd, noise, bayer, fogColor,
    OUTFITS: [{ name: '검정 점퍼' }, { name: '갈색 재킷' }, { name: '회색 점퍼' }, { name: '자주 재킷' }, { name: '크림 니트' }, { name: '민트 점퍼' }], // HD.LOOKS 와 같은 차례
  };
})();

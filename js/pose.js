'use strict';
// 도구를 휘두르는 자세: 순수 계산 (그림은 world.js). 좌표는 발바닥 기준, 오른쪽을 본 모습
const Pose = (() => {
  const BONE = 10.5, STEPS = 24; // 위팔·아래팔 길이, 한 바퀴를 나누는 그림 수
  // [손 x, 손 y, 도구 각도(0 = 위)]: 치켜듦 → 중간 → 내리침. front = 이쪽을 볼 때, back = 등질 때
  const TRACKS = {
    chop: { two: true, lean: 0.13, front: [[-17, -49, -0.75], [3, -54, 0.5], [15, -32, 2.05]], back: [[-17, -47, -1.15], [-3, -63, 0.05], [18, -43, 1.45]] },
    slash: { lean: 0.12, front: [[-16, -50, -1.2], [6, -55, 0.5], [14, -31, 2.4]], back: [[-18, -46, -1.5], [-2, -62, -0.1], [18, -42, 1.7]] },
    hammer: { lean: 0.09, front: [[-11, -50, -0.5], [6, -49, 0.6], [14, -33, 1.75]], back: [[-15, -50, -0.9], [-2, -58, 0.1], [17, -43, 1.45]] },
    punch: { lean: 0.13, front: [[-14, -39, 0], [4, -43, 0], [24, -40, 0]], back: [[-15, -40, 0], [1, -47, 0], [22, -50, 0]] },
    reach: { two: true, lean: 0.17, front: [[-2, -40, 0], [12, -39, 0], [21, -24, 0]], back: [[-6, -40, 0], [8, -47, 0], [20, -44, 0]] },
    // 전동 장비: 앞으로 겨눠 밀어 넣으며 잘게 떤다
    cut: { two: true, lean: 0.14, front: [[8, -38, 1.7], [12, -35, 1.85], [17, -31, 2.05]], back: [[6, -47, 1.1], [10, -45, 1.3], [16, -42, 1.45]] },
    // 삽: 퍼 올린 흙을 뒤로 젖혔다가 앞 땅에 꽂는다 (각도 π = 아래)
    // 활: 앞손은 활을 뻗어 들고, 뒷손은 시위를 당겼다 놓는다
    shoot: { two: true, bow: true, lean: 0.03, front: [[19, -42, 0.06], [20, -42, 0.03], [21, -42, 0]], back: [[17, -48, 0.12], [18, -48, 0.06], [19, -48, 0]] },
    dig: { two: true, lean: 0.19, front: [[-4, -45, 1.5], [9, -41, 2.45], [15, -27, 2.85]], back: [[-6, -48, 1.3], [8, -48, 2.2], [18, -38, 2.6]] },
  };
  const ease = t => t * t * (3 - 2 * t);

  // u: 0 = 맞는 순간. 튕김 → 들어 올림 → 뒤로 살짝 더 → 내리침(점점 빠르게). 1 = 내려친 정도
  function amount(u) {
    if (u < 0.16) return 1 - 0.12 * Math.sin((u / 0.16) * Math.PI);
    if (u < 0.62) return 1 - ease((u - 0.16) / 0.46);
    if (u < 0.76) return -0.07 * Math.sin(((u - 0.62) / 0.14) * Math.PI);
    return ((u - 0.76) / 0.24) ** 2;
  }
  // 공격은 누르는 순간 맞으므로 바로 내리치고 되돌아온다. k: 0 → 1
  const attack = k => (k < 0.22 ? 0.8 + (Math.max(0, k) / 0.22) * 0.1999 : (Math.min(1, k) - 0.22) / 0.78 * 0.5);

  function hand(name, up, s) { // 세 자리를 지나는 곡선
    const [a, m, b] = TRACKS[name][up ? 'back' : 'front'];
    return [0, 1, 2].map(i => (1 - s) ** 2 * a[i] + 2 * s * (1 - s) * (2 * m[i] - (a[i] + b[i]) / 2) + s * s * b[i]);
  }
  // 어깨와 손에서 팔꿈치를 찾는다. 손이 멀면 어깨가 따라 나간다
  function solve(shoulder, to) {
    let [sx, sy] = shoulder, d = Math.hypot(to[0] - sx, to[1] - sy) || 0.01;
    const ux = (to[0] - sx) / d, uy = (to[1] - sy) / d, most = BONE * 2 - 0.4;
    if (d > most) { sx = to[0] - ux * most; sy = to[1] - uy * most; d = most; }
    const h = Math.sqrt(Math.max(0, BONE * BONE - (d / 2) ** 2)), mx = sx + (ux * d) / 2, my = sy + (uy * d) / 2;
    const one = [mx - uy * h, my + ux * h], two = [mx + uy * h, my - ux * h];
    const score = p => p[1] - 0.7 * p[0]; // 팔꿈치는 아래·뒤쪽으로 굽는다
    return [[sx, sy], score(one) > score(two) ? one : two, [to[0], to[1]]];
  }
  function pose(name, up, u) {
    const t = TRACKS[name], s = amount(u), [x, y, angle] = hand(name, up, s);
    const lean = (s - 0.4) * t.lean, hit = u < 0.12 ? 1 - u / 0.12 : 0;
    const sy = 1 - 0.06 * hit + (s < 0.05 ? 0.02 : 0); // 맞는 순간 눌리고, 치켜들면 늘어난다
    const shoulder = (px, py) => [px + 44 * lean, py * sy];
    const near = solve(shoulder(-9 + (up ? 3 : 6) * s, -44 + (up ? 0 : 2 * s)), [x, y]);
    const far = t.two ? solve(shoulder(10 + 3 * s, -44 + (up ? 0 : 2 * s)), t.bow ? [x - 6 - 14 * (1 - s), y + 1] : [x + 7 * Math.sin(angle), y - 7 * Math.cos(angle)]) : null;
    return { s, angle, near, far, lean, sy, under: up && (s > 0.5 || !!t.bow) }; // under: 몸 뒤에 그린다
  }
  // 새 그림(refart)은 장면 몇 장으로 그린다: 한 바퀴 중 어느 장면인가 (u = 0 이 맞는 순간)
  const scene = (name, u) => {
    if (name === 'reach') return 'crouch';
    if (name === 'cut') return 'strike';
    if (name === 'shoot') return 'idle';
    if (u < 0.25 || u >= 0.92) return 'strike';
    return u < 0.55 || name === 'punch' ? 'idle' : 'raise';
  };
  return { BONE, STEPS, TRACKS, amount, attack, hand, pose, scene };
})();
if (typeof module !== 'undefined') module.exports = Pose;

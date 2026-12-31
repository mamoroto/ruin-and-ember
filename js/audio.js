'use strict';
// 효과음은 녹음 파일(SAMPLES)과 Web Audio 합성(SOUNDS). 브라우저 정책상 첫 클릭에서 unlock() 해야 소리가 난다.
const SFX = (() => {
  let ac = null, bus = null, hiss = null;

  function out(vol, at, dur, attack = 0, into = bus) {
    const g = ac.createGain();
    if (attack) {
      g.gain.setValueAtTime(0.001, at);
      g.gain.exponentialRampToValueAtTime(vol, at + attack);
    } else g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + dur);
    g.connect(into);
    return g;
  }
  function tone(freq, dur, { type = 'square', vol = 0.07, to = freq, delay = 0, attack = 0, cut = 0, into } = {}) {
    const at = ac.currentTime + delay, o = ac.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, at);
    o.frequency.exponentialRampToValueAtTime(to, at + dur);
    let src = o;
    if (cut) { // 높은 소리를 깎아 목소리·신음처럼
      const low = ac.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = cut;
      src = o.connect(low);
    }
    src.connect(out(vol, at, dur, attack, into));
    o.start(at);
    o.stop(at + dur);
  }
  function noise(dur, { freq = 1000, to = freq, q = 1, kind = 'bandpass', vol = 0.15, delay = 0, attack = 0 } = {}) {
    const at = ac.currentTime + delay;
    const src = ac.createBufferSource(), filter = ac.createBiquadFilter();
    src.buffer = hiss;
    filter.type = kind;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freq, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + dur);
    src.connect(filter).connect(out(vol, at, dur, attack));
    src.start(at, Math.random() * (hiss.duration - dur));
    src.stop(at + dur);
  }
  const jingle = (notes, gap, opt) => notes.forEach((f, i) => tone(f, gap * 1.6, { ...opt, delay: i * gap }));

  // ── 겹쳐 쓰는 소리 조각 ──
  const vary = (n, r = 0.1) => n * (1 - r + Math.random() * r * 2); // 같은 소리가 기계처럼 되풀이되지 않게
  const crackle = (count, span, { freq, vol, delay = 0 }) => { // 잘게 부서지는 '바스락·우지직'
    for (let i = 0; i < count; i++) noise(0.012, { freq: vary(freq, 0.5), vol: vary(vol, 0.5), q: 3, delay: delay + Math.random() * span });
  };
  const chop = p => { // 도끼질. p 가 낮을수록 굵은 나무
    noise(0.02, { freq: 3800 * p, vol: 0.3, kind: 'highpass' });                    // 날이 박히는 '착'
    noise(0.09, { freq: 720 * p, vol: 0.45, q: 2.5 });                             // 몸통 '턱'
    tone(165 * p, 0.15, { type: 'sine', vol: 0.36, to: 60 * p });                   // 묵직한 울림
    tone(415 * p, 0.09, { type: 'triangle', vol: 0.12, to: 350 * p, delay: 0.005 }); // 나뭇결 공명
    crackle(4, 0.09, { freq: 2200 * p, vol: 0.16, delay: 0.03 });                   // 쪼개짐
    noise(0.3, { freq: 5200, vol: 0.05, kind: 'highpass', attack: 0.08, delay: 0.05 }); // 잎 흔들림
  };
  const swish = p => noise(0.11, { freq: 500 * p, to: 2600 * p, q: 1.4, vol: 0.2, attack: 0.07 }); // 휘두르는 바람
  const thwack = (p, delay) => { // 몸에 박히는 둔탁한 타격
    noise(0.08, { freq: 1000 * p, vol: 0.42, kind: 'lowpass', delay });
    tone(155 * p, 0.13, { type: 'sine', vol: 0.38, to: 52, delay });
    noise(0.045, { freq: 2600 * p, vol: 0.16, q: 3, delay: delay + 0.012 });
  };
  const drop = delay => { // 핏방울 '똑'
    tone(vary(900, 0.2), 0.07, { type: 'sine', vol: 0.15, to: 300, delay });
    noise(0.03, { freq: 2200, vol: 0.07, delay: delay + 0.05 });
  };
  const beat = (delay, vol) => { // 두근. 작은 스피커에서도 들리게 한 옥타브 위를 겹친다
    for (const [late, k] of [[0, 1], [0.17, 0.7]]) {
      tone(62, 0.13, { type: 'sine', vol: vol * k, to: 40, delay: delay + late });
      tone(124, 0.09, { type: 'triangle', vol: vol * k * 0.4, to: 80, delay: delay + late });
    }
  };

  const SOUNDS = {
    // ── 발소리: 밟는 땅마다 ──
    step: () => { noise(0.07, { freq: vary(1500, 0.3), vol: 0.07, q: 0.9 }); noise(0.04, { freq: vary(500), vol: 0.08, kind: 'lowpass' }); }, // 풀 '사박'
    step_sand: () => noise(0.12, { freq: vary(2600, 0.25), to: 900, vol: 0.06, q: 0.6, attack: 0.02 }),
    step_snow: () => { crackle(5, 0.07, { freq: 1900, vol: 0.09 }); noise(0.08, { freq: 800, vol: 0.06, attack: 0.02 }); }, // 뽀드득
    step_wood: () => { tone(vary(190), 0.07, { type: 'triangle', vol: 0.1, to: 90 }); noise(0.025, { freq: 1200, vol: 0.06 }); },
    step_water: () => { noise(0.16, { freq: vary(1300, 0.3), to: 400, q: 1.6, vol: 0.14 }); tone(vary(700, 0.3), 0.06, { type: 'sine', vol: 0.05, to: 1300, delay: 0.05 }); }, // 첨벙
    // ── 둘레 소리 ──
    cricket: () => { const f = vary(4300, 0.03); for (let i = 0; i < 4; i++) tone(f, 0.03, { type: 'sine', vol: 0.025, delay: i * 0.055 }); },
    bird: () => { // 산새 셋 중 하나: 짹짹 · 또르르 · 뻐꾹
      const f = vary(3000, 0.12), kind = (Math.random() * 3) | 0, say = (freq, to, dur, delay, vol = 0.04) => tone(freq, dur, { type: 'sine', vol, to, delay, attack: dur * 0.2 });
      if (kind === 0) for (let i = 0; i < 3; i++) { say(f, f * 1.55, 0.07, i * 0.2); say(f * 1.55, f * 1.1, 0.06, i * 0.2 + 0.07, 0.03); }
      else if (kind === 1) for (let i = 0; i < 12; i++) say(f * (i % 2 ? 1.22 : 1) * (1 - i * 0.008), f * (i % 2 ? 1.18 : 1.05), 0.032, i * 0.038, 0.032);
      else for (const late of [0, 0.95]) { say(f * 0.33, f * 0.325, 0.2, late, 0.06); say(f * 0.264, f * 0.258, 0.36, late + 0.3, 0.06); }
    },
    rain: () => { if (buffers.rain_loop) return; noise(0.55, { freq: 5200, vol: 0.05, kind: 'highpass', attack: 0.2 }); crackle(6, 0.4, { freq: 3600, vol: 0.05 }); },
    gale: () => { noise(0.7, { freq: vary(400, 0.4), to: vary(900, 0.4), q: 1.2, vol: 0.16, attack: 0.3 }); noise(0.5, { freq: 4800, vol: 0.07, kind: 'highpass', attack: 0.2 }); },
    fire: () => crackle(2, 0.1, { freq: 1700, vol: 0.12 }), // 장작 '타닥'
    // ── 불·덫·보상·단추 ──
    light: () => { noise(0.4, { freq: 300, to: 2400, q: 0.8, vol: 0.3, attack: 0.15 }); crackle(8, 0.35, { freq: 2200, vol: 0.14, delay: 0.1 }); }, // 화르륵
    trapped: () => { // 철컥! 덫이 다문다
      noise(0.04, { freq: 4200, vol: 0.6, kind: 'highpass' });
      for (const f of [1730, 2610]) tone(f, 0.22, { type: 'square', vol: 0.05, to: f * 0.97 });
      tone(120, 0.18, { type: 'sine', vol: 0.45, to: 45, delay: 0.01 });
      crackle(4, 0.08, { freq: 2600, vol: 0.2, delay: 0.03 });
    },
    reward: () => { // 상자가 삐걱 열리고 → 오르는 가락 → 반짝임
      tone(170, 0.22, { type: 'sawtooth', vol: 0.07, to: 260, cut: 900, attack: 0.04 });
      noise(0.08, { freq: 700, vol: 0.2, delay: 0.2 });
      [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => {
        tone(f, 0.45, { type: 'triangle', vol: 0.11, delay: 0.24 + i * 0.07 });
        tone(f * 2.01, 0.3, { type: 'sine', vol: 0.035, delay: 0.24 + i * 0.07 });
      });
      noise(0.9, { freq: 7000, vol: 0.06, kind: 'highpass', attack: 0.25, delay: 0.6 });
      for (let i = 0; i < 7; i++) tone(vary(2600, 0.3), 0.12, { type: 'sine', vol: 0.045, delay: 0.7 + i * 0.09 });
    },
    click: () => tone(vary(1150, 0.05), 0.035, { type: 'triangle', vol: 0.06, to: 800 }),
    // ── 벌목 ──
    tree: () => chop(vary(1)),
    oldtree: () => chop(vary(0.72)),
    fell: () => { // 우지끈 → 넘어가며 바람 → 쿵 → 잎과 잔가지
      tone(vary(200), 0.3, { type: 'sawtooth', vol: 0.07, to: 80, cut: 900, attack: 0.05 });
      crackle(10, 0.28, { freq: 1600, vol: 0.24 });
      noise(0.28, { freq: 400, to: 1800, vol: 0.14, attack: 0.2, delay: 0.06 });
      tone(95, 0.36, { type: 'sine', vol: 0.5, to: 34, delay: 0.32 });
      noise(0.3, { freq: 280, vol: 0.5, kind: 'lowpass', delay: 0.32 });
      noise(0.55, { freq: 4200, vol: 0.09, kind: 'highpass', delay: 0.34 });
      crackle(8, 0.3, { freq: 2600, vol: 0.14, delay: 0.36 });
    },
    // ── 전동 장비·탈것 ──
    saw: () => { // 부르릉 톱날 + 나무 갈리는 소리
      for (const [f, v] of [[92, 0.14], [186, 0.08]]) tone(vary(f, 0.05), 0.34, { type: 'sawtooth', vol: v, to: f * 1.25, cut: 1600, attack: 0.03 });
      noise(0.3, { freq: 3400, q: 1.5, vol: 0.2, attack: 0.04 });
      crackle(8, 0.3, { freq: 2200, vol: 0.2 });
    },
    drill: () => { // 다다다 내려찍기 + 돌 튀는 소리
      for (let i = 0; i < 5; i++) { tone(120, 0.04, { type: 'square', vol: 0.11, to: 60, delay: i * 0.065 }); noise(0.035, { freq: 2600, vol: 0.2, delay: i * 0.065 + 0.01 }); }
      crackle(5, 0.3, { freq: 3800, vol: 0.14 });
    },
    mount: () => { tone(70, 0.3, { type: 'sawtooth', vol: 0.12, to: 150, cut: 700, attack: 0.05 }); noise(0.12, { freq: 900, vol: 0.14 }); },
    // ── 공격 ──
    mob: () => { const p = vary(1, 0.12); swish(p); thwack(p, 0.05); }, // 맨손·도끼
    stab: () => { // 창
      const p = vary(1, 0.12);
      swish(p * 1.4);
      noise(0.06, { freq: 4200 * p, to: 1500, q: 4, vol: 0.26, delay: 0.05 });
      thwack(p * 1.15, 0.06);
    },
    slash: () => { // 검: 베는 소리 + 쇳소리 '챙'
      const p = vary(1, 0.08);
      swish(p * 1.8);
      noise(0.14, { freq: 6000 * p, to: 1400, q: 2, vol: 0.3, delay: 0.05 });
      for (const f of [2350, 3720]) tone(f * p, 0.24, { type: 'triangle', vol: 0.05, to: f * p * 0.96, delay: 0.05 });
      thwack(p, 0.07);
    },
    crit: () => { // 치명타·협공: 무기 소리 위에 얹는다
      noise(0.18, { freq: 800, vol: 0.4, delay: 0.05 });
      tone(110, 0.28, { type: 'square', vol: 0.12, to: 38, delay: 0.05 });
      tone(1500, 0.18, { type: 'triangle', vol: 0.1, to: 900, delay: 0.07 });
      crackle(4, 0.07, { freq: 3200, vol: 0.2, delay: 0.06 });
    },
    // ── 괴물마다 다른 마지막 소리 ──
    die_wolf: () => { // 깨갱! → 풀썩
      const p = vary(1, 0.08);
      tone(760 * p, 0.13, { type: 'sawtooth', vol: 0.12, to: 420 * p, cut: 2400, attack: 0.01 });
      tone(640 * p, 0.22, { type: 'sawtooth', vol: 0.1, to: 190 * p, cut: 1800, delay: 0.16 });
      noise(0.2, { freq: 500, vol: 0.3, kind: 'lowpass', delay: 0.38 });
      tone(80, 0.18, { type: 'sine', vol: 0.36, to: 40, delay: 0.38 });
    },
    die_boar: () => { // 꿰에엑 → 쿵
      const p = vary(1, 0.08);
      tone(420 * p, 0.14, { type: 'sawtooth', vol: 0.13, to: 880 * p, cut: 2600, attack: 0.02 });
      tone(880 * p, 0.3, { type: 'sawtooth', vol: 0.12, to: 240 * p, cut: 2200, delay: 0.13 });
      tone(130, 0.35, { type: 'square', vol: 0.08, to: 70, cut: 600, delay: 0.1 });
      noise(0.3, { freq: 360, vol: 0.45, kind: 'lowpass', delay: 0.44 });
      tone(70, 0.28, { type: 'sine', vol: 0.45, to: 32, delay: 0.44 });
    },
    die_deer: () => { // 가늘게 우는 소리 → 풀밭에 쓰러짐
      const p = vary(1, 0.06);
      tone(980 * p, 0.28, { type: 'triangle', vol: 0.1, to: 720 * p, attack: 0.05 });
      tone(730 * p, 0.42, { type: 'sine', vol: 0.09, to: 330 * p, delay: 0.24, attack: 0.04 });
      noise(0.22, { freq: 900, vol: 0.2, q: 0.6, delay: 0.62 });
      tone(90, 0.16, { type: 'sine', vol: 0.28, to: 45, delay: 0.62 });
    },
    die_ghoul: () => { // 낮은 신음 → 흙처럼 부스러짐
      const p = vary(1, 0.1);
      tone(150 * p, 0.62, { type: 'sawtooth', vol: 0.14, to: 55 * p, cut: 700, attack: 0.1 });
      tone(226 * p, 0.5, { type: 'square', vol: 0.05, to: 80 * p, cut: 900, attack: 0.12, delay: 0.05 });
      noise(0.45, { freq: 800, to: 200, vol: 0.2, kind: 'lowpass', delay: 0.35 });
      crackle(10, 0.35, { freq: 900, vol: 0.16, delay: 0.4 });
    },
    die_golem: () => { // 갈라짐 → 돌무더기가 쿵, 쿵, 쿵
      noise(0.04, { freq: 3000, vol: 0.45, kind: 'highpass' });
      tone(70, 0.7, { type: 'sawtooth', vol: 0.12, to: 30, cut: 400, attack: 0.08 });
      crackle(18, 0.6, { freq: 900, vol: 0.28, delay: 0.1 });
      [0.18, 0.34, 0.52].forEach((delay, i) => {
        tone(95 - i * 14, 0.22, { type: 'sine', vol: 0.45, to: 34, delay });
        noise(0.14, { freq: 420, vol: 0.34, kind: 'lowpass', delay });
      });
    },
    die_boss: () => { // 긴 포효 → 무너져 내림 → 땅울림
      tone(240, 1.1, { type: 'sawtooth', vol: 0.16, to: 46, cut: 1100, attack: 0.15 });
      tone(182, 1.2, { type: 'square', vol: 0.08, to: 40, cut: 800, attack: 0.2 });
      noise(1, { freq: 700, to: 90, vol: 0.4, kind: 'lowpass', delay: 0.5 });
      crackle(16, 0.7, { freq: 1100, vol: 0.24, delay: 0.7 });
      tone(55, 0.9, { type: 'sine', vol: 0.55, to: 28, delay: 0.95 });
    },
    die_bat: () => { // 찍, 찍 → 파닥파닥
      const p = vary(1, 0.08);
      tone(3200 * p, 0.07, { type: 'square', vol: 0.11, to: 1900 * p });
      tone(2600 * p, 0.09, { type: 'square', vol: 0.09, to: 1200 * p, delay: 0.08 });
      for (const delay of [0.16, 0.24, 0.31]) noise(0.035, { freq: 1500, vol: 0.4, q: 0.8, delay });
    },
    die_archer: () => { // 뼈가 와르르, 마지막에 해골 '톡'
      for (const delay of [0, 0.06, 0.11, 0.19, 0.25, 0.34]) {
        tone(vary(820, 0.35), 0.045, { type: 'triangle', vol: 0.16, to: 500, delay });
        noise(0.016, { freq: vary(2800), vol: 0.2, delay });
      }
      tone(260, 0.1, { type: 'triangle', vol: 0.18, to: 150, delay: 0.44 });
    },
    die_bomber: () => { // 벌레가 '퍽' 하고 으깨짐
      noise(0.12, { freq: 1400, to: 220, q: 2, vol: 0.45 });
      tone(230, 0.14, { type: 'sine', vol: 0.34, to: 55 });
      noise(0.2, { freq: 600, to: 1700, q: 4, vol: 0.18, delay: 0.1, attack: 0.03 });
      tone(1500, 0.3, { type: 'sine', vol: 0.04, to: 300, delay: 0.14 });
    },
    die_spider: () => { // 치이익 바람 빠짐 → 다리가 오그라듦
      noise(0.42, { freq: 5200, to: 1400, q: 0.9, vol: 0.4, attack: 0.03 });
      tone(520, 0.2, { type: 'sawtooth', vol: 0.12, to: 160, cut: 1200 });
      crackle(8, 0.28, { freq: 3000, vol: 0.22, delay: 0.2 });
      noise(0.1, { freq: 500, vol: 0.34, kind: 'lowpass', delay: 0.42 });
    },
    die_frog: () => { // 개골… 하고 찰박
      const p = vary(1, 0.1);
      for (const delay of [0, 0.11]) tone(310 * p, 0.08, { type: 'square', vol: 0.12, to: 190 * p, cut: 1100, delay });
      noise(0.14, { freq: 900, to: 300, q: 1.6, vol: 0.35, delay: 0.2 });
    },
    // ── 다침·피·치료 ──
    hurt: () => { // 맞는 충격 + '윽'
      const p = vary(1, 0.1);
      noise(0.09, { freq: 600, vol: 0.45, kind: 'lowpass' });
      tone(130, 0.13, { type: 'sine', vol: 0.36, to: 48 });
      noise(0.03, { freq: 2400, vol: 0.2, q: 2 });
      tone(250 * p, 0.24, { type: 'sawtooth', vol: 0.24, to: 115 * p, cut: 850, delay: 0.03, attack: 0.02 });
    },
    bleed: () => { // 피가 나기 시작: 찢김 → 질척 → 똑똑 → 두근
      noise(0.13, { freq: 3200, to: 900, q: 3, vol: 0.2, delay: 0.08 });
      noise(0.2, { freq: 900, to: 250, q: 5, vol: 0.34, delay: 0.14 });
      drop(0.3);
      drop(0.46);
      beat(0.56, 0.3);
    },
    drip: () => { drop(0); beat(0.3, 0.2); }, // 피가 나는 동안 되풀이
    bandage: () => { // 천 찢고 → 세 번 감고 → 매듭 → 한숨 돌림
      noise(0.14, { freq: 2400, to: 5600, q: 0.8, vol: 0.5, attack: 0.02 });
      crackle(9, 0.12, { freq: 3800, vol: 0.45 });
      [0.2, 0.38, 0.56].forEach((delay, i) => noise(0.17, { freq: 700 + i * 250, to: 2200 + i * 250, q: 0.7, vol: 0.55, attack: 0.09, delay }));
      noise(0.05, { freq: 900, q: 2, vol: 0.7, delay: 0.76 });
      crackle(3, 0.05, { freq: 1500, vol: 0.35, delay: 0.79 });
      [660, 880, 1320].forEach((f, i) => tone(f, 0.36, { type: 'sine', vol: 0.12, attack: 0.03, delay: 0.86 + i * 0.07 }));
    },
    heal: () => { // 동료를 살리는 동안 되풀이: 천 스치는 소리 + 작은 울림
      noise(0.16, { freq: 900, to: 2400, q: 0.7, vol: 0.22, attack: 0.07 });
      tone(vary(660, 0.05), 0.16, { type: 'sine', vol: 0.09, to: 990, delay: 0.04 });
    },
    // ── 그 밖 ──
    rock: () => { // 곡괭이가 돌에: '딱' → 묵직한 '턱' → 돌가루
      const p = vary(1, 0.1);
      noise(0.012, { freq: 2600 * p, vol: 0.34, kind: 'highpass' });
      noise(0.09, { freq: 950 * p, vol: 0.42, q: 1.6 });
      tone(190 * p, 0.1, { type: 'sine', vol: 0.34, to: 75 * p });
      crackle(5, 0.14, { freq: 1500 * p, vol: 0.14, delay: 0.04 });
    },
    rubble: () => { // 바위가 갈라져 와르르
      noise(0.35, { freq: 520, to: 120, vol: 0.5, kind: 'lowpass' });
      tone(85, 0.3, { type: 'sine', vol: 0.42, to: 36 });
      crackle(14, 0.42, { freq: 1300, vol: 0.24 });
      for (const delay of [0.1, 0.2, 0.33]) noise(0.06, { freq: vary(700, 0.3), vol: 0.24, delay });
    },
    orebreak: () => { // 광석 덩이가 '쩡' 떨어져 나와 차르르
      noise(0.03, { freq: 4600, vol: 0.4, kind: 'highpass' });
      for (const [f, v] of [[880, 0.12], [1320, 0.09], [1760, 0.06], [2640, 0.04]]) tone(f, 0.6, { type: 'sine', vol: v, to: f * 0.99 });
      tone(110, 0.2, { type: 'sine', vol: 0.3, to: 45, delay: 0.02 });
      crackle(9, 0.36, { freq: 4200, vol: 0.14, delay: 0.1 });
    },
    crunch: () => { noise(0.07, { freq: 2400, q: 0.6, vol: 0.28 }); noise(0.09, { freq: 1400, q: 0.7, vol: 0.22, delay: 0.06 }); }, // 자갈 밟는 소리
    bush: () => noise(0.12, { freq: 2200, vol: 0.12 }),
    debris: () => { noise(0.1, { freq: 900, vol: 0.2 }); tone(140, 0.08, { to: 100 }); },
    dirt: () => { noise(0.11, { freq: 650, q: 0.8, vol: 0.3 }); tone(130, 0.07, { type: 'triangle', vol: 0.16, to: 80 }); }, // 흙에 꽂는 소리
    till: () => { noise(0.2, { freq: 900, to: 400, vol: 0.2 }); jingle([392, 523], 0.09, { type: 'triangle', vol: 0.1 }); },
    fill: () => { noise(0.22, { freq: 500, vol: 0.34 }); tone(100, 0.18, { type: 'triangle', vol: 0.22, to: 55 }); },
    build: () => { // 뚝-딱
      tone(220, 0.07, { type: 'triangle', vol: 0.3, to: 110 });
      noise(0.05, { freq: 1500, vol: 0.2 });
      tone(330, 0.06, { type: 'triangle', vol: 0.22, to: 160, delay: 0.13 });
      noise(0.04, { freq: 2600, vol: 0.15, delay: 0.13 });
    },
    wolf: () => { tone(300, 0.12, { type: 'sawtooth', to: 150 }); noise(0.08, { freq: 800 }); },
    craft: () => jingle([440, 554, 659], 0.07),
    smelt: () => { for (const d of [0, 0.21, 0.44]) for (const f of [842, 1348, 2215]) tone(f, 0.3, { type: 'sine', vol: 0.07, delay: d }); noise(0.6, { freq: 5000, vol: 0.08, kind: 'highpass', delay: 0.72 }); },
    upgrade: () => jingle([523, 659, 784, 1047], 0.12, { type: 'triangle', vol: 0.14 }),
    built: () => jingle([330, 440, 554, 880], 0.09, { vol: 0.08 }),
    gain: () => tone(880, 0.07, { vol: 0.04, to: 1320 }),
    deny: () => tone(120, 0.12, { vol: 0.06 }),
    event: () => jingle([659, 880, 988, 1319], 0.1, { type: 'triangle', vol: 0.12 }),
    howl: () => {
      tone(280, 0.5, { type: 'sine', vol: 0.12, to: 520 });
      tone(520, 0.9, { type: 'sine', vol: 0.1, to: 240, delay: 0.5 });
    },
    ore: () => { // 곡괭이가 쇳돌에: '챙' 하고 길게 우는 쇳소리, 튀는 조각
      const p = vary(1, 0.06);
      noise(0.01, { freq: 5200, vol: 0.3, kind: 'highpass' });
      for (const [f, v, d] of [[1240, 0.12, 0.42], [1870, 0.07, 0.34], [3310, 0.045, 0.22]]) tone(f * p, d, { type: 'sine', vol: v, to: f * p * 0.995 });
      noise(0.06, { freq: 1100 * p, vol: 0.2, q: 2 });
      for (let i = 0; i < 3; i++) tone(vary(4200, 0.25), 0.07, { type: 'sine', vol: 0.03, delay: 0.1 + i * 0.06 });
    },
    branch: () => { // 마른 가지 '똑' → 바스락
      noise(0.018, { freq: 2600, vol: 0.34, kind: 'highpass' });
      tone(vary(520), 0.05, { type: 'triangle', vol: 0.12, to: 240 });
      crackle(6, 0.13, { freq: 1900, vol: 0.13, delay: 0.03 });
    },
    pebble: () => { // 조약돌 '달그락'
      for (let i = 0; i < 3; i++) {
        tone(vary(900 + i * 260, 0.12), 0.035, { type: 'triangle', vol: 0.09, to: 600, delay: i * 0.055 });
        noise(0.014, { freq: vary(3000), vol: 0.12, delay: i * 0.055 });
      }
    },
    reed: () => noise(0.1, { freq: 3000, vol: 0.12 }),
    place: () => { tone(200, 0.08, { type: 'triangle', vol: 0.25, to: 120 }); noise(0.05, { freq: 900, vol: 0.18 }); },
    break: () => { noise(0.25, { freq: 700, vol: 0.35 }); tone(120, 0.2, { type: 'sawtooth', vol: 0.08, to: 50 }); },
    bash: () => { noise(0.06, { freq: 500, vol: 0.25 }); tone(110, 0.08, { type: 'triangle', vol: 0.2, to: 70 }); },
    shot: () => tone(700, 0.08, { type: 'sawtooth', vol: 0.05, to: 200 }),
    arrow: () => { noise(0.14, { freq: 2600, to: 900, q: 2, vol: 0.16, attack: 0.02 }); tone(230, 0.06, { type: 'triangle', vol: 0.12, to: 150 }); }, // 시위 '퉁'과 바람
    web: () => { noise(0.16, { freq: 1500, to: 400, q: 4, vol: 0.2, attack: 0.04 }); tone(320, 0.1, { type: 'sine', vol: 0.08, to: 180 }); }, // 끈적한 '퓻'
    fuse: () => { noise(0.8, { freq: 4200, to: 6500, q: 1.2, vol: 0.14, attack: 0.2 }); [0, 0.3, 0.55, 0.72].forEach(delay => tone(1100, 0.05, { vol: 0.05, delay })); }, // 치직 + 삑
    smash: () => { const p = vary(1, 0.1); swish(p * 0.7); tone(110 * p, 0.2, { type: 'square', vol: 0.3, to: 40, delay: 0.05 }); noise(0.22, { freq: 520, to: 90, vol: 0.55, kind: 'lowpass', delay: 0.05 }); crackle(4, 0.08, { freq: 2400, vol: 0.2, delay: 0.06 }); }, // 철퇴 '쿵'
    gunshot: () => { noise(0.05, { freq: 2200, vol: 0.6, kind: 'highpass' }); noise(0.3, { freq: 900, to: 120, vol: 0.55, kind: 'lowpass' }); tone(170, 0.12, { type: 'square', vol: 0.25, to: 50 }); },
    cloud: () => { noise(0.5, { freq: 700, to: 260, q: 1.2, vol: 0.28, attack: 0.08 }); tone(210, 0.3, { type: 'sine', vol: 0.18, to: 320 }); }, // 독 구름
    boom: () => { noise(0.5, { freq: 900, to: 90, vol: 0.6, kind: 'lowpass' }); tone(95, 0.45, { type: 'sine', vol: 0.5, to: 30 }); crackle(9, 0.3, { freq: 2200, vol: 0.2, delay: 0.05 }); },
    snap: () => { noise(0.03, { freq: 3600, vol: 0.4, kind: 'highpass' }); crackle(6, 0.1, { freq: 1800, vol: 0.3, delay: 0.02 }); jingle([330, 220], 0.11, { type: 'square', vol: 0.07 }); }, // 뚝 부러지는 느낌
    splash: () => { noise(0.18, { freq: 1800, vol: 0.18 }); noise(0.1, { freq: 700, vol: 0.12, delay: 0.06 }); },
    bite: () => jingle([988, 988, 1319], 0.08, { vol: 0.09 }),
    eat: () => { noise(0.06, { freq: 1300, vol: 0.15 }); noise(0.06, { freq: 1100, vol: 0.15, delay: 0.1 }); },
    learn: () => jingle([523, 784, 1047, 1319], 0.09, { type: 'triangle', vol: 0.14 }),
    goal: () => jingle([784, 1047], 0.12, { type: 'triangle', vol: 0.12 }),
    enter: () => tone(160, 0.14, { type: 'triangle', vol: 0.18, to: 240 }),
    sleep: () => jingle([392, 330, 262], 0.18, { type: 'sine', vol: 0.12 }),
    water: () => { noise(0.3, { freq: 2600, vol: 0.1 }); noise(0.25, { freq: 1500, vol: 0.09, delay: 0.12 }); },
    purr: () => { for (let i = 0; i < 7; i++) noise(0.05, { freq: 240, vol: 0.13, delay: i * 0.07 }); jingle([880, 1175], 0.09, { type: 'sine', vol: 0.05 }); },
    dawn: () => jingle([523, 659, 784], 0.16, { type: 'sine', vol: 0.1 }),
    dodge: () => { noise(0.14, { freq: 2200, vol: 0.14 }); tone(500, 0.12, { type: 'sine', vol: 0.08, to: 160 }); },
    miss: () => tone(900, 0.08, { type: 'sine', vol: 0.08, to: 1400 }),
    drop: () => tone(1500, 0.9, { type: 'sine', vol: 0.09, to: 320 }),
    thud: () => { noise(0.2, { freq: 400, vol: 0.45 }); tone(90, 0.24, { type: 'triangle', vol: 0.3, to: 45 }); },
    revive: () => jingle([523, 784, 1047, 1568], 0.08, { type: 'triangle', vol: 0.14 }),
    down: () => jingle([392, 294, 220], 0.14, { type: 'sawtooth', vol: 0.1 }),
    ping: () => jingle([1175, 1568], 0.09, { type: 'sine', vol: 0.16 }),
    win: () => jingle([523, 659, 784, 1047, 784, 1047], 0.14, { type: 'triangle', vol: 0.15 }),
    lose: () => jingle([392, 330, 262, 196], 0.22, { type: 'triangle', vol: 0.15 }),
  };

  // ── 녹음 효과음: assets/sfx (CC0). 못 불러오면 위 SOUNDS 의 합성음이 대신 난다 ──
  // 소리 이름: 겹쳐 트는 층들. 층 = [파일들(하나를 골라 튼다), 크기, 늦추기(초), 빠르기]
  const SAMPLES = {
    step_wood: [['footstep00 footstep01 footstep09', 0.3]],
    tree: [['chop_a1 chop_a2 chop_a3', 0.65]],
    oldtree: [['chop_a1 chop_a2 chop_a3', 0.7, 0, 0.78]],
    rock: [['mine_a1 mine_a2 mine_a3', 0.6]],
    ore: [['mineore_a1 mineore_a2 mineore_a3', 0.55]],
    pebble: [['pickup_a1 pickup_a2 pickup_a3', 0.45]],
    branch: [['wood_01 wood_02', 0.5, 0, 1.15]],
    rubble: [['stones_03', 0.7], ['stones_01', 0.4, 0.2]],
    orebreak: [['item_gem_04', 0.55], ['stones_04', 0.4]],
    debris: [['item_wood_02 item_wood_03', 0.45]],
    break: [['wood_04', 0.65]],
    bash: [['wood_03 wood_05', 0.5, 0, 0.8]],
    build: [['hammer_a1 hammer_a2 hammer_a3', 0.5]],
    built: [['built_a', 0.55]],
    upgrade: [['upgrade_a', 0.7]],
    smelt: [['smelt_a', 0.65]],
    dodge: [['dash_a', 0.3]],
    reward: [['chest_a', 0.65]], // 상자: 자물쇠 → 삐걱 → 동전 → 종소리
    place: [['bookPlace1 bookPlace2 bookPlace3', 0.6, 0, 0.9]],
    craft: [['item_misc_01 item_misc_04', 0.55], ['metalLatch', 0.3, 0.18]],
    gain: [['handleSmallLeather handleSmallLeather2', 0.3]],
    enter: [['doorOpen_1', 0.55]],
    trapped: [['lock_01', 0.85, 0, 0.8], ['chain_01 chain_02', 0.55, 0.05]],
    snap: [['wood_01', 0.7, 0, 0.8], ['metal_01', 0.35, 0.03]],
    light: [['spell_fire_07', 0.5]],
    bandage: [['cloth1', 0.7], ['cloth2', 0.6, 0.35], ['clothBelt', 0.35, 0.65]],
    slash: [['blade_01 blade_02 blade_03', 0.55]],
    stab: [['knifeSlice knifeSlice2', 0.55]],
    die_wolf: [['creature_hurt_01', 0.7, 0, 1.15]],
    die_boar: [['creature_monster_01', 0.7, 0, 0.85]],
    die_deer: [['creature_misc_03', 0.6, 0, 1.2]],
    die_ghoul: [['creature_die_01', 0.8]],
    die_golem: [['stones_03', 0.8, 0, 0.75], ['stones_01', 0.6, 0.3, 0.7]],
    die_boss: [['creature_roar_03', 0.9, 0, 0.85], ['stones_03', 0.6, 0.7, 0.7]],
    die_bat: [['creature_misc_02', 0.55, 0, 1.6]],
    die_archer: [['item_wood_01', 0.65, 0, 1.2], ['item_wood_02', 0.55, 0.12, 1.3], ['item_wood_03', 0.45, 0.24, 1.1]],
    die_bomber: [['creature_slime_01 creature_slime_02', 0.8]],
    die_spider: [['creature_slime_04', 0.7, 0, 1.2]],
    die_frog: [['creature_slime_04', 0.5, 0, 1.7]],
  };
  const buffers = {};
  function load() {
    if (typeof fetch !== 'function' || !ac.decodeAudioData) return;
    const files = new Set([...Object.values(SAMPLES).flat().flatMap(([list]) => list.split(' ')), 'rain_loop']);
    for (const file of files) {
      fetch(`assets/sfx/${file}.mp3`).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
        .then(data => new Promise((done, fail) => ac.decodeAudioData(data, done, fail)))
        .then(buffer => { buffers[file] = buffer; })
        .catch(() => {}); // 합성음이 대신 난다
    }
  }
  function sample(name) {
    const layers = SAMPLES[name];
    if (!layers || !layers.every(([list]) => list.split(' ').every(f => buffers[f]))) return false;
    for (const [list, vol, delay = 0, rate = 1] of layers) {
      const files = list.split(' '), src = ac.createBufferSource(), gain = ac.createGain();
      src.buffer = buffers[files[(Math.random() * files.length) | 0]];
      src.playbackRate.value = vary(rate, 0.06);
      gain.gain.value = vol;
      src.connect(gain).connect(bus);
      src.start(ac.currentTime + delay);
    }
    return true;
  }

  // ── 빗소리: 창가에서 녹음한 진짜 빗소리(CC0)를 이어 튼다. 못 불러오면 위의 합성음 ──
  // 파일 앞뒤 1초는 되풀이에서 뺀다 (안쪽이 고리라 mp3 앞뒤 빈칸이 안 들린다)
  let pour = null, pourAt = 0;
  const hush = () => { if (pour) pour.src.stop(); pour = null; };
  function rain(on) { // 화면을 그릴 때마다 부른다. 1.5초쯤에 걸쳐 커지고 잦아든다
    const buffer = buffers.rain_loop;
    if (!buffer || ac.state !== 'running') return;
    const step = Math.min(0.1, ac.currentTime - pourAt) * 0.3, goal = on && !muted ? 0.14 : 0;
    pourAt = ac.currentTime;
    if (goal && !pour) {
      pour = { src: ac.createBufferSource(), gain: ac.createGain(), vol: 0 };
      pour.gain.gain.value = 0;
      Object.assign(pour.src, { buffer, loop: true, loopStart: 1, loopEnd: buffer.duration - 1 });
      pour.src.connect(pour.gain).connect(bus);
      pour.src.start(ac.currentTime, 1);
    }
    if (!pour) return;
    pour.gain.gain.value = pour.vol += Math.max(-step, Math.min(step, goal - pour.vol));
    if (!goal && pour.vol <= 0) hush();
  }

  // ── 배경음악: assets/music 의 곡(CC0·Gemini 생성)을 조용히 튼다 (출처는 assets/music/CREDITS.txt) ──
  const TRACKS = { day: ['day', 0.1], night: ['night', 0.07], danger: ['danger', 0.025], cave: ['danger', 0.015] }; // [곡, 크기] 곡마다 녹음 크기가 달라 값이 제각각이다
  const players = {};
  let quiet = false, last = 0;
  try { if (localStorage.getItem('shell-of-a-life-bgm') === null) { const v = localStorage.getItem('ruin-bgm'); if (v !== null) localStorage.setItem('shell-of-a-life-bgm', v); } quiet = localStorage.getItem('shell-of-a-life-bgm') === 'off'; } catch {}
  let muted = false; // 효과음
  try { muted = localStorage.getItem('shell-of-a-life-sfx') === 'off'; } catch {}
  function player(name) {
    const el = new Audio(`assets/music/${name}.mp3`), gain = ac.createGain(); // 게인으로 줄여야 아이폰에서도 크기가 먹는다
    el.loop = true;
    gain.gain.value = 0;
    ac.createMediaElementSource(el).connect(gain);
    gain.connect(ac.destination);
    return { el, gain, vol: 0 };
  }
  function music(mood) { // 화면을 그릴 때마다 부른다. 분위기가 바뀌면 천천히 겹쳐 넘어간다
    if (!ac || ac.state !== 'running') return;
    const step = Math.min(0.1, ac.currentTime - last) * 0.09; // 2초 남짓에 걸쳐
    last = ac.currentTime;
    const track = quiet ? null : TRACKS[mood];
    if (track && !players[track[0]]) players[track[0]] = player(track[0]);
    for (const [name, p] of Object.entries(players)) {
      const goal = track && track[0] === name ? track[1] : 0;
      p.gain.gain.value = p.vol += Math.max(-step, Math.min(step, goal - p.vol));
      if (goal && p.el.paused) p.el.play().catch(() => {}); // 막히면 다음 화면에서 다시
      else if (!goal && p.vol <= 0 && !p.el.paused) p.el.pause();
    }
  }
  if (typeof document === 'object') document.addEventListener('visibilitychange', () => { if (!document.hidden) return; hush(); for (const p of Object.values(players)) p.el.pause(); });

  return {
    music,
    rain,
    get musicOn() { return !quiet; },
    setMusic(on) {
      quiet = !on;
      try { localStorage.setItem('shell-of-a-life-bgm', on ? 'on' : 'off'); } catch {}
    },
    unlock() {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!ac) {
        ac = new Ctx();
        bus = ac.createDynamicsCompressor(); // 겹친 소리가 찢어지지 않게 큰 꼭대기만 누른다
        bus.threshold.value = -10;
        bus.knee.value = 6;
        bus.ratio.value = 4;
        const trim = ac.createGain();
        trim.gain.value = 0.6; // 압축기가 알아서 키우는 만큼 되돌려 예전 음량을 지킨다
        bus.connect(trim);
        trim.connect(ac.destination);
        const room = ac.createConvolver(), wet = ac.createGain(); // 짧은 울림: 소리가 허공에서 뚝 끊기지 않게
        const len = (ac.sampleRate * 0.45) | 0, echo = ac.createBuffer(2, len, ac.sampleRate);
        for (let c = 0; c < 2; c++) {
          const d = echo.getChannelData(c);
          for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
        }
        room.buffer = echo;
        wet.gain.value = 0.14;
        trim.connect(room);
        room.connect(wet);
        wet.connect(ac.destination);
        hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); // 1초짜리 잡음 하나를 돌려 쓴다
        const data = hiss.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        load();
      }
      ac.resume();
    },
    play(name) { if (ac && !muted && SOUNDS[name] && !sample(name)) SOUNDS[name](); },
    get soundOn() { return !muted; },
    setSound(on) {
      muted = !on;
      try { localStorage.setItem('shell-of-a-life-sfx', on ? 'on' : 'off'); } catch {}
    },
  };
})();

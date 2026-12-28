'use strict';
// 효과음은 Web Audio 로 합성. 브라우저 정책상 첫 클릭에서 unlock() 해야 소리가 난다.
const SFX = (() => {
  let ac = null;

  function out(vol, at, dur) {
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + dur);
    g.connect(ac.destination);
    return g;
  }
  function tone(freq, dur, { type = 'square', vol = 0.07, to = freq, delay = 0 } = {}) {
    const at = ac.currentTime + delay, o = ac.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, at);
    o.frequency.exponentialRampToValueAtTime(to, at + dur);
    o.connect(out(vol, at, dur));
    o.start(at);
    o.stop(at + dur);
  }
  function noise(dur, { freq = 1000, vol = 0.15, delay = 0 } = {}) {
    const at = ac.currentTime + delay;
    const buffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(), filter = ac.createBiquadFilter();
    src.buffer = buffer;
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    src.connect(filter).connect(out(vol, at, dur));
    src.start(at);
  }
  const jingle = (notes, gap, opt) => notes.forEach((f, i) => tone(f, gap * 1.6, { ...opt, delay: i * gap }));

  const SOUNDS = {
    tree: () => { noise(0.08, { freq: 600, vol: 0.35 }); tone(180, 0.1, { type: 'triangle', vol: 0.25, to: 90 }); },
    rock: () => { noise(0.05, { freq: 3200, vol: 0.3 }); tone(520, 0.06, { vol: 0.05, to: 300 }); },
    bush: () => noise(0.12, { freq: 2200, vol: 0.12 }),
    debris: () => { noise(0.1, { freq: 900, vol: 0.2 }); tone(140, 0.08, { to: 100 }); },
    build: () => { // 뚝-딱
      tone(220, 0.07, { type: 'triangle', vol: 0.3, to: 110 });
      noise(0.05, { freq: 1500, vol: 0.2 });
      tone(330, 0.06, { type: 'triangle', vol: 0.22, to: 160, delay: 0.13 });
      noise(0.04, { freq: 2600, vol: 0.15, delay: 0.13 });
    },
    wolf: () => { tone(300, 0.12, { type: 'sawtooth', to: 150 }); noise(0.08, { freq: 800 }); },
    craft: () => jingle([440, 554, 659], 0.07),
    built: () => jingle([330, 440, 554, 880], 0.09, { vol: 0.08 }),
    gain: () => tone(880, 0.07, { vol: 0.04, to: 1320 }),
    hurt: () => tone(200, 0.25, { type: 'sawtooth', vol: 0.15, to: 60 }),
    deny: () => tone(120, 0.12, { vol: 0.06 }),
    event: () => jingle([659, 880, 988, 1319], 0.1, { type: 'triangle', vol: 0.12 }),
    howl: () => {
      tone(280, 0.5, { type: 'sine', vol: 0.12, to: 520 });
      tone(520, 0.9, { type: 'sine', vol: 0.1, to: 240, delay: 0.5 });
    },
    ore: () => { noise(0.05, { freq: 3600, vol: 0.28 }); tone(760, 0.09, { type: 'triangle', vol: 0.12, to: 640 }); },
    branch: () => noise(0.07, { freq: 1100, vol: 0.2 }),
    pebble: () => { noise(0.04, { freq: 2800, vol: 0.18 }); tone(400, 0.04, { vol: 0.04, to: 300 }); },
    reed: () => noise(0.1, { freq: 3000, vol: 0.12 }),
    mob: () => { noise(0.07, { freq: 1100, vol: 0.3 }); tone(160, 0.1, { type: 'sawtooth', vol: 0.12, to: 70 }); },
    place: () => { tone(200, 0.08, { type: 'triangle', vol: 0.25, to: 120 }); noise(0.05, { freq: 900, vol: 0.18 }); },
    break: () => { noise(0.25, { freq: 700, vol: 0.35 }); tone(120, 0.2, { type: 'sawtooth', vol: 0.08, to: 50 }); },
    bash: () => { noise(0.06, { freq: 500, vol: 0.25 }); tone(110, 0.08, { type: 'triangle', vol: 0.2, to: 70 }); },
    shot: () => tone(700, 0.08, { type: 'sawtooth', vol: 0.05, to: 200 }),
    die: () => { tone(330, 0.3, { type: 'sawtooth', vol: 0.1, to: 80 }); noise(0.2, { freq: 600, vol: 0.2 }); },
    splash: () => { noise(0.18, { freq: 1800, vol: 0.18 }); noise(0.1, { freq: 700, vol: 0.12, delay: 0.06 }); },
    bite: () => jingle([988, 988, 1319], 0.08, { vol: 0.09 }),
    eat: () => { noise(0.06, { freq: 1300, vol: 0.15 }); noise(0.06, { freq: 1100, vol: 0.15, delay: 0.1 }); },
    learn: () => jingle([523, 784, 1047, 1319], 0.09, { type: 'triangle', vol: 0.14 }),
    goal: () => jingle([784, 1047], 0.12, { type: 'triangle', vol: 0.12 }),
    enter: () => tone(160, 0.14, { type: 'triangle', vol: 0.18, to: 240 }),
    sleep: () => jingle([392, 330, 262], 0.18, { type: 'sine', vol: 0.12 }),
    dawn: () => jingle([523, 659, 784], 0.16, { type: 'sine', vol: 0.1 }),
    dodge: () => { noise(0.14, { freq: 2200, vol: 0.14 }); tone(500, 0.12, { type: 'sine', vol: 0.08, to: 160 }); },
    miss: () => tone(900, 0.08, { type: 'sine', vol: 0.08, to: 1400 }),
    crit: () => { noise(0.14, { freq: 800, vol: 0.4 }); tone(120, 0.22, { type: 'square', vol: 0.16, to: 40 }); tone(1500, 0.1, { type: 'triangle', vol: 0.1, to: 900, delay: 0.02 }); },
    drop: () => tone(1500, 0.9, { type: 'sine', vol: 0.09, to: 320 }),
    thud: () => { noise(0.2, { freq: 400, vol: 0.45 }); tone(90, 0.24, { type: 'triangle', vol: 0.3, to: 45 }); },
    open: () => jingle([659, 831, 988, 1319], 0.07, { type: 'square', vol: 0.08 }),
    heal: () => tone(660, 0.14, { type: 'sine', vol: 0.09, to: 990 }),
    revive: () => jingle([523, 784, 1047, 1568], 0.08, { type: 'triangle', vol: 0.14 }),
    down: () => jingle([392, 294, 220], 0.14, { type: 'sawtooth', vol: 0.1 }),
    ping: () => jingle([1175, 1568], 0.09, { type: 'sine', vol: 0.16 }),
    win: () => jingle([523, 659, 784, 1047, 784, 1047], 0.14, { type: 'triangle', vol: 0.15 }),
    lose: () => jingle([392, 330, 262, 196], 0.22, { type: 'triangle', vol: 0.15 }),
  };

  return {
    unlock() {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      ac = ac || new Ctx();
      ac.resume();
    },
    play(name) { if (ac && SOUNDS[name]) SOUNDS[name](); },
  };
})();

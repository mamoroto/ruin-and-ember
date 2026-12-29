// 도트 팩(assets/night-forest-16px, LICENSE.txt 참고)을 코드 그림 위에 덮어쓴 뒤 main.js 를 켠다.
// 나머지(건물·물건·아이콘·남은 몬스터)는 skin.js 가 assets/cc0 의 팩 그림으로 덮는다.
(() => {
  // 듀얼 그리드: 점을 품은 칸 꼭짓점의 네 칸이 풀인지로 타일 번호(NW 1, NE 2, SW 4, SE 8)와 타일 안 자리를 고른다
  const autotile = (x, y, T, grass) => {
    const vx = Math.floor(x / T + 0.5), vy = Math.floor(y / T + 0.5);
    const mask = grass(vx - 1, vy - 1) | grass(vx, vy - 1) << 1 | grass(vx - 1, vy) << 2 | grass(vx, vy) << 3;
    return [mask, x - (vx - 0.5) * T, y - (vy - 0.5) * T];
  };
  if (typeof document === 'undefined') { module.exports = { autotile }; return; }

  const DIR = 'assets/night-forest-16px/night-forest-16px/';
  const load = (name, base = DIR) => new Promise((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => no(new Error(name));
    i.src = base + name;
  });
  const canvas = (w, h, draw) => {
    const c = HD.make(w, h), g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingEnabled = false;
    draw(g);
    return c;
  };
  const big = (img, s) => canvas(img.width * s, img.height * s, g => g.drawImage(img, 0, 0, img.width * s, img.height * s));
  const mirror = c => canvas(c.width, c.height, g => { g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(c, 0, 0); });
  const pixels = img => canvas(img.width, img.height, g => g.drawImage(img, 0, 0)).getContext('2d').getImageData(0, 0, img.width, img.height);
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const hex = (r, g, b) => '#' + [r, g, b].map(v => Math.min(255, Math.round(v)).toString(16).padStart(2, '0')).join('');
  const paint = (img, map) => canvas(img.width, img.height, g => {
    const data = pixels(img), d = data.data;
    for (let i = 0; i < d.length; i += 4) {
      const to = map[hex(d[i], d[i + 1], d[i + 2])];
      if (to) d.set(rgb(to), i);
    }
    g.putImageData(data, 0, 0);
  });

  function people(walk) {
    // 고른 모습과 입은 옷은 초록 조끼와 목도리 색을 바꿔 구분한다. 0번 맨몸은 원래 색
    const dressed = (look, wear) => {
      if (!look && !wear) return walk;
      const L = HD.dress(HD.LOOKS[look], wear), coat = HD.C[L.coat], scarf = HD.C[L.scarf || L.coat];
      return paint(walk, { '#7cb070': coat[2], '#548c60': coat[0], '#386454': coat[1], '#e88030': scarf[0], '#b85828': scarf[1] });
    };
    // 게임의 사람 그림 틀(64×80, 발바닥 32,78)에 4배로 얹는다
    const side = (sheet, tool, tier) => {
      const frame = (i, y = 18) => canvas(64, 80, g => {
        g.drawImage(sheet, i * 16, 0, 16, 16, 0, y, 64, 64);
        if (tool && y === 18) { g.translate(46, 56); ART.inHand(tool, tier)(g); }
      });
      const still = frame(0);
      // bare 는 탈것 위: 엉덩이(12번 줄)가 게임이 자르는 높이(56)에 오게 올려 그린다
      return { walk: [1, 2, 3, 4].map(i => frame(i)), idle: [still, still], blink: still, work: still, bare: frame(0, 8) };
    };
    const made = new Map();
    const doll = (look, wear = '', bag = 0, tool = '', tier = 0) => {
      const key = `${look} ${wear} ${tool} ${tier}`;
      let d = made.get(key);
      if (!d) {
        const s = side(dressed(look, wear), tool, tier); // 팩에는 뒷모습이 없어 앞뒤가 같다
        made.set(key, d = { front: s, back: s });
      }
      return d;
    };
    // 0번은 팩 원래 색이라 이름과, 탈것에서 코드로 그리는 팔 색을 맞춘다
    ART.OUTFITS[0] = { name: '초록 조끼' };
    HD.C.ranger = ['#548c60', '#386454', '#7cb070'];
    HD.LOOKS[0].coat = 'ranger';
    ART.doll = doll;
    ART.player = HD.LOOKS.map((_, i) => doll(i));
    ART.faces = ART.backFaces = HD.LOOKS.map((_, i) => canvas(40, 40, g => g.drawImage(dressed(i, ''), 2, 0, 12, 12, 2, 2, 36, 36)));
    // 휘두를 때는 코드 팔을 빼고 도구만 같은 동작으로 움직인다
    const arm = ART.armFrame;
    ART.armFrame = (look, up, name, tool, tier, step) => arm(look, up, name, tool, tier, step, '', true);
  }

  // s배로 키우고, 걷는 동안 원본 한 칸씩 들썩인다. eyes = 원본 좌표의 눈 가운데
  function mob(type, img, s, [top, feet], eye, eyes, float = 0) {
    const w = img.width * s, h = img.height * s + s;
    const draw = y => canvas(w, h, g => g.drawImage(img, 0, y, w, h - s));
    const base = draw(s), up = float ? base : draw(0);
    ART.mobs[type] = {
      ...ART.mobs[type], frames: [up, base, up, base], ax: w / 2, ay: s + feet * s + float,
      top: (feet - top) * s + float, eye, eyes: eyes.map(([x, y]) => [x * s - 2, y * s + s - 1]),
    };
  }

  function props({ pine, rock, bush, fire, arrow, heart }) {
    const prop = (img, s, ax, ay) => ({ img: big(img, s), ax: ax * s, ay: ay * s });
    const tree = prop(pine, 4, 16, 31), old = prop(pine, 5, 16, 31); // 눈 덮인 그림은 팩에 없다
    ART.trees = [[tree, tree], [tree, tree], [tree, tree]];
    ART.oldtree = [old, old];
    const stone = prop(rock, 4, 8, 15), turned = { ...stone, img: mirror(stone.img) };
    ART.rocks = [[stone, stone], [turned, turned]];
    ART.stones = {};

    // 열매는 팩에 없어 도트 점으로 얹는다: 종류마다 색과 모양이 다르다
    const FRUIT = {
      berry: ['#d63438', [[0, 0], [1, 0], [0, 1], [1, 1]], [[3, 5], [8, 3], [11, 7], [4, 10], [9, 9]]],
      grape: ['#a982da', [[0, 0], [2, 0], [1, 1]], [[3, 5], [8, 3], [10, 8], [5, 10]]],
      ember: ['#ffd45c', [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]], [[3, 4], [9, 5], [5, 9]]],
    };
    const empty = prop(bush, 4, 8, 14);
    ART.bushes = Object.fromEntries(Object.entries(FRUIT).map(([kind, [color, dots, spots]]) => {
      const full = { ...empty, img: canvas(64, 64, g => {
        g.drawImage(empty.img, 0, 0);
        for (const [x, y] of spots) {
          g.fillStyle = '#202636';
          for (const [dx, dy] of dots) g.fillRect((x + dx) * 4 - 2, (y + dy) * 4 - 2, 8, 8);
          g.fillStyle = color;
          for (const [dx, dy] of dots) g.fillRect((x + dx) * 4, (y + dy) * 4, 4, 4);
        }
      }) };
      return [kind, [[full, empty], [full, empty]]];
    }));

    const lit = canvas(64, 68, g => g.drawImage(fire, 0, 2, 64, 64));
    ART.fire = [lit, mirror(lit)]; // 한 장뿐이라 좌우로 뒤집어 일렁이게 한다
    ART.embers = canvas(64, 68, g => { // 꺼진 불: 아래 돌과 장작만 어둡게
      g.drawImage(fire, 0, 10, 16, 6, 0, 42, 64, 24);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = 'rgba(20,16,24,.6)';
      g.fillRect(0, 0, 64, 68);
    });
    ART.place.campfire.img = lit;
    ART.build.campfire = big(fire, 4);
    ART.arrow = big(arrow, 3);
    ART.arrowShot = arrow;
    ART.heart = big(heart, 3);
  }

  // 바닥: 시트의 색 번호를 뽑아 두고, 땅마다 색표를 만든다. 풀밭·숲은 팩 색 그대로(낮이라 밝게), 나머지 땅은 게임의 땅 색
  function ground(meta, img) {
    const N = meta.tileSize, { data } = pixels(img), colors = [], ids = new Uint8Array(img.width * img.height);
    for (let i = 0; i < ids.length; i++) {
      const c = hex(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
      if (!colors.includes(c)) colors.push(c);
      ids[i] = colors.indexOf(c);
    }
    const where = [];
    for (const f of meta.frames) where[f.mask] = [f.col * N, f.row * N];
    const count = mask => { // 타일 하나에서 색마다 몇 점인지, 많은 순
      const n = new Map(), [ox, oy] = where[mask];
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const id = ids[(oy + y) * img.width + ox + x]; n.set(id, (n.get(id) || 0) + 1); }
      return [...n].sort((a, b) => b[1] - a[1]).map(q => q[0]);
    };
    const green = count(15);
    const lum = c => rgb(c).reduce((a, v) => a + v, 0), light = Math.max(...count(0).map(i => lum(colors[i])));
    const palette = ART.LAND.map((L, b) => colors.map((c, id) => {
      if (b < 2) return hex(...rgb(c).map(v => v * [1.75, 1.4][b]));
      if (green.includes(id)) return L.base[id === green[0] ? 1 : 0];
      const dirt = L.dirt || ART.DIRT;
      return lum(c) >= light ? dirt[1] : lum(c) > light * 0.7 ? dirt[0] : L.edge || ART.DIRT_EDGE;
    }));
    ART.tiles = {
      grass: b => palette[b][green[0]],
      pick(x, y, b, grass) {
        const [mask, lx, ly] = autotile(x, y, RE.TILE, grass), [ox, oy] = where[mask];
        const u = Math.min(N - 1, (lx * N / RE.TILE) | 0), v = Math.min(N - 1, (ly * N / RE.TILE) | 0);
        const id = ids[(oy + v) * img.width + ox + u];
        return [palette[b][id], id];
      },
    };
  }

  async function swap() {
    // 다 불러온 뒤에 바꾼다: 하나라도 실패하면(파일로 열었을 때 등) 코드 그림 그대로
    const names = {
      walk: 'characters/ranger_walk', wolf: 'enemies/wolf', bat: 'enemies/bat', golem: 'enemies/golem', boss: 'enemies/hollow_stag_boss',
      pine: 'props/pine_tree', rock: 'props/rock', bush: 'props/bush', fire: 'props/campfire', arrow: 'items/arrow', heart: 'items/heart',
    };
    const img = Object.fromEntries(await Promise.all(Object.entries(names).map(async ([k, v]) => [k, await load(v + '.png')])));
    const meta = await (await fetch(DIR + 'tiles/night_ground_autotile.json')).json();
    const sheet = await load('tiles/' + meta.sheet.image);
    ground(meta, sheet);
    people(img.walk);
    mob('wolf', img.wolf, 4, [1, 15], '#50e0ec', [[9, 7.5], [13, 7.5]]);
    mob('bat', img.bat, 4, [3, 13], '#ff5a4d', [[6.5, 6.5], [9.5, 6.5]], 28);
    mob('golem', img.golem, 7, [1, 15], '#f6eed2', [[6.5, 6.5], [9.5, 6.5]]);
    mob('boss', img.boss, 5, [1, 31], '#ffcc60', [[13, 12.5], [19, 12.5]]);
    props(img);
    await SKIN({ load, canvas, mob });
  }

  swap()
    .catch(e => console.warn('도트 팩을 못 불러 코드 그림을 씁니다', e))
    .finally(() => document.body.appendChild(Object.assign(document.createElement('script'), { src: 'js/main.js' })));
})();

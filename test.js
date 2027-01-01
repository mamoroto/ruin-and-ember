'use strict';
// 규칙 자가 검사: node test.js
const assert = require('node:assert');
const RE = require('./js/game.js');
const { TILE, MAP, WATER } = RE;
// 새 게임에는 거점이 없다. 거점 안팎을 보는 검사는 옛 자리(lot)에 놓인 게임을 쓰고, 터 고르기는 '거점 터'에서 본다
const blank = RE.create;
RE.create = (...args) => { const s = blank(...args); for (const where of ['cabin', 'bunker']) Object.assign(s[where], s.lot[where]); return s; };

const step = (s, sec) => { for (let i = 0; i < sec * 20 && !s.over; i++) { s.popups.length = 0; RE.update(s, 0.05); } };
const rich = s => { for (const q of [s, ...(s.crew || [])]) for (const k in q.inv) q.inv[k] = 99; s.tools.bag = 3; }; // 99개를 담으려면 큰 배낭
const step2 = (s, sec, move) => { for (let i = 0; i < sec * 20; i++) { s.popups.length = 0; RE.update(s, 0.05, move); } };
const at = (s, tx, ty) => { s.player.x = tx * TILE + 8; s.player.y = ty * TILE + 8; };
const tools = (s, n = 1) => Object.assign(s.tools, { axe: n, pick: n, sword: n, hammer: 1, rod: 1 });
// 주변 5×5 를 평지로 만든다
const clearing = (s, tx = 64, ty = 64, r = 4) => {
  for (let y = ty - r; y <= ty + r; y++) for (let x = tx - r; x <= tx + r; x++) {
    s.water[y * MAP + x] = 0;
    const n = s.at.get(y * MAP + x);
    if (n) n.gone = -1;
  }
  at(s, tx, ty);
};
const door = (s, where) => Object.assign(s.player, RE.doorOut(s, where));

{ // 제작창 차례: 지금 되는 것 → 작업대에만 가면 되는 것 → 모으면 되는 것 → 연구 → 잠긴 것 → 끝난 것
  const s = blank(1);
  clearing(s);
  for (const k in s.inv) s.inv[k] = 0;
  Object.assign(s.inv, { wood: 8, stone: 5 });
  s.tools.axe = 1;
  const ids = ['axe1', 'axe3', 'axe2', 'bow1', 'sword1', 'pick1', 'dagger2', 'hammer'];
  assert.deepStrictEqual(RE.craftOrder(s, ids), ['pick1', 'hammer', 'sword1', 'bow1', 'axe2', 'dagger2', 'axe3', 'axe1']);
  assert.deepStrictEqual(ids[0], 'axe1', '받은 목록은 건드리지 않는다');
  s.builds.push({ type: 'bench', tx: 65, ty: 64, hp: 100, cd: 0 });
  assert.deepStrictEqual(RE.craftOrder(s, ['pick1', 'bow1', 'sword1']), ['pick1', 'sword1', 'bow1'], '작업대 곁이면 연구할 수 있다');
  s.learned.wall = true;
  assert.deepStrictEqual(RE.craftOrder(s, ['wall', 'streetlamp', 'furnace']), ['furnace', 'streetlamp', 'wall'], '연구를 마친 설비는 아래, 화로는 맨 앞');
  assert.deepStrictEqual(['axe1', 'pick1', 'wall', 'streetlamp', 'rope'].filter(id => RE.craftDone(s, id)), ['axe1', 'wall']);
  console.log('OK: 제작창 차례 검사 통과');
}

// 단축칸 순서: 끌어서 바꾸고, 모르는 것·겹친 것은 버리고, 새 도구는 원래 차례로 뒤에 붙는다
assert.deepStrictEqual(RE.arrange(null), RE.HAND);
assert.deepStrictEqual(RE.arrange(['pick', 'axe', 'nope', 'pick']), ['pick', 'axe', ...RE.HAND.filter(k => k !== 'pick' && k !== 'axe')]);
assert.deepStrictEqual(RE.swapTool(['axe', 'pick', 'sword'], 'sword', 'axe'), ['sword', 'pick', 'axe'], '맞바꾼다: 다른 도구의 번호는 그대로');
assert.deepStrictEqual(RE.swapTool(['axe', 'pick'], 'axe', 'nope'), ['axe', 'pick']);
assert.deepStrictEqual(RE.swapTool(['axe', 'pick'], 'nope', 'axe'), ['axe', 'pick']);
// 끌어 깔기: 대각선으로 건너뛰지 않고 변이 맞닿은 칸으로 이어진다
assert.deepStrictEqual(RE.stepsTo(1, 1, 2, 2), [[2, 1], [2, 2]]);
assert.deepStrictEqual(RE.stepsTo(5, 5, 5, 5), []);
for (const [x, y] of [[9, 4], [1, 8], [5, 1]]) {
  let at = [5, 5];
  for (const c of RE.stepsTo(5, 5, x, y)) { assert.strictEqual(Math.abs(c[0] - at[0]) + Math.abs(c[1] - at[1]), 1, `${x},${y}`); at = c; }
  assert.deepStrictEqual(at, [x, y]);
}

// 시간표: 7일째 밤이 폭풍
assert.strictEqual(RE.clock(179).night, false);
assert.strictEqual(RE.clock(180).night, true);
assert.strictEqual(RE.STORM_AT, 1800);
assert.strictEqual(RE.END, 1890);
assert.ok(RE.clock(RE.STORM_AT).storm);
assert.strictEqual(RE.clock(RE.STORM_AT - 1).toStorm, 1);
assert.strictEqual(RE.clock(RE.END + 100).day, 8);

// 지도: 물과 재료가 있고, 시작점에서 오두막·벙커 문 앞까지 걸어갈 수 있다
let watered = 0;
for (let seed = 0; seed < 200; seed++) {
  const s = RE.create(seed);
  if (s.water.some(v => v === WATER)) watered++;
  assert.ok(s.nodes.every(n => !s.water[((n.y / TILE) | 0) * MAP + ((n.x / TILE) | 0)]), `seed ${seed}: 물 위 자원`);
  const near = t => s.nodes.filter(n => n.type === t && Math.hypot(n.x - RE.SIZE / 2, n.y - RE.SIZE / 2) < 130).length;
  assert.ok(near('branch') >= 4 && near('pebble') >= 4, `seed ${seed}: 시작 재료`);
  const inHouse = (x, y) => [s.cabin, s.bunker].some(r => x > r.x - 4 && x < r.x + r.w + 4 && y > r.y && y < r.y + r.h + 2);
  const seen = new Set([64 * MAP + 64]), queue = [[64, 64]];
  while (queue.length) {
    const [x, y] = queue.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = ny * MAP + nx;
      if (nx < 0 || ny < 0 || nx >= MAP || ny >= MAP || seen.has(k) || s.water[k] === WATER || inHouse(nx * TILE + 8, ny * TILE + 8)) continue;
      seen.add(k);
      queue.push([nx, ny]);
    }
  }
  for (const where of ['cabin', 'bunker']) {
    const d = RE.doorOut(s, where);
    assert.ok(seen.has((((d.y + 8) / TILE) | 0) * MAP + ((d.x / TILE) | 0)), `seed ${seed}: ${where} 문 앞이 막힘`);
  }
}
assert.ok(watered > 190, `물 있는 지도 ${watered}/200`);

// 맨손으로는 나무를 못 벤다 → 줍기 → 돌도끼 → 벌목
{
  const s = RE.create(1);
  const nearest = type => s.nodes.filter(n => n.type === type && !n.gone).sort((a, b) => Math.hypot(a.x - RE.SIZE / 2, a.y - RE.SIZE / 2) - Math.hypot(b.x - RE.SIZE / 2, b.y - RE.SIZE / 2))[0];
  const tree = nearest('tree');
  Object.assign(s.player, { x: tree.x, y: tree.y + 14 });
  RE.interact(s, { kind: 'node', ref: tree });
  assert.strictEqual(s.action, null, '도끼 없이는 벌목 불가');
  for (const type of ['branch', 'branch', 'pebble', 'pebble']) {
    const n = nearest(type);
    Object.assign(s.player, { x: n.x, y: n.y });
    RE.interact(s, { kind: 'node', ref: n });
    step(s, 1);
  }
  assert.ok(RE.craft(s, 'axe1'));
  assert.strictEqual(RE.craft(s, 'axe1'), false, '이미 있는 도구');
  Object.assign(s.player, { x: tree.x, y: tree.y + 14 });
  RE.interact(s, { kind: 'node', ref: tree });
  step(s, 3);
  assert.ok(tree.gone < 0 && s.inv.wood >= 3);
  assert.ok(s.fx.some(e => e.type === 'fell'), '나무 쓰러지는 소리');
}

// 제작법 터득과 도구 단계
{
  const s = RE.create(2);
  rich(s);
  clearing(s);
  tools(s, 0);
  s.tools.hammer = 1;
  assert.strictEqual(RE.research(s, 'sword1'), false, '작업대 없이 연구 불가');
  assert.ok(RE.place(s, 'bench', 65, 64));
  assert.strictEqual(RE.craft(s, 'sword1'), false, '연구 전에는 제작 불가');
  assert.ok(RE.research(s, 'sword1'));
  assert.ok(RE.craft(s, 'sword1'));
  assert.ok(RE.research(s, 'axe2'));
  assert.strictEqual(RE.craft(s, 'axe2'), false, '이전 단계 먼저');
  assert.ok(RE.craft(s, 'axe1'));
  assert.ok(RE.craft(s, 'axe2'));
  assert.strictEqual(s.tools.axe, 2);
  s.inv.page = 2;
  assert.strictEqual(RE.research(s, 'axe3'), false, '설계도 3조각 필요');
  s.inv.page = 3;
  assert.ok(RE.research(s, 'axe3'));
  assert.ok(RE.craft(s, 'axe3'));
  assert.strictEqual(RE.craft(s, 'ingot'), false, '화로 필요');
  assert.ok(RE.research(s, 'furnace'));
  // 연구를 마친 설비를 제작창이 다시 그려도 터지지 않는다 (설비는 제작 비용이 없다)
  assert.deepStrictEqual(RE.recipeState(s, 'furnace'), { known: true });
  assert.ok(RE.place(s, 'furnace', 63, 64));
  s.fx.length = 0;
  assert.ok(RE.craft(s, 'ingot'));
  assert.strictEqual(s.fx.find(e => e.type === 'craft').sound, 'smelt', '화로에서 만들면 모루 소리');
  assert.strictEqual(RE.craft(s, 'grilled'), false, '불 필요');
  assert.ok(RE.place(s, 'campfire', 64, 65));
  s.fx.length = 0;
  assert.ok(RE.craft(s, 'grilled'));
  assert.strictEqual(s.fx.find(e => e.type === 'craft').sound, undefined, '다른 제작은 예전 소리');
}

// 고목은 철도끼부터
{
  const s = RE.create(3);
  const old = s.nodes.find(n => n.type === 'oldtree');
  Object.assign(s.player, { x: old.x, y: old.y + 14 });
  tools(s, 1);
  RE.interact(s, { kind: 'node', ref: old });
  assert.strictEqual(s.action, null);
  s.tools.axe = 2;
  RE.interact(s, { kind: 'node', ref: old });
  step(s, 5);
  assert.ok(s.inv.hardwood >= 2);
}

// 낚시: 던지기 → 입질 → 당기기
{
  const s = RE.create(4);
  clearing(s);
  s.water[64 * MAP + 66] = WATER;
  at(s, 65, 64);
  assert.strictEqual(RE.nearby(s), null, '낚싯대 없음');
  s.tools.rod = 1;
  s.face = [1, 0];
  assert.strictEqual(RE.nearby(s).kind, 'cast');
  RE.interact(s);
  assert.strictEqual(s.fishing.phase, 'wait');
  const before = Object.values(s.inv).reduce((a, b) => a + b, 0);
  for (let i = 0; i < 200 && s.fishing.phase !== 'bite'; i++) RE.update(s, 0.05);
  assert.strictEqual(s.fishing.phase, 'bite');
  RE.interact(s);
  assert.strictEqual(s.fishing, null);
  assert.ok(Object.values(s.inv).reduce((a, b) => a + b, 0) > before);
}

// 건설 규칙
{
  const s = RE.create(5);
  clearing(s);
  rich(s);
  assert.strictEqual(RE.place(s, 'fence', 65, 64), false, '망치 필요');
  s.tools.hammer = 1;
  assert.strictEqual(RE.place(s, 'fence', 64, 64), false, '내 자리');
  assert.ok(RE.place(s, 'fence', 65, 64));
  assert.strictEqual(RE.place(s, 'fence', 65, 64), false, '겹침');
  assert.strictEqual(RE.place(s, 'fence', 76, 64), false, '너무 멂');
  assert.strictEqual(RE.place(s, 'bed', 66, 64), false, '침대는 실내');
  s.water[64 * MAP + 62] = WATER;
  assert.strictEqual(RE.place(s, 'fence', 62, 64), false);
  assert.ok(RE.place(s, 'bridge', 62, 64));
  const wood = s.inv.wood = 10;
  assert.ok(RE.removeAt(s, 65, 64));
  assert.strictEqual(s.inv.wood, wood + 1, '절반 회수');
  assert.strictEqual(s.builds.length, 1);
}

// 문은 나만 지난다. 다리 위는 걸을 수 있다
{
  const s = RE.create(5);
  clearing(s);
  rich(s);
  s.tools.hammer = 1;
  assert.ok(RE.place(s, 'gate', 65, 64));
  for (let i = 0; i < 30; i++) RE.update(s, 0.05, { x: 1, y: 0 });
  assert.ok(s.player.x > 66 * TILE, '문 통과');
}

// 밤 습격, 울타리가 막고 부서진다, 수리
{
  const s = RE.create(6);
  s.t = RE.DAY - 0.01;
  step(s, 8);
  assert.strictEqual(s.mobs.length, 1, '첫날 밤 늑대 1');
  clearing(s);
  rich(s);
  s.tools.hammer = 1;
  for (const [x, y] of [[63, 63], [64, 63], [65, 63], [63, 64], [65, 64], [63, 65], [64, 65], [65, 65]]) assert.ok(RE.place(s, 'fence', x, y));
  s.raid = [];
  s.mobs = [{ id: 9, type: 'ghoul', x: 68 * TILE, y: 64 * TILE + 8, hp: 10, max: 10, cd: 0, stun: 0, kx: 0, ky: 0, walk: 0, flip: false, side: 1 }];
  step(s, 4);
  const hurt = s.builds.filter(b => b.hp < 60);
  assert.ok(hurt.length, '울타리가 공격받는다');
  assert.strictEqual(s.hp, 100, '울타리 안은 안전');
  s.mobs = [];
  const target = hurt[0], before = target.hp;
  assert.strictEqual(RE.repairSite(s).kind, 'build');
  const tg = RE.nearby(s); // 가리킬 자리(ref 또는 where)가 없으면 화면이 그리다가 멈춘다
  assert.deepStrictEqual([tg.kind, !!(tg.ref || s[tg.where])], ['site', true], '수리 대상은 가리킬 자리가 있어야 한다');
  RE.repair(s);
  step(s, 1);
  assert.ok(target.hp > before);
}

// 감시탑·함정·근접 공격
{
  const s = RE.create(6);
  clearing(s);
  rich(s);
  s.learned = { tower: 1, spikes: 1 };
  s.tools.hammer = 1;
  assert.ok(RE.place(s, 'tower', 66, 64));
  s.mobs = [{ id: 1, type: 'wolf', x: 69 * TILE, y: 64 * TILE, hp: 6, max: 6, cd: 9, stun: 9, kx: 0, ky: 0, walk: 0, flip: false, side: 1 }];
  step(s, 3);
  assert.strictEqual(s.mobs.length, 0, '감시탑 처치');
  assert.ok(RE.place(s, 'spikes', 64, 66));
  s.mobs = [{ id: 2, type: 'golem', x: 64 * TILE + 8, y: 66 * TILE + 8, hp: 34, max: 34, cd: 9, stun: 9, kx: 0, ky: 0, walk: 0, flip: false, side: 1 }];
  s.builds = s.builds.filter(b => b.type === 'spikes');
  step(s, 2);
  assert.ok(s.mobs[0].hp < 34);
  s.tools.sword = 3;
  s.mobs = [{ id: 3, type: 'wolf', x: s.player.x + 16, y: s.player.y, hp: 6, max: 6, cd: 9, stun: 0, kx: 0, ky: 0, walk: 0, flip: false, side: 1 }];
  const hide = s.inv.hide;
  RE.interact(s);
  assert.strictEqual(s.mobs.length, 0);
  assert.strictEqual(s.inv.hide, hide + 2);
}

// 집 단계 → 들어가기 → 가구 → 아늑함 → 확장 → 잠
{
  const s = RE.create(7);
  rich(s);
  door(s, 'cabin');
  assert.strictEqual(RE.repairSite(s).kind, 'cabin');
  s.fx.length = 0;
  RE.repair(s);
  step(s, 3);
  assert.strictEqual(s.cabin.stage, 2);
  assert.ok(s.fx.some(e => e.type === 'upgrade') && !s.fx.some(e => e.type === 'built'), '집 단계가 오르면 업그레이드 소리');
  RE.interact(s);
  assert.strictEqual(s.inside, 'cabin');
  s.tools.hammer = 1;
  assert.strictEqual(RE.place(s, 'fence', 1, 1), false, '울타리는 실외');
  assert.ok(RE.place(s, 'bed', 0, 0));
  assert.ok(RE.place(s, 'rug', 2, 2));
  assert.ok(RE.place(s, 'table', 2, 2), '러그 위 가구');
  assert.ok(RE.place(s, 'plant', 5, 0));
  assert.ok(RE.place(s, 'chair', 3, 2));
  assert.strictEqual(RE.comfort(s), 9);
  assert.strictEqual(RE.maxHp(s), 120);
  assert.ok(RE.removeAt(s, 3, 2));
  const [w] = RE.roomSize(s);
  assert.ok(RE.expand(s));
  assert.ok(RE.roomSize(s)[0] > w);
  s.t = RE.DAY + 5;
  s.hp = 40;
  s.raid = [];
  RE.interact(s, { kind: 'bed' });
  assert.strictEqual(s.t, RE.CYCLE);
  assert.strictEqual(s.hp, RE.maxHp(s));
  RE.interact(s, { kind: 'exit' });
  assert.strictEqual(s.inside, null);

  // 3단계: 숨겨진 해치, 4단계
  door(s, 'cabin');
  for (const stage of [3, 4]) {
    RE.repair(s);
    step(s, 3);
    assert.strictEqual(s.cabin.stage, stage);
  }
  assert.ok(!s.known.bunker, '벙커는 내가 판다');

  // 습격이 집을 때리면 내구도가 깎이고 수리할 수 있다
  s.cabin.hp = 100;
  rich(s);
  assert.strictEqual(RE.repairSite(s).kind, 'house');
  RE.repair(s);
  step(s, 1);
  assert.strictEqual(s.cabin.hp, 180);

  // 저장 → 불러오기
  s.popups.length = 0;
  const copy = RE.load(RE.save(s));
  for (const k of ['t', 'hp', 'events', 'step']) assert.strictEqual(copy[k], s[k], k);
  assert.deepStrictEqual(copy.inv, s.inv);
  assert.deepStrictEqual(copy.tools, s.tools);
  assert.deepStrictEqual(copy.cabin, s.cabin);
  assert.strictEqual(copy.nodes.length, s.nodes.length);
  assert.deepStrictEqual(copy.nodes.map(n => !!n.gone), s.nodes.map(n => !!n.gone));
  assert.deepStrictEqual(copy.explored, s.explored);
  assert.strictEqual(RE.load('{}'), null);
  assert.strictEqual(RE.load('not json'), null);
}

// 거점 터: 내가 고른 빈 땅에 짓고, 다시 고르면 옮긴다. 마당을 가꾸면 아늑해진다
{
  const s = blank(7);
  assert.ok(!s.known.cabin && s.cabin.x < 0 && !s.known.bunker && s.bunker.x < 0, '처음에는 거점이 없다');
  clearing(s, 64, 64, 9);
  s.explored.fill(1);
  s.mobs = [];
  rich(s);
  at(s, 64, 68);
  assert.strictEqual(RE.placeCheck(s, 'house', 64, 67), '누군가 서 있는 자리다');
  s.water[63 * MAP + 63] = WATER;
  assert.strictEqual(RE.placeCheck(s, 'house', 64, 64), '물 위에는 지을 수 없다');
  s.water[63 * MAP + 63] = 0;
  const wood = s.inv.wood;
  assert.ok(RE.place(s, 'house', 64, 64), '첫 집은 망치 없이');
  assert.deepStrictEqual([s.cabin.x, s.cabin.y, s.cabin.stage, s.known.cabin, s.cabin.step, s.inv.wood], [63 * TILE, 63 * TILE, 1, true, 0, wood], '터만 잡는다: 값은 단계마다');
  at(s, 64, 66);
  s.t = 0; s.wildT = 1e9;
  RE.command(s, 0, 'repair');
  step(s, 8);
  assert.strictEqual(s.cabin.step, 1, '1단계 터 다지기');
  RE.command(s, 0, 'repair');
  assert.ok(!s.action, '바닥은 골라야 깐다');
  RE.command(s, 0, 'repair', 'concrete');
  step(s, 6);
  assert.deepStrictEqual([s.cabin.step, s.cabin.base, s.inv.wood], [2, 'concrete', wood]);
  assert.strictEqual(RE.load(RE.save(s)).cabin.base, 'concrete', '짓던 것도 저장된다');
  RE.command(s, 0, 'repair');
  step(s, 3);
  assert.deepStrictEqual([s.cabin.stage, s.inv.wood], [2, wood - 15], '3단계 벽과 지붕');
  s.popups.length = 0;
  Object.assign(s.player, RE.doorOut(s, 'cabin'));
  RE.interact(s);
  assert.strictEqual(s.inside, 'cabin');
  RE.interact(s, { kind: 'exit' });

  at(s, 70, 68);
  s.tools.shovel = 0;
  assert.ok(RE.placeCheck(s, 'bunker', 70, 64).includes('삽'), '벙커는 삽으로 판다');
  s.tools.shovel = 1;
  assert.strictEqual(RE.placeCheck(s, 'bunker', 66, 64), '다른 거점과 너무 가깝다');
  assert.ok(RE.place(s, 'bunker', 70, 64));
  assert.ok(s.bunker.open && s.known.bunker);
  s.popups.length = 0;

  s.cabin.items.push({ type: 'bed', tx: 0, ty: 0 });
  s.tools.hammer = 1;
  at(s, 60, 68);
  assert.ok(RE.place(s, 'house', 60, 64), '집 옮기기');
  assert.deepStrictEqual([s.cabin.x, s.cabin.stage, s.cabin.items.length], [59 * TILE, 2, 1], '단계와 가구는 따라간다');

  const base = RE.comfort(s);
  at(s, 60, 69);
  assert.ok(RE.place(s, 'flowerbed', 58, 67));
  assert.ok(RE.place(s, 'well', 62, 68));
  assert.strictEqual(RE.comfort(s), base + 2, '마당 꾸밈은 아늑함');
  s.hydration = 30;
  at(s, 62, 69);
  assert.strictEqual(RE.nearby(s).kind, 'well');
  RE.interact(s);
  assert.strictEqual(s.hydration, 90);
  at(s, 60, 69);
  Object.assign(s.inv, { grass: 10, berry: 0 });
  assert.ok(RE.removeAt(s, 58, 67));
  assert.deepStrictEqual([s.inv.grass, s.inv.berry], [12, 1], '꾸밈은 다 돌려받는다');

  // 저장 → 불러오기: 고른 터가 남는다
  s.popups.length = 0;
  const copy = RE.load(RE.save(s));
  assert.deepStrictEqual([copy.cabin.x, copy.cabin.y, copy.bunker.x, copy.known.cabin, copy.known.bunker], [s.cabin.x, s.cabin.y, s.bunker.x, true, true]);

  // 터를 고를 수 없던 때의 저장: 지은 것은 옛 자리에, 안 지은 것은 내가 고른다
  const old = JSON.parse(RE.save(blank(7)));
  for (const where of ['cabin', 'bunker']) { delete old[where].x; delete old[where].y; }
  old.cabin.stage = 3;
  const back = RE.load(JSON.stringify(old));
  assert.deepStrictEqual([back.cabin.x, back.cabin.y, back.known.cabin], [back.lot.cabin.x, back.lot.cabin.y, true]);
  assert.ok(back.bunker.x < 0 && !back.known.bunker);
}

// 폭풍 난이도 (습격 없이 추위만): 넘기면 끝나지 않고 이어진다
{
  const storm = setup => {
    const s = RE.create(8);
    s.t = RE.STORM_AT - 0.01;
    setup(s);
    s.titles = [];
    for (let i = 0; i < 95 * 20 && !s.over; i++) { s.raid = []; s.mobs = []; s.titles.push(...s.popups.map(p => p.title)); s.popups.length = 0; RE.update(s, 0.05); }
    return s;
  };
  const house = n => s => { s.cabin.stage = n; s.cabin.hp = RE.HOUSE_HP[n]; Object.assign(s.player, RE.doorOut(s, 'cabin')); };
  const frozen = storm(() => {});
  assert.deepStrictEqual([frozen.over, frozen.won, frozen.chapter], [null, false, 1], '무방비는 쓰러진다: 판은 이어지고 폭풍은 못 넘긴 것');
  assert.strictEqual(storm(s => { s.diff = 2; }).over.win, false, '어려움은 쓰러지면 끝');
  for (const [setup, rating] of [[house(3), '간신히 살아남다'], [house(4), '강화 거점 생존'],
    [s => { s.bunker.open = true; Object.assign(s.player, RE.doorOut(s, 'bunker')); RE.enter(s, 'bunker'); }, '폭풍 완벽 방어']]) {
    const s = storm(setup);
    assert.deepStrictEqual([s.over, s.won, RE.clock(s.t).day], [null, true, 8], rating);
    assert.ok(s.titles.includes('폭풍을 넘겼다 · ' + rating), s.titles.join(','));
  }
  const s = storm(house(4));
  step(s, 5);
  assert.ok(s.t > RE.END);
}
// 회피: 빠르게 벗어나고, 그동안은 물리지 않으며, 대기 시간이 있다
{
  const s = RE.create(21);
  clearing(s);
  at(s, 64, 64);
  const x = s.player.x;
  assert.ok(RE.dodge(s, { x: 1, y: 0 }));
  assert.ok(!RE.dodge(s, { x: 1, y: 0 }), '대기 시간');
  s.mobs.push({ id: 1, type: 'ghoul', x: s.player.x + 4, y: s.player.y, hp: 99, max: 99, cd: 0, stun: 0, kx: 0, ky: 0, walk: 0, flip: false, side: 1 });
  const hp = s.hp;
  RE.update(s, 0.05);
  assert.ok(s.hp >= hp && s.fx.some(f => f.type === 'miss'), '회피 중 무피해');
  s.mobs = [];
  step(s, 2);
  assert.ok(s.player.x - x > 35, '대시 거리');
  assert.ok(RE.dodge(s), '바라보는 쪽으로 다시 회피');
}
// 치명타: 이어 맞히면 세 번째는 두 배, 끊기면 처음부터
{
  const s = RE.create(22);
  clearing(s);
  at(s, 64, 64);
  tools(s);
  const m = { id: 1, type: 'boss', x: s.player.x + 10, y: s.player.y, hp: 500, max: 500, cd: 99, stun: 0, kx: 0, ky: 0, walk: 0, flip: false, side: 1 };
  s.mobs.push(m);
  const power = RE.attackPower(s);
  const hit = () => { const before = m.hp; s.atkCd = 0; RE.interact(s, { kind: 'mob', ref: m }); return before - m.hp; };
  assert.deepStrictEqual([hit(), hit(), hit()], [power, power, power * 2]);
  assert.strictEqual(s.fx.find(e => e.type === 'hit').sound, 'slash', '무기 따라 다른 타격음');
  s.comboT = 0;
  assert.strictEqual(hit(), power, '연속이 끊김');
}
// 보급 낙하: 하루 한 번, 걸어갈 수 있는 곳에 떨어지고, 열면 물자를 준다
for (let seed = 1; seed <= 40; seed++) {
  const s = RE.create(seed);
  s.t = 44.9;
  step(s, 0.5);
  assert.ok(s.crate, 'seed ' + seed + ': 보급 없음');
  assert.ok(!s.water[((s.crate.y / TILE) | 0) * MAP + ((s.crate.x / TILE) | 0)], '물 위에 떨어짐');
  const first = s.crate;
  step(s, 5);
  assert.strictEqual(s.crate, first, '하루에 두 번 떨어짐');
  assert.ok(s.crate.fall <= 0);
  Object.assign(s.player, { x: s.crate.x, y: s.crate.y });
  assert.strictEqual(RE.nearby(s).kind, 'crate');
  const iron = s.inv.iron;
  RE.interact(s);
  assert.ok(!s.crate && s.inv.iron > iron && s.popups.length === 1 && s.stats.crates === 1);
}
// 예전 저장(보급·회피 값이 없는 것)도 불러온다
{
  const d = JSON.parse(RE.save(RE.create(23)));
  delete d.crate;
  delete d.crateDay;
  delete d.stats.crates;
  const s = RE.load(JSON.stringify(d));
  assert.ok(s && s.crate === null && s.crateDay === 0 && s.dodgeCd === 0);
  s.t = 44.9;
  step(s, 0.5);
  assert.ok(s.crate);
}
{ // 자원에 정면으로 걸려도 옆으로 비켜 지나간다. 아주 막힌 곳에서는 제자리걸음을 하지 않는다
  const k = (tx, ty) => ty * MAP + tx;
  for (const move of [{ x: 1, y: 0 }, { x: 1, y: -1 }]) {
    const s = RE.create(3);
    clearing(s, 64, 64, 6);
    at(s, 62, 64);
    const n = s.nodes.find(v => v.type === 'rock');
    Object.assign(n, { x: s.player.x + 16 * move.x, y: s.player.y + 16 * move.y - 2, gone: 0 });
    s.at.set(k((n.x / TILE) | 0, ((n.y + 2) / TILE) | 0), n);
    const from = { ...s.player };
    step2(s, 1.2, move);
    assert.ok((s.player.x - n.x) * move.x + (s.player.y - n.y - 2) * move.y > 8, `비켜 지나간다 ${move.x},${move.y}: ${s.player.x - from.x}, ${s.player.y - from.y}`);
  }
  const s = RE.create(3);
  clearing(s, 64, 64, 6);
  at(s, 62, 64);
  for (let y = 58; y <= 70; y++) s.water[k(64, y)] = RE.WATER;
  step2(s, 1.5, { x: 1, y: 0 });
  assert.strictEqual(s.player.walk, 0, '물가에 막히면 선다');
}

{ // 의자에 앉으면 의자가 향한 쪽을 본다. 돌리면 앉은 사람도 돈다
  const s = RE.create(3);
  clearing(s, 64, 64, 6);
  rich(s);
  s.tools.hammer = 1;
  at(s, 63, 64);
  RE.command(s, 0, 'place', 'campchair', 64, 64, 0);
  at(s, 63, 64);
  RE.command(s, 0, 'act');
  assert.deepStrictEqual([s.action?.kind, s.face], ['sit', [0, 1]]);
  for (const face of [[-1, 0], [0, -1], [1, 0], [0, 1]]) {
    RE.command(s, 0, 'turn', 64, 64);
    RE.update(s, 0.05);
    assert.deepStrictEqual([s.action?.kind, s.face], ['sit', face]);
  }
}

{ // 밸런스: 기본 소지량은 넉넉히, 가방은 작업대에서 가죽을 모아야. 낡은 상자·겹치는 작은 건물·보급은 줄였다
  const s = RE.create(3);
  assert.strictEqual(RE.cap(s), 50);
  assert.ok(RE.RECIPES.bag1.station === 'bench' && RE.RECIPES.bag1.cost.hide >= 3, '천 가방부터 작업대와 가죽');
  assert.ok(s.nodes.filter(n => n.type === 'debris' && !n.gone).length <= 22, '낡은 상자');
  assert.ok(s.ruins.filter(r => !r.off).length <= 28, '건물');
  const boxes = s.nodes.filter(n => n.type === 'debris' && !n.gone).slice(0, 8);
  for (const n of boxes) {
    clearing(s, (n.x / TILE) | 0, (n.y / TILE) | 0, 2);
    n.gone = 0;
    Object.assign(s.player, { x: n.x - 10, y: n.y });
    s.safe = 99;
    s.hp = 100;
    RE.interact(s, { kind: 'node', ref: n });
    step(s, 3);
  }
  assert.deepStrictEqual([boxes.filter(n => n.gone).length, s.events], [8, 4], '뒤져도 상자가 나오는 것은 절반');
  const d = RE.create(3);
  d.t = 270.5; // 둘째 날
  d.crateDay = 1;
  step(d, 50);
  assert.ok(!d.crate, '보급은 하루 걸러');
}

{ // 방어전: 남은 습격 수를 알려 주고, 다 물리치면 아침에 각자 보상. 연속이면 등급이 오른다
  const night = s => { s.t = 179.9; s.mobs = []; step(s, 0.5); assert.ok(RE.clock(s.t).night); };
  const morning = s => { s.t = Math.ceil(s.t / 270) * 270 - 0.1; s.safe = 99; for (let i = 0; i < 4; i++) RE.update(s, 0.05); };
  const s = RE.create(3);
  s.safe = 999;
  night(s);
  const total = s.raid.length;
  assert.ok(total > 0);
  s.mobs.push({ id: 9999, type: 'ghoul', x: 0, y: 0, hp: 5, max: 5, cd: 9, stun: 99, kx: 0, ky: 0, walk: 0, flip: false, side: 1 }); // 동굴지기처럼 습격이 아닌 것
  assert.strictEqual(RE.foesLeft(s), total, '습격만 센다');
  step(s, 8);
  assert.ok(s.mobs.some(m => m.raid), '몰려온 것에는 표시');
  assert.strictEqual(RE.foesLeft(s), total);
  s.raid = [];
  s.mobs = [];
  assert.strictEqual(RE.foesLeft(s), 0);
  morning(s);
  assert.deepStrictEqual([s.stats.streak, s.popups.map(p => p.tier)], [1, ['wood']], '첫 방어 성공');
  s.popups.length = 0;
  night(s);
  s.raid = [];
  s.mobs = [];
  morning(s);
  assert.deepStrictEqual([s.stats.streak, s.popups.map(p => p.tier)], [2, ['iron']], '이어서 막으면 등급이 오른다');
  s.popups.length = 0;
  night(s);
  morning(s);
  assert.deepStrictEqual([s.stats.streak, s.popups.length], [0, 0], '남기고 아침이 오면 끊긴다');
}

{ // 독화살 제조법은 독개구리를 잡아야. 모르는 동안 물가에 한 마리씩 나타난다
  const s = RE.create(3);
  clearing(s, 64, 64, 2);
  at(s, 64, 64);
  tools(s);
  Object.assign(s.inv, { arrow: 5, grape: 1, grass: 4 });
  assert.strictEqual(RE.craft(s, 'parrow'), false, '아직 모른다');
  assert.ok(RE.recipeState(s, 'parrow').why.includes('독개구리'));
  for (let ty = 60; ty <= 68; ty++) for (let tx = 75; tx <= 76; tx++) s.water[ty * MAP + tx] = 1;
  s.mobs = [];
  s.wildT = 0;
  step(s, 0.1);
  const m = s.mobs.find(m => m.type === 'frog');
  assert.ok(m, '물가에 나타난다');
  Object.assign(m, { x: s.player.x + 10, y: s.player.y, stun: 99 });
  s.atkCd = 0;
  RE.interact(s, { kind: 'mob', ref: m });
  assert.ok(!s.mobs.includes(m) && s.learned.frog, '잡으면 터득한다');
  assert.ok(RE.craft(s, 'parrow'));
  s.mobs = [];
  s.wildT = 0;
  step(s, 0.1);
  assert.ok(!s.mobs.some(m => m.type === 'frog'), '터득하면 더 나오지 않는다');
}

// ── 두 사람 ──
const pair = (seed = 3) => {
  const s = RE.create(seed);
  clearing(s);
  RE.join(s, 4);
  s.crateDay = 1; // 보급이 끼어들지 않게
  return s;
};
const run = (s, sec, move, mateMove) => { for (let i = 0; i < sec * 20 && !s.over; i++) { s.popups.length = 0; RE.update(s, 0.05, move, mateMove); } };

{ // 따로 움직이고, 가진 것은 각자다
  const s = pair();
  const x = s.player.x, mx = s.crew[0].player.x;
  run(s, 0.5, { x: 0, y: 0 }, { x: 1, y: 0 });
  assert.strictEqual(s.player.x, x);
  assert.ok(s.crew[0].player.x > mx + 20);
  s.fx.length = 0;
  rich(s);
  RE.command(s, 1, 'craft', 'axe1');
  assert.strictEqual(s.crew[0].tools.axe, 1);
  assert.strictEqual(s.id, 0);
  RE.command(s, 1, 'eat');
  assert.ok(s.fx.some(e => e.type === 'toast' && e.who === 1), '혼잣말은 한 사람 몫');
  assert.ok(s.fx.some(e => e.type === 'toast' && e.who === null), '공용 소식');
  // 친구가 보낸 이상한 값은 무시한다
  assert.strictEqual(RE.command(s, 1, 'constructor'), false);
  RE.command(s, 1, 'craft', '__proto__');
  RE.command(s, 1, 'research', 'toString');
  RE.command(s, 1, 'outfit', 99);
  assert.strictEqual(s.crew[0].outfit, 4);
  for (const bad of [{ kind: 'node', i: 'length' }, { kind: 'enter', where: 'x' }, { kind: 'bed', tx: 1, ty: 1 }, 7]) RE.command(s, 1, 'goal', NaN, 'a', bad);
  assert.strictEqual(s.crew[0].goal, null);
  RE.command(s, 1, 'dodge', { x: 1e9, y: 'q' });
  assert.ok(Math.abs(s.crew[0].dash.x) <= 1);
  run(s, 1);
}

{ // 함께해도 가진 것(도구·보상창)은 각자다
  const s = pair();
  rich(s);
  s.tools.bag = 0;
  RE.command(s, 1, 'craft', 'axe1');
  assert.deepStrictEqual([s.tools.axe, s.crew[0].tools.axe], [0, 1], '만든 도구는 만든 사람 것');
  assert.strictEqual(RE.command(s, 0, 'equip', 'axe'), false, '남의 도끼는 못 든다');
  assert.strictEqual(RE.command(s, 1, 'equip', 'axe'), true);
  s.crate = { x: s.crew[0].player.x, y: s.crew[0].player.y, fall: 0, tier: 'wood' };
  RE.command(s, 1, 'act');
  assert.deepStrictEqual([s.popups.length, s.crew[0].popups.length], [0, 1], '보상창은 연 사람에게만');
  const t = s.t, x = s.crew[0].player.x;
  RE.update(s, 0.05, { x: 0, y: 0 }, { x: 1, y: 0 });
  assert.ok(s.t > t, '친구가 보상창을 보는 동안에도 시간은 간다');
  assert.strictEqual(s.crew[0].player.x, x, '창을 보는 사람은 서 있는다');
  const mine = RE.snapshot(s, 1);
  assert.deepStrictEqual([mine.popups.length, mine.tools.axe, mine.crew[0].tools.axe], [1, 1, 0], '손님에게는 제 것을 보낸다');
  assert.ok(!('popups' in mine.me) && !('popups' in mine.crew[0]), '남의 보상창은 보내지 않는다');
  RE.command(s, 1, 'ok');
  assert.strictEqual(s.crew[0].popups.length, 0);

  const home = RE.create(3);
  RE.join(home, 4, '', 'abcdef123456');
  home.crew[0].tools.pick = 2;
  RE.part(home);
  const kept = RE.load(RE.save(home));
  RE.join(kept, 4, '', 'abcdef123456');
  assert.strictEqual(kept.crew[0].tools.pick, 2, '저장했다 열어도 제 도구');
  const old = JSON.parse(RE.save(home)); // 도구를 함께 쓰던 때의 저장
  delete old.kits;
  old.tools.axe = 2;
  const again = RE.load(JSON.stringify(old));
  RE.join(again, 4, '', 'abcdef123456');
  assert.strictEqual(again.crew[0].tools.axe, 2, '그때 친구는 함께 쓰던 도구를 이어 받는다');
}

{ // 쓰러지면 동료가 살린다
  const s = pair();
  s.crew[0].hp = 0;
  run(s, 0.1);
  assert.ok(s.crew[0].down > 44 && !s.over, '바로 끝나지 않는다');
  RE.command(s, 1, 'eat');
  RE.command(s, 0, 'act');
  assert.strictEqual(s.action.kind, 'revive');
  run(s, 3.2);
  assert.strictEqual(s.crew[0].down, 0);
  assert.ok(s.crew[0].hp >= 40);
  assert.strictEqual(s.stats.revives, 1);
}
{ // 둘 다 쓰러지거나 때를 놓치면 거점에서 깬다. 어려움만 끝
  const s = pair();
  s.hp = 0;
  s.crew[0].hp = 0;
  run(s, 0.1);
  assert.deepStrictEqual([s.over, s.down, s.crew[0].down], [null, 0, 0]);
  assert.ok(s.hp > 0 && s.crew[0].hp > 0);
  const late = pair();
  late.crew[0].hp = 0;
  late.crew[0].player.x += 100;
  late.raid = ['wolf'];
  late.raidTimer = 1e9;
  run(late, 46);
  assert.deepStrictEqual([late.over, late.crew[0].down, late.raid], [null, 0, ['wolf']], '한 사람만 깨고 습격은 이어진다');
  for (const hurt of [p => { p.hp = 0; p.crew[0].hp = 0; }, p => { p.crew[0].hp = 0; p.crew[0].player.x += 100; }]) {
    const hard = pair();
    hard.diff = 2;
    hurt(hard);
    run(hard, 46);
    assert.strictEqual(hard.over.win, false);
  }
  const left = pair(); // 접속이 끊겨서 지지는 않는다
  left.hp = 0;
  run(left, 0.1);
  RE.part(left);
  run(left, 0.1);
  assert.ok(!left.over && left.hp >= 20);
}

{ // 붙어 있으면 덜 춥다
  const chill = apart => {
    const s = pair();
    s.t = 200;
    s.temp = s.crew[0].temp = 60;
    s.crew[0].player.x = s.player.x + apart;
    run(s, 2);
    return [s.temp, s.crew[0].temp];
  };
  const near = chill(10), far = chill(60);
  assert.ok(near[0] > far[0] + 3 && near[1] > far[1] + 3);
}

{ // 함께 베면 두 배 빠르고 덤
  const chop = together => {
    const s = pair();
    s.tools.axe = s.crew[0].tools.axe = 1;
    const n = s.nodes.find(v => v.type === 'tree');
    Object.assign(n, { x: s.player.x + 14, y: s.player.y, gone: 0 });
    Object.assign(s.crew[0].player, { x: n.x - 14, y: n.y });
    if (!together) s.crew[0].player.x = s.player.x - 100;
    RE.command(s, 0, 'goal', n.x, n.y, RE.pack(s, { kind: 'node', ref: n }));
    if (together) RE.command(s, 1, 'goal', n.x, n.y, RE.pack(s, { kind: 'node', ref: n }));
    let sec = 0;
    while (!n.gone && sec < 9) { run(s, 0.05); sec += 0.05; }
    run(s, 0.5);
    assert.strictEqual(s.action, null);
    assert.strictEqual(s.crew[0].action, null);
    return [sec, s.inv.wood + s.crew[0].inv.wood, s.crew[0].inv.wood];
  };
  const [slow, few, none] = chop(false), [fast, many, share] = chop(true);
  assert.ok(fast < slow * 0.6, `${fast} / ${slow}`);
  assert.strictEqual(many, few + 1);
  assert.ok(!none && share >= (few >> 1) && share < many, `거든 사람도 제 몫을 받는다: ${share}/${many}`);
}

{ // 같이 하는 일은 따로 쌓지 않고 한 게이지에 더한다
  // 한 사람이 0.4초 먼저 시작하고, together 면 다른 사람이 붙는다. 끝날 때까지 걸린 시간을 잰다
  const race = (s, first, join, done, together) => {
    first();
    run(s, 0.4);
    if (together) join();
    let sec = 0.4;
    while (!done() && sec < 30) {
      run(s, 0.05);
      sec += 0.05;
      if (together && s.action && s.crew[0].action) assert.ok(Math.abs(s.action.left / s.action.total - s.crew[0].action.left / s.crew[0].action.total) < 1e-6, '같은 게이지');
    }
    assert.ok(done(), '끝난다');
    return sec - 0.4; // 붙은 뒤에 남은 시간
  };
  const halves = (name, fast, slow) => assert.ok(fast < slow * 0.62, `${name}: ${fast.toFixed(2)} / ${slow.toFixed(2)}`);

  const mine = together => { // 바위 양쪽: 곁에서 거드는 거리 밖이어도 더해진다
    const s = pair();
    s.tools.pick = s.crew[0].tools.pick = 1;
    s.inv.stone = s.crew[0].inv.stone = 0;
    const n = s.nodes.find(v => v.type === 'rock');
    Object.assign(n, { x: s.player.x + 18, y: s.player.y, gone: 0, dug: 0 });
    Object.assign(s.crew[0].player, { x: n.x + 18, y: n.y });
    const go = who => RE.command(s, who, 'goal', n.x, n.y, RE.pack(s, { kind: 'node', ref: n }));
    const left = race(s, () => go(0), () => go(1), () => !!n.gone, together);
    return [left, s.inv.stone, s.crew[0].inv.stone];
  };
  const [slowRock, soloStone, none] = mine(false), [fastRock, a, b] = mine(true);
  halves('바위', fastRock, slowRock);
  assert.ok(!none && b > 0 && a + b === soloStone + 1, `캔 것은 나눠 갖는다: ${a} + ${b} (혼자 ${soloStone})`);

  const till = together => { // 같은 땅 파기
    const s = pair();
    s.tools.shovel = s.crew[0].tools.shovel = 1;
    s.held = s.crew[0].held = 'shovel';
    at(s, 64, 64);
    at(s.crew[0], 66, 64);
    const k = 64 * MAP + 65, tg = { kind: 'dig', tx: 65, ty: 64 };
    s.biome[k] = 0;
    return race(s, () => RE.interact(s, tg), () => RE.command(s, 1, 'goal', 65 * TILE + 8, 64 * TILE + 8, RE.pack(s, tg)), () => !!s.soil[k], together);
  };
  halves('땅', till(true), till(false));

  const raise = (together, bare) => { // 집 올리기: 집 양쪽에서 (bare = 거드는 사람은 빈 가방)
    const s = pair();
    rich(s);
    if (bare) for (const k in s.crew[0].inv) s.crew[0].inv[k] = 0;
    s.cabin.stage = 2;
    s.cabin.hp = RE.HOUSE_HP[2];
    const r = s.cabin, mid = r.y + r.h / 2;
    Object.assign(s.player, { x: r.x - 10, y: mid });
    Object.assign(s.crew[0].player, { x: r.x + r.w + 10, y: mid });
    const wood = s.inv.wood;
    const left = race(s, () => RE.command(s, 0, 'repair'), () => RE.command(s, 1, 'repair'), () => s.cabin.stage === 3, together);
    assert.ok(s.inv.wood < wood && !s.action && !s.crew[0].action, '값은 한 번, 손은 둘 다 멈춘다');
    if (bare) assert.ok(Object.values(s.crew[0].inv).every(v => !v), '빈손은 그대로');
    return left;
  };
  halves('집', raise(true), raise(false));
  halves('빈손으로 거들기', raise(true, true), raise(false));

  const raze = together => { // 해체: 나온 것도 나눈다
    const s = pair();
    s.tools.axe = s.crew[0].tools.axe = 1;
    s.inv.iron = s.crew[0].inv.iron = 0;
    const i = s.ruins.findIndex(r => r.kind === 'gas'), r = s.ruins[i], side = r.tx * TILE;
    s.looted.push(i);
    s.mobs = [];
    Object.assign(s.player, { x: side - 8, y: r.ty * TILE + 24 });
    Object.assign(s.crew[0].player, { x: side - 8, y: r.ty * TILE + 40 });
    if (!together) s.crew[0].player.x -= 200; // 곁에 서 있기만 해도 1.5배라서, 혼자일 때는 멀리 둔다
    const left = race(s, () => RE.command(s, 0, 'raze', i), () => RE.command(s, 1, 'raze', i), () => !!r.off, together);
    return [left, s.inv.iron, s.crew[0].inv.iron];
  };
  const [slowRaze, allIron] = raze(false), [fastRaze, c, d] = raze(true);
  halves('해체', fastRaze, slowRaze);
  assert.ok(d > 0 && c + d === allIron, `헌 것은 나눠 갖는다: ${c} + ${d} (혼자 ${allIron})`);
  console.log('OK: 협동 합산 검사 통과');
}

{ // 협공, 그리고 적은 가까운 사람을 노린다
  const s = pair();
  const wolf = { id: 1, type: 'wolf', x: s.player.x + 16, y: s.player.y, hp: 500, max: 500, cd: 99, stun: 99, kx: 0, ky: 0, walk: 0, flip: false, side: 1 };
  s.mobs.push(wolf);
  Object.assign(s.crew[0].player, { x: wolf.x + 16, y: wolf.y });
  RE.command(s, 0, 'act');
  const first = 500 - wolf.hp;
  RE.command(s, 1, 'act');
  assert.ok(500 - wolf.hp - first > first, '협공이 더 아프다');
  Object.assign(wolf, { x: s.crew[0].player.x + 40, y: s.crew[0].player.y, stun: 0, cd: 0 });
  const gap = () => Math.hypot(wolf.x - s.crew[0].player.x, wolf.y - s.crew[0].player.y), before = gap();
  run(s, 0.3);
  assert.ok(gap() < before);
}

{ // 보급은 둘이 열면 두 배
  const open = together => {
    const s = pair(5);
    s.crate = { x: s.player.x, y: s.player.y, fall: 0 };
    if (!together) s.crew[0].player.x += 200;
    RE.command(s, 0, 'act');
    return s.inv.iron;
  };
  assert.strictEqual(open(true), open(false) * 2);
}

{ // 오두막 한 단계는 둘이 올려도 값은 한 번
  const s = pair();
  rich(s);
  door(s, 'cabin');
  Object.assign(s.crew[0].player, s.player);
  RE.command(s, 0, 'repair');
  RE.command(s, 1, 'repair');
  run(s, 3);
  assert.strictEqual(s.cabin.stage, 2);
  assert.strictEqual(s.inv.wood, 99 - 15);
}

{ // 손님 화면: 보낸 값만으로 같은 모습이 된다
  const s = pair(9);
  rich(s);
  s.tools.hammer = 1;
  RE.command(s, 0, 'place', 'campfire', 66, 64);
  s.nodes[0].gone = 50;
  s.t = 200;
  run(s, 8);
  const guest = RE.create(s.seed);
  const send = () => JSON.parse(JSON.stringify(RE.snapshot(s)));
  RE.apply(guest, send());
  assert.deepStrictEqual([guest.player.x, guest.outfit, guest.crew[0].outfit], [s.crew[0].player.x, 4, 0]);
  assert.strictEqual(guest.builds.length, s.builds.length);
  assert.strictEqual(guest.mobs.length, s.mobs.length);
  assert.strictEqual(guest.explored.join(''), s.explored.join(''));
  assert.ok(guest.nodes[0].gone && guest.inv.wood === s.crew[0].inv.wood);
  const x = guest.player.x;
  RE.follow(guest, 0.05, { x: 1, y: 0 });
  assert.ok(guest.player.x > x, '내 걸음은 바로 보인다');
  RE.apply(guest, {});
  assert.strictEqual(guest.builds.length, s.builds.length);
}

{ // 누르고 있기: 문 앞에서는 들락거리지 않고, 동료는 살린다
  const s = pair(10);
  Object.assign(s.player, { x: s.crew[0].player.x - 16, y: s.crew[0].player.y });
  s.crew[0].hp = 0;
  run(s, 0.1);
  RE.command(s, 0, 'hold');
  assert.strictEqual(s.action && s.action.kind, 'revive');
  const t = pair(11);
  t.cabin.stage = 2;
  Object.assign(t.player, RE.doorOut(t, 'cabin'));
  assert.strictEqual(RE.nearby(t).kind, 'enter');
  RE.command(t, 0, 'hold');
  assert.strictEqual(t.inside, null);
  RE.command(t, 0, 'act');
  assert.strictEqual(t.inside, 'cabin');
}

// 생존: 갈증 · 붕대 · 집 설비 · 새는 지붕 · 텃밭 · 예전 저장
{
  const s = RE.create(12);
  clearing(s);
  s.water[64 * MAP + 65] = WATER;
  s.hydration = 30;
  assert.strictEqual(RE.nearby(s).kind, 'drink');
  RE.interact(s);
  assert.strictEqual(s.hydration, 70);

  s.bleed = 20;
  s.inv.bandage = 1;
  RE.eat(s);
  assert.deepStrictEqual([s.bleed, s.inv.bandage], [0, 0]);
  assert.ok(s.fx.some(e => e.type === 'bandage'), '붕대 감는 소리');

  const old = JSON.parse(RE.save(s));
  for (const k of ['hydration', 'bleed']) delete old[k];
  delete old.inv.bandage;
  const loaded = RE.load(JSON.stringify(old));
  assert.deepStrictEqual([loaded.hydration, loaded.bleed, loaded.inv.bandage], [100, 0, 0]);

  // 3단계 빗물통 · 4단계 벽난로와 텃밭 · 벙커 정수 펌프
  s.cabin.stage = 3;
  s.cabin.hp = RE.HOUSE_HP[3];
  door(s, 'cabin');
  RE.enter(s, 'cabin');
  assert.deepStrictEqual(RE.fixtures(s), ['barrel']);
  Object.assign(s.player, { x: RE.fixtureX(s, 'barrel'), y: 10 });
  s.hydration = 20;
  assert.strictEqual(RE.nearby(s).kind, 'tap');
  RE.interact(s);
  assert.strictEqual(s.hydration, 80);
  s.cabin.stage = 4;
  Object.assign(s.player, { x: RE.fixtureX(s, 'hearth'), y: 10 });
  assert.strictEqual(RE.nearby(s).kind, 'hearth');
  s.inv.berry = 3;
  assert.strictEqual(RE.recipeState(s, 'cooked').ok, true, '벽난로에서 요리');
  assert.deepStrictEqual(RE.fixtures(s, 'bunker'), ['pump']);

  const night = stage => {
    const t = RE.create(8);
    t.t = RE.STORM_AT;
    t.cabin.stage = stage;
    t.cabin.hp = RE.HOUSE_HP[stage];
    door(t, 'cabin');
    RE.enter(t, 'cabin');
    for (let i = 0; i < 40 * 20; i++) { t.raid = []; t.mobs = []; t.popups.length = 0; t.temp = 60; RE.update(t, 0.05); }
    return t.hp;
  };
  assert.ok(night(2) < night(4), '임시 지붕은 폭풍이 샌다');

  const g = RE.create(8);
  g.cabin.stage = 4;
  g.t = RE.CYCLE - 0.01;
  g.raid = [];
  RE.update(g, 0.05);
  assert.deepStrictEqual([g.inv.berry, g.inv.grape, g.inv.ember, g.inv.grass], [1, 1, 1, 2], '텃밭 수확: 열매 3종');
}

// ── 넓은 지도: 여러 땅 · 유한한 자원 · 개척 · 길 · 채팅 ──
const MID = MAP / 2;
for (let seed = 0; seed < 100; seed++) {
  const s = RE.create(seed);
  assert.strictEqual(new Set(s.biome).size, RE.BIOMES.length, `seed ${seed}: 땅 종류`);
  assert.strictEqual(s.biome[MID * MAP + MID], 0, `seed ${seed}: 시작은 초원`);
}
// 몬스터·배고픔 없이 시간만 흘린다
const live = (s, sec) => { for (let i = 0; i < sec * 20; i++) { s.raid = []; s.mobs = []; s.popups.length = 0; s.hp = s.food = s.hydration = s.temp = 100; RE.update(s, 0.05); } };

{ // 캔 나무는 다시 안 나고, 가지는 다시 난다
  const s = RE.create(31);
  tools(s, 1);
  const tree = s.nodes.find(n => n.type === 'tree'), branch = s.nodes.find(n => n.type === 'branch');
  for (const n of [tree, branch]) {
    Object.assign(s.player, { x: n.x, y: n.y + 12 });
    RE.interact(s, { kind: 'node', ref: n });
    live(s, 4);
  }
  assert.ok(tree.gone < 0 && branch.gone > 0);
  at(s, MID, MID);
  live(s, 200);
  assert.ok(tree.gone < 0 && branch.gone > 0, '보통 난이도에서는 200초에 아직 안 난다');
  live(s, 260);
  assert.ok(tree.gone < 0 && !branch.gone);
}

{ // 난이도 3단계: 습격 수·재생 시간이 달라지고, 저장되고, 엉뚱한 값은 거절한다
  const s = RE.create(31);
  assert.strictEqual(s.diff, 1);
  s.t = 270 * 5 + 1; // 첫날은 적이 하나라 수가 같다
  const count = () => Object.values(RE.forecast(s)).reduce((a, b) => a + b, 0), mid = count();
  assert.ok(RE.command(s, 0, 'diff', 0) && s.diff === 0);
  const low = count();
  assert.ok(RE.command(s, 0, 'diff', 2) && s.diff === 2);
  assert.ok(low < mid && mid < count(), `${low} < ${mid} < ${count()}`);
  assert.ok(!RE.command(s, 0, 'diff', 3) && !RE.command(s, 0, 'diff', 'x') && s.diff === 2);
  assert.strictEqual(RE.load(RE.save(s)).diff, 2);
  const old = JSON.parse(RE.save(s));
  delete old.diff;
  assert.strictEqual(RE.load(JSON.stringify(old)).diff, 1, '예전 저장은 보통');
}

{ // 개척: 깃발을 꽂으면 새 자원. 밭·묘목·채석장은 개척한 땅에만
  const s = RE.create(32);
  rich(s);
  s.tools.hammer = 1;
  const inside = (tx, ty) => [-3, 0, 3].every(dx => [-3, 0, 3].every(dy => { const k = (ty + dy) * MAP + tx + dx; return s.region[k] !== s.home && s.biome[k] === 2; }));
  let spot;
  for (let ty = 8; ty < MAP - 8 && !spot; ty++) for (let tx = 8; tx < MAP - 8 && !spot; tx++) if (inside(tx, ty)) spot = [tx, ty];
  const [tx, ty] = spot;
  clearing(s, tx, ty, 2);
  at(s, tx - 1, ty);
  assert.strictEqual(RE.land(s).owned, false);
  assert.strictEqual(RE.place(s, 'farm', tx, ty), false, '미개척 땅');
  const before = s.nodes.length;
  assert.ok(RE.place(s, 'flag', tx, ty));
  assert.ok(s.nodes.length >= before + 10, '새 자원');
  assert.strictEqual(RE.land(s).owned, true);
  assert.strictEqual(RE.removeAt(s, tx, ty), false, '깃발은 남는다');
  assert.strictEqual(RE.place(s, 'flag', tx - 1, ty + 1), false, '한 땅에 한 번');
  assert.ok(RE.place(s, 'quarry', tx - 1, ty - 1));
  assert.ok(RE.place(s, 'farm', tx - 1, ty + 1));
  assert.ok(RE.place(s, 'sapling', tx - 2, ty));
  live(s, 100);
  const quarry = s.builds.find(b => b.type === 'quarry'), farm = s.builds.find(b => b.type === 'farm');
  assert.strictEqual(quarry.stock, 3);
  assert.strictEqual(farm.stock, 1);
  s.inv.stone = s.inv.berry = s.inv.grape = s.inv.ember = 0;
  for (const b of [quarry, farm]) {
    s.action = null;
    RE.interact(s, { kind: 'crop', ref: b });
    live(s, 2);
  }
  assert.ok(s.inv.stone === 3 && s.inv.berry === 1 && s.inv.grape === 1 && s.inv.ember === 1 && !quarry.stock && !farm.stock);
  live(s, 60);
  assert.ok(!s.builds.some(b => b.type === 'sapling'), '묘목은 자라서 없어진다');
  const grown = s.at.get(ty * MAP + tx - 2);
  assert.ok(grown.type === 'tree' && !grown.gone);

  const copy = RE.load(RE.save(s));
  assert.deepStrictEqual(copy.nodes.map(n => [n.type, !!n.gone]), s.nodes.map(n => [n.type, !!n.gone]));
  assert.deepStrictEqual(copy.builds, s.builds);
  assert.deepStrictEqual(copy.explored, s.explored);
  assert.strictEqual(RE.land(copy).owned, true);
  assert.strictEqual(RE.load(RE.save(s).replace('"v":4', '"v":3')), null, '작은 지도 저장은 못 잇는다');

  RE.join(s, 4);
  const guest = RE.create(s.seed);
  RE.apply(guest, JSON.parse(JSON.stringify(RE.snapshot(s))));
  assert.deepStrictEqual(guest.nodes.map(n => !!n.gone), s.nodes.map(n => !!n.gone));
  assert.strictEqual(guest.builds.find(b => b.type === 'farm').stock, farm.stock);
}

{ // 캐다 만 만큼은 남고, 마저 캐면 사라진다
  const s = RE.create(11);
  tools(s);
  const tree = s.nodes.find(n => n.type === 'tree');
  s.player.x = tree.x;
  s.player.y = tree.y + 10;
  RE.interact(s, { kind: 'node', ref: tree });
  step(s, 1);
  RE.update(s, 0.05, { x: 0, y: 1 }); // 걸으면 손을 뗀다
  assert.strictEqual(s.action, null);
  assert.ok(tree.dug > 0.3 && tree.dug < 0.5, '캔 만큼 ' + tree.dug);
  const kept = RE.load(RE.save(s)).nodes[s.nodes.indexOf(tree)].dug;
  assert.strictEqual(kept, Math.round(tree.dug * 100) / 100, '저장해도 남는다');
  RE.interact(s, { kind: 'node', ref: tree });
  assert.ok(s.action.left < s.action.total * 0.7, '남은 만큼만 더 캔다');
  step(s, s.action.left + 0.1);
  assert.ok(tree.gone < 0);
  assert.strictEqual(tree.dug, 0);
}
{ // 일시정지: 시간이 멈추고, 다시 시작과 채팅 말고는 막힌다
  const s = RE.create(12);
  assert.ok(RE.command(s, 0, 'pause', true));
  const t = s.t;
  step(s, 2);
  assert.strictEqual(s.t, t);
  assert.strictEqual(RE.command(s, 0, 'eat'), false);
  RE.join(s, 4);
  assert.ok(RE.command(s, 1, 'chat', '잠깐만'));
  const guest = RE.create(s.seed);
  RE.apply(guest, JSON.parse(JSON.stringify(RE.snapshot(s))));
  assert.strictEqual(guest.paused, true);
  assert.ok(RE.command(s, 1, 'pause', false), '손님도 다시 시작한다');
  step(s, 1);
  assert.ok(s.t > t);
  s.popups.push({});
  assert.strictEqual(RE.command(s, 0, 'pause', true), false, '알림창이 떠 있으면 멈추지 않는다');
}
{ // 길은 빠르고 늪은 느리다
  const s = RE.create(33);
  rich(s);
  Object.assign(s.tools, { hammer: 1, shovel: 1 });
  clearing(s, MID, MID, 8);
  const walk = () => {
    at(s, MID - 4, MID);
    for (let i = 0; i < 20; i++) RE.update(s, 0.05, { x: 1, y: 0 });
    return s.player.x - ((MID - 4) * TILE + 8);
  };
  const plain = walk();
  for (let x = MID - 4; x <= MID + 4; x++) {
    at(s, x, MID + 1);
    assert.ok(RE.place(s, 'level', x, MID) && RE.place(s, 'road', x, MID), '길 ' + x);
  }
  assert.ok(walk() > plain * 1.4);
  s.paving.fill(0);
  s.builds = [];
  s.grid.clear();
  for (let x = MID - 5; x <= MID + 5; x++) s.biome[MID * MAP + x] = 3;
  assert.ok(walk() < plain * 0.75);
}

{ // 채팅: 둘일 때만, 다듬어서
  const s = pair(40);
  s.fx.length = 0;
  assert.strictEqual(RE.command(s, 1, 'chat', '  안녕 \n\u202e 반가워  '), true);
  const line = s.fx.find(e => e.type === 'chat');
  assert.deepStrictEqual([line.text, line.by, line.who], ['안녕    반가워', 1, null]);
  assert.strictEqual(RE.command(s, 0, 'chat', '   '), false);
  assert.strictEqual(RE.command(s, 0, 'chat', 7), false);
  s.fx.length = 0;
  RE.command(s, 0, 'chat', 'a'.repeat(500));
  assert.strictEqual(s.fx[0].text.length, RE.CHAT_MAX);
  RE.part(s);
  assert.strictEqual(RE.command(s, 0, 'chat', '혼잣말'), false);
}

// 가방: 재료마다 한도. 가득 차면 캐지 않고 남겨 두고, 이미 가진 것은 줄이지 않는다
{
  const s = RE.create(3);
  assert.strictEqual(RE.cap(s), 50);
  tools(s, 1);
  const [a, b] = s.nodes.filter(n => n.type === 'tree' && !n.gone);
  s.inv.wood = 49;
  Object.assign(s.player, { x: a.x, y: a.y + 14 });
  RE.interact(s, { kind: 'node', ref: a });
  step(s, 4);
  assert.strictEqual(s.inv.wood, 50, '한도까지만 담는다');
  Object.assign(s.player, { x: b.x, y: b.y + 14 });
  RE.interact(s, { kind: 'node', ref: b });
  assert.strictEqual(s.action, null, '가득 차면 캐지 않는다');
  assert.ok(!b.gone);
  Object.assign(s.inv, { hide: 3, grass: 12, rope: 4 });
  assert.ok(!RE.craft(s, 'bag1'), '천 가방도 작업대가 있어야');
  const bx = ((s.player.x / TILE) | 0) + 1, by = (s.player.y / TILE) | 0, bench = { type: 'bench', tx: bx, ty: by, hp: 40 };
  s.builds.push(bench);
  s.grid.set(by * MAP + bx, bench);
  assert.ok(RE.craft(s, 'bag1'));
  assert.strictEqual(RE.cap(s), 90);
  RE.interact(s, { kind: 'node', ref: b });
  assert.ok(s.action, '가방을 메면 다시 캔다');
  s.inv.stone = 99;
  s.tools.bag = 0;
  assert.ok(!RE.craft(s, 'axe1') && s.inv.stone === 99, '넘친 재료는 그대로');
  s.tools.bag = 0;
  Object.assign(s.inv, { grass: 4, bandage: 50 });
  assert.strictEqual(RE.craft(s, 'bandage'), false, '가득 찬 물건은 못 만든다');
  s.inv.bandage = 0;
  assert.ok(RE.craft(s, 'bandage'));
  assert.strictEqual(s.inv.bandage, 1);
}

// 손에 들기: 가진 도구만 들고, 싸움은 든 것으로
{
  const s = RE.create(3);
  assert.strictEqual(RE.command(s, 0, 'equip', 'hoe'), false, '없는 도구는 못 든다');
  assert.strictEqual(RE.command(s, 0, 'equip', 'bag'), false, '가방은 손에 드는 것이 아니다');
  tools(s, 1);
  assert.strictEqual(RE.attackPower(s), 3, '자동은 더 센 검');
  assert.ok(RE.command(s, 0, 'equip', 'axe'));
  assert.strictEqual(RE.attackPower(s), 2);
  assert.ok(RE.command(s, 0, 'equip', ''));
  assert.strictEqual(RE.attackPower(s), 3);
  assert.strictEqual(RE.command(s, 0, 'wear', 'coat'), undefined);
  assert.strictEqual(s.wear, '', '안 만든 옷은 못 입는다');
  s.tools.coat = 1;
  RE.command(s, 0, 'wear', 'coat');
  assert.strictEqual(s.wear, 'coat');
}

// 옷: 방한복은 밤에 덜 춥고, 만들면 바로 입는다
{
  const cold = wear => {
    const s = RE.create(3);
    clearing(s);
    s.t = 200;
    s.wear = wear;
    step(s, 20);
    return s.temp;
  };
  assert.ok(cold('coat') > cold(''), '방한복');
  const s = RE.create(3);
  rich(s);
  clearing(s);
  s.tools.hammer = 1;
  assert.ok(RE.place(s, 'bench', 65, 64));
  assert.ok(RE.craft(s, 'raincoat'));
  assert.strictEqual(s.wear, 'raincoat');
}

// 땅 파기·강 메우기, 저장과 협동
{
  const s = RE.create(3);
  clearing(s, 64, 64, 6);
  const k = (tx, ty) => ty * MAP + tx;
  s.water[k(68, 64)] = WATER;
  s.tools.hoe = 1;
  s.face = [1, 0];
  assert.strictEqual(RE.groundCheck(s, 'till', 65, 64), '괭이를 들어야 한다');
  RE.command(s, 0, 'equip', 'hoe');
  assert.strictEqual(RE.groundCheck(s, 'till', 65, 64), null, '조건 없이 판다');
  assert.strictEqual(RE.nearby(s).kind, 'till');
  RE.interact(s);
  step(s, 2);
  assert.strictEqual(s.soil[k(65, 64)], 1);
  assert.strictEqual(RE.groundCheck(s, 'till', 65, 64), '이미 비옥한 땅이다');
  s.water[k(68, 64)] = 0;
  assert.strictEqual(JSON.stringify(RE.pack(s, { kind: 'till', tx: 65, ty: 64 })), '{"kind":"till","tx":65,"ty":64}');

  // 비옥한 땅의 밭은 두 배 빨리 자란다
  rich(s);
  s.tools.hammer = 1;
  assert.ok(RE.place(s, 'farm', 65, 64) && RE.place(s, 'farm', 65, 66));
  s.biome[k(65, 66)] = s.biome[k(65, 64)];
  step(s, 5);
  const [rich1, plain] = [65, 66].map((_, i) => s.builds.find(b => b.tx === 65 && b.ty === (i ? 66 : 64)));
  assert.ok(Math.abs(rich1.grow - plain.grow * 2) < 0.01, `두 배: ${rich1.grow} / ${plain.grow}`);

  // 바위산을 파면 흙이 나오고 땅이 바뀐다. 굴착기는 더 많이 푼다
  s.inv.dirt = 0;
  s.biome[k(63, 64)] = 2;
  s.tools.shovel = 1;
  RE.command(s, 0, 'equip', 'shovel');
  s.face = [-1, 0];
  assert.strictEqual(RE.nearby(s).kind, 'dig');
  RE.interact(s);
  step(s, 2.5);
  assert.deepStrictEqual([s.inv.dirt, s.soil[k(63, 64)]], [2, 1]);
  s.tools.shovel = 2;
  s.biome[k(63, 65)] = 2;
  RE.interact(s, { kind: 'dig', tx: 63, ty: 65 });
  step(s, 2);
  assert.strictEqual(s.inv.dirt, 10, '굴착기');

  // 원래 강이던 칸을 메운다
  const wet = s.water.findIndex((v, i) => v === WATER && i % MAP > 1 && i > MAP * 2 && !s.water[i - 1]);
  const wx = wet % MAP, wy = (wet / MAP) | 0;
  at(s, wx - 1, wy);
  s.face = [1, 0];
  s.inv.dirt = 4;
  assert.ok(/흙 5/.test(RE.groundCheck(s, 'fill', wx, wy)));
  s.inv.dirt = 7;
  RE.interact(s, { kind: 'fill', tx: wx, ty: wy });
  step(s, 1.5);
  assert.deepStrictEqual([s.water[wet], s.filled[wet], s.inv.dirt], [0, 1, 2]);

  const copy = RE.load(RE.save(s));
  assert.deepStrictEqual([copy.water[wet], copy.soil[k(65, 64)], copy.held, copy.tools.shovel], [0, 1, 'shovel', 2]);

  // 메운 땅은 시간이 지나면 비옥해진다. 저장해도 이어지고, 예전에 메운 칸도 마찬가지
  const later = t => { t.t += 121; t.mobs = []; t.raid = []; t.popups.length = 0; RE.update(t, 0.05); return t.soil[wet]; };
  assert.strictEqual(copy.soil[wet], 0, '바로는 아니다');
  assert.strictEqual(later(copy), 1, '2분 뒤');
  assert.strictEqual(copy.curing.length, 0);
  const before = JSON.parse(RE.save(s));
  delete before.curing;
  const aged = RE.load(JSON.stringify(before));
  assert.deepStrictEqual([aged.soil[wet], aged.curing.length], [0, 1]);
  assert.strictEqual(later(aged), 1);

  // 예전 저장에는 새 항목이 없다
  const d = JSON.parse(RE.save(s));
  for (const key of ['soil', 'filled', 'held', 'wear']) delete d[key];
  delete d.tools.bag;
  delete d.inv.dirt;
  const old = RE.load(JSON.stringify(d));
  assert.deepStrictEqual([old.tools.bag, old.inv.dirt, old.held, old.wear, old.soil[k(65, 64)]], [0, 0, '', '', 0]);

  // 손님 화면: 땅은 같이 바뀌고, 든 것과 옷은 사람마다
  RE.join(s, 4);
  s.wear = 'coat';
  const guest = RE.create(s.seed);
  RE.apply(guest, JSON.parse(JSON.stringify(RE.snapshot(s))));
  assert.deepStrictEqual([guest.water[wet], guest.filled[wet], guest.soil[k(65, 64)]], [0, 1, 1]);
  assert.deepStrictEqual([guest.held, guest.wear, guest.crew[0].held, guest.crew[0].wear], ['', '', 'shovel', 'coat']);
  s.crew[0].tools.hoe = 1;
  assert.ok(RE.command(s, 1, 'equip', 'hoe'));
  assert.deepStrictEqual([s.held, s.crew[0].held], ['shovel', 'hoe']);
}

// 모래 파기 · 열매 3종 · 설원 추위 · 화산 피해
{
  const k = (tx, ty) => ty * MAP + tx;
  const s = RE.create(3);
  clearing(s, 64, 64, 6);
  rich(s);
  Object.assign(s.tools, { shovel: 1, hammer: 1 });
  RE.command(s, 0, 'equip', 'shovel');
  s.face = [1, 0];
  s.biome[k(65, 64)] = 4;
  assert.strictEqual(RE.nearby(s).label, '모래 파기');
  assert.strictEqual(RE.placeCheck(s, 'sapling', 65, 64), '모래땅은 삽이나 괭이로 파야 나무가 자란다');
  RE.interact(s);
  step(s, 2.5);
  assert.strictEqual(s.soil[k(65, 64)], 0, '모래는 오래 걸린다');
  step(s, 1);
  assert.strictEqual(s.soil[k(65, 64)], 1);
  assert.strictEqual(RE.placeCheck(s, 'sapling', 65, 64), null);
  assert.strictEqual(RE.nearby(s), null, '판 자리는 다시 안 판다');

  // 덤불: 자리에 따라 종류가 정해지고, 따면 사라져 다시 나지 않는다
  assert.strictEqual(new Set(s.nodes.filter(n => n.type === 'bush').map(RE.berryOf)).size, 3);
  const b = s.nodes.find(n => n.type === 'bush');
  b.gone = 0;
  Object.assign(s.inv, { berry: 0, grape: 0, ember: 0, grass: 0 });
  Object.assign(s.player, { x: b.x, y: b.y + 14 });
  assert.strictEqual(RE.nearby(s).label, `${RE.ITEMS[RE.berryOf(b)]} 따기`);
  RE.interact(s, { kind: 'node', ref: b });
  step(s, 2);
  assert.deepStrictEqual([s.inv[RE.berryOf(b)], s.inv.grass, b.gone], [2, 2, -1]);
  assert.strictEqual(RE.NODES.bush.back, -1, '다시 안 난다');

  // 비용의 '열매'는 섞어서 낸다
  Object.assign(s.inv, { berry: 1, grape: 1, ember: 0, grass: 9 });
  assert.ok(RE.has(s, { berry: 2 }) && !RE.has(s, { berry: 3 }));
  assert.strictEqual(RE.costText({ berry: 2 }), '열매 2');
  s.inv.ember = 2;
  s.inv.cooked = 0;
  s.tools.bag = 3;
  clearing(s, 64, 64, 6);
  assert.ok(RE.place(s, 'campfire', 64, 66) && RE.craft(s, 'cooked'));
  assert.deepStrictEqual([s.inv.berry, s.inv.grape, s.inv.ember, s.inv.cooked], [0, 0, 1, 1]);

  // 먹기: 추우면 불꽃열매, 목마르면 머루, 아니면 있는 것부터
  for (const k in RE.MEALS) s.inv[k] = 0;
  Object.assign(s.inv, { berry: 1, grape: 1, ember: 1 });
  Object.assign(s, { temp: 40, hydration: 40, food: 40 });
  RE.eat(s);
  assert.deepStrictEqual([s.inv.ember, s.temp, s.food], [0, 55, 45]);
  s.temp = 100;
  RE.eat(s);
  assert.deepStrictEqual([s.inv.grape, s.hydration], [0, 58]);
  RE.eat(s);
  assert.deepStrictEqual([s.inv.berry, s.food], [0, 60]);

  // 설원은 춥고, 화산은 조금씩 다친다. 집 둘레는 괜찮다
  const stay = (biome, sec, near = false) => {
    const t = RE.create(3);
    clearing(t, 64, 64, 6);
    for (const r of [t.cabin, t.bunker]) Object.assign(r, { x: 0, y: 0 });
    if (near) Object.assign(t.cabin, { x: 64 * TILE, y: 63 * TILE });
    for (let y = 58; y <= 70; y++) for (let x = 58; x <= 70; x++) t.biome[y * MAP + x] = biome;
    t.hp = 60;
    for (let i = 0; i < sec * 20; i++) { t.mobs = []; t.popups.length = 0; RE.update(t, 0.05); }
    return t;
  };
  const meadow = stay(0, 30), snow = stay(6, 30), lava = stay(8, 30);
  assert.ok(meadow.temp === 100 && snow.temp < 85, `설원 체온 ${snow.temp}`);
  assert.ok(meadow.hp > 60 && lava.hp < 45 && lava.hp > 30, `화산 체력 ${lava.hp}`);
  assert.ok(stay(8, 30, true).hp > 60 && stay(6, 30, true).temp === 100, '집 둘레');
  assert.deepStrictEqual([RE.land(lava).hazard, RE.land(snow).hazard, RE.land(meadow).hazard], ['뜨겁다', '춥다', undefined]);

  // 들어서는 순간 알린다
  const t = stay(0, 1);
  for (let x = 66; x <= 70; x++) t.biome[64 * MAP + x] = 8;
  t.fx.length = 0;
  for (let i = 0; i < 20; i++) RE.update(t, 0.05, { x: 1, y: 0 });
  assert.strictEqual(t.fx.filter(e => e.type === 'toast' && /화산/.test(e.text)).length, 1, '들어설 때 한 번');
}

console.log('OK: 모든 규칙 검사 통과');

// ── 바닥에 남긴 자원 · 사냥감 · 새 적 · 방어 시설 · 내구도 ──
const mk = (s, type, dx, dy = 0, extra = {}) => ({ id: ++s.mobId, type, x: s.player.x + dx, y: s.player.y + dy, hp: 1, max: 1, cd: 99, stun: 99, kx: 0, ky: 0, walk: 0, flip: false, side: 1, ...extra });
const awake = hp => ({ cd: 0, stun: 0, hp, max: hp });
const field = seed => { // 넓은 평지에 선 밤 검사용
  const s = RE.create(seed);
  clearing(s, 64, 64, 8);
  rich(s);
  s.tools.hammer = 1;
  s.learned = { wall: 1, spikes: 1, ballista: 1, firepot: 1 };
  return s;
};
const night = s => { s.t = RE.DAY + 5; step(s, 0.05); s.raid = []; s.mobs = []; };
const box = (s, type) => { for (const [x, y] of [[63, 63], [64, 63], [65, 63], [63, 64], [65, 64], [63, 65], [64, 65], [65, 65]]) assert.ok(RE.place(s, type, x, y)); };

{ // 가득 차면 넘친 만큼 바닥에 남고, 자리가 나면 지나가며 줍는다
  const s = RE.create(21);
  clearing(s);
  s.tools.sword = 3;
  s.inv.hide = RE.cap(s) - 1;
  s.mobs = [mk(s, 'wolf', 20)];
  RE.interact(s);
  assert.strictEqual(s.inv.hide, RE.cap(s));
  assert.deepStrictEqual(s.drops.map(d => d.items), [{ hide: 1 }], '넘친 가죽은 바닥에');
  s.atkCd = 0;
  s.mobs = [mk(s, 'wolf', 22)];
  RE.interact(s);
  assert.deepStrictEqual(s.drops.map(d => d.items), [{ hide: 3 }], '가까우면 한 더미로');
  s.player.x += 12;
  step(s, 0.2);
  assert.deepStrictEqual(s.drops[0].items, { hide: 3 }, '가득 차 있으면 그대로');
  assert.deepStrictEqual(RE.load(RE.save(s)).drops, s.drops);
  s.inv.hide = RE.cap(s) - 2;
  step(s, 0.2);
  assert.deepStrictEqual([s.inv.hide, s.drops[0].items], [RE.cap(s), { hide: 1 }], '들어가는 만큼만');
  s.inv.hide = 0;
  step(s, 0.2);
  assert.deepStrictEqual([s.inv.hide, s.drops], [1, []]);
}

{ // 낮에는 사냥감, 밤에는 숨고, 사냥감은 먼저 덤비지 않는다
  const s = RE.create(22);
  s.learned.frog = 1; // 개구리는 따로 본다
  clearing(s, 64, 64, 20);
  s.wildT = 0;
  step(s, 0.1);
  assert.ok(s.mobs.length === 1 && ['deer', 'boar'].includes(s.mobs[0].type), '낮에 사냥감이 나온다');
  assert.strictEqual(Math.round(s.wildT), 45, '다음 사냥감은 45초 뒤');
  s.mobs = [mk(s, 'deer', 200), mk(s, 'boar', -200)];
  s.wildT = 0;
  step(s, 0.1);
  assert.strictEqual(s.mobs.length, 2, '사냥감은 둘까지만');
  s.mobs = [mk(s, 'deer', 20, 0, awake(6))];
  assert.strictEqual(RE.nearby(s).label, '사냥');
  const gap = () => Math.hypot(s.mobs[0].x - s.player.x, s.mobs[0].y - s.player.y);
  step(s, 0.6);
  assert.ok(gap() > 35, `사슴은 달아난다 ${gap()}`);
  s.mobs = [mk(s, 'boar', 20, 0, awake(14))];
  step(s, 0.5);
  assert.strictEqual(s.hp, 100, '건드리지 않은 멧돼지는 덤비지 않는다');
  s.mobs[0].x = s.player.x + 18;
  s.mobs[0].y = s.player.y;
  RE.interact(s);
  step(s, 3);
  assert.ok(s.hp < 100, '맞은 멧돼지는 돌진한다');
  s.hp = 100;
  s.t = RE.DAY - 0.01;
  step(s, 0.1);
  assert.ok(s.mobs.every(RE.hostile), '밤에는 사냥감이 없다');
  s.raid = [];
  s.t = RE.CYCLE - 0.01;
  s.mobs = [mk(s, 'deer', 100)];
  step(s, 0.1);
  assert.deepStrictEqual(s.mobs.map(m => m.type), ['deer'], '아침에도 남는다');
}

{ // 습격 예고, 박쥐, 해골 궁수
  const s = field(23);
  assert.deepStrictEqual(RE.forecast(s), { wolf: 1 });
  s.t = RE.CYCLE + 1;
  assert.deepStrictEqual(RE.forecast(s), { wolf: 1, ghoul: 1, bat: 2 });
  night(s);
  box(s, 'wall');
  s.mobs = [mk(s, 'archer', 80, 0, awake(8))];
  step(s, 4);
  assert.deepStrictEqual([s.hp, s.arrows.length], [100, 0], '돌담이 화살을 막는다');
  s.mobs = [mk(s, 'bat', 40, 0, awake(3))];
  step(s, 4);
  assert.ok(s.hp < 100, '박쥐는 담을 넘는다');
  s.builds = [];
  s.grid.clear();
  s.hp = 100;
  s.mobs = [mk(s, 'archer', 80, 0, awake(8))];
  step(s, 3);
  assert.ok(s.hp < 100, '막는 것이 없으면 화살에 맞는다');
}

{ // 폭발 벌레는 건물에 붙어 터지고, 거미줄은 느리게 한다
  const s = field(24);
  night(s);
  assert.ok(RE.place(s, 'fence', 67, 64));
  s.mobs = [mk(s, 'bomber', 90, 0, awake(5))];
  step(s, 4);
  assert.strictEqual(s.mobs.length, 0, '터지면 사라진다');
  assert.ok(s.builds[0].hp < 60 - 40, `울타리가 크게 부서진다 ${s.builds[0].hp}`);
  s.mobs = [mk(s, 'spider', 50, 0, awake(9))];
  step(s, 2);
  assert.ok(s.web > 0, '거미줄에 걸린다');
  s.mobs = [];
  const run = () => { const x = s.player.x; RE.update(s, 0.1, { x: -1, y: 0 }); return x - s.player.x; };
  const slow = run();
  s.web = 0;
  assert.ok(run() > slow * 1.8, '거미줄에 걸리면 절반 빠르기');
}

{ // 쇠뇌는 세게, 화염 항아리는 한꺼번에, 가시 덫은 나는 것을 못 잡는다
  const s = field(25);
  night(s);
  assert.ok(RE.place(s, 'ballista', 67, 64));
  s.mobs = [mk(s, 'golem', 90, 0, { hp: 34, max: 34 })];
  step(s, 1);
  assert.strictEqual(s.mobs[0].hp, 20);
  s.builds = [];
  s.grid.clear();
  s.mobs = [];
  assert.ok(RE.place(s, 'firepot', 67, 64));
  s.mobs = [0, 6, 12].map(d => mk(s, 'wolf', 48 + d, 0, { hp: 6, max: 6 }));
  step(s, 0.1);
  assert.strictEqual(s.mobs.length, 0, '항아리가 터져 셋 다 쓰러진다');
  s.builds = [];
  s.grid.clear();
  assert.ok(RE.place(s, 'spikes', 67, 64));
  s.mobs = [mk(s, 'bat', 56, 0, { hp: 3, max: 3 })];
  step(s, 1);
  assert.strictEqual(s.mobs[0].hp, 3);
}

{ // 내구도: 쓰면 닳고, 다 닳으면 못 쓰고, 수리하면 다시 쓴다
  const s = RE.create(26);
  rich(s);
  s.tools.axe = 1;
  const tree = s.nodes.find(n => n.type === 'tree' && !n.gone);
  Object.assign(s.player, { x: tree.x - 14, y: tree.y });
  s.used.axe = RE.LIFE.axe[0] - 1;
  s.inv.wood = 0;
  RE.interact(s, { kind: 'node', ref: tree });
  step(s, 4);
  assert.strictEqual(s.used.axe, RE.LIFE.axe[0], '한 번 캘 때마다 닳는다');
  assert.ok(RE.broken(s, 'axe') && RE.level(s, 'axe') === 0);
  assert.strictEqual(s.tools.axe, 1, '사라지지는 않는다');
  const other = s.nodes.find(n => n.type === 'tree' && !n.gone && n !== tree) || tree;
  Object.assign(s.player, { x: other.x - 14, y: other.y });
  RE.interact(s, { kind: 'node', ref: other });
  assert.strictEqual(s.action, null, '다 닳으면 못 벤다');
  assert.strictEqual(RE.command(s, 0, 'mend', 'axe'), false, '작업대 없이는 못 고친다');
  clearing(s, 40, 40);
  rich(s);
  s.tools.hammer = 1;
  assert.ok(RE.place(s, 'bench', 41, 40));
  const wood = s.inv.wood = 9;
  assert.ok(RE.command(s, 0, 'mend', 'axe'));
  assert.deepStrictEqual([s.used.axe, s.inv.wood], [0, wood - RE.mendCost(s, 'axe').wood]);
  s.builds = [];
  s.grid.clear();
  s.used.hammer = RE.LIFE.hammer[0];
  assert.strictEqual(RE.place(s, 'fence', 41, 40), false, '망치가 다 닳으면 못 짓는다');
  assert.ok(RE.command(s, 0, 'mend', 'hammer'), '망치는 어디서나 고친다');
}

{ // 옷도 닳고, 옛 저장은 새것으로 연다
  const s = RE.create(27);
  clearing(s);
  s.tools.coat = 1;
  s.wear = 'coat';
  s.t = RE.CYCLE - 0.01;
  step(s, 0.1);
  assert.strictEqual(s.used.coat, 1, '방한복은 밤마다 닳는다');
  s.tools.armor = 1;
  s.wear = 'armor';
  s.mobs = [mk(s, 'ghoul', 8, 0, awake(10))];
  step(s, 0.1);
  assert.strictEqual(s.used.armor, 1, '갑옷은 맞을 때 닳는다');
  const d = JSON.parse(RE.save(s));
  delete d.used;
  delete d.drops;
  const back = RE.load(JSON.stringify(d));
  assert.deepStrictEqual([Object.values(back.used).every(n => n === 0), back.drops], [true, []]);
}
{ // 둘이 할 때 바닥 자원·내구도·화살·거미줄이 손님에게도 간다
  const s = pair(28);
  s.drops = [{ x: 1, y: 2, items: { wood: 3 } }];
  s.crew[0].used.axe = 5;
  s.arrows = [{ x: 1, y: 2, vx: 0, vy: 0, t: 1, dmg: 0, web: 0 }];
  s.crew[0].web = 2;
  const guest = RE.create(s.seed);
  RE.apply(guest, JSON.parse(JSON.stringify(RE.snapshot(s))));
  assert.deepStrictEqual([guest.drops, guest.used.axe, guest.arrows.length, guest.web], [s.drops, 5, 1, 2]);
  s.tools.axe = 1;
  assert.strictEqual(RE.command(s, 1, 'mend', 'nothing'), false);
}
console.log('OK: 생존·방어 검사 통과');


// 던전: 동굴 입구로 들어서면 지도가 바뀌고, 층을 비워야 아래로 내려간다. 5층 끝에 유물
const wipe = s => { s.mobs = []; step(s, 0.1); };
const to = (s, what) => Object.assign(s.player, RE.deepSpot(s, what));
{
  const s = RE.create(31);
  assert.strictEqual(s.caves.length, 3);
  const c = s.caves[0], mouth = RE.mouthAt(c);
  assert.ok(RE.placeCheck(s, 'campfire', ...RE.turned(c, 2, 3)).includes('동굴'), '동굴에는 못 짓는다');
  step(s, 0.1);
  Object.assign(s.player, mouth);
  assert.strictEqual(RE.nearby(s).label, '던전 들어가기');
  const above = { builds: s.builds.length, nodes: s.nodes.length, t: s.t };
  RE.interact(s);
  assert.deepStrictEqual([s.dive.i, s.dive.floor, s.dive.open, s.nodes.length, s.caves.length], [0, 1, false, 0, 0]);
  assert.ok(s.mobs.length >= 7 && s.mobs.every(m => m.deep), '층을 지키는 괴물');
  assert.notStrictEqual(RE.nearby(s)?.kind, 'climb', '들어서자마자 E를 눌러도 도로 나가지 않는다');
  assert.ok(RE.placeCheck(s, 'campfire', 64, 64).includes('던전'), '던전에는 못 짓는다');
  s.hp = 1e9;
  step(s, 5);
  assert.strictEqual(s.t, above.t, '바깥 시간은 멈춘다');
  assert.ok(s.mobs.every(m => m.type === 'bat' || !s.wall[((m.y / 16) | 0) * MAP + ((m.x / 16) | 0)]), '괴물은 벽에 안 들어간다');
  s.hp = 100;
  RE.interact(s, { kind: 'stair' });
  assert.strictEqual(s.dive.floor, 1, '괴물이 남으면 못 내려간다');
  wipe(s);
  assert.ok(s.dive.open && s.delve[0].floor === 1);
  to(s, 'stair');
  assert.strictEqual(RE.nearby(s).label, '2층으로');
  to(s, 'chest');
  assert.strictEqual(RE.nearby(s).kind, 'loot');
  s.tools.bag = 3;
  RE.interact(s);
  assert.strictEqual(s.popups[0].tier, 'wood');
  s.popups.length = 0;
  RE.interact(s, { kind: 'loot' });
  assert.strictEqual(s.popups.length, 0, '상자는 한 번만');
  for (let floor = 2; floor <= 5; floor++) {
    RE.interact(s, { kind: 'stair' });
    assert.strictEqual(s.dive.floor, floor);
    if (floor === 5) assert.ok(s.mobs.some(m => m.type === 'boss'), '5층에는 주인이 있다');
    wipe(s);
  }
  to(s, 'chest');
  RE.interact(s);
  assert.deepStrictEqual([s.relics, s.popups[0].tier], [[c.relic], 'relic']);
  s.popups.length = 0;
  RE.interact(s, { kind: 'stair' });
  assert.deepStrictEqual([s.dive, s.nodes.length, s.caves.length, s.builds.length], [null, above.nodes, 3, above.builds]);
  assert.ok(Math.hypot(s.player.x - mouth.x, s.player.y - mouth.y) < 30, '동굴 앞으로 나온다');
  RE.interact(s, { kind: 'mouth', i: 0 });
  assert.strictEqual(s.dive, null, '비운 던전은 사흘 뒤에');
  s.t += RE.CYCLE * 3;
  RE.interact(s, { kind: 'mouth', i: 0 });
  assert.strictEqual(s.dive.floor, 1);
}
{ // 쓰러지면 동굴 앞에서 깨고 깬 층 다음부터. 안에서 저장하면 바깥이 남고, 손님도 같은 층을 본다
  const s = RE.create(31);
  RE.interact(s, { kind: 'mouth', i: 1 });
  wipe(s);
  RE.interact(s, { kind: 'stair' });
  s.hp = 0;
  step(s, 0.1);
  assert.ok(!s.over && !s.dive && s.hp > 0, '게임은 끝나지 않는다');
  RE.interact(s, { kind: 'mouth', i: 1 });
  assert.strictEqual(s.dive.floor, 2, '깬 층 다음부터');
  const back = RE.load(RE.save(s));
  assert.ok(back && !back.dive && back.nodes.length > 100 && back.caves.length === 3, '안에서 저장해도 바깥이 남는다');
  assert.ok(Math.hypot(back.player.x - RE.mouthAt(back.caves[1]).x, back.player.y - RE.mouthAt(back.caves[1]).y) < 30);
  const guest = RE.create(31), send = () => RE.apply(guest, JSON.parse(JSON.stringify(RE.snapshot(s))));
  send();
  assert.deepStrictEqual([guest.dive.floor, guest.mobs.length, guest.wall.join('') === s.wall.join('')], [2, s.mobs.length, true]);
  RE.interact(s, { kind: 'climb' });
  send();
  assert.deepStrictEqual([guest.dive, guest.caves.length, guest.nodes.length > 100], [null, 3, true]);
}
{ // 협동: 함께 들어가고, 모두 쓰러지면 함께 나온다
  const s = RE.create(31);
  RE.join(s, 1, 'guard');
  RE.interact(s, { kind: 'mouth', i: 0 });
  assert.ok(Math.hypot(s.crew[0].player.x - s.player.x, s.crew[0].player.y - s.player.y) < 40, '동료도 함께 들어온다');
  s.hp = 0;
  s.crew[0].hp = 0;
  step(s, 0.1);
  assert.ok(!s.over && !s.dive && !s.down && !s.crew[0].down && s.crew[0].hp > 0);
}
{ // 가득 차서 바닥에 남긴 것은 다음 층 들머리와 동굴 앞으로 따라온다. 안에서는 탈것을 못 탄다
  const s = RE.create(31);
  s.tools.bike = 1;
  RE.command(s, 0, 'ride', 'bike');
  RE.interact(s, { kind: 'mouth', i: 0 });
  assert.strictEqual(s.ride, '', '들어가면 내린다');
  assert.strictEqual(RE.command(s, 0, 'ride', 'bike'), false);
  s.drops.push({ x: 1, y: 1, items: { stone: 3 } });
  wipe(s);
  RE.interact(s, { kind: 'stair' });
  assert.deepStrictEqual([s.drops.length, s.drops[0].items.stone], [1, 3]);
  assert.ok(Math.hypot(s.drops[0].x - RE.deepSpot(s, 'entry').x, s.drops[0].y - RE.deepSpot(s, 'entry').y) < 40);
  RE.interact(s, { kind: 'climb' });
  const door = RE.mouthAt(s.caves[0]);
  assert.ok(s.drops.some(d => d.items.stone === 3 && Math.hypot(d.x - door.x, d.y - door.y) < 40));
}
{ // 층은 넓고, 어느 판이든 상자·계단·괴물 자리까지 걸어갈 수 있다
  for (let seed = 1; seed <= 40; seed++) {
    for (let floor = 1; floor <= 5; floor++) {
      const m = RE.planFloor(seed, seed % 3, floor), seen = new Set([m.entry.join()]), queue = [m.entry];
      for (const [x, y] of queue) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const at = [x + dx, y + dy];
          if (!seen.has(at.join()) && m.plan[at[1]]?.[at[0]] === '.') { seen.add(at.join()); queue.push(at); }
        }
      }
      assert.ok(seen.size >= 450, `${seed}/${floor}: 좁다 ${seen.size}`);
      for (const p of [m.stair, m.chest, ...m.spots]) assert.ok(seen.has(p.join()), `${seed}/${floor}: 못 가는 곳 ${p}`);
      assert.ok(m.spots.length >= 10, `${seed}/${floor}: 괴물 자리 ${m.spots.length}`);
    }
  }
  console.log('OK: 던전 검사 통과');
}

// 감정 표현과 벙커 전용 버섯 재배상
{
  const s = RE.create(8);
  s.fx.length = 0;
  assert.strictEqual(RE.command(s, 0, 'emote', '__proto__'), false);
  assert.ok(RE.command(s, 0, 'emote', 'heart') && s.fx.some(e => e.type === 'emote' && e.k === 'heart'));
  s.tools.hammer = 1;
  s.tools.bag = 3;
  Object.assign(s.inv, { wood: 20, grass: 20, mushroom: 1 });
  Object.assign(s.bunker, { x: 1024, y: 1024, open: true });
  Object.assign(s, { inside: 'cabin', out: { x: 500, y: 500 } });
  s.cabin.stage = 2;
  assert.ok(RE.placeCheck(s, 'mushbed', 1, 1).includes('벙커'));
  s.inside = 'bunker';
  Object.assign(s.player, { x: 40, y: 40 });
  assert.ok(RE.place(s, 'mushbed', 1, 2));
  const bed = s.bunker.items.find(i => i.type === 'mushbed');
  s.hp = 1e9;
  step(s, 200);
  assert.strictEqual(bed.stock, 1, '벙커에서 버섯이 자란다');
  Object.assign(s.player, { x: 24, y: 40 });
  s.popups.length = 0;
  RE.interact(s);
  assert.deepStrictEqual([bed.stock, s.inv.mushroom], [0, 3]);
  console.log('OK: 감정 표현·버섯 재배 검사 통과');
}

// 지도 판: 올려둔 버전의 저장(판 표시 없음)은 다섯 땅 지도 그대로, 새 게임은 아홉 땅
{
  const old = RE.create(77, 1), d = JSON.parse(RE.save(old));
  delete d.map;
  const back = RE.load(JSON.stringify(d));
  assert.deepStrictEqual([back.map, Math.max(...back.biome), back.biome, back.nodes.length], [1, 4, old.biome, old.nodes.length]);
  assert.strictEqual(RE.load(RE.save(RE.create(77))).map, 2);
  console.log('OK: 지도 판 검사 통과');
}

// 효과음: 가짜 오디오 장치로 울려 본다 (0 이하 값은 진짜 장치에서 오류가 난다)
{
  let started = 0;
  const ok = (v, t) => assert.ok(v > 0 && t >= 0, `효과음 값 ${v} @ ${t}`);
  const param = () => ({ value: 0, setValueAtTime: ok, exponentialRampToValueAtTime: ok });
  const node = () => ({ gain: param(), frequency: param(), Q: param(), threshold: param(), knee: param(), ratio: param(), connect: to => to, start(t, from) { assert.ok(t >= 0 && !(from < 0)); started++; }, stop() {} });
  const fake = { currentTime: 0, sampleRate: 8000, destination: {}, resume() {}, createGain: node, createOscillator: node, createBiquadFilter: node, createBufferSource: node, createDynamicsCompressor: node, createConvolver: node, createBuffer: (c, n, rate) => ({ duration: n / rate, getChannelData: () => new Float32Array(n) }) };
  const songs = {}; // 가짜 <audio>: 어느 곡이 틀어졌는지만 본다
  function Audio(src) { const a = songs[src.split('/').pop()] = { src, paused: true, play() { a.paused = false; return Promise.resolve(); }, pause() { a.paused = true; } }; return a; }
  const load = math => new Function('window', 'Audio', 'Math', require('node:fs').readFileSync(`${__dirname}/js/audio.js`, 'utf8') + '; return SFX;')({ AudioContext: function () { return fake; } }, Audio, math);
  const SFX = load(Math);
  SFX.unlock();
  const deaths = Object.keys(RE.MOBS).map(t => `die_${t}`);
  { // 난수를 고정하고 소리마다 쓰는 높낮이를 적어 서로 다른지 본다
    const heard = [], keep = fake.createOscillator, mute = fake.createBiquadFilter;
    const spy = make => () => { const n = make(), set = n.frequency.setValueAtTime; n.frequency.setValueAtTime = (v, t) => { heard.push(Math.round(v)); set(v, t); }; return n; };
    fake.createOscillator = spy(keep);
    fake.createBiquadFilter = spy(mute);
    const still = load(Object.assign(Object.create(Math), { random: () => 0.5 }));
    still.unlock();
    const names = [...deaths, 'rock', 'ore', 'pebble', 'branch', 'rubble', 'orebreak'];
    const prints = names.map(name => { heard.length = 0; still.play(name); assert.ok(heard.length, `${name} 소리 없음`); return heard.join(); });
    assert.strictEqual(new Set(prints).size, names.length, '효과음이 서로 달라야 한다');
    fake.createOscillator = keep;
    fake.createBiquadFilter = mute;
  }
  for (const name of ['crunch', 'tree', 'oldtree', 'fell', 'mob', 'stab', 'slash', 'crit', ...deaths, 'rubble', 'orebreak', 'hurt', 'bleed', 'drip', 'bandage', 'heal', 'rock', 'eat', 'shot', 'arrow', 'web', 'fuse', 'boom', 'snap', 'step', 'step_sand', 'step_snow', 'step_wood', 'step_water', 'cricket', 'bird', 'rain', 'gale', 'fire', 'light', 'trapped', 'reward', 'click']) {
    const before = started;
    SFX.play(name);
    assert.ok(started > before, `${name} 소리 없음`);
  }
  SFX.setSound(false); // 설정 창: 효과음만 끈다
  const before = started;
  SFX.play('click');
  assert.ok(started === before && !SFX.soundOn, '효과음을 끄면 소리가 안 난다');
  SFX.setSound(true);
  SFX.play('click');
  assert.ok(started > before);
  console.log('OK: 효과음 검사 통과');

  // 배경음악: 분위기마다 정해진 CC0 곡을 조용히 틀고, 바뀌면 겹쳐 넘어가며, 끄면 멈춘다
  fake.state = 'running';
  const gains = [], real = fake.createGain;
  fake.createGain = () => { const g = real(); gains.push(g.gain); return g; };
  fake.createMediaElementSource = node;
  const playing = () => Object.keys(songs).filter(k => !songs[k].paused).sort();
  const hear = mood => { for (let i = 0; i < 80; i++) { fake.currentTime += 0.1; SFX.music(mood); } };
  for (const [mood, file] of [['day', 'day.mp3'], ['night', 'night.mp3'], ['danger', 'danger.mp3'], ['cave', 'danger.mp3']]) {
    hear(mood);
    assert.deepStrictEqual(playing(), [file], `${mood} 곡`);
    assert.ok(gains.every(g => g.value >= 0 && g.value <= 0.12), `${mood} 배경음악은 조용해야 한다`);
    assert.ok(require('node:fs').existsSync(`${__dirname}/assets/music/${file}`), `${file} 없음`);
  }
  SFX.setMusic(false);
  const silent = started;
  SFX.music('day');
  assert.ok(started === silent && !SFX.musicOn);
  console.log('OK: 배경음악 검사 통과');

  // 녹음 효과음: 불러오면 파일 소리가, 못 불러오면 합성음이 난다. 새소리는 예전 그대로
  (async () => {
    const fs = require('node:fs'), code = fs.readFileSync(`${__dirname}/js/audio.js`, 'utf8') + '; return SFX;';
    const still = Object.assign(Object.create(Math), { random: () => 0.5 });
    const open = async broken => {
      const played = [], ctx = Object.assign({}, fake, {
        decodeAudioData: (name, done) => done({ name, duration: 1 }),
        createBufferSource: () => { const n = node(), start = n.start; n.playbackRate = param(); n.start = (t, from) => { played.push(n.buffer.name ? `${n.buffer.name}@${n.playbackRate.value}` : 'synth'); start(t, from); }; return n; },
      });
      const fetch = url => Promise.resolve({ ok: !broken && fs.existsSync(`${__dirname}/${url}`), arrayBuffer: () => Promise.resolve(url.split('/').pop().replace('.mp3', '')) });
      const sfx = new Function('window', 'Audio', 'Math', 'fetch', code)({ AudioContext: function () { return ctx; } }, Audio, still, fetch);
      sfx.unlock();
      await new Promise(r => setTimeout(r, 20));
      return name => { played.length = 0; sfx.play(name); return played.join(); };
    };
    const hear = await open(false);
    const mined = ['rock', 'ore', 'pebble', 'branch', 'rubble', 'orebreak'];
    for (const name of [...mined, ...deaths, 'tree', 'oldtree', 'debris', 'break', 'bash', 'build', 'place', 'craft', 'gain', 'enter', 'trapped', 'snap', 'light', 'bandage', 'slash', 'stab', 'step_wood']) {
      const got = hear(name);
      assert.ok(got && !got.includes('synth'), `${name} 녹음 소리 없음: ${got}`);
    }
    assert.strictEqual(new Set([...mined, ...deaths].map(hear)).size, mined.length + deaths.length, '녹음 효과음도 서로 달라야 한다');
    // 다시 만든 효과음: 도끼질·캐기·철괴·대시·상자·돌 줍기·집 짓기·업그레이드
    const made = { tree: 'chop_a', oldtree: 'chop_a', rock: 'mine_a', ore: 'mineore_a', smelt: 'smelt_a', dodge: 'dash_a', reward: 'chest_a', pebble: 'pickup_a', build: 'hammer_a', built: 'built_a', upgrade: 'upgrade_a' };
    for (const [name, file] of Object.entries(made)) assert.ok(hear(name).startsWith(file), `${name} 새 소리 아님: ${hear(name)}`);
    assert.strictEqual(hear('bird'), '', '새소리는 합성음 그대로');
    assert.ok((await open(true))('tree').includes('synth'), '파일을 못 불러오면 합성음');
    // 빗소리: 녹음 하나를 이어 틀고, 비가 그치면 서서히 줄여 멈춘다. 효과음을 끄면 안 난다
    {
      const made = [], loud = [], ctx = Object.assign({}, fake, {
        createGain: () => { const n = node(); loud.push(n.gain); return n; },
        state: 'running', currentTime: 0,
        decodeAudioData: (name, done) => done({ name, duration: 30 }),
        createBufferSource: () => { const n = node(); n.playbackRate = param(); n.stopped = false; n.stop = () => { n.stopped = true; }; made.push(n); return n; },
      });
      const fetch = url => Promise.resolve({ ok: fs.existsSync(`${__dirname}/${url}`), arrayBuffer: () => Promise.resolve(url.split('/').pop().replace('.mp3', '')) });
      const sfx = new Function('window', 'Audio', 'Math', 'fetch', code)({ AudioContext: function () { return ctx; } }, Audio, still, fetch);
      sfx.unlock();
      await new Promise(r => setTimeout(r, 20));
      const live = () => made.filter(n => n.buffer && n.buffer.name === 'rain_loop' && !n.stopped);
      const run = on => { for (let i = 0; i < 40; i++) { ctx.currentTime += 0.1; sfx.rain(on); } };
      run(false);
      assert.strictEqual(made.length, 0, '비가 안 오면 아무것도 안 튼다');
      const had = loud.length;
      run(true);
      assert.strictEqual(live().length, 1, '빗소리는 하나만 이어 튼다');
      const rainVol = loud.slice(had).at(-1).value;
      assert.ok(rainVol > 0 && rainVol <= 0.2, `빗소리는 배경으로만 깔린다: ${rainVol}`);
      assert.ok(live()[0].loop && live()[0].loopEnd > live()[0].loopStart, '끊기지 않게 되풀이');
      const before = made.length;
      sfx.play('rain');
      assert.strictEqual(made.length, before, '녹음이 있으면 합성 빗소리는 안 겹친다');
      run(false);
      assert.strictEqual(live().length, 0, '비가 그치면 멈춘다');
      sfx.setSound(false);
      run(true);
      assert.strictEqual(live().length, 0, '효과음을 끄면 빗소리도 안 난다');
      sfx.setSound(true);
    }
    console.log('OK: 녹음 효과음 검사 통과');
  })();
}

// 팔 자세: 어느 순간에도 뼈 길이가 같고, 맞는 순간에 내려쳐져 있으며, 손이 뚝뚝 끊기지 않는다
{
  const Pose = require('./js/pose.js');
  const long = ([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (const name in Pose.TRACKS) for (const up of [false, true]) {
    let last = Pose.pose(name, up, 0.999).near[2];
    for (let u = 0; u < 1; u += 0.02) {
      const p = Pose.pose(name, up, u);
      for (const arm of [p.near, p.far].filter(Boolean)) {
        assert.ok(Math.abs(long(arm) - Pose.BONE) < 0.6 && Math.abs(long(arm.slice(1)) - Pose.BONE) < 0.6, `${name} ${up} ${u.toFixed(2)} 팔 길이`);
      }
      assert.ok(long([last, p.near[2]]) < 14, `${name} ${up} ${u.toFixed(2)} 손이 튄다`);
      last = p.near[2];
    }
  }
  assert.strictEqual(Pose.amount(0), 1);
  assert.ok(Pose.amount(0.7) < 0 && Math.abs(Pose.amount(0.9999) - 1) < 0.01 && Math.abs(Pose.amount(Pose.attack(0.22)) - 1) < 0.01);
  assert.deepStrictEqual([0, 0.4, 0.7, 0.95].map(u => Pose.scene('chop', u)), ['strike', 'idle', 'raise', 'strike']);
  assert.deepStrictEqual(['punch', 'reach', 'cut'].map(n => Pose.scene(n, 0.7)), ['idle', 'crouch', 'strike']);
  console.log('OK: 팔 자세 검사 통과');
}

// ── 부품·전동 장비·배터리·탈것·AI 로봇 ──
{
  const fresh = () => {
    const s = RE.create(11);
    clearing(s, 64, 64, 6);
    s.nodes.forEach(n => { if (Math.hypot(n.x - s.player.x, n.y - s.player.y) < 300) n.gone = -1; });
    tools(s, 3);
    return s;
  };
  const plant = (s, type, dx, dy, skip = 0) => { // 있는 마디 하나를 옮겨 와 곁에 세운다
    const n = s.nodes.filter(q => q.type === type)[skip];
    return Object.assign(n, { x: s.player.x + dx, y: s.player.y + dy, gone: 0, dug: 0 });
  };

  // 전기톱: 배터리가 있으면 도끼 대신, 3.5배 빠르게, 곁의 나무로 이어 간다
  let s = fresh();
  s.tools.saw = 1;
  s.power = 50;
  const one = plant(s, 'tree', 0, -14), two = plant(s, 'tree', 16, -8, 1);
  RE.interact(s, { kind: 'node', ref: one });
  assert.strictEqual(s.action.tool, 'saw');
  assert.ok(Math.abs(s.action.total - RE.NODES.tree.time / 3.5) < 0.01);
  step(s, 0.9);
  assert.ok(one.gone < 0 && s.power === 47 && s.inv.wood >= 6, '톱으로 베고 배터리가 준다');
  assert.strictEqual(s.action && s.action.ref, two, '곁의 나무로 이어 간다');
  step(s, 1);
  assert.ok(two.gone < 0 && s.used.saw === 2);
  s.power = 0;
  const three = plant(s, 'tree', 0, -14, 2);
  RE.interact(s, { kind: 'node', ref: three });
  assert.strictEqual(s.action.tool, 'axe', '배터리가 없으면 도끼로');
  s.action = null;
  s.tools.axe = 0;
  s.fx.length = 0;
  RE.interact(s, { kind: 'node', ref: three });
  assert.ok(!s.action && s.fx.some(e => /배터리/.test(e.text)), '도끼도 배터리도 없으면 알려 준다');

  // 부품 제작: 재료 → 부품 → 전기톱, 잔해에서 줍는 것
  s = fresh();
  s.builds.push({ type: 'bench', tx: 65, ty: 64, hp: 100, cd: 0 });
  Object.assign(s.learned, { saw: 1, motor: 1, battery: 1 });
  assert.strictEqual(RE.craft(s, 'saw'), false, '부품 없이는 못 만든다');
  Object.assign(s.inv, { wire: 5, ingot: 2, cell: 3, iron: 1, chain: 1, bar: 1, hardwood: 2 });
  assert.ok(RE.craft(s, 'motor') && RE.craft(s, 'battery'));
  assert.strictEqual(s.power, 40, '새 배터리 팩');
  assert.ok(RE.craft(s, 'saw') && s.tools.saw === 1);
  s.tools.axe = 0;
  const pile = plant(s, 'debris', 0, -10);
  RE.interact(s, { kind: 'node', ref: pile });
  step(s, 3);
  assert.ok(RE.SALVAGE.reduce((n, k) => n + s.inv[k], 0) >= 2, '잔해에서 부품 거리');

  // 탈것: 가진 것만 타고, 오토바이·트럭은 기름을 쓴다
  s = fresh();
  assert.strictEqual(RE.command(s, 0, 'ride', 'moto'), false);
  s.tools.moto = 1;
  s.inv.gas = 1;
  const go = () => { const x = s.player.x; for (let i = 0; i < 20; i++) RE.update(s, 0.05, { x: 1, y: 0 }); return s.player.x - x; };
  const walk = go();
  at(s, 64, 64);
  assert.ok(RE.command(s, 0, 'ride', 'moto') && s.ride === 'moto');
  assert.ok(go() > walk * 1.8 && s.inv.gas === 0 && s.tank > 0 && s.tank < RE.CAN, '빨라지고 기름을 한 통 따서 쓴다');
  at(s, 64, 64);
  s.tank = 0;
  assert.ok(Math.abs(go() - walk) < 1, '기름이 없으면 걷는 빠르기');
  s.tools.truck = 1;
  const bare = RE.cap(s);
  RE.command(s, 0, 'ride', 'truck');
  assert.strictEqual(RE.cap(s), bare + 100);

  // 굴착기: 기름이 있어야 흙을 4배 얻고 빠르다
  s = fresh();
  s.tools.shovel = 2;
  assert.ok(!RE.digger(s), '기름 없이는 삽질');
  s.inv.gas = 1;
  assert.ok(RE.digger(s));

  // 간이 정수기: 물가에만 놓고, 필터가 여섯 번 버틴다
  s = fresh();
  s.tools.hammer = 1;
  Object.assign(s.inv, { wood: 20, stone: 20, grass: 20 });
  assert.match(RE.placeCheck(s, 'purifier', 65, 64), /물가/);
  s.water[64 * RE.MAP + 67] = RE.WATER;
  assert.ok(RE.command(s, 0, 'place', 'purifier', 65, 64), '물가 옆에는 놓는다');
  const filter = s.builds.find(b => b.type === 'purifier');
  for (let i = 0; i < 6; i++) { s.hydration = 10; RE.interact(s, { kind: 'purify', ref: filter }); assert.strictEqual(s.hydration, 70); }
  assert.strictEqual(filter.uses, 0, '필터가 막힌다');
  s.hydration = 10;
  const grass = s.inv.grass;
  RE.interact(s, { kind: 'purify', ref: filter });
  assert.ok(filter.uses === 6 && s.inv.grass === grass - 2 && s.hydration === 10, '필터를 간다');

  // 상자: 넣고 꺼내고, 치우면 바닥에 쏟아진다. 손님 조작도 같은 상자를 쓴다
  s = fresh();
  s.tools.hammer = 1;
  Object.assign(s.inv, { wood: 15, iron: 2 });
  assert.ok(RE.command(s, 0, 'place', 'chest', 65, 64));
  Object.assign(s.inv, { wood: 0, stone: 30 });
  s.tools.bag = 1;
  s.inv.stone = 40;
  assert.ok(RE.command(s, 0, 'stash', 65, 64, 'stone', 1));
  const chest = s.builds.find(b => b.type === 'chest');
  assert.ok(chest.store.stone === 40 && s.inv.stone === 0);
  s.inv.stone = 5;
  assert.strictEqual(RE.command(s, 0, 'stash', 65, 64, 'stone', 1), false, '가지마다 40개까지');
  s.tools.bag = 0;
  s.inv.stone = 0;
  chest.store.stone = 60;
  assert.ok(RE.command(s, 0, 'stash', 65, 64, 'all', -1) && s.inv.stone === 50 && chest.store.stone === 10, '가방 한도만큼만 꺼낸다');
  assert.strictEqual(RE.command(s, 0, 'stash', 65, 64, '__proto__', 1), false);
  const guest = RE.join(s, 3, 'maker');
  s.inv.stone = 0;
  s.crew[0].inv.stone = 45; // 다섯 개만 더 들어간다
  assert.ok(RE.command(s, guest, 'stash', 65, 64, 'stone', -1) && s.crew[0].inv.stone === 50 && chest.store.stone === 5 && s.inv.stone === 0, '상자는 함께, 꺼낸 것은 제 가방');
  s.inv.stone = 30;
  assert.ok(RE.command(s, 0, 'remove', 65, 64));
  assert.ok(s.drops.some(d => d.items.stone === 5), '남은 것은 바닥에');

  // 요리와 캠핑: 골라 먹고, 코펠·텐트·의자·타프가 제 몫을 한다
  s = fresh();
  Object.assign(s.inv, { bbq: 1, juice: 1, grape: 1 });
  Object.assign(s, { food: 20, hydration: 20 });
  RE.command(s, 0, 'eat', 'bbq');
  assert.ok(s.food === 75 && s.inv.bbq === 0, '고른 것을 먹는다');
  RE.eat(s);
  assert.ok(s.inv.juice === 0 && s.hydration === 60, '목마르면 주스부터');
  RE.command(s, 0, 'eat', '__proto__');
  assert.strictEqual(s.inv.grape, 1);
  s = fresh();
  s.tools.hammer = 1;
  s.tools.bag = 3;
  clearing(s, 64, 64, 6);
  Object.assign(s.inv, { wood: 60, stone: 20, grass: 60, rope: 20, iron: 20, meat: 1, mushroom: 2 });
  for (const [t, x] of [['campfire', 65], ['cookpot', 66]]) assert.strictEqual(RE.placeCheck(s, t, x, 64) || RE.place(s, t, x, 64), true, t);
  assert.ok(RE.craft(s, 'hotpot') && s.inv.hotpot === 1, '코펠에서 찌개');
  assert.ok(RE.place(s, 'campchair', 64, 66));
  const seat = s.builds.find(b => b.type === 'campchair');
  s.hp = 40;
  RE.interact(s, { kind: 'sit', ref: seat });
  step(s, 4);
  assert.ok(s.hp > 52, `불 곁 의자에서 낫는다 ${s.hp}`);
  assert.ok(RE.place(s, 'tent', 62, 64));
  s.t = 190;
  s.mobs.length = 0;
  s.raid.length = 0;
  s.hp = 10;
  s.action = null; // 일어서야 눕는다
  RE.interact(s, { kind: 'tent', ref: s.builds.find(b => b.type === 'tent') });
  assert.ok(s.t >= RE.CYCLE && s.hp === RE.maxHp(s), '불 곁 텐트에서 아침까지');

  // AI 로봇: 배터리로 둘레의 재료를 캐 온다
  s = fresh();
  s.builds.push({ type: 'robot', tx: 65, ty: 64, hp: 80, cd: 0 });
  plant(s, 'rock', 60, 0);
  step(s, 3);
  assert.strictEqual(s.inv.stone, 0, '배터리 없이는 쉰다');
  s.power = 60;
  step(s, 20);
  assert.ok(s.inv.stone >= 4 && s.power < 60, `로봇이 돌을 가져온다 ${s.inv.stone}`);

  // 충전: 태양광은 맑은 낮에만, 발전기는 장작이 있으면 밤에도
  s = fresh();
  s.builds.push({ type: 'solar', tx: 65, ty: 64, hp: 60, cd: 0 });
  step(s, 5);
  assert.ok(Math.abs(s.power - 5) < 0.2);
  s.t = 190;
  s.power = 0;
  step(s, 2);
  assert.strictEqual(s.power, 0, '밤에는 태양광이 쉰다');
  s.builds.push({ type: 'generator', tx: 63, ty: 64, hp: 120, cd: 0, fuel: 4 });
  s.mobs.length = 0;
  step(s, 2);
  assert.ok(Math.abs(s.power - 6) < 0.3 && s.builds[1].fuel < 2.1);

  // 저장해도 배터리·탈것·로봇이 남는다
  s.tools.bike = 1;
  s.ride = 'bike';
  const back = RE.load(RE.save(s));
  assert.ok(Math.abs(back.power - s.power) < 0.01 && back.ride === 'bike' && back.builds.length === 2);
  console.log('OK: 부품·전동·탈것·로봇 검사 통과');
}

// 주운 자리 개간 · 잔디 · 전체 수리
{
  const s = RE.create(8);
  const n = s.nodes.find(n => n.type === 'pebble');
  const tx = (n.x / TILE) | 0, ty = (n.y / TILE) | 0, k = ty * MAP + tx;
  Object.assign(s.player, { x: n.x, y: n.y });
  RE.interact(s, { kind: 'node', ref: n });
  step(s, 2);
  assert.ok(n.gone > 0, '다시 생길 때까지 안 보인다');
  s.tools.hoe = 1;
  s.held = 'hoe';
  assert.strictEqual(RE.groundCheck(s, 'till', tx, ty), null, '주운 칸도 팔 수 있다');
  RE.interact(s, { kind: 'till', tx, ty });
  step(s, 3);
  assert.strictEqual(s.soil[k], 1);
  assert.strictEqual(n.gone, -1, '간 땅에는 다시 안 생긴다');
  // 갈아 둔 땅은 시간이 지나면 잔디밭이 되고 비옥함은 남는다
  assert.ok(k in s.sod);
  const old = JSON.parse(RE.save(s));
  delete old.sod;
  assert.ok(k in RE.load(JSON.stringify(old)).sod, '예전에 간 땅도 이제부터 자란다');
  assert.strictEqual(RE.sodStage(s, k), 0);
  s.t += RE.SOD / 3;
  assert.strictEqual(RE.sodStage(s, k), 1);
  s.t += RE.SOD;
  step(s, 0.1);
  assert.strictEqual(RE.sodStage(s, k), 3);
  assert.ok(!(k in s.sod) && s.soil[k] === 1);

  // 전체 수리: 작업대 없이는 망치·건축물·집만
  rich(s);
  for (const k in s.used) s.used[k] = 0; // 괭이질로 닳은 것은 지운다
  assert.strictEqual(RE.command(s, 0, 'mendAll'), false, '고칠 것이 없다');
  Object.assign(s.tools, { axe: 1, hammer: 1 });
  Object.assign(s.used, { axe: 10, hammer: 5 });
  s.builds.push({ type: 'fence', tx: 90, ty: 90, hp: 1, cd: 0 }, { type: 'wall', tx: 91, ty: 90, hp: 1, cd: 0 });
  Object.assign(s.cabin, { stage: 2, hp: 10 });
  const wood = s.inv.wood;
  assert.strictEqual(RE.mendPlan(s).count, 5, '도구 2, 건축물 2, 집 1');
  assert.ok(RE.command(s, 0, 'mendAll'));
  assert.strictEqual(s.builds[0].hp, RE.BUILDS.fence.hp);
  assert.strictEqual(s.builds[1].hp, RE.BUILDS.wall.hp);
  assert.strictEqual(s.cabin.hp, RE.HOUSE_HP[2]);
  assert.strictEqual(s.used.hammer, 0);
  assert.strictEqual(s.used.axe, 10, '도끼는 작업대 곁에서');
  assert.ok(s.inv.wood < wood);
  s.builds.push({ type: 'bench', tx: ((s.player.x / TILE) | 0) + 1, ty: (s.player.y / TILE) | 0, hp: 40, cd: 0 });
  s.builds.at(-1).hp = RE.BUILDS.bench.hp;
  assert.ok(RE.command(s, 0, 'mendAll'));
  assert.strictEqual(s.used.axe, 0);
  assert.strictEqual(RE.mendPlan(s).count, 0);
  console.log('OK: 개간·잔디·전체 수리 검사 통과');
}

// 활: 화살을 쓰며 멀리서 쏜다
{
  const s = RE.create(22);
  clearing(s);
  at(s, 64, 64);
  s.nodes.forEach(n => { n.gone = -1; });
  Object.assign(s.inv, { wood: 9, stone: 9, rope: 2 });
  assert.ok(RE.command(s, 0, 'craft', 'arrow'));
  assert.deepStrictEqual([s.inv.arrow, s.inv.wood, s.inv.stone], [5, 8, 8], '화살은 5개씩');
  s.builds.push({ type: 'bench', tx: 65, ty: 64, hp: 80, cd: 0 });
  s.grid.set(64 * MAP + 65, s.builds[0]);
  assert.ok(RE.command(s, 0, 'craft', 'bow1') && RE.command(s, 0, 'equip', 'bow'));
  s.builds.length = 0;
  s.grid.clear();
  const m = { id: 1, type: 'boss', x: s.player.x + 100, y: s.player.y, hp: 500, max: 500, cd: 99, stun: 0, kx: 0, ky: 0, walk: 0, flip: false, side: 1 };
  s.mobs.push(m);
  assert.strictEqual(RE.nearby(s).label, '쏘기');
  RE.interact(s);
  assert.deepStrictEqual([500 - m.hp, s.inv.arrow, s.used.bow, s.shots.length], [4, 4, 1, 1]);
  s.inv.arrow = 0;
  s.atkCd = 0;
  RE.interact(s);
  assert.strictEqual(m.hp, 496, '화살이 없으면 멀리는 못 친다');
  m.x = s.player.x + 10;
  s.atkCd = 0;
  s.tools.sword = 1;
  RE.interact(s);
  assert.strictEqual(496 - m.hp, RE.attackPower(s), '붙으면 다른 무기로 친다');
  assert.strictEqual(RE.attackPower(s), 3);
  const old = JSON.parse(RE.save(s));
  delete old.inv.arrow;
  delete old.tools.bow;
  const back = RE.load(JSON.stringify(old));
  assert.deepStrictEqual([back.inv.arrow, back.tools.bow], [0, 0]);
  console.log('OK: 활·화살 검사 통과');
}

{ // 집 반대편을 눌러도 벽에 걸리지 않고 돌아간다
  const s = RE.create(31);
  clearing(s, 64, 64, 8);
  Object.assign(s.cabin, { x: 63 * TILE, y: 63 * TILE, stage: 2 });
  s.mobs = []; s.wildT = 1e9;
  for (const [from, to] of [[[64, 68], [64, 61]], [[61, 64], [68, 64]], [[67, 61], [61, 68]]]) {
    at(s, ...from);
    const goal = { x: to[0] * TILE + 8, y: to[1] * TILE + 8 };
    RE.command(s, 0, 'goal', goal.x, goal.y);
    step(s, 5);
    assert.ok(Math.hypot(s.player.x - goal.x, s.player.y - goal.y) < 4, `집을 돌아 ${from} → ${to}`);
  }
}
{ // 불: 밝을 때는 안 켜지고, 밤에는 손 횃불을 태우고, 다 타면 꺼지고, 아침에 꺼진다
  const s = RE.create(32);
  clearing(s);
  s.mobs = []; s.wildT = 1e9; s.hp = 1e9;
  RE.command(s, 0, 'light');
  assert.ok(!s.light, '낮에는 켜지 않는다');
  s.t = RE.DAY + 30;
  RE.command(s, 0, 'light');
  assert.ok(!s.light && !RE.lightOf(s), '횃불이 없으면 못 켠다');
  s.inv.htorch = 1;
  RE.command(s, 0, 'light');
  assert.ok(s.light && s.inv.htorch === 0 && s.burn > 0 && RE.lightOf(s) === 'torch');
  assert.ok(RE.vision(RE.clock(s.t), RE.lightOf(s)) > RE.vision(RE.clock(s.t), ''), '불이 있으면 더 멀리 본다');
  s.burn = 0.1;
  step(s, 1);
  assert.ok(!s.light && !RE.lightOf(s), '다 타면 꺼진다');
  s.tools.flash = 1; s.power = 10;
  RE.command(s, 0, 'light');
  step(s, 4);
  assert.ok(RE.lightOf(s) === 'flash' && s.power < 10, '손전등은 배터리를 쓴다');
  s.t = RE.CYCLE - 0.02; step(s, 30);
  assert.ok(!s.light, '아침이 되면 끈다');
}
console.log('OK: 불 검사 통과');
{ // 치트: 재료·도구를 채우고, 낮·밤을 넘기면 습격과 아침이 그대로 온다
  const s = RE.create(33);
  RE.cheat(s, 'stock');
  RE.cheat(s, 'gear');
  assert.deepStrictEqual([s.inv.wood, s.tools.axe, s.power, RE.isKnown(s, 'streetlamp')], [240, 3, 200, true]);
  RE.cheat(s, 'time');
  step(s, 1);
  assert.ok(RE.clock(s.t).night && s.raid.length + s.mobs.length > 0);
  RE.cheat(s, 'time');
  step(s, 1);
  assert.deepStrictEqual([RE.clock(s.t).day, RE.clock(s.t).night], [2, false]);
  RE.join(s, 4);
  Object.assign(s.crew[0], { hp: 1, down: 10 });
  RE.cheat(s, 'heal');
  assert.deepStrictEqual([s.crew[0].hp, s.crew[0].down], [RE.maxHp(s), 0], '무적은 동료까지');
}
console.log('OK: 치트 검사 통과');
// 설명: 재료·도구·건물마다 하나씩 있다
{
  for (const k of [...Object.keys(RE.ITEMS), ...Object.keys(RE.TOOLS)]) assert.ok(RE.DESC[k], `설명 없음 ${k}`);
  for (const [k, b] of Object.entries(RE.BUILDS)) assert.ok(b.hint || RE.DESC[k], `설명 없음 ${k}`);
  for (const k in RE.DESC) assert.ok(!/["<>]/.test(RE.DESC[k]) && (RE.ITEMS[k] || RE.TOOLS[k] || RE.BUILDS[k]), `쓰이지 않는 설명 ${k}`);
  console.log('OK: 설명 검사 통과');
}

const foe = (s, x, y, over = {}) => { const m = { id: ++s.mobId, type: 'golem', x, y, hp: 500, max: 500, cd: 99, stun: 0, kx: 0, ky: 0, walk: 0, flip: false, side: 1, ...over }; s.mobs.push(m); return m; };
const arena = (seed = 8) => { const s = RE.create(seed); clearing(s, 64, 64, 8); s.mobs = []; s.builds = []; s.grid = new Map(); return s; };
const lost = m => 500 - m.hp;

{ // 4명: 다섯 번째는 못 들어오고, 각자 걷고, 손님마다 제 화면을 받는다
  const s = arena();
  assert.deepStrictEqual([RE.join(s, 1, 'guard'), RE.join(s, 2, 'hunter'), RE.join(s, 3, 'medic'), RE.join(s, 4, 'maker')], [1, 2, 3, 0]);
  s.job = 'maker';
  for (const q of s.crew) Object.assign(q.player, { x: s.player.x, y: s.player.y });
  const x = s.player.x;
  run(s, 0.5, { x: 0, y: 0 }, [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 0 }]);
  assert.ok(s.crew[0].player.x > x + 10 && s.crew[1].player.x < x - 10 && s.crew[2].player.x === x && s.player.x === x);
  assert.strictEqual(s.id, 0);
  const view = JSON.parse(JSON.stringify(RE.snapshot(s, 2)));
  assert.deepStrictEqual([view.me.id, view.crew.map(q => q.id)], [2, [0, 1, 3]]);
  const guest = RE.create(8);
  guest.me = 2;
  RE.apply(guest, view);
  assert.deepStrictEqual([guest.id, guest.job, guest.crew.map(q => q.job)], [2, 'hunter', ['maker', 'guard', 'medic']]);
  RE.part(s, 2);
  assert.deepStrictEqual(s.crew.map(q => q.id), [1, 3]);
  assert.strictEqual(RE.join(s, 0, 'nope'), 2, '빈 번호를 다시 쓴다');
  assert.strictEqual(s.crew.find(q => q.id === 2).job, '');
  RE.apply(guest, JSON.parse(JSON.stringify(RE.snapshot(s, 2))));
  assert.strictEqual(guest.crew.length, 3);
  // 셋이 쓰러져도 한 사람이 서 있으면 계속, 모두 쓰러지면 끝
  for (const q of s.crew) q.hp = 0;
  run(s, 0.1);
  assert.ok(!s.over && s.crew.every(q => q.down > 0));
  s.hp = 0;
  run(s, 0.1);
  assert.ok(!s.over && s.hp > 0 && s.crew.every(q => !q.down && q.hp > 0));
}
{ // 직업: 체력·오라·속도
  const s = arena();
  RE.join(s, 1, 'guard');
  assert.strictEqual(RE.maxHp(s, s.crew[0]), RE.maxHp(s) + 40);
  const hurt = near => {
    const t = arena();
    RE.join(t, 1, 'guard');
    Object.assign(t.crew[0].player, { x: t.player.x + (near ? 10 : 200), y: t.player.y });
    foe(t, t.player.x - 6, t.player.y, { type: 'ghoul', cd: 0 });
    t.safe = 0;
    run(t, 0.05);
    return 100 - t.hp;
  };
  assert.ok(hurt(true) < hurt(false) * 0.9, '파수꾼 곁에서는 덜 다친다');
  const walkFor = job => { const t = arena(); t.job = job; const x = t.player.x; run(t, 1, { x: 1, y: 0 }); return t.player.x - x; };
  assert.ok(walkFor('hunter') > walkFor('') * 1.08);
  const healed = near => {
    const t = arena();
    RE.join(t, 1, 'medic');
    t.hp = 50;
    Object.assign(t.crew[0].player, { x: t.player.x + (near ? 40 : 200), y: t.player.y });
    run(t, 5);
    return t.hp - 50;
  };
  assert.ok(healed(true) > healed(false) + 2, '의무병 곁에서는 낫는다');
}
{ // 무기: 자동은 초당 피해, 창은 멀리, 장검은 여럿, 쌍검은 두 번
  const s = arena();
  s.tools.sword = 3; s.tools.mace = 1;
  assert.strictEqual(RE.attackPower(s), 8, '강철검(21/초)이 돌철퇴(10.6/초)보다 낫다');
  const strike = (kind, gap, extra) => {
    const t = arena();
    t.tools[kind] = 1; t.held = kind;
    const a = foe(t, t.player.x + gap, t.player.y), b = extra && foe(t, t.player.x + extra, t.player.y + 3);
    RE.command(t, 0, 'act');
    return { t, a, b };
  };
  assert.strictEqual(lost(strike('sword', 30).a), 0);
  assert.ok(lost(strike('spear', 30).a) > 0, '창은 멀리 닿는다');
  const spear = strike('spear', 20, 44);
  assert.ok(lost(spear.b) > 0, '창은 뒤까지 꿴다');
  const long = strike('long', 18, 24);
  assert.ok(lost(long.a) > 0 && lost(long.b) > 0, '장검은 함께 벤다');
  assert.strictEqual(lost(strike('twin', 18).a), 6, '두 번 3씩');
  assert.ok(strike('mace', 18).a.stun >= 0.3, '철퇴는 기절');
}
{ // 화살: 불은 태우고, 독은 아프고 느리게. 종류는 가진 것만 돈다
  const shoot = ammo => {
    const s = arena();
    s.tools.bow = 1; s.held = 'bow'; s.inv[ammo] = 3; s.ammo = ammo;
    const m = foe(s, s.player.x + 80, s.player.y, { stun: 0 });
    RE.command(s, 0, 'goal', m.x, m.y, { kind: 'mob', id: m.id });
    run(s, 0.1);
    assert.strictEqual(s.inv[ammo], 2);
    const first = lost(m);
    s.goal = null;
    run(s, 1);
    return { s, m, after: lost(m) - first };
  };
  assert.ok(shoot('farrow').after >= 3.5);
  const venom = shoot('parrow');
  assert.ok(venom.after >= 1.8 && venom.m.venom);
  const s = arena();
  s.inv.arrow = 1; s.inv.parrow = 1;
  RE.command(s, 0, 'ammo');
  assert.strictEqual(s.ammo, 'parrow');
  RE.command(s, 0, 'ammo');
  assert.strictEqual(s.ammo, 'arrow');
  s.tools.gun = 1; s.held = 'gun'; s.inv.bullet = 2;
  const m = foe(s, s.player.x + 140, s.player.y);
  RE.command(s, 0, 'goal', m.x, m.y, { kind: 'mob', id: m.id });
  run(s, 0.1);
  assert.deepStrictEqual([s.inv.bullet, lost(m), s.fx.some(e => e.type === 'gunshot')], [1, 22, true]);
}
{ // 협동 연계: 동료가 걸어 둔 것만 터진다
  const duo = () => { const s = arena(); RE.join(s, 1, ''); for (const q of [s, s.crew[0]]) Object.assign(q.tools, { sword: 1, mace: 1, bow: 1 }); return s; };
  const exec = partner => {
    const s = duo();
    const m = foe(s, s.player.x + 16, s.player.y, { type: 'ghoul', cd: 99 });
    Object.assign(s.crew[0].player, { x: m.x + 14, y: m.y });
    s.held = 'mace';
    RE.command(s, 0, 'act');
    const before = lost(m);
    if (partner) s.crew[0].held = 'sword';
    else { s.held = 'sword'; s.atkCd = 0; }
    RE.command(s, partner ? 1 : 0, 'act');
    return { hurt: lost(m) - before, hit: s.fx.filter(e => e.type === 'hit').pop() };
  };
  assert.deepStrictEqual([exec(true).hit.combo, exec(false).hit.combo], ['execute', '']);
  assert.ok(exec(true).hurt >= exec(false).hurt * 2);
  const s = duo();
  const m = foe(s, s.player.x + 16, s.player.y), by = foe(s, s.player.x + 30, s.player.y + 20);
  m.burn = { by: 1, t: 3 };
  s.held = 'mace';
  RE.command(s, 0, 'act');
  assert.ok(lost(by) >= 14 && !m.burn, '폭발이 둘레를 친다');
  // 뒤치기: 적이 동료를 노릴 때 반대쪽에서
  const stab = behind => {
    const t = duo();
    t.held = 'sword';
    const w = foe(t, t.player.x + 16, t.player.y, { type: 'ghoul', aim: 1 });
    Object.assign(t.crew[0].player, { x: behind ? w.x + 30 : w.x - 30, y: w.y });
    RE.command(t, 0, 'act');
    return lost(w);
  };
  assert.ok(stab(true) > stab(false), '뒤치기');
}
{ // 여럿이 거들면 더 빠르고, 셋이 상자를 열면 세 배
  const open = n => {
    const s = arena();
    for (let i = 0; i < n; i++) RE.join(s, 1, '');
    for (const q of s.crew) Object.assign(q.player, s.player);
    s.crate = { x: s.player.x, y: s.player.y, fall: 0 };
    RE.command(s, 0, 'act');
    return s.inv.iron;
  };
  assert.deepStrictEqual([open(2), open(3)], [open(0) * 3, open(0) * 3]);
}
{ // 가구 방향: 놓을 때 정하고, 저장과 손님 화면에 남는다
  const s = arena();
  s.tools.hammer = 1; s.inv.wood = 20; s.inv.grass = 20;
  RE.command(s, 0, 'place', 'chair', 66, 64, 3);
  assert.strictEqual(s.builds[0].rot, 3);
  RE.command(s, 0, 'place', 'chair', 66, 65, 'x');
  assert.ok(!('rot' in s.builds[1]));
  assert.strictEqual(RE.load(RE.save(s)).builds[0].rot, 3);
  assert.strictEqual(RE.snapshot(s).builds[0].rot, 3);
}
console.log('OK: 4인·직업·무기·연계·가구 방향 검사 통과');

{ // 놓은 가구는 건설 중에 다시 눌러 90도씩 돌린다
  const s = arena();
  s.tools.hammer = 1; s.inv.wood = 40; s.inv.grass = 20;
  RE.command(s, 0, 'place', 'chair', 66, 64);
  const b = s.builds[0];
  Object.assign(s.player, { x: 64 * 16 + 8, y: 64 * 16 + 8 });
  assert.strictEqual(RE.turnable(s, 66, 64), b);
  RE.command(s, 0, 'turn', 66, 64);
  assert.strictEqual(b.rot, 1);
  for (let i = 0; i < 3; i++) RE.command(s, 0, 'turn', 66, 64);
  assert.ok(!('rot' in b), '네 번이면 제자리');
  assert.ok(!RE.turnable(s, 67, 64), '빈 칸');
  assert.strictEqual(RE.command(s, 0, 'turn', 67, 64), false);
  RE.command(s, 0, 'place', 'fence', 68, 64);
  assert.ok(!RE.turnable(s, 68, 64), '울타리는 돌리지 않는다');
  s.player.x -= 100;
  assert.strictEqual(RE.command(s, 0, 'turn', 66, 64), false, '멀리서는 못 돌린다');
  assert.ok(!('rot' in b));
  // 집 안: 바닥이 아니라 그 위의 가구가 돌아간다
  s.inside = 'cabin';
  s.cabin.items.push({ type: 'rug', tx: 1, ty: 1 }, { type: 'table', tx: 1, ty: 1 });
  RE.command(s, 0, 'turn', 1, 1);
  assert.deepStrictEqual(s.cabin.items.slice(-2).map(i => i.rot || 0), [0, 1]);
}
console.log('OK: 놓은 가구 돌리기 검사 통과');

{ // 괴물은 종류를 실어 죽는다
  for (const type of Object.keys(RE.MOBS)) {
    const s = arena();
    s.tools.sword = 3;
    foe(s, s.player.x + 14, s.player.y, { type, hp: 1 });
    s.held = 'sword';
    RE.command(s, 0, 'act');
    assert.strictEqual(s.fx.find(e => e.type === 'die')?.kind, type, `${type} 죽는 소리`);
  }
}
{ // 바위·광맥: 캘 때는 저마다의 소리, 다 캐면 부서지는 소리
  for (const [type, broke] of [['rock', 'rubble'], ['ore', 'orebreak']]) {
    const s = RE.create(1);
    s.mobs = [];
    s.tools.pick = 1;
    const n = s.nodes.find(q => q.type === type && !q.gone);
    Object.assign(s.player, { x: n.x, y: n.y + 12 });
    RE.interact(s, { kind: 'node', ref: n });
    step(s, 8);
    assert.ok(s.fx.some(e => e.type === 'hit' && e.mat === type), `${type} 캐는 소리`);
    assert.ok(n.gone && s.fx.some(e => e.type === broke), `${type} 부서지는 소리`);
  }
}
console.log('OK: 캐기·괴물 효과음 알림 검사 통과');

{ // 동굴 입구를 마우스로 누르면 걸어가서 들어간다 (셋째 동굴까지)
  const s = RE.create(31);
  step(s, 0.1);
  const c = s.caves[2], h = RE.mouthAt(c), tg = { kind: 'mouth', i: c.i };
  assert.deepStrictEqual(RE.walkTo(s, tg), h);
  Object.assign(s.player, { x: h.x, y: h.y + 14 });
  RE.command(s, 0, 'goal', h.x, h.y, RE.pack(s, tg));
  step(s, 1);
  assert.strictEqual(s.dive?.i, 2, '누른 그 동굴로 들어간다');
}
console.log('OK: 굴 상자 누르기 검사 통과');

// 바닥 조각은 한 번에 그리면 20ms 넘게 걸려 걸을 때 화면이 멈칫한다. 나눠 그릴 수 있어야 하고 결과는 같아야 한다
{
  const fs = require('node:fs');
  const any = () => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'width' || k === 'length' ? 0 : any()), apply: () => any(), construct: () => any(), set: () => true });
  const image = (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
  const canvas = () => { // 그리기는 아무것도 안 하고, 바닥의 점만 남긴다
    const c = { width: 0, height: 0, toDataURL: () => '' };
    const g = new Proxy({ createImageData: image, getImageData: (x, y, w, h) => image(w, h), putImageData: img => { c.put = img; }, measureText: () => ({ width: 0 }) }, { get: (t, k) => (k in t ? t[k] : any()), set: () => true });
    c.getContext = () => g;
    return c;
  };
  const src = ['sprites', 'art', 'world'].map(f => fs.readFileSync(`${__dirname}/js/${f}.js`, 'utf8')).join('\n');
  const ART = new Function('document', 'RE', 'Path2D', 'DOMMatrix', 'matchMedia', 'window', src + '\nreturn ART;')({ createElement: canvas }, RE, any(), any(), () => ({ matches: false }), {});
  const town = RE.create(1);
  const whole = ART.ground(town, 0, 2, 2).put.data;
  const it = ART.groundSteps(town, 0, 2, 2);
  let steps = 1, r = it.next();
  for (; !r.done; r = it.next()) steps++;
  assert.ok(steps >= 30, `조각을 ${steps}번에 나눠 그린다`);
  assert.deepStrictEqual(r.value.put.data, whole, '나눠 그려도 같은 바닥');
}
console.log('OK: 바닥 나눠 그리기 검사 통과');

{ // 바닥: 삽으로 다진 칸 위에 깐다. 위에는 가구를 놓을 수 있고, 걷기·아늑함·보호·소리 효과가 있다
  const { PAVE } = RE;
  const s = arena(), K = (tx, ty) => ty * MAP + tx;
  const stock = () => Object.assign(s.inv, { stone: 40, wood: 40, grass: 40, iron: 10 });
  stock();
  const place = (type, tx = 66, ty = 64) => RE.command(s, 0, 'place', type, tx, ty);
  const remove = (tx = 66, ty = 64) => RE.command(s, 0, 'remove', tx, ty);

  assert.match(RE.placeCheck(s, 'level', 66, 64), /삽/);
  Object.assign(s.tools, { hammer: 1, shovel: 1 });
  assert.match(RE.placeCheck(s, 'road', 66, 64), /다져/); // 다지기 전에는 못 깐다
  place('level');
  assert.strictEqual(s.paving[K(66, 64)], PAVE.dirt);
  assert.strictEqual(s.inv.stone, 40); // 다지기는 재료가 없다
  place('road');
  assert.strictEqual(s.paving[K(66, 64)], PAVE.stone);
  assert.strictEqual(s.inv.stone, 39);
  assert.strictEqual(s.builds.length, 0); // 바닥은 건축물이 아니다
  assert.match(RE.placeCheck(s, 'road', 66, 64), /이미/);
  place('chair'); // 바닥 위에 가구
  assert.strictEqual(s.builds.length, 1);
  remove(); // 먼저 가구, 다음 판석, 마지막 다진 흙
  assert.deepStrictEqual([s.builds.length, s.paving[K(66, 64)]], [0, PAVE.stone]);
  remove();
  assert.deepStrictEqual([s.paving[K(66, 64)], s.inv.stone], [PAVE.dirt, 40]); // 깐 재료는 다 돌려받는다
  remove();
  assert.strictEqual(s.paving[K(66, 64)], 0);

  // 걷기: 판석은 빠르고, 콘크리트는 탈것이 더 빠르다
  const walked = (kind, ride = '') => {
    const w = arena();
    w.ride = ride;
    for (let x = 60; x <= 70; x++) if (kind) w.paving[K(x, 64)] = kind;
    at(w, 62, 64);
    const x = w.player.x;
    for (let i = 0; i < 10; i++) RE.update(w, 0.05, { x: 1, y: 0 });
    return w.player.x - x;
  };
  assert.ok(walked(PAVE.stone) > walked(PAVE.dirt) * 1.3);
  assert.ok(walked(PAVE.concrete, 'bike') > walked(PAVE.stone, 'bike') * 1.1);

  // 아늑함: 데크 위 가구는 +1, 거점 곁 잔디 6칸마다 +1 (최대 +4)
  const c = arena();
  const home = { tx: ((c.cabin.x + c.cabin.w + 20) / TILE) | 0, ty: (c.cabin.y / TILE) | 0 };
  c.builds.push({ type: 'campchair', tx: home.tx, ty: home.ty, hp: 20, cd: 0 });
  const bare = RE.comfort(c);
  c.paving[K(home.tx, home.ty)] = PAVE.deck;
  assert.strictEqual(RE.comfort(c), bare + 1);
  for (let i = 0; i < 12; i++) c.paving[K(home.tx + (i % 4), home.ty + 1 + ((i / 4) | 0))] = PAVE.lawn;
  assert.strictEqual(RE.comfort(c), bare + 3);

  // 잔디는 깔고 한참 지나면 꽃이 핀다
  Object.assign(c.tools, { hammer: 1 });
  c.inv.grass = 2;
  c.paving[K(66, 64)] = PAVE.dirt;
  RE.command(c, 0, 'place', 'lawn', 66, 64);
  assert.strictEqual(RE.bloomed(c, K(66, 64)), false);
  c.t += 100;
  assert.ok(RE.bloomed(c, K(66, 64)));

  // 콘크리트 위 시설은 덜 부서진다
  const hit = kind => {
    const w = arena(), b = { type: 'fence', tx: 66, ty: 64, hp: 100, cd: 0 };
    w.builds.push(b);
    w.grid.set(K(66, 64), b);
    w.paving[K(66, 64)] = kind;
    w.mobs = [];
    RE.damageBuild(w, b, 10);
    return 100 - b.hp;
  };
  assert.ok(hit(PAVE.concrete) < hit(PAVE.dirt) * 0.8);

  // 밤에 몬스터가 자갈을 밟으면 알려 준다
  const heard = (kind, t) => {
    const w = arena();
    w.t = t;
    for (let y = 60; y <= 68; y++) for (let x = 64; x <= 74; x++) w.paving[K(x, y)] = kind;
    w.mobs = [{ type: 'wolf', x: 70 * TILE + 8, y: 64 * TILE + 8, hp: 50, maxHp: 50, cd: 0, id: 1 }];
    at(w, 62, 64);
    let n = 0;
    for (let i = 0; i < 20; i++) { RE.update(w, 0.05); n += w.fx.filter(e => e.type === 'crunch').length; w.fx.length = 0; }
    return n;
  };
  assert.ok(heard(PAVE.gravel, 200) >= 1);
  assert.strictEqual(heard(PAVE.stone, 200), 0);
  assert.strictEqual(heard(PAVE.gravel, 20), 0); // 낮에는 조용하다

  // 굴착기는 3×3 을 한 번에 다진다
  const d = arena();
  Object.assign(d.tools, { shovel: 2, hammer: 1 });
  Object.assign(d, { tank: 30, held: 'shovel' });
  RE.command(d, 0, 'place', 'level', 66, 64);
  assert.strictEqual(d.paving.filter(Boolean).length, 9);

  // 잘못된 좌표는 아무것도 바꾸지 않는다
  stock();
  Object.assign(s.tools, { hammer: 1, shovel: 1 });
  RE.command(s, 0, 'place', 'level', 'x', 64);
  RE.command(s, 0, 'place', 'level', 1e9, 64);
  assert.strictEqual(s.paving.filter(Boolean).length, 0);

  // 저장·손님 화면·예전 저장의 '길'
  place('level');
  place('road');
  assert.strictEqual(RE.load(RE.save(s)).paving[K(66, 64)], PAVE.stone);
  const guest = arena();
  RE.apply(guest, JSON.parse(JSON.stringify(RE.snapshot(s))));
  assert.strictEqual(guest.paving[K(66, 64)], PAVE.stone);
  const old = arena();
  old.builds.push({ type: 'road', tx: 66, ty: 64, hp: 1, cd: 0 });
  const back = RE.load(RE.save(old));
  assert.deepStrictEqual([back.paving[K(66, 64)], back.builds.length], [PAVE.stone, 0]);
  console.log('OK: 바닥 검사 통과');
}

{ // 마당 구역: 정해진 것을 모아 두면 효과가 생긴다
  const { PAVE } = RE;
  const put = (s, type, tx, ty, extra = {}) => { const b = { type, tx, ty, hp: 50, cd: 0, ...extra }; s.builds.push(b); s.grid.set(ty * MAP + tx, b); return b; };
  const floor = (s, kind, ...list) => { for (const b of list) s.paving[b.ty * MAP + b.tx] = kind; };

  const empty = RE.zoneStatus(arena());
  assert.deepStrictEqual(empty.map(z => z.id), ['camp', 'plot', 'shop', 'nook']);
  assert.ok(empty.every(z => !z.done && z.missing.length && z.effect));

  // 캠핑 마당: 텐트·모닥불·캠핑 의자 2 → 앉으면 회복이 빨라진다 (불은 꺼 둬서 불 보너스와 섞이지 않는다)
  const sat = seats => {
    const s = arena();
    put(s, 'tent', 68, 64);
    put(s, 'campfire', 68, 66, { fuel: 0 });
    put(s, 'campchair', 66, 64);
    if (seats > 1) put(s, 'campchair', 66, 66);
    at(s, 66, 64);
    s.hp = 10;
    RE.interact(s);
    assert.strictEqual(s.action.kind, 'sit');
    step(s, 3);
    return s.hp - 10;
  };
  assert.ok(sat(2) - sat(1) > 5);
  const half = arena();
  put(half, 'tent', 68, 64);
  put(half, 'campchair', 66, 64);
  assert.deepStrictEqual(RE.zoneStatus(half)[0].missing, ['모닥불 1', '캠핑 의자 1']);

  // 텃밭: 다진 흙(또는 개간한 땅) 위 밭 4 + 울타리 → 거둘 때 종류마다 +1
  const reaped = (farms, fence, ground) => {
    const s = arena(), list = [];
    for (let i = 0; i < farms; i++) list.push(put(s, 'farm', 66 + (i % 2), 63 + (i >> 1), { grow: 0, stock: 1, half: 0 }));
    if (ground === 'soil') for (const b of list) s.soil[b.ty * MAP + b.tx] = 1;
    else if (ground) floor(s, PAVE.dirt, ...list);
    if (fence) put(s, 'fence', 69, 63);
    s.tools.bag = 3;
    at(s, 66, 63);
    RE.interact(s);
    step(s, 2);
    return [s.inv.berry, s.inv.grass];
  };
  assert.deepStrictEqual(reaped(4, true, 'paved'), [2, 3]);
  assert.deepStrictEqual(reaped(4, true, 'soil'), [2, 3]);
  assert.deepStrictEqual(reaped(3, true, 'paved'), [1, 2]);
  assert.deepStrictEqual(reaped(4, false, 'paved'), [1, 2]);
  assert.deepStrictEqual(reaped(4, true, ''), [1, 2]);
  const under = arena(); // 먼저 지은 밭 밑도 다질 수 있다
  Object.assign(under.tools, { shovel: 1, hammer: 1 });
  put(under, 'farm', 66, 64, { grow: 0, stock: 0, half: 0 });
  assert.strictEqual(RE.placeCheck(under, 'level', 66, 64), null);
  assert.match(RE.placeCheck(under, 'deck', 66, 64), /밭/);

  // 작업장: 콘크리트 위 작업대·화로 → 곁에서 만들 때 가장 많이 드는 재료 1개 절약
  const w = arena(), cost = RE.RECIPES.bandage.cost;
  const made = [put(w, 'bench', 66, 64), put(w, 'furnace', 68, 64)];
  at(w, 65, 64);
  assert.deepStrictEqual(RE.craftCost(w, 'bandage'), cost);
  floor(w, PAVE.concrete, ...made);
  assert.deepStrictEqual(RE.craftCost(w, 'bandage'), { ...cost, grass: cost.grass - 1 });
  w.inv.grass = cost.grass - 1;
  assert.ok(RE.craft(w, 'bandage'));
  assert.strictEqual(w.inv.grass, 0);
  at(w, 80, 64);
  assert.deepStrictEqual(RE.craftCost(w, 'bandage'), cost);

  // 쉼터: 거점 곁 데크 위 탁자·의자·등불 → 아늑함 +6 (데크 위 +1씩은 따로)
  const c = arena(), tx = ((c.cabin.x + c.cabin.w + 20) / TILE) | 0, ty = (c.cabin.y / TILE) | 0;
  const set = [put(c, 'table', tx, ty), put(c, 'chair', tx + 1, ty), put(c, 'lamp', tx + 2, ty)];
  const before = RE.comfort(c);
  floor(c, PAVE.deck, ...set);
  assert.strictEqual(RE.comfort(c), before + 9);
  assert.strictEqual(RE.zoneStatus(c)[3].done, true);

  // 완성되면 한 번 알려 주고, 불러온 게임에서는 다시 알리지 않는다
  const a = arena();
  step(a, 1);
  a.fx.length = 0;
  put(a, 'tent', 68, 64);
  put(a, 'campfire', 68, 66, { fuel: 100 });
  put(a, 'campchair', 66, 64);
  put(a, 'campchair', 66, 66);
  step(a, 2);
  const told = list => list.filter(e => e.type === 'toast' && e.text.startsWith('캠핑 마당')).length;
  assert.strictEqual(told(a.fx), 1);
  const back = RE.load(RE.save(a));
  step(back, 2);
  assert.strictEqual(told(back.fx), 0);
  console.log('OK: 마당 구역 검사 통과');
}

{ // 가꾸기: 꽃밭에 물을 주면 하루 동안 피고, 고양이와 상인이 놀러 온다. 안 줘도 잃는 것은 없다
  const { CYCLE, DAY } = RE;
  const put = (s, type, tx, ty) => { const b = { type, tx, ty, hp: 50, cd: 0 }; s.builds.push(b); s.grid.set(ty * MAP + tx, b); return b; };
  const yard = () => {
    const s = arena();
    s.t = 30;
    s.tools.bag = 3;
    return { s, tx: ((s.cabin.x + s.cabin.w + 20) / TILE) | 0, ty: (s.cabin.y / TILE) | 0 };
  };
  const { s, tx, ty } = yard();
  const beds = [put(s, 'flowerbed', tx, ty), put(s, 'flowerbed', tx + 1, ty), put(s, 'flowerbed', tx, ty + 1)];
  const apart = put(s, 'flowerbed', tx + 3, ty);
  const before = RE.comfort(s), goods = JSON.stringify(s.inv);
  step(s, 2);
  assert.strictEqual(s.cat, null);
  assert.strictEqual(RE.comfort(s), before);
  assert.strictEqual(JSON.stringify(s.inv), goods);

  // 물 주기: 곁의 꽃밭까지 한 번에 핀다
  at(s, tx, ty);
  assert.strictEqual(RE.nearby(s).kind, 'water');
  RE.interact(s);
  step(s, 2);
  assert.ok(beds.every(b => b.wet > s.t));
  assert.ok(!apart.wet);
  assert.strictEqual(RE.comfort(s), before + 3);

  // 세 송이가 피면 고양이가 온다. 선물은 올 때마다 한 번
  assert.ok(s.cat);
  Object.assign(s.player, { x: s.cat.x, y: s.cat.y });
  assert.strictEqual(RE.nearby(s).kind, 'cat');
  s.hp = 50;
  const total = () => Object.values(s.inv).reduce((a, b) => a + b, 0), had = total();
  RE.interact(s);
  assert.ok(s.hp > 50);
  assert.ok(total() > had);
  const after = total(), hp = s.hp;
  RE.interact(s);
  assert.strictEqual(total(), after);
  assert.strictEqual(s.hp, hp);

  // 저장·손님 화면에도 남는다
  const back = RE.load(RE.save(s));
  assert.ok(back.cat && back.cat.petted);
  assert.ok(back.builds.some(b => b.wet > back.t));
  assert.ok(RE.snapshot(s).builds.some(b => b.wet > s.t));
  assert.ok(RE.snapshot(s).cat);
  const bad = JSON.parse(RE.save(s));
  bad.cat = { x: 'a' };
  bad.trader = { x: 1, y: 2 };
  const clean = RE.load(JSON.stringify(bad));
  assert.strictEqual(clean.cat, null);
  assert.strictEqual(clean.trader, null);

  // 밤이 되면 돌아가고, 하루가 지나면 꽃이 진다
  s.t = DAY + 1;
  step(s, 1);
  assert.strictEqual(s.cat, null);
  s.t = CYCLE + 60;
  assert.strictEqual(RE.comfort(s), before);

  // 비가 오면 저절로 물을 먹는다
  const wet = yard();
  const bed = put(wet.s, 'flowerbed', wet.tx, wet.ty);
  wet.s.t = 2 * CYCLE + DAY + 1;
  step(wet.s, 1);
  assert.ok(bed.wet > wet.s.t);

  // 아늑하면 상인이 온다 (이틀에 한 번)
  const t = yard();
  ['table', 'chair', 'lamp', 'bench'].forEach((type, i) => put(t.s, type, t.tx + i, t.ty));
  put(t.s, 'campchair', t.tx, t.ty + 1);
  assert.ok(RE.comfort(t.s) >= RE.TRADER_COZY);
  step(t.s, 1);
  assert.strictEqual(t.s.trader, null); // 첫날에는 아직 소문이 안 났다
  t.s.t = CYCLE + 30;
  step(t.s, 1);
  const shop = t.s.trader;
  assert.ok(shop);
  assert.strictEqual(new Set(shop.offers).size, 3);
  rich(t.s);
  const [give, n, get, m] = RE.OFFERS[shop.offers[0]];
  t.s.inv[give] = 20;
  t.s.inv[get] = 0;
  assert.strictEqual(RE.command(t.s, 0, 'trade', 0), false); // 멀리서는 안 된다
  Object.assign(t.s.player, { x: shop.x, y: shop.y });
  assert.strictEqual(RE.nearby(t.s).kind, 'trader');
  assert.strictEqual(RE.command(t.s, 0, 'trade', 0), true);
  assert.strictEqual(RE.command(t.s, 0, 'trade', 0), true);
  assert.strictEqual(RE.command(t.s, 0, 'trade', 0), false); // 한 가지는 두 번까지
  assert.strictEqual(t.s.inv[give], 20 - 2 * n);
  assert.strictEqual(t.s.inv[get], 2 * m);
  assert.strictEqual(RE.command(t.s, 0, 'trade', -1), false);
  t.s.inv[RE.OFFERS[shop.offers[1]][0]] = 0;
  assert.strictEqual(RE.command(t.s, 0, 'trade', 1), false);
  t.s.t = 2 * CYCLE - 10;
  step(t.s, 1);
  t.s.t = 2 * CYCLE + 30;
  step(t.s, 1);
  assert.strictEqual(t.s.trader, null);
  t.s.t = 3 * CYCLE + 30;
  step(t.s, 1);
  assert.ok(t.s.trader);
  console.log('OK: 가꾸기 검사 통과');
}
// 보물 상자 4등급: 윗등급일수록 크고 보상이 다르다
{
  assert.deepStrictEqual(Object.keys(RE.CHESTS || {}), ['wood', 'iron', 'gold', 'relic']);
  const sizes = Object.values(RE.CHESTS).map(c => c.size);
  assert.deepStrictEqual(sizes, [...new Set(sizes)].sort((a, b) => a - b), '윗등급이 더 크다');
  const s = RE.create(7);
  for (let n = 0; n < 200; n++) {
    const [w, i, g, r] = Object.keys(RE.CHESTS).map(tier => RE.chestLoot(s, tier));
    assert.ok(!w.ingot && !w.steel && !i.ingot && !i.steel, '아래 두 등급에는 주괴가 없다');
    assert.ok(i.iron > w.iron && i.wire && !w.wire, '철제 상자부터 부품이 나온다');
    assert.ok(g.ingot && g.steel && g.page, '황금 상자에는 주괴·강철·설계도');
    assert.ok(r.page > g.page && r.steel > g.steel && r.motor && !g.motor, '유물함에만 모터');
  }
  // 보급: 첫날은 나무·철, 넷째 날부터 철·황금
  const tiers = day => {
    const seen = new Set();
    for (let seed = 1; seed <= 60; seed++) {
      const g = RE.create(seed);
      g.t = (day - 1) * RE.CYCLE + 44.9;
      step(g, 0.5);
      if (g.crate) seen.add(g.crate.tier);
    }
    return [...seen].sort();
  };
  assert.deepStrictEqual(tiers(1), ['iron', 'wood']);
  assert.deepStrictEqual(tiers(5), ['gold', 'iron']);
  // 연 상자의 등급이 보상 창에 실린다
  const g = RE.create(3);
  g.t = 44.9;
  step(g, 6);
  g.popups.length = 0;
  const tier = g.crate.tier;
  Object.assign(g.player, { x: g.crate.x, y: g.crate.y });
  RE.interact(g);
  assert.deepStrictEqual([g.popups[0].tier, g.popups[0].title], [tier, RE.CHESTS[tier].name]);
  console.log('OK: 보물 상자 등급 검사 통과');
}

// 동굴 입구: 지상은 작은 돌문뿐, 비운 던전은 까닭을 말해 주고, 벽에 낀 저장은 꺼내 준다
{
  const s = RE.create(31), c = s.caves[0];
  const wallAt = (u, v) => { const [tx, ty] = RE.turned(c, u, v); return s.wall[ty * MAP + tx]; };
  assert.ok(RE.CAVE <= 5, `지상 동굴은 입구만 (한 변 ${RE.CAVE}칸)`);
  const last = RE.CAVE - 1, mid = (RE.CAVE - 1) / 2;
  assert.ok([1, 2, 3].every(u => !wallAt(u, last)), '앞이 트여 걸어 들어간다');
  assert.ok(wallAt(mid, 0) && wallAt(0, mid) && wallAt(last, mid) && !wallAt(mid, mid), '세 면은 바위, 가운데는 계단');
  for (let seed = 1; seed <= 12; seed++) {
    const w = RE.create(seed);
    assert.ok(!w.nodes.some(n => n.gone >= 0 && RE.caveAt(w, n, 3)), `입구 둘레 3칸에는 나무·바위가 없다 (씨앗 ${seed})`);
  }
  for (let seed = 1; seed <= 12; seed++) assert.ok(RE.create(seed).caves.every(k => k.turn === 0 || k.turn === 3), '트인 쪽이 늘 화면 앞을 본다');
  assert.ok([0, 1, 2, 3, 4].every(u => !wallAt(u, 3)), '계단 앞 양옆에는 바위가 없다');
  Object.assign(s.player, RE.mouthAt(c));
  s.t = RE.CYCLE * 0.1;
  s.inv.htorch = 1;
  RE.command(s, 0, 'light');
  assert.ok(!s.light && s.inv.htorch === 1, '입구는 어둡지 않아 낮에는 불을 안 켠다');

  Object.assign(s.player, RE.mouthAt(c));
  s.delve[0] = { dead: 31, taken: 1 }; // 예전 저장에서 이미 연 동굴
  const empty = RE.nearby(s);
  assert.deepStrictEqual([empty.kind, empty.label], ['mouth', '비어 있다'], '연 동굴도 대상이 된다');
  s.fx.length = 0;
  RE.interact(s);
  assert.ok(!s.dive && s.fx.some(e => e.type === 'toast' && e.text.includes('다시 채워진다')), '비었다고 알려 준다');

  Object.assign(s.player, RE.inCave(c, 0, 2)); // 지금은 바위가 선 자리에서 저장한 경우
  s.mobs.push({ id: 999, type: 'bat', lair: 0, g: 0, x: s.player.x, y: s.player.y, hp: 5, max: 5, cd: 1, stun: 0, kx: 0, ky: 0, walk: 0, flip: false, side: 1 });
  const back = RE.load(RE.save(s));
  assert.ok(!back.wall[((back.player.y / 16) | 0) * MAP + ((back.player.x / 16) | 0)], '벽에 끼인 채로 시작하지 않는다');
  assert.ok(back.mobs.every(m => m.lair === undefined), '지키는 것은 새 자리에서 다시 나타난다');
  console.log('OK: 동굴 입구 검사 통과');
}

{ // 폐허: 씨앗으로 자리가 정해지고, 길을 막고, 한 번만 뒤질 수 있다
  const BIG = ['gas', 'school', 'church', 'waterworks', 'tower', 'busstop', 'bus', 'heli'];
  for (let seed = 1; seed <= 40; seed++) {
    const s = blank(seed);
    for (const kind of BIG) assert.strictEqual(s.ruins.filter(r => r.kind === kind).length, 1, `seed ${seed}: ${kind}`);
    assert.ok(s.ruins.length >= 24, `seed ${seed}: 폐허 ${s.ruins.length}`);
    for (const r of s.ruins.filter(r => !r.off)) { // 같은 작은 건물은 한 채만 남긴다
      const n = RE.RUINS[r.kind].size;
      assert.ok(Math.hypot(r.tx + n / 2 - MAP / 2, r.ty + n / 2 - MAP / 2) > 9, `seed ${seed}: ${r.kind} 가 시작 자리에 붙었다`);
      for (let y = r.ty; y < r.ty + n; y++) for (let x = r.tx; x < r.tx + n; x++) {
        const k = y * MAP + x, node = s.at.get(k);
        assert.ok(!s.water[k] && s.wall[k] && (!node || node.gone), `seed ${seed}: ${r.kind} 자리`);
      }
    }
  }
  const s = blank(7);
  assert.deepStrictEqual(blank(7).ruins, s.ruins);
  assert.ok(s.trail.some(v => v), '폐허를 잇는 길');
  const i = s.ruins.findIndex(r => r.kind === 'gas'), r = s.ruins[i], n = RE.RUINS.gas.size;
  Object.assign(s.player, { x: (r.tx + n / 2) * TILE, y: (r.ty + n) * TILE + 6 });
  s.mobs = []; s.drops = [];
  const tg = RE.nearby(s);
  assert.deepStrictEqual([tg.kind, tg.i], ['ruin', i]);
  const gas = s.inv.gas;
  RE.interact(s, tg);
  assert.ok(s.popups[0].loot.gas >= 4 && s.inv.gas > gas, '주유소는 기름');
  assert.deepStrictEqual(s.looted, [i]);
  s.popups.length = 0;
  assert.notStrictEqual(RE.nearby(s)?.label, '뒤지기', '뒤지기는 한 번');
  const back = RE.load(RE.save(s));
  assert.deepStrictEqual([back.looted, back.ruins], [[i], s.ruins]);
  // 예전 저장에서 그 자리에 지어 둔 것이 있으면 그 폐허는 뺀다
  const old = blank(7), t = old.ruins[i];
  old.builds.push({ type: 'campfire', tx: t.tx, ty: t.ty, hp: 100, rot: 0, fuel: 100 });
  const was = JSON.parse(RE.save(old));
  delete was.razed; delete was.looted;
  const kept = RE.load(JSON.stringify(was));
  assert.ok(kept.ruins[i].off && !kept.wall[t.ty * MAP + t.tx]);
  console.log('OK: 폐허 검사 통과');
}

{ // 시설 혜택: 첫 방문은 뒤지기, 그 뒤에는 시설마다 다른 일
  const visit = (s, kind) => { // 그 건물 앞에 세우고 뒤진다
    const i = s.ruins.findIndex(r => r.kind === kind), r = s.ruins[i], n = RE.RUINS[kind].size;
    Object.assign(s.player, { x: (r.tx + n / 2) * TILE, y: (r.ty + n) * TILE + 6 });
    s.mobs = []; s.drops = []; s.popups.length = 0;
    for (const n of s.nodes) n.gone = -1;
    if (RE.RUINS[kind].loot) { RE.interact(s, { kind: 'ruin', i }); assert.ok(s.looted.includes(i), kind + ' 뒤지기'); s.popups.length = 0; }
    return i;
  };
  const use = (s, i) => RE.interact(s, { kind: 'ruin', i });
  const offered = (s, i) => { const tg = RE.nearby(s); return tg?.kind === 'ruin' && tg.i === i ? tg.label : ''; };
  const fresh = () => { const s = blank(7); s.t = 10; return s; };

  { // 주유소: 하루 한 번 기름 2통
    const s = fresh(), i = visit(s, 'gas');
    assert.strictEqual(offered(s, i), '기름 받기');
    const had = s.inv.gas;
    use(s, i);
    assert.strictEqual(s.inv.gas, had + 2);
    assert.strictEqual(offered(s, i), '', '오늘은 끝');
    use(s, i);
    assert.strictEqual(s.inv.gas, had + 2);
    assert.strictEqual(offered(RE.load(RE.save(s)), i), '', '저장해도 오늘은 끝');
    s.t += RE.CYCLE;
    assert.strictEqual(offered(s, i), '기름 받기');
  }
  { // 학교: 이틀에 한 번 설계도 조각
    const s = fresh(), i = visit(s, 'school');
    const had = s.inv.page;
    use(s, i); s.t += RE.CYCLE; use(s, i);
    assert.strictEqual(s.inv.page, had + 1);
    s.t += RE.CYCLE; use(s, i);
    assert.strictEqual(s.inv.page, had + 2);
  }
  { // 교회: 보상은 뒤지기 한 번. 그 뒤에는 다치고 추워도 앉지 않고 해체만 남는다
    const s = fresh(), i = visit(s, 'church');
    s.hp = 40; s.temp = 50;
    assert.strictEqual(offered(s, i), '', '앉아 쉬기는 없다');
    use(s, i);
    assert.strictEqual(s.action, null, '눌러도 앉지 않는다');
    s.tools.axe = 1;
    assert.strictEqual(offered(s, i), '해체');
    use(s, i);
    assert.strictEqual(s.action.kind, 'raze');
  }
  { // 정수장: 깨끗한 물
    const s = fresh(), i = visit(s, 'waterworks');
    s.hydration = 20;
    assert.strictEqual(offered(s, i), '물 마시기');
    use(s, i);
    assert.strictEqual(s.hydration, 80);
  }
  { // 스쿨버스: 밤에 잠자고 아침. 지붕이 있으니 온전히 낫는다
    const s = fresh(), i = visit(s, 'bus');
    assert.strictEqual(offered(s, i), '', '낮에는 못 잔다');
    s.t = RE.DAY + 10; s.hp = 30;
    assert.strictEqual(offered(s, i), '잠자기');
    use(s, i);
    assert.strictEqual(s.t, RE.CYCLE);
    assert.strictEqual(s.hp, RE.maxHp(s));
  }
  { // 버스 정류장: 상인. 하루 한 번, 낮에만
    const s = fresh(), i = visit(s, 'busstop');
    assert.strictEqual(offered(s, i), '상인 찾기');
    use(s, i);
    assert.ok(s.trader && Math.hypot(s.trader.x - s.player.x, s.trader.y - s.player.y) <= 40, '상인이 거래할 거리에 선다');
    s.trader = null; use(s, i);
    assert.strictEqual(s.trader, null, '하루 한 번');
    s.t = RE.CYCLE + RE.DAY + 10; use(s, i);
    assert.strictEqual(s.trader, null, '밤에는 안 온다');
  }
  { // 헬기: 보급 상자 호출, 3일에 한 번
    const s = fresh(), i = visit(s, 'heli');
    use(s, i);
    assert.ok(s.crate, '보급 상자');
    s.crate = null; s.t += 2 * RE.CYCLE; use(s, i);
    assert.strictEqual(s.crate, null);
    s.t += RE.CYCLE; use(s, i);
    assert.ok(s.crate);
  }
  { // 급수탑: 주변 지도를 한 번 밝힌다
    const s = fresh(), i = visit(s, 'tower');
    const seen = () => s.explored.reduce((a, v) => a + v, 0), had = seen();
    use(s, i);
    assert.ok(seen() > had + 500, `지도 ${had} → ${seen()}`);
    assert.strictEqual(offered(s, i), '');
  }
  console.log('OK: 시설 혜택 검사 통과');

  { // 해체: 작은 건물은 뒤진 뒤 도끼로. 자리는 빈터가 된다
    const s = fresh(), i = visit(s, 'shack'), r = s.ruins[i], k = r.ty * MAP + r.tx;
    assert.strictEqual(offered(s, i), '', '도끼가 없으면 권하지 않는다');
    use(s, i);
    assert.ok(!s.action && s.wall[k], '도끼가 없으면 못 한다');
    s.tools.axe = 1;
    assert.strictEqual(offered(s, i), '해체');
    const wood = s.inv.wood;
    use(s, i);
    assert.strictEqual(s.action.kind, 'raze');
    step(s, 8);
    assert.ok(r.off && !s.wall[k] && !s.wall[k + MAP + 1], '빈터');
    assert.ok(s.inv.wood > wood, '목재');
    assert.deepStrictEqual(s.razed, [i]);
    const back = RE.load(RE.save(s));
    assert.ok(back.ruins[i].off && !back.wall[k], '저장 뒤에도 빈터');
    const guest = blank(7);
    RE.apply(guest, JSON.parse(JSON.stringify(RE.snapshot(s))));
    assert.ok(guest.ruins[i].off && !guest.wall[k], '손님 화면도 빈터');
  }
  { // 철조망은 뒤질 것 없이 바로 해체. 큰 시설은 묻기 전에는 헐지 않는다
    const s = fresh();
    s.tools.axe = 1;
    const i = visit(s, 'barbed');
    assert.strictEqual(offered(s, i), '해체');
    const big = visit(s, 'gas');
    use(s, big);
    use(s, big);
    assert.ok(!s.action && !s.ruins[big].off, '주유소는 남는다');
  }
  { // 시설 곁에 지어도 저장 뒤에 시설이 사라지지 않는다
    const s = fresh(), i = s.ruins.findIndex(r => r.kind === 'church'), r = s.ruins[i];
    s.builds.push({ type: 'campfire', tx: r.tx + 1, ty: r.ty + RE.RUINS.church.size + 1, hp: 100, rot: 0, fuel: 100 });
    assert.ok(!RE.load(RE.save(s)).ruins[i].off, '곁의 모닥불');
  }
  { // 보상을 받은 큰 시설도 해체한다: 혜택이 먼저, 못 받을 때 묻고 나서
    const s = fresh(), i = visit(s, 'gas'), r = s.ruins[i], k = r.ty * MAP + r.tx;
    const asks = () => s.fx.filter(e => e.type === 'askRaze');
    s.tools.axe = 1; s.fx.length = 0;
    use(s, i);
    assert.ok(!asks().length && !s.action, '혜택이 먼저');
    assert.strictEqual(offered(s, i), '해체');
    use(s, i);
    assert.ok(!s.action && !r.off, '묻기 전에는 헐지 않는다');
    assert.deepStrictEqual(asks().map(e => [e.i, e.who]), [[i, s.id]]);
    assert.ok(/내일/.test(asks()[0].text) && /해체/.test(asks()[0].text) && /기름 받기/.test(asks()[0].text), asks()[0].text);
    s.inv.iron = 0;
    RE.command(s, 0, 'raze', i);
    assert.strictEqual(s.action?.kind, 'raze');
    step(s, 12);
    assert.ok(r.off && !s.wall[k] && s.inv.iron > 0, '큰 시설 자리도 빈터');
    assert.ok(RE.load(RE.save(s)).ruins[i].off);
  }
  { // 바위(절벽·바위 턱·돌기둥)는 곡괭이로 부순다. 도끼로는 안 된다
    for (const kind of ['cliff', 'ledge', 'crag']) {
      const s = fresh(), i = s.ruins.findIndex(r => r.kind === kind && !r.off), r = s.ruins[i], n = RE.RUINS[kind].size, k = r.ty * MAP + r.tx;
      Object.assign(s.player, { x: (r.tx + n / 2) * TILE, y: (r.ty + n) * TILE + 6 });
      s.mobs = []; s.drops = [];
      for (const node of s.nodes) node.gone = -1;
      s.tools.axe = 1;
      assert.strictEqual(offered(s, i), '', kind + ': 도끼로는 못 부순다');
      s.tools.pick = 1;
      assert.strictEqual(offered(s, i), '부수기', kind);
      const stone = s.inv.stone;
      use(s, i);
      assert.deepStrictEqual([s.action.kind, s.action.tool], ['raze', 'pick'], kind);
      step(s, 8);
      assert.ok(r.off && !s.wall[k] && s.inv.stone > stone, kind + ': 빈터와 돌');
      assert.ok(RE.load(RE.save(s)).ruins[i].off);
    }
    console.log('OK: 바위 부수기 검사 통과');
  }
  { // 안 뒤진 곳은 못 헌다
    const s = fresh(), i = s.ruins.findIndex(r => r.kind === 'church'), r = s.ruins[i];
    Object.assign(s.player, { x: (r.tx + 2) * TILE, y: (r.ty + 4) * TILE + 6 });
    s.tools.axe = 1; s.mobs = [];
    RE.command(s, 0, 'raze', i);
    assert.ok(!s.action && !s.looted.includes(i) && !r.off);
  }
  { // 빛나는 고목도 뒤진 뒤에는 벤다
    const s = fresh(), i = visit(s, 'wisp');
    s.tools.axe = 1; s.inv.wood = 0;
    assert.strictEqual(offered(s, i), '해체');
    use(s, i);
    step(s, 8);
    assert.ok(s.ruins[i].off && s.inv.wood > 0);
  }
  console.log('OK: 해체 검사 통과');
}

{ // 돌·나무: 시작 둘레와 온 지도에 넉넉하다. 늘리기 전의 저장도 자원 번호가 어긋나지 않는다
  const near = { tree: 0, rock: 0 }, all = { tree: 0, rock: 0 };
  for (let seed = 1; seed <= 10; seed++) {
    for (const n of blank(seed).nodes) {
      if (n.gone < 0 || !(n.type in all)) continue;
      all[n.type]++;
      if (Math.hypot(n.x - MAP * TILE / 2, n.y - MAP * TILE / 2) <= 13 * TILE) near[n.type]++;
    }
  }
  assert.ok(near.tree >= 300 && near.rock >= 220, `시작 둘레 ${JSON.stringify(near)}`);
  assert.ok(all.tree >= 5800 && all.rock >= 5200, `온 지도 ${JSON.stringify(all)}`);

  const s = blank(7), first = s.nodes.length - s.sown; // 늘리기 전에 있던 자원 수
  assert.ok(s.sown > 300, `늘린 수 ${s.sown}`);
  const was = JSON.parse(RE.save(s));
  assert.strictEqual(was.stocked, 1);
  delete was.stocked;
  const far = s.nodes.slice(first).find(n => !n.gone && Math.hypot(n.x - s.player.x, n.y - s.player.y) > 30 * TILE);
  const free = [...Array(MAP * MAP).keys()].find(k => k > 40 * MAP && !s.at.has(k) && !s.water[k] && !s.wall[k]);
  was.builds = [{ type: 'campfire', tx: (far.x / TILE) | 0, ty: (far.y / TILE) | 0, hp: 100, rot: 0, fuel: 100 }];
  was.extra = [{ type: 'tree', tx: free % MAP, ty: (free / MAP) | 0 }];
  was.gone = [...was.gone.filter(([i]) => i < first && i !== 5), [5, -1], [first, -1]]; // 예전 번호 first = 그 뒤에 심은 나무
  was.dug = [[6, 0.5]];
  const back = RE.load(JSON.stringify(was));
  assert.strictEqual(back.nodes.length, s.nodes.length + 1);
  assert.strictEqual(back.nodes[5].gone, -1);
  assert.strictEqual(back.nodes[6].dug, 0.5);
  const sapling = back.nodes[back.nodes.length - 1];
  assert.deepStrictEqual([sapling.type, sapling.gone], ['tree', -1], '심었다가 벤 나무');
  assert.ok(back.nodes.find(n => n.x === far.x && n.y === far.y).gone < 0, '지어 둔 자리의 새 자원은 치운다');
  assert.ok(back.nodes.slice(first, -1).filter(n => !n.gone).length > s.sown * 0.8, '나머지는 새로 생긴다');
  const cut = game => game.nodes.map(n => n.gone < 0);
  assert.deepStrictEqual(cut(RE.load(RE.save(back))), cut(back), '다시 저장해도 그대로');
  const guest = blank(7);
  RE.apply(guest, JSON.parse(JSON.stringify(RE.snapshot(back))));
  assert.deepStrictEqual(cut(guest), cut(back), '손님 화면');
  console.log('OK: 돌·나무 검사 통과');
}

// ── 긴 게임: 레벨과 특성 ──
{
  const fresh = (job = '') => { const s = RE.create(3); clearing(s, 64, 64, 6); s.job = job; s.crateDay = 1; s.wildT = 1e9; s.mobs = []; RE.update(s, 0.05); return s; };
  const lv = n => { let x = 0; for (let l = 1; l < n; l++) x += 40 + 20 * (l - 1); return x; }; // 그 레벨이 되는 경험치
  const s = fresh();
  s.grow.xp = 0;
  assert.deepStrictEqual([RE.levelOf(s), RE.points(s)], [{ level: 1, into: 0, need: 40 }, 0]);
  assert.strictEqual(RE.command(s, 0, 'perk', 'vigor'), false, '점수 없이는 못 찍는다');
  s.grow.xp = 40;
  assert.deepStrictEqual([RE.levelOf(s), RE.points(s)], [{ level: 2, into: 0, need: 60 }, 1]);
  const hp = RE.maxHp(s);
  assert.ok(RE.command(s, 0, 'perk', 'vigor'));
  assert.deepStrictEqual([RE.maxHp(s) - hp, RE.points(s)], [10, 0]);
  for (const bad of ['vigor', 'nope', '__proto__', 'toString']) assert.strictEqual(RE.command(s, 0, 'perk', bad), false, bad);
  s.grow.xp = 1e9;
  assert.deepStrictEqual([RE.levelOf(s).level, RE.levelOf(s).need, RE.points(s)], [30, 0, 28]);
  for (let i = 0; i < 4; i++) assert.ok(RE.command(s, 0, 'perk', 'vigor'));
  assert.strictEqual(RE.command(s, 0, 'perk', 'vigor'), false, '한도까지만');
  const all = Object.values(RE.TRAITS).reduce((n, t) => n + t.max, 0);
  assert.ok(all > 29 && Object.values(RE.TRAITS).every(t => RE.BRANCHES[t.branch]), '다 찍을 수는 없다');

  // 경험치를 얻는 일: 캐기, 만들기, 처음 짓기, 처치
  const gained = (s, fn) => { const b = s.grow.xp; fn(); return s.grow.xp - b; };
  {
    const t = fresh(), n = t.nodes.find(n => n.type === 'branch' && !n.gone);
    Object.assign(t.player, { x: n.x, y: n.y });
    RE.update(t, 0.05);
    assert.strictEqual(gained(t, () => { RE.interact(t, { kind: 'node', ref: n }); step(t, 1); }), 2, '줍기');
    Object.assign(t.inv, { wood: 20, stone: 20, grass: 20 });
    assert.strictEqual(gained(t, () => assert.ok(RE.craft(t, 'axe1'))), 15, '도구');
    clearing(t, 64, 64, 6);
    assert.strictEqual(gained(t, () => assert.ok(RE.place(t, 'campfire', 66, 64))), 10, '처음 짓기');
    assert.strictEqual(gained(t, () => assert.ok(RE.place(t, 'campfire', 62, 64))), 0, '두 번째는 없다');
    t.mobs.push({ id: 7001, type: 'wolf', x: t.player.x + 10, y: t.player.y, hp: 1, max: 6, cd: 9, stun: 99, kx: 0, ky: 0, walk: 0, flip: false, side: 1 });
    t.atkCd = 0;
    assert.strictEqual(gained(t, () => RE.interact(t, { kind: 'mob', ref: t.mobs.at(-1) })), 5, '늑대');
  }

  // 특성의 효과
  const mob = (s, hp = 500) => { const m = { id: 7002, type: 'golem', x: s.player.x + 12, y: s.player.y, hp, max: hp, cd: 99, stun: 99, kx: 0, ky: 0, walk: 0, flip: false, side: 1 }; s.mobs = [m]; return m; };
  const with_ = (perk, job = '', level = 1) => { const t = fresh(job); t.grow.xp = lv(level); t.grow.perk = perk; return t; };
  const hit = (t, combo = 0) => { const m = mob(t); t.atkCd = 0; t.combo = combo; t.comboT = combo ? 1 : 0; RE.interact(t, { kind: 'mob', ref: m }); return 500 - m.hp; };
  const sworded = t => { t.tools.sword = 3; return t; };
  assert.deepStrictEqual([hit(sworded(with_({}))), hit(sworded(with_({ atk: 5 })))], [8, 10], '센 팔');
  assert.deepStrictEqual([hit(sworded(with_({})), 2), hit(sworded(with_({ crit: 3 })), 2)], [16, 22], '급소 보기');
  const hurt = (t, hpNow) => { t.hp = hpNow ?? RE.maxHp(t); t.safe = 0; const b = t.hp; t.arrows = [{ x: t.player.x, y: t.player.y, vx: 0, vy: 0, t: 1, dmg: 20, web: 0 }]; const r = Math.random; RE.update(t, 0.001); return b - t.hp; };
  const near = (a, b, what) => assert.ok(Math.abs(a - b) < 0.05, `${what}: ${a} ≠ ${b}`);
  near(hurt(with_({ guard: 3 })), hurt(with_({})) * 0.82, '맷집');
  near(hurt(with_({}, 'guard', 10)), hurt(with_({}, 'guard', 1)) * 0.9, '방패 자세');
  near(hurt(with_({}, 'guard', 30), 30), hurt(with_({}, 'guard', 20), 30) * 0.7, '불굴');
  assert.strictEqual(hit(sworded(with_({}, 'guard', 20))), Math.round(8 * 1.2 * 1.15), '억센 팔');
  const dashed = t => { const x = t.player.x; RE.dodge(t, { x: 1, y: 0 }); step(t, 0.3); return t.player.x - x; };
  near(dashed(with_({ dash: 3 })) / dashed(with_({})), 1.3, '긴 구르기');
  const bowed = t => { t.tools.bow = 1; t.held = 'bow'; t.inv.arrow = 9; const m = mob(t); m.x += 60; t.atkCd = 0; RE.interact(t, { kind: 'mob', ref: m }); return t.atkCd; };
  near(bowed(with_({ bow: 3 })), 0.75 * 0.7, '빠른 시위');
  const range = t => { t.tools.bow = 1; t.held = 'bow'; return RE.aimed(t).range; };
  near(range(with_({}, 'hunter', 20)), range(with_({}, 'hunter', 19)) * 1.25, '매의 눈');
  assert.strictEqual(hit(sworded(with_({}, 'hunter', 30)), 1), 16, '약점 노리기: 두 번에 한 번');
  const walked = t => { const x = t.player.x; RE.update(t, 0.1, { x: 1, y: 0 }); return t.player.x - x; };
  near(walked(with_({}, 'hunter', 10)) / walked(with_({}, 'hunter', 9)), 1.08, '날랜 발');
  const fed = t => { t.food = 80; t.hydration = 80; step(t, 10); return [80 - t.food, 80 - t.hydration]; };
  near(fed(with_({ thrift: 3 }))[0], fed(with_({}))[0] * 0.7, '아끼는 배 허기');
  near(fed(with_({ thrift: 3 }))[1], fed(with_({}))[1] * 0.7, '아끼는 배 갈증');
  const chilled = t => { t.t = 200; t.raid = []; t.temp = 60; RE.update(t, 0.05); t.temp = 60; t.raid = []; step(t, 2); return 60 - t.temp; };
  assert.ok(chilled(with_({ hardy: 3 })) < chilled(with_({})) * 0.6, '날씨 견디기');
  const swung = t => { const n = t.nodes.find(n => n.type === 'branch' && !n.gone); Object.assign(t.player, { x: n.x, y: n.y }); RE.interact(t, { kind: 'node', ref: n }); const b = t.action.left; RE.update(t, 0.05); return b - t.action.left; };
  near(swung(with_({ swift: 5 })), swung(with_({})) * 1.4, '익숙한 손');
  near(swung(with_({}, 'maker', 10)), swung(with_({}, 'maker', 9)) * 1.15, '숙련');
  {
    const t = with_({ saver: 3 });
    t.inv.grass = 10;
    assert.ok(RE.craft(t, 'bandage'));
    assert.strictEqual(t.inv.grass, 10 - 4 + 1, '알뜰 손');
    assert.strictEqual(RE.cap(with_({ pack: 5 })), RE.cap(with_({})) + 50, '짐 꾸리기');
  }
  const picked = t => { let sum = 0; for (let i = 0; i < 60; i++) { const n = t.nodes.find(n => n.type === 'branch' && !n.gone); Object.assign(t.player, { x: n.x, y: n.y }); t.inv.wood = 0; RE.interact(t, { kind: 'node', ref: n }); step(t, 1); sum += t.inv.wood; } return sum; };
  assert.strictEqual(picked(with_({})), 120);
  assert.ok(picked(with_({ bounty: 3 })) > 128, '하나 더');
  assert.ok(picked(with_({}, 'maker', 30)) > 125, '두 배 손');
  const dulled = t => { t.tools.pick = 1; t.used.pick = 0; let sum = 0; for (let i = 0; i < 40; i++) { const m = mob(t); t.held = 'sword'; t.tools.sword = 1; const b = t.used.sword || 0; t.atkCd = 0; RE.interact(t, { kind: 'mob', ref: m }); sum += t.used.sword - b; } return sum; };
  assert.ok(dulled(with_({ sturdy: 3 })) < dulled(with_({})) - 5, '도구 관리');
  const ate = t => { t.hp = 20; t.food = 10; t.inv.cooked = 1; RE.eat(t, 'cooked'); return t.hp - 20; };
  near(ate(with_({}, 'medic', 10)), ate(with_({}, 'medic', 9)) * 1.25, '약초 손');
  const rested = t => { t.hp = 50; step(t, 5); return t.hp - 50; };
  near(rested(with_({}, 'medic', 30)) - rested(with_({}, 'medic', 29)), 3, '생명의 기운');
  const patch = t => { Object.assign(t.cabin, t.lot.cabin, { stage: 2, hp: 1 }); Object.assign(t.player, RE.doorOut(t, 'cabin')); return RE.repairSite(t).cost; };
  assert.deepStrictEqual([patch(with_({}, 'maker', 20)), patch(with_({}, 'maker', 19))], [{ wood: 2, stone: 1 }, { wood: 3, stone: 1 }], '알뜰 수리');
  console.log('OK: 레벨·특성 검사 통과');
}

// ── 긴 게임: 1·2장 ──
{
  const base = () => { const s = RE.create(3); clearing(s, 64, 64, 6); s.crateDay = 1; s.wildT = 1e9; s.mobs = []; for (let b = 0; b < 10; b++) s.seen['l' + b] = 1; return s; }; // 처음 밟는 땅 점수는 빼고 본다
  const shelter = s => { s.cabin.stage = 3; s.cabin.hp = RE.HOUSE_HP[3]; Object.assign(s.cabin, s.lot.cabin); Object.assign(s.player, RE.doorOut(s, 'cabin')); return s; };
  const tick = s => { s.raid = []; s.mobs = []; s.popups.length = 0; s.hp = RE.maxHp(s); RE.update(s, 0.05); };
  const titles = s => s.popups.map(p => p.title);

  const s = base();
  assert.deepStrictEqual([s.chapter, RE.journal(s).length, RE.chapterGoals(s).map(g => g.done)], [1, 1, [false, false]]);
  s.t = RE.STORM_AT - 1;
  assert.ok(!RE.forecast(s).boss, '거점 없이는 군주가 오지 않는다');
  const xp = s.grow.xp;
  shelter(s);
  assert.strictEqual(RE.forecast(s).boss, 1);
  assert.deepStrictEqual(RE.chapterGoals(s).map(g => g.done), [true, false]);
  RE.update(s, 0.05);
  RE.update(s, 0.05);
  assert.strictEqual(s.grow.xp - xp, 100, '거점 목표는 한 번');

  // 군주가 온 폭풍의 밤을 넘기면 2장
  s.t = RE.STORM_AT - 0.01;
  RE.update(s, 0.05);
  assert.deepStrictEqual(s.trial, { boss: true });
  s.t = RE.END - 0.01;
  s.raid = []; s.mobs = []; s.popups.length = 0; s.hp = RE.maxHp(s);
  RE.update(s, 0.05);
  assert.deepStrictEqual([s.chapter, s.trial, s.won, s.over], [2, null, true, null]);
  assert.ok(titles(s).includes('2장 · 땅 밑의 기록'), titles(s).join(','));
  assert.strictEqual(RE.journal(s).length, 2);

  // 2장: 유물을 다 모으면 3장 (다음 장 준비 중)
  const relics = s.caves.map(c => c.relic);
  s.relics = relics.slice(1);
  tick(s);
  assert.strictEqual(s.chapter, 2, '하나 모자라면 아직');
  assert.deepStrictEqual(RE.chapterGoals(s).map(g => [g.done, /2\/3/.test(g.text)]), [[false, true]]);
  s.relics = [...relics];
  s.popups.length = 0;
  RE.update(s, 0.05);
  assert.deepStrictEqual([s.chapter, RE.chapterGoals(s)], [3, []]);
  assert.ok(titles(s).includes('다음 장은 준비 중'), titles(s).join(','));
  assert.strictEqual(RE.journal(s).length, 2 + 3 + 1);
  assert.ok(RE.journal(s).every(e => e.title && e.text));

  // 거점 없이 넘긴 폭풍은 1장을 끝내지 않는다. 다음 폭풍에 다시 도전
  const u = base();
  u.t = RE.STORM_AT - 0.01;
  RE.update(u, 0.05);
  assert.deepStrictEqual(u.trial, { boss: false });
  u.t = RE.END - 0.01;
  tick(u);
  assert.deepStrictEqual([u.chapter, u.won], [1, true]);
  shelter(u);
  u.t = RE.END + RE.STORM_AT - 0.01;
  tick(u);
  assert.deepStrictEqual(u.trial, { boss: true }, '둘째 폭풍');
  u.t = RE.END * 2 - 0.01;
  tick(u);
  assert.strictEqual(u.chapter, 2);
  console.log('OK: 1·2장 검사 통과');
}

// ── 긴 게임: 쓰러져도 이어지고, 습격 세기는 장을 따른다 ──
{
  const base = () => { const s = RE.create(3); clearing(s, 64, 64, 8); s.crateDay = 1; s.wildT = 1e9; s.mobs = []; for (let b = 0; b < 10; b++) s.seen['l' + b] = 1; at(s, 64, 64); return s; };
  const fall = s => { s.popups.length = 0; s.hp = 0; RE.update(s, 0.05); };
  const put = (s, type, tx, ty) => { const b = { type, tx, ty, hp: 50, cd: 0 }; s.builds.push(b); s.grid.set(ty * MAP + tx, b); return b; };

  const s = base();
  s.cabin.stage = 3; s.cabin.hp = RE.HOUSE_HP[3]; Object.assign(s.cabin, s.lot.cabin);
  at(s, 60, 60);
  Object.assign(s.inv, { wood: 21, stone: 1, page: 3, arrow: 4 });
  s.raid = ['wolf', 'wolf']; s.raidTimer = 1e9; s.siege = 2; s.stats.streak = 3;
  s.mobs = [{ id: 1, type: 'ghoul', x: 0, y: 0, hp: 5, max: 5, cd: 9, stun: 99, kx: 0, ky: 0, walk: 0, side: 1, raid: true }];
  const spot = { x: s.player.x, y: s.player.y };
  fall(s);
  const home = RE.doorOut(s, 'cabin');
  assert.deepStrictEqual([s.over, !!s.dive, s.player.x, s.player.y, s.hp], [null, false, home.x, home.y, Math.round(RE.maxHp(s) * 0.4)]);
  assert.deepStrictEqual([s.inv.wood, s.inv.stone, s.inv.page, s.inv.arrow], [11, 1, 3, 2], '절반을 두고 온다 (설계도 조각은 그대로)');
  assert.deepStrictEqual(s.drops.map(d => [d.items, d.x, d.y]), [[{ wood: 10, arrow: 2 }, Math.round(spot.x), Math.round(spot.y)]]);
  assert.deepStrictEqual([s.raid, s.mobs.length, s.siege, s.stats.streak], [[], 0, 0, 0], '습격은 흩어진다');
  assert.ok(s.safe >= 4);
  at(s, 60, 60);
  RE.update(s, 0.05);
  assert.deepStrictEqual([s.inv.wood, s.drops.length], [21, 0], '돌아가면 되찾는다');

  const bare = base();
  put(bare, 'campfire', 68, 64);
  at(bare, 60, 60);
  fall(bare);
  assert.ok(Math.hypot(bare.player.x - (68 * TILE + 8), bare.player.y - (64 * TILE + 8)) < 30, '집이 없으면 모닥불 곁');
  const none = base();
  at(none, 60, 60);
  fall(none);
  assert.ok(!none.over && none.hp > 0 && Math.hypot(none.player.x - MAP / 2 * TILE, none.player.y - MAP / 2 * TILE) < 40, '아무것도 없으면 처음 자리');

  // 남긴 짐은 본인만 줍는다
  const two = base();
  RE.join(two, 4, '', 'abcdef123456');
  at(two, 60, 60);
  Object.assign(two.inv, { wood: 10 });
  two.crew[0].inv.stone = 8;
  two.hp = 0; two.crew[0].hp = 0;
  two.crew[0].player = { x: two.player.x + 200, y: two.player.y, walk: 0 };
  RE.update(two, 0.05);
  assert.deepStrictEqual(two.drops.map(d => Object.keys(d.items)).sort(), [['stone'], ['wood']]);
  const mine = two.drops.find(d => d.items.wood);
  Object.assign(two.crew[0].player, { x: mine.x, y: mine.y });
  RE.update(two, 0.05);
  assert.deepStrictEqual([two.crew[0].inv.wood, two.drops.length], [0, 2], '남의 짐');
  Object.assign(two.player, { x: mine.x, y: mine.y });
  RE.update(two, 0.05);
  assert.strictEqual(two.inv.wood, 10);

  // 습격 세기: 날짜가 아니라 장
  const r = base();
  const count = day => { r.t = (day - 1) * RE.CYCLE; return RE.forecast(r); };
  assert.deepStrictEqual(count(8), count(1), '한 주가 지나도 그대로');
  r.chapter = 2;
  assert.deepStrictEqual(count(1), { wolf: 2 }, '2장은 1.5배');
  r.chapter = 1;
  assert.deepStrictEqual(count(1), { wolf: 1 });
  const born = chapter => { const m = base(); m.chapter = chapter; m.raid = ['wolf']; m.raidTimer = 0; m.t = RE.DAY + 1; RE.update(m, 0.05); return m.mobs.find(x => x.raid).max; };
  assert.deepStrictEqual([born(1), born(2)], [6, 8]);
  console.log('OK: 쓰러짐·장 습격 검사 통과');
}

// ── 긴 게임: 상인 의뢰와 특성 다시 찍기 ──
{
  const base = () => { const s = RE.create(3); clearing(s, 64, 64, 8); s.crateDay = 1; s.wildT = 1e9; s.mobs = []; for (let b = 0; b < 10; b++) s.seen['l' + b] = 1; at(s, 64, 64); return s; };
  const s = base();
  assert.deepStrictEqual([s.errand, RE.command(s, 0, 'deliver')], [null, false], '상인 없이는 의뢰도 없다');
  s.cabin.stage = 3; s.cabin.hp = RE.HOUSE_HP[3]; Object.assign(s.cabin, s.lot.cabin);
  RE.callTrader(s, { x: s.player.x + 10, y: s.player.y });
  assert.strictEqual(s.errand, 0, '상인이 오면 의뢰 하나');
  const [give, n, get, m, xp] = RE.ERRANDS[0];
  assert.strictEqual(RE.command(s, 0, 'deliver'), false, '모자라면 못 준다');
  s.inv[give] = n;
  s.trader.x += 100;
  assert.strictEqual(RE.command(s, 0, 'deliver'), false, '멀면 못 준다');
  s.trader.x -= 100;
  const before = s.grow.xp;
  assert.ok(RE.command(s, 0, 'deliver'));
  assert.deepStrictEqual([s.inv[give], s.inv[get], s.grow.xp - before, s.errand, s.errandNo], [0, m, xp, null, 1]);
  RE.callTrader(s, { x: s.player.x, y: s.player.y });
  assert.strictEqual(s.errand, 1, '다음에는 다음 의뢰');

  // 다시 찍기: 상인 곁에서 값을 치른다
  s.grow.xp = 500;
  assert.ok(RE.command(s, 0, 'perk', 'vigor') && RE.command(s, 0, 'perk', 'atk'));
  const hp = s.hp = RE.maxHp(s), pts = RE.points(s);
  s.inv.berry = 0;
  assert.strictEqual(RE.command(s, 0, 'respec'), false, '값이 모자라다');
  Object.assign(s.inv, RE.RESPEC);
  assert.ok(RE.command(s, 0, 'respec'));
  assert.deepStrictEqual([s.grow.perk, RE.points(s), s.inv.berry, s.inv.iron, s.hp], [{}, pts + 2, 0, 0, hp - 10]);
  assert.strictEqual(RE.command(s, 0, 'respec'), false, '되돌릴 것이 없다');

  // 손님: 장·의뢰·성장은 보이고, 이름표는 남에게 가지 않는다
  const host = base();
  RE.join(host, 4, '', 'abcdef123456');
  RE.join(host, 4, '', 'zzzzzz999999');
  host.chapter = 2; host.errand = 3; host.crew[0].grow.xp = 40;
  const view = JSON.parse(JSON.stringify(RE.snapshot(host, 1)));
  assert.ok(!JSON.stringify(view).includes('999999') && !JSON.stringify(view).includes('abcdef123456'), '이름표는 보내지 않는다');
  const guest = RE.create(3);
  guest.me = 1;
  RE.apply(guest, view);
  assert.deepStrictEqual([guest.chapter, guest.errand, guest.grow.xp], [2, 3, 40]);
  console.log('OK: 상인 의뢰·성장 전달 검사 통과');
}

// ── 긴 게임: 저장 · 예전 저장 · 협동 ──
{
  const s = RE.create(3);
  s.grow = { xp: 500, perk: { vigor: 2 } };
  Object.assign(s, { chapter: 2, errand: 3, errandNo: 3, trial: { boss: true } });
  s.drops.push({ x: 100, y: 100, items: { wood: 3 }, mine: 'abcdef123456' });
  RE.join(s, 4, '', 'abcdef123456');
  s.crew[0].grow.xp = 77;
  const d = JSON.parse(RE.save(s)), load = v => RE.load(JSON.stringify(v)), back = load(d);
  assert.deepStrictEqual([back.grow, back.chapter, back.errand, back.errandNo, back.trial, back.drops.at(-1).mine, back.kits.abcdef123456.grow.xp],
    [{ xp: 500, perk: { vigor: 2 } }, 2, 3, 3, { boss: true }, 'abcdef123456', 77]);

  // 성장이 없던 때의 저장: 1장부터, 만든 수와 처치 수만큼 경험치
  const old = JSON.parse(JSON.stringify(d));
  for (const k of ['grow', 'chapter', 'errand', 'errandNo', 'trial', 'seen']) delete old[k];
  for (const kit of Object.values(old.kits)) delete kit.grow;
  Object.assign(old.stats, { crafted: 12, kills: 8 });
  const o = load(old);
  assert.deepStrictEqual([o.chapter, o.grow, o.errand, o.errandNo, o.trial, o.kits.abcdef123456.grow.xp], [1, { xp: 100, perk: {} }, null, 0, null, 100]);
  RE.update(o, 0.05); // 열리고 굴러간다

  // 손댄 저장
  const bad = load({ ...d, chapter: 99, errand: 42, errandNo: -3, grow: { xp: -5, perk: { vigor: 99, nope: 1, atk: 'x' } } });
  assert.deepStrictEqual([bad.chapter, bad.errand, bad.errandNo, bad.grow], [3, null, 0, { xp: 0, perk: { vigor: 5 } }]);

  // 협동: 손님도 제 특성을 찍고, 나갔다 와도 남는다
  const t = RE.create(3);
  const id = RE.join(t, 4, '', 'abcdef123456');
  t.crew[0].grow.xp = 100;
  assert.ok(RE.command(t, id, 'perk', 'atk'));
  assert.deepStrictEqual([t.crew[0].grow.perk, t.grow.perk], [{ atk: 1 }, {}], '각자');
  RE.part(t, id);
  RE.join(t, 4, '', 'abcdef123456');
  assert.deepStrictEqual(t.crew[0].grow, { xp: 100, perk: { atk: 1 } });

  // 영어: 값이 든 새 글
  const I18n = require('./js/i18n.js');
  for (const line of ['의뢰 · 전선 2 · 경험치 80', '상인의 의뢰 · 목재 20', '레벨 3 · 경험치 10/80 · 남은 특성점 2. 다시 찍기는 떠돌이 상인에게',
    '레벨 30 · 최고 레벨 · 남은 특성점 0. 다시 찍기는 떠돌이 상인에게', '폭풍을 넘겼다 · 강화 거점 생존', '던전 5층에서 유물을 모은다 (2/3)',
    '직업 특성 · 파수꾼', '직업 특성이 열렸다: 방패 자세', '처음 밟는 땅: 바위산', '센 팔 2/5', '레벨 10', '레벨 12! 특성점을 얻었다. 성장 창(L)에서 찍자']) {
    assert.ok(!/[가-힣]/.test(I18n.tr(line)), line + ' → ' + I18n.tr(line));
  }
  console.log('OK: 긴 게임 저장·협동·영어 검사 통과');
}

// ── 영문판: 화면에 나갈 수 있는 한글은 모두 영어로 바뀐다 ──
{
  const fs = require('node:fs'), I18n = require('./js/i18n.js'), ko = /[가-힣]/;
  // 소스의 문자열 (주석·정규식은 건너뛴다). ${…} 는 {0}, {1} 로 적는다
  const literals = src => {
    const out = [];
    let i = 0;
    const template = () => {
      let s = '', n = 0;
      for (i++; i < src.length && src[i] !== '`';) {
        if (src[i] === '\\') { s += src[i + 1] === 'n' ? '\n' : src[i + 1]; i += 2; } else if (src[i] === '$' && src[i + 1] === '{') { i += 2; code(true); s += `{${n++}}`; } else s += src[i++];
      }
      i++;
      out.push(s);
    };
    const code = inTemplate => {
      for (let depth = 0, last = ''; i < src.length;) {
        const c = src[i], d = src[i + 1];
        if (c === '/' && d === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
        if (c === '/' && d === '*') { i = src.indexOf('*/', i + 2) + 2; continue; }
        if (c === '\'' || c === '"') {
          let s = '';
          for (i++; i < src.length && src[i] !== c; i++) s += src[i] === '\\' ? (src[++i] === 'n' ? '\n' : src[i]) : src[i];
          i++; out.push(s); last = 'a'; continue;
        }
        if (c === '`') { template(); last = 'a'; continue; }
        if (c === '/' && (!/[\w$)\]]/.test(last) || /\b(return|typeof|case)\s*$/.test(src.slice(Math.max(0, i - 8), i)))) { // 정규식
          let set = false, j = i + 1;
          for (; j < src.length; j++) { if (src[j] === '\\') j++; else if (src[j] === '[') set = true; else if (src[j] === ']') set = false; else if (src[j] === '/' && !set) break; }
          i = j + 1; last = 'a'; continue;
        }
        if (c === '{') depth++;
        if (c === '}') { if (inTemplate && !depth) { i++; return; } depth--; }
        if (!/\s/.test(c)) last = c;
        i++;
      }
    };
    code(false);
    return out;
  };
  // 태그가 섞인 글은 화면에서처럼 글 조각과 속성 값으로 나눈다
  const segments = s => (/<[a-z/!]/i.test(s) ? [...s.replace(/<!--[\s\S]*?-->/g, '').split(/<[^<>]*>/), ...[...s.matchAll(/(?:title|aria-label|placeholder)="([^"]*)"/g)].map(m => m[1])] : [s]).filter(v => ko.test(v));
  // 조사가 붙거나 이어 붙여 만드는 말은 게임에서 실제로 나오는 모양으로 본다
  const SAMPLES = {
    '이': [], '가': [], '을': [], '를': [], '마셨다': [], '먹었다': [], '총알이': [], '화살이': [], ' 이상': [], ' 옮기기': ['벙커 옮기기'],
    '한국어': [], // 영문판의 언어 단추는 한글 그대로
    '{0}{1} 다 닳았다. 제작(C)에서 수리하자': ['돌도끼가 다 닳았다. 제작(C)에서 수리하자', '소총이 다 닳았다. 제작(C)에서 수리하자'],
    '{0}{1} 다시 일어섰다': ['파수꾼이 다시 일어섰다', '동료가 다시 일어섰다'],
    '{0}{1} 부른다': ['사냥꾼이 부른다', '동료가 부른다'],
    '{0}{1} 쓰러졌다! 곁에서 행동(E)으로 살리자': ['의무병이 쓰러졌다! 곁에서 행동(E)으로 살리자'],
    '{0}{1}가 필요하다 (제작 C)': ['돌도끼가 필요하다 (제작 C)', '철도끼 이상가 필요하다 (제작 C)'],
    '{0} 없다. 제작(C)의 재료·음식에서 만든다': ['총알이 없다. 제작(C)의 재료·음식에서 만든다', '화살이 없다. 제작(C)의 재료·음식에서 만든다'],
    '{0}쪽 동굴에 던전 입구가 있다는 흔적을 발견했다': ['왼쪽 위쪽 동굴에 던전 입구가 있다는 흔적을 발견했다', '아래쪽 동굴에 던전 입구가 있다는 흔적을 발견했다'],
    '폭파 ': ['폭파 12'], '처형 ': ['처형 12'], '독 폭발 ': ['독 폭발 12'], '뒤치기 ': ['뒤치기 12'], '협공 ': ['협공 12'], '치명타 ': ['치명타 12'],
  };
  const sources = fs.readdirSync('js').filter(f => !['en.js', 'i18n.js'].includes(f)).flatMap(f => literals(fs.readFileSync(`js/${f}`, 'utf8')));
  const page = segments(fs.readFileSync('index.html', 'utf8')).map(s => s.trim());
  const texts = [...page, ...sources.filter(s => ko.test(s)).flatMap(s => (Object.hasOwn(SAMPLES, s) ? SAMPLES[s] : segments(s).map(v => v.replace(/\{\d+\}/g, '7'))))];
  // 원문마다 제 항목이 있어야 한다. '방 {0}' 같은 틀이 '방 닫기'를 대신 옮겨 버리지 않게
  const bare = s => { let n = 0; return s.replace(/^[\s·]+|[\s·:]+$/g, '').replace(/\{\d+\}/g, () => `{${n++}}`); };
  const keys = new Set(Object.keys(require('./js/en.js')).map(bare));
  const missing = [...page, ...sources.filter(s => ko.test(s) && !Object.hasOwn(SAMPLES, s)).flatMap(segments)].filter(s => !keys.has(bare(s)));
  assert.deepStrictEqual([...new Set(missing)].slice(0, 60), [], `사전에 없는 글 ${new Set(missing).size}개`);
  const left = [...new Set(texts.filter(s => ko.test(I18n.tr(s))))];
  assert.deepStrictEqual(left.slice(0, 40), [], `영어가 없는 글 ${left.length}개`);
  const same = (from, to) => assert.strictEqual(I18n.tr(from), to);
  same('목재 2 · 돌 3', 'Wood 2 · Stone 3');
  same('+2 목재  +1 돌', '+2 Wood  +1 Stone');
  same('가득 차서 바닥에 남겼다: 목재 2', 'Bag full. Left on the ground: Wood 2');
  same('돌도끼가 다 닳았다. 제작(C)에서 수리하자', 'Stone Axe wore out. Repair it in Craft (C)');
  same('협공 12', 'Team hit 12');
  same('열매 주스를 마셨다 · 목을 축였다', 'You drank Berry Juice · thirst quenched');
  same('3일째 아침이 밝았다 · 오늘 밤 새 적 박쥐: 담과 울타리를 날아서 넘는다', 'Day 3 dawns · New enemy tonight, Bat: Flies over walls and fences');
  same('방 닫기', 'Close room');
  same('삶은 계란으로 바위치기', 'Shell of a Life');
  same('방장 · 파수꾼 · 남자 · 나\n친구 1 · 사냥꾼 · 여자 · 고르는 중', 'Host · ' + I18n.tr('파수꾼') + ' · Man · Me\nFriend 1 · ' + I18n.tr('사냥꾼') + ' · Woman · Choosing');
  same('체력 +40 · 근접 +20% · 받는 피해 -20% · 곁의 동료가 덜 다친다', 'Health +40 · Melee +20% · Damage taken -20% · Nearby allies take less damage');
  same('방 ', 'Room ');
  same('모닥불: ', 'Campfire: ');
  same('땅 다지기: 재료 안 듦 · 삽으로 고른 흙바닥. 다진 칸에만 바닥을 깐다. 굴착기를 타면 3×3칸', 'Level Ground: Free · Dirt levelled with a shovel. Floors go only on levelled tiles. 3×3 tiles from the excavator');
  same('발밑에서 덫이 입을 다물었다!', 'A trap snapped shut under your feet!');
  same('피가 난다', 'Bleeding');
  same('철 조각 3 획득', 'Got 3 Iron Scrap');
  same('친구야 반가워', '친구야 반가워'); // 모르는 말(사람이 쓴 글)은 그대로
  console.log(`OK: 영문판 문구 ${new Set(texts).size}개`);
}

{ // 첫 아침 동굴 안내: 방향 뒤에 '쪽'이 한 번만 붙는다
  for (const [dx, want] of [[-40, '오른쪽 동굴에'], [40, '왼쪽 동굴에']]) {
    const s = RE.create(7), cave = RE.mouthAt(s.caves[0]);
    Object.assign(s.player, { x: cave.x + dx, y: cave.y - dx });
    s.t = RE.CYCLE - 0.01;
    RE.update(s, 0.05);
    const line = s.fx.find(e => e.type === 'toast' && e.text.includes('동굴에'))?.text || '';
    assert.ok(!/[가-힣]/.test(require('./js/i18n.js').tr(line)), line);
    assert.ok(line.startsWith(want), `${want} ≠ ${line}`);
  }
  console.log('OK: 동굴 방향 안내 검사 통과');
}

{ // 손님 화면: 집을 짓는 동안 무슨 일을 하는지도 건너간다. 빠지면 손님의 그림 코드가 멈춰 화면이 빈다
  const host = RE.create(11), id = RE.join(host, 1, 'hunter');
  for (const [step, base] of [[0, ''], [1, 'wood'], [2, undefined]]) {
    Object.assign(host.cabin, { stage: 1, step, base: step === 2 ? 'wood' : '' });
    Object.assign(host.inv, { wood: 40, stone: 40, grass: 40 });
    Object.assign(host.tools, { hammer: 1, shovel: 1 });
    host.popups.length = 0;
    host.action = null;
    door(host, 'cabin');
    RE.command(host, 0, 'repair', base || undefined);
    assert.strictEqual(host.action && host.action.kind, 'work', `${step}단계 일이 시작된다`);
    const guest = blank(host.seed, host.map);
    guest.me = guest.id = id;
    RE.apply(guest, JSON.parse(JSON.stringify(RE.snapshot(host, id))));
    const seen = guest.crew.find(q => q.id === 0).action;
    assert.deepStrictEqual(seen.site, JSON.parse(JSON.stringify({ kind: host.action.site.kind, base: host.action.site.base })), `${step}단계 일이 손님에게 보인다`);
  }
  console.log('OK: 손님 화면 집짓기 검사 통과');
}

{ // 함께 할 때 가방은 각자, 보관 상자만 같이 쓴다
  const s = pair(3), mate = s.crew[0];
  assert.ok(mate.inv && Object.values(mate.inv).every(n => n === 0), '새 동료는 빈 가방으로 시작한다');
  mate.player.x = s.player.x + 48;
  s.drops.push({ x: mate.player.x, y: mate.player.y, items: { wood: 3 } });
  run(s, 0.2);
  assert.deepStrictEqual([s.inv.wood, mate.inv.wood], [0, 3], '주운 사람 것이 된다');
  s.tools.hammer = 1;
  Object.assign(s.inv, { wood: 11, iron: 1 });
  assert.ok(RE.command(s, 0, 'place', 'chest', 65, 64), '상자를 놓는다');
  assert.ok(RE.command(s, 0, 'stash', 65, 64, 'wood', 1));
  Object.assign(mate.player, { x: s.player.x, y: s.player.y + 6 });
  assert.ok(RE.command(s, 1, 'stash', 65, 64, 'wood', -1));
  assert.deepStrictEqual([s.inv.wood, mate.inv.wood], [0, 8], '한 사람이 넣은 것을 다른 사람이 꺼낸다');
  const sent = JSON.parse(JSON.stringify(RE.snapshot(s, 1))), guest = RE.create(s.seed);
  assert.ok(!('inv' in sent) && sent.crew.every(q => !('inv' in q)), '남의 가방은 보내지 않는다');
  RE.apply(guest, sent);
  assert.strictEqual(guest.inv.wood, 8, '손님 화면에는 제 가방이 보인다');
  // 불에 타 죽은 것은 불을 붙인 사람 몫
  s.mobs = [{ id: 901, type: 'deer', x: s.player.x + 200, y: s.player.y, hp: 1, max: 20, cd: 9, stun: 9, kx: 0, ky: 0, walk: 0, flip: false, side: 1, burn: { by: 1, t: 3 } }];
  run(s, 1);
  assert.deepStrictEqual([s.mobs.some(m => m.id === 901), s.inv.hide, mate.inv.hide > 0], [false, 0, true], '잡은 사람 몫');
  // 나갔다 다시 들어와도, 방장이 저장했다 열어도 제 가방
  const key = 'abcdef123456';
  RE.part(s, 1);
  RE.join(s, 4, '', key);
  s.crew[0].inv.stone = 7;
  RE.part(s, 1);
  RE.join(s, 4, '', key);
  assert.strictEqual(s.crew[0].inv.stone, 7);
  const copy = RE.load(RE.save(s));
  RE.join(copy, 4, '', key);
  assert.deepStrictEqual([copy.crew[0].inv.stone, copy.inv.stone], [7, s.inv.stone]);
  RE.part(copy);
  RE.join(copy, 4, '', '__proto__');
  assert.ok(copy.crew[0].inv.stone === 0 && ({}).stone === undefined, '이상한 이름표는 버린다');
}

{ // 손님 화면의 움직임은 고르다: 1초에 15번 받아도 뚝뚝 끊겨 보이지 않는다
  const s = pair(9), guest = RE.create(s.seed);
  const send = () => RE.apply(guest, JSON.parse(JSON.stringify(RE.snapshot(s, 1))));
  send();
  const steps = [];
  for (let frame = 0; frame < 120; frame++) { // 화면은 60번, 소식은 4장에 한 번
    if (frame % 4 === 0) { s.player.x += 64 / 15; send(); }
    const x = guest.crew[0].player.x;
    RE.follow(guest, 1 / 60, { x: 0, y: 0 });
    if (frame > 30) steps.push(guest.crew[0].player.x - x);
  }
  const mean = steps.reduce((a, b) => a + b, 0) / steps.length;
  assert.ok(Math.abs(mean - 64 / 60) < 0.15, `평균 빠르기 ${mean}`);
  assert.ok(Math.max(...steps) < mean * 1.3 && Math.min(...steps) > mean * 0.7, `고르지 않다 ${Math.min(...steps).toFixed(2)}~${Math.max(...steps).toFixed(2)}`);
}

{ // 탈것을 타고 지연이 커도 내 걸음이 뒤로 당겨지지 않는다
  const s = pair(9), guest = RE.create(s.seed);
  clearing(guest, 64, 64, 14);
  RE.apply(guest, JSON.parse(JSON.stringify(RE.snapshot(s, 1))));
  Object.assign(guest, { ride: 'truck', tank: 100 });
  guest.tools.truck = 1;
  const move = { x: 1, y: 0 }, walkOne = () => { const x = guest.player.x; RE.follow(guest, 1 / 60, move); return guest.player.x - x; };
  const full = walkOne();
  assert.ok(full > 1.5, `트럭은 빠르다 ${full}`);
  for (let frame = 0; frame < 20; frame++) {
    guest.player.hx = guest.player.x - full * 24; // 방장은 0.4초 뒤에 따라온다
    assert.ok(walkOne() > full * 0.9, `${frame}번째 걸음이 당겨졌다`);
  }
}

{ // 올린 직후 옛 파일과 새 파일이 섞이지 않게: 모든 코드 주소에 같은 판 번호
  const read = f => require('node:fs').readFileSync(`${__dirname}/${f}`, 'utf8');
  const refs = [...read('index.html').matchAll(/(?:src|href)="((?:js\/|style\.css)[^"]*)"/g)].map(m => m[1]);
  const v = new Set(refs.map(r => r.split('?v=')[1]));
  assert.ok(refs.length > 12 && v.size === 1 && [...v][0], `판 번호가 빠졌거나 다르다: ${refs.join(' ')}`);
  assert.ok(/js\/main\.js\?\$\{V\}/.test(read('js/refart.js')), 'main.js 와 그림도 같은 판 번호로 받는다');
}

{ // 활: 쉬는 동안 누른 것도 버려지지 않고 준비되는 즉시 나간다
  const s = RE.create(3);
  clearing(s);
  s.tools.bow = 1; s.held = 'bow'; s.inv.arrow = 5; s.crateDay = 1;
  const wolf = { id: 1, type: 'wolf', x: s.player.x + 90, y: s.player.y, hp: 500, max: 500, cd: 99, stun: 99, kx: 0, ky: 0, walk: 0, flip: false, side: 1 };
  s.mobs = [wolf];
  const click = () => RE.command(s, 0, 'goal', wolf.x, wolf.y, RE.pack(s, { kind: 'mob', ref: wolf }));
  const x = s.player.x;
  click(); step(s, 0.1);
  assert.strictEqual(s.inv.arrow, 4, '누르면 바로 쏜다');
  s.mobs = [wolf]; wolf.kx = wolf.ky = 0; wolf.stun = 99;
  click(); step(s, 0.3);
  assert.strictEqual(s.inv.arrow, 4, '아직 쉬는 중');
  step(s, 0.5);
  assert.deepStrictEqual([s.inv.arrow, s.player.x, s.goal], [3, x, null], '준비되자마자 제자리에서 나간다');
  click(); step(s, 0.1); // 쉬는 중에 눌러 두었는데 그 사이 쓰러지면
  s.mobs = []; step(s, 1);
  assert.deepStrictEqual([s.inv.arrow, s.goal], [3, null], '죽은 상대에게는 화살을 쓰지 않는다');
}

{ // 돌리기: 마당에 내놓은 물건도 돈다. 스스로 이어지는 울타리·돌담과 집은 아니다
  const s = RE.create(3);
  clearing(s);
  Object.assign(s.player, { x: 64 * 16 + 8, y: 64 * 16 + 8 });
  const turn = type => { const b = { type, tx: 64, ty: 63, hp: 1, cd: 0 }; s.grid.set(63 * 128 + 64, b); return [RE.command(s, 0, 'turn', 64, 63), b.rot | 0]; };
  for (const type of ['campchair', 'campfire', 'tent', 'cookpot', 'bench', 'tower', 'gate', 'chest']) assert.deepStrictEqual(turn(type), [true, 1], `${type} 돌리기`);
  for (const type of ['fence', 'wall', 'house', 'bunker']) assert.deepStrictEqual(turn(type), [false, 0], `${type} 는 그대로`);
}

// 설정 창은 멈춘 화면에 있다: 그동안에도 난이도는 바꿀 수 있다
{
  const s = RE.create(3);
  RE.command(s, 0, 'pause', true);
  RE.command(s, 0, 'diff', 2);
  assert.deepStrictEqual([!!s.paused, s.diff], [true, 2]);
}

// 대기실: 가짜 접속으로 방장과 손님을 잇는다. 시작 전에는 아무도 게임에 안 들어가고, 모두 준비해야 시작한다
{ // 아이템 그림 시트: 아이템·도구마다 칸이 있고, 그림 크기가 목록과 맞는다
  const fs = require('node:fs');
  const code = fs.readFileSync(`${__dirname}/js/refart.js`, 'utf8').match(/const ITEM_ART = \[([\s\S]*?)\]/);
  const names = code ? [...code[1].matchAll(/'([^']*)'/g)].flatMap(m => m[1].split(' ')) : [];
  const need = [...Object.keys(RE.ITEMS), ...Object.entries(RE.TOOLS).flatMap(([k, v]) => v.map((n, i) => i && n && k + i).filter(Boolean))];
  assert.deepStrictEqual(need.filter(k => !names.includes(k)), []);
  const png = fs.readFileSync(`${__dirname}/assets/ref/items.png`);
  assert.deepStrictEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [960, Math.ceil(names.length / 10) * 96]);
  console.log('OK: 아이템 그림 시트 검사 통과');
}

{ // 미니맵 틀: 제미나이 SVG 를 쓰고, 지도 마름모가 틀 안쪽 마름모(8,8 부터 192x96)에 맞는다
  const fs = require('node:fs');
  const read = f => fs.readFileSync(`${__dirname}/${f}`, 'utf8');
  const svg = read('assets/ui/d-minimap.svg');
  assert.match(svg, /viewBox="0 0 208 112"/);
  assert.match(svg, /points="104,8 200,56 104,104 8,56"/);
  assert.doesNotMatch(svg, /<script|<foreignObject|href=|\son\w+=/);
  assert.match(read('style.css'), /#minimap \{[^}]*d-minimap\.svg/);
  assert.doesNotMatch(read('index.html'), /id="minimap" class="panel"/);
  console.log('OK: 미니맵 틀 검사 통과');
}

{ // 내 집 아이콘: Gemini 그림 192×192, 알림·지도가 쓴다
  const fs = require('node:fs');
  const png = fs.readFileSync(`${__dirname}/assets/ref/myhouse.png`);
  assert.deepStrictEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[25]], [192, 192, 6], 'RGBA');
  assert.ok(JSON.parse(fs.readFileSync(`${__dirname}/assets/ref/meta.json`, 'utf8')).myhouse);
  assert.match(fs.readFileSync(`${__dirname}/js/refart.js`, 'utf8'), /ART\.house = prop\.myhouse\.img/);
  console.log('OK: 내 집 아이콘 검사 통과');
}

{ // 채집 드론: Gemini 그림 4장(날개 A·B, 꺼짐, 상자 운반) 59×47 을 가로로 붙였다
  const fs = require('node:fs');
  const png = fs.readFileSync(`${__dirname}/assets/ref/drone.png`);
  const meta = JSON.parse(fs.readFileSync(`${__dirname}/assets/ref/meta.json`, 'utf8')).drone;
  assert.deepStrictEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[25]], [236, 47, 6], 'RGBA');
  assert.deepStrictEqual([meta.w, meta.h], [236, 47]);
  assert.match(fs.readFileSync(`${__dirname}/js/refart.js`, 'utf8'), /ART\.drone = \[0, 1, 2, 3\]/);
  assert.match(fs.readFileSync(`${__dirname}/js/view.js`, 'utf8'), /ART\.drone\[pose\]/);
  console.log('OK: 드론 그림 검사 통과');
}

{ // 비 그림 시트: 빗줄기 40x90 여섯, 튀는 물 40x30 넷, 물결 44x22 넷. 게임이 불러와 그린다
  const fs = require('node:fs');
  const png = fs.readFileSync(`${__dirname}/assets/ref/rain.png`);
  assert.deepStrictEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [240, 142]);
  assert.match(fs.readFileSync(`${__dirname}/js/refart.js`, 'utf8'), /ART\.rain = /);
  assert.match(fs.readFileSync(`${__dirname}/js/view.js`, 'utf8'), /drawImage\(ART\.rain,/);
  console.log('OK: 비 그림 검사 통과');
}

{ // 글라스 UI: 제미나이 SVG 틀 10종(광택 없는 반투명)을 모두 쓰고, 뒤를 흐리며, 옛 PNG 틀은 남아 있지 않다
  const fs = require('node:fs');
  const css = fs.readFileSync(`${__dirname}/style.css`, 'utf8');
  for (const name of 'panel card button primary row slot round action joy knob'.split(' ')) {
    const svg = fs.readFileSync(`${__dirname}/assets/ui/g-${name}.svg`, 'utf8');
    assert.match(svg, /^<svg [^>]*width="\d+" height="\d+"/);
    assert.doesNotMatch(svg, /<script|<foreignObject|href=|\son\w+=|Gradient/);
    assert.match(svg, /fill-opacity="0\.\d+"/);
    assert.ok(css.includes(`assets/ui/g-${name}.svg`), name);
  }
  assert.doesNotMatch(css, /d-(glass|bar|card|slot|round|act|joy|knob)\.png/);
  assert.match(css, /backdrop-filter: var\(--blur\)/);
  assert.doesNotMatch(css, /g-gloss/);
  assert.doesNotMatch(css, /\.tool::before \{[^}]*border-image/, '안이 칠해진 틀을 도구 그림 위에 덮지 않는다');
  console.log('OK: 글라스 UI 틀 검사 통과');
}
{ // 대기실: 글 대신 카드(캐릭터·이름·직업), 이름은 직접 적는다
  const fs = require('node:fs'), page = fs.readFileSync(`${__dirname}/index.html`, 'utf8'), main = fs.readFileSync(`${__dirname}/js/main.js`, 'utf8');
  assert.match(page, /<input id="nick"[^>]*maxlength="8"/);
  assert.match(page, /<div id="lobbyList" hidden><\/div>/);
  assert.match(main, /className = .mate/);
  console.log('OK: 대기실 카드 검사 통과');
}

(async () => {
  const src = require('node:fs').readFileSync('./js/net.js', 'utf8'), peers = new Map();
  let made = null; // 마지막에 만든 접속기 (같은 코드를 다시 쓰면 Map 의 차례가 바뀌지 않는다)
  class FakePeer {
    constructor(id, opts) { this.opts = opts; this.id = id || 'g' + peers.size; this.h = {}; peers.set(this.id, this); made = this; }
    on(ev, fn) { this.h[ev] = fn; }
    connect(to) {
      const end = () => ({ open: false, h: {}, on(ev, fn) { this.h[ev] = fn; }, send(d) { this.other.h.data?.(d); }, close() { if (!this.open) return; this.open = this.other.open = false; this.h.close?.(); this.other.h.close?.(); } });
      const a = end(), b = end();
      a.other = b;
      b.other = a;
      this.dial = () => { a.open = b.open = true; peers.get(to).h.connection(b); a.h.open?.(); }; // 실제 PeerJS 처럼 열리기 전에는 open 이 아니다
      this.line = a;
      return a;
    }
    destroy() {}
    reconnect() {}
  }
  let now = 0; // 가짜 시계
  const timers = [], later = (fn, ms) => { const t = { fn, at: now + ms }; timers.push(t); return t; };
  const cancel = t => { const i = timers.indexOf(t); if (i >= 0) timers.splice(i, 1); };
  const pass = ms => { // ms 동안 흐르며 예약한 일을 차례로 한다
    const end = now + ms;
    for (let t; (t = timers.sort((a, b) => a.at - b.at)[0]) && t.at <= end;) { timers.shift(); now = t.at; t.fn(); }
    now = end;
  };
  const net = (build, store) => new Function('window', 'Peer', 'RE', 'performance', 'setTimeout', 'clearTimeout', 'document', 'localStorage', src + '\nreturn Net;')({ Peer: FakePeer }, FakePeer, RE, { now: () => now }, later, cancel, build && { currentScript: { src: 'https://x/js/net.js?v=' + build } }, store);
  const host = net(), world = RE.create(5), seen = { room: '' };
  await host.host({ me: () => ({ outfit: 0, job: 'guard', name: '불씨' }), room: code => { seen.room = code; }, joined() {}, left() {}, lobby() {}, command() {}, lost() {} });
  [...peers.values()].pop().h.open();
  const friend = async (look, job, build, name) => {
    const g = net(build), got = { world: null, lobby: null, lost: '' };
    await g.join(seen.room, look, job, { name, world: s => { got.world = s; }, lobby: info => { got.lobby = info; }, lost: why => { got.lost = why; } });
    const peer = [...peers.values()].pop();
    peer.h.open();
    peer.dial();
    return { g, got };
  };
  const a = await friend(3, 'hunter', undefined, '  아주아주긴이름입니다  ');
  host.share(world, 1);
  assert.strictEqual(world.crew.length, 0, '대기실에서는 아직 게임에 없다');
  assert.strictEqual(a.got.world, null);
  assert.deepStrictEqual(a.got.lobby.players.map(p => [p.job, p.ready]), [['guard', true], ['hunter', false]]);
  assert.strictEqual(a.got.lobby.you, 1);
  assert.deepStrictEqual(a.got.lobby.players.map(p => p.name), ['불씨', '아주아주긴이름입'], '대기실 명단에 이름이 8자까지 보인다');
  assert.strictEqual(host.start(), false, '준비 안 한 친구가 있으면 시작하지 않는다');
  a.g.pick(4, 'medic', '달걀');
  a.g.ready(true);
  assert.deepStrictEqual(host.lobby.players[1], { outfit: 4, job: 'medic', name: '달걀', ready: true });
  assert.strictEqual(host.start(), true);
  assert.strictEqual(host.lobby, null);
  host.share(world, 1);
  assert.deepStrictEqual(world.crew.map(q => [q.job, q.outfit]), [['medic', 4]], '고른 직업과 모습으로 들어온다');
  assert.ok(a.got.world, '손님 화면이 시작된다');
  assert.strictEqual(a.g.lobby, null);
  const late = await friend(1, 'maker');
  host.share(world, 1);
  assert.ok(late.got.world, '시작한 뒤에 온 친구는 바로 들어온다');
  assert.strictEqual(world.crew.length, 2);
  host.stop();

  // 진행 중인 게임에서 연 방도 대기실부터다. 중계 서버와 잠깐 끊겨도 방은 남는다 (휴대폰에서 코드를 보내려 앱을 넘기면 끊긴다)
  const open = async () => {
    const n = net(), log = { rooms: 0, lost: [] };
    await n.host({ me: () => ({ outfit: 0, job: 'guard' }), room: code => { log.rooms++; seen.room = code; }, joined() {}, left() {}, lobby() {}, command() {}, lost: why => log.lost.push(why) });
    return { n, log, peer: [...peers.values()].pop() };
  };
  const dead = await open();
  dead.peer.h.error({ type: 'network' });
  assert.deepStrictEqual([dead.n.role, dead.log.lost.length], [null, 1], '처음부터 못 열면 알려 준다');
  const live = await open();
  live.peer.h.open();
  assert.ok(live.n.lobby, '진행 중인 게임에서 불러도 대기실부터');
  for (const type of ['network', 'socket-closed', 'unavailable-id']) live.peer.h.error({ type });
  live.peer.h.open(); // 다시 이어짐
  assert.deepStrictEqual([live.n.role, live.n.code, live.log.lost, live.log.rooms], ['host', seen.room, [], 1], '방도 코드도 그대로, 창은 다시 뜨지 않는다');
  const b = await friend(2, 'guard'), going = RE.create(6);
  live.n.share(going, 1);
  assert.deepStrictEqual([going.crew.length, b.got.world], [0, null], '시작 전에는 게임에 없다');
  b.g.ready(true);
  assert.strictEqual(live.n.start(), true);
  live.n.share(going, 1);
  assert.ok(b.got.world, '시작하면 하던 게임에 들어온다');
  live.n.stop();
  console.log('OK: 대기실 검사 통과');

  // 새로고침 안 한 옛 화면은 못 들어온다. 친구 화면의 오류는 방장에게도 온다 (원인을 찾을 수 있게)
  const hall = net('b2'), told = [];
  await hall.host({ me: () => ({ outfit: 0, job: 'guard' }), room: code => { seen.room = code; }, joined() {}, left() {}, lobby() {}, command() {}, lost() {}, trouble: text => told.push(text) });
  [...peers.values()].pop().h.open();
  hall.start();
  const stale = await friend(0, 'guard', 'b1');
  assert.ok(stale.got.lost.includes('버전'), '옛 화면은 새로고침하라고 돌려보낸다');
  const good = await friend(0, 'guard', 'b2');
  hall.share(RE.create(8), 1);
  assert.ok(good.got.world, '같은 버전은 들어온다');
  good.g.report('x is undefined (view.js:1)');
  assert.deepStrictEqual(told, ['x is undefined (view.js:1)']);
  hall.stop();
  console.log('OK: 버전·오류 알림 검사 통과');

  // 끊김: 방장이 잠깐 자고 일어나도 바로 내보내지 않고, 손님은 끊기면 같은 방에 다시 붙는다
  const home = net(), town = RE.create(7);
  await home.host({ me: () => ({ outfit: 0, job: 'guard' }), room: code => { seen.room = code; }, joined() {}, left: id => RE.part(town, id), lobby() {}, command() {}, lost() {} });
  [...peers.values()].pop().h.open();
  home.start();
  const enter = async key => {
    const g = net(), got = { worlds: 0, lost: '', again: 0 };
    await g.join(seen.room, 2, 'guard', { key, world: () => { got.worlds++; }, lobby() {}, again: () => { got.again++; }, lost: why => { got.lost = why; } });
    const peer = [...peers.values()].pop();
    peer.h.open();
    peer.dial();
    return { g, got, peer };
  };
  const pal = await enter('abcdef123456');
  home.share(town, 1);
  assert.deepStrictEqual([town.crew.length, pal.got.worlds], [1, 1]);
  now += 60000; // 휴대폰에서 다른 앱에 1분 다녀왔다
  home.share(town, 1);
  assert.strictEqual(town.crew.length, 1, '자고 일어난 첫 순간에는 내보내지 않는다');
  town.crew[0].inv.stone = 5;
  pal.peer.line.close();
  assert.deepStrictEqual([town.crew.length, pal.got.lost, pal.got.again], [0, '', 1], '바로 포기하지 않는다');
  pass(1500);
  pal.peer.dial();
  home.share(town, 1);
  assert.deepStrictEqual([town.crew.length, pal.got.worlds, pal.got.lost], [1, 2, ''], '같은 방에 다시 들어온다');
  assert.strictEqual(town.crew[0].inv.stone, 5, '가방도 그대로');
  const twin = await enter('abcdef123456'); // 새로고침해서 다시 들어옴: 옛 자리를 비운다
  home.share(town, 1);
  assert.deepStrictEqual([town.crew.length, twin.got.worlds, town.crew[0].inv.stone], [1, 1, 5]);
  home.stop();
  assert.ok(twin.got.lost && twin.got.again === 0, '방장이 방을 닫으면 바로 알린다');
  const back = net();
  await home.host({ me: () => ({ outfit: 0, job: 'guard' }), room: code => { seen.room = code; }, joined() {}, left: id => RE.part(town, id), lobby() {}, command() {}, lost() {} });
  [...peers.values()].pop().h.open();
  home.start();
  const lone = await enter('zzzzzz999999');
  home.share(town, 1);
  lone.peer.line.close();
  pass(200000); // 다시 붙으려 해도 답이 없다
  assert.ok(lone.got.lost && lone.g.role === null, '끝내 안 되면 알려 준다');
  home.stop();
  console.log('OK: 끊김 복구 검사 통과');

  // 이어진 뒤의 접속 오류 하나(친구 한 명의 webrtc 실패)로는 방도 친구도 끊지 않는다
  const calm = await open();
  calm.peer.h.open();
  calm.n.start();
  const mate = await friend(0, 'guard'), matePeer = [...peers.values()].pop();
  calm.n.share(RE.create(9), 1);
  calm.peer.h.error({ type: 'webrtc' });
  assert.deepStrictEqual([calm.n.role, calm.log.lost], ['host', []], '방장: 방을 닫지 않는다');
  matePeer.h.error({ type: 'webrtc' });
  assert.deepStrictEqual([mate.g.role, mate.got.lost], ['guest', ''], '손님: 이어져 있으면 넘긴다');
  calm.n.stop();
  console.log('OK: 접속 오류 검사 통과');

  // 대기실에서 방장이 잠깐 자리를 비워도(코드를 보내려 앱 전환) 내쫓기지 않고 다시 붙는다
  await home.host({ me: () => ({ outfit: 0, job: 'guard' }), room: code => { seen.room = code; }, joined() {}, left() {}, lobby() {}, command() {}, lost() {} });
  const shelf = [...peers.values()].pop();
  shelf.h.open();
  const early = await enter('wwwwww111111');
  home.share(town, 1);
  early.peer.line.close();
  assert.deepStrictEqual([early.got.lost, early.got.again], ['', 1], '대기실에서도 바로 포기하지 않는다');
  pass(1500);
  early.peer.dial();
  home.share(town, 1);
  assert.ok(early.g.lobby && !early.got.lost, '대기실로 돌아온다');

  // 중계: 죽은 기본 TURN 은 쓰지 않는다. 방장은 중계 서버와 끊긴 것을 알고, 돌아오면 바로 다시 잇는다
  const ice = JSON.stringify([shelf.opts?.config, early.peer.opts?.config]);
  assert.ok(ice.includes('stun:') && !ice.includes('turn.peerjs.com'), '중계 설정');
  let redo = 0;
  shelf.reconnect = () => { redo++; shelf.disconnected = false; };
  assert.strictEqual(home.online, true);
  shelf.disconnected = true;
  assert.strictEqual(home.online, false);
  home.wake();
  assert.deepStrictEqual([redo, home.online], [1, true]);
  home.stop();
  console.log('OK: 대기실 복구·중계 검사 통과');

  // 방 코드는 이 기기에 기억한다: 새로고침해도 이미 보낸 초대 링크가 그대로 통한다
  const shop = () => { const disk = new Map(); return { disk, getItem: k => disk.get(k) ?? null, setItem: (k, v) => disk.set(k, v) }; };
  const reopen = async store => {
    const n = net(undefined, store), log = { code: '', lost: '' };
    await n.host({ me: () => ({ outfit: 0, job: 'guard' }), room: c => { log.code = c; }, joined() {}, left() {}, lobby() {}, command() {}, lost: why => { log.lost = why; } });
    return { n, log };
  };
  const box = shop(), one = await reopen(box);
  made.h.open();
  one.n.stop();
  const two = await reopen(box);
  made.h.open();
  assert.strictEqual(two.log.code, one.log.code, '다시 열어도 같은 코드');
  two.n.stop();
  const soon = await reopen(box); // 새로고침 직후: 접속 서버가 옛 방을 잠깐 붙잡고 있다
  made.h.error({ type: 'unavailable-id' });
  pass(2000);
  made.h.open();
  assert.deepStrictEqual([soon.log.code, soon.log.lost], [one.log.code, ''], '잠깐 기다려 같은 코드로 연다');
  soon.n.stop();
  const busy = await reopen(box);
  for (let i = 0; i < 3; i++) { made.h.error({ type: 'unavailable-id' }); pass(2000); }
  made.h.open();
  assert.ok(busy.log.code && busy.log.code !== one.log.code, '끝내 안 풀리면 새 코드로 연다');
  assert.strictEqual(box.disk.get('shell-of-a-life-room'), one.log.code, '처음 코드는 그대로 기억한다');
  busy.n.stop();
  console.log('OK: 방 코드 유지 검사 통과');

  // 방장이 아직 방을 안 열었어도(휴대폰에서 링크를 보내는 중) 초대받은 친구는 기다렸다가 들어온다
  const held = shop();
  held.disk.set('shell-of-a-life-room', 'ABCDE');
  const visit = async () => {
    const g = net(), got = { waiting: 0, lost: '', lobby: null };
    await g.join('ABCDE', 0, 'guard', { lobby: i => { got.lobby = i; }, waiting: () => { got.waiting++; }, lost: why => { got.lost = why; } });
    const peer = made;
    peer.h.open();
    return { g, got, peer };
  };
  const wait = await visit();
  wait.peer.h.error({ type: 'peer-unavailable' });
  assert.deepStrictEqual([wait.got.lost, wait.got.waiting, wait.g.role], ['', 1, 'guest'], '바로 포기하지 않는다');
  pass(3000); // 다시 건다
  const owner = await reopen(held);
  made.h.open();
  wait.peer.dial();
  owner.n.share(RE.create(10), 1);
  assert.ok(wait.got.lobby && !wait.got.lost, '방장이 열면 들어온다');
  owner.n.stop();
  const alone = await visit();
  let n = 0;
  for (; n < 100 && !alone.got.lost; n++) { alone.peer.h.error({ type: 'peer-unavailable' }); pass(3000); }
  assert.ok(alone.got.lost.includes('방이 없습니다') && n > 30, `2분쯤 기다리고 알려 준다 (${n}번)`);
  console.log('OK: 초대 기다리기 검사 통과');
})().catch(e => { console.error(e); process.exit(1); });

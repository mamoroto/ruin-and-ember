'use strict';
// 규칙 자가 검사: node test.js
const assert = require('node:assert');
const RE = require('./js/game.js');
const { TILE, MAP, WATER } = RE;

const step = (s, sec) => { for (let i = 0; i < sec * 20 && !s.over; i++) { s.popups.length = 0; RE.update(s, 0.05); } };
const rich = s => { for (const k in s.inv) s.inv[k] = 99; s.tools.bag = 3; }; // 99개를 담으려면 큰 배낭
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
  assert.ok(RE.place(s, 'furnace', 63, 64));
  assert.ok(RE.craft(s, 'ingot'));
  assert.strictEqual(RE.craft(s, 'grilled'), false, '불 필요');
  assert.ok(RE.place(s, 'campfire', 64, 65));
  assert.ok(RE.craft(s, 'grilled'));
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
  RE.repair(s);
  step(s, 3);
  assert.strictEqual(s.cabin.stage, 2);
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
  assert.ok(s.known.bunker);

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

// 폭풍 난이도 (습격 없이 추위만)
{
  const storm = setup => {
    const s = RE.create(8);
    s.t = RE.STORM_AT - 0.01;
    setup(s);
    for (let i = 0; i < 95 * 20 && !s.over; i++) { s.raid = []; s.mobs = []; s.popups.length = 0; RE.update(s, 0.05); }
    return s;
  };
  const house = n => s => { s.cabin.stage = n; s.cabin.hp = RE.HOUSE_HP[n]; Object.assign(s.player, RE.doorOut(s, 'cabin')); };
  assert.strictEqual(storm(() => {}).over.win, false, '무방비는 사망');
  assert.ok(storm(house(3)).over.win, '3단계 집 곁');
  assert.strictEqual(storm(house(4)).over.ending, '강화 거점 생존');
  const bunker = storm(s => { s.bunker.open = true; Object.assign(s.player, RE.doorOut(s, 'bunker')); RE.enter(s, 'bunker'); });
  assert.strictEqual(bunker.over.ending, '폭풍 완벽 방어');

  // 승리 뒤 계속하기 → 8일째
  const s = storm(house(4));
  RE.keepGoing(s);
  assert.strictEqual(s.over, null);
  assert.strictEqual(RE.clock(s.t).day, 8);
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
  assert.strictEqual(s.fx.find(e => e.type === 'hit').blade, 1, '무기 따라 다른 타격음');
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
// ── 두 사람 ──
const pair = (seed = 3) => {
  const s = RE.create(seed);
  clearing(s);
  RE.join(s, 4);
  s.crateDay = 1; // 보급이 끼어들지 않게
  return s;
};
const run = (s, sec, move, mateMove) => { for (let i = 0; i < sec * 20 && !s.over; i++) { s.popups.length = 0; RE.update(s, 0.05, move, mateMove); } };

{ // 따로 움직이고, 재료와 도구는 함께 쓴다
  const s = pair();
  const x = s.player.x, mx = s.mate.player.x;
  run(s, 0.5, { x: 0, y: 0 }, { x: 1, y: 0 });
  assert.strictEqual(s.player.x, x);
  assert.ok(s.mate.player.x > mx + 20);
  s.fx.length = 0;
  rich(s);
  RE.command(s, 1, 'craft', 'axe1');
  assert.strictEqual(s.tools.axe, 1);
  assert.strictEqual(s.turn, 0);
  RE.command(s, 1, 'eat');
  assert.ok(s.fx.some(e => e.type === 'toast' && e.who === 1), '혼잣말은 한 사람 몫');
  assert.ok(s.fx.some(e => e.type === 'toast' && e.who === null), '공용 소식');
  // 친구가 보낸 이상한 값은 무시한다
  assert.strictEqual(RE.command(s, 1, 'constructor'), false);
  RE.command(s, 1, 'craft', '__proto__');
  RE.command(s, 1, 'research', 'toString');
  RE.command(s, 1, 'outfit', 99);
  assert.strictEqual(s.mate.outfit, 4);
  for (const bad of [{ kind: 'node', i: 'length' }, { kind: 'enter', where: 'x' }, { kind: 'bed', tx: 1, ty: 1 }, 7]) RE.command(s, 1, 'goal', NaN, 'a', bad);
  assert.strictEqual(s.mate.goal, null);
  RE.command(s, 1, 'dodge', { x: 1e9, y: 'q' });
  assert.ok(Math.abs(s.mate.dash.x) <= 1);
  run(s, 1);
}

{ // 쓰러지면 동료가 살린다
  const s = pair();
  s.mate.hp = 0;
  run(s, 0.1);
  assert.ok(s.mate.down > 44 && !s.over, '바로 끝나지 않는다');
  RE.command(s, 1, 'eat');
  RE.command(s, 0, 'act');
  assert.strictEqual(s.action.kind, 'revive');
  run(s, 3.2);
  assert.strictEqual(s.mate.down, 0);
  assert.ok(s.mate.hp >= 40);
  assert.strictEqual(s.stats.revives, 1);
}
{ // 둘 다 쓰러지거나 때를 놓치면 끝
  const s = pair();
  s.hp = 0;
  s.mate.hp = 0;
  run(s, 0.1);
  assert.strictEqual(s.over.win, false);
  const late = pair();
  late.mate.hp = 0;
  late.mate.player.x += 100;
  run(late, 46);
  assert.strictEqual(late.over.win, false);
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
    s.temp = s.mate.temp = 60;
    s.mate.player.x = s.player.x + apart;
    run(s, 2);
    return [s.temp, s.mate.temp];
  };
  const near = chill(10), far = chill(60);
  assert.ok(near[0] > far[0] + 3 && near[1] > far[1] + 3);
}

{ // 함께 베면 두 배 빠르고 덤
  const chop = together => {
    const s = pair();
    s.tools.axe = 1;
    const n = s.nodes.find(v => v.type === 'tree');
    Object.assign(n, { x: s.player.x + 14, y: s.player.y, gone: 0 });
    Object.assign(s.mate.player, { x: n.x - 14, y: n.y });
    if (!together) s.mate.player.x = s.player.x - 100;
    RE.command(s, 0, 'goal', n.x, n.y, RE.pack(s, { kind: 'node', ref: n }));
    if (together) RE.command(s, 1, 'goal', n.x, n.y, RE.pack(s, { kind: 'node', ref: n }));
    let sec = 0;
    while (!n.gone && sec < 9) { run(s, 0.05); sec += 0.05; }
    run(s, 0.5);
    assert.strictEqual(s.action, null);
    assert.strictEqual(s.mate.action, null);
    return [sec, s.inv.wood];
  };
  const [slow, few] = chop(false), [fast, many] = chop(true);
  assert.ok(fast < slow * 0.6, `${fast} / ${slow}`);
  assert.strictEqual(many, few + 1);
}

{ // 협공, 그리고 적은 가까운 사람을 노린다
  const s = pair();
  const wolf = { id: 1, type: 'wolf', x: s.player.x + 16, y: s.player.y, hp: 500, max: 500, cd: 99, stun: 99, kx: 0, ky: 0, walk: 0, flip: false, side: 1 };
  s.mobs.push(wolf);
  Object.assign(s.mate.player, { x: wolf.x + 16, y: wolf.y });
  RE.command(s, 0, 'act');
  const first = 500 - wolf.hp;
  RE.command(s, 1, 'act');
  assert.ok(500 - wolf.hp - first > first, '협공이 더 아프다');
  Object.assign(wolf, { x: s.mate.player.x + 40, y: s.mate.player.y, stun: 0, cd: 0 });
  const gap = () => Math.hypot(wolf.x - s.mate.player.x, wolf.y - s.mate.player.y), before = gap();
  run(s, 0.3);
  assert.ok(gap() < before);
}

{ // 보급은 둘이 열면 두 배
  const open = together => {
    const s = pair(5);
    s.crate = { x: s.player.x, y: s.player.y, fall: 0 };
    if (!together) s.mate.player.x += 200;
    RE.command(s, 0, 'act');
    return s.inv.iron;
  };
  assert.strictEqual(open(true), open(false) * 2);
}

{ // 오두막 한 단계는 둘이 올려도 값은 한 번
  const s = pair();
  rich(s);
  door(s, 'cabin');
  Object.assign(s.mate.player, s.player);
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
  assert.deepStrictEqual([guest.player.x, guest.outfit, guest.mate.outfit], [s.mate.player.x, 4, 0]);
  assert.strictEqual(guest.builds.length, s.builds.length);
  assert.strictEqual(guest.mobs.length, s.mobs.length);
  assert.strictEqual(guest.explored.join(''), s.explored.join(''));
  assert.ok(guest.nodes[0].gone && guest.inv.wood === s.inv.wood);
  const x = guest.player.x;
  RE.follow(guest, 0.05, { x: 1, y: 0 });
  assert.ok(guest.player.x > x, '내 걸음은 바로 보인다');
  RE.apply(guest, {});
  assert.strictEqual(guest.builds.length, s.builds.length);
}

{ // 누르고 있기: 문 앞에서는 들락거리지 않고, 동료는 살린다
  const s = pair(10);
  Object.assign(s.player, { x: s.mate.player.x - 16, y: s.mate.player.y });
  s.mate.hp = 0;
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
  s.tools.hammer = 1;
  clearing(s, MID, MID, 8);
  const walk = () => {
    at(s, MID - 4, MID);
    for (let i = 0; i < 20; i++) RE.update(s, 0.05, { x: 1, y: 0 });
    return s.player.x - ((MID - 4) * TILE + 8);
  };
  const plain = walk();
  for (let x = MID - 4; x <= MID + 4; x++) {
    at(s, x, MID + 1);
    assert.ok(RE.place(s, 'road', x, MID), '길 ' + x);
  }
  assert.ok(walk() > plain * 1.4);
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
  assert.strictEqual(RE.cap(s), 15);
  tools(s, 1);
  const [a, b] = s.nodes.filter(n => n.type === 'tree' && !n.gone);
  s.inv.wood = 14;
  Object.assign(s.player, { x: a.x, y: a.y + 14 });
  RE.interact(s, { kind: 'node', ref: a });
  step(s, 4);
  assert.strictEqual(s.inv.wood, 15, '한도까지만 담는다');
  Object.assign(s.player, { x: b.x, y: b.y + 14 });
  RE.interact(s, { kind: 'node', ref: b });
  assert.strictEqual(s.action, null, '가득 차면 캐지 않는다');
  assert.ok(!b.gone);
  Object.assign(s.inv, { grass: 9, rope: 2 });
  assert.ok(RE.craft(s, 'bag1'), '작업대 없이 천 가방');
  assert.strictEqual(RE.cap(s), 40);
  RE.interact(s, { kind: 'node', ref: b });
  assert.ok(s.action, '가방을 메면 다시 캔다');
  s.inv.stone = 99;
  s.tools.bag = 0;
  assert.ok(!RE.craft(s, 'axe1') && s.inv.stone === 99, '넘친 재료는 그대로');
  s.tools.bag = 0;
  Object.assign(s.inv, { grass: 4, bandage: 15 });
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
  assert.deepStrictEqual([guest.held, guest.wear, guest.mate.held, guest.mate.wear], ['', '', 'shovel', 'coat']);
  assert.ok(RE.command(s, 1, 'equip', 'hoe'));
  assert.deepStrictEqual([s.held, s.mate.held], ['shovel', 'hoe']);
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
  Object.assign(s.inv, { cooked: 0, grilled: 0, stew: 0, berry: 1, grape: 1, ember: 1 });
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
  clearing(s, 64, 64, 20);
  s.wildT = 0;
  step(s, 0.1);
  assert.ok(s.mobs.length === 1 && ['deer', 'boar'].includes(s.mobs[0].type), '낮에 사냥감이 나온다');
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
  s.used.axe = 5;
  s.arrows = [{ x: 1, y: 2, vx: 0, vy: 0, t: 1, dmg: 0, web: 0 }];
  s.mate.web = 2;
  const guest = RE.create(s.seed);
  RE.apply(guest, JSON.parse(JSON.stringify(RE.snapshot(s))));
  assert.deepStrictEqual([guest.drops, guest.used.axe, guest.arrows.length, guest.web], [s.drops, 5, 1, 2]);
  s.tools.axe = 1;
  assert.strictEqual(RE.command(s, 1, 'mend', 'nothing'), false);
}
console.log('OK: 생존·방어 검사 통과');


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
  const fake = { currentTime: 0, sampleRate: 8000, destination: {}, resume() {}, createGain: node, createOscillator: node, createBiquadFilter: node, createBufferSource: node, createDynamicsCompressor: node, createBuffer: (c, n, rate) => ({ duration: n / rate, getChannelData: () => new Float32Array(n) }) };
  const SFX = new Function('window', require('node:fs').readFileSync(`${__dirname}/js/audio.js`, 'utf8') + '; return SFX;')({ AudioContext: function () { return fake; } });
  SFX.unlock();
  for (const name of ['tree', 'oldtree', 'fell', 'mob', 'stab', 'slash', 'crit', 'die', 'hurt', 'bleed', 'drip', 'bandage', 'heal', 'rock', 'eat', 'shot', 'arrow', 'web', 'fuse', 'boom', 'snap']) {
    const before = started;
    SFX.play(name);
    assert.ok(started > before, `${name} 소리 없음`);
  }
  console.log('OK: 효과음 검사 통과');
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

  // 탈것: 가진 것만 타고, 전기 탈것은 배터리를 쓴다
  s = fresh();
  assert.strictEqual(RE.command(s, 0, 'ride', 'moto'), false);
  s.tools.moto = 1;
  s.power = 10;
  const go = () => { const x = s.player.x; for (let i = 0; i < 20; i++) RE.update(s, 0.05, { x: 1, y: 0 }); return s.player.x - x; };
  const walk = go();
  at(s, 64, 64);
  assert.ok(RE.command(s, 0, 'ride', 'moto') && s.ride === 'moto');
  assert.ok(go() > walk * 1.8 && s.power < 10, '빨라지고 배터리가 준다');
  at(s, 64, 64);
  s.power = 0;
  assert.ok(Math.abs(go() - walk) < 1, '배터리가 없으면 걷는 빠르기');
  s.tools.truck = 1;
  const bare = RE.cap(s);
  RE.command(s, 0, 'ride', 'truck');
  assert.strictEqual(RE.cap(s), bare + 100);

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

// 설명: 재료·도구·건물마다 하나씩 있다
{
  for (const k of [...Object.keys(RE.ITEMS), ...Object.keys(RE.TOOLS)]) assert.ok(RE.DESC[k], `설명 없음 ${k}`);
  for (const [k, b] of Object.entries(RE.BUILDS)) assert.ok(b.hint || RE.DESC[k], `설명 없음 ${k}`);
  for (const k in RE.DESC) assert.ok(!/["<>]/.test(RE.DESC[k]) && (RE.ITEMS[k] || RE.TOOLS[k] || RE.BUILDS[k]), `쓰이지 않는 설명 ${k}`);
  console.log('OK: 설명 검사 통과');
}
// 바닥 타일: 모서리 네 칸으로 번호를 고르고, 도트 팩의 JSON 번호와 맞는다
{
  const { autotile } = require('./js/pack.js');
  assert.deepStrictEqual(autotile(0, 0, 16, () => 1), [15, 8, 8]);
  assert.strictEqual(autotile(17, 17, 16, (i, j) => +(i === 1 && j === 1))[0], 8);
  assert.strictEqual(autotile(17, 17, 16, (i, j) => +(i === 0 && j === 0))[0], 1);
  const sheet = require('./assets/night-forest-16px/night-forest-16px/tiles/night_ground_autotile.json');
  for (const f of sheet.frames) assert.deepStrictEqual([f.index, f.row * sheet.sheet.cols + f.col], [f.mask, f.mask]);
  console.log('OK: 바닥 타일 검사 통과');
}
// 팩 그림: 팩에 없는 몬스터는 skin.js 가 CC0 시트에서 가져온다. 시트의 이름은 겹치지 않는다
{
  const atlas = require('./assets/cc0/atlas.json'), skin = require('fs').readFileSync('js/skin.js', 'utf8');
  const added = [...skin.matchAll(/mob\('(\w+)'/g)].map(m => m[1]);
  assert.deepStrictEqual(['wolf', 'bat', 'golem', 'boss', ...added].sort(), Object.keys(RE.MOBS).sort());
  assert.strictEqual(new Set(atlas.names).size, atlas.names.length);
  for (const n of added) assert.ok(atlas.names.includes(n), n);
  console.log('OK: 팩 그림 검사 통과');
}

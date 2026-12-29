'use strict';
// 게임 규칙 전부. DOM 접근 없음 → `node test.js` 로 검증.
// 화면·소리는 s.fx(일회성 효과)·s.popups(카드) 큐로만 알린다.
const RE = (() => {
  const TILE = 16, MAP = 128, SIZE = TILE * MAP, MID = MAP >> 1;
  const DAY = 180, NIGHT = 90, CYCLE = DAY + NIGHT, WIN_DAY = 7;
  const STORM_AT = CYCLE * (WIN_DAY - 1) + DAY, END = CYCLE * WIN_DAY;
  const WATER = 1, FORD = 2;
  const DODGE = { time: 0.2, safe: 0.42, cool: 1.2, speed: 240 };
  const COMBO_WINDOW = 1.6, DROP_AT = 45, DROP_FALL = 4;
  const REVIVE = 3, DOWN = 45, HUDDLE = 28, HELP = 32;
  const ROAD = 1.5, CHAT_MAX = 80; // 길 위에서 빨라지는 배수

  // 땅: pace = 걷는 빠르기, wild = 처음 흩어진 자원(칸당 확률), fresh = 개척하면 새로 생기는 자원(개수)
  const MEADOW = 0, FOREST = 1, ROCKY = 2, SWAMP = 3, SAND = 4, SNOW = 6, VOLCANO = 8;
  const YARD = 48;
  const OLD_LANDS = 5; // 지도 1판(올려둔 버전의 저장)은 앞의 다섯 땅만 쓴다. 앞 다섯의 wild 를 바꾸면 옛 저장이 어긋난다
  const BIOMES = [
    { name: '초원', pace: 1, wild: { tree: 0.022, rock: 0.008, bush: 0.03, branch: 0.012, pebble: 0.01 }, fresh: { tree: 8, bush: 8, branch: 4 } },
    { name: '숲', pace: 1, wild: { tree: 0.12, oldtree: 0.015, bush: 0.015, branch: 0.022 }, fresh: { tree: 18, oldtree: 5, branch: 4 } },
    { name: '바위산', pace: 1, wild: { rock: 0.085, ore: 0.022, pebble: 0.025, tree: 0.006 }, fresh: { rock: 14, ore: 8, pebble: 4 } },
    { name: '늪', pace: 0.7, wild: { reed: 0.08, bush: 0.02, tree: 0.025, branch: 0.01 }, fresh: { reed: 16, bush: 6, ore: 3 } },
    { name: '모래땅', pace: 0.85, wild: { rock: 0.012, ore: 0.006, pebble: 0.012, branch: 0.006, debris: 0.005 }, fresh: { debris: 5, ore: 6, rock: 5 } },
    { name: '고원', pace: 1, wild: { rock: 0.04, pebble: 0.02, bush: 0.012, tree: 0.012, ore: 0.006 }, fresh: { rock: 10, tree: 8, ore: 4, pebble: 4 } },
    { name: '설원', hazard: '춥다', warn: '설원이다. 체온이 떨어진다. 모닥불·방한복·불꽃열매로 버티자', pace: 0.85, wild: { tree: 0.045, rock: 0.015, branch: 0.012, pebble: 0.008 }, fresh: { tree: 12, branch: 6, ore: 4 } },
    { name: '폭풍골', pace: 0.9, wild: { rock: 0.035, ore: 0.016, tree: 0.02, reed: 0.012 }, fresh: { ore: 10, rock: 8, tree: 6 } },
    { name: '화산', hazard: '뜨겁다', warn: '화산 땅이다. 머무는 동안 조금씩 다친다', pace: 0.9, wild: { rock: 0.05, ore: 0.03, debris: 0.006, pebble: 0.012 }, fresh: { ore: 12, rock: 8, debris: 3 } },
  ];

  // ── 자료 ──────────────────────────────────────────────
  const ITEMS = {
    wood: '목재', stone: '돌', grass: '풀', iron: '철 조각', berry: '산딸기', grape: '머루', ember: '불꽃열매', fish: '생선',
    hide: '가죽', hardwood: '단단한 목재', rope: '밧줄', ingot: '철괴', steel: '강철괴',
    page: '설계도 조각', cooked: '열매구이', grilled: '생선구이', stew: '생선 스튜', bandage: '붕대',
    dirt: '흙', arrow: '화살',
    wire: '전선', board: '회로 기판', cell: '배터리 셀', tire: '폐타이어', // 잔해·보급에서 줍는 것
    motor: '모터', battery: '배터리 팩', chain: '톱 체인', bar: '안내판', frame: '강철 프레임', circuit: '제어 회로', // 만드는 부품
  };
  // 마우스를 올리면 보이는 설명 (재료·도구·옷·탈것·건물)
  const DESC = {
    wood: '도구와 건설의 기본 재료. 나무를 베거나 나뭇가지를 줍는다',
    stone: '도구·담·화로 재료. 바위를 캐거나 조약돌을 줍는다',
    grass: '밧줄과 붕대를 만든다. 갈대를 베면 나온다',
    iron: '화로에서 철괴가 된다. 철광·망자·낚시에서 얻는다',
    berry: '먹으면 허기를 채운다. 셋을 구우면 더 든든하다',
    grape: '먹으면 목을 축인다',
    ember: '먹으면 몸이 따뜻해진다. 추울 때 먼저 먹는다',
    fish: '낚싯대로 잡는다. 불에 구워야 먹는다',
    hide: '가방·방한복·갑옷 재료. 사슴·멧돼지·늑대를 잡으면 나온다',
    hardwood: '강철 도구와 집 확장에 쓴다. 고목을 철도끼 이상으로 베면 나온다',
    rope: '풀을 꼬아 만든다. 도구·다리·옷·활에 쓴다',
    ingot: '철 도구의 재료. 화로에서 만든다',
    steel: '강철 도구와 굴착기의 재료. 화로에서 만든다',
    page: '강철 도구·굴착기 연구에 필요하다. 보급 상자·사건·낚시, 폐허의 군주에게서 얻는다',
    cooked: '허기 30 · 체력 8 · 체온 8을 채운다',
    grilled: '허기 42 · 체력 16 · 체온 10을 채운다',
    stew: '허기 70 · 체력 35 · 체온 30 · 수분 30. 가장 든든한 한 끼',
    bandage: '피가 날 때 F로 감는다. 출혈을 멈추고 체력 6 회복',
    dirt: '삽으로 바위산 땅을 파면 나온다. 물을 메울 때 쓴다',
    arrow: '활로 쏘는 화살. 한 번에 5개를 만든다',
    wire: '모터·배터리 같은 부품에 들어간다. 잔해에서 줍거나 철 조각으로 만든다',
    board: '제어 회로·태양광 재료. 잔해와 보급 상자에서 나온다',
    cell: '배터리 팩 재료. 잔해와 보급 상자에서 나온다',
    tire: '오토바이·트럭 바퀴. 잔해와 보급 상자에서 나온다',
    motor: '전동 장비·탈것·발전기·로봇의 심장',
    battery: '만들면 배터리가 40 찬다. 전동 장비와 탈것의 재료',
    chain: '전기톱 날. 톱이 닳으면 이것만 갈아 끼운다',
    bar: '톱 체인이 감겨 도는 판. 전기톱 재료',
    frame: '오토바이·트럭·로봇의 뼈대',
    circuit: '트럭과 채집 로봇의 두뇌',
    axe: '나무를 벤다. 싸울 때도 쓴다. 철도끼부터 고목을 벨 수 있다',
    pick: '바위와 철광을 캔다',
    sword: '싸움용. 공격력 돌창 3 · 철검 5 · 강철검 8',
    bow: '손에 들고 E로 멀리서 쏜다. 화살이 든다. 공격력 나무 활 4 · 강화 활 9(더 멀리 간다)',
    hammer: '건설과 수리에 필요하다',
    rod: '물가에서 낚시한다. 철 낚싯대는 입질이 빠르고 더 많이 낚는다',
    hoe: '빈 땅을 갈아 비옥한 땅으로 만든다',
    shovel: '땅을 파고 물을 메운다. 굴착기는 타고 다니며 더 빨리 파고 흙을 4배 얻는다',
    bag: '재료를 가지마다 더 담는다. 천 40 · 가죽 80 · 큰 배낭 150',
    coat: '추위를 절반으로 줄인다. 밤·폭풍·설원에 좋다. 8밤 입으면 닳는다',
    armor: '받는 피해가 35% 줄고 피가 덜 난다. 30번 맞으면 닳는다',
    raincoat: '비에 젖지 않고 폭풍의 추위 25%, 피해 40%를 막는다. 8밤 입으면 닳는다',
    overalls: '캐기·거두기·땅 파기·수리가 35% 빨라진다. 추위나 적은 못 막는다. 60번 일하면 닳는다',
    saw: '도끼 대신 저절로 쓴다. 3.5배 빠르고 더 많이 얻는다. 배터리가 든다',
    drill: '곡괭이 대신 저절로 쓴다. 3.5배 빠르고 더 많이 얻는다. 배터리가 든다',
    bike: '1.5배 빠르다. 배터리가 필요 없다',
    moto: '2.3배 빠르다. 달리면 배터리가 든다',
    truck: '1.9배 빠르고 타는 동안 재료 한도 +100. 달리면 배터리가 든다',
    campfire: '몸을 녹이고 요리한다. 장작이 다 타면 꺼진다',
    fence: '적을 막는 값싼 울타리',
    gate: '나는 지나가고 적은 막는 문',
    torch: '둘레의 안개를 걷어 낸다',
    bench: '도구를 만들고, 제작법을 연구하고, 수리한다',
    bridge: '물 위를 건널 수 있게 한다',
    furnace: '철괴와 강철괴를 만든다',
    wall: '튼튼한 담. 화살도 막는다',
    spikes: '밟은 적이 계속 다친다. 나는 적에게는 안 통한다',
    tower: '가까운 적에게 저절로 화살을 쏜다',
    bed: '밤에 누우면 아침까지 넘어간다',
    table: '방을 꾸미는 탁자',
    chair: '방을 꾸미는 의자',
    rug: '바닥에 까는 러그',
    lamp: '방에 놓는 등불',
    plant: '방을 꾸미는 화분',
    chest: '방을 꾸미는 장식. 물건을 보관하지는 않는다',
    stove: '실내에서 요리하고 몸을 녹인다',
    shelf: '방을 꾸미는 책장',
    tank: '방을 꾸미는 어항',
    trophy: '방을 꾸미는 늑대 장식',
  };
  const SALVAGE = ['wire', 'board', 'cell', 'tire'];
  // 전동 장비: 손 도구를 대신해 훨씬 빨리 일한다. use = 한 번에 드는 배터리, swaps = 대신하는 손 도구
  const POWERED = { saw: { use: 3, swaps: 'axe' }, drill: { use: 3, swaps: 'pick' } };
  const POWER_MAX = 200, PACK = 40; // 배터리 한도, 새 배터리 팩에 들어 있는 양
  // 탈것: speed = 빠르기 배수, drain = 달릴 때 초당 배터리, carry = 타는 동안 늘어나는 한도
  const RIDES = { bike: { speed: 1.5, drain: 0 }, moto: { speed: 2.3, drain: 0.7 }, truck: { speed: 1.9, drain: 1, carry: 100 } };
  const BOT = { range: 150, speed: 46, drain: 0.5 };
  const BOT_JOBS = ['tree', 'oldtree', 'rock', 'ore', 'bush', 'branch', 'pebble', 'reed'];
  const FUEL = { campfire: { wood: 2, add: 150, max: 400, low: 60 }, generator: { wood: 3, add: 90, max: 300, low: 30 } };
  const TOOLS = {
    axe: ['', '돌도끼', '철도끼', '강철도끼'],
    pick: ['', '돌곡괭이', '철곡괭이', '강철곡괭이'],
    sword: ['', '돌창', '철검', '강철검'],
    bow: ['', '나무 활', '강화 활'],
    hammer: ['', '망치'],
    rod: ['', '낚싯대', '철 낚싯대'],
    hoe: ['', '괭이'],
    shovel: ['', '삽', '굴착기'],
    bag: ['', '천 가방', '가죽 배낭', '큰 배낭'],
    coat: ['', '방한복'],
    armor: ['', '가죽 갑옷'],
    raincoat: ['', '우비'],
    overalls: ['', '작업복'],
    saw: ['', '전기톱'], drill: ['', '전동 착암기'],
    bike: ['', '자전거'], moto: ['', '오토바이'], truck: ['', '사륜 트럭'],
  };
  const HAND = ['axe', 'pick', 'sword', 'bow', 'hammer', 'rod', 'hoe', 'shovel', 'saw', 'drill']; // 손에 들 수 있는 것
  const CLOTHES = ['coat', 'armor', 'raincoat', 'overalls'];
  // 활: 들고 있으면 멀리서 쏜다. every = 다음 화살까지 걸리는 초
  const BOW = [null, { dmg: 4, range: 120, every: 0.75 }, { dmg: 9, range: 150, every: 0.6 }];
  const CAPS = [15, 40, 80, 150]; // 가방 단계마다 재료 한 가지를 담는 한도
  const FILL = { [WATER]: 5, [FORD]: 3 }; // 물 한 칸을 메우는 흙
  const CURE = 120; // 메운 땅이 비옥해지기까지 걸리는 초
  const SOD = 180; // 간 땅이 잔디밭이 되기까지 걸리는 초
  // 열매 3종. 제작·건설에 드는 '열매'는 아무 종류나 되고, 먹으면 효과가 다르다
  const BERRIES = ['berry', 'grape', 'ember'];
  const BERRY_FOOD = { berry: { food: 10, water: 4, temp: 0, note: '' }, grape: { food: 5, water: 18, temp: 0, note: ' · 목을 축였다' }, ember: { food: 5, water: 0, temp: 15, note: ' · 몸이 따뜻해진다' } };
  // 덤불·잔해가 선 자리로 종류가 정해진다 (저장에 따로 적지 않아도 늘 같다)
  const spotHash = n => (Math.imul(n.x >> 4, 73856093) ^ Math.imul(n.y >> 4, 19349663)) >>> 0;
  const berryOf = n => BERRIES[spotHash(n) % 3];
  const salvageOf = n => ({ wire: 1, ...[{ cell: 2 }, { board: 1, cell: 1 }, { tire: 2 }, { cell: 1, tire: 1 }][spotHash(n) % 4] });
  const WILD_MAX = 4; // 한꺼번에 돌아다니는 사냥감
  // 내구도: 단계별로 쓸 수 있는 횟수. 다 닳으면 못 쓰고, 수리하면 다시 쓴다 (사라지지 않는다)
  const LIFE = {
    axe: [60, 140, 300], pick: [60, 140, 300], sword: [80, 180, 360], bow: [80, 200], hammer: [150], rod: [40, 90], hoe: [30], shovel: [40, 150],
    armor: [30], coat: [8], raincoat: [8], overalls: [60], // 방한복·우비는 입고 넘긴 밤 수
    saw: [250], drill: [250],
  };
  // study = 작업대 연구 비용 (없으면 처음부터 아는 제작법), pages = 필요한 설계도 조각
  const RECIPES = {
    axe1: { tool: ['axe', 1], cost: { wood: 3, stone: 3 } },
    pick1: { tool: ['pick', 1], cost: { wood: 3, stone: 3 } },
    hammer: { tool: ['hammer', 1], cost: { wood: 4, stone: 2 } },
    sword1: { tool: ['sword', 1], cost: { wood: 4, stone: 2, rope: 1 }, station: 'bench', study: { wood: 4, stone: 2 } },
    bow1: { tool: ['bow', 1], cost: { wood: 4, rope: 2 }, station: 'bench' },
    bow2: { tool: ['bow', 2], cost: { hardwood: 3, ingot: 2, rope: 2 }, station: 'bench', study: { ingot: 1, rope: 2 } },
    arrow: { name: '화살 5개', cat: 'mat', cost: { wood: 1, stone: 1 }, give: 'arrow', n: 5 },
    rod1: { tool: ['rod', 1], cost: { wood: 3, rope: 2 }, station: 'bench', study: { wood: 3, grass: 4 } },
    hoe: { tool: ['hoe', 1], cost: { wood: 4, stone: 3, rope: 1 }, station: 'bench' },
    shovel1: { tool: ['shovel', 1], cost: { wood: 4, stone: 4 }, station: 'bench' },
    axe2: { tool: ['axe', 2], cost: { ingot: 3, wood: 3, rope: 1 }, station: 'bench', study: { ingot: 1, wood: 4 } },
    pick2: { tool: ['pick', 2], cost: { ingot: 3, wood: 3, rope: 1 }, station: 'bench', study: { ingot: 1, wood: 4 } },
    sword2: { tool: ['sword', 2], cost: { ingot: 3, hide: 1, wood: 2 }, station: 'bench', study: { ingot: 2 } },
    rod2: { tool: ['rod', 2], cost: { ingot: 2, rope: 2, wood: 2 }, station: 'bench', study: { ingot: 1, rope: 2 } },
    axe3: { tool: ['axe', 3], cost: { steel: 2, hardwood: 3 }, station: 'bench', study: { steel: 1 }, pages: 3 },
    pick3: { tool: ['pick', 3], cost: { steel: 2, hardwood: 3 }, station: 'bench', study: { steel: 1 }, pages: 3 },
    sword3: { tool: ['sword', 3], cost: { steel: 3, hardwood: 2, hide: 2 }, station: 'bench', study: { steel: 1 }, pages: 3 },
    rope: { name: '밧줄', cat: 'mat', cost: { grass: 3 }, give: 'rope' },
    bandage: { name: '붕대', cat: 'mat', cost: { grass: 4 }, give: 'bandage' },
    ingot: { name: '철괴', cat: 'mat', cost: { iron: 2, wood: 1 }, give: 'ingot', station: 'furnace' },
    steel: { name: '강철괴', cat: 'mat', cost: { ingot: 2, hardwood: 1 }, give: 'steel', station: 'furnace', study: { ingot: 3 } },
    shovel2: { tool: ['shovel', 2], cost: { steel: 2, ingot: 4, hardwood: 4, rope: 3 }, station: 'bench', study: { steel: 1 }, pages: 2 },
    bag1: { tool: ['bag', 1], cost: { grass: 9, rope: 2 } },
    bag2: { tool: ['bag', 2], cost: { hide: 4, rope: 3, wood: 4 }, station: 'bench', study: { hide: 2 } },
    bag3: { tool: ['bag', 3], cost: { hide: 8, ingot: 3, rope: 5 }, station: 'bench', study: { ingot: 1, hide: 3 } },
    coat: { tool: ['coat', 1], cost: { hide: 4, grass: 6, rope: 2 }, station: 'bench' },
    armor: { tool: ['armor', 1], cost: { hide: 6, ingot: 2, rope: 2 }, station: 'bench', study: { hide: 2, ingot: 1 } },
    raincoat: { tool: ['raincoat', 1], cost: { grass: 12, rope: 3 }, station: 'bench' },
    overalls: { tool: ['overalls', 1], cost: { grass: 8, rope: 2, wood: 2 }, station: 'bench' },
    wire: { name: '전선', cat: 'part', cost: { iron: 1 }, give: 'wire', station: 'bench' },
    motor: { name: '모터', cat: 'part', cost: { wire: 3, ingot: 2 }, give: 'motor', station: 'bench', study: { ingot: 1, wire: 2 } },
    battery: { name: '배터리 팩', cat: 'part', cost: { cell: 3, wire: 1, iron: 1 }, give: 'battery', station: 'bench', study: { cell: 1, wire: 1 } },
    circuit: { name: '제어 회로', cat: 'part', cost: { board: 1, wire: 2 }, give: 'circuit', station: 'bench', study: { board: 1 } },
    chain: { name: '톱 체인', cat: 'part', cost: { steel: 1, iron: 2 }, give: 'chain', station: 'furnace', study: { steel: 1 } },
    bar: { name: '안내판', cat: 'part', cost: { steel: 1, ingot: 1 }, give: 'bar', station: 'furnace', study: { ingot: 1 } },
    frame: { name: '강철 프레임', cat: 'part', cost: { steel: 2, ingot: 2 }, give: 'frame', station: 'furnace', study: { ingot: 2 } },
    saw: { tool: ['saw', 1], cost: { motor: 1, battery: 1, chain: 1, bar: 1, wire: 1, hardwood: 2 }, mend: { chain: 1 }, station: 'bench', study: { chain: 1 } },
    drill: { tool: ['drill', 1], cost: { motor: 1, battery: 1, steel: 2, ingot: 2 }, mend: { steel: 1 }, station: 'bench', study: { motor: 1 } },
    bike: { tool: ['bike', 1], cost: { iron: 6, wood: 4, rope: 2, hide: 1 }, station: 'bench' },
    moto: { tool: ['moto', 1], cost: { frame: 1, motor: 1, battery: 1, tire: 2, wire: 2, hide: 1 }, station: 'bench', study: { motor: 1 } },
    truck: { tool: ['truck', 1], cost: { frame: 2, motor: 2, battery: 2, tire: 4, circuit: 1, hardwood: 4 }, station: 'bench', study: { frame: 1, circuit: 1 } },
    cooked: { name: '열매구이', cat: 'food', cost: { berry: 3 }, give: 'cooked', station: 'fire' },
    grilled: { name: '생선구이', cat: 'food', cost: { fish: 1 }, give: 'grilled', station: 'fire' },
    stew: { name: '생선 스튜', cat: 'food', cost: { fish: 1, berry: 2, grass: 1 }, give: 'stew', station: 'fire', study: { fish: 3 } },
  };
  for (const r of Object.values(RECIPES)) if (r.tool) Object.assign(r, { name: TOOLS[r.tool[0]][r.tool[1]], cat: r.tool[0] === 'bag' || CLOTHES.includes(r.tool[0]) ? 'wear' : RIDES[r.tool[0]] ? 'ride' : 'tool' });

  // out = 야외, in = 실내, cozy = 아늑함, floor = 바닥에 깔려 겹칠 수 있음
  const BUILDS = {
    campfire: { name: '모닥불', cost: { wood: 4, stone: 2, grass: 2 }, hp: 40, out: true, solid: true },
    fence: { name: '나무 울타리', cost: { wood: 2 }, hp: 60, out: true, solid: true },
    gate: { name: '울타리 문', cost: { wood: 4, rope: 1 }, hp: 80, out: true, solid: true },
    torch: { name: '횃불', cost: { wood: 1, grass: 2 }, hp: 20, out: true },
    bench: { name: '작업대', cost: { wood: 8, stone: 2 }, hp: 80, out: true, in: true, solid: true, cozy: 1 },
    // land = 개척한 땅에만, every = 거둘 것이 생기는 초, likes = 더 빨리 자라는 땅
    road: { name: '길', cost: { stone: 1 }, hp: 1, out: true, flat: true, drag: true, hint: '밟으면 빨리 걷는다. 끌어서 이어 깐다' },
    flag: { name: '개척 깃발', cost: { wood: 10, stone: 4 }, hp: 1, out: true, hint: '새 땅에 꽂으면 자원이 새로 생긴다' },
    sapling: { name: '묘목', cost: { wood: 1, berry: 2 }, hp: 1, out: true, land: true, every: 150, into: 'tree', likes: FOREST, hint: '개척한 땅에서 나무로 자란다' },
    farm: { name: '밭', cost: { wood: 4, grass: 4 }, hp: 1, out: true, land: true, every: 90, max: 1, likes: MEADOW, verb: '거두기', time: 1, get: () => ({ berry: 1, grape: 1, ember: 1, grass: 2 }), hint: '열매 3종과 풀이 자란다' },
    quarry: { name: '채석장', cost: { wood: 12, stone: 8 }, hp: 120, out: true, solid: true, land: true, every: 30, max: 8, verb: '돌 나르기', time: 1.5, get: n => ({ stone: n, ...(n >= 4 ? { iron: n >> 2 } : {}) }), hint: '바위산에서 돌과 철이 쌓인다' },
    bridge: { name: '다리', cost: { wood: 4, rope: 1 }, hp: 90, out: true, water: true },
    furnace: { name: '화로', cost: { stone: 12, wood: 4 }, hp: 120, out: true, in: true, solid: true, study: { stone: 6 } },
    wall: { name: '돌담', cost: { stone: 4, wood: 1 }, hp: 180, out: true, solid: true, study: { stone: 8 } },
    spikes: { name: '가시 덫', cost: { wood: 3, iron: 1 }, hp: 30, out: true, study: { wood: 6, iron: 2 } },
    tower: { name: '감시탑', cost: { wood: 10, stone: 6, ingot: 2, rope: 3 }, hp: 140, out: true, solid: true, gun: { range: 92, dmg: 3, every: 1.1, high: 24, z: 96 }, study: { ingot: 2, hardwood: 2 } },
    ballista: { name: '쇠뇌', cost: { wood: 12, iron: 6, rope: 4 }, hp: 100, out: true, solid: true, gun: { range: 150, dmg: 14, every: 2.8, high: 8, z: 34, big: 1 }, study: { ingot: 2, rope: 3 }, hint: '느리지만 세게, 멀리 쏜다' },
    firepot: { name: '화염 항아리', cost: { stone: 4, wood: 3, grass: 4 }, hp: 30, out: true, study: { stone: 6, grass: 6 }, hint: '적이 밟으면 둘레를 한꺼번에 태운다' },
    solar: { name: '태양광 충전대', cost: { board: 2, wire: 3, ingot: 2, wood: 4 }, hp: 60, out: true, solid: true, study: { board: 1 }, hint: '맑은 낮에 배터리를 채운다' },
    generator: { name: '발전기', cost: { motor: 1, ingot: 3, stone: 8, wire: 2 }, hp: 120, out: true, solid: true, study: { motor: 1 }, hint: '장작을 넣으면 밤에도 채운다' },
    robot: { name: 'AI 채집 로봇', cost: { circuit: 2, motor: 2, battery: 1, frame: 1, wire: 3 }, hp: 80, out: true, bot: true, study: { circuit: 1 }, hint: '배터리로 둘레의 재료를 캐 온다' },
    bed: { name: '침대', cost: { wood: 6, grass: 6 }, in: true, solid: true, cozy: 3 },
    table: { name: '탁자', cost: { wood: 4 }, in: true, solid: true, cozy: 1 },
    chair: { name: '의자', cost: { wood: 2 }, in: true, solid: true, cozy: 1 },
    rug: { name: '러그', cost: { grass: 6, rope: 1 }, in: true, floor: true, cozy: 2 },
    lamp: { name: '등불', cost: { iron: 1, wood: 1 }, in: true, solid: true, cozy: 1 },
    plant: { name: '화분', cost: { stone: 2, grass: 2, berry: 1 }, in: true, solid: true, cozy: 2 },
    chest: { name: '보물 상자', cost: { wood: 6, iron: 1 }, in: true, solid: true, cozy: 1 },
    stove: { name: '난로', cost: { stone: 8, iron: 2 }, in: true, solid: true, cozy: 3, study: { stone: 4 } },
    shelf: { name: '책장', cost: { wood: 8 }, in: true, solid: true, cozy: 2, study: { wood: 6 } },
    tank: { name: '어항', cost: { stone: 3, fish: 2 }, in: true, solid: true, cozy: 4, study: { fish: 4 } },
    trophy: { name: '늑대 장식', cost: { hide: 3, wood: 2 }, in: true, solid: true, cozy: 4, study: { hide: 2 } },
  };
  const NODES = {
    // back -1 = 캐면 끝. 가지·조약돌만 천천히 다시 난다 (빈손으로 막히지 않게)
    tree: { tool: 'axe', tier: 1, time: 2.6, back: -1, solid: true, label: '벌목' },
    oldtree: { tool: 'axe', tier: 2, time: 4, back: -1, solid: true, label: '고목 베기' },
    rock: { tool: 'pick', tier: 1, time: 2.6, back: -1, solid: true, label: '채석' },
    ore: { tool: 'pick', tier: 1, time: 3, back: -1, solid: true, label: '철광 캐기' },
    bush: { time: 1, back: -1, label: '열매 따기' },
    branch: { time: 0.5, back: 150, label: '나뭇가지 줍기' },
    pebble: { time: 0.5, back: 150, label: '조약돌 줍기' },
    reed: { time: 0.8, back: -1, label: '갈대 베기' },
    debris: { time: 1.2, back: -1, label: '잔해 뒤지기' },
  };
  const MOBS = {
    wolf: { name: '늑대', hp: 6, speed: 42, dmg: 8, bite: 6, r: 6, drop: { hide: 2 } },
    ghoul: { name: '망자', hp: 10, speed: 23, dmg: 9, bite: 10, r: 5, drop: { iron: 1 } },
    golem: { name: '돌거인', hp: 34, speed: 15, dmg: 16, bite: 24, r: 9, drop: { stone: 5, iron: 3 } },
    boss: { name: '폐허의 군주', hp: 150, speed: 13, dmg: 22, bite: 36, r: 12, drop: { page: 3, steel: 2, board: 2 } },
    bat: { name: '박쥐', hp: 3, speed: 46, dmg: 4, bite: 3, r: 4, drop: {}, fly: true, tip: '담과 울타리를 날아서 넘는다' },
    archer: { name: '해골 궁수', hp: 8, speed: 22, dmg: 5, bite: 6, r: 5, drop: { iron: 1, wire: 1 }, shoot: { range: 110, every: 3.2, speed: 120 }, tip: '멀리서 활을 쏜다. 돌담이 화살을 막는다' },
    bomber: { name: '폭발 벌레', hp: 5, speed: 30, dmg: 14, bite: 45, r: 5, drop: { iron: 1, cell: 1 }, boom: { fuse: 0.9, range: 30 }, tip: '건물에 붙어 터진다. 붙기 전에 잡자' },
    spider: { name: '늪 거미', hp: 9, speed: 30, dmg: 5, bite: 5, r: 6, drop: { rope: 1 }, shoot: { range: 74, every: 4.5, speed: 90, web: 3, dmg: 1 }, tip: '거미줄에 맞으면 느려진다' },
    // wild = 낮에 돌아다니는 사냥감. 밤에는 숨는다
    deer: { name: '사슴', hp: 6, speed: 46, dmg: 0, r: 6, drop: { hide: 2 }, wild: true },
    boar: { name: '멧돼지', hp: 14, speed: 40, dmg: 10, r: 7, drop: { hide: 3 }, wild: true },
  };
  // 날짜별 습격
  // 난이도. harm 적의 공격력 · tough 적의 체력 · raid 습격 수 · need 허기·갈증 · regrow 가지·조약돌이 다시 나는 시간 배수 · scrap 아침마다 생기는 잔해
  const LEVELS = [
    { name: '쉬움', harm: 0.6, tough: 0.75, raid: 0.7, need: 0.7, regrow: 2, scrap: 6 },
    { name: '보통', harm: 1, tough: 1, raid: 1, need: 1, regrow: 3, scrap: 4 },
    { name: '어려움', harm: 1.4, tough: 1.3, raid: 1.35, need: 1.3, regrow: 4, scrap: 3 },
  ];
  const diffOf = s => LEVELS[s.diff] || LEVELS[1];
  const regrowTime = (s, d) => (d.back < 0 ? -1 : d.back * diffOf(s).regrow);
  const RAIDS = [
    { wolf: 1 },
    { wolf: 1, ghoul: 1, bat: 2 },
    { wolf: 2, ghoul: 2, archer: 1 },
    { wolf: 2, ghoul: 2, golem: 1, spider: 2 },
    { wolf: 2, ghoul: 2, golem: 1, bat: 3, bomber: 2 },
    { wolf: 2, ghoul: 3, golem: 2, archer: 2, spider: 2, bomber: 1 },
    { wolf: 3, ghoul: 3, golem: 2, bat: 4, archer: 2, bomber: 2, spider: 1, boss: 1 },
  ];
  const CABIN = [
    { name: '임시 지붕', cost: { wood: 15, grass: 10 }, perk: '잠자기·꾸미기' },
    { name: '벽·문 복구', cost: { wood: 24, stone: 18, rope: 3 }, perk: '빗물통' },
    { name: '강화 거점', cost: { wood: 20, stone: 24, ingot: 4 }, perk: '벽난로·텃밭' },
  ];
  const STAGE_NAME = ['', '망가짐', ...CABIN.map(c => c.name)];
  const HOUSE_HP = [0, 0, 160, 300, 520];
  const SHELTER = [1, 1, 0.65, 0.35, 0.1];
  // 집 안에 있어도 지붕이 허술하면 비와 폭풍이 샌다 (단계별 비율). 벙커는 새지 않는다
  const LEAK = [1, 1, 0.5, 0.15, 0];
  const BUNKER_COST = { iron: 6, ingot: 4, wood: 16 };
  const ROOMS = { cabin: [[8, 6], [11, 8], [14, 10]], bunker: [[7, 5], [10, 7], [13, 9]] };
  const EXPAND = {
    cabin: [{ wood: 30, stone: 15 }, { hardwood: 10, stone: 30, ingot: 4 }],
    bunker: [{ stone: 30, iron: 8 }, { stone: 40, ingot: 6, steel: 1 }],
  };
  const STATION_NAME = { bench: '작업대', furnace: '화로', fire: '모닥불' };

  // ── 도우미 ────────────────────────────────────────────
  const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const rectDist = (p, r) => Math.hypot(Math.max(r.x - p.x, 0, p.x - r.x - r.w), Math.max(r.y - p.y, 0, p.y - r.y - r.h));
  const center = r => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
  const key = (tx, ty) => ty * MAP + tx;
  const tileKey = p => key((p.x / TILE) | 0, (p.y / TILE) | 0);
  const cell = (tx, ty) => ({ x: tx * TILE + 8, y: ty * TILE + 8 });
  // 0/1 지도는 이어진 길이로 줄여 저장·전송한다
  const packBits = list => {
    let out = '', v = 0, n = 0;
    for (const x of list) { if (x === v) n++; else { out += `${n.toString(36)}.`; v = x; n = 1; } }
    return out + n.toString(36);
  };
  const unpackBits = text => {
    const list = new Uint8Array(MAP * MAP);
    let i = 0, v = 0;
    for (const part of String(text).split('.')) { const n = parseInt(part, 36) || 0; if (v) list.fill(1, i, i + n); i += n; v ^= 1; }
    return list;
  };

  const nextRand = state => {
    const a = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return [a, ((t ^ (t >>> 14)) >>> 0) / 4294967296];
  };
  const rng = seed => { let a = seed >>> 0; return () => { let v; [a, v] = nextRand(a); return v; }; };
  const rand = s => { let v; [s.rs, v] = nextRand(s.rs); return v; };

  // who = 한 일을 한 사람(0 방장, 1 손님, null 세상), where = 그때 있던 곳
  const emit = (s, type, extra) => { s.fx.push({ type, who: s.world ? null : s.turn, where: s.world ? null : s.inside, ...extra }); };
  const toast = (s, text) => emit(s, 'toast', { text });
  const tell = (s, text) => emit(s, 'toast', { text, who: null }); // 둘 다 알아야 하는 소식
  const deny = (s, text) => { toast(s, text); emit(s, 'deny'); return false; };
  const popup = (s, card) => { s.popups.push(card); emit(s, 'event'); };
  const owns = (s, k) => (k === 'berry' ? BERRIES.reduce((n, b) => n + s.inv[b], 0) : s.inv[k]); // 비용의 berry = 열매 아무거나
  const has = (s, cost) => Object.entries(cost).every(([k, n]) => owns(s, k) >= n);
  const pay = (s, cost) => {
    for (const [k, n] of Object.entries(cost)) {
      let left = n;
      for (const item of k === 'berry' ? BERRIES : [k]) { const take = Math.min(left, s.inv[item]); s.inv[item] -= take; left -= take; }
    }
  };
  const listText = items => Object.entries(items).map(([k, n]) => `${ITEMS[k]} ${n}`).join(' · '); // 얻은 것
  const costText = cost => Object.entries(cost).map(([k, n]) => `${k === 'berry' ? '열매' : ITEMS[k]} ${n}`).join(' · '); // 드는 것
  const cap = s => (CAPS[s.tools.bag] || CAPS[0]) + (RIDES[s.ride]?.carry || 0);
  const full = (s, k) => k !== 'page' && s.inv[k] >= cap(s); // 설계도 조각은 한도가 없다
  const fullText = (s, k) => `${ITEMS[k]} ${s.inv[k]}/${cap(s)} · ${s.tools.bag < CAPS.length - 1 ? '가방을 만들면 더 담는다' : '더 담을 수 없다'}`;
  // free = 보물·돌려받기처럼 한 번뿐인 것은 한도를 넘겨서라도 받는다. 이미 넘친 것은 줄이지 않는다
  const gain = (s, items, at = s.player, free = false) => {
    const got = [], left = {};
    for (const [k, n] of Object.entries(items)) {
      const take = free || k === 'page' ? n : Math.max(0, Math.min(n, cap(s) - s.inv[k]));
      s.inv[k] += take;
      if (take) got.push(`+${take} ${ITEMS[k]}`);
      if (take < n) left[k] = n - take;
    }
    if (got.length) emit(s, 'gain', { text: got.join('  '), x: at.x, y: at.y });
    if (Object.keys(left).length) spill(s, left, at);
  };
  function spill(s, items, at) { // 넘친 것은 그 자리(실내·물 위라면 문 앞·발밑)에 남긴다
    let p = s.inside && at === s.player ? s.out : at;
    if (s.water[tileKey(p)] === WATER) p = outside(s);
    let pile = closest(s.drops, p, 14);
    if (!pile) s.drops.push(pile = { x: Math.round(p.x), y: Math.round(p.y), items: {} });
    for (const [k, n] of Object.entries(items)) pile.items[k] = (pile.items[k] || 0) + n;
    toast(s, `가득 차서 바닥에 남겼다: ${listText(items)}`);
  }
  function scavenge(s) { // 바닥에 남긴 것은 자리가 나면 지나가며 줍는다
    if (s.inside) return;
    for (const pile of [...s.drops]) {
      if (dist(s.player, pile) > 16) continue;
      const got = [];
      for (const [k, n] of Object.entries(pile.items)) {
        const take = Math.min(n, cap(s) - s.inv[k]);
        if (!(take > 0)) continue;
        s.inv[k] += take;
        got.push(`+${take} ${ITEMS[k]}`);
        if (n > take) pile.items[k] = n - take;
        else delete pile.items[k];
      }
      if (got.length) emit(s, 'gain', { text: got.join('  '), x: pile.x, y: pile.y });
      if (!Object.keys(pile.items).length) s.drops.splice(s.drops.indexOf(pile), 1);
    }
  }

  const lifeOf = (s, k) => (LIFE[k] && s.tools[k] ? LIFE[k][s.tools[k] - 1] : 0);
  const broken = (s, k) => !!lifeOf(s, k) && s.used[k] >= lifeOf(s, k);
  const level = (s, k) => (broken(s, k) ? 0 : s.tools[k]); // 지금 실제로 쓸 수 있는 단계
  const usable = s => Object.fromEntries(Object.keys(s.tools).map(k => [k, POWERED[k] && !(s.power >= 1) ? 0 : level(s, k)]));
  const powered = (s, k) => level(s, k) > 0 && s.power >= 1;
  const toolFor = (s, d) => { // 자원을 캘 때 쓸 도구: 손 도구를 직접 들지 않았으면 전동 장비부터
    const e = Object.keys(POWERED).find(k => POWERED[k].swaps === d.tool);
    return e && s.held !== d.tool && powered(s, e) ? e : d.tool;
  };
  const NO_POWER = '배터리가 없다. 태양광 충전대나 발전기로 채우자';
  function spendPower(s, n) {
    if (!(s.power > 0)) return;
    s.power = Math.max(0, s.power - n);
    if (s.power >= 1) return;
    s.power = 0;
    tell(s, NO_POWER);
    emit(s, 'snap');
  }
  function charge(s, dt, c) {
    for (const b of s.builds) {
      if (b.type === 'solar' && !c.night && !c.rain && !c.storm) s.power = Math.min(POWER_MAX, s.power + dt);
      if (b.type === 'generator' && b.fuel > 0 && s.power < POWER_MAX) { s.power = Math.min(POWER_MAX, s.power + 3 * dt); b.fuel = Math.max(0, b.fuel - dt); }
    }
  }
  const condition = (s, k) => (lifeOf(s, k) ? Math.max(0, 1 - s.used[k] / lifeOf(s, k)) : 1);
  const josa = name => ((name.charCodeAt(name.length - 1) - 0xac00) % 28 ? '이' : '가');
  const worn = (s, k) => `${TOOLS[k][s.tools[k]]}${josa(TOOLS[k][s.tools[k]])} 다 닳았다. 제작(C)에서 수리하자`;
  function wearDown(s, k) {
    const max = lifeOf(s, k);
    if (!max || s.used[k] >= max) return;
    if (++s.used[k] < max) return;
    tell(s, worn(s, k));
    emit(s, 'snap');
  }
  // 손에 든 것이 없으면(자동) 가진 것 가운데 더 센 무기
  const power = (tools, kind) => ({ sword: [0, 3, 5, 8][tools.sword], axe: tools.axe && tools.axe + 1, pick: tools.pick, hammer: tools.hammer && 2, saw: tools.saw && 7, drill: tools.drill && 4 }[kind] || 1);
  const weapon = (tools, held) => (held && held !== 'bow' && tools[held] ? held
    : tools.sword && power(tools, 'sword') >= power(tools, 'axe') ? 'sword' : tools.axe ? 'axe' : '');

  // ── 두 사람 ───────────────────────────────────────────
  // 규칙은 "지금 움직이는 사람" 하나만 본다. 다른 사람의 몫은 s.mate 에 두고 차례마다 맞바꾼다.
  const OWN = ['player', 'hp', 'food', 'temp', 'face', 'inside', 'out', 'action', 'goal', 'fishing',
    'atkCd', 'swing', 'shooting', 'dash', 'dodgeCd', 'safe', 'combo', 'comboT', 'outfit', 'held', 'wear', 'down', 'hydration', 'bleed', 'web', 'ride'];
  function as(s, who, fn) {
    if (who && !s.mate) return;
    const turn = s.turn, world = s.world;
    const trade = () => { for (const k of OWN) [s[k], s.mate[k]] = [s.mate[k], s[k]]; };
    if (who !== turn) { trade(); s.turn = who; }
    s.world = false;
    try { return fn(); } finally {
      if (who !== turn) { trade(); s.turn = turn; }
      s.world = world;
    }
  }
  const bodies = s => (s.mate ? [s, s.mate] : [s]);
  const spot = q => (q.inside ? q.out : q.player); // 바깥 지도에서의 위치
  const beside = (s, range) => (s.mate && s.mate.inside === s.inside && dist(s.mate.player, s.player) < range ? s.mate : null);
  const outfitOk = i => Number.isInteger(i) && i >= 0 && i < 6;

  function join(s, outfit) {
    const at = spot(s);
    s.mate = {
      player: { x: at.x + 12, y: at.y, walk: 0 }, hp: maxHp(s), food: 100, temp: 100, hydration: 100, bleed: 0, face: [0, 1], inside: null, out: null,
      action: null, goal: null, fishing: null, atkCd: 0, swing: 0, shooting: false, dash: null, dodgeCd: 0, safe: 3, combo: 0, comboT: 0,
      outfit: outfitOk(outfit) ? outfit : 3, held: '', wear: '', down: 0, web: 0, ride: '',
    };
  }
  function part(s) {
    s.mate = s.ping = null;
    if (s.down) { s.down = 0; s.hp = Math.max(s.hp, 20); } // 접속이 끊겨서 지는 일은 없게
  }
  function standUp(s) { // s 가 곁의 동료를 일으킨다
    const m = s.mate;
    Object.assign(m, { down: 0, hp: Math.round(maxHp(s) * 0.4), temp: Math.max(m.temp, 40), food: Math.max(m.food, 20), hydration: Math.max(m.hydration, 20), bleed: 0, safe: 2.5 });
    s.stats.revives = (s.stats.revives || 0) + 1;
    emit(s, 'revive', { x: m.player.x, y: m.player.y });
    tell(s, '동료가 다시 일어섰다');
  }
  function ping(s) {
    if (!s.mate || (s.ping && s.ping.by === s.turn && s.ping.t > 5)) return;
    s.ping = { x: s.player.x, y: s.player.y, inside: s.inside, by: s.turn, t: 6 };
    emit(s, 'ping', { who: null, where: null });
    emit(s, 'toast', { text: '동료가 부른다', who: 1 - s.turn });
  }

  // ── 시간 ──────────────────────────────────────────────
  function clock(t) {
    const day = 1 + Math.floor(t / CYCLE);
    const at = t - (day - 1) * CYCLE;
    const night = at >= DAY;
    const stormDay = day % WIN_DAY === 0;
    const stormAt = (Math.ceil(day / WIN_DAY) * WIN_DAY - 1) * CYCLE + DAY;
    return {
      day, night,
      left: night ? CYCLE - at : DAY - at,
      storm: stormDay && night,
      toStorm: Math.max(0, stormAt - t),
      rain: (stormDay && !night && at > DAY - 40) || (night && !stormDay && (day % WIN_DAY === 3 || day % WIN_DAY === 5)),
      // 0 = 대낮, 1 = 한밤. 해질녘·새벽은 서서히.
      dark: night ? Math.min(1, 0.45 + (at - DAY) / 22) : Math.max(0, 0.45 - (DAY - at) / 45, day > 1 ? 0.45 - at / 26 : 0),
    };
  }
  const vision = c => 132 - 64 * c.dark - (c.storm ? 12 : 0);

  // ── 생성 ──────────────────────────────────────────────
  function create(seed = Date.now() >>> 0, map = 2) {
    const gen = rng(seed);
    const mid = SIZE / 2;
    const angle = gen() * Math.PI * 2;
    // 값 노이즈: step 칸마다 난수를 두고 사이를 잇는다
    const field = step => {
      const n = Math.ceil(MAP / step) + 2, v = Array.from({ length: n * n }, gen);
      return (tx, ty) => {
        const gx = tx / step, gy = ty / step, x = gx | 0, y = gy | 0, fx = gx - x, fy = gy - y;
        const top = v[y * n + x] * (1 - fx) + v[y * n + x + 1] * fx, low = v[(y + 1) * n + x] * (1 - fx) + v[(y + 1) * n + x + 1] * fx;
        return top * (1 - fy) + low * fy;
      };
    };
    const site = (a, tiles, size) => ({
      x: Math.round(mid + Math.cos(a) * tiles * TILE - size / 2),
      y: Math.round(mid + Math.sin(a) * tiles * TILE - size / 2),
      w: size, h: size,
    });
    const s = {
      seed: seed >>> 0, map, rs: (seed ^ 0x9e3779b9) >>> 0, t: 0, paused: false, hp: 100, food: 100, temp: 100, hydration: 100, bleed: 0,
      inv: Object.fromEntries(Object.keys(ITEMS).map(k => [k, 0])),
      tools: Object.fromEntries(Object.keys(TOOLS).map(k => [k, 0])),
      learned: {},
      player: { x: mid, y: mid, walk: 0 }, face: [0, 1],
      cabin: { ...site(angle, 15, 48), stage: 1, hp: 0, level: 1, items: [], floor: 0, wallc: 0 },
      bunker: { ...site(angle + Math.PI * (0.7 + gen() * 0.6), 24, 32), open: false, level: 1, items: [], floor: 1, wallc: 1 },
      angle, inside: null, out: null,
      water: new Uint8Array(MAP * MAP), nodes: [], extra: [], at: new Map(), builds: [], grid: new Map(),
      explored: new Uint8Array(MAP * MAP), biome: new Uint8Array(MAP * MAP), region: new Uint8Array(MAP * MAP), home: 0,
      known: { cabin: false, bunker: false },
      mobs: [], raid: [], raidGap: 0, raidTimer: 0, mobId: 0, shots: [],
      action: null, goal: null, fishing: null, atkCd: 0, swing: 0, shooting: false,
      dash: null, dodgeCd: 0, safe: 0, combo: 0, comboT: 0, crate: null, crateDay: 0,
      bag: [], events: 0,
      stats: { kills: 0, fish: 0, fences: 0, ingots: 0, hardwood: 0, crafted: 0, crates: 0 },
      step: 0, won: false, outfit: 0, held: '', wear: '', web: 0, ride: '', power: 0,
      used: Object.fromEntries(Object.keys(LIFE).map(k => [k, 0])), drops: [], arrows: [], wildT: 6,
      soil: new Uint8Array(MAP * MAP), filled: new Uint8Array(MAP * MAP), // 개간한 칸, 흙으로 메운 칸
      curing: [], // 메운 뒤 비옥해지길 기다리는 칸 { k, at }
      sod: {}, // 아직 잔디가 덜 자란 간 칸 → 간 시각
      diff: 1, // LEVELS 번호
      popups: [], fx: [], over: null,
      mate: null, turn: 0, world: false, down: 0, ping: null,
    };
    makeLand(s, gen, field);
    makeWater(s, gen, field);
    generate(s, gen);
    reveal(s, mid, mid, 128);
    return s;
  }

  // 땅: 5×5 칸에 흩은 점 가운데 가장 가까운 곳이 한 구역. 경계는 흔들어 구불구불하게 한다
  function makeLand(s, gen, field) {
    const GRID = 5, span = MAP / GRID;
    const seeds = Array.from({ length: GRID * GRID }, (_, i) => ({ x: ((i % GRID) + 0.2 + gen() * 0.6) * span, y: (((i / GRID) | 0) + 0.2 + gen() * 0.6) * span }));
    const count = s.map === 1 ? OLD_LANDS : BIOMES.length;
    const kinds = seeds.map((_, i) => i % count); // 땅 종류가 고르게 나오도록 섞는다
    for (let i = kinds.length - 1; i > 0; i--) { const j = (gen() * (i + 1)) | 0; [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
    const wx = field(8), wy = field(8);
    for (let ty = 0; ty < MAP; ty++) {
      for (let tx = 0; tx < MAP; tx++) {
        const x = tx + (wx(tx, ty) - 0.5) * 16, y = ty + (wy(tx, ty) - 0.5) * 16;
        let best = 0, near = Infinity;
        for (let i = 0; i < seeds.length; i++) {
          const d = (seeds[i].x - x) ** 2 + (seeds[i].y - y) ** 2;
          if (d < near) { near = d; best = i; }
        }
        s.region[key(tx, ty)] = best;
      }
    }
    s.home = s.region[key(MID, MID)];
    const meadow = kinds.indexOf(MEADOW); // 시작 구역은 늘 초원
    [kinds[meadow], kinds[s.home]] = [kinds[s.home], kinds[meadow]];
    for (let k = 0; k < MAP * MAP; k++) s.biome[k] = kinds[s.region[k]];
  }

  function makeWater(s, gen, field) {
    const keep = [{ x: MID, y: MID }, ...[s.cabin, s.bunker].map(r => ({ x: center(r).x / TILE, y: center(r).y / TILE }))];
    const clear = (tx, ty, d) => keep.every(k => Math.hypot(tx + 0.5 - k.x, ty + 0.5 - k.y) > d);
    const inMap = (tx, ty) => tx >= 0 && ty >= 0 && tx < MAP && ty < MAP;

    // 강 두 줄기(세로·가로): 시작 지점에서 조금 떨어진 곳을 가로지르고, 걸어서 건널 여울을 곳곳에 둔다
    for (const vertical of [true, false]) {
      for (let tries = 0; tries < 60; tries++) {
        const side = gen() < 0.5 ? -1 : 1;
        const off = MID + side * (10 + gen() * 30), amp = 2 + gen() * 5, phase = gen() * 6.3, freq = 0.05 + gen() * 0.06;
        const cells = [];
        for (let i = 0; i < MAP; i++) {
          const mid = off + Math.sin(i * freq + phase) * amp + Math.sin(i * freq * 2.7 + phase) * 0.9;
          for (let j = Math.round(mid - 1.2); j <= Math.round(mid + 0.8); j++) if (inMap(j, i)) cells.push(vertical ? [j, i, i] : [i, j, i]);
        }
        if (!cells.every(([x, y]) => clear(x, y, 4.5))) continue;
        const fords = [];
        for (let i = 6 + ((gen() * 8) | 0); i < MAP - 2; i += 16 + ((gen() * 8) | 0)) fords.push(i);
        for (const [x, y, i] of cells) {
          const k = key(x, y); // 두 강이 만나는 곳의 여울은 남긴다
          s.water[k] = s.water[k] === FORD || fords.some(f => i === f || i === f + 1) ? FORD : WATER;
        }
        break;
      }
    }
    // 호수
    for (let made = 0, tries = 0; made < 6 && tries < 400; tries++) {
      const a = gen() * 6.3, d = 11 + gen() * 45, cx = MID + Math.cos(a) * d, cy = MID + Math.sin(a) * d, rad = 3 + gen() * 2.5;
      const cells = [];
      for (let ty = Math.floor(cy - rad - 1); ty <= cy + rad + 1; ty++) {
        for (let tx = Math.floor(cx - rad - 1); tx <= cx + rad + 1; tx++) {
          const wob = Math.sin(Math.atan2(ty - cy, tx - cx) * 3 + a) * 0.6;
          if (inMap(tx, ty) && Math.hypot(tx + 0.5 - cx, (ty + 0.5 - cy) * 1.2) < rad + wob) cells.push([tx, ty]);
        }
      }
      if (cells.length < 12 || !cells.every(([x, y]) => clear(x, y, 4) && x > 0 && y > 0 && x < MAP - 1 && y < MAP - 1)) continue;
      for (const [x, y] of cells) s.water[key(x, y)] = WATER;
      made++;
    }
    // 늪의 얕은 웅덩이
    const puddle = field(3);
    for (let ty = 1; ty < MAP - 1; ty++) {
      for (let tx = 1; tx < MAP - 1; tx++) {
        const k = key(tx, ty);
        if (s.biome[k] === SWAMP && !s.water[k] && puddle(tx, ty) > 0.68 && clear(tx, ty, 6)) s.water[k] = FORD;
      }
    }
  }

  function addNode(s, type, tx, ty) {
    const n = { type, ...cell(tx, ty), gone: 0 };
    s.nodes.push(n);
    s.at.set(key(tx, ty), n);
    return n;
  }

  const vacant = (s, tx, ty) => { // 자원이 설 수 있는 땅
    const p = cell(tx, ty);
    return tx > 0 && ty > 0 && tx < MAP - 1 && ty < MAP - 1 && !s.water[key(tx, ty)] && !s.soil[key(tx, ty)]
      && Math.hypot(p.x - SIZE / 2, p.y - SIZE / 2) > 36 && rectDist(p, s.cabin) > 28 && rectDist(p, s.bunker) > 28;
  };
  const canSeed = (s, tx, ty) => !s.at.has(key(tx, ty)) && vacant(s, tx, ty);
  // 게임 중에 생긴 자원은 저장·전송할 수 있게 따로 적어 둔다
  const sprout = (s, type, tx, ty) => { addNode(s, type, tx, ty); s.extra.push({ type, tx, ty }); };

  function generate(s, gen) {
    const ring = (type, at, min, max, count) => {
      for (let n = 0, tries = 0; n < count && tries < 300; tries++) {
        const a = gen() * Math.PI * 2, d = min + gen() * (max - min);
        const tx = Math.floor((at.x + Math.cos(a) * d) / TILE), ty = Math.floor((at.y + Math.sin(a) * d) / TILE);
        if (canSeed(s, tx, ty)) { addNode(s, type, tx, ty); n++; }
      }
    };
    const home = { x: SIZE / 2, y: SIZE / 2 };
    // 시작 지점: 맨손으로 주울 재료를 먼저 보장
    ring('branch', home, 38, 110, 8);
    ring('pebble', home, 38, 110, 8);
    ring('bush', home, 40, 120, 5);
    ring('tree', home, 56, 140, 6);
    ring('rock', home, 56, 140, 4);
    ring('ore', home, 130, 220, 3);
    ring('branch', center(s.cabin), 48, 110, 4);
    ring('pebble', center(s.cabin), 48, 110, 4);
    ring('ore', center(s.bunker), 45, 100, 4);
    ring('oldtree', center(s.cabin), 80, 160, 3);
    ring('debris', home, 80, 160, 3);
    ring('debris', center(s.cabin), 50, 90, 2);
    ring('debris', center(s.bunker), 40, 90, 2);
    ring('debris', home, 200, 900, 24);
    for (let ty = 1; ty < MAP - 1; ty++) {
      for (let tx = 1; tx < MAP - 1; tx++) {
        const v = gen(), far = Math.hypot(tx - MID, ty - MID) > 13;
        const bank = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => s.water[key(tx + dx, ty + dy)] === WATER);
        let type = bank && v < 0.28 ? 'reed' : null, sum = 0;
        if (!type) for (const [t, p] of Object.entries(BIOMES[s.biome[key(tx, ty)]].wild)) if (v < (sum += p)) { type = t; break; }
        if (!far && type === 'oldtree') type = 'tree'; // 시작 둘레에는 맨손·돌도구로 되는 것만
        if (!far && type === 'ore') type = 'rock';
        if (type && canSeed(s, tx, ty)) addNode(s, type, tx, ty);
      }
    }
  }

  // ── 땅 개척 ───────────────────────────────────────────
  const owned = (s, r) => r === s.home || s.builds.some(b => b.type === 'flag' && s.region[key(b.tx, b.ty)] === r);
  // 추위·화산이 닿는 땅. 집·벙커 둘레는 지도에 따라 설원·화산에 서기도 해서 괜찮게 둔다
  const zoneAt = (s, p) => ([s.cabin, s.bunker].some(r => rectDist(p, r) < YARD) ? -1 : s.biome[tileKey(p)]);
  const land = (s, p = outside(s)) => { const k = tileKey(p); return { name: BIOMES[s.biome[k]].name, hazard: BIOMES[zoneAt(s, p)]?.hazard, owned: owned(s, s.region[k]) }; };

  // 깃발을 꽂으면 그 구역이 밝아지고 새 자원이 생기며, 밭·묘목·채석장을 놓을 수 있게 된다
  function pioneer(s, flag) {
    const r = s.region[key(flag.tx, flag.ty)], biome = BIOMES[s.biome[key(flag.tx, flag.ty)]];
    const spots = [];
    for (let ty = 1; ty < MAP - 1; ty++) {
      for (let tx = 1; tx < MAP - 1; tx++) {
        const k = key(tx, ty);
        if (s.region[k] !== r) continue;
        s.explored[k] = 1;
        const n = s.at.get(k);
        if ((!n || n.gone < 0) && !s.grid.has(k) && vacant(s, tx, ty) && !bodies(s).some(q => dist(cell(tx, ty), spot(q)) < 32)) spots.push([tx, ty]);
      }
    }
    for (const [type, count] of Object.entries(biome.fresh)) {
      for (let i = 0; i < count && spots.length; i++) {
        const [[tx, ty]] = spots.splice((rand(s) * spots.length) | 0, 1);
        sprout(s, type, tx, ty);
      }
    }
    emit(s, 'learn', cell(flag.tx, flag.ty));
    tell(s, `${biome.name} 땅을 개척했다! 새 자원이 생겼다`);
  }

  // 간 칸의 풀 단계: 0 이랑, 1 새싹·덤불, 2 덤불 번짐, 3 잔디
  const sodStage = (s, k) => (s.sod[k] === undefined ? 3 : Math.min(2, (((s.t - s.sod[k]) * 3) / SOD) | 0));

  // 흙으로 메운 땅은 시간이 지나면 비옥해진다
  function cure(s) {
    for (let i = s.curing.length - 1; i >= 0; i--) {
      const { k, at } = s.curing[i];
      if (s.t < at) continue;
      s.curing.splice(i, 1);
      if (s.soil[k]) continue; // 그 사이에 직접 팠다
      s.soil[k] = 1;
      s.sod[k] = s.t;
      emit(s, 'till', { ...cell(k % MAP, (k / MAP) | 0), who: null });
      tell(s, '메운 땅이 비옥해졌다');
    }
    for (const k in s.sod) if (s.t - s.sod[k] >= SOD) delete s.sod[k]; // 잔디가 다 자란 칸
  }

  // ── AI 채집 로봇: 받침에서 떠올라 둘레의 재료를 캐 온다. 날아다녀서 길이 막히지 않는다 ──
  function botTarget(s, home) {
    const taken = new Set([...bodies(s).map(q => q.action?.ref), ...s.builds.filter(b => b.bot?.i >= 0).map(b => s.nodes[b.bot.i])]);
    return closest(s.nodes.filter(n => !n.gone && BOT_JOBS.includes(n.type) && !taken.has(n) && Object.keys(yieldOf(n, 2)).some(k => !full(s, k))), home, BOT.range);
  }
  const fly = (bot, to, dt) => {
    const d = dist(bot, to), step = BOT.speed * dt;
    if (d <= step) { bot.x = to.x; bot.y = to.y; return true; }
    bot.x += ((to.x - bot.x) / d) * step;
    bot.y += ((to.y - bot.y) / d) * step;
    return false;
  };
  function robots(s, dt) {
    for (const b of s.builds) {
      if (!BUILDS[b.type].bot) continue;
      const home = itemPos(b), bot = b.bot || (b.bot = { x: home.x, y: home.y, state: 'idle', i: -1, t: 0 });
      if (!(s.power >= 1)) { Object.assign(bot, { state: 'off', i: -1 }); fly(bot, home, dt); continue; } // 남은 힘으로 돌아온다
      if (bot.state === 'go' || bot.state === 'work') {
        const n = s.nodes[bot.i];
        if (!n || n.gone) { Object.assign(bot, { state: 'back', i: -1 }); continue; } // 사람이 먼저 캤다
        spendPower(s, BOT.drain * dt);
        if (bot.state === 'go') {
          if (fly(bot, n, dt)) Object.assign(bot, { state: 'work', t: NODES[n.type].time * 1.5 });
          continue;
        }
        if ((bot.t -= dt) > 0) continue;
        const d = NODES[n.type];
        n.gone = regrowTime(s, d);
        n.dug = 0;
        if (n.type === 'tree' || n.type === 'oldtree') emit(s, 'fell', { x: n.x, y: n.y });
        Object.assign(bot, { load: yieldOf(n, 2), state: 'back', i: -1 });
        continue;
      }
      if (!fly(bot, home, dt)) { if (bot.state === 'back') spendPower(s, BOT.drain * dt); continue; }
      if (bot.load) { gain(s, bot.load, home); bot.load = null; }
      bot.state = 'idle';
      if ((bot.t -= dt) > 0) continue;
      bot.t = 1;
      const next = botTarget(s, home);
      if (next) Object.assign(bot, { i: s.nodes.indexOf(next), state: 'go' });
    }
  }

  // 밭·채석장에 거둘 것이 쌓이고, 묘목은 나무가 된다
  function cultivate(s, dt) {
    for (const b of [...s.builds]) {
      const d = BUILDS[b.type];
      if (!d.every || b.stock >= d.max) continue;
      b.grow += dt * (s.biome[key(b.tx, b.ty)] === d.likes ? 1.5 : 1) * (s.soil[key(b.tx, b.ty)] ? 2 : 1);
      b.half = b.grow >= d.every / 2 ? 1 : 0;
      if (b.grow < d.every) continue;
      if (d.into) {
        if (bodies(s).some(q => dist(cell(b.tx, b.ty), spot(q)) < 16)) continue; // 사람이 서 있으면 기다린다
        dropBuild(s, b);
        sprout(s, d.into, b.tx, b.ty);
        continue;
      }
      const n = (b.grow / d.every) | 0;
      b.stock = Math.min(d.max, b.stock + n);
      b.grow = b.stock >= d.max ? 0 : b.grow - n * d.every;
    }
  }

  function reap(s, b) {
    // 채석장은 담을 수 있는 만큼만 가져가고 나머지는 남는다
    const n = b.type === 'quarry' ? Math.min(b.stock, Math.max(0, cap(s) - s.inv.stone)) : b.stock;
    if (!n) return;
    gain(s, BUILDS[b.type].get(n), itemPos(b));
    b.stock -= n;
    if (!b.stock) Object.assign(b, { grow: 0, half: 0 });
  }

  function reveal(s, x, y, r) {
    for (let ty = Math.max(0, ((y - r) / TILE) | 0); ty <= Math.min(MAP - 1, ((y + r) / TILE) | 0); ty++) {
      for (let tx = Math.max(0, ((x - r) / TILE) | 0); tx <= Math.min(MAP - 1, ((x + r) / TILE) | 0); tx++) {
        if (Math.hypot(tx * TILE + 8 - x, ty * TILE + 8 - y) <= r) s.explored[key(tx, ty)] = 1;
      }
    }
  }

  function mark(s, where) {
    s.known[where] = true;
    const c = center(s[where]);
    reveal(s, c.x, c.y, 48);
  }

  function findSites(s) {
    for (const [where, text] of [['cabin', '낡은 오두막을 발견했다'], ['bunker', '녹슨 벙커 해치를 발견했다']]) {
      const c = center(s[where]);
      if (!s.known[where] && s.explored[tileKey(c)]) {
        s.known[where] = true;
        toast(s, text);
        emit(s, 'craft', c);
      }
    }
  }

  // ── 상태 질의 ─────────────────────────────────────────
  const isKnown = (s, id) => !(RECIPES[id] || BUILDS[id]).study || !!s.learned[id];
  const roomSize = (s, where = s.inside) => ROOMS[where][s[where].level - 1];
  const outside = s => (s.inside ? s.out : s.player);
  const doorOut = (s, where) => ({ x: s[where].x + s[where].w / 2, y: s[where].y + s[where].h + 7 });
  const doorIn = s => { const [w, h] = roomSize(s); return { x: (w >> 1) * TILE + 8, y: h * TILE - 8 }; };
  // 거점에 딸린 설비: 벽에 붙어 있어 가구 자리를 차지하지 않는다
  const fixtures = (s, where = s.inside) => (where === 'bunker' ? ['pump']
    : [...(s.cabin.stage >= 3 ? ['barrel'] : []), ...(s.cabin.stage >= 4 ? ['hearth'] : [])]);
  const fixtureX = (s, kind) => (kind === 'hearth' ? roomSize(s)[0] * (TILE / 2) : 8);
  const fixtureAt = s => (s.inside && s.player.y < 18 ? fixtures(s).find(f => Math.abs(s.player.x - fixtureX(s, f)) < 13) : undefined);
  const weak = s => s.food < 20 || s.hydration < 20 || s.temp < 20; // 기운이 없으면 느려진다
  const canEnter = (s, where) => (where === 'cabin' ? s.cabin.stage >= 2 : s.bunker.open);

  function comfort(s) {
    const count = {};
    let sum = 0;
    for (const item of [...s.cabin.items, ...s.bunker.items]) {
      count[item.type] = (count[item.type] || 0) + 1;
      if (count[item.type] <= 3) sum += BUILDS[item.type].cozy || 0; // 같은 가구는 3개까지만
    }
    return sum;
  }
  const maxHp = s => { const c = comfort(s); return 100 + (c >= 30 ? 60 : c >= 18 ? 40 : c >= 8 ? 20 : 0); };

  const buildsNear = (s, type, range) => s.builds.filter(b => b.type === type && dist(cell(b.tx, b.ty), s.player) < range);
  const litFire = s => !s.inside && buildsNear(s, 'campfire', 44).some(b => b.fuel > 0);
  function station(s, name) {
    const type = name === 'fire' ? 'campfire' : name;
    if (s.inside) return s[s.inside].items.some(i => i.type === (name === 'fire' ? 'stove' : name)) || (name === 'fire' && fixtures(s).includes('hearth'));
    if (name === 'fire') return litFire(s);
    return buildsNear(s, type, 48).length > 0;
  }

  // ── 충돌 ──────────────────────────────────────────────
  function blocked(s, x, y, who) {
    if (x < 6 || y < 6 || x > SIZE - 6 || y > SIZE - 6) return { edge: true };
    const tx = (x / TILE) | 0, ty = (y / TILE) | 0, b = s.grid.get(key(tx, ty));
    if (s.water[key(tx, ty)] === WATER && !(b && b.type === 'bridge')) return { water: true };
    for (const r of [s.cabin, s.bunker]) if (x > r.x - 4 && x < r.x + r.w + 4 && y > r.y && y < r.y + r.h + 2) return { house: r };
    if (b && BUILDS[b.type].solid && !(who === 'player' && b.type === 'gate')) return { build: b };
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const n = s.at.get(key(tx + dx, ty + dy));
        if (n && !n.gone && NODES[n.type].solid && Math.hypot(n.x - x, n.y + 2 - y) < (n.type === 'oldtree' ? 11 : 8.5)) return { node: n };
      }
    }
    return null;
  }
  function roomBlocked(s, x, y) {
    const [w, h] = roomSize(s);
    if (x < 5 || x > w * TILE - 5 || y < 7 || y > h * TILE - 2) return true;
    return s[s.inside].items.some(i => BUILDS[i.type].solid && i.tx === ((x / TILE) | 0) && i.ty === ((y / TILE) | 0));
  }

  // ── 상호작용 ──────────────────────────────────────────
  const waterBeside = s => {
    const p = s.player, [fx, fy] = s.face;
    for (const [dx, dy] of [[fx, fy], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const tx = ((p.x + dx * 14) / TILE) | 0, ty = ((p.y + dy * 14) / TILE) | 0;
      if (s.water[key(tx, ty)] === WATER) return { tx, ty };
    }
    return null;
  };
  const closest = (list, p, range, pos = v => v) => {
    let best = null, bd = range;
    for (const v of list) {
      const d = dist(pos(v), p);
      if (d < bd) { best = v; bd = d; }
    }
    return best;
  };
  const itemPos = i => cell(i.tx, i.ty);

  // ── 땅 고치기: 파서 비옥하게·메우기 ──
  const ahead = s => { const p = s.player, [fx, fy] = s.face; return { tx: ((p.x + fx * 14) / TILE) | 0, ty: ((p.y + fy * 14) / TILE) | 0 }; };
  const clearGround = (s, tx, ty) => { // 아무것도 없는 맨땅
    const k = key(tx, ty), n = s.at.get(k), c = cell(tx, ty);
    return tx > 0 && ty > 0 && tx < MAP - 1 && ty < MAP - 1 && !s.water[k] && !s.grid.has(k) && (!n || n.gone) // 다시 생기길 기다리는 자리도 안 보이니 빈 땅
      && ![s.cabin, s.bunker].some(r => rectDist(c, r) < 10);
  };
  // 못 하는 까닭 (할 수 있으면 null)
  function groundCheck(s, kind, tx, ty) {
    const k = key(tx, ty);
    if (kind === 'fill') {
      if (!s.tools.shovel || s.held !== 'shovel') return '삽을 들어야 한다';
      if (broken(s, 'shovel')) return worn(s, 'shovel');
      if (!s.water[k] || tx < 1 || ty < 1 || tx > MAP - 2 || ty > MAP - 2) return '메울 물이 없다';
      if (s.grid.has(k)) return '다리를 먼저 빼자';
      if (s.inv.dirt < FILL[s.water[k]]) return `흙 ${FILL[s.water[k]]} 필요. 바위산 땅에서 삽으로 푼다`;
      return null;
    }
    if (!clearGround(s, tx, ty)) return '빈 땅에서만 할 수 있다';
    const tool = kind === 'till' ? 'hoe' : 'shovel'; // 괭이(till)나 삽(dig)으로 파면 비옥한 땅이 된다
    if (!s.tools[tool] || s.held !== tool) return tool === 'hoe' ? '괭이를 들어야 한다' : '삽을 들어야 한다';
    if (broken(s, tool)) return worn(s, tool);
    return s.soil[k] ? '이미 비옥한 땅이다' : null;
  }
  function fillAction(s) { // 삽을 든 채 물가에서
    if (s.held !== 'shovel' || !s.tools.shovel || s.hydration < 35) return null;
    const { tx, ty } = ahead(s), w = waterBeside(s) || (s.water[key(tx, ty)] ? { tx, ty } : null);
    return w && { kind: 'fill', ...w, label: '메우기' };
  }
  function digAction(s) { // 괭이·삽을 든 채 바라보는 맨땅 (물 마시기·수리보다 뒤)
    const { tx, ty } = ahead(s), k = key(tx, ty);
    const kind = s.held === 'hoe' ? 'till' : s.held === 'shovel' ? 'dig' : '';
    if (!kind || !s.tools[s.held] || !clearGround(s, tx, ty) || s.soil[k]) return null;
    return { kind, tx, ty, label: s.biome[k] === SAND ? '모래 파기' : kind === 'dig' && s.biome[k] === ROCKY ? '흙 푸기' : '땅 파기' };
  }
  const workTime = (s, kind, tx, ty) => (kind === 'fill' ? (s.tools.shovel > 1 ? 1.5 : 2)
    : (kind === 'till' ? 1.2 : s.tools.shovel > 1 ? 1.6 : 2) * (s.biome[key(tx, ty)] === SAND ? 1.5 : 1)); // 모래는 자꾸 흘러내린다
  function reshape(s, kind, tx, ty) {
    if (groundCheck(s, kind, tx, ty)) return;
    const k = key(tx, ty), at = cell(tx, ty);
    wearDown(s, kind === 'till' ? 'hoe' : 'shovel');
    if (kind === 'fill') {
      s.inv.dirt -= FILL[s.water[k]];
      s.water[k] = 0;
      s.filled[k] = 1;
      s.curing.push({ k, at: s.t + CURE });
      toast(s, `메웠다. ${CURE / 60}분쯤 지나면 비옥한 땅이 된다`);
      return emit(s, 'fill', at);
    }
    s.soil[k] = 1;
    s.sod[k] = s.t;
    const n = s.at.get(k);
    if (n) n.gone = -1; // 간 땅에는 다시 안 생긴다
    emit(s, 'till', at);
    if (kind === 'dig' && s.biome[k] === ROCKY) return gain(s, { dirt: s.tools.shovel > 1 ? 8 : 2 }, at);
    toast(s, '비옥한 땅이 되었다. 밭과 묘목이 두 배 빨리 자란다');
  }

  function nearby(s) {
    const p = s.player;
    if (s.down) return null;
    if (s.mate && s.mate.down > 0 && beside(s, 22)) return { kind: 'revive', label: '살리기' };
    if (s.inside) {
      if (dist(p, doorIn(s)) < 13) return { kind: 'exit', label: '밖으로 나가기' };
      const fixed = fixtureAt(s);
      if (fixed) return fixed === 'hearth' ? { kind: 'hearth', label: '요리하기' } : { kind: 'tap', label: '물 마시기' };
      const item = closest(s[s.inside].items.filter(i => ['bed', 'bench', 'furnace', 'stove'].includes(i.type)), p, 23, itemPos);
      if (!item) return null;
      return item.type === 'bed' ? { kind: 'bed', ref: item, label: '잠자기' } : { kind: 'station', ref: item, label: '제작' };
    }
    if (s.fishing) return { kind: 'reel', label: s.fishing.phase === 'bite' ? '당기기!' : '낚싯줄 거두기' };
    const mob = closest(s.mobs.filter(hostile), p, 27);
    if (mob) return { kind: 'mob', ref: mob, label: '공격' };
    for (const where of ['cabin', 'bunker']) {
      if (canEnter(s, where) && dist(p, doorOut(s, where)) < 15) return { kind: 'enter', where, label: where === 'cabin' ? '집에 들어가기' : '벙커에 들어가기' };
    }
    if (s.crate && s.crate.fall <= 0 && dist(p, s.crate) < 22) return { kind: 'crate', ref: s.crate, label: '상자 열기' };
    const fire = closest(s.builds.filter(b => FUEL[b.type] && b.fuel < FUEL[b.type].low), p, 24, itemPos);
    if (fire && s.inv.wood >= FUEL[fire.type].wood) return { kind: 'fuel', ref: fire, label: '장작 넣기' };
    const aim = bow(s), foe = aim && closest(s.mobs.filter(hostile), p, aim.range);
    if (foe) return { kind: 'mob', ref: foe, label: '쏘기' };
    const node = closest(s.nodes.filter(n => !n.gone), p, 22);
    if (node) return { kind: 'node', ref: node, label: node.type === 'bush' ? `${ITEMS[berryOf(node)]} 따기` : NODES[node.type].label };
    const crop = closest(s.builds.filter(b => b.stock > 0), p, 22, itemPos);
    if (crop) return { kind: 'crop', ref: crop, label: BUILDS[crop.type].verb };
    const prey = closest(s.mobs.filter(m => !hostile(m)), p, aim ? aim.range : 27);
    if (prey) return { kind: 'mob', ref: prey, label: aim ? '쏘기' : '사냥' };
    const post = closest(s.builds.filter(b => b.type === 'bench' || b.type === 'furnace' || b.type === 'campfire'), p, 25, itemPos);
    if (post) return { kind: 'station', ref: post, label: '제작' };
    const fill = fillAction(s);
    if (fill) return fill;
    const w = waterBeside(s), rod = level(s, 'rod'), angling = s.held === 'rod' && rod;
    if (w && s.hydration < (angling ? 25 : rod ? 60 : 95)) return { kind: 'drink', ...w, label: '물 마시기' }; // 목이 마르면 낚시보다 먼저
    if (w && rod) return { kind: 'cast', ...w, label: '낚시' };
    const site = repairSite(s);
    return site ? { kind: 'site', where: site.where, ref: site.ref, label: site.name } : digAction(s); // 건축물 수리는 where 대신 ref
  }

  function inReach(s, tg) {
    const p = s.player;
    switch (tg.kind) {
      case 'node': return dist(p, tg.ref) < 20;
      case 'mob': return dist(p, tg.ref) < (bow(s) && s.inv.arrow > 0 ? bow(s).range : 22);
      case 'revive': return !!beside(s, 22);
      case 'crate': return dist(p, tg.ref) < 20;
      case 'enter': return dist(p, doorOut(s, tg.where)) < 14;
      case 'exit': return dist(p, doorIn(s)) < 12;
      case 'bed': case 'station': return dist(p, itemPos(tg.ref)) < 23;
      case 'crop': return dist(p, itemPos(tg.ref)) < 22;
      case 'cast': case 'drink': case 'till': case 'dig': case 'fill': return dist(p, cell(tg.tx, tg.ty)) < 28;
      case 'tap': case 'hearth': return !!fixtureAt(s);
      case 'site': { const where = tg.where; return rectDist(p, s[where]) < 14; }
      default: return true;
    }
  }

  const faceTo = (s, t) => {
    const dx = t.x - s.player.x, dy = t.y - s.player.y;
    s.face = Math.abs(dx) >= Math.abs(dy) * 0.8 ? [Math.sign(dx) || 1, 0] : [0, Math.sign(dy)];
  };

  const YIELD = { tree: ['wood'], oldtree: ['hardwood'], rock: ['stone'], ore: ['iron'], bush: ['berry', 'grass'], branch: ['wood'], pebble: ['stone'], reed: ['grass'] };
  function interact(s, tg = nearby(s)) {
    if (s.over || s.popups.length || !tg || s.down) return;
    if (tg.kind === 'reel') return reel(s);
    if (s.action) return;
    switch (tg.kind) {
      case 'revive':
        if (!s.mate || !s.mate.down || !beside(s, 22)) return;
        faceTo(s, s.mate.player);
        s.action = { kind: 'revive', left: REVIVE, total: REVIVE, tick: 0.2 };
        return;
      case 'mob': return attack(s, tg.ref);
      case 'crate': return openCrate(s);
      case 'enter': return enter(s, tg.where);
      case 'exit': return leave(s);
      case 'bed': return sleep(s);
      case 'station': case 'hearth': return emit(s, 'panel', { name: 'craft' });
      case 'tap': if (fixtureAt(s)) drink(s, true); return;
      case 'drink': if (s.water[key(tg.tx, tg.ty)] === WATER) { faceTo(s, cell(tg.tx, tg.ty)); s.goal = null; drink(s, false); } return;
      case 'cast': return cast(s, tg.tx, tg.ty);
      case 'till': case 'dig': case 'fill': {
        const why = groundCheck(s, tg.kind, tg.tx, tg.ty);
        if (why) return deny(s, why);
        faceTo(s, cell(tg.tx, tg.ty));
        const time = workTime(s, tg.kind, tg.tx, tg.ty);
        s.action = { kind: tg.kind, tx: tg.tx, ty: tg.ty, left: time, total: time, tick: 0.2 };
        return;
      }
      case 'site': return repair(s);
      case 'fuel': {
        const f = FUEL[tg.ref.type];
        if (!f || s.inv.wood < f.wood) return;
        s.inv.wood -= f.wood;
        tg.ref.fuel = Math.min(f.max, (tg.ref.fuel || 0) + f.add);
        emit(s, 'craft', cell(tg.ref.tx, tg.ref.ty));
        return toast(s, `${BUILDS[tg.ref.type].name}에 장작을 넣었다`);
      }
      case 'crop': {
        const b = tg.ref, d = BUILDS[b.type];
        if (!b.stock) return;
        const wants = Object.keys(d.get(b.stock)); // 채석장은 돌 자리가 있어야, 밭은 하나라도 담을 수 있으면
        if (b.type === 'quarry' ? full(s, 'stone') : wants.every(k => full(s, k))) return deny(s, fullText(s, wants[0]));
        faceTo(s, itemPos(b));
        s.action = { kind: 'crop', build: b, left: d.time, total: d.time, tick: 0.2 };
        return;
      }
      case 'node': {
        const n = tg.ref, d = NODES[n.type];
        if (n.gone) return;
        const tool = d.tool && toolFor(s, d);
        const tier = !tool ? 0 : POWERED[tool] ? 4 : level(s, tool);
        faceTo(s, n);
        if (d.tool && tier < d.tier) {
          const dead = Object.keys(POWERED).some(k => POWERED[k].swaps === d.tool && level(s, k) && !(s.power >= 1));
          return deny(s, dead ? NO_POWER : broken(s, d.tool) ? worn(s, d.tool) : `${TOOLS[d.tool][d.tier]}${d.tier > 1 ? ' 이상' : ''}가 필요하다 (제작 C)`);
        }
        // 가득 차 있으면 캐지 않고 남겨 둔다 (덤불은 둘 다 찼을 때만: 다시 난다)
        const wants = n.type === 'bush' ? [berryOf(n), 'grass'] : YIELD[n.type];
        if (wants && wants.every(k => full(s, k))) return deny(s, fullText(s, wants[0]));
        const time = !d.tool ? d.time : POWERED[tool] ? d.time / 3.5 : d.time / (1 + 0.5 * (tier - d.tier));
        s.action = { kind: 'node', ref: n, tool, left: time * (1 - (n.dug || 0)), total: time, tick: 0.2 }; // 캐다 만 만큼은 남아 있다
      }
    }
  }

  const HOUSE_MEND = { wood: 3, stone: 1 }; // 한 번에 집 내구도 80
  const patchCost = b => (b.type === 'wall' || b.type === 'furnace' ? { stone: 1 } : { wood: 1 }); // 한 번에 절반
  const damaged = b => b.hp < BUILDS[b.type].hp && b.type !== 'torch';

  // 수리·단계 올리기 대상
  function repairSite(s) {
    if (s.inside) return null;
    const p = s.player;
    if (!s.bunker.open && rectDist(p, s.bunker) < 20) return { kind: 'bunker', where: 'bunker', name: '벙커 해치 수리', cost: BUNKER_COST };
    const nearHouse = rectDist(p, s.cabin) < 20;
    if (nearHouse && s.cabin.stage >= 2 && s.cabin.hp < HOUSE_HP[s.cabin.stage]) {
      return { kind: 'house', where: 'cabin', name: `집 수리 (내구도 ${Math.ceil(s.cabin.hp)}/${HOUSE_HP[s.cabin.stage]})`, cost: HOUSE_MEND };
    }
    const hurt = level(s, 'hammer') && closest(s.builds.filter(damaged), p, 26, itemPos);
    if (hurt) return { kind: 'build', ref: hurt, name: `${BUILDS[hurt.type].name} 수리`, cost: patchCost(hurt) };
    const next = CABIN[s.cabin.stage - 1];
    if (nearHouse && next) return { kind: 'cabin', where: 'cabin', name: `${s.cabin.stage + 1}단계 ${next.name} (${next.perk})`, cost: next.cost };
    return null;
  }

  function repair(s) {
    if (s.over || s.popups.length || s.action) return;
    const site = repairSite(s);
    if (!site) return;
    if (!has(s, site.cost)) return deny(s, `필요: ${costText(site.cost)}`);
    const time = site.kind === 'cabin' || site.kind === 'bunker' ? 2.4 : 0.8;
    faceTo(s, site.ref ? itemPos(site.ref) : center(s[site.where]));
    s.action = { kind: 'work', site, left: time, total: time, tick: 0.2 };
  }

  function applyRepair(s, site) {
    if (!has(s, site.cost)) return;
    if (site.kind === 'build') {
      if (!s.builds.includes(site.ref)) return;
      pay(s, site.cost);
      wearDown(s, 'hammer');
      site.ref.hp = Math.min(BUILDS[site.ref.type].hp, site.ref.hp + BUILDS[site.ref.type].hp * 0.5);
      emit(s, 'built', itemPos(site.ref));
      return;
    }
    pay(s, site.cost);
    const other = s.mate && s.mate.action && s.mate.action.site;
    if (other && other.kind === site.kind && site.kind !== 'house') s.mate.action = null;
    const r = s[site.where];
    emit(s, 'built', center(r));
    if (site.kind === 'house') {
      r.hp = Math.min(HOUSE_HP[r.stage], r.hp + 80);
      return;
    }
    if (site.kind === 'bunker') {
      r.open = true;
      popup(s, {
        art: 'hatch', title: '벙커 해치 개방',
        body: '녹슨 해치가 열렸다.\n폭풍도 습격도 닿지 않고, 비도 새지 않는다.\n벽의 정수 펌프에서 깨끗한 물을 마신다.',
      });
      return;
    }
    r.stage++;
    r.hp = HOUSE_HP[r.stage];
    tell(s, `오두막 ${r.stage}단계 · ${STAGE_NAME[r.stage]} 완성`);
    if (r.stage === 2) {
      popup(s, { art: 'house', title: '내 집이 생겼다', body: '문 앞에서 E를 누르면 들어간다.\n임시 지붕은 비와 폭풍이 샌다.\n3단계는 빗물통, 4단계는 벽난로와 텃밭이 생긴다.' });
    } else if (r.stage === 3) {
      tell(s, '집 안 벽에 빗물통이 생겼다. 지붕도 덜 샌다');
      hiddenHatch(s);
    } else {
      tell(s, '벽난로와 텃밭이 생겼다. 이제 지붕이 새지 않는다');
      discover(s);
    }
  }

  function work(s, dt) {
    const a = s.action;
    if (!a) return;
    const reviving = a.kind === 'revive';
    const ground = a.tx !== undefined;
    const stale = ground ? !!groundCheck(s, a.kind, a.tx, a.ty)
      : a.kind === 'crop' ? !a.build.stock || !s.builds.includes(a.build) : a.ref && a.ref.gone;
    if (reviving ? !(s.mate && s.mate.down > 0 && beside(s, 26)) : stale) { s.action = null; return; } // 동료가 먼저 끝냈다
    const buddy = !reviving && s.mate && !s.mate.down && beside(s, HELP);
    const theirs = buddy && buddy.action;
    const both = !!theirs && (a.ref ? theirs.ref === a.ref : !!a.site && !!theirs.site && theirs.site.kind === a.site.kind);
    a.left -= dt * (both ? 2 : buddy ? 1.5 : 1) * (weak(s) ? 0.7 : 1) * (!reviving && s.wear === 'overalls' && !broken(s, 'overalls') ? 1.35 : 1); // 곁에서 거들면 빠르고, 같은 일을 함께 하면 두 배
    if (a.kind === 'node') a.ref.dug = Math.max(a.ref.dug || 0, Math.min(1, 1 - a.left / a.total)); // 손을 떼도 자원에 남는다
    a.tick += dt;
    if (a.tick >= 0.35) {
      a.tick = 0;
      if (reviving) emit(s, 'heal', { x: s.mate.player.x, y: s.mate.player.y });
      else if (ground) emit(s, 'hit', { ...cell(a.tx, a.ty), mat: a.kind === 'fill' ? 'splash' : 'dirt' });
      else {
        const at = a.ref || (a.build ? itemPos(a.build) : a.site.ref ? itemPos(a.site.ref) : { x: center(s[a.site.where]).x, y: s[a.site.where].y + s[a.site.where].h - 8 });
        emit(s, 'hit', { x: at.x, y: at.y, mat: a.ref ? a.ref.type : a.build && a.build.type === 'farm' ? 'bush' : a.build ? 'rock' : 'build', ...(POWERED[a.tool] ? { with: a.tool } : {}) });
      }
    }
    if (a.left > 0) return;
    s.action = null;
    if (s.wear === 'overalls' && (a.kind === 'node' || a.kind === 'crop')) wearDown(s, 'overalls');
    if (reviving) standUp(s);
    else if (ground) reshape(s, a.kind, a.tx, a.ty);
    else if (a.kind === 'node') {
      harvest(s, a.ref, both, a.tool);
      if (POWERED[a.tool]) chain(s, a);
    }
    else if (a.kind === 'crop') reap(s, a.build);
    else applyRepair(s, a.site);
  }

  function chain(s, a) { // 전동 장비는 손이 닿는 다음 것으로 이어 간다
    const kind = NODES[a.ref.type].tool;
    const next = closest(s.nodes.filter(n => !n.gone && NODES[n.type].tool === kind), s.player, 30);
    if (next) interact(s, { kind: 'node', ref: next });
  }
  const yieldOf = (n, tier) => ({
    tree: { wood: 2 + tier }, oldtree: { hardwood: tier, wood: 3 }, rock: { stone: 2 + tier },
    ore: { iron: 1 + tier, stone: 1 }, bush: { [berryOf(n)]: 2, grass: 2 }, branch: { wood: 2 }, pebble: { stone: 2 }, reed: { grass: 3 },
  })[n.type];

  function harvest(s, n, both, tool = NODES[n.type].tool) {
    if (n.gone) return;
    const d = NODES[n.type], tier = !d.tool ? 0 : POWERED[tool] ? 4 : s.tools[tool];
    n.gone = regrowTime(s, d);
    n.dug = 0;
    if (d.tool) wearDown(s, tool);
    if (POWERED[tool]) spendPower(s, POWERED[tool].use);
    if (n.type === 'debris') { gain(s, salvageOf(n), n); return discover(s); }
    if (n.type === 'tree' || n.type === 'oldtree') emit(s, 'fell', { x: n.x, y: n.y });
    const got = yieldOf(n, tier);
    if (both) { got[Object.keys(got)[0]]++; tell(s, '함께 해서 덤을 얻었다'); }
    if (got.hardwood) s.stats.hardwood += got.hardwood;
    gain(s, got, n);
  }

  // ── 발견 이벤트 ───────────────────────────────────────
  function discover(s) {
    if (!s.bag.length) s.bag = ['safe', 'trap', 'note', 'crate'].map(k => [rand(s), k]).sort((a, b) => a[0] - b[0]).map(e => e[1]);
    const kind = s.bag.pop();
    s.events++;
    if (kind === 'safe') {
      const loot = { ...[{ iron: 4 }, { ingot: 2 }, { iron: 2, stone: 4 }][(rand(s) * 3) | 0], page: 1 };
      gain(s, loot, s.player, true);
      popup(s, { art: 'treasure', title: '보물 상자 발견', body: `녹슨 자물쇠를 비틀어 열었다.\n획득: ${listText(loot)}` });
    } else if (kind === 'trap') {
      s.hp = Math.max(1, s.hp - 15);
      gain(s, { iron: 3 }, s.player, true);
      emit(s, 'hurt');
      s.bleed = 20;
      popup(s, { art: 'trap', title: '낡은 덫', body: '발밑에서 덫이 입을 다물었다!\n체력 -15 · 피가 난다 · 철 조각 3 획득' });
    } else if (kind === 'crate') {
      const loot = { cooked: 2, rope: 2, bandage: 2 };
      gain(s, loot, s.player, true);
      popup(s, { art: 'treasure', title: '보물 상자', body: `누군가 남긴 상자다.\n획득: ${listText(loot)}` });
    } else {
      const loot = { berry: 3, ...(rand(s) < 0.6 ? { page: 1 } : {}) };
      gain(s, loot, s.player, true);
      const unknown = !s.known.cabin ? 'cabin' : !s.known.bunker ? 'bunker' : null;
      let hint = '“설계도 조각 세 장이면 강철 도구를 연구할 수 있다.”';
      if (unknown) {
        mark(s, unknown);
        hint = (unknown === 'cabin' ? '“오두막은 아직 서 있다. 지붕부터 덮어라.”' : '“해치는 철괴와 나무를 원한다.”') + '\n화면 가장자리의 표시가 그 방향을 가리킨다.';
      }
      popup(s, { art: 'note', title: '희귀 씨앗과 쪽지', body: `획득: ${listText(loot)}\n\n${hint}` });
    }
  }

  function hiddenHatch(s) {
    s.events++;
    const loot = { page: 2, stew: 2 };
    gain(s, loot, s.player, true);
    if (!s.bunker.open) mark(s, 'bunker');
    popup(s, {
      art: 'note', title: '숨겨진 지하 해치',
      body: `마룻바닥 아래 해치가 열렸다.\n획득: ${listText(loot)}\n\n◆ 생존자의 쪽지\n“일곱째 밤에 북풍과 함께 그것들이 몰려온다. 내가 못 간 벙커를 표시해 둔다.”`,
    });
  }

  // ── 제작·연구 ─────────────────────────────────────────
  function recipeState(s, id) {
    const r = RECIPES[id] || BUILDS[id];
    if (!isKnown(s, id)) {
      if (r.pages && s.inv.page < r.pages) return { known: false, why: `설계도 조각 ${s.inv.page}/${r.pages}` };
      if (!station(s, 'bench')) return { known: false, why: '작업대 곁에서 연구' };
      return has(s, r.study) ? { known: false, learn: true } : { known: false, why: '연구 재료 부족' };
    }
    if (r.tool) {
      const [kind, tier] = r.tool;
      if (s.tools[kind] >= tier) return { known: true, owned: true, why: '보유 중' };
      if (s.tools[kind] < tier - 1) return { known: true, why: `${TOOLS[kind][tier - 1]} 먼저` };
    }
    if (r.station && !station(s, r.station)) return { known: true, why: `${STATION_NAME[r.station]} 곁에서` };
    if (r.give && full(s, r.give)) return { known: true, why: '더 담을 수 없다' };
    if (!has(s, r.cost)) return { known: true, why: SALVAGE.some(k => r.cost[k] > s.inv[k]) ? '재료 부족 · 전선·기판·셀·타이어는 잔해와 보급 상자에서 나온다' : '재료 부족' };
    return { known: true, ok: true };
  }

  function research(s, id) {
    if (s.over || !recipeState(s, id).learn) return false;
    const r = RECIPES[id] || BUILDS[id];
    pay(s, r.study);
    s.learned[id] = 1;
    emit(s, 'learn', { x: s.player.x, y: s.player.y });
    tell(s, `제작법 터득: ${r.name}`);
    return true;
  }

  function craft(s, id) {
    if (s.over || s.popups.length) return false;
    const state = recipeState(s, id);
    if (!state.ok) return deny(s, state.why || '아직 제작법을 모른다');
    const r = RECIPES[id];
    pay(s, r.cost);
    if (r.tool) {
      s.tools[r.tool[0]] = r.tool[1];
      if (LIFE[r.tool[0]]) s.used[r.tool[0]] = 0; // 새로 만든 것은 새것
    } else s.inv[r.give] = r.n ? Math.min(cap(s), s.inv[r.give] + r.n) : s.inv[r.give] + 1;
    if (r.tool && CLOTHES.includes(r.tool[0])) s.wear = r.tool[0]; // 만든 옷은 바로 입는다
    if (r.tool && RIDES[r.tool[0]]) mount(s, r.tool[0]); // 만든 탈것은 바로 탄다
    if (r.give === 'battery') s.power = Math.min(POWER_MAX, s.power + PACK); // 새 배터리는 조금 차 있다
    if (id === 'ingot') s.stats.ingots++;
    s.stats.crafted++;
    emit(s, 'craft', { x: s.player.x, y: s.player.y });
    const [kind, tier] = r.tool || [];
    tell(s, kind === 'bag' ? `${r.name} 완성 · 재료마다 ${CAPS[tier]}개까지`
      : CLOTHES.includes(kind) ? `${r.name} 완성 · 바로 입었다`
      : kind === 'bow' ? `${r.name} 완성 · 아래 도구 칸에서 들고 E로 쏜다. 화살이 필요하다`
        : kind === 'hoe' || kind === 'shovel' ? `${r.name} 완성 · 아래 도구 칸에서 들고 E`
          : RIDES[kind] ? `${r.name} 완성 · 바로 올라탔다. V로 타고 내린다`
            : POWERED[kind] ? `${r.name} 완성 · 배터리가 있으면 알아서 쓴다`
              : r.give === 'battery' ? `${r.name} 완성 · 배터리 +${PACK}` : `${r.name} 완성`);
    return true;
  }
  function mount(s, kind) { // '' = 내리기. 굴착기를 들고 있었으면 내려놓는다
    s.ride = kind;
    if (kind && s.held === 'shovel' && s.tools.shovel > 1) s.held = '';
  }

  // 수리 비용 = 만들 때 든 재료의 3분의 1
  const mendCost = (s, k) => {
    const r = Object.values(RECIPES).find(r => r.tool && r.tool[0] === k && r.tool[1] === s.tools[k]);
    if (r.mend) return r.mend; // 전동 장비는 닳는 부품만 간다
    return Object.fromEntries(Object.entries(r.cost).map(([item, n]) => [item, Math.ceil(n / 3)]));
  };
  function fixTool(s, k) {
    if (s.over || s.popups.length || !lifeOf(s, k) || !s.used[k]) return false;
    // 망치는 어디서나 고친다: 작업대를 지으려면 망치가 있어야 해서 막히지 않게
    if (k !== 'hammer' && !station(s, 'bench')) return deny(s, '작업대 곁에서 수리한다');
    const cost = mendCost(s, k);
    if (!has(s, cost)) return deny(s, `필요: ${costText(cost)}`);
    pay(s, cost);
    s.used[k] = 0;
    emit(s, 'craft', { x: s.player.x, y: s.player.y });
    toast(s, `${TOOLS[k][s.tools[k]]} 수리 완료`);
    return true;
  }

  const mendState = (s, k) => {
    const cost = mendCost(s, k), bench = k === 'hammer' || station(s, 'bench');
    return { cost, ok: !!bench && has(s, cost), why: bench ? '' : '작업대 곁에서 수리한다' };
  };

  // 전체 수리: 닳은 도구(망치 먼저), 부서진 건축물, 집. 건축물은 멀리 있어도 고치고 망치는 닳지 않는다
  function mendPlan(s) {
    const jobs = [];
    for (const k of ['hammer', ...Object.keys(LIFE).filter(k => k !== 'hammer')]) {
      if (lifeOf(s, k) && s.used[k]) jobs.push({ cost: mendCost(s, k), can: () => k === 'hammer' || station(s, 'bench'), run: () => { s.used[k] = 0; } });
    }
    for (const b of s.builds.filter(damaged)) {
      const max = BUILDS[b.type].hp;
      for (let hp = b.hp; hp < max; hp += max * 0.5) jobs.push({ what: b, cost: patchCost(b), can: () => level(s, 'hammer'), run: () => { b.hp = Math.min(max, b.hp + max * 0.5); } });
    }
    const full = s.cabin.stage >= 2 ? HOUSE_HP[s.cabin.stage] : 0;
    for (let hp = s.cabin.hp; hp < full; hp += 80) jobs.push({ what: s.cabin, cost: HOUSE_MEND, can: () => true, run: () => { s.cabin.hp = Math.min(full, s.cabin.hp + 80); } });
    const cost = {};
    for (const j of jobs) for (const [item, n] of Object.entries(j.cost)) cost[item] = (cost[item] || 0) + n;
    return { jobs, cost, count: new Set(jobs.map(j => j.what || j)).size, ok: jobs.some(j => j.can() && has(s, j.cost)) };
  }
  function mendAll(s) {
    if (s.over || s.popups.length) return false;
    const { jobs, count, cost } = mendPlan(s);
    if (!count) return deny(s, '수리할 것이 없다');
    const left = new Set();
    let done = 0;
    for (const j of jobs) {
      if (!j.can() || !has(s, j.cost)) { left.add(j.what || j); continue; }
      pay(s, j.cost);
      j.run();
      done++;
    }
    if (!done) return deny(s, has(s, cost) ? '작업대 곁이나 망치가 필요하다' : `필요: ${costText(cost)}`);
    emit(s, 'craft', { x: s.player.x, y: s.player.y });
    toast(s, left.size ? `${count - left.size}개 수리 · ${left.size}개는 재료나 작업대가 모자라다` : `${count}개 수리 완료`);
    return true;
  }

  function eat(s) {
    if (s.over || s.popups.length) return;
    if (s.bleed > 0 && s.inv.bandage > 0) {
      s.inv.bandage--;
      s.bleed = 0;
      s.hp = clamp(s.hp + 6, 0, maxHp(s));
      emit(s, 'bandage', { x: s.player.x, y: s.player.y });
      return toast(s, '붕대를 감아 피를 멈췄다');
    }
    const hungry = s.food < 92 || s.hp < maxHp(s) - 12 || s.temp < 85 || (s.inv.stew > 0 && s.hydration < 85);
    const meals = [['stew', 70, 35, 30], ['grilled', 42, 16, 10], ['cooked', 30, 8, 8]];
    const meal = meals.find(([k]) => s.inv[k] > 0);
    // 추우면 불꽃열매, 목마르면 머루, 배고프면 있는 것부터
    const berry = s.temp < 70 && s.inv.ember ? 'ember' : s.hydration < 70 && s.inv.grape ? 'grape' : s.food < 95 ? BERRIES.find(k => s.inv[k]) : null;
    if (meal && hungry) {
      const [k, food, hp, temp] = meal;
      s.inv[k]--;
      s.food = clamp(s.food + food);
      s.hp = clamp(s.hp + hp, 0, maxHp(s));
      s.temp = clamp(s.temp + temp);
      if (k === 'stew') s.hydration = clamp(s.hydration + 30);
      emit(s, 'eat');
      toast(s, `${ITEMS[k]} 먹었다`.replace('스튜 먹', '스튜를 먹').replace('구이 먹', '구이를 먹'));
    } else if (berry) {
      const b = BERRY_FOOD[berry];
      s.inv[berry]--;
      s.food = clamp(s.food + b.food);
      s.hydration = clamp(s.hydration + b.water);
      s.temp = clamp(s.temp + b.temp);
      emit(s, 'eat');
      toast(s, `${ITEMS[berry]}를 먹었다${b.note}`);
    } else toast(s, s.bleed > 0 ? '붕대가 없다. 제작(C)에서 풀 4개로 만든다' : meal || owns(s, 'berry') ? '아직 배부르다' : '먹을 것이 없다');
  }

  function drink(s, clean) {
    if (s.hydration >= 95) return toast(s, '목이 마르지 않다');
    s.hydration = clamp(s.hydration + (clean ? 60 : 40));
    emit(s, 'eat');
    if (!clean && rand(s) < 0.2) {
      s.hp = Math.max(1, s.hp - 8);
      emit(s, 'hurt');
      return toast(s, '강물을 마시고 배탈이 났다. 집의 빗물통이 안전하다');
    }
    toast(s, clean ? '깨끗한 물을 마셨다' : '강물을 마셨다');
  }

  // ── 낚시 ──────────────────────────────────────────────
  function cast(s, tx, ty) {
    if (!level(s, 'rod') || s.water[key(tx, ty)] !== WATER) return;
    if (full(s, 'fish')) return deny(s, fullText(s, 'fish'));
    faceTo(s, cell(tx, ty));
    s.goal = null;
    s.fishing = { phase: 'wait', t: (2 + rand(s) * 4) / s.tools.rod, tx, ty };
    emit(s, 'splash', cell(tx, ty));
  }

  function reel(s) {
    const f = s.fishing;
    if (!f) return;
    s.fishing = null;
    if (f.phase !== 'bite') return;
    const roll = rand(s), big = s.tools.rod > 1;
    const loot = roll < 0.52 ? { fish: 1 } : roll < 0.74 ? { fish: 2 } : roll < 0.82 ? { fish: big ? 4 : 2 }
      : roll < 0.89 ? { iron: 2 } : roll < 0.95 ? { wood: 3, rope: 1 } : { page: 1 };
    if (loot.fish) s.stats.fish += loot.fish;
    emit(s, 'splash', cell(f.tx, f.ty));
    wearDown(s, 'rod');
    gain(s, loot);
    if (loot.page) toast(s, '유리병 속에 설계도 조각이 들어 있었다');
  }

  function fishingTick(s, dt) {
    const f = s.fishing;
    if (!f) return;
    f.t -= dt;
    if (f.t > 0) return;
    if (f.phase === 'wait') {
      f.phase = 'bite';
      f.t = 1 + 0.25 * s.tools.rod;
      emit(s, 'bite');
    } else {
      s.fishing = null;
      toast(s, '물고기를 놓쳤다');
    }
  }

  // ── 건설 ──────────────────────────────────────────────
  function placeCheck(s, type, tx, ty) {
    const d = BUILDS[type];
    if (!isKnown(s, type)) return '작업대에서 먼저 연구해야 한다';
    if (type !== 'campfire' && !level(s, 'hammer')) return broken(s, 'hammer') ? worn(s, 'hammer') : '망치가 필요하다 (제작 C)';
    if (s.inside ? !d.in : !d.out) return s.inside ? '밖에 놓는 것이다' : '집 안에 놓는 것이다';
    if (s.inside) {
      const [w, h] = roomSize(s);
      if (tx < 0 || ty < 0 || tx >= w || ty >= h) return '방 밖이다';
      if (tx === w >> 1 && ty >= h - 2) return '문 앞은 비워 둬야 한다';
      if (s[s.inside].items.some(i => i.tx === tx && i.ty === ty && !!BUILDS[i.type].floor === !!d.floor)) return '이미 무언가 있다';
      if (d.solid && bodies(s).some(q => q.inside === s.inside && tileKey(q.player) === key(tx, ty))) return '내가 서 있는 자리다';
    } else {
      if (tx < 1 || ty < 1 || tx > MAP - 2 || ty > MAP - 2) return '지도 밖이다';
      const c = cell(tx, ty), k = key(tx, ty);
      if (dist(c, s.player) > 72) return '너무 멀다';
      if (d.water ? !s.water[k] : s.water[k] === WATER) return d.water ? '물 위에만 놓을 수 있다' : '물 위에는 놓을 수 없다';
      if (s.grid.has(k)) return '이미 무언가 있다';
      const n = s.at.get(k);
      if (n && !n.gone) return '자원이 가로막고 있다';
      if (!d.flat) { // 길은 문 앞까지 깔 수 있다
        for (const r of [s.cabin, s.bunker]) {
          if (c.x > r.x - 8 && c.x < r.x + r.w + 8 && c.y > r.y - 4 && c.y < r.y + r.h + 14) return '건물과 너무 가깝다';
        }
      }
      if (type === 'flag' && owned(s, s.region[k])) return '이미 개척한 땅이다';
      if (d.land && !owned(s, s.region[k])) return '개척한 땅에만 놓는다. 깃발을 먼저 꽂자';
      if (type === 'quarry' && s.biome[k] !== ROCKY) return '바위산 땅에만 지을 수 있다';
      if (type === 'sapling' && s.biome[k] === SAND && !s.soil[k]) return '모래땅은 삽이나 괭이로 파야 나무가 자란다';
      if (d.solid && (bodies(s).some(q => !q.inside && tileKey(q.player) === k) || s.mobs.some(m => tileKey(m) === k))) return '누군가 서 있는 자리다';
    }
    if (!has(s, d.cost)) return `재료 부족: ${costText(d.cost)}`;
    return null;
  }

  function place(s, type, tx, ty) {
    if (s.over || s.popups.length) return false;
    const why = placeCheck(s, type, tx, ty);
    if (why) return deny(s, why);
    const d = BUILDS[type];
    pay(s, d.cost);
    if (type !== 'campfire') wearDown(s, 'hammer');
    if (s.inside) s[s.inside].items.push({ type, tx, ty });
    else {
      const b = { type, tx, ty, hp: d.hp, cd: 0 };
      if (type === 'campfire') b.fuel = 240;
      if (type === 'generator') b.fuel = 0;
      if (d.every) Object.assign(b, { grow: 0, stock: 0, half: 0 });
      s.builds.push(b);
      s.grid.set(key(tx, ty), b);
      if (type === 'fence' || type === 'wall' || type === 'gate') s.stats.fences++;
      if (type === 'flag') pioneer(s, b);
    }
    emit(s, 'place', cell(tx, ty));
    return true;
  }

  function dropBuild(s, b) {
    s.builds.splice(s.builds.indexOf(b), 1);
    s.grid.delete(key(b.tx, b.ty));
  }

  function removeAt(s, tx, ty) {
    if (s.over || s.popups.length) return false;
    if (s.inside) {
      const items = s[s.inside].items;
      const at = items.filter(i => i.tx === tx && i.ty === ty).sort((a, b) => !!BUILDS[a.type].floor - !!BUILDS[b.type].floor)[0];
      if (!at) return deny(s, '치울 가구가 없다');
      items.splice(items.indexOf(at), 1);
      gain(s, BUILDS[at.type].cost, s.player, true); // 실내 가구는 전부 돌려받는다
      s.hp = Math.min(s.hp, maxHp(s));
    } else {
      const b = s.grid.get(key(tx, ty));
      if (!b || dist(cell(tx, ty), s.player) > 72) return deny(s, '철거할 것이 없다');
      if (b.type === 'flag') return deny(s, '개척 깃발은 뽑지 않는다');
      if (b.type === 'bridge' && bodies(s).some(q => !q.inside && tileKey(q.player) === key(tx, ty))) return deny(s, '밟고 선 다리는 뺄 수 없다');
      dropBuild(s, b);
      const half = Object.fromEntries(Object.entries(BUILDS[b.type].cost).map(([k, n]) => [k, n >> 1]).filter(([, n]) => n));
      if (Object.keys(half).length) gain(s, half, s.player, true);
    }
    emit(s, 'break', cell(tx, ty));
    return true;
  }

  const expandCost = s => (s.inside && s[s.inside].level < 3 ? EXPAND[s.inside][s[s.inside].level - 1] : null);

  function expand(s) {
    const cost = expandCost(s);
    if (!cost) return false;
    if (!level(s, 'hammer')) return deny(s, broken(s, 'hammer') ? worn(s, 'hammer') : '망치가 필요하다');
    if (!has(s, cost)) return deny(s, `필요: ${costText(cost)}`);
    pay(s, cost);
    s[s.inside].level++;
    Object.assign(s.player, doorIn(s));
    emit(s, 'built', s.player);
    toast(s, '방이 넓어졌다');
    return true;
  }

  function restyle(s, what) {
    if (!s.inside) return;
    s[s.inside][what] = (s[s.inside][what] + 1) % 3;
    emit(s, 'place', s.player);
  }

  // ── 실내 ──────────────────────────────────────────────
  function enter(s, where) {
    if (!canEnter(s, where)) return;
    s.out = { x: s.player.x, y: s.player.y };
    s.inside = where;
    s.action = s.goal = s.fishing = null;
    Object.assign(s.player, doorIn(s), { walk: 0 });
    s.player.y -= 8;
    s.face = [0, -1];
    emit(s, 'enter');
    const sky = clock(s.t);
    if (where === 'cabin' && s.cabin.stage === 2 && (sky.rain || sky.storm)) toast(s, '지붕이 샌다. 3단계로 고치면 덜 샌다');
  }

  function leave(s) {
    if (!s.inside) return;
    const where = s.inside;
    Object.assign(s.player, doorOut(s, where), { walk: 0 });
    s.inside = s.out = null;
    s.action = s.goal = null;
    s.face = [0, 1];
    emit(s, 'enter');
  }

  function sleep(s) {
    const c = clock(s.t);
    if (!c.night) return toast(s, '아직 잘 시간이 아니다');
    if (c.storm) return toast(s, '폭풍 소리에 잠들 수 없다');
    if (s.mobs.some(hostile) || s.raid.length) return toast(s, '밖에 무언가 있다. 물리치기 전에는 잘 수 없다');
    if (s.mate && (s.mate.down || s.mate.inside !== s.inside)) return toast(s, '동료도 같은 곳 안에 있어야 잠들 수 있다');
    if (s.mate) Object.assign(s.mate, { hp: maxHp(s), temp: 100, food: clamp(s.mate.food - 15), hydration: clamp(s.mate.hydration - 15), bleed: 0, action: null });
    s.t = c.day * CYCLE;
    s.hp = maxHp(s);
    s.temp = 100;
    s.food = clamp(s.food - 15);
    s.hydration = clamp(s.hydration - 15);
    s.bleed = 0;
    emit(s, 'sleep');
    cultivate(s, c.left); // 자는 동안에도 자란다
    charge(s, c.left, c);
    dawn(s, clock(s.t));
  }

  // ── 전투 ──────────────────────────────────────────────
  const attackPower = s => { const t = usable(s); return power(t, weapon(t, s.held)); };

  const hostile = m => !MOBS[m.type].wild || !!m.angry; // 사냥감은 먼저 덤비지 않는다
  const bow = s => (s.held === 'bow' && BOW[level(s, 'bow')]) || null; // 활을 들었고 쓸 수 있으면 그 성능

  function hurtMob(s, m, damage) {
    m.hp -= damage;
    if (m.hp > 0 || !s.mobs.includes(m)) return;
    s.mobs.splice(s.mobs.indexOf(m), 1);
    const d = MOBS[m.type];
    if (!d.wild) s.stats.kills++;
    if (m.type !== 'ghoul' || rand(s) < 0.5) gain(s, d.drop, m);
    emit(s, 'die', { x: m.x, y: m.y });
    if (m.type === 'boss') toast(s, `${d.name}를 쓰러뜨렸다!`);
  }

  function attack(s, m) {
    if (s.atkCd > 0 || s.inside) return;
    const aim = bow(s), shot = !!aim && s.inv.arrow > 0;
    if (aim && !shot && dist(m, s.player) >= 27) { // 가까우면 다른 무기로 친다
      s.atkCd = 1; // 누르고 있어도 안내가 쏟아지지 않게
      return deny(s, '화살이 없다. 제작(C)의 재료·음식에서 만든다');
    }
    s.atkCd = shot ? aim.every : 0.38;
    s.swing = 0.3;
    s.shooting = shot; // 화면이 활 자세를 그릴지
    faceTo(s, m);
    s.combo = s.comboT > 0 ? s.combo + 1 : 1;
    s.comboT = COMBO_WINDOW;
    const team = !!s.mate && !!m.struck && m.struck.by !== s.turn && s.t - m.struck.at < 1.5; // 동료와 번갈아 치면 협공
    m.struck = { by: s.turn, at: s.t };
    const crit = s.combo % 3 === 0, damage = Math.round((shot ? aim.dmg : attackPower(s)) * (crit ? 2 : 1) * (team ? 1.5 : 1)); // 이어 맞히면 세 번째가 치명타
    const d = dist(m, s.player) || 1, heavy = m.type === 'golem' || m.type === 'boss';
    const push = (shot ? (heavy ? 6 : 30) : heavy ? 20 : 80) * (crit ? 1.8 : 1);
    m.stun = (heavy ? 0.08 : 0.35) * (crit ? 1.6 : 1) * (shot ? 0.5 : 1);
    m.kx = ((m.x - s.player.x) / d) * push;
    m.ky = ((m.y - s.player.y) / d) * push;
    if (m.type === 'boar') m.angry = true;
    if (m.type === 'deer') m.scared = 4;
    const used = shot ? 'bow' : weapon(usable(s), s.held);
    if (shot) {
      s.inv.arrow--;
      s.shots.push({ x: s.player.x, y: s.player.y, z: 30, tx: m.x, ty: m.y - 4, t: 0.15, arrow: 1 });
      emit(s, 'arrow', { x: s.player.x, y: s.player.y });
    }
    emit(s, 'hit', { x: m.x, y: m.y, mat: 'mob', damage, crit, team, id: m.id, blade: used === 'sword' ? s.tools.sword : 0, ...(POWERED[used] ? { with: used } : {}) });
    hurtMob(s, m, damage);
    if (['sword', 'bow', 'axe', 'pick', 'hammer', 'saw', 'drill'].includes(used)) wearDown(s, used);
    if (POWERED[used]) spendPower(s, 1);
  }

  function damageBuild(s, b, amount) {
    b.hp -= amount * diffOf(s).harm;
    emit(s, 'bash', cell(b.tx, b.ty));
    if (b.hp > 0) return;
    dropBuild(s, b);
    emit(s, 'break', cell(b.tx, b.ty));
  }

  function damageHouse(s, amount) {
    const r = s.cabin;
    r.hp -= amount * diffOf(s).harm;
    emit(s, 'bash', { x: r.x + r.w / 2, y: r.y + r.h - 6 });
    if (s.t - (s.alarmAt || -99) > 12) {
      s.alarmAt = s.t;
      toast(s, '집이 공격받고 있다!');
    }
    if (r.hp > 0) return;
    r.stage--;
    r.hp = HOUSE_HP[r.stage] * 0.5;
    emit(s, 'break', center(r));
    toast(s, `집이 부서졌다. ${STAGE_NAME[r.stage]} 상태로 돌아갔다`);
    if (r.stage < 2) for (const who of [0, 1]) as(s, who, () => { if (s.inside === 'cabin') leave(s); });
  }

  function addMob(s, type, x, y, week = 0) {
    const hp = Math.round(MOBS[type].hp * (1 + week * 0.35) * (MOBS[type].wild ? 1 : diffOf(s).tough));
    const m = { id: ++s.mobId, type, x, y, hp, max: hp, cd: 1, stun: 0, kx: 0, ky: 0, walk: 0, flip: false, side: rand(s) < 0.5 ? 1 : -1 };
    s.mobs.push(m);
    return m;
  }

  function spawn(s, type) {
    const p = outside(s), base = s.cabin.stage >= 2 ? center(s.cabin) : p;
    const week = ((clock(s.t).day - 1) / WIN_DAY) | 0;
    for (let tries = 0; tries < 20; tries++) {
      const a = rand(s) * Math.PI * 2, d = 190 + rand(s) * 80;
      const x = base.x + Math.cos(a) * d, y = base.y + Math.sin(a) * d;
      if (blocked(s, x, y, 'mob') || bodies(s).some(q => Math.hypot(x - spot(q).x, y - spot(q).y) < 120)) continue;
      addMob(s, type, x, y, week);
      return true;
    }
    return false;
  }

  // 낮에는 사람 둘레에 사슴·멧돼지가 조금씩 돌아다닌다 (가죽)
  function stock(s) {
    s.mobs = s.mobs.filter(m => !MOBS[m.type].wild || bodies(s).some(q => dist(spot(q), m) < 600));
    if (s.mobs.filter(m => MOBS[m.type].wild).length >= WILD_MAX) return;
    const from = spot(bodies(s)[(rand(s) * bodies(s).length) | 0]);
    for (let tries = 0; tries < 20; tries++) {
      const a = rand(s) * Math.PI * 2, d = 150 + rand(s) * 130;
      const x = from.x + Math.cos(a) * d, y = from.y + Math.sin(a) * d;
      if (blocked(s, x, y, 'mob') || bodies(s).some(q => Math.hypot(x - spot(q).x, y - spot(q).y) < 130)) continue;
      addMob(s, rand(s) < 0.65 ? 'deer' : 'boar', x, y);
      return;
    }
  }

  function strike(s, q, dmg, bleed = true) { // 적이나 화살이 사람을 맞힌다
    const who = q === s ? s.turn : 1 - s.turn;
    if (q.safe > 0) { emit(s, 'miss', { who, x: q.player.x, y: q.player.y }); return false; }
    const armored = q.wear === 'armor' && !broken(s, 'armor');
    q.hp = clamp(q.hp - dmg * diffOf(s).harm * (armored ? 0.65 : 1), 0, maxHp(s));
    q.fishing = null;
    emit(s, 'hurt', { who });
    if (armored) wearDown(s, 'armor');
    if (bleed && rand(s) < (armored ? 0.2 : 0.35)) {
      if (!(q.bleed > 0)) emit(s, 'toast', { text: '피가 난다! 붕대를 감자 (F)', who });
      q.bleed = 20;
    }
    return true;
  }

  const screens = (s, x, y) => { // 화살·거미줄을 막는 것: 돌담, 집, 바위, 나무
    const k = key((x / TILE) | 0, (y / TILE) | 0), b = s.grid.get(k), n = s.at.get(k);
    if (b && b.type === 'wall') return true;
    if ([s.cabin, s.bunker].some(r => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h)) return true;
    return !!n && !n.gone && !!NODES[n.type].solid && Math.hypot(n.x - x, n.y - y) < 8;
  };
  const clearShot = (s, a, b) => {
    const n = Math.ceil(dist(a, b) / 6);
    for (let i = 1; i < n; i++) if (screens(s, a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n)) return false;
    return true;
  };

  function loose(s, m, q, shoot) {
    const dx = q.player.x - m.x, dy = q.player.y - m.y, len = Math.hypot(dx, dy) || 1;
    s.arrows.push({ x: m.x, y: m.y, vx: (dx / len) * shoot.speed, vy: (dy / len) * shoot.speed, t: (shoot.range + 30) / shoot.speed, dmg: shoot.dmg || MOBS[m.type].dmg, web: shoot.web || 0 });
    emit(s, shoot.web ? 'web' : 'arrow', { x: m.x, y: m.y });
  }

  function volley(s, dt) {
    for (const a of [...s.arrows]) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.t -= dt;
      const q = bodies(s).find(p => !p.inside && !p.down && Math.hypot(p.player.x - a.x, p.player.y - a.y) < 8);
      if (q && strike(s, q, a.dmg, !a.web) && a.web) {
        q.web = a.web;
        emit(s, 'toast', { text: '거미줄에 걸렸다! 잠시 느려진다', who: q === s ? s.turn : 1 - s.turn });
      }
      if (q || a.t <= 0 || screens(s, a.x, a.y)) s.arrows.splice(s.arrows.indexOf(a), 1);
    }
  }

  // 목표 쪽으로 한 걸음. 막으면 옆으로 돈다. smash 면 건축물 앞에서 멈추고 무엇이 막았는지 돌려준다
  function advance(s, m, goal, dt, speed, smash) {
    const d = MOBS[m.type], dx = goal.x - m.x, dy = goal.y - m.y, len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len, step = speed * dt, reach = d.r * 0.6;
    if (d.fly) { m.x = clamp(m.x + ux * step, 8, SIZE - 8); m.y = clamp(m.y + uy * step, 8, SIZE - 8); return null; }
    const hit = blocked(s, m.x + ux * (step + reach), m.y + uy * (step + reach), 'mob');
    if (!hit) { m.x += ux * step; m.y += uy * step; return null; }
    if (smash && (hit.build || (hit.house === s.cabin && s.cabin.stage >= 2))) return hit;
    const sx = -uy * m.side, sy = ux * m.side; // 나무·바위·물은 옆으로 돌아간다
    if (!blocked(s, m.x + sx * (step + reach), m.y + sy * (step + reach), 'mob')) { m.x += sx * step; m.y += sy * step; }
    else m.side = -m.side;
    return null;
  }

  function siege(s, m, hit) {
    m.cd = 1.4;
    if (hit.build) damageBuild(s, hit.build, MOBS[m.type].bite);
    else damageHouse(s, MOBS[m.type].bite);
  }

  function detonate(s, m) {
    const d = MOBS[m.type], { range } = d.boom;
    s.mobs.splice(s.mobs.indexOf(m), 1);
    emit(s, 'boom', { x: m.x, y: m.y });
    for (const b of [...s.builds]) {
      if (!BUILDS[b.type].flat && b.type !== 'flag' && b.type !== 'bridge' && dist(itemPos(b), m) < range) damageBuild(s, b, d.bite);
    }
    if (s.cabin.stage >= 2 && rectDist(m, s.cabin) < range / 2) damageHouse(s, d.bite);
    for (const q of bodies(s)) if (!q.inside && !q.down && dist(q.player, m) < range) strike(s, q, d.dmg);
  }

  // 폭발 벌레: 가장 가까운 건축물이나 사람에게 붙어 도화선을 태운 뒤 터진다. 그 전에 잡으면 터지지 않는다
  function creep(s, m, dt, open, house) {
    if (m.fuse > 0) {
      if ((m.fuse -= dt) <= 0) detonate(s, m);
      return;
    }
    const lures = [...s.builds.filter(b => BUILDS[b.type].solid).map(itemPos), ...open.map(q => q.player), ...(house ? [center(s.cabin)] : [])];
    const goal = closest(lures, m, Infinity) || outside(s);
    m.flip = goal.x < m.x;
    const light = () => { m.fuse = MOBS[m.type].boom.fuse; emit(s, 'fuse', { x: m.x, y: m.y }); };
    if (dist(m, goal) < 15 || (house && rectDist(m, s.cabin) < 8)) return light();
    if (advance(s, m, goal, dt, MOBS[m.type].speed, true)) light();
  }

  function roam(s, m, dt, q, near) { // 사냥감
    const d = MOBS[m.type];
    if (m.angry && q) { // 화난 멧돼지
      if (near < d.r + 9) {
        if (m.cd <= 0) { m.cd = 1.6; strike(s, q, d.dmg); }
        return;
      }
      if (near < 200) return void advance(s, m, q.player, dt, d.speed, false);
      m.angry = false;
    }
    m.scared = Math.max(0, (m.scared || 0) - dt);
    if (m.type === 'deer' && q && (near < 56 || m.scared > 0)) {
      return void advance(s, m, { x: m.x * 2 - q.player.x, y: m.y * 2 - q.player.y }, dt, d.speed, false);
    }
    if ((m.rest = (m.rest || 0) - dt) <= 0) {
      m.rest = 1.5 + rand(s) * 3;
      m.heading = rand(s) < 0.45 ? rand(s) * Math.PI * 2 : null;
    }
    if (m.heading != null) advance(s, m, { x: m.x + Math.cos(m.heading) * 20, y: m.y + Math.sin(m.heading) * 20 }, dt, d.speed * 0.3, false);
  }

  function prowl(s, dt) {
    const house = s.cabin.stage >= 2;
    const open = bodies(s).filter(q => !q.inside && !q.down);
    for (const m of [...s.mobs]) {
      const d = MOBS[m.type];
      m.cd -= dt;
      m.walk += dt;
      if (m.stun > 0) {
        m.stun -= dt;
        if (d.fly || !blocked(s, m.x + m.kx * dt, m.y + m.ky * dt, 'mob')) { m.x += m.kx * dt; m.y += m.ky * dt; }
        continue;
      }
      let q = null, near = Infinity;
      for (const o of open) { const gap = dist(m, o.player); if (gap < near) { near = gap; q = o; } }
      if (d.wild) { roam(s, m, dt, q, near); continue; }
      if (d.boom) { creep(s, m, dt, open, house); continue; }
      if (d.shoot && q && near < d.shoot.range && clearShot(s, m, q.player)) {
        m.flip = q.player.x < m.x;
        if ((m.scd = (m.scd ?? 1) - dt) <= 0) { m.scd = d.shoot.every; loose(s, m, q, d.shoot); }
        if (near >= d.r + 9 && near < d.shoot.range * 0.8) continue; // 거리를 두고 선다
      }
      const chase = !!q && (m.type === 'wolf' || d.fly || near < (d.shoot ? d.shoot.range : 76) || !house);
      const goal = chase ? q.player : house ? center(s.cabin) : outside(s);
      m.flip = goal.x < m.x;
      if (near < d.r + 9) {
        if (m.cd <= 0) { m.cd = 1.5; strike(s, q, d.dmg); }
        continue;
      }
      // 나는 것은 담을 넘어 집 지붕까지 온다
      const hit = d.fly && !chase && house && rectDist(m, s.cabin) < 6 ? { house: s.cabin } : advance(s, m, goal, dt, d.speed, true);
      if (hit && m.cd <= 0) siege(s, m, hit);
      if (m.type === 'wolf') { // 늑대는 불빛 안으로 못 들어온다
        for (const f of s.builds) {
          if (f.type !== 'campfire' || f.fuel <= 0) continue;
          const c = itemPos(f);
          if (dist(m, c) < 40) {
            const a = Math.atan2(m.y - c.y, m.x - c.x);
            m.x = c.x + Math.cos(a) * 40;
            m.y = c.y + Math.sin(a) * 40;
          }
        }
      }
    }
  }

  function defenses(s, dt) {
    s.shots = s.shots.filter(q => (q.t -= dt) > 0);
    for (const b of [...s.builds]) {
      const c = itemPos(b), { gun } = BUILDS[b.type];
      if (b.type === 'spikes') {
        const on = s.mobs.filter(m => !MOBS[m.type].fly && dist(m, c) < 6 + MOBS[m.type].r);
        if (!on.length) continue;
        for (const m of on) hurtMob(s, m, 5 * dt);
        b.hp -= 2.5 * dt;
        if (b.hp <= 0) dropBuild(s, b);
      } else if (gun) {
        if ((b.cd -= dt) > 0) continue;
        const m = closest(s.mobs.filter(hostile), c, gun.range);
        if (!m) continue;
        b.cd = gun.every;
        s.shots.push({ x: c.x, y: c.y - gun.high, z: gun.z, big: gun.big || 0, tx: m.x, ty: m.y - 4, t: 0.15 });
        emit(s, 'shot');
        hurtMob(s, m, gun.dmg);
      } else if (b.type === 'firepot') { // 적이 밟으면 둘레를 한꺼번에 태운다. 나는 것도 탄다
        if ((b.cd -= dt) > 0 || !s.mobs.some(m => hostile(m) && dist(m, c) < 18)) continue;
        b.cd = 7;
        emit(s, 'boom', { x: c.x, y: c.y });
        for (const m of s.mobs.filter(m => hostile(m) && dist(m, c) < 34)) hurtMob(s, m, 8);
      }
    }
  }

  // ── 시간 진행 ─────────────────────────────────────────
  function dodge(s, move = { x: 0, y: 0 }) {
    if (s.over || s.popups.length || s.dodgeCd > 0) return false;
    const [x, y] = move.x || move.y ? [move.x, move.y] : s.face;
    const len = Math.hypot(x, y) || 1;
    s.dash = { x: x / len, y: y / len, t: DODGE.time };
    s.safe = DODGE.safe;
    s.dodgeCd = DODGE.cool;
    s.action = s.goal = s.fishing = null;
    emit(s, 'dodge', { x: s.player.x, y: s.player.y });
    return true;
  }

  function slide(s, dx, dy) { // 벽과 물에 막히면 그 축만 멈춘다
    const p = s.player;
    const free = s.inside ? (x, y) => !roomBlocked(s, x, y) : (x, y) => !blocked(s, x, y, 'player');
    const stuck = !s.inside && !free(p.x, p.y); // 끼었을 때는 빠져나올 수 있게
    if (stuck || free(p.x + dx, p.y)) p.x += dx;
    if (stuck || free(p.x, p.y + dy)) p.y += dy;
  }
  const footing = s => { // 발밑에 따른 빠르기: 길 > 다리·맨땅 > 늪·모래·여울
    if (s.inside) return 1;
    const k = tileKey(s.player), b = s.grid.get(k);
    if (b && (b.type === 'road' || b.type === 'bridge')) return b.type === 'road' ? ROAD : 1;
    return s.water[k] === FORD && !b ? 0.625 : s.soil[k] ? 1 : BIOMES[s.biome[k]].pace;
  };
  const pace = (s, speed) => (weak(s) ? 0.75 : 1) * (s.web > 0 ? 0.5 : 1) * speed * footing(s);
  const facing = (dx, dy) => (Math.abs(dx) >= Math.abs(dy) * 0.8 ? [Math.sign(dx), 0] : [0, Math.sign(dy)]);
  const boost = s => { // 탈것: 밖에서만, 전기로 가는 것은 배터리가 있을 때만
    const r = RIDES[s.ride];
    return !r || s.inside || (r.drain && !(s.power > 0)) ? 1 : r.speed;
  };
  function glide(s, dx, dy) { // 빨라도 벽을 건너뛰지 않게 잘게 나눠 옮긴다
    const n = Math.ceil(Math.hypot(dx, dy) / 5) || 1;
    for (let i = 0; i < n; i++) slide(s, dx / n, dy / n);
  }

  function walk(s, dt, move) {
    const p = s.player;
    let { x: dx, y: dy } = move, speed = 64;
    if (s.dash) {
      ({ x: dx, y: dy } = s.dash);
      speed = DODGE.speed;
      if ((s.dash.t -= dt) <= 0) s.dash = null;
    } else if (dx || dy) { s.goal = null; s.action = null; s.fishing = null; }
    else if (s.goal) {
      const g = s.goal;
      if (g.target ? inReach(s, g.target) : Math.hypot(g.x - p.x, g.y - p.y) < 3) {
        s.goal = null;
        if (g.target) interact(s, g.target);
      } else { dx = g.x - p.x; dy = g.y - p.y; }
    }
    const len = Math.hypot(dx, dy);
    if (!len) { p.walk = 0; return; }
    const ride = s.dash ? 1 : boost(s);
    let k = (pace(s, speed) * ride * dt) / Math.max(1, len);
    if (s.goal && !s.dash) k = Math.min(k, 1); // 빨리 달려도 누른 곳을 지나치지 않게
    const ox = p.x, oy = p.y;
    glide(s, dx * k, dy * k);
    if (ride > 1) spendPower(s, RIDES[s.ride].drain * dt);
    s.face = facing(dx, dy);
    p.walk += dt;
    if (!s.inside) { // 춥거나 뜨거운 땅에 들어서는 순간 알린다
      const now = zoneAt(s, p);
      if (now !== zoneAt(s, { x: ox, y: oy }) && BIOMES[now]?.warn) toast(s, BIOMES[now].warn);
    }
    if (s.inside) {
      const door = doorIn(s), [, h] = roomSize(s);
      if (dy > 0 && p.y > h * TILE - 5 && Math.abs(p.x - door.x) < 8) return leave(s);
    }
    if (s.goal && Math.hypot(p.x - ox, p.y - oy) < 20 * dt) {
      s.goal.stuck = (s.goal.stuck || 0) + dt;
      if (s.goal.stuck > 0.4) s.goal = null;
    }
  }

  function survive(s, dt, c) {
    const home = !!s.inside, max = maxHp(s);
    const nearHouse = !home && s.cabin.stage >= 2 && rectDist(s.player, s.cabin) < 26;
    const leaky = s.cabin.hp < HOUSE_HP[s.cabin.stage] * 0.4 ? 0.25 : 0;
    const shelter = s.inside === 'cabin' ? LEAK[s.cabin.stage] : home ? 0 : nearHouse ? Math.min(1, SHELTER[s.cabin.stage] + leaky) : 1;
    const dressed = k => s.wear === k && !broken(s, k);
    let cold = c.storm ? 2.6 : c.night ? 0.7 : 0;
    if (c.rain && !dressed('raincoat')) cold += 0.4;
    const zone = home ? -1 : zoneAt(s, s.player);
    if (zone === SNOW) cold += 1.5;
    if (dressed('coat')) cold *= 0.5;
    if (dressed('raincoat') && c.storm) cold *= 0.75;
    let heat = 0;
    if (litFire(s)) heat = c.storm && shelter === 1 ? 1.6 : 5; // 폭풍 속 노천 불은 약해진다
    if (home) heat = station(s, 'fire') ? 6 : s.inside === 'bunker' ? 2 : [0, 0, 1.5, 3, 3][s.cabin.stage];
    if (nearHouse && s.cabin.stage === 4) heat = 5;
    if (!c.night && !c.rain) heat = Math.max(heat, 0.8);
    if (s.mate && !s.mate.down && beside(s, HUDDLE)) heat += 2.5; // 붙어 있으면 서로의 온기
    s.temp = clamp(s.temp + (heat - cold * shelter) * dt);
    s.food = clamp(s.food - 0.2 * diffOf(s).need * dt);
    const dry = s.hydration;
    s.hydration = clamp(s.hydration - 0.25 * diffOf(s).need * dt);
    if (dry >= 25 && s.hydration < 25) toast(s, '목이 마르다. 물가나 빗물통에서 마시자');
    let hp = 0;
    if (s.hydration <= 0) hp -= 1.5;
    if (s.bleed > 0) { s.bleed = Math.max(0, s.bleed - dt); hp -= 0.6; }
    if (s.temp <= 0) hp -= 4; else if (s.temp < 25) hp -= 0.5;
    if (s.food <= 0) hp -= 1.2;
    if (c.storm) hp -= 1.7 * shelter * (dressed('raincoat') ? 0.6 : 1);
    if (zone === VOLCANO) {
      hp -= 0.7;
      if (Math.floor(s.t / 2) !== Math.floor((s.t - dt) / 2)) emit(s, 'sear', { x: s.player.x, y: s.player.y });
    }
    const soaked = c.storm && s.inside === 'cabin' && shelter > 0.3; // 폭풍이 새는 집에서는 낫지 않는다
    if (s.temp > 50 && s.food > 40 && s.hydration > 30 && !s.bleed && !soaked && zone !== VOLCANO) hp += home ? 1.2 : 0.4;
    s.hp = clamp(s.hp + hp * dt, 0, max);
  }

  function regrow(s, dt) {
    for (const n of s.nodes) {
      if (n.gone > 0 && (n.gone -= dt) <= 0) n.gone = bodies(s).some(q => dist(n, spot(q)) < 26) || s.grid.has(tileKey(n)) ? 8 : 0; // 발밑·건축물 위에선 안 자란다
    }
    for (const b of s.builds) if (b.type === 'campfire') b.fuel = Math.max(0, b.fuel - dt);
  }

  const raidPlan = (s, day) => { // 오늘 밤에 올 적 { 종류: 수 }
    const k = (1 + (((day - 1) / WIN_DAY) | 0) * 0.5) * (s.mate ? 1.5 : 1) * diffOf(s).raid;
    return Object.fromEntries(Object.entries(RAIDS[(day - 1) % WIN_DAY]).map(([t, n]) => [t, Math.round(n * k)]));
  };
  const newFoes = day => (day > WIN_DAY ? [] : Object.keys(RAIDS[day - 1]).filter(t => MOBS[t].tip && !RAIDS.slice(0, day - 1).some(r => r[t])));

  function nightfall(s, c) {
    s.mobs = s.mobs.filter(m => !MOBS[m.type].wild); // 사냥감은 밤에 숨는다
    // 종류를 섞어 몰려오게 하되 군주는 맨 뒤에
    s.raid = Object.entries(raidPlan(s, c.day)).flatMap(([type, n]) => Array(n).fill(type))
      .map(t => [t === 'boss' ? 2 : rand(s), t]).sort((a, b) => a[0] - b[0]).map(e => e[1]);
    s.raidGap = (NIGHT * 0.55) / Math.max(1, s.raid.length);
    s.raidTimer = 5;
    emit(s, 'howl');
    toast(s, c.storm ? '한파 폭풍과 함께 대습격이 시작된다!' : c.rain ? '비 내리는 밤. 무언가 다가온다…' : '해가 졌다. 울타리를 점검하자');
  }

  function dawn(s, c) {
    s.mobs = s.mobs.filter(m => MOBS[m.type].wild);
    s.raid = [];
    s.arrows = [];
    for (const q of bodies(s)) if (q.wear === 'coat' || q.wear === 'raincoat') wearDown(s, q.wear);
    // 아침마다 새 잔해가 드러난다
    for (let n = 0, tries = 0; n < diffOf(s).scrap && tries < 120; tries++) {
      const tx = 1 + ((rand(s) * (MAP - 2)) | 0), ty = 1 + ((rand(s) * (MAP - 2)) | 0);
      if (!canSeed(s, tx, ty) || s.grid.has(key(tx, ty)) || dist(cell(tx, ty), outside(s)) < 160) continue;
      sprout(s, 'debris', tx, ty);
      n++;
    }
    toast(s, (c.day % WIN_DAY === 0 ? '폭풍의 날이 밝았다. 해가 지면 몰려온다.' : `${c.day}일째 아침이 밝았다`)
      + newFoes(c.day).map(t => ` · 오늘 밤 새 적 ${MOBS[t].name}: ${MOBS[t].tip}`).join(''));
    if (s.cabin.stage >= 4) {
      gain(s, { berry: 1, grape: 1, ember: 1, grass: 2 });
      tell(s, '텃밭에서 열매와 풀을 거뒀다');
    }
    emit(s, 'dawn');
  }

  function finish(s, win) {
    if (s.over) return;
    const ending = !win ? '불씨가 꺼졌다' : s.inside === 'bunker' ? '폭풍 완벽 방어' : s.cabin.stage === 4 ? '강화 거점 생존' : '간신히 살아남다';
    s.over = { win, ending, stage: s.cabin.stage, bunker: s.bunker.open, events: s.events, time: s.t, day: clock(s.t).day, kills: s.stats.kills, fish: s.stats.fish, comfort: comfort(s) };
    for (const q of bodies(s)) q.action = q.goal = q.fishing = null;
    s.popups = [];
    emit(s, win ? 'win' : 'lose');
  }

  function keepGoing(s) {
    if (!s.over || !s.over.win) return;
    s.over = null;
    for (const q of bodies(s)) if (q.down) Object.assign(q, { down: 0, hp: 30 });
    dawn(s, clock(s.t));
  }

  // ── 보급 낙하 ─────────────────────────────────────────
  // 걸어서 닿을 수 있는 칸만 고른다
  function reachable(s, from) {
    const open = (tx, ty) => tx > 0 && ty > 0 && tx < MAP - 1 && ty < MAP - 1 && !blocked(s, tx * TILE + 8, ty * TILE + 8, 'player');
    const seen = new Set([tileKey(from)]), queue = [tileKey(from)];
    for (let i = 0; i < queue.length; i++) {
      const tx = queue[i] % MAP, ty = (queue[i] / MAP) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = key(tx + dx, ty + dy);
        if (!seen.has(k) && open(tx + dx, ty + dy)) { seen.add(k); queue.push(k); }
      }
    }
    return queue;
  }

  function dropSupply(s) {
    const from = outside(s);
    const spots = reachable(s, from).map(k => cell(k % MAP, (k / MAP) | 0))
      .filter(c => dist(c, from) > 130 && dist(c, from) < 300 && !s.water[tileKey(c)] && !s.grid.has(tileKey(c)));
    if (!spots.length) return;
    const c = spots[(rand(s) * spots.length) | 0];
    s.crate = { x: c.x, y: c.y, fall: DROP_FALL };
    toast(s, '하늘에서 보급이 떨어진다! 붉은 연기를 따라가자');
    emit(s, 'drop');
  }

  function openCrate(s) {
    const c = s.crate;
    if (!c || c.fall > 0) return;
    s.crate = null;
    const together = !!s.mate && !s.mate.down && !s.mate.inside && dist(s.mate.player, c) < 48;
    const loot = {
      iron: 2 + ((rand(s) * 3) | 0), rope: 1 + ((rand(s) * 2) | 0), bandage: 1, wire: 2, cell: 2, board: 1, tire: 1,
      ...(rand(s) < 0.5 ? { cooked: 2 } : { stew: 1 }),
      ...(rand(s) < 0.35 ? { page: 1 } : {}),
      ...(clock(s.t).day >= 4 && rand(s) < 0.5 ? { ingot: 2 } : {}),
    };
    if (together) for (const k in loot) loot[k] *= 2;
    s.stats.crates = (s.stats.crates || 0) + 1; // 이전 저장에는 없는 값
    emit(s, 'open', { x: c.x, y: c.y });
    gain(s, loot, s.player, true);
    const how = together ? '둘이 함께 뚜껑을 열어 두 배를 건졌다.' : s.mate ? '낙하산에 실린 상자를 열었다.\n동료가 곁에 있었다면 두 배였다.' : '낙하산에 실린 상자를 열었다.';
    popup(s, { art: 'treasure', title: '하늘에서 온 보물 상자', body: `${how}\n획득: ${listText(loot)}` });
  }

  // ── 목표 안내 ─────────────────────────────────────────
  const GOALS = [
    ['나뭇가지와 조약돌을 주워 모으기', s => s.tools.axe || (s.inv.wood >= 3 && s.inv.stone >= 3)],
    ['제작(C)에서 돌도끼 만들기', s => s.tools.axe],
    ['풀과 밧줄로 천 가방 만들어 담는 양 늘리기', s => s.tools.bag],
    ['돌곡괭이 만들기', s => s.tools.pick],
    ['안개 속의 낡은 오두막 찾기', s => s.known.cabin],
    ['오두막에 임시 지붕 올리기', s => s.cabin.stage >= 2],
    ['망치를 만들고 작업대 세우기 (건설 B)', s => s.tools.hammer && s.builds.some(b => b.type === 'bench')],
    ['울타리를 6칸 둘러 밤 습격에 대비하기', s => s.stats.fences >= 6],
    ['다른 땅에 개척 깃발 꽂기 (건설 B)', s => s.builds.some(b => b.type === 'flag')],
    ['길을 6칸 깔아 빠르게 다니기', s => s.builds.filter(b => b.type === 'road').length >= 6],
    ['작업대에서 낚싯대를 연구해 물고기 잡기', s => s.stats.fish > 0],
    ['화로를 짓고 철괴 만들기', s => s.stats.ingots > 0],
    ['철도끼를 만들어 고목 베기', s => s.stats.hardwood > 0],
    ['집 안을 꾸며 아늑함 8 이상 만들기', s => comfort(s) >= 8],
    ['벙커 해치 열기', s => s.bunker.open],
    ['7일째 밤의 폭풍과 대습격 버티기', s => s.won],
    ['부품을 모아 전기톱 만들기', s => s.tools.saw],
    ['AI 채집 로봇을 놓아 자동으로 모으기', s => s.builds.some(b => b.type === 'robot')],
  ];
  const goalText = s => (GOALS[s.step] ? GOALS[s.step][0] : '자유롭게 짓고 살아남기');

  function tick(s, dt, move, c) { // 한 사람의 몫
    s.atkCd -= dt;
    s.swing -= dt;
    s.dodgeCd -= dt;
    s.safe -= dt;
    s.comboT -= dt;
    if (s.down) { // 음수 = 살릴 때를 놓쳤다
      if (s.down > 0 && (s.down -= dt) <= 0) s.down = -1;
      return;
    }
    if (s.hp <= 0) return; // 0이 된 체력은 저절로 차지 않는다
    walk(s, dt, move);
    if (s.web > 0) s.web = Math.max(0, s.web - dt);
    scavenge(s);
    work(s, dt);
    fishingTick(s, dt);
    survive(s, dt, c);
    if (!s.inside) {
      reveal(s, s.player.x, s.player.y, vision(c));
      findSites(s);
    }
  }

  function collapse(s) { // 혼자면 끝, 둘이면 쓰러졌다가 동료가 일으킨다
    if (!s.mate) {
      if (s.hp <= 0) finish(s, false);
      return;
    }
    for (const who of [0, 1]) as(s, who, () => {
      if (s.hp > 0 || s.down) return;
      Object.assign(s, { hp: 0, down: DOWN, action: null, goal: null, fishing: null, dash: null });
      s.player.walk = 0;
      emit(s, 'down', { x: s.player.x, y: s.player.y });
      emit(s, 'toast', { text: '쓰러졌다. 동료를 기다리자' });
      emit(s, 'toast', { text: '동료가 쓰러졌다! 곁에서 행동(E)으로 살리자', who: 1 - who });
    });
    if (s.down < 0 || s.mate.down < 0 || (s.down && s.mate.down)) finish(s, false);
  }

  function update(s, dt, move = { x: 0, y: 0 }, mateMove = { x: 0, y: 0 }) {
    if (s.over || s.popups.length || s.paused) return;
    s.world = true;
    const was = clock(s.t);
    s.t += dt;
    if (!s.won && s.t >= END) s.t = END;
    const c = clock(s.t);
    if (c.night && !was.night) nightfall(s, c);
    if (!c.night && was.night && !(s.t === END && !s.won)) dawn(s, c);
    if (c.rain && !was.rain && !c.night) toast(s, '먹구름이 몰려온다. 곧 폭풍이다.');
    if (!c.night && !was.night && was.left > 30 && c.left <= 30) {
      toast(s, `곧 해가 진다. 오늘 밤: ${Object.entries(raidPlan(s, c.day)).map(([t, n]) => `${MOBS[t].name} ${n}`).join(' · ')}`);
    }
    if (!c.night && (s.wildT -= dt) <= 0) {
      s.wildT = 12;
      stock(s);
    }
    if (s.raid.length && (s.raidTimer -= dt) <= 0) {
      const type = s.raid.shift();
      if (!spawn(s, type)) s.raid.push(type);
      s.raidTimer = s.raidGap;
    }
    if (!c.night && !c.storm && c.day !== s.crateDay && s.t - (c.day - 1) * CYCLE >= DROP_AT) {
      s.crateDay = c.day;
      dropSupply(s);
    }
    if (s.crate && s.crate.fall > 0 && (s.crate.fall -= dt) <= 0) emit(s, 'thud', { x: s.crate.x, y: s.crate.y });
    [move, mateMove].forEach((m, who) => as(s, who, () => tick(s, dt, m, c)));
    prowl(s, dt);
    volley(s, dt);
    defenses(s, dt);
    regrow(s, dt);
    cultivate(s, dt);
    cure(s);
    charge(s, dt, c);
    robots(s, dt);
    for (const b of s.builds) if (b.type === 'torch' || BUILDS[b.type].gun) { const p = itemPos(b); if (!b.lit) { reveal(s, p.x, p.y, 56); b.lit = 1; } }
    if (s.ping && (s.ping.t -= dt) <= 0) s.ping = null;
    while (GOALS[s.step] && GOALS[s.step][1](s)) {
      s.step++;
      emit(s, 'goal');
    }
    collapse(s);
    if (!s.over && !s.won && s.t >= END) {
      finish(s, true);
      s.won = true;
    }
    s.world = false;
  }

  // ── 조작 ──────────────────────────────────────────────
  // 두 사람의 조작은 모두 command() 로 들어온다. 친구가 보낸 값은 믿지 않는다.
  const at = (list, i) => (Number.isInteger(i) ? list[i] : null);
  const vec = m => ({ x: clamp(Number(m && m.x) || 0, -1, 1), y: clamp(Number(m && m.y) || 0, -1, 1) });
  const whole = v => (Number.isInteger(v) ? v : -1);

  // 누른 대상을 보낼 수 있는 값으로 바꾸고, 받은 쪽은 자기 세계에서 다시 찾는다
  function pack(s, tg) {
    if (!tg) return null;
    const { kind, where, ref, tx, ty } = tg;
    if (kind === 'node') return { kind, i: s.nodes.indexOf(ref) };
    if (kind === 'mob') return { kind, id: ref.id };
    if (kind === 'bed' || kind === 'station' || kind === 'fuel' || kind === 'crop') return s.inside ? { kind, i: s[s.inside].items.indexOf(ref) } : { kind, tx: ref.tx, ty: ref.ty };
    return { kind, where, tx, ty };
  }
  function unpack(s, d) {
    if (!d || typeof d !== 'object') return null;
    const { kind, where, tx, ty } = d;
    if (kind === 'exit') return s.inside ? { kind } : null;
    if (kind === 'revive') return { kind };
    if (kind === 'tap' || kind === 'hearth') return s.inside ? { kind } : null;
    if (kind === 'bed' || kind === 'station' || kind === 'fuel' || kind === 'crop') {
      const ref = s.inside ? at(s[s.inside].items, d.i) : s.grid.get(key(whole(tx), whole(ty)));
      const fits = ref && (kind === 'bed' ? ref.type === 'bed' : kind === 'fuel' ? Object.hasOwn(FUEL, ref.type) : kind === 'crop' ? ref.stock > 0 : true);
      return fits ? { kind, ref } : null;
    }
    if (s.inside) return null;
    if (kind === 'node' || kind === 'mob' || kind === 'crate') {
      const ref = kind === 'node' ? at(s.nodes, d.i) : kind === 'mob' ? s.mobs.find(m => m.id === d.id) : s.crate;
      return ref ? { kind, ref } : null;
    }
    if (kind === 'enter' || kind === 'site') return where === 'cabin' || where === 'bunker' ? { kind, where } : null;
    return ['cast', 'drink', 'till', 'dig', 'fill'].includes(kind) && Number.isInteger(tx) && Number.isInteger(ty) && tx >= 0 && ty >= 0 && tx < MAP && ty < MAP ? { kind, tx, ty } : null;
  }

  const COMMANDS = {
    act: s => interact(s),
    hold: s => { // 행동 버튼을 누르고 있을 때: 되풀이해도 되는 일만 (문을 들락거리지 않게)
      const tg = nearby(s);
      if (tg && ['node', 'mob', 'site', 'revive', 'crop', 'till', 'dig', 'fill'].includes(tg.kind)) interact(s, tg);
    },
    reel: s => interact(s, { kind: 'reel' }),
    goal: (s, x, y, desc) => {
      const target = unpack(s, desc);
      if ((desc && !target) || (target && target.ref && s.action && s.action.ref === target.ref)) return;
      s.action = null;
      s.goal = { x: clamp(Number(x) || 0, 0, SIZE), y: clamp(Number(y) || 0, 0, SIZE), target };
    },
    dodge: (s, move) => dodge(s, vec(move)),
    eat: s => eat(s),
    repair: s => repair(s),
    craft: (s, id) => Object.hasOwn(RECIPES, id) && craft(s, id),
    research: (s, id) => (Object.hasOwn(RECIPES, id) || Object.hasOwn(BUILDS, id)) && research(s, id),
    place: (s, type, tx, ty) => Object.hasOwn(BUILDS, type) && place(s, type, whole(tx), whole(ty)),
    remove: (s, tx, ty) => removeAt(s, whole(tx), whole(ty)),
    expand: s => expand(s),
    restyle: (s, what) => (what === 'floor' || what === 'wallc') && restyle(s, what),
    outfit: (s, i) => { if (outfitOk(i)) s.outfit = i; },
    equip: (s, kind) => { // '' = 자동. 든 것을 바꾸면 하던 일은 멈춘다
      if (kind !== '' && !(HAND.includes(kind) && s.tools[kind])) return false;
      s.held = kind;
      if (kind === 'shovel' && s.tools.shovel > 1) s.ride = ''; // 굴착기로 갈아탄다
      s.action = s.goal = s.fishing = null;
      return true;
    },
    ride: (s, kind) => {
      if (kind !== '' && !(typeof kind === 'string' && Object.hasOwn(RIDES, kind) && s.tools[kind])) return false;
      mount(s, kind);
      emit(s, 'mount', { x: s.player.x, y: s.player.y });
      return true;
    },
    mend: (s, kind) => typeof kind === 'string' && Object.hasOwn(LIFE, kind) && fixTool(s, kind),
    mendAll: s => mendAll(s),
    diff: (s, i) => {
      if (!at(LEVELS, i) || s.diff === i) return false;
      s.diff = i;
      tell(s, '난이도: ' + LEVELS[i].name);
      return true;
    },
    wear: (s, kind) => { if (kind === '' || (CLOTHES.includes(kind) && s.tools[kind])) s.wear = kind; },
    ping: s => ping(s),
    ok: s => { s.popups.shift(); },
    pause: (s, on) => { // 둘이면 둘 다 멈추고, 누구든 다시 시작한다
      if (on === true && (s.over || s.popups.length)) return false;
      s.paused = on === true;
      return true;
    },
    keep: s => keepGoing(s),
    chat: (s, text) => { // 둘이 할 때의 한 줄 말. 보낸 글은 믿지 않고 다듬는다
      if (!s.mate || typeof text !== 'string') return false;
      const line = text.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, CHAT_MAX);
      if (line) emit(s, 'chat', { text: line, by: s.turn, who: null, where: null });
      return !!line;
    },
  };
  const WHILE_DOWN = ['ok', 'ping', 'outfit', 'wear', 'keep', 'chat', 'pause', 'diff'], WHILE_PAUSED = ['pause', 'chat'];
  function command(s, who, name, ...args) {
    if (!Object.hasOwn(COMMANDS, name) || (s.paused && !WHILE_PAUSED.includes(name))) return false;
    return as(s, who, () => (s.down && !WHILE_DOWN.includes(name) ? false : COMMANDS[name](s, ...args)));
  }

  // ── 손님 화면 ─────────────────────────────────────────
  // 계산은 방장이 한다. 손님은 같은 seed 의 세계에 결과만 덮어쓰고, 제 걸음만 미리 그린다.
  const person = (s, q) => ({
    ...pick(q, OWN), goal: null,
    action: q.action && { kind: q.action.kind, tool: q.action.tool, left: q.action.left, total: q.action.total, tick: q.action.tick, tx: q.action.tx, ty: q.action.ty, node: q.action.ref ? s.nodes.indexOf(q.action.ref) : -1 },
  });
  const SHARED = ['t', 'paused', 'inv', 'tools', 'learned', 'shots', 'crate', 'popups', 'over', 'ping', 'step', 'stats', 'known', 'drops', 'used', 'arrows', 'power', 'sod', 'diff'];
  // 캐다 만 자원 [번호, 캔 비율]
  const dugs = s => s.nodes.flatMap((n, i) => (n.dug && !n.gone ? [[i, Math.round(n.dug * 100) / 100]] : []));
  const snapshot = s => ({
    ...pick(s, SHARED), me: person(s, s.mate), mate: person(s, s),
    cabin: pick(s.cabin, HOME), bunker: pick(s.bunker, HOME),
    builds: s.builds.map(b => ({ type: b.type, tx: b.tx, ty: b.ty, hp: Math.ceil(b.hp), ...('fuel' in b ? { fuel: Math.ceil(b.fuel) } : {}), ...('stock' in b ? { stock: b.stock, half: b.half } : {}), ...(b.bot ? { bot: { x: Math.round(b.bot.x), y: Math.round(b.bot.y), state: b.bot.state } } : {}) })),
    mobs: s.mobs, extra: s.extra,
    gone: s.nodes.flatMap((n, i) => (n.gone ? [[i, Math.sign(n.gone)]] : [])),
    dug: dugs(s),
    explored: packBits(s.explored), soil: packBits(s.soil), filled: packBits(s.filled),
  });
  const drain = s => { for (let k = 0; k < MAP * MAP; k++) if (s.filled[k]) s.water[k] = 0; }; // 메운 칸은 물이 아니다

  function overlay(s, q, d) { // 한 사람을 덮어쓴다. 위치는 목표로만 두고 follow() 가 따라간다
    const { player, face, action, ...rest } = d;
    const jump = q.player.hx === undefined || q.inside !== rest.inside;
    Object.assign(q, rest, { face: q.face || face, action: action && { ...action, ref: action.node >= 0 ? s.nodes[action.node] : null } });
    Object.assign(q.player, { hx: player.x, hy: player.y, hw: player.walk, hf: face });
    if (jump) { Object.assign(q.player, { x: player.x, y: player.y }); q.face = face; }
  }
  function apply(s, d) { // 바뀐 값만 온다
    Object.assign(s, pick(d, SHARED));
    for (const k in s.inv) s.inv[k] = Number(s.inv[k]) || 0;
    if (d.cabin) Object.assign(s.cabin, d.cabin);
    if (d.bunker) Object.assign(s.bunker, d.bunker);
    if (d.builds) {
      s.builds = d.builds.filter(b => Object.hasOwn(BUILDS, b.type));
      s.grid = new Map(s.builds.map(b => [key(b.tx, b.ty), b]));
    }
    if (d.extra) for (const e of d.extra.slice(s.extra.length)) { addNode(s, e.type, e.tx, e.ty); s.extra.push(e); }
    if (d.gone) {
      const gone = new Map(d.gone);
      s.nodes.forEach((n, i) => { n.gone = gone.get(i) || 0; });
    }
    if (d.dug) {
      const dug = new Map(d.dug);
      s.nodes.forEach((n, i) => { n.dug = dug.get(i) || 0; });
    }
    if (d.explored) s.explored = unpackBits(d.explored);
    if (d.soil) s.soil = unpackBits(d.soil);
    if (d.filled) { s.filled = unpackBits(d.filled); drain(s); }
    if (d.mobs) {
      const old = new Map(s.mobs.map(m => [m.id, m]));
      s.mobs = d.mobs.filter(m => Object.hasOwn(MOBS, m.type)).map(m => {
        const o = old.get(m.id);
        return o ? Object.assign(o, m, { x: o.x, y: o.y, hx: m.x, hy: m.y }) : { ...m, hx: m.x, hy: m.y };
      });
    }
    if (d.me) overlay(s, s, d.me);
    if (d.mate) {
      s.mate = s.mate || { player: {} };
      overlay(s, s.mate, d.mate);
    }
  }
  function follow(s, dt, move) { // 매 프레임: 받은 위치로 부드럽게, 내 걸음은 바로
    const k = Math.min(1, dt * 14), p = s.player;
    const ease = o => { o.x += (o.hx - o.x) * k; o.y += (o.hy - o.y) * k; };
    s.mobs.forEach(ease);
    for (const a of s.arrows) { a.x += a.vx * dt; a.y += a.vy * dt; } // 다음 소식이 올 때까지 날아간다
    if (!s.paused) for (const q of [s, s.mate]) if (q?.action?.left > 0) q.action.left -= dt; // 일하는 동작도 끊기지 않게
    if (s.mate) { ease(s.mate.player); s.mate.player.walk = s.mate.player.hw; s.mate.face = s.mate.player.hf; }
    if (p.hx === undefined) return;
    const moving = !s.down && !s.over && !s.paused && !s.popups.length && (move.x || move.y || s.dash);
    if (moving) {
      const { x, y } = s.dash || move;
      const step = (pace(s, s.dash ? DODGE.speed : 64) * (s.dash ? 1 : boost(s)) * dt) / Math.max(1, Math.hypot(x, y));
      glide(s, x * step, y * step);
      s.face = facing(x, y);
      p.walk += dt;
      s.still = 0;
      if (Math.hypot(p.hx - p.x, p.hy - p.y) > 40) ease(p); // 방장과 크게 어긋나면 당긴다
    } else if ((s.still = (s.still || 0) + dt) > 0.25) { // 멈춘 직후엔 방장이 뒤따라올 시간을 준다
      ease(p);
      p.walk = p.hw;
      s.face = p.hf;
    } else p.walk = 0;
  }

  // ── 저장 ──────────────────────────────────────────────
  const SAVED = ['rs', 't', 'hp', 'food', 'temp', 'hydration', 'bleed', 'inv', 'tools', 'learned', 'player', 'face', 'inside', 'out', 'extra', 'builds', 'known',
    'mobs', 'raid', 'raidGap', 'raidTimer', 'mobId', 'bag', 'events', 'stats', 'step', 'won', 'outfit', 'held', 'wear', 'crate', 'crateDay', 'web', 'used', 'drops', 'curing', 'power', 'ride', 'sod', 'diff'];
  const HOME = ['stage', 'hp', 'level', 'items', 'floor', 'wallc', 'open'];
  const pick = (o, names) => Object.fromEntries(names.filter(k => k in o).map(k => [k, o[k]]));

  function save(s) {
    return JSON.stringify({
      v: 4, seed: s.seed, map: s.map, ...pick(s, SAVED), ...(s.down ? { hp: 1 } : {}), cabin: pick(s.cabin, HOME), bunker: pick(s.bunker, HOME),
      gone: s.nodes.flatMap((n, i) => (n.gone ? [[i, Math.round(n.gone) || Math.sign(n.gone)]] : [])),
      dug: dugs(s),
      explored: packBits(s.explored), soil: packBits(s.soil), filled: packBits(s.filled),
    });
  }

  function load(text) {
    let d;
    try { d = JSON.parse(text); } catch { return null; }
    if (!d || d.v !== 4) return null; // 3 이전은 작은 지도라 이어 갈 수 없다
    const s = create(d.seed, d.map === 2 ? 2 : 1);
    const blank = s.inv, none = s.tools, fresh = s.used;
    Object.assign(s, pick(d, SAVED));
    s.inv = { ...blank, ...s.inv }; // 예전 저장에 없는 물건·도구는 0
    s.tools = { ...none, ...s.tools };
    s.used = { ...fresh, ...s.used };
    if (!Array.isArray(s.drops)) s.drops = [];
    Object.assign(s.cabin, d.cabin);
    Object.assign(s.bunker, d.bunker);
    for (const e of s.extra) addNode(s, e.type, e.tx, e.ty);
    for (const [i, gone] of d.gone) if (s.nodes[i]) s.nodes[i].gone = gone;
    for (const [i, v] of d.dug || []) if (s.nodes[i]) s.nodes[i].dug = v;
    s.explored = unpackBits(d.explored);
    if (d.soil) s.soil = unpackBits(d.soil);
    if (d.filled) { s.filled = unpackBits(d.filled); drain(s); }
    if (!d.curing) s.filled.forEach((v, k) => { if (v && !s.soil[k]) s.curing.push({ k, at: s.t + CURE }); }); // 예전에 메운 칸도 비옥해진다
    if (!d.sod) s.soil.forEach((v, k) => { if (v) s.sod[k] = s.t; }); // 예전에 간 땅도 이제부터 잔디가 자란다
    s.grid = new Map(s.builds.map(b => [key(b.tx, b.ty), b]));
    return s;
  }

  return {
    TILE, MAP, SIZE, DAY, CYCLE, STORM_AT, END, WATER, FORD, DODGE, DROP_FALL, CHAT_MAX,
    ITEMS, DESC, BERRIES, berryOf, owns, SALVAGE, POWERED, POWER_MAX, RIDES, powered, boost, TOOLS, RECIPES, BUILDS, NODES, MOBS, STAGE_NAME, HOUSE_HP, BIOMES, owned, land, HAND, CLOTHES, cap, weapon, groundCheck, LIFE, broken, level, usable, condition, mendCost, mendState, mendPlan, SOD, sodStage, hostile,
    forecast: s => raidPlan(s, clock(s.t).day), LEVELS,
    clock, vision, create, update, interact, repair, repairSite, craft, research, recipeState, isKnown, eat, nearby,
    place, placeCheck, removeAt, expand, expandCost, restyle, roomSize, doorIn, doorOut, canEnter, enter, leave, fixtures, fixtureX,
    comfort, maxHp, attackPower, goalText, keepGoing, save, load, has, costText, rectDist, dodge,
    join, part, command, pack, snapshot, apply, follow,
  };
})();
if (typeof module !== 'undefined') module.exports = RE;

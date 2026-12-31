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
  const AURA = 56; // 직업 오라가 닿는 거리

  // 땅: pace = 걷는 빠르기, wild = 처음 흩어진 자원(칸당 확률), fresh = 개척하면 새로 생기는 자원(개수)
  const MEADOW = 0, FOREST = 1, ROCKY = 2, SWAMP = 3, SAND = 4, SNOW = 6, VOLCANO = 8;
  const YARD = 48;
  const NOWHERE = -10000; // 아직 짓지 않은 거점의 자리: 지도 밖이라 어떤 것과도 닿지 않는다
  const LOT = { cabin: 3, bunker: 2 }; // 거점 터의 한 변 (칸)
  const EMOTES = { heart: '좋아', laugh: '하하', cry: '흑흑', angry: '화나', thumb: '최고', help: '도와줘' };
  const MUSH = 190; // 버섯 재배상이 다 자라는 시간(초)
  const YARD_COZY = 96; // 거점에서 이만큼 안에 놓은 것은 마당이라 아늑함에 든다
  // 바닥: 칸마다 한 겹(s.paving). 건축물이 아니라서 위에 가구를 놓을 수 있다. 삽으로 다진(dirt) 칸 위에만 깐다
  const PAVE = { dirt: 1, gravel: 2, stone: 3, deck: 4, concrete: 5, lawn: 6 };
  // 마당 구역: 첫 줄(기준)에서 ZONE_R 안에 나머지가 모이면 생긴다. ground = 그 바닥 위라야 센다('loose' 인 것은 안 본다), home = 거점 곁이라야 한다
  const ZONE_R = 64, NOOK_COZY = 6;
  const ZONES = [
    { id: 'camp', name: '캠핑 마당', need: '텐트 · 모닥불 · 캠핑 의자 2', effect: '의자에 앉으면 회복이 2배', parts: [['tent', 1, '텐트'], ['campfire', 1, '모닥불'], ['campchair', 2, '캠핑 의자']] },
    { id: 'plot', name: '텃밭', need: '다진 흙이나 개간한 땅의 밭 4 · 울타리', effect: '거둘 때 종류마다 +1', ground: (s, k) => s.paving[k] === PAVE.dirt || !!s.soil[k], parts: [['farm', 4, '밭'], [['fence', 'wall', 'gate'], 1, '울타리', 'loose']] },
    { id: 'shop', name: '작업장', need: '콘크리트 위 작업대 · 화로', effect: '만들 때 가장 많이 드는 재료 1개 절약', ground: (s, k) => s.paving[k] === PAVE.concrete, parts: [['bench', 1, '작업대'], ['furnace', 1, '화로']] },
    { id: 'nook', name: '쉼터', need: '거점 곁 데크 위 탁자 · 의자 · 등불', effect: `아늑함 +${NOOK_COZY}`, ground: (s, k) => s.paving[k] === PAVE.deck, home: true, parts: [['table', 1, '탁자'], [['chair', 'campchair'], 1, '의자'], ['lamp', 1, '등불']] },
  ];
  const PAVED = 1.75, LAWN_PER = 6, LAWN_MAX = 4, BLOOM = 90;
  // 가꾸기: 물을 준 꽃밭은 하루 동안 핀다. 안 줘도 잃는 것은 없다
  const CAT_BLOOMS = 3, TRADER_COZY = 5, TRADER_GAP = 2, STOCK = 2, PET_HEAL = 15, BLOOM_COZY = 3;
  const CAT_GIFTS = [{ hide: 1 }, { wire: 1 }, { cell: 1 }, { rope: 1 }, { berry: 3 }];
  // 상인의 물건 [주는 것, 개수, 받는 것, 개수]. 올 때마다 세 가지를 가져온다
  const OFFERS = [['wood', 8, 'wire', 1], ['stone', 8, 'cell', 1], ['grass', 10, 'board', 1], ['berry', 5, 'hide', 1], ['hide', 3, 'page', 1], ['iron', 4, 'tire', 1], ['fish', 3, 'gas', 2], ['hardwood', 2, 'ingot', 2]]; // 콘크리트 위 탈것 배수 · 잔디 몇 칸마다 아늑함 +1 · 그 한도 · 잔디에 꽃이 피는 초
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
    meat: '생고기', mushroom: '버섯', bbq: '고기구이', jerky: '육포', soup: '버섯 수프', juice: '열매 주스', hotpot: '캠핑 찌개',
    dirt: '흙', arrow: '화살', farrow: '불화살', parrow: '독화살', bullet: '총알', htorch: '손 횃불',
    wire: '전선', board: '회로 기판', cell: '배터리 셀', tire: '폐타이어', // 잔해·보급에서 줍는 것
    gas: '기름', motor: '모터', battery: '배터리 팩', chain: '톱 체인', bar: '안내판', frame: '강철 프레임', circuit: '제어 회로', // 만드는 부품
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
    stew: '허기 70 · 체력 35 · 체온 30 · 수분 30',
    meat: '사슴·멧돼지를 잡으면 나온다. 날로는 못 먹는다',
    mushroom: '나무를 베다 보면 밑동에서 딴다. 수프와 찌개에 넣는다',
    bbq: '허기 55 · 체력 25 · 체온 12',
    jerky: '허기 24 · 체력 6. 목이 조금 마르다. 들고 다니기 좋다',
    soup: '허기 35 · 체력 12 · 체온 30 · 수분 25. 추운 날에 좋다',
    juice: '수분 40 · 허기 8. 목마를 때 F로 먼저 마신다',
    hotpot: '허기 85 · 체력 45 · 체온 40 · 수분 30. 가장 든든한 한 끼. 코펠이 있어야 끓인다',
    bandage: '피가 날 때 F로 감는다. 출혈을 멈추고 체력 6 회복',
    dirt: '삽으로 바위산 땅을 파면 나온다. 물을 메울 때 쓴다',
    arrow: '활로 쏘는 화살. 한 번에 5개를 만든다',
    wire: '모터·배터리 같은 부품에 들어간다. 잔해에서 줍거나 철 조각으로 만든다',
    board: '제어 회로·태양광 재료. 잔해와 보급 상자에서 나온다',
    cell: '배터리 팩 재료. 잔해와 보급 상자에서 나온다',
    tire: '오토바이·트럭 바퀴. 잔해와 보급 상자에서 나온다',
    gas: '오토바이·트럭·굴착기 연료. 한 통으로 40초쯤 달린다. 화로에서 만들거나 잔해·보급 상자에서 얻는다',
    motor: '전동 장비·탈것·발전기·로봇의 심장',
    battery: '만들면 배터리가 40 찬다. 전동 장비와 탈것의 재료',
    chain: '전기톱 날. 톱이 닳으면 이것만 갈아 끼운다',
    bar: '톱 체인이 감겨 도는 판. 전기톱 재료',
    frame: '오토바이·트럭·로봇의 뼈대',
    circuit: '트럭과 채집 로봇의 두뇌',
    axe: '나무를 벤다. 싸울 때도 쓴다. 철도끼부터 고목을 벨 수 있다',
    pick: '바위와 철광을 캔다',
    sword: '두루 무난한 칼. 공격력 돌칼 3 · 철검 5 · 강철검 8',
    dagger: '아주 빠르고 짧다. 동료를 노리는 적의 뒤를 치면 2.5배',
    twin: '한 번에 두 번 벤다. 치명타가 자주 터진다',
    long: '느리지만 앞의 적을 한꺼번에 벤다',
    spear: '멀리 닿고 뒤에 선 적까지 꿴다',
    mace: '느리고 무겁다. 적을 기절시킨다. 그때 동료가 칼로 치면 처형(2배)',
    gun: '가장 세고 멀리 쏜다. 총알이 든다',
    farrow: '맞은 적이 3초 동안 탄다. 동료의 철퇴로 치면 폭발, 동료의 독이 든 적에게 쏘면 독 구름',
    parrow: '맞은 적이 8초 동안 아프고 느려진다. 동료가 불화살을 쏘면 둘레로 퍼진다',
    bullet: '총으로 쏜다. 한 번에 8발을 만든다',
    bow: '손에 들고 E로 멀리서 쏜다. 화살이 든다. 공격력 나무 활 4 · 강화 활 9(더 멀리 간다)',
    hammer: '건설과 수리에 필요하다',
    rod: '물가에서 낚시한다. 철 낚싯대는 입질이 빠르고 더 많이 낚는다',
    hoe: '빈 땅을 갈아 비옥한 땅으로 만든다',
    shovel: '땅을 파고 물을 메운다. 굴착기는 타고 다니며 더 빨리 파고 흙을 4배 얻는다. 기름이 없으면 삽처럼 손으로 판다',
    bag: '재료를 가지마다 더 담는다. 천 60 · 가죽 100 · 큰 배낭 180',
    coat: '추위를 절반으로 줄인다. 밤·폭풍·설원에 좋다. 8밤 입으면 닳는다',
    armor: '받는 피해가 35% 줄고 피가 덜 난다. 30번 맞으면 닳는다',
    raincoat: '비에 젖지 않고 폭풍의 추위 25%, 피해 40%를 막는다. 8밤 입으면 닳는다',
    overalls: '캐기·거두기·땅 파기·수리가 35% 빨라진다. 추위나 적은 못 막는다. 60번 일하면 닳는다',
    saw: '도끼 대신 저절로 쓴다. 3.5배 빠르고 더 많이 얻는다. 배터리가 든다',
    drill: '곡괭이 대신 저절로 쓴다. 3.5배 빠르고 더 많이 얻는다. 배터리가 든다',
    bike: '1.5배 빠르다. 배터리가 필요 없다',
    moto: '2.3배 빠르다. 달리면 기름이 든다',
    truck: '1.9배 빠르고 타는 동안 재료 한도 +100. 달리면 기름이 든다',
    campfire: '몸을 녹이고 요리한다. 장작이 다 타면 꺼진다',
    fence: '적을 막는 값싼 울타리',
    gate: '나는 지나가고 적은 막는 문',
    torch: '땅에 꽂아 밤을 밝힌다',
    htorch: '들고 다니는 불. 어두울 때 T로 켠다. 하나가 100초 타고, 비에는 빨리 닳는다',
    flash: '배터리로 켜는 손전등. 횃불보다 멀리, 바라보는 쪽을 비춘다',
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
    chest: '재료를 맡긴다. 가지마다 40개. 함께할 때는 모두가 쓴다',
    chest2: '재료를 맡긴다. 가지마다 100개',
    chest3: '재료를 맡긴다. 가지마다 300개. 가장 튼튼하다',
    mushbed: '벙커 전용. 버섯을 길러 먹을거리를 댄다',
    tent: '밤에 안에서 잠을 잔다. 곁에 모닥불을 피우면 푹 쉰다. 비바람도 덜 맞는다',
    campchair: '앉아 쉬면 체력이 찬다. 모닥불 곁이면 두 배로 차고 몸도 녹는다',
    cookpot: '모닥불 곁에 세우면 캠핑 찌개를 끓인다',
    tarp: '아래에서는 비를 맞지 않고 찬 바람이 절반이다',
    purifier: '자갈·풀 필터로 물을 거른다. 여섯 번 마시면 필터를 갈아야 한다',
    stove: '실내에서 요리하고 몸을 녹인다',
    shelf: '방을 꾸미는 책장',
    tank: '방을 꾸미는 어항',
    trophy: '방을 꾸미는 늑대 장식',
  };
  const SALVAGE = ['wire', 'board', 'cell', 'tire'];
  // 보물 상자 등급. size = 그림 크기 배수. 윗등급일수록 크고 좋은 것이 든다
  // 폐허와 절벽: size = 차지하는 칸, loot = 뒤지면 나오는 상자 등급(없으면 못 뒤진다), extra = 그곳에서만 더 나오는 것, many = 놓는 수
  const RUINS = {
    gas: { name: '무너진 주유소', size: 4, big: true, loot: 'iron', extra: { gas: 4 }, use: 'fuel', label: '기름 받기', every: 1, razes: { wood: 8, iron: 20 } },
    school: { name: '버려진 학교', size: 4, big: true, loot: 'iron', extra: { page: 2 }, use: 'study', label: '책 뒤지기', every: 2, razes: { wood: 24, stone: 16, iron: 8 } },
    church: { name: '낡은 교회', size: 4, big: true, loot: 'iron', extra: { bandage: 3 }, razes: { stone: 30, wood: 12 } },
    waterworks: { name: '멈춘 정수장', size: 4, big: true, loot: 'iron', extra: { steel: 2 }, use: 'drink', label: '물 마시기', razes: { stone: 16, iron: 22 } },
    tower: { name: '급수탑', size: 3, big: true, loot: 'iron', extra: { chain: 1 }, use: 'look', label: '둘러보기', once: true, razes: { wood: 8, iron: 20 } },
    busstop: { name: '버스 정류장', size: 3, big: true, loot: 'iron', extra: { bar: 2 }, use: 'trade', label: '상인 찾기', every: 1, razes: { wood: 6, iron: 14 } },
    bus: { name: '버려진 스쿨버스', size: 3, big: true, loot: 'iron', extra: { tire: 2 }, use: 'sleep', label: '잠자기', razes: { wood: 4, iron: 18 } },
    heli: { name: '추락한 헬기', size: 4, big: true, loot: 'iron', extra: { motor: 1, cell: 2 }, use: 'radio', label: '무전 치기', every: 3, razes: { iron: 24, wire: 4 } },
    shack: { name: '판잣집', size: 2, loot: 'wood', many: 2, razes: { wood: 10, iron: 3 } },
    lean: { name: '기운 판잣집', size: 2, loot: 'wood', many: 2, razes: { wood: 10, iron: 3 } },
    barn: { name: '초가 창고', size: 2, loot: 'wood', extra: { grass: 6 }, many: 2, razes: { wood: 12, iron: 2 } },
    burnt: { name: '무너진 집터', size: 2, loot: 'wood', extra: { wood: 8 }, many: 2, razes: { wood: 8, iron: 2 } },
    barbed: { name: '철조망 담장', size: 2, many: 2, razes: { wood: 4, iron: 6 } },
    scrap: { name: '고철 더미', size: 2, loot: 'wood', extra: { iron: 4 }, many: 2, razes: { wood: 2, iron: 10 } },
    tinshed: { name: '양철 창고', size: 2, loot: 'wood', extra: { ingot: 1 }, many: 2, razes: { wood: 4, iron: 8 } },
    wisp: { name: '빛나는 고목', size: 2, loot: 'wood', extra: { ember: 5 }, razes: { wood: 14 } },
    cliff: { name: '절벽', size: 3, stone: true, many: 4, razes: { stone: 40, iron: 8 } },
    ledge: { name: '바위 턱', size: 2, stone: true, many: 4, razes: { stone: 18, iron: 3 } },
    crag: { name: '돌기둥', size: 2, stone: true, many: 4, razes: { stone: 22, iron: 4 } },
  };
  const CHESTS = {
    wood: { name: '낡은 나무 상자', grade: '일반', size: 0.8 },
    iron: { name: '철테 상자', grade: '고급', size: 1 },
    gold: { name: '황금 상자', grade: '희귀', size: 1.25 },
    relic: { name: '고대 유물함', grade: '전설', size: 1.55 },
  };
  // 전동 장비: 손 도구를 대신해 훨씬 빨리 일한다. use = 한 번에 드는 배터리, swaps = 대신하는 손 도구
  const POWERED = { saw: { use: 3, swaps: 'axe' }, drill: { use: 3, swaps: 'pick' } };
  const POWER_MAX = 200, PACK = 40; // 배터리 한도, 새 배터리 팩에 들어 있는 양
  // 탈것: speed = 빠르기 배수, gas = 달릴 때 초당 기름, carry = 타는 동안 늘어나는 한도
  const RIDES = { bike: { speed: 1.5 }, moto: { speed: 2.3, gas: 0.7 }, truck: { speed: 1.9, gas: 1, carry: 100 } };
  const CAN = 40, DIG_GAS = 1; // 기름 한 통의 양, 굴착기가 움직일 때 초당 드는 양
  const FILTER = 6, REFILTER = { grass: 2, stone: 1 }; // 정수기 필터로 마실 수 있는 횟수, 가는 재료
  const BOT = { range: 150, speed: 46, drain: 0.5 };
  const TORCH_TIME = 100, FLASH_DRAIN = 0.25; // 손 횃불 하나가 타는 초, 손전등이 초당 쓰는 배터리
  // 지금 손에서 빛나는 것: 'flash' | 'torch' | ''
  // 'lamp' = 태엽등 유물: 끄고 켤 것 없이 늘 둘레를 밝힌다
  const lightOf = (s, q = s) => (q.light && q.tools.flash && s.power > 0 ? 'flash' : q.light && q.burn > 0 ? 'torch' : s.relics.includes('lamp') ? 'lamp' : '');
  const BOT_JOBS = ['tree', 'oldtree', 'rock', 'ore', 'bush', 'branch', 'pebble', 'reed'];
  const FUEL = { campfire: { wood: 2, add: 150, max: 400, low: 60 }, generator: { wood: 3, add: 90, max: 300, low: 30 } };
  const TOOLS = {
    axe: ['', '돌도끼', '철도끼', '강철도끼'],
    pick: ['', '돌곡괭이', '철곡괭이', '강철곡괭이'],
    sword: ['', '돌칼', '철검', '강철검'],
    dagger: ['', '철단검', '강철단검'],
    twin: ['', '철쌍검', '강철쌍검'],
    long: ['', '철장검', '강철장검'],
    spear: ['', '돌창', '철창'],
    mace: ['', '돌철퇴', '강철철퇴'],
    bow: ['', '나무 활', '강화 활'],
    gun: ['', '소총'],
    hammer: ['', '망치'],
    rod: ['', '낚싯대', '철 낚싯대'],
    hoe: ['', '괭이'],
    shovel: ['', '삽', '굴착기'],
    bag: ['', '천 가방', '가죽 배낭', '큰 배낭'],
    coat: ['', '방한복'],
    armor: ['', '가죽 갑옷'],
    raincoat: ['', '우비'],
    overalls: ['', '작업복'],
    saw: ['', '전기톱'], drill: ['', '전동 착암기'], flash: ['', '손전등'],
    bike: ['', '자전거'], moto: ['', '오토바이'], truck: ['', '사륜 트럭'],
  };
  const HAND = ['axe', 'pick', 'sword', 'bow', 'hammer', 'rod', 'hoe', 'shovel', 'saw', 'drill', 'dagger', 'twin', 'long', 'spear', 'mace', 'gun']; // 손에 들 수 있는 것. 앞 아홉은 숫자 키 순서라 뒤에만 붙인다
  // 단축칸 순서: 사람이 끌어 바꾼 차례. 저장해 둔 것에 없는 도구는 원래 차례로 뒤에 붙는다
  const arrange = saved => [...new Set([...(Array.isArray(saved) ? saved : []).filter(k => HAND.includes(k)), ...HAND])];
  const swapTool = (order, a, b) => (order.includes(a) && order.includes(b) ? order.map(k => (k === a ? b : k === b ? a : k)) : order); // 끌어다 놓은 칸과 맞바꾼다
  // 끌어 깔 때 지나는 칸: (x0,y0) 다음부터 (x1,y1) 까지, 늘 변이 맞닿게. 대각선으로 놓이면 길이 끊겨 보인다
  const stepsTo = (x0, y0, x1, y1) => {
    const out = [], dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
    for (let x = 0, y = 0; x < dx || y < dy;) {
      if (y >= dy || (x < dx && (x + 0.5) / dx <= (y + 0.5) / dy)) x++; else y++;
      out.push([x0 + Math.sign(x1 - x0) * x, y0 + Math.sign(y1 - y0) * y]);
    }
    return out;
  };
  // 근접 무기: dmg[단계], every = 다음 타격까지 초, reach = 닿는 거리. 칼을 앞에 둬야 도끼와 같을 때 칼을 든다
  const MELEE = {
    sword: { dmg: [0, 3, 5, 8] },
    axe: { dmg: [0, 2, 3, 4] },
    dagger: { dmg: [0, 4, 6], every: 0.22, reach: 19, back: 2.5 },
    twin: { dmg: [0, 3, 5], every: 0.42, hits: 2 },
    long: { dmg: [0, 8, 12], every: 0.65, reach: 30, sweep: true },
    spear: { dmg: [0, 4, 7], every: 0.46, reach: 38, pierce: 52 },
    mace: { dmg: [0, 9, 15], every: 0.85, stun: 1.2 },
  };
  const BLADES = ['sword', 'dagger', 'twin', 'long'];
  const WEARS_OUT = [...Object.keys(MELEE), 'bow', 'gun', 'pick', 'hammer', 'saw', 'drill']; // 칠 때 닳는 것
  const ARROWS = ['arrow', 'farrow', 'parrow'];
  const GUN = { dmg: 22, range: 170, every: 1.1 };
  // 직업: 시작할 때 고르고, 옷을 갈아입어도 그대로다. aura = 곁의 동료에게 주는 것
  const JOBS = {
    guard: { name: '파수꾼', hp: 40, melee: 1.2, harm: 0.8, desc: '체력 +40 · 근접 +20% · 받는 피해 -20%', aura: '곁의 동료가 덜 다친다' },
    hunter: { name: '사냥꾼', speed: 1.12, ranged: 1.35, loot: true, desc: '이동 +12% · 활·총 +35% · 사냥감에서 하나 더', aura: '곁의 동료 치명타가 잦아진다' },
    medic: { name: '의무병', heal: 1.5, revive: 2, desc: '먹기·붕대 +50% · 살리기 2배 빠름', aura: '곁의 동료 체력이 서서히 찬다' },
    maker: { name: '기술자', work: 1.35, save: true, desc: '캐기·수리 +35% · 도구가 절반만 닳는다', aura: '곁의 동료 일이 빨라진다' },
  };
  const jobOf = q => JOBS[q.job] || {};
  const nameOf = q => jobOf(q).name || '동료';

  // ── 성장: 레벨과 특성. 사람마다 grow = { xp, perk } ──
  const LEVEL_MAX = 30;
  const xpFor = lv => 40 + 20 * (lv - 1); // shortcut: 값은 해 보며 맞춘다
  const levelOf = q => {
    let into = q.grow?.xp || 0, level = 1;
    while (level < LEVEL_MAX && into >= xpFor(level)) into -= xpFor(level++);
    return level < LEVEL_MAX ? { level, into, need: xpFor(level) } : { level, into: 0, need: 0 };
  };
  const BRANCHES = { fight: '싸움', live: '생존', make: '솜씨' };
  const TRAITS = {
    atk: { branch: 'fight', name: '센 팔', max: 5, desc: '한 단계마다 공격력 +6%' },
    crit: { branch: 'fight', name: '급소 보기', max: 3, desc: '한 단계마다 치명타 피해 +25%' },
    dash: { branch: 'fight', name: '긴 구르기', max: 3, desc: '한 단계마다 회피 거리 +10%' },
    bow: { branch: 'fight', name: '빠른 시위', max: 3, desc: '한 단계마다 활·총 쏘는 속도 +10%' },
    guard: { branch: 'fight', name: '맷집', max: 3, desc: '한 단계마다 받는 피해 -6%' },
    vigor: { branch: 'live', name: '튼튼한 몸', max: 5, desc: '한 단계마다 최대 체력 +10' },
    thrift: { branch: 'live', name: '아끼는 배', max: 3, desc: '한 단계마다 허기·갈증 -10%' },
    hardy: { branch: 'live', name: '날씨 견디기', max: 3, desc: '한 단계마다 추위·열 피해 -20%' },
    rescue: { branch: 'live', name: '빠른 구조', max: 2, desc: '한 단계마다 살리기 +30%' },
    swift: { branch: 'make', name: '익숙한 손', max: 5, desc: '한 단계마다 캐기·짓기 속도 +8%' },
    bounty: { branch: 'make', name: '하나 더', max: 3, desc: '한 단계마다 캘 때 10% 확률로 하나 더' },
    saver: { branch: 'make', name: '알뜰 손', max: 3, desc: '한 단계마다 만든 뒤 재료 10%를 돌려받는다' },
    sturdy: { branch: 'make', name: '도구 관리', max: 3, desc: '한 단계마다 15% 확률로 도구가 닳지 않는다' },
    pack: { branch: 'make', name: '짐 꾸리기', max: 5, desc: '한 단계마다 소지량 +10' },
  };
  // 직업 특성: 10·20·30레벨에 저절로 열린다
  const JOB_TRAITS = {
    guard: [['방패 자세', '받는 피해 -10%'], ['억센 팔', '근접 +15%'], ['불굴', '체력 30% 아래에서 받는 피해 -30%']],
    hunter: [['날랜 발', '이동 +8%'], ['매의 눈', '활·총 사거리 +25%'], ['약점 노리기', '치명타가 두 번에 한 번']],
    medic: [['약초 손', '먹기·붕대 효과 +25%'], ['빠른 응급', '살린 동료의 체력 70%'], ['생명의 기운', '내 체력도 서서히 찬다']],
    maker: [['숙련', '캐기·짓기 +15%'], ['알뜰 수리', '수리 비용 절반'], ['두 배 손', '캘 때 25% 확률로 하나 더']],
  };
  const rank = (q, id) => q.grow?.perk?.[id] || 0;
  const points = q => levelOf(q).level - 1 - Object.keys(TRAITS).reduce((n, id) => n + rank(q, id), 0);
  const knack = (q, job, i) => q.job === job && levelOf(q).level >= 10 * (i + 1);
  const blankGrow = () => ({ xp: 0, perk: {} });
  const cleanGrow = g => ({ // 저장에서 온 값은 모양이 맞는 것만
    xp: Math.max(0, Math.floor(Number(g?.xp) || 0)),
    perk: Object.fromEntries(Object.entries(g?.perk || {}).filter(([k, v]) => Object.hasOwn(TRAITS, k) && Number.isInteger(v) && v > 0).map(([k, v]) => [k, Math.min(v, TRAITS[k].max)])),
  });
  const frugal = (s, cost) => (knack(s, 'maker', 1) ? Object.fromEntries(Object.entries(cost).map(([k, n]) => [k, Math.ceil(n / 2)])) : cost); // 알뜰 수리
  function earn(s, n) { // 지금 사람이 경험치를 얻는다
    const before = levelOf(s).level;
    s.grow.xp += n;
    const now = levelOf(s).level;
    if (now === before) return;
    toast(s, `레벨 ${now}! 특성점을 얻었다. 성장 창(L)에서 찍자`);
    emit(s, 'learn', { x: s.player.x, y: s.player.y });
    const step = Math.floor(now / 10);
    if (step > Math.floor(before / 10) && JOB_TRAITS[s.job]) toast(s, `직업 특성이 열렸다: ${JOB_TRAITS[s.job][step - 1][0]}`);
  }
  const earnAll = (s, n) => { for (const id of bodies(s).map(q => q.id)) as(s, id, () => earn(s, n)); };
  const CLOTHES = ['coat', 'armor', 'raincoat', 'overalls'];
  // 활: 들고 있으면 멀리서 쏜다. every = 다음 화살까지 걸리는 초
  const BOW = [null, { dmg: 4, range: 120, every: 0.75 }, { dmg: 9, range: 150, every: 0.6 }];
  const CAPS = [50, 90, 150, 240]; // 가방 단계마다 재료 한 가지를 담는 한도
  const FILL = { [WATER]: 5, [FORD]: 3 }; // 물 한 칸을 메우는 흙
  const CURE = 120; // 메운 땅이 비옥해지기까지 걸리는 초
  const SOD = 180; // 간 땅이 잔디밭이 되기까지 걸리는 초
  // 열매 3종. 제작·건설에 드는 '열매'는 아무 종류나 되고, 먹으면 효과가 다르다
  const BERRIES = ['berry', 'grape', 'ember'];
  // 요리: food 허기 · hp 체력 · temp 체온 · water 수분. 위에서부터 있는 것을 먹는다
  const MEALS = {
    hotpot: { food: 85, hp: 45, temp: 40, water: 30 }, stew: { food: 70, hp: 35, temp: 30, water: 30 }, bbq: { food: 55, hp: 25, temp: 12, water: 0 },
    grilled: { food: 42, hp: 16, temp: 10, water: 0 }, soup: { food: 35, hp: 12, temp: 30, water: 25 }, cooked: { food: 30, hp: 8, temp: 8, water: 0 },
    jerky: { food: 24, hp: 6, temp: 0, water: -5 }, juice: { food: 8, hp: 4, temp: 0, water: 40 },
  };
  const BERRY_FOOD = { berry: { food: 10, water: 4, temp: 0, note: '' }, grape: { food: 5, water: 18, temp: 0, note: ' · 목을 축였다' }, ember: { food: 5, water: 0, temp: 15, note: ' · 몸이 따뜻해진다' } };
  // 덤불·잔해가 선 자리로 종류가 정해진다 (저장에 따로 적지 않아도 늘 같다)
  const spotHash = n => (Math.imul(n.x >> 4, 73856093) ^ Math.imul(n.y >> 4, 19349663)) >>> 0;
  const berryOf = n => BERRIES[spotHash(n) % 3];
  const salvageOf = n => ({ wire: 1, ...[{ cell: 2 }, { board: 1, cell: 1, gas: 1 }, { tire: 2 }, { cell: 1, tire: 1, gas: 2 }][spotHash(n) % 4] });
  const WILD_MAX = 2, WILD_EVERY = 45; // 한꺼번에 돌아다니는 사냥감, 새로 나타나는 간격(초)
  // 내구도: 단계별로 쓸 수 있는 횟수. 다 닳으면 못 쓰고, 수리하면 다시 쓴다 (사라지지 않는다)
  const LIFE = {
    axe: [60, 140, 300], pick: [60, 140, 300], sword: [80, 180, 360], bow: [80, 200], hammer: [150], rod: [40, 90], dagger: [120, 260], twin: [100, 220], long: [90, 200], spear: [80, 180], mace: [90, 200], gun: [150], hoe: [30], shovel: [40, 150],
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
    farrow: { name: '불화살 5개', cat: 'mat', cost: { arrow: 5, ember: 1, grass: 1 }, give: 'farrow', n: 5, station: 'fire' },
    parrow: { name: '독화살 5개', cat: 'mat', cost: { arrow: 5, grape: 1, grass: 4 }, give: 'parrow', n: 5, need: 'frog' },
    spear1: { tool: ['spear', 1], cost: { wood: 5, stone: 2, rope: 1 } },
    spear2: { tool: ['spear', 2], cost: { ingot: 2, hardwood: 2, rope: 1 }, station: 'bench', study: { ingot: 1 } },
    mace1: { tool: ['mace', 1], cost: { wood: 4, stone: 6, rope: 1 }, station: 'bench', study: { stone: 6 } },
    mace2: { tool: ['mace', 2], cost: { steel: 2, ingot: 2, hardwood: 2 }, station: 'bench', study: { steel: 1 }, pages: 2 },
    dagger1: { tool: ['dagger', 1], cost: { ingot: 2, wood: 1, hide: 1 }, station: 'bench', study: { ingot: 1 } },
    dagger2: { tool: ['dagger', 2], cost: { steel: 2, hide: 2 }, station: 'bench', study: { steel: 1 }, pages: 1 },
    twin1: { tool: ['twin', 1], cost: { ingot: 4, wood: 2, rope: 2 }, station: 'bench', study: { ingot: 2 } },
    twin2: { tool: ['twin', 2], cost: { steel: 3, hide: 2, rope: 2 }, station: 'bench', study: { steel: 1 }, pages: 2 },
    long1: { tool: ['long', 1], cost: { ingot: 5, wood: 2, hide: 1 }, station: 'bench', study: { ingot: 2 } },
    long2: { tool: ['long', 2], cost: { steel: 4, hardwood: 2, hide: 2 }, station: 'bench', study: { steel: 1 }, pages: 3 },
    gun: { tool: ['gun', 1], cost: { steel: 4, ingot: 3, hardwood: 3, wire: 2 }, station: 'bench', study: { steel: 2 }, pages: 4 },
    bullet: { name: '총알 8발', cat: 'mat', cost: { ingot: 1, stone: 2 }, give: 'bullet', n: 8, station: 'bench', study: { ingot: 1 } },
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
    htorch: { name: '손 횃불', cat: 'mat', cost: { wood: 1, grass: 2 }, give: 'htorch' },
    flash: { tool: ['flash', 1], cost: { ingot: 1, wire: 2, cell: 1 }, station: 'bench', study: { wire: 1 } },
    rope: { name: '밧줄', cat: 'mat', cost: { grass: 3 }, give: 'rope' },
    bandage: { name: '붕대', cat: 'mat', cost: { grass: 4 }, give: 'bandage' },
    ingot: { name: '철괴', cat: 'mat', cost: { iron: 2, wood: 1 }, give: 'ingot', station: 'furnace' },
    steel: { name: '강철괴', cat: 'mat', cost: { ingot: 2, hardwood: 1 }, give: 'steel', station: 'furnace', study: { ingot: 3 } },
    shovel2: { tool: ['shovel', 2], cost: { steel: 2, ingot: 4, hardwood: 4, rope: 3 }, station: 'bench', study: { steel: 1 }, pages: 2 },
    bag1: { tool: ['bag', 1], cost: { hide: 3, grass: 12, rope: 4 }, station: 'bench' },
    bag2: { tool: ['bag', 2], cost: { hide: 8, rope: 6, wood: 10, iron: 4 }, station: 'bench', study: { hide: 4 } },
    bag3: { tool: ['bag', 3], cost: { hide: 16, ingot: 6, rope: 10 }, station: 'bench', study: { ingot: 2, hide: 6 } },
    coat: { tool: ['coat', 1], cost: { hide: 4, grass: 6, rope: 2 }, station: 'bench' },
    armor: { tool: ['armor', 1], cost: { hide: 6, ingot: 2, rope: 2 }, station: 'bench', study: { hide: 2, ingot: 1 } },
    raincoat: { tool: ['raincoat', 1], cost: { grass: 12, rope: 3 }, station: 'bench' },
    overalls: { tool: ['overalls', 1], cost: { grass: 8, rope: 2, wood: 2 }, station: 'bench' },
    gas: { name: '바이오 기름', cat: 'part', cost: { berry: 4, grass: 6 }, give: 'gas', n: 2, station: 'furnace' },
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
    bbq: { name: '고기구이', cat: 'food', cost: { meat: 1 }, give: 'bbq', station: 'fire' },
    jerky: { name: '육포 2개', cat: 'food', cost: { meat: 2, wood: 1 }, give: 'jerky', n: 2, station: 'fire' },
    soup: { name: '버섯 수프', cat: 'food', cost: { mushroom: 3, grass: 1 }, give: 'soup', station: 'fire' },
    juice: { name: '열매 주스', cat: 'food', cost: { berry: 4 }, give: 'juice' },
    hotpot: { name: '캠핑 찌개', cat: 'food', cost: { meat: 1, mushroom: 2, grass: 2 }, give: 'hotpot', station: 'pot' },
    cooked: { name: '열매구이', cat: 'food', cost: { berry: 3 }, give: 'cooked', station: 'fire' },
    grilled: { name: '생선구이', cat: 'food', cost: { fish: 1 }, give: 'grilled', station: 'fire' },
    stew: { name: '생선 스튜', cat: 'food', cost: { fish: 1, berry: 2, grass: 1 }, give: 'stew', station: 'fire', study: { fish: 3 } },
  };
  for (const r of Object.values(RECIPES)) if (r.tool) Object.assign(r, { name: TOOLS[r.tool[0]][r.tool[1]], cat: r.tool[0] === 'bag' || CLOTHES.includes(r.tool[0]) ? 'wear' : RIDES[r.tool[0]] ? 'ride' : 'tool' });

  const CABIN = [
    { name: '임시 지붕', cost: { wood: 15, grass: 10 }, perk: '잠자기·꾸미기' },
    { name: '벽·문 복구', cost: { wood: 24, stone: 18, rope: 3 }, perk: '빗물통' },
    { name: '강화 거점', cost: { wood: 20, stone: 24, ingot: 4 }, perk: '벽난로·텃밭' },
  ];
  const BUNKER_COST = { iron: 6, ingot: 4, wood: 16 };

  // out = 야외, in = 실내, cozy = 아늑함(집 안과 마당), floor = 바닥에 깔려 겹칠 수 있음
  // home = 내가 터를 골라 짓는 거점 (다시 고르면 옮긴다), dig = 삽이 있어야 한다
  const BUILDS = {
    house: { name: '집', cost: CABIN[0].cost, out: true, home: 'cabin', hint: '빈 땅 3×3칸에 터를 잡고 다지기 → 바닥 → 벽·지붕. 다 지은 집은 다시 고르면 옮긴다' },
    bunker: { name: '벙커', cost: BUNKER_COST, out: true, home: 'bunker', dig: true, hint: '빈 땅 2×2칸을 삽으로 판다. 다시 고르면 옮긴다' },
    campfire: { name: '모닥불', cost: { wood: 4, stone: 2, grass: 2 }, hp: 40, out: true, solid: true },
    fence: { name: '나무 울타리', cost: { wood: 2 }, hp: 60, out: true, solid: true },
    gate: { name: '울타리 문', cost: { wood: 4, rope: 1 }, hp: 80, out: true, solid: true },
    torch: { name: '횃불', cost: { wood: 1, grass: 2 }, hp: 20, out: true },
    streetlamp: { name: '태양광 가로등', cost: { ingot: 3, wire: 2, board: 1 }, hp: 90, out: true, solid: true, study: { board: 1 }, hint: '낮에 햇빛을 모아 밤에 저절로 켜진다. 배터리가 안 든다' },
    bench: { name: '작업대', cost: { wood: 8, stone: 2 }, hp: 80, out: true, in: true, solid: true, cozy: 1 },
    // land = 개척한 땅에만, every = 거둘 것이 생기는 초, likes = 더 빨리 자라는 땅
    level: { name: '땅 다지기', cost: {}, out: true, pave: PAVE.dirt, drag: true, dig: true, hint: '삽으로 고른 흙바닥. 다진 칸에만 바닥을 깐다. 굴착기를 타면 3×3칸' },
    gravel: { name: '자갈 바닥', cost: { stone: 1 }, out: true, pave: PAVE.gravel, drag: true, hint: '밤에 적이 밟으면 자박 소리로 알려 준다' },
    road: { name: '판석 길', cost: { stone: 1 }, out: true, pave: PAVE.stone, drag: true, hint: '밟으면 빨리 걷는다. 끌어서 이어 깐다' },
    deck: { name: '나무 데크', cost: { wood: 2 }, out: true, pave: PAVE.deck, drag: true, hint: '위에 둔 마당 가구가 더 아늑해진다' },
    concrete: { name: '콘크리트', cost: { stone: 2, iron: 1 }, out: true, pave: PAVE.concrete, drag: true, hint: '탈것이 가장 빠르고, 위에 둔 시설이 덜 부서진다' },
    lawn: { name: '잔디', cost: { grass: 2 }, out: true, pave: PAVE.lawn, drag: true, hint: '거점 곁에 깔면 아늑해지고, 시간이 지나면 꽃이 핀다' },
    flowerbed: { name: '꽃밭', cost: { grass: 2, berry: 1 }, hp: 1, out: true, flat: true, drag: true, cozy: 1, hint: '마당에 심으면 아늑해진다. 끌어서 이어 심는다. 물을 주면 하루 동안 핀다' },
    purifier: { name: '간이 정수기', cost: { wood: 4, stone: 3, grass: 4 }, hp: 40, out: true, solid: true, shore: true, hint: '물가 옆(두 칸 안)에 놓는다. 걸러 마시면 배탈이 없다' },
    tent: { name: '텐트', cost: { wood: 4, grass: 8, rope: 2 }, hp: 60, out: true, solid: true, cozy: 2, hint: '바깥에서 자는 곳. 곁에 모닥불이 있으면 푹 쉰다' },
    campchair: { name: '캠핑 의자', cost: { wood: 3, rope: 1 }, hp: 20, out: true, cozy: 1, hint: '앉아 쉬면 체력이 찬다' },
    cookpot: { name: '코펠 삼각대', cost: { iron: 4, wood: 2 }, hp: 40, out: true, solid: true, cozy: 1, hint: '모닥불 곁에 세우면 캠핑 찌개를 끓인다' },
    tarp: { name: '타프', cost: { wood: 2, grass: 8, rope: 3 }, hp: 40, out: true, cozy: 2, hint: '아래에서는 비를 맞지 않고 덜 춥다' },
    well: { name: '우물', cost: { stone: 20, wood: 6, rope: 2 }, hp: 150, out: true, solid: true, dig: true, cozy: 1, hint: '원하는 곳에서 깨끗한 물을 마신다. 삽이 필요하다' },
    flag: { name: '개척 깃발', cost: { wood: 10, stone: 4 }, hp: 1, out: true, hint: '새 땅에 꽂으면 자원이 새로 생긴다' },
    sapling: { name: '묘목', cost: { wood: 1, berry: 2 }, hp: 1, out: true, land: true, every: 150, into: 'tree', likes: FOREST, hint: '개척한 땅에서 나무로 자란다' },
    farm: { name: '밭', cost: { wood: 4, grass: 4 }, hp: 1, out: true, land: true, every: 90, max: 1, likes: MEADOW, verb: '거두기', time: 1, get: () => ({ berry: 1, grape: 1, ember: 1, grass: 2 }), hint: '열매 3종과 풀이 자란다' },
    quarry: { name: '채석장', cost: { wood: 12, stone: 8 }, hp: 120, out: true, solid: true, land: true, every: 30, max: 8, verb: '돌 나르기', time: 1.5, get: n => ({ stone: n, ...(n >= 4 ? { iron: n >> 2 } : {}) }), hint: '바위산에서 돌과 철이 쌓인다' },
    bridge: { name: '다리', cost: { wood: 4, rope: 1 }, hp: 90, out: true, water: true },
    furnace: { name: '화로', cost: { stone: 12, wood: 4 }, hp: 120, out: true, in: true, solid: true, study: { stone: 6 } },
    wall: { name: '돌담', cost: { stone: 4, wood: 1 }, hp: 180, out: true, solid: true, study: { stone: 8 } },
    spikes: { name: '가시 덫', cost: { wood: 3, iron: 1 }, hp: 30, out: true, study: { wood: 6, iron: 2 } },
    tower: { name: '감시탑', cost: { wood: 10, stone: 6, ingot: 2, rope: 3 }, hp: 140, out: true, solid: true, gun: { range: 92, dmg: 3, every: 1.1, high: 16, z: 63 }, study: { ingot: 2, hardwood: 2 } },
    ballista: { name: '쇠뇌', cost: { wood: 12, iron: 6, rope: 4 }, hp: 100, out: true, solid: true, gun: { range: 150, dmg: 14, every: 2.8, high: 8, z: 21, big: 1 }, study: { ingot: 2, rope: 3 }, hint: '느리지만 세게, 멀리 쏜다' },
    firepot: { name: '화염 항아리', cost: { stone: 4, wood: 3, grass: 4 }, hp: 30, out: true, study: { stone: 6, grass: 6 }, hint: '적이 밟으면 둘레를 한꺼번에 태운다' },
    solar: { name: '태양광 충전대', cost: { board: 2, wire: 3, ingot: 2, wood: 4 }, hp: 60, out: true, solid: true, study: { board: 1 }, hint: '맑은 낮에 배터리를 채운다' },
    generator: { name: '발전기', cost: { motor: 1, ingot: 3, stone: 8, wire: 2 }, hp: 120, out: true, solid: true, study: { motor: 1 }, hint: '장작을 넣으면 밤에도 채운다' },
    robot: { name: 'AI 채집 로봇', cost: { circuit: 2, motor: 2, battery: 1, frame: 1, wire: 3 }, hp: 80, out: true, bot: true, study: { circuit: 1 }, hint: '배터리로 둘레의 재료를 캐 온다' },
    bed: { name: '침대', cost: { wood: 6, grass: 6 }, in: true, solid: true, cozy: 3 },
    mushbed: { name: '버섯 재배상', cost: { wood: 5, grass: 6, mushroom: 1 }, in: true, solid: true, only: 'bunker', cozy: 1, hint: '벙커의 어둡고 축축한 곳에서만 버섯이 자란다. 하루 조금 안 돼 3개' },
    table: { name: '탁자', cost: { wood: 4 }, hp: 30, out: true, in: true, solid: true, cozy: 1 },
    chair: { name: '의자', cost: { wood: 2 }, hp: 20, out: true, in: true, solid: true, cozy: 1 },
    rug: { name: '러그', cost: { grass: 6, rope: 1 }, hp: 1, out: true, in: true, floor: true, flat: true, cozy: 2 },
    lamp: { name: '등불', cost: { iron: 1, wood: 1 }, hp: 20, out: true, in: true, solid: true, cozy: 1 },
    plant: { name: '화분', cost: { stone: 2, grass: 2, berry: 1 }, hp: 10, out: true, in: true, solid: true, cozy: 2 },
    chest: { name: '나무 상자', cost: { wood: 6, iron: 1 }, hp: 60, out: true, in: true, solid: true, cozy: 1, hold: 40, hint: '재료를 맡긴다. 가지마다 40개' },
    chest2: { name: '철 상자', cost: { wood: 8, ingot: 2 }, hp: 110, out: true, in: true, solid: true, cozy: 1, hold: 100, study: { ingot: 1 }, hint: '재료를 맡긴다. 가지마다 100개' },
    chest3: { name: '강철 금고', cost: { steel: 2, ingot: 2, hardwood: 2 }, hp: 220, out: true, in: true, solid: true, cozy: 2, hold: 300, study: { steel: 1 }, hint: '재료를 맡긴다. 가지마다 300개' },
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
    deer: { name: '사슴', hp: 6, speed: 46, dmg: 0, r: 6, drop: { hide: 2, meat: 2 }, wild: true },
    boar: { name: '멧돼지', hp: 14, speed: 40, dmg: 10, r: 7, drop: { hide: 3, meat: 3 }, wild: true },
    frog: { name: '독개구리', hp: 3, speed: 22, dmg: 0, r: 4, drop: {}, wild: true, teaches: 'frog' }, // 잡으면 독화살 제조법을 안다
  };
  // 날짜별 습격
  // 난이도. harm 적의 공격력 · tough 적의 체력 · raid 습격 수 · need 허기·갈증 · regrow 가지·조약돌이 다시 나는 시간 배수 · scrap 아침마다 생기는 잔해
  const LEVELS = [
    { name: '쉬움', harm: 0.6, tough: 0.75, raid: 0.7, need: 0.7, regrow: 2, scrap: 3 },
    { name: '보통', harm: 1, tough: 1, raid: 1, need: 1, regrow: 3, scrap: 2 },
    { name: '어려움', harm: 1.4, tough: 1.3, raid: 1.35, need: 1.3, regrow: 4, scrap: 2 },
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
  const STAGE_NAME = ['없음', '짓는 중', ...CABIN.map(c => c.name)];
  // 집은 터 다지기 → 바닥 → 벽·지붕 순서로 짓는다. cabin.step: 0 터만 잡음, 1 다짐, 2 바닥 있음
  const FLOORS = [
    { base: 'wood', label: '나무 바닥', cost: { wood: 12 } }, // 집 안이 더 따뜻하다
    { base: 'concrete', label: '콘크리트 바닥', cost: { stone: 14, iron: 2 } }, // 습격 피해가 25% 준다
  ];
  const HOUSE_HP = [0, 0, 160, 300, 520];
  const SHELTER = [1, 1, 0.65, 0.35, 0.1];
  // 집 안에 있어도 지붕이 허술하면 비와 폭풍이 샌다 (단계별 비율). 벙커는 새지 않는다
  const LEAK = [1, 1, 0.5, 0.15, 0];
  const ROOMS = { cabin: [[8, 6], [11, 8], [14, 10]], bunker: [[7, 5], [10, 7], [13, 9]] };
  const EXPAND = {
    cabin: [{ wood: 30, stone: 15 }, { hardwood: 10, stone: 30, ingot: 4 }],
    bunker: [{ stone: 30, iron: 8 }, { stone: 40, ingot: 6, steel: 1 }],
  };
  const STATION_NAME = { bench: '작업대', furnace: '화로', fire: '모닥불', pot: '모닥불 옆 코펠' };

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
  const packPaving = a => { const out = []; for (let k = 0; k < a.length; k++) if (a[k]) out.push(k, a[k]); return out; }; // [칸, 종류, …]
  const unpackPaving = list => { // 저장·방장이 보낸 값이라 칸과 종류가 맞는 것만 받는다
    const a = new Uint8Array(MAP * MAP), kinds = Object.values(PAVE);
    for (let i = 0; Array.isArray(list) && i + 1 < list.length; i += 2) if (Number.isInteger(list[i]) && list[i] >= 0 && list[i] < a.length && kinds.includes(list[i + 1])) a[list[i]] = list[i + 1];
    return a;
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
  const emit = (s, type, extra) => { s.fx.push({ type, who: s.world ? null : s.id, where: s.world ? null : s.inside, ...extra }); };
  const toast = (s, text) => emit(s, 'toast', { text });
  const tell = (s, text) => emit(s, 'toast', { text, who: null }); // 둘 다 알아야 하는 소식
  const deny = (s, text) => { toast(s, text); emit(s, 'deny'); return false; };
  const popup = (s, card) => { s.popups.push(card); emit(s, card.loot ? 'reward' : 'event'); };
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
  const cap = s => (CAPS[s.tools.bag] || CAPS[0]) + (RIDES[s.ride]?.carry || 0) + 10 * rank(s, 'pack');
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
  function heap(s, items, at) { // 그 자리(실내·물 위라면 문 앞·발밑)에 쌓는다
    let p = s.inside && at === s.player ? s.out : at;
    if (s.water[tileKey(p)] === WATER) p = outside(s);
    let pile = closest(s.drops.filter(d => d.mine === undefined), p, 14);
    if (!pile) s.drops.push(pile = { x: Math.round(p.x), y: Math.round(p.y), items: {} });
    for (const [k, n] of Object.entries(items)) pile.items[k] = (pile.items[k] || 0) + n;
  }
  function spill(s, items, at) { // 넘친 것은 그 자리에 남긴다
    heap(s, items, at);
    toast(s, `가득 차서 바닥에 남겼다: ${listText(items)}`);
  }
  // 누구의 손도 거치지 않은 것(로봇·방어 시설·집 마당): 혼자면 내 가방, 여럿이면 보관 상자에 넣고 남으면 바닥에 둔다
  function haul(s, items, at) {
    if (!s.crew.length) return gain(s, items, at);
    const left = { ...items };
    for (const b of s.builds) {
      const room = BUILDS[b.type].hold;
      if (!room) continue;
      for (const k in left) {
        const have = b.store?.[k] || 0, n = Math.min(left[k], room - have);
        if (n > 0) { (b.store || (b.store = {}))[k] = have + n; left[k] -= n; }
      }
    }
    const rest = Object.fromEntries(Object.entries(left).filter(([, n]) => n > 0));
    if (Object.keys(rest).length) heap(s, rest, at);
  }
  function scavenge(s) { // 바닥에 남긴 것은 자리가 나면 지나가며 줍는다
    if (s.inside) return;
    for (const pile of [...s.drops]) {
      if (dist(s.player, pile) > 16 || (pile.mine !== undefined && pile.mine !== (s.tag || s.id))) continue;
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
  const fueled = s => s.tank > 0 || s.inv.gas > 0;
  const digger = s => level(s, 'shovel') > 1 && fueled(s); // 기름이 없으면 굴착기 대신 삽질
  function burnFuel(s, n) { // 탱크가 비면 가방의 기름을 한 통 붓는다
    if (!(s.tank > 0)) {
      if (!(s.inv.gas > 0)) return;
      s.inv.gas--;
      s.tank = CAN;
    }
    s.tank = Math.max(0, s.tank - n);
    if (!fueled(s)) tell(s, '기름이 떨어졌다. 걸어서 가자 (화로에서 기름을 만든다)');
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
    if (!max || s.used[k] >= max || (jobOf(s).save && rand(s) < 0.5) || (rank(s, 'sturdy') && rand(s) < 0.15 * rank(s, 'sturdy'))) return;
    if (++s.used[k] < max) return;
    tell(s, worn(s, k));
    emit(s, 'snap');
  }
  const power = (tools, kind) => (MELEE[kind] ? MELEE[kind].dmg[tools[kind]] : { pick: tools.pick, hammer: tools.hammer && 2, saw: tools.saw && 7, drill: tools.drill && 4 }[kind]) || 1;
  // 손에 든 것이 없으면(자동) 가진 것 가운데 초당 피해가 가장 큰 무기
  const dps = (tools, k) => (power(tools, k) * (MELEE[k].hits || 1)) / (MELEE[k].every || 0.38);
  const weapon = (tools, held) => (held && held !== 'bow' && held !== 'gun' && tools[held] ? held
    : Object.keys(MELEE).filter(k => tools[k]).sort((a, b) => dps(tools, b) - dps(tools, a))[0] || '');

  // ── 여러 사람 (최대 4명) ────────────────────────────────
  // 규칙은 "지금 움직이는 사람" 하나만 본다. 다른 사람의 몫은 s.crew 에 두고 차례마다 맞바꾼다. id = 사람 번호 (방장 0)
  const OWN = ['id', 'job', 'player', 'hp', 'food', 'temp', 'face', 'inside', 'out', 'action', 'goal', 'fishing',
    'atkCd', 'swing', 'shooting', 'dash', 'dodgeCd', 'safe', 'combo', 'comboT', 'outfit', 'held', 'wear', 'down', 'hydration', 'bleed', 'web', 'ride', 'light', 'burn', 'ammo', 'inv', 'tools', 'used', 'popups', 'tank', 'grow', 'tag']; // 가진 것과 성장은 각자 (연구 learned 는 함께)
  function as(s, who, fn) {
    const other = who === s.id ? null : s.crew.find(q => q.id === who);
    if (who !== s.id && !other) return;
    const world = s.world;
    const trade = () => { if (other) for (const k of OWN) [s[k], other[k]] = [other[k], s[k]]; };
    trade();
    s.world = false;
    try { return fn(); } finally { trade(); s.world = world; }
  }
  const bodies = s => [s, ...s.crew];
  const spot = q => (q.inside ? q.out : q.player); // 바깥 지도에서의 위치
  // 곁(같은 곳, range 안)의 동료 가운데 want 에 맞는 가장 가까운 사람
  const beside = (s, range, want = () => true) => s.crew
    .filter(q => q.inside === s.inside && dist(q.player, s.player) < range && want(q))
    .sort((a, b) => dist(a.player, s.player) - dist(b.player, s.player))[0] || null;
  const fallen = q => q.down > 0;
  const standing = q => !q.down;
  // q 곁에 그 직업의 동료가 서 있는가 (자기 직업은 자기에게 안 겹친다)
  const aura = (s, q, job) => bodies(s).some(o => o !== q && o.job === job && !o.down && o.inside === q.inside && dist(o.player, q.player) < AURA);
  const outfitOk = i => Number.isInteger(i) && i >= 0 && i < 6;

  const blankBag = () => Object.fromEntries(Object.keys(ITEMS).map(k => [k, 0]));
  const blankTools = () => Object.fromEntries(Object.keys(TOOLS).map(k => [k, 0]));
  const blankUsed = () => Object.fromEntries(Object.keys(LIFE).map(k => [k, 0]));
  function join(s, outfit, job, key) { // 새 동료의 번호를 돌려준다. 꽉 찼으면 0. key = 그 친구의 이름표
    const id = [1, 2, 3].find(i => !bodies(s).some(q => q.id === i));
    if (!id) return 0;
    const tag = /^[a-z0-9]{8,40}$/i.test(key || '') ? key : '';
    const inv = tag ? (s.bags[tag] = { ...blankBag(), ...s.bags[tag] }) : blankBag();
    const kit = tag ? (s.kits[tag] ||= {}) : {}; // 도구와 닳은 정도. 가방처럼 이름표로 남긴다
    kit.tools = { ...blankTools(), ...kit.tools };
    kit.used = { ...blankUsed(), ...kit.used };
    kit.grow ||= blankGrow();
    const at = spot(s), q = {
      id, tag, job: Object.hasOwn(JOBS, job) ? job : '',
      player: { x: at.x + id * 8, y: at.y, walk: 0 }, hp: 0, food: 100, temp: 100, hydration: 100, bleed: 0, face: [0, 1], inside: null, out: null,
      action: null, goal: null, fishing: null, atkCd: 0, swing: 0, shooting: false, dash: null, dodgeCd: 0, safe: 3, combo: 0, comboT: 0,
      outfit: outfitOk(outfit) ? outfit : 3, held: '', wear: '', down: 0, web: 0, ride: '', light: 0, burn: 0, ammo: 'arrow', inv, tools: kit.tools, used: kit.used, grow: kit.grow, popups: [],
      tank: 0, // shortcut: 나갔다 오면 탱크에 남은 기름은 사라진다 (기름통은 가방에 남는다)
    };
    q.hp = maxHp(s, q);
    s.crew.push(q);
    return id;
  }
  function part(s, id) { // id 가 없으면 모두 나간다
    s.crew = id === undefined ? [] : s.crew.filter(q => q.id !== id);
    if (s.ping && (id === undefined || s.ping.by === id)) s.ping = null;
    if (s.down && s.crew.every(q => q.down)) { s.down = 0; s.hp = Math.max(s.hp, 20); } // 일으킬 사람이 없어져 지는 일은 없게
  }
  function standUp(s, m) { // s 가 곁의 동료 m 을 일으킨다
    Object.assign(m, { down: 0, hp: Math.round(maxHp(s, m) * (knack(s, 'medic', 1) ? 0.7 : 0.4)), temp: Math.max(m.temp, 40), food: Math.max(m.food, 20), hydration: Math.max(m.hydration, 20), bleed: 0, safe: 2.5 });
    s.stats.revives = (s.stats.revives || 0) + 1;
    earn(s, 10);
    emit(s, 'revive', { x: m.player.x, y: m.player.y });
    tell(s, `${nameOf(m)}${josa(nameOf(m))} 다시 일어섰다`);
  }
  function ping(s) {
    if (!s.crew.length || (s.ping && s.ping.by === s.id && s.ping.t > 5)) return;
    s.ping = { x: s.player.x, y: s.player.y, inside: s.inside, by: s.id, t: 6 };
    emit(s, 'ping', { who: null, where: null });
    for (const q of s.crew) emit(s, 'toast', { text: `${nameOf(s)}${josa(nameOf(s))} 부른다`, who: q.id });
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
  const vision = (c, lit) => 132 - (lit ? 40 : 96) * c.dark - (c.storm ? 12 : 0); // 어두운데 불이 없으면 발치만 보인다

  // ── 생성 ──────────────────────────────────────────────
  function create(seed = Date.now() >>> 0, map = 2, bare = false) {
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
      inv: blankBag(),
      bags: {}, // 함께하는 친구의 가방 (이름표 → 가방). 나갔다 다시 와도, 저장했다 열어도 남는다
      tools: blankTools(),
      kits: {}, // 함께하는 친구의 도구 (이름표 → { tools, used })
      learned: {},
      player: { x: mid, y: mid, walk: 0 }, face: [0, 1],
      cabin: { ...site(angle, 15, 48), stage: 1, hp: 0, level: 1, items: [], floor: 0, wallc: 0 },
      bunker: { ...site(angle + Math.PI * (0.7 + gen() * 0.6), 24, 32), open: false, level: 1, items: [], floor: 1, wallc: 1 },
      angle, inside: null, out: null,
      water: new Uint8Array(MAP * MAP), nodes: [], extra: [], at: new Map(), builds: [], grid: new Map(),
      explored: new Uint8Array(MAP * MAP), biome: new Uint8Array(MAP * MAP), region: new Uint8Array(MAP * MAP), home: 0,
      known: { cabin: false, bunker: false },
      mobs: [], raid: [], raidGap: 0, raidTimer: 0, siege: 0, mobId: 0, shots: [],
      action: null, goal: null, fishing: null, atkCd: 0, swing: 0, shooting: false,
      dash: null, dodgeCd: 0, safe: 0, combo: 0, comboT: 0, crate: null, crateDay: 0,
      bag: [], events: 0,
      stats: { kills: 0, fish: 0, fences: 0, ingots: 0, hardwood: 0, crafted: 0, crates: 0 },
      step: 0, won: false, outfit: 0, held: '', wear: '', web: 0, ride: '', power: 0, tank: 0, light: 0, burn: 0,
      used: blankUsed(), drops: [], arrows: [], wildT: 30,
      chapter: 1, trial: null, errand: null, errandNo: 0, grow: blankGrow(), seen: {}, // seen = 경험치를 이미 준 처음 겪는 일 (땅·건물)
      soil: new Uint8Array(MAP * MAP), filled: new Uint8Array(MAP * MAP), paving: new Uint8Array(MAP * MAP), // 개간한 칸, 흙으로 메운 칸, 깐 바닥
      curing: [], // 메운 뒤 비옥해지길 기다리는 칸 { k, at }
      sod: {}, // 아직 잔디가 덜 자란 간 칸 → 간 시각
      diff: 1, // LEVELS 번호
      wall: new Uint8Array(MAP * MAP), caves: [], delve: {}, relics: [], // 동굴 벽·자리·상태, 찾은 유물
      ruins: [], trail: null, looted: [], perks: {}, razed: [], // 폐허 자리, 흙길, 뒤진 곳, 혜택 받은 날, 해체한 곳
      cat: null, trader: null, catDay: 0, traderDay: 0, // 손님
      popups: [], fx: [], over: null,
      crew: [], id: 0, job: '', ammo: 'arrow', world: false, down: 0, ping: null,
    };
    makeLand(s, gen, field);
    makeWater(s, gen, field);
    generate(s, gen);
    // 지도를 만든 뒤 거점 자리를 비운다: 터는 내가 고른다. lot = 터를 고를 수 없던 때의 저장이 쓰던 자리
    s.lot = {};
    for (const where of ['cabin', 'bunker']) {
      const r = s[where];
      s.lot[where] = { x: r.x, y: r.y };
      r.x = r.y = NOWHERE;
    }
    s.caves = planCaves(s.seed);
    s.ruins = planRuins(s);
    if (!bare) { carve(s); raze(s); } // 저장을 불러올 때는 지어 둔 것을 되살린 뒤에 판다
    reveal(s, mid, mid, 128);
    s.seen['l' + s.biome[key(MID, MID)]] = 1; // 시작한 땅은 '새 땅'이 아니다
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
    return tx > 0 && ty > 0 && tx < MAP - 1 && ty < MAP - 1 && !s.water[key(tx, ty)] && !s.soil[key(tx, ty)] && !s.paving[key(tx, ty)] && !s.wall[key(tx, ty)] && !caveTile(s, tx, ty, 3)
      && Math.hypot(p.x - SIZE / 2, p.y - SIZE / 2) > 36 && rectDist(p, s.cabin) > 28 && rectDist(p, s.bunker) > 28;
  };
  const canSeed = (s, tx, ty) => !s.at.has(key(tx, ty)) && vacant(s, tx, ty);
  // 게임 중에 생긴 자원은 저장·전송할 수 있게 따로 적어 둔다
  const sprout = (s, type, tx, ty) => { addNode(s, type, tx, ty); s.extra.push({ type, tx, ty }); };

  const MORE = { tree: 0.025, rock: 0.018 }; // 흔한 돌·나무를 땅마다 더 흩는 확률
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
    // 더 흩는 것은 따로 뽑아 뒤에 붙인다: 앞의 자원 번호가 그대로라 예전 저장이 어긋나지 않는다
    const before = s.nodes.length;
    gen = rng((s.seed ^ 0x5705c) >>> 0);
    ring('tree', home, 56, 260, 12);
    ring('rock', home, 56, 260, 14);
    for (let ty = 1; ty < MAP - 1; ty++) {
      for (let tx = 1; tx < MAP - 1; tx++) {
        const v = gen(), type = v < MORE.tree ? 'tree' : v < MORE.tree + MORE.rock ? 'rock' : null;
        if (type && canSeed(s, tx, ty)) addNode(s, type, tx, ty);
      }
    }
    s.sown = s.nodes.length - before;
    s.nodes.filter(n => n.type === 'debris').forEach((n, i) => { if (i >= 7 && i % 3) n.gone = -1; }); // 낡은 상자가 너무 많지 않게 (번호는 그대로 둔다)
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
        broke(s, n);
        Object.assign(bot, { load: yieldOf(n, 2), state: 'back', i: -1 });
        continue;
      }
      if (!fly(bot, home, dt)) { if (bot.state === 'back') spendPower(s, BOT.drain * dt); continue; }
      if (bot.load) { haul(s, bot.load, home); bot.load = null; }
      bot.state = 'idle';
      if ((bot.t -= dt) > 0) continue;
      bot.t = 1;
      const next = botTarget(s, home);
      if (next) Object.assign(bot, { i: s.nodes.indexOf(next), state: 'go' });
    }
  }

  // 밭·채석장에 거둘 것이 쌓이고, 묘목은 나무가 된다
  function cultivate(s, dt) {
    for (const i of s.bunker.items) {
      if (i.type === 'mushbed' && !i.stock && (i.grow = (i.grow || 0) + dt) >= MUSH) { i.stock = 1; i.grow = 0; }
    }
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

  function reap(s, b, mates = []) {
    // 채석장은 담을 수 있는 만큼만 가져가고 나머지는 남는다
    const n = b.type === 'quarry' ? Math.min(b.stock, Math.max(0, cap(s) - s.inv.stone)) : b.stock;
    if (!n) return;
    const loot = BUILDS[b.type].get(n), plot = ZONES[1];
    if (b.type === 'farm' && plot.ground(s, key(b.tx, b.ty)) && inZone(s, 'plot', itemPos(b))) for (const k in loot) loot[k]++;
    spread(s, loot, itemPos(b), mates);
    earn(s, 3);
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
    if (s.dive) return s.dive.comfort;
    const count = {};
    let sum = 0;
    const yard = s.builds.filter(b => BUILDS[b.type].cozy && [s.cabin, s.bunker].some(r => rectDist(itemPos(b), r) < YARD_COZY));
    for (const item of [...s.cabin.items, ...s.bunker.items, ...yard]) {
      count[item.type] = (count[item.type] || 0) + 1;
      if (count[item.type] > 3) continue; // 같은 가구는 3개까지만
      const cozy = BUILDS[item.type].cozy || 0;
      sum += cozy + (cozy && yard.includes(item) && s.paving[key(item.tx, item.ty)] === PAVE.deck ? 1 : 0); // 데크 위 마당 가구 +1
    }
    return sum + Math.min(LAWN_MAX, (lawnNear(s) / LAWN_PER) | 0) + (zoneCheck(s, ZONES[3]).anchors.length ? NOOK_COZY : 0) + Math.min(BLOOM_COZY, yard.filter(b => blooming(s, b)).length);
  }
  const blooming = (s, b) => b.type === 'flowerbed' && b.wet > s.t;
  function sprinkle(s, b) { // 곁의 꽃밭까지 한 번에 적신다
    for (const q of s.builds) if (q.type === 'flowerbed' && Math.abs(q.tx - b.tx) <= 1 && Math.abs(q.ty - b.ty) <= 1) q.wet = s.t + CYCLE;
    emit(s, 'water', itemPos(b));
  }
  // 손님: 낮에 조건이 맞으면 오고 밤이 되면 간다
  function visitors(s, dt) {
    const c = clock(s.t), tick = s.t >= (s.visitAt || 0);
    if (tick) s.visitAt = s.t + 0.5;
    if (tick && c.rain) for (const b of s.builds) if (b.type === 'flowerbed') b.wet = s.t + CYCLE;
    if (c.night) return void (s.cat = s.trader = null);
    if (s.cat) stroll(s, dt);
    if (!tick) return;
    if (!s.cat && s.catDay !== c.day) {
      const beds = s.builds.filter(b => blooming(s, b));
      if (beds.length >= CAT_BLOOMS) {
        const to = itemPos(beds[(rand(s) * beds.length) | 0]);
        s.cat = { x: to.x, y: to.y, to, wait: 6, petted: false };
        s.catDay = c.day;
        tell(s, '꽃 냄새를 맡고 고양이가 놀러 왔다');
      }
    }
    if (!s.trader && c.day - s.traderDay >= TRADER_GAP && comfort(s) >= TRADER_COZY) {
      const spot = guestSpot(s);
      if (!spot) return;
      callTrader(s, spot);
      s.traderDay = c.day;
      tell(s, '아늑하다는 소문을 듣고 떠돌이 상인이 찾아왔다');
    }
  }
  // ── 상인 의뢰: 한 번에 하나, 마칠 때까지 남는다 ──
  const ERRANDS = [ // [줄 것, 수, 받는 것, 수, 경험치]
    ['wood', 20, 'wire', 2, 80], ['stone', 20, 'cell', 2, 80], ['fish', 5, 'gas', 2, 100],
    ['hide', 4, 'page', 1, 120], ['iron', 10, 'tire', 1, 120], ['hardwood', 6, 'ingot', 2, 150],
  ];
  const RESPEC = { berry: 10, iron: 3 }; // 특성 다시 찍는 값
  const atTrader = s => !!s.trader && !s.inside && dist(s.player, s.trader) <= 40;
  function deliver(s) {
    const e = ERRANDS[s.errand];
    if (!e || !atTrader(s)) return false;
    const [give, n, get, m, xp] = e;
    if (s.inv[give] < n) return deny(s, `필요: ${costText({ [give]: n })}`);
    pay(s, { [give]: n });
    gain(s, { [get]: m }, s.player);
    s.errand = null;
    s.errandNo++;
    tell(s, '상인의 의뢰를 마쳤다');
    emit(s, 'craft', { x: s.trader.x, y: s.trader.y });
    earnAll(s, xp);
    return true;
  }
  function respec(s) {
    if (!atTrader(s) || !Object.keys(s.grow.perk).length) return false;
    if (!has(s, RESPEC)) return deny(s, `필요: ${costText(RESPEC)}`);
    pay(s, RESPEC);
    s.grow.perk = {};
    s.hp = Math.min(s.hp, maxHp(s));
    toast(s, '특성을 모두 되돌렸다');
    return true;
  }
  function callTrader(s, spot) {
    s.errand ??= s.errandNo % ERRANDS.length;
    const pool = OFFERS.map((_, i) => i), offers = [0, 1, 2].map(() => pool.splice((rand(s) * pool.length) | 0, 1)[0]);
    s.trader = { x: spot.x, y: spot.y, offers, left: offers.map(() => STOCK) };
  }
  function guestSpot(s) { // 꽃밭이나 마당 물건, 없으면 집 곁의 빈 땅
    const near = s.builds.find(b => blooming(s, b)) || s.builds.find(b => BUILDS[b.type].cozy && nearHome(s, b));
    const c = near ? itemPos(near) : center(s.cabin), tx = (c.x / TILE) | 0, ty = (c.y / TILE) | 0;
    for (let r = 2; r < 9; r++) {
      for (const [dx, dy] of [[0, r], [r, r], [r, 0], [r, -r], [0, -r], [-r, -r], [-r, 0], [-r, r]]) {
        const k = key(tx + dx, ty + dy), p = cell(tx + dx, ty + dy);
        if (!s.water[k] && !s.grid.has(k) && !blocked(s, p.x, p.y, 'player')) return p;
      }
    }
    return null;
  }
  function stroll(s, dt) { // 고양이는 꽃밭 사이를 어슬렁거린다. 사람이 곁에 오면 가만히 있는다
    const cat = s.cat;
    if (bodies(s).some(q => !q.inside && dist(q.player, cat) < 28)) return;
    const far = dist(cat, cat.to);
    if (far > 1) {
      const go = Math.min(far, 20 * dt);
      cat.x += (cat.to.x - cat.x) / far * go;
      cat.y += (cat.to.y - cat.y) / far * go;
      return;
    }
    if ((cat.wait -= dt) > 0) return;
    const beds = s.builds.filter(b => b.type === 'flowerbed');
    if (beds.length) cat.to = itemPos(beds[(rand(s) * beds.length) | 0]);
    cat.wait = 4 + rand(s) * 5;
  }
  function pet(s) {
    const cat = s.cat;
    if (!cat) return;
    emit(s, 'purr', { x: cat.x, y: cat.y });
    if (cat.petted) return toast(s, '고양이가 기분 좋게 가르랑거린다');
    cat.petted = true;
    s.hp = clamp(s.hp + PET_HEAL, 0, maxHp(s));
    tell(s, '고양이가 선물을 물어다 놓았다');
    gain(s, CAT_GIFTS[(rand(s) * CAT_GIFTS.length) | 0], cat);
  }
  function trade(s, i) {
    const t = s.trader, offer = t && OFFERS[t.offers[i]];
    if (!offer || s.inside || !(t.left[i] > 0) || dist(s.player, t) > 40) return false;
    const [give, n, get, m] = offer;
    if (s.inv[give] < n) return deny(s, `필요: ${costText({ [give]: n })}`);
    if (full(s, get)) return deny(s, fullText(s, get));
    pay(s, { [give]: n });
    gain(s, { [get]: m }, s.player);
    t.left[i]--;
    emit(s, 'craft', { x: t.x, y: t.y });
    return true;
  }
  // 불러온 값은 모양이 맞는 것만 받는다
  const spotted = v => !!v && Number.isFinite(v.x) && Number.isFinite(v.y);
  const nearHome = (s, b) => [s.cabin, s.bunker].some(r => rectDist(itemPos(b), r) < YARD_COZY);
  // 기준마다 모자란 것을 센다. 다 갖춘 기준은 모두, 모자란 것은 가장 덜 모자란 기준의 것을 돌려준다
  function zoneCheck(s, z) {
    const fits = (b, [types, , , loose]) => [].concat(types).includes(b.type) && (!z.home || nearHome(s, b)) && (!!loose || !z.ground || z.ground(s, key(b.tx, b.ty)));
    let short = z.parts.map(([, n, label]) => ({ label, n })), least = Infinity;
    const anchors = [];
    for (const a of s.builds) {
      if (!fits(a, z.parts[0])) continue;
      const near = s.builds.filter(b => dist(itemPos(b), itemPos(a)) <= ZONE_R);
      const lack = z.parts.map(p => ({ label: p[2], n: p[1] - near.filter(b => fits(b, p)).length })).filter(m => m.n > 0);
      const total = lack.reduce((n, m) => n + m.n, 0);
      if (!total) anchors.push(a);
      if (total < least) [least, short] = [total, lack];
    }
    return { anchors, missing: short.map(m => `${m.label} ${m.n}`) };
  }
  const zoneStatus = s => ZONES.map(z => {
    const { anchors, missing } = zoneCheck(s, z);
    return { id: z.id, name: z.name, need: z.need, effect: z.effect, done: anchors.length > 0, missing, anchors };
  });
  const inZone = (s, id, pos) => zoneCheck(s, ZONES.find(z => z.id === id)).anchors.some(a => dist(itemPos(a), pos) <= ZONE_R);
  // 작업장 곁에서는 가장 많이 드는 재료를 하나 아낀다 (1개만 드는 것은 그대로)
  function craftCost(s, id) {
    const cost = RECIPES[id].cost, top = Object.keys(cost).sort((a, b) => cost[b] - cost[a])[0];
    return cost[top] > 1 && !s.inside && inZone(s, 'shop', s.player) ? { ...cost, [top]: cost[top] - 1 } : cost;
  }
  function watchZones(s) { // 새로 생긴 구역은 한 번 알린다. 처음(새 게임·불러온 직후)에는 조용히 적어 둔다
    if (s.t < (s.zoneAt || 0)) return;
    s.zoneAt = s.t + 0.5;
    const now = ZONES.filter(z => zoneCheck(s, z).anchors.length).map(z => z.id);
    if (s.zoneOn) for (const z of ZONES) if (now.includes(z.id) && !s.zoneOn.includes(z.id)) tell(s, `${z.name} 완성 · ${z.effect}`);
    s.zoneOn = now;
  }
  function lawnNear(s) { // 거점 곁에 깐 잔디 칸 수
    const seen = new Set(), tile = v => Math.min(MAP - 1, Math.max(0, (v / TILE) | 0));
    for (const r of [s.cabin, s.bunker]) {
      for (let y = tile(r.y - YARD_COZY); y <= tile(r.y + r.h + YARD_COZY); y++) {
        for (let x = tile(r.x - YARD_COZY); x <= tile(r.x + r.w + YARD_COZY); x++) {
          if (s.paving[key(x, y)] === PAVE.lawn && rectDist(cell(x, y), r) < YARD_COZY) seen.add(key(x, y));
        }
      }
    }
    return seen.size;
  }
  const maxHp = (s, q = s) => { const c = comfort(s); return 100 + (c >= 30 ? 60 : c >= 18 ? 40 : c >= 8 ? 20 : 0) + (jobOf(q).hp || 0) + 10 * rank(q, 'vigor'); };

  const buildsNear = (s, type, range) => s.builds.filter(b => b.type === type && dist(cell(b.tx, b.ty), s.player) < range);
  const litFire = s => !s.inside && buildsNear(s, 'campfire', 44).some(b => b.fuel > 0);
  function station(s, name) {
    const type = name === 'fire' ? 'campfire' : name;
    if (s.inside) return s[s.inside].items.some(i => i.type === (name === 'fire' ? 'stove' : name)) || (name === 'fire' && fixtures(s).includes('hearth'));
    if (name === 'fire') return litFire(s);
    if (name === 'pot') return litFire(s) && buildsNear(s, 'cookpot', 48).length > 0;
    return buildsNear(s, type, 48).length > 0;
  }

  // ── 동굴 ──────────────────────────────────────────────
  // 지도 위의 던전 입구. 안은 던전 층이 대신하므로 바위 몇 개와 계단뿐이다
  const CAVE = 5; // 한 변 (칸)
  const CAVE_PLAN = [ // 뒤를 바위가 두르고 앞이 트였다
    '.###.',
    '##.##',
    '#...#',
    '.....',
    '.....',
  ];
  const RELICS = {
    lamp: { name: '광부의 태엽등', note: '연료 없이 어둠을 밝힌다' },
    charm: { name: '사냥꾼의 이빨 부적', note: '사냥감에서 하나 더 얻는다' },
    glove: { name: '장인의 가죽 장갑', note: '모든 작업이 25% 빨라진다' },
  };
  const turned = (c, u, v) => { // c.turn 만큼 90도씩 돌린 자리
    let x = u, y = v;
    for (let i = 0; i < c.turn; i++) [x, y] = [CAVE - 1 - y, x];
    return [c.tx + x, c.ty + y];
  };
  const inCave = (c, u, v) => cell(...turned(c, u, v));
  const mouthAt = c => inCave(c, (CAVE - 1) / 2, (CAVE - 1) / 2); // 가운데의 던전 계단
  const caveTile = (s, tx, ty, m = 0) => s.caves.find(c => tx >= c.tx - m && ty >= c.ty - m && tx < c.tx + CAVE + m && ty < c.ty + CAVE + m);
  const caveAt = (s, p, m = 0) => caveTile(s, (p.x / TILE) | 0, (p.y / TILE) | 0, m);
  const ruinRect = r => ({ x: r.tx * TILE, y: r.ty * TILE, w: RUINS[r.kind].size * TILE, h: RUINS[r.kind].size * TILE });
  function planRuins(s) { // 씨앗만으로 정해지므로 저장하지 않는다
    const gen = rng((s.seed ^ 0x51ab1e) >>> 0), out = [];
    const fits = (tx, ty, n) => {
      for (let y = ty - 1; y <= ty + n; y++) for (let x = tx - 1; x <= tx + n; x++) {
        if (x < 2 || y < 2 || x > MAP - 3 || y > MAP - 3 || s.water[key(x, y)] || caveTile(s, x, y, 4)) return false;
      }
      if (Object.values(s.lot).some(l => Math.hypot(tx + n / 2 - l.x / TILE, ty + n / 2 - l.y / TILE) < 12)) return false; // 시작 때의 거점 터 둘레는 둔다
      return out.every(r => { const m = RUINS[r.kind].size; return tx > r.tx + m + 2 || r.tx > tx + n + 2 || ty > r.ty + m + 2 || r.ty > ty + n + 2; });
    };
    for (const [kind, d] of Object.entries(RUINS)) {
      const [near, far] = d.big ? [22, 52] : d.stone ? [18, 58] : [15, 50];
      for (let made = 0, tries = 0; made < (d.many || 1) && tries < 600; tries++) {
        const a = gen() * Math.PI * 2, r = near + gen() * (far - near);
        const tx = Math.round(MID + Math.cos(a) * r - d.size / 2), ty = Math.round(MID + Math.sin(a) * r - d.size / 2);
        if (!fits(tx, ty, d.size) || (d.stone && tries < 300 && s.biome[key(tx, ty)] !== ROCKY)) continue; // 절벽은 바위산에 먼저
        out.push({ kind, tx, ty, ...(made && !d.stone ? { off: true } : {}) }); // 같은 작은 건물은 한 채만 (번호는 그대로: 예전 저장)
        made++;
      }
    }
    return out;
  }
  function raze(s, natural = s.nodes.length) { // natural = 지도가 만든 자원 수. 그 뒤에 심거나 돋은 것은 둔다
    const mine = new Set(s.nodes.slice(natural)); // 폐허 자리를 비우고 길을 막는다. 뒤질 곳은 가까운 큰 폐허와 흙길로 잇는다
    s.trail = new Uint8Array(MAP * MAP);
    const live = s.ruins.filter(r => !r.off);
    for (const r of live) {
      const n = RUINS[r.kind].size;
      for (let y = r.ty - 2; y <= Math.min(MAP - 2, r.ty + n + 4); y++) for (let x = r.tx - 2; x <= Math.min(MAP - 2, r.tx + n + 4); x++) {
        const k = key(x, y), node = s.at.get(k);
        const close = x >= r.tx - 1 && y >= r.ty - 1 && x <= r.tx + n && y <= r.ty + n; // 둘레 1칸은 모두, 화면 앞쪽은 가리는 큰 나무만 더 비운다
        if (node && !mine.has(node) && (close || node.type === 'tree')) node.gone = -1;
        if (x >= r.tx && y >= r.ty && x < r.tx + n && y < r.ty + n) s.wall[k] = 1;
      }
    }
    const door = r => [r.tx + (RUINS[r.kind].size >> 1), r.ty + RUINS[r.kind].size];
    const big = live.filter(r => RUINS[r.kind].big);
    for (const r of live) {
      if (RUINS[r.kind].big || !RUINS[r.kind].loot || !big.length) continue;
      let [x, y] = door(r);
      const [gx, gy] = door(big.reduce((a, b) => (Math.hypot(b.tx - x, b.ty - y) < Math.hypot(a.tx - x, a.ty - y) ? b : a)));
      for (let n = 0; n < 40 && (x !== gx || y !== gy); n++) {
        s.trail[key(x, y)] = 1;
        if (Math.abs(gx - x) > Math.abs(gy - y)) x += Math.sign(gx - x); else y += Math.sign(gy - y);
      }
    }
  }
  function search(s, i) { // 폐허 뒤지기: 한 번만
    const r = s.ruins[i], d = r && !r.off && RUINS[r.kind];
    if (!d?.loot || s.looted.includes(i)) return;
    const loot = chestLoot(s, d.loot);
    for (const [k, n] of Object.entries(d.extra || {})) loot[k] = (loot[k] || 0) + n;
    s.looted.push(i);
    earn(s, 15);
    gain(s, loot, s.player, true);
    const next = d.use ? `\n다음에 오면: ${d.label} · 도끼로 해체도 된다` : d.razes ? '\n도끼가 있으면 해체할 수 있다' : '';
    popup(s, { art: 'treasure', tier: d.loot, loot, title: d.name, body: `안을 샅샅이 뒤졌다.\n획득: ${listText(loot)}${next}` });
  }
  // 그 건물에서 지금 할 일: search = 첫 방문, use = 큰 시설 혜택, raze = 작은 건물 해체
  const ruinJob = (s, i) => {
    const r = s.ruins[i], d = r && !r.off && RUINS[r.kind];
    if (!d) return '';
    if (d.loot && !s.looted.includes(i)) return 'search';
    return d.use ? 'use' : d.razes ? 'raze' : '';
  };
  const canRaze = (s, i) => { // 보상을 받은(또는 뒤질 것이 없는) 건물은 헐 수 있다
    const r = s.ruins[i], d = r && !r.off && RUINS[r.kind];
    return !!d && !!d.razes && (!d.loot || s.looted.includes(i));
  };
  function perkWhy(s, i) { // 혜택을 지금 못 받는 까닭. 받을 수 있으면 ''
    const d = RUINS[s.ruins[i].kind], used = s.perks[i], c = clock(s.t);
    if (used !== undefined) {
      if (d.once) return '이미 둘러봤다';
      const wait = used + d.every - c.day;
      if (wait > 0) return wait > 1 ? `${wait}일 뒤에 다시 오자` : '내일 다시 오자';
    }
    switch (d.use) {
      case 'drink': return s.hydration < 95 ? '' : '목이 마르지 않다';
      case 'sleep': return c.night ? '' : '아직 잘 시간이 아니다';
      case 'trade': return c.night ? '밤에는 상인이 다니지 않는다' : s.trader ? '상인은 이미 근처에 와 있다' : '';
      case 'radio': return s.crate ? '떨어진 상자부터 열자' : c.storm ? '폭풍이라 무전이 닿지 않는다' : '';
      default: return '';
    }
  }
  function usePerk(s, i) {
    const d = RUINS[s.ruins[i].kind], why = perkWhy(s, i);
    if (why) { // 혜택을 못 받는 참이면, 도끼가 있을 때 해체할지 묻는다 (화면이 확인 창을 띄운다)
      if (!level(s, toolFor(s, { tool: 'axe' }))) return deny(s, why);
      return emit(s, 'askRaze', { i, text: `${why}. ${d.name} — 해체할까요? '${d.label}' 혜택은 다시 못 씁니다.` });
    }
    if (d.use === 'drink') return drink(s, true);
    if (d.use === 'sleep') return sleep(s, true);
    if (d.use === 'fuel') gain(s, { gas: 2 });
    if (d.use === 'study') { gain(s, { page: 1 }); toast(s, '책장 사이에서 설계도 조각을 찾았다'); }
    if (d.use === 'look') { const c = center(ruinRect(s.ruins[i])); reveal(s, c.x, c.y, 420); tell(s, '꼭대기에 오르니 둘레 땅이 한눈에 보인다'); }
    if (d.use === 'trade') {
      const tx = (s.player.x / TILE) | 0, ty = (s.player.y / TILE) | 0;
      const spot = [[1, 0], [-1, 0], [0, 1], [1, 1], [-1, 1], [0, 0]].map(([dx, dy]) => cell(tx + dx, ty + dy))
        .find(p => !s.water[tileKey(p)] && !s.grid.has(tileKey(p)) && !blocked(s, p.x, p.y, 'player')) || { x: s.player.x, y: s.player.y };
      callTrader(s, spot);
      tell(s, '정류장에 떠돌이 상인이 들렀다');
    }
    if (d.use === 'radio') { dropSupply(s); if (!s.crate) return deny(s, '상자를 내릴 자리가 없다'); }
    if (d.every || d.once) s.perks[i] = clock(s.t).day;
  }
  const razeTool = (s, i) => toolFor(s, { tool: RUINS[s.ruins[i].kind].stone ? 'pick' : 'axe' }); // 건물은 도끼, 바위는 곡괭이
  function startRaze(s, i) {
    const tool = razeTool(s, i);
    if (!level(s, tool)) return deny(s, broken(s, tool) ? worn(s, tool) : RUINS[s.ruins[i].kind].stone ? '곡괭이가 있어야 부순다' : '도끼가 있어야 해체한다');
    const big = RUINS[s.ruins[i].kind].big, time = POWERED[tool] ? (big ? 4 : 2.5) : big ? 10 : 6;
    s.action = { kind: 'raze', ruin: i, tool, left: time, total: time, tick: 0.2 };
  }
  function flatten(s, i) { // 해체한 건물: 그림과 벽을 걷어낸다
    const r = s.ruins[i];
    if (!r || r.off) return;
    r.off = true;
    const n = RUINS[r.kind].size;
    for (let y = r.ty; y < r.ty + n; y++) for (let x = r.tx; x < r.tx + n; x++) s.wall[key(x, y)] = 0;
  }
  const onRect = (p, r) => ({ x: clamp(p.x, r.x, r.x + r.w), y: clamp(p.y, r.y, r.y + r.h) });
  function finishRaze(s, a, mates) {
    const r = s.ruins[a.ruin], d = RUINS[r.kind], at = onRect(s.player, ruinRect(r));
    flatten(s, a.ruin);
    s.razed.push(a.ruin);
    wearDown(s, a.tool);
    if (POWERED[a.tool]) spendPower(s, POWERED[a.tool].use);
    emit(s, 'rubble', at);
    tell(s, d.stone ? `${d.name} 부수기 완료 · 빈터가 생겼다` : `${d.name} 해체 완료 · 빈터가 생겼다`);
    spread(s, d.razes, at, mates);
  }
  function planCaves(seed) { // 씨앗만으로 정해지므로 저장하지 않는다. 손님도 같은 자리를 안다
    const gen = rng((seed ^ 0xca7e5) >>> 0), turn = gen() * Math.PI * 2;
    return Object.keys(RELICS).map((relic, i) => {
      const a = turn + (i * Math.PI * 2) / 3, d = 40 + gen() * 12; // 예전 저장의 정해진 터(24칸)와 겹치지 않는 거리
      const at = v => Math.max(3, Math.min(MAP - CAVE - 3, Math.round(MID + v * d - CAVE / 2)));
      return { i, tx: at(Math.cos(a)), ty: at(Math.sin(a)), turn: gen() < 0.5 ? 0 : 3, relic };
    });
  }
  function carve(s) {
    for (const c of s.caves) {
      for (let ty = c.ty - 3; ty <= c.ty + CAVE + 2; ty++) { // 땅은 둘레 1칸, 나무·바위는 계단을 가리지 않게 3칸까지
        for (let tx = c.tx - 3; tx <= c.tx + CAVE + 2; tx++) {
          const k = key(tx, ty), n = s.at.get(k);
          if (n) n.gone = -1;
          if (!caveTile({ caves: [c] }, tx, ty, 1)) continue;
          s.water[k] = s.soil[k] = s.filled[k] = 0;
          s.biome[k] = ROCKY;
        }
      }
      CAVE_PLAN.forEach((row, v) => [...row].forEach((ch, u) => { if (ch === '#') s.wall[key(...turned(c, u, v))] = 1; }));
    }
  }

  // ── 던전 ──────────────────────────────────────────────
  // 동굴 입구로 들어서면 지도를 통째로 바꿔 끼운다. 한 층의 괴물을 다 물리치면 상자와 아래층 계단이 열리고, 5층에 유물이 있다
  const DEEP = 34, DEEPEST = 5, DEEP_AT = MID - DEEP / 2; // 한 층의 변(칸), 층 수, 지도에서의 자리
  const WAVES = [
    { bat: 6, spider: 4 },
    { bat: 5, archer: 4, spider: 3 },
    { ghoul: 5, archer: 4, bomber: 3 },
    { golem: 2, archer: 4, ghoul: 5, spider: 3 },
    { boss: 1, bat: 6, archer: 4 },
  ];
  // 씨앗·동굴·층으로만 정해지므로 저장하지 않고, 손님도 같은 층을 만든다
  function planFloor(seed, i, floor) {
    const gen = rng((seed ^ (0xdee9 + i * 131 + floor * 7919)) >>> 0);
    const g = Array.from({ length: DEEP }, () => Array(DEEP).fill('#'));
    const open = (u, v) => g[v]?.[u] === '.';
    const dig = (u, v, r) => {
      for (let y = 1; y < DEEP - 1; y++) for (let x = 1; x < DEEP - 1; x++) if (Math.hypot(x - u, y - v) <= r) g[y][x] = '.';
    };
    // 넓은 방 다섯을 갈지자로 놓고 너른 길로 잇는다. 미로처럼 좁게 만들지 않는다
    const jit = () => ((gen() * 3) | 0) - 1;
    const rooms = [[8, 26], [25, 26], [17, 17], [8, 9], [25, 8]].map(([u, v], n) => ({ u: u + jit(), v: v + jit(), r: n === 4 ? 7 : 5 + gen() * 1.5 }));
    rooms.forEach((a, n) => {
      dig(a.u, a.v, a.r);
      const b = rooms[n + 1];
      if (b) for (let t = 0; t <= 1; t += 0.05) dig(Math.round(a.u + (b.u - a.u) * t), Math.round(a.v + (b.v - a.v) * t), 2.2);
    });
    for (const a of rooms.slice(1, 4)) { // 화살을 피할 바위 기둥
      for (let n = 0; n < 3; n++) {
        const t = gen() * Math.PI * 2, u = Math.round(a.u + Math.cos(t) * a.r * 0.55), v = Math.round(a.v + Math.sin(t) * a.r * 0.55);
        if ([-1, 0, 1].every(dy => [-1, 0, 1].every(dx => open(u + dx, v + dy)))) g[v][u] = '#';
      }
    }
    const [first, , , before, last] = rooms;
    const dx = last.u - before.u, dy = last.v - before.v, len = Math.hypot(dx, dy) || 1;
    const entry = [first.u, first.v], chest = [last.u, last.v], stair = [Math.round(last.u + (dx / len) * 4), Math.round(last.v + (dy / len) * 4)];
    g[chest[1]][chest[0]] = g[stair[1]][stair[0]] = '.';
    const free = (u, v) => open(u, v) && Math.hypot(u - entry[0], v - entry[1]) >= 9 && Math.hypot(u - chest[0], v - chest[1]) >= 2 && Math.hypot(u - stair[0], v - stair[1]) >= 2
      && [-1, 0, 1].every(b => [-1, 0, 1].every(a => open(u + a, v + b)));
    const tiles = g.flatMap((row, v) => row.map((_, u) => [u, v]));
    const spots = [];
    const pool = tiles.filter(([u, v]) => free(u, v));
    while (spots.length < 16 && pool.length) {
      const [p] = pool.splice((gen() * pool.length) | 0, 1);
      if (spots.every(q => Math.hypot(p[0] - q[0], p[1] - q[1]) >= 2.5)) spots.push(p);
    }
    // 벽에 붙은 바닥: 횃불과 장식 자리 (밟고 지나갈 수 있다)
    const edge = tiles.filter(([u, v]) => open(u, v) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !open(u + a, v + b)));
    const torches = rooms.map(a => edge.filter(([u, v]) => Math.hypot(u - a.u, v - a.v) <= a.r + 1).sort((p, q) => p[0] + p[1] - q[0] - q[1])[0]).filter(Boolean);
    const decor = [];
    const rest = edge.slice();
    while (decor.length < 22 && rest.length) {
      const [[u, v]] = rest.splice((gen() * rest.length) | 0, 1);
      if (Math.hypot(u - entry[0], v - entry[1]) > 4 && decor.every(([, a, b]) => Math.hypot(u - a, v - b) >= 3)) decor.push([['crystal', 'stalagmite', 'bones'][(gen() * 3) | 0], u, v]);
    }
    return { size: DEEP, plan: g.map(row => row.join('')), entry, chest, stair, spots, torches, decor };
  }
  const deepSpot = (s, what) => cell(DEEP_AT + s.dive.map[what][0], DEEP_AT + s.dive.map[what][1]);
  function caveState(s, i) {
    const d = s.delve[i] || (s.delve[i] = { floor: 0, taken: 0 });
    if (d.taken && clock(s.t).day >= d.taken + 3) Object.assign(d, { floor: 0, taken: 0 }); // 사흘 뒤 다시 채워진다
    return d;
  }
  // 바깥 지도에서 맡겨 두는 것. 안에서는 거점을 지도 밖에 둔 복사본을 쓴다
  const ABOVE = ['water', 'wall', 'biome', 'soil', 'filled', 'paving', 'explored', 'nodes', 'at', 'builds', 'grid', 'mobs', 'drops', 'arrows', 'crate', 'cat', 'trader', 'caves', 'extra', 'curing', 'sod', 'raid', 'cabin', 'bunker', 'ruins', 'trail'];
  function loadFloor(s, i, floor, spawnMobs = true) {
    const cozy = s.dive ? s.dive.comfort : comfort(s); // 마당을 두고 왔다고 최대 체력이 줄지 않게
    const left = s.dive ? s.drops : []; // 가득 차서 남긴 것은 잃지 않게 따라온다
    if (!s.surface) s.surface = Object.fromEntries(ABOVE.map(k => [k, s[k]]));
    const map = planFloor(s.seed, i, floor), cells = () => new Uint8Array(MAP * MAP);
    Object.assign(s, {
      water: cells(), wall: cells().fill(1), biome: cells().fill(ROCKY), soil: cells(), filled: cells(), paving: cells(), explored: cells(),
      nodes: [], at: new Map(), builds: [], grid: new Map(), mobs: [], drops: [], arrows: [], crate: null, cat: null, trader: null, caves: [], extra: [], curing: [], sod: {}, raid: [], ruins: [], trail: null,
      cabin: { ...s.surface.cabin, x: NOWHERE, y: NOWHERE }, bunker: { ...s.surface.bunker, x: NOWHERE, y: NOWHERE },
      dive: { i, floor, open: false, loot: false, comfort: cozy, map },
    });
    map.plan.forEach((row, v) => [...row].forEach((ch, u) => { if (ch === '.') s.wall[key(DEEP_AT + u, DEEP_AT + v)] = 0; }));
    const stairs = deepSpot(s, 'entry'), door = { x: stairs.x, y: stairs.y + 24 }; // 계단 앞에 선다. 위에 서면 E로 도로 나가 버린다
    bodies(s).forEach((q, n) => {
      Object.assign(q.player, { x: door.x + (n % 2) * 10, y: door.y + ((n / 2) | 0) * 10, walk: 0 });
      Object.assign(q, { inside: null, out: null, action: null, goal: null, fishing: null, dash: null, ride: '' });
      reveal(s, q.player.x, q.player.y, 96);
    });
    s.drops = left.map(d => ({ ...d, x: door.x + 14, y: door.y }));
    emit(s, 'enter');
    if (!spawnMobs) return;
    Object.entries(WAVES[floor - 1]).flatMap(([type, n]) => Array(n).fill(type)).forEach((type, n) => {
      const [u, v] = type === 'boss' ? map.chest : map.spots[n % map.spots.length], p = cell(DEEP_AT + u, DEEP_AT + v);
      Object.assign(addMob(s, type, p.x, p.y, (floor - 1) * 0.4), { deep: true, hx: p.x, hy: p.y });
    });
  }
  function climbOut(s) {
    if (!s.dive) return;
    const c = s.surface.caves.find(c => c.i === s.dive.i), door = mouthAt(c), left = s.drops;
    Object.assign(s, s.surface);
    s.drops.push(...left.map(d => ({ ...d, x: door.x, y: door.y + 20 })));
    s.surface = s.dive = null;
    bodies(s).forEach((q, n) => {
      Object.assign(q.player, { x: door.x + (n % 2) * 10, y: door.y + 14 + ((n / 2) | 0) * 8, walk: 0 });
      Object.assign(q, { action: null, goal: null, fishing: null, dash: null });
    });
    emit(s, 'enter');
  }
  function enterDeep(s, i) { // 누가 들어가든 모두 함께 들어간다
    if (s.dive || !s.caves.some(c => c.i === i)) return;
    const d = caveState(s, i);
    if (d.taken) return toast(s, `비어 있다. ${Math.max(1, d.taken + 3 - clock(s.t).day)}일 뒤에 다시 채워진다`);
    const floor = Math.min(d.floor + 1, DEEPEST);
    loadFloor(s, i, floor);
    tell(s, `던전 ${floor}층. 괴물을 모두 물리치면 아래층 계단이 열린다. 불을 켜자(T)`);
  }
  function descend(s) {
    const { i, floor, open } = s.dive;
    if (!open) return toast(s, `남은 괴물 ${s.mobs.filter(hostile).length}마리를 먼저 물리치자`);
    if (floor >= DEEPEST) return climbOut(s);
    loadFloor(s, i, floor + 1);
    tell(s, floor + 1 === DEEPEST ? '던전 5층. 가장 깊은 곳, 주인이 기다린다' : `던전 ${floor + 1}층`);
  }
  function deepCheck(s) {
    const v = s.dive;
    if (!v || v.open || s.mobs.some(hostile)) return;
    v.open = true;
    const d = caveState(s, v.i);
    if (v.floor > d.floor) earnAll(s, 30);
    d.floor = Math.max(d.floor, v.floor);
    tell(s, v.floor < DEEPEST ? '모두 물리쳤다. 상자와 아래층 계단이 열렸다' : '주인을 쓰러뜨렸다. 큰 보물상자가 열렸다');
  }
  function openDeep(s) {
    const v = s.dive;
    if (!v.open) return toast(s, '지키는 것이 남아 있다');
    if (v.loot) return toast(s, '비어 있다');
    v.loot = true;
    const c = s.surface.caves.find(c => c.i === v.i), relic = RELICS[c.relic];
    const last = v.floor === DEEPEST, first = last && !s.relics.includes(c.relic);
    const tier = first ? 'relic' : last ? 'gold' : v.floor > 2 ? 'iron' : 'wood', loot = chestLoot(s, tier);
    if (first) s.relics.push(c.relic);
    if (last) Object.assign(caveState(s, v.i), { taken: clock(s.t).day });
    const p = deepSpot(s, 'chest');
    emit(s, 'open', { x: p.x, y: p.y });
    gain(s, loot, s.player, true);
    popup(s, {
      art: 'treasure', tier, loot, title: first ? relic.name : CHESTS[tier].name,
      body: `${first ? `던전 가장 깊은 곳에서 ${relic.name}를 찾았다. ${relic.note}.\n` : `${v.floor}층의 상자를 열었다.\n`}획득: ${listText(loot)}`,
    });
  }
  function fainted(s) { // 던전에서 쓰러지면 게임이 끝나는 대신 동굴 앞에서 정신을 차린다
    climbOut(s);
    for (const who of bodies(s).map(q => q.id)) as(s, who, () => Object.assign(s, { down: 0, bleed: 0, hp: Math.round(maxHp(s) * 0.3) }));
    tell(s, '쓰러졌다가 동굴 앞에서 겨우 정신을 차렸다. 깬 층은 다시 내려가지 않아도 된다');
  }

  function chestLoot(s, tier) {
    const some = (a, b) => a + ((rand(s) * (b - a + 1)) | 0), luck = (p, what) => (rand(s) < p ? what : {});
    const food = () => (rand(s) < 0.5 ? { cooked: 2 } : { stew: 1 });
    if (tier === 'wood') return { rope: 1, iron: some(1, 2), cooked: 1, bandage: 1, ...luck(0.1, { page: 1 }) };
    if (tier === 'iron') return { iron: some(3, 5), rope: some(1, 2), bandage: 2, wire: 2, cell: 1, gas: 1, ...food(), ...luck(0.35, { page: 1 }) };
    if (tier === 'gold') return { ingot: 3, steel: 1, page: 1, wire: 2, cell: 2, board: 1, tire: 1, gas: 3, stew: 2 };
    return { page: 3, ingot: 3, steel: 2, gas: 3, motor: 1 };
  }
  const compass = (from, to) => { // 화면에서 보이는 방향
    const dx = (to.x - from.x) - (to.y - from.y), dy = ((to.x - from.x) + (to.y - from.y)) / 2;
    const h = Math.abs(dx) > Math.abs(dy) * 0.4 ? (dx > 0 ? '오른쪽' : '왼쪽') : '', v = Math.abs(dy) > Math.abs(dx) * 0.4 ? (dy > 0 ? '아래' : '위') : '';
    return [h, v].filter(Boolean).join(' ');
  };

  // ── 충돌 ──────────────────────────────────────────────
  function blocked(s, x, y, who) {
    if (x < 6 || y < 6 || x > SIZE - 6 || y > SIZE - 6) return { edge: true };
    const tx = (x / TILE) | 0, ty = (y / TILE) | 0, b = s.grid.get(key(tx, ty));
    if (s.wall[key(tx, ty)]) return { wall: true };
    if (s.water[key(tx, ty)] === WATER && !(b && b.type === 'bridge')) return { water: true };
    for (const r of [s.cabin, s.bunker]) if ((r !== s.cabin || r.stage >= 2) && x > r.x - 4 && x < r.x + r.w + 4 && y > r.y && y < r.y + r.h + 2) return { house: r }; // 짓는 터는 밟고 다닌다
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
    return tx > 0 && ty > 0 && tx < MAP - 1 && ty < MAP - 1 && !s.water[k] && !s.wall[k] && !s.grid.has(k) && !s.paving[k] && (!n || n.gone) // 다시 생기길 기다리는 자리도 안 보이니 빈 땅
      && ![s.cabin, s.bunker].some(r => rectDist(c, r) < 10);
  };
  // 못 하는 까닭 (할 수 있으면 null)
  function groundCheck(s, kind, tx, ty) {
    if (s.dive) return '던전 바닥은 팔 수 없다';
    const k = key(tx, ty);
    if (caveTile(s, tx, ty, 1)) return '동굴의 돌바닥은 팔 수 없다';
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
  const workTime = (s, kind, tx, ty) => (kind === 'fill' ? (digger(s) ? 1.5 : 2)
    : (kind === 'till' ? 1.2 : s.tools.shovel > 1 ? 1.6 : 2) * (s.biome[key(tx, ty)] === SAND ? 1.5 : 1)); // 모래는 자꾸 흘러내린다
  function reshape(s, kind, tx, ty, mates) {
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
    if (kind === 'dig' && s.biome[k] === ROCKY) return spread(s, { dirt: digger(s) ? 8 : 2 }, at, mates);
    toast(s, '비옥한 땅이 되었다. 밭과 묘목이 두 배 빨리 자란다');
  }

  function nearby(s) {
    const p = s.player;
    if (s.down) return null;
    if (beside(s, 22, fallen)) return { kind: 'revive', label: '살리기' };
    if (s.dive) return deepNearby(s);
    if (s.inside) {
      if (dist(p, doorIn(s)) < 13) return { kind: 'exit', label: '밖으로 나가기' };
      const fixed = fixtureAt(s);
      if (fixed) return fixed === 'hearth' ? { kind: 'hearth', label: '요리하기' } : { kind: 'tap', label: '물 마시기' };
      const item = closest(s[s.inside].items.filter(i => ['bed', 'bench', 'furnace', 'stove', 'mushbed'].includes(i.type) || BUILDS[i.type].hold), p, 23, itemPos);
      if (!item) return null;
      if (item.type === 'mushbed') return { kind: 'pick', ref: item, label: item.stock ? '버섯 따기' : '자라는 중' };
      if (BUILDS[item.type].hold) return { kind: 'box', ref: item, label: '상자 열기' };
      return item.type === 'bed' ? { kind: 'bed', ref: item, label: '잠자기' } : { kind: 'station', ref: item, label: '제작' };
    }
    if (s.fishing) return { kind: 'reel', label: s.fishing.phase === 'bite' ? '당기기!' : '낚싯줄 거두기' };
    const near = reachOf(s) + 5, mob = closest(s.mobs.filter(hostile), p, near);
    if (mob) return { kind: 'mob', ref: mob, label: '공격' };
    if (s.cat && dist(p, s.cat) < 22) return { kind: 'cat', ref: s.cat, label: '쓰다듬기' };
    if (s.trader && dist(p, s.trader) < 26) return { kind: 'trader', ref: s.trader, label: '교환하기' };
    for (const where of ['cabin', 'bunker']) {
      if (canEnter(s, where) && dist(p, doorOut(s, where)) < 15) return { kind: 'enter', where, label: where === 'cabin' ? '집에 들어가기' : '벙커에 들어가기' };
    }
    if (s.crate && s.crate.fall <= 0 && dist(p, s.crate) < 22) return { kind: 'crate', ref: s.crate, label: '상자 열기' };
    const cave = caveAt(s, p);
    if (cave && dist(p, mouthAt(cave)) < 22) return { kind: 'mouth', i: cave.i, label: caveState(s, cave.i).taken ? '비어 있다' : '던전 들어가기' };
    const besides = (r, i, job) => ruinJob(s, i) === job && rectDist(p, ruinRect(r)) < 14;
    const wreck = s.ruins.findIndex((r, i) => besides(r, i, 'search') || (besides(r, i, 'use') && !perkWhy(s, i)));
    if (wreck >= 0) return { kind: 'ruin', i: wreck, label: ruinJob(s, wreck) === 'search' ? '뒤지기' : RUINS[s.ruins[wreck].kind].label };
    const fire = closest(s.builds.filter(b => FUEL[b.type] && b.fuel < FUEL[b.type].low), p, 24, itemPos);
    if (fire && s.inv.wood >= FUEL[fire.type].wood) return { kind: 'fuel', ref: fire, label: '장작 넣기' };
    const aim = aimed(s), foe = aim && closest(s.mobs.filter(hostile), p, aim.range);
    if (foe) return { kind: 'mob', ref: foe, label: '쏘기' };
    const node = closest(s.nodes.filter(n => !n.gone), p, 22);
    if (node) return { kind: 'node', ref: node, label: node.type === 'bush' ? `${ITEMS[berryOf(node)]} 따기` : NODES[node.type].label };
    const crop = closest(s.builds.filter(b => b.stock > 0), p, 22, itemPos);
    if (crop) return { kind: 'crop', ref: crop, label: BUILDS[crop.type].verb };
    const old = s.ruins.findIndex((r, i) => canRaze(s, i) && rectDist(p, ruinRect(r)) < 14); // 받을 혜택이 있으면 위에서 먼저 잡힌다
    if (old >= 0 && level(s, razeTool(s, old))) return { kind: 'ruin', i: old, label: RUINS[s.ruins[old].kind].stone ? '부수기' : '해체' };
    const well = closest(s.builds.filter(b => b.type === 'well'), p, 24, itemPos);
    if (well && s.hydration < 95) return { kind: 'well', ref: well, label: '우물물 마시기' };
    const filter = closest(s.builds.filter(b => b.type === 'purifier'), p, 24, itemPos);
    if (filter && (!filter.uses || s.hydration < 95)) return { kind: 'purify', ref: filter, label: filter.uses ? '걸러 마시기' : '필터 갈기' };
    const tent = clock(s.t).night && closest(s.builds.filter(b => b.type === 'tent'), p, 26, itemPos);
    if (tent) return { kind: 'tent', ref: tent, label: '텐트에서 자기' };
    const seat = closest(s.builds.filter(b => b.type === 'campchair'), p, 24, itemPos);
    if (seat) return { kind: 'sit', ref: seat, label: '앉아 쉬기' };
    const box = closest(s.builds.filter(b => BUILDS[b.type].hold), p, 24, itemPos);
    if (box) return { kind: 'box', ref: box, label: '상자 열기' };
    const dry = closest(s.builds.filter(b => b.type === 'flowerbed' && !(b.wet > s.t + CYCLE / 2)), p, 22, itemPos);
    if (dry) return { kind: 'water', ref: dry, label: '물 주기' };
    const prey = closest(s.mobs.filter(m => !hostile(m)), p, aim ? aim.range : near);
    if (prey) return { kind: 'mob', ref: prey, label: aim ? '쏘기' : '사냥' };
    const post = closest(s.builds.filter(b => b.type === 'bench' || b.type === 'furnace' || b.type === 'campfire' || b.type === 'cookpot'), p, 25, itemPos);
    if (post) return { kind: 'station', ref: post, label: '제작' };
    const fill = fillAction(s);
    if (fill) return fill;
    const w = waterBeside(s), rod = level(s, 'rod'), angling = s.held === 'rod' && rod;
    if (w && s.hydration < (angling ? 25 : rod ? 60 : 95)) return { kind: 'drink', ...w, label: '물 마시기' }; // 목이 마르면 낚시보다 먼저
    if (w && rod) return { kind: 'cast', ...w, label: '낚시' };
    const site = repairSite(s);
    return site ? { kind: 'site', where: site.where, ref: site.ref, label: site.name } : digAction(s); // 건축물 수리는 where 대신 ref
  }

  function deepNearby(s) {
    const p = s.player, v = s.dive, foes = s.mobs.filter(hostile), mob = closest(foes, p, reachOf(s) + 5);
    if (mob) return { kind: 'mob', ref: mob, label: '공격' };
    if (v.open && !v.loot && dist(p, deepSpot(s, 'chest')) < 22) return { kind: 'loot', label: '상자 열기' };
    if (dist(p, deepSpot(s, 'stair')) < 20) return { kind: 'stair', label: !v.open ? `남은 괴물 ${foes.length}` : v.floor < DEEPEST ? `${v.floor + 1}층으로` : '밖으로 나가기' };
    if (dist(p, deepSpot(s, 'entry')) < 20) return { kind: 'climb', label: '위로 올라가기' };
    const aim = aimed(s), far = aim && closest(foes, p, aim.range);
    return far ? { kind: 'mob', ref: far, label: '쏘기' } : null;
  }

  function inReach(s, tg) {
    const p = s.player;
    switch (tg.kind) {
      case 'node': return dist(p, tg.ref) < 20;
      case 'mob': return dist(p, tg.ref) < (aimed(s)?.ammo ? aimed(s).range : reachOf(s));
      case 'revive': return !!beside(s, 22, fallen);
      case 'crate': return dist(p, tg.ref) < 20;
      case 'ruin': return !!s.ruins[tg.i] && rectDist(p, ruinRect(s.ruins[tg.i])) < 16;
      case 'mouth': return s.caves.some(c => c.i === tg.i && dist(p, mouthAt(c)) < 22);
      case 'loot': return !!s.dive && dist(p, deepSpot(s, 'chest')) < 22;
      case 'stair': return !!s.dive && dist(p, deepSpot(s, 'stair')) < 20;
      case 'climb': return !!s.dive && dist(p, deepSpot(s, 'entry')) < 20;
      case 'enter': return dist(p, doorOut(s, tg.where)) < 14;
      case 'exit': return dist(p, doorIn(s)) < 12;
      case 'bed': case 'station': return dist(p, itemPos(tg.ref)) < 23;
      case 'crop': return dist(p, itemPos(tg.ref)) < 22;
      case 'water': return dist(p, itemPos(tg.ref)) < 26;
      case 'cat': return dist(p, tg.ref) < 24;
      case 'trader': return dist(p, tg.ref) < 30;
      case 'well': case 'purify': case 'box': case 'tent': case 'sit': return dist(p, itemPos(tg.ref)) < 26;
      case 'cast': case 'drink': case 'till': case 'dig': case 'fill': return dist(p, cell(tg.tx, tg.ty)) < 28;
      case 'tap': case 'hearth': return !!fixtureAt(s);
      case 'site': { const where = tg.where; return rectDist(p, s[where]) < 14; }
      default: return true;
    }
  }

  const SEAT = [[0, 1], [-1, 0], [0, -1], [1, 0]]; // 의자 방향(rot)마다 앉아서 보는 쪽: 왼아래 → 왼위 → 오른위 → 오른아래
  const faceTo = (s, t) => {
    const dx = t.x - s.player.x, dy = t.y - s.player.y;
    s.face = Math.abs(dx) >= Math.abs(dy) * 0.8 ? [Math.sign(dx) || 1, 0] : [0, Math.sign(dy)];
  };

  const YIELD = { tree: ['wood'], oldtree: ['hardwood'], rock: ['stone'], ore: ['iron'], bush: ['berry', 'grass'], branch: ['wood'], pebble: ['stone'], reed: ['grass'] };
  function interact(s, tg = nearby(s)) {
    if (s.over || s.popups.length || !tg || s.down) return;
    if (tg.kind === 'reel') return reel(s);
    if (s.action?.kind === 'sit') s.action = null; // 다른 일을 하려면 일어선다
    if (s.action) return;
    switch (tg.kind) {
      case 'revive': {
        const m = beside(s, 22, fallen);
        if (!m) return;
        faceTo(s, m.player);
        s.action = { kind: 'revive', who: m.id, left: REVIVE, total: REVIVE, tick: 0.2 };
        return;
      }
      case 'mob': return attack(s, tg.ref);
      case 'crate': return openCrate(s);
      case 'ruin': {
        faceTo(s, center(ruinRect(s.ruins[tg.i])));
        s.goal = null;
        if (tg.raze) return canRaze(s, tg.i) ? startRaze(s, tg.i) : false; // 확인을 받은 해체
        const job = ruinJob(s, tg.i);
        if (job === 'search') return search(s, tg.i);
        if (job === 'use') return usePerk(s, tg.i);
        if (job === 'raze') return startRaze(s, tg.i);
        return;
      }
      case 'mouth': return enterDeep(s, tg.i);
      case 'loot': return s.dive && openDeep(s);
      case 'stair': return s.dive && descend(s);
      case 'climb': return climbOut(s);
      case 'pick': {
        if (!tg.ref.stock) return toast(s, '아직 자라는 중이다');
        tg.ref.stock = 0;
        faceTo(s, itemPos(tg.ref));
        return gain(s, { mushroom: 3 }, s.player);
      }
      case 'enter': return enter(s, tg.where);
      case 'exit': return leave(s);
      case 'bed': return sleep(s);
      case 'tent': faceTo(s, itemPos(tg.ref)); s.goal = null; return sleep(s);
      case 'sit': Object.assign(s.player, itemPos(tg.ref)); s.face = SEAT[tg.ref.rot | 0]; toast(s, 'R 키: 앉은 채 의자 돌리기'); s.goal = null; s.action = { kind: 'sit', ref: tg.ref, left: 12, total: 12, tick: 0 }; return;
      case 'station': case 'hearth': return emit(s, 'panel', { name: 'craft' });
      case 'tap': if (fixtureAt(s)) drink(s, true); return;
      case 'purify': faceTo(s, itemPos(tg.ref)); s.goal = null; return purify(s, tg.ref);
      case 'box': faceTo(s, itemPos(tg.ref)); s.goal = null; return emit(s, 'panel', { name: 'box', tx: tg.ref.tx, ty: tg.ref.ty });
      case 'well': faceTo(s, itemPos(tg.ref)); s.goal = null; drink(s, true); return;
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
      case 'water':
        faceTo(s, itemPos(tg.ref));
        s.action = { kind: 'water', build: tg.ref, left: 0.7, total: 0.7, tick: 0.2 };
        return;
      case 'cat': return pet(s);
      case 'trader':
        if (!s.trader) return;
        faceTo(s, s.trader);
        s.goal = null;
        return emit(s, 'panel', { name: 'trade' });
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
    if (s.inside || s.dive) return null;
    const p = s.player;
    const nearHouse = rectDist(p, s.cabin) < 20;
    if (nearHouse && s.cabin.stage >= 2 && s.cabin.hp < HOUSE_HP[s.cabin.stage]) {
      return { kind: 'house', where: 'cabin', name: `집 수리 (내구도 ${Math.ceil(s.cabin.hp)}/${HOUSE_HP[s.cabin.stage]})`, cost: frugal(s, HOUSE_MEND) };
    }
    const hurt = level(s, 'hammer') && closest(s.builds.filter(damaged), p, 26, itemPos);
    if (hurt) return { kind: 'build', ref: hurt, name: `${BUILDS[hurt.type].name} 수리`, cost: frugal(s, patchCost(hurt)) };
    const r = s.cabin, next = CABIN[r.stage - 1];
    if (nearHouse && r.stage < 2 && (r.step ?? 2) < 2) { // 무너진 집은 바닥이 남아 바로 벽부터
      return { kind: 'raise', where: 'cabin', cost: {}, ...(r.step ? { name: '2/3 바닥 깔기', options: FLOORS } : { name: '1/3 터 다지기' }) };
    }
    if (nearHouse && next) {
      return { kind: 'cabin', where: 'cabin', name: r.stage < 2 ? '3/3 벽과 지붕 올리기 (잠자기·꾸미기)' : `${r.stage + 1}단계 ${next.name} (${next.perk})`, cost: next.cost };
    }
    return null;
  }

  function repair(s, base) {
    if (s.over || s.popups.length || s.action) return;
    let site = repairSite(s);
    if (!site) return;
    if (site.options) {
      const floor = site.options.find(o => o.base === base);
      if (!floor) return deny(s, '아래 단추로 바닥을 고르자: 나무 · 콘크리트');
      site = { ...site, ...floor, name: `2/3 ${floor.label} 깔기`, options: undefined };
    }
    const joining = s.crew.some(q => q.action && sameJob(q.action, { kind: 'work', site }));
    if (!joining && !has(s, site.cost)) return deny(s, `필요: ${costText(site.cost)}`);
    const time = site.kind === 'cabin' ? 2.4 : site.kind === 'raise' ? (site.base ? 5 : s.tools.shovel ? 4 : 7) : 0.8; // 삽이 있으면 빨리 다진다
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
    for (const q of s.crew) if (q.action && sameJob(q.action, { kind: 'work', site })) q.action = null; // 같은 일을 하던 동료는 손을 멈춘다
    const r = s[site.where];
    emit(s, site.kind === 'house' || site.kind === 'raise' ? 'built' : 'upgrade', center(r));
    if (site.kind === 'house') {
      r.hp = Math.min(HOUSE_HP[r.stage], r.hp + 80);
      return;
    }
    if (site.kind === 'raise') {
      earn(s, 15);
      r.step = (r.step || 0) + 1;
      if (site.base) r.base = site.base;
      return tell(s, site.base ? `${site.label} 완성 · 이제 벽과 지붕을 올리자` : '땅을 단단히 다졌다 · 이제 바닥을 깔자');
    }
    r.stage++;
    earn(s, 10 * r.stage);
    r.hp = HOUSE_HP[r.stage];
    tell(s, `오두막 ${r.stage}단계 · ${STAGE_NAME[r.stage]} 완성`);
    if (r.stage === 2) {
      for (const q of bodies(s)) if (!q.inside && rectDist(q.player, r) < 4) Object.assign(q.player, doorOut(s, 'cabin')); // 벽 안에 갇히지 않게
      popup(s, HOUSE_NEWS);
    } else if (r.stage === 3) {
      tell(s, '집 안 벽에 빗물통이 생겼다. 지붕도 덜 샌다');
      hiddenHatch(s);
    } else {
      tell(s, '벽난로와 텃밭이 생겼다. 이제 지붕이 새지 않는다');
      discover(s);
    }
  }

  // 같은 일: 같은 자원·시설·땅·폐허를 같은 방법으로
  const jobOn = a => a.ref || a.build || (a.site ? a.site.ref || a.site.kind + (a.site.base || '') : a.ruin ?? `${a.tx},${a.ty}`);
  const sameJob = (x, y) => x.kind === y.kind && jobOn(x) === jobOn(y);
  // 함께 한 일에서 얻은 것은 똑같이 나눈다 (가방이 각자라서)
  function spread(s, got, at, mates) {
    const mine = { ...got }, part = Object.fromEntries(Object.entries(got).map(([k, v]) => [k, (v / (mates.length + 1)) | 0]).filter(([, v]) => v));
    for (const k in part) mine[k] -= part[k] * mates.length;
    for (const q of mates) as(s, q.id, () => gain(s, { ...part }, at));
    gain(s, mine, at);
  }

  function work(s, dt) {
    const a = s.action;
    if (!a) return;
    if (a.kind === 'sit') { // 의자에 앉아 쉰다. 불 곁이면 두 배로 낫고 몸이 녹는다
      if (!s.builds.includes(a.ref)) return void (s.action = null);
      s.face = SEAT[a.ref.rot | 0]; // 앉은 채 의자를 돌리면 같이 돈다
      const warm = litFire(s) ? 2 : 1, camp = inZone(s, 'camp', itemPos(a.ref)) ? 2 : 1;
      s.hp = clamp(s.hp + 2 * warm * camp * dt, 0, maxHp(s));
      if (warm > 1) s.temp = clamp(s.temp + 3 * dt);
      if ((a.left -= dt) <= 0) s.action = null;
      return;
    }
    const reviving = a.kind === 'revive';
    const ground = a.tx !== undefined;
    const raze = a.kind === 'raze';
    const stale = raze ? !canRaze(s, a.ruin) : ground ? !!groundCheck(s, a.kind, a.tx, a.ty)
      : a.kind === 'crop' ? !a.build.stock || !s.builds.includes(a.build) : a.kind === 'water' ? !s.builds.includes(a.build) : a.ref && a.ref.gone;
    const m = reviving ? beside(s, 26, q => q.id === a.who && q.down > 0) : null;
    if (reviving ? !m : stale) { s.action = null; return; } // 동료가 먼저 끝냈다
    const helpers = reviving ? [] : s.crew.filter(q => !q.down && q.inside === s.inside && dist(q.player, s.player) < HELP);
    const mates = reviving ? [] : s.crew.filter(q => !q.down && q.action && sameJob(q.action, a)); // 같은 일을 하는 사람: 거리와 상관없이 한 게이지에 더한다
    const job = jobOf(s), idle = helpers.filter(q => !mates.includes(q)).length;
    for (const q of mates) a.left = Math.min(a.left, a.total * q.action.left / q.action.total); // 먼저 하던 진행을 이어 받는다
    a.left -= dt * (reviving ? (job.revive || 1) * (1 + 0.3 * rank(s, 'rescue')) : (1 + idle * 0.5) * (job.work || 1) * (1 + 0.08 * rank(s, 'swift')) * (knack(s, 'maker', 0) ? 1.15 : 1) * (aura(s, s, 'maker') ? 1.25 : 1) * (s.relics.includes('glove') ? 1.25 : 1)
      * (weak(s) ? 0.7 : 1) * (s.wear === 'overalls' && !broken(s, 'overalls') ? 1.35 : 1)); // 곁에서 거들면 빠르다
    for (const q of mates) q.action.left = q.action.total * a.left / a.total;
    if (a.kind === 'node') a.ref.dug = Math.max(a.ref.dug || 0, Math.min(1, 1 - a.left / a.total)); // 손을 떼도 자원에 남는다
    a.tick += dt;
    if (a.tick >= 0.35) {
      a.tick = 0;
      if (reviving) emit(s, 'heal', { x: m.player.x, y: m.player.y });
      else if (raze) emit(s, 'hit', { ...onRect(s.player, ruinRect(s.ruins[a.ruin])), mat: RUINS[s.ruins[a.ruin].kind].stone ? 'rock' : 'build' });
      else if (ground) emit(s, 'hit', { ...cell(a.tx, a.ty), mat: a.kind === 'fill' ? 'splash' : 'dirt' });
      else {
        const at = a.ref || (a.build ? itemPos(a.build) : a.site.ref ? itemPos(a.site.ref) : { x: center(s[a.site.where]).x, y: s[a.site.where].y + s[a.site.where].h - 8 });
        emit(s, 'hit', { x: at.x, y: at.y, mat: a.ref ? a.ref.type : a.kind === 'water' ? 'splash' : a.build && a.build.type === 'farm' ? 'bush' : a.build ? 'build' : a.site.kind === 'raise' && !a.site.base ? 'dirt' : 'build', ...(POWERED[a.tool] ? { with: a.tool } : {}) });
      }
    }
    if (a.left > 0) return;
    s.action = null;
    if (s.wear === 'overalls' && (a.kind === 'node' || a.kind === 'crop')) wearDown(s, 'overalls');
    if (reviving) standUp(s, m);
    else if (raze) finishRaze(s, a, mates);
    else if (ground) reshape(s, a.kind, a.tx, a.ty, mates);
    else if (a.kind === 'node') {
      harvest(s, a.ref, mates, a.tool);
      if (POWERED[a.tool]) chain(s, a);
    }
    else if (a.kind === 'crop') reap(s, a.build, mates);
    else if (a.kind === 'water') sprinkle(s, a.build);
    else applyRepair(s, a.site);
  }

  function chain(s, a) { // 전동 장비는 손이 닿는 다음 것으로 이어 간다
    const kind = NODES[a.ref.type].tool;
    const next = closest(s.nodes.filter(n => !n.gone && NODES[n.type].tool === kind), s.player, 30);
    if (next) interact(s, { kind: 'node', ref: next });
  }
  const yieldOf = (n, tier) => ({
    tree: { wood: 2 + tier, ...(spotHash(n) % 3 ? {} : { mushroom: 2 }) }, oldtree: { hardwood: tier, wood: 3 }, rock: { stone: 2 + tier },
    ore: { iron: 1 + tier, stone: 1 }, bush: { [berryOf(n)]: 2, grass: 2 }, branch: { wood: 2 }, pebble: { stone: 2 }, reed: { grass: 3 },
  })[n.type];

  // 다 캤을 때 나는 소리: 나무는 쓰러지고, 바위와 광맥은 부서진다
  function broke(s, n) {
    const sound = { tree: 'fell', oldtree: 'fell', rock: 'rubble', ore: 'orebreak' }[n.type];
    if (sound) emit(s, sound, { x: n.x, y: n.y });
  }
  function harvest(s, n, mates = [], tool = NODES[n.type].tool) {
    if (n.gone) return;
    const d = NODES[n.type], tier = !d.tool ? 0 : POWERED[tool] ? 4 : s.tools[tool];
    n.gone = regrowTime(s, d);
    n.dug = 0;
    if (d.tool) wearDown(s, tool);
    if (POWERED[tool]) spendPower(s, POWERED[tool].use);
    const xp = n.type === 'debris' ? 4 : !d.tool ? 2 : n.type === 'oldtree' ? 8 : 4;
    earn(s, xp);
    if (n.type === 'debris') { spread(s, salvageOf(n), n, mates); return discover(s); }
    broke(s, n);
    const got = yieldOf(n, tier);
    const more = 0.1 * rank(s, 'bounty') + (knack(s, 'maker', 2) ? 0.25 : 0);
    if (more && rand(s) < more) got[Object.keys(got)[0]]++;
    for (const q of mates) as(s, q.id, () => earn(s, xp));
    if (mates.length) { got[Object.keys(got)[0]]++; tell(s, '함께 해서 덤을 얻었다'); }
    if (got.hardwood) s.stats.hardwood += got.hardwood;
    spread(s, got, n, mates);
  }

  // ── 발견 이벤트 ───────────────────────────────────────
  function discover(s) {
    if (!s.bag.length) s.bag = ['safe', 'trap', 'note', 'crate', '', '', '', ''].map(k => [rand(s), k]).sort((a, b) => a[0] - b[0]).map(e => e[1]);
    const kind = s.bag.pop();
    if (!kind) return; // 뒤져도 부품만 나오는 것이 절반
    s.events++;
    if (kind === 'safe') {
      const loot = { ...chestLoot(s, 'iron'), page: 1 };
      gain(s, loot, s.player, true);
      popup(s, { art: 'treasure', tier: 'iron', loot, title: CHESTS.iron.name, body: `녹슨 자물쇠를 비틀어 열었다.\n획득: ${listText(loot)}` });
    } else if (kind === 'trap') {
      s.hp = Math.max(1, s.hp - 15);
      gain(s, { iron: 3 }, s.player, true);
      emit(s, 'hurt');
      emit(s, 'trapped', { x: s.player.x, y: s.player.y });
      s.bleed = 20;
      popup(s, { art: 'trap', title: '낡은 덫', body: '발밑에서 덫이 입을 다물었다!\n체력 -15 · 피가 난다 · 철 조각 3 획득' });
    } else if (kind === 'crate') {
      const loot = chestLoot(s, 'wood');
      gain(s, loot, s.player, true);
      popup(s, { art: 'treasure', tier: 'wood', loot, title: CHESTS.wood.name, body: `누군가 남긴 상자다.\n획득: ${listText(loot)}` });
    } else {
      const loot = { berry: 3, ...(rand(s) < 0.6 ? { page: 1 } : {}) };
      gain(s, loot, s.player, true);
      const hint = !s.known.cabin ? '“물과 나무가 가까운 평지에 터를 잡아라.”'
        : !s.bunker.open ? '“폭풍이 오기 전에 벙커를 파 두어라. 삽이 있어야 한다.”' : '“설계도 조각 세 장이면 강철 도구를 연구할 수 있다.”';
      popup(s, { art: 'note', loot, title: '희귀 씨앗과 쪽지', body: `획득: ${listText(loot)}\n\n${hint}` });
    }
  }

  function hiddenHatch(s) {
    s.events++;
    const loot = { page: 2, stew: 2 };
    gain(s, loot, s.player, true);
    popup(s, {
      art: 'note', loot, title: '마루 밑의 쪽지',
      body: `마룻바닥 아래에서 꾸러미가 나왔다.\n획득: ${listText(loot)}\n\n◆ 생존자의 쪽지\n“일곱째 밤에 북풍과 함께 그것들이 몰려온다. 그 전에 벙커를 파 두어라.”`,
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
    if (!RECIPES[id]) return { known: true }; // 설비는 터 잡기에서 짓는다. 제작 비용이 없다
    if (r.need && !s.learned[r.need]) return { known: true, why: '독개구리를 한 마리 잡아야 만들 수 있다' };
    if (r.tool) {
      const [kind, tier] = r.tool;
      if (s.tools[kind] >= tier) return { known: true, owned: true, why: '보유 중' };
      if (s.tools[kind] < tier - 1) return { known: true, why: `${TOOLS[kind][tier - 1]} 먼저` };
    }
    if (r.station && !station(s, r.station)) return { known: true, why: `${STATION_NAME[r.station]} 곁에서` };
    if (r.give && full(s, r.give)) return { known: true, why: '더 담을 수 없다' };
    const cost = craftCost(s, id);
    if (!has(s, cost)) return { known: true, why: SALVAGE.some(k => cost[k] > s.inv[k]) ? '재료 부족 · 전선·기판·셀·타이어는 잔해와 보급 상자에서 나온다' : '재료 부족' };
    return { known: true, ok: true };
  }
  // 끝난 것: 이미 가진 도구·옷·탈것(윗단계를 가졌으면 아랫단계도), 연구를 마친 설비
  const craftDone = (s, id) => {
    const t = RECIPES[id]?.tool;
    return t ? s.tools[t[0]] >= t[1] : !RECIPES[id] && isKnown(s, id);
  };
  // 제작창 차례: 0 지금 만들거나 연구한다, 1 시설 곁에만 가면 된다, 2 재료를 모은다, 3 연구 재료를 모은다, 4 앞 단계에 막혔다, 5 끝났다
  function craftRank(s, id) {
    if (craftDone(s, id)) return 5;
    const r = RECIPES[id] || BUILDS[id], st = recipeState(s, id), known = isKnown(s, id);
    if (st.ok || st.learn) return 0;
    if ((!known && r.pages && s.inv.page < r.pages) || (known && ((r.tool && s.tools[r.tool[0]] < r.tool[1] - 1) || (r.need && !s.learned[r.need]) || (r.give && full(s, r.give))))) return 4;
    if (has(s, known ? craftCost(s, id) : r.study)) return 1;
    return known ? 2 : 3;
  }
  // 같은 차례 안에서는 낮은 단계 먼저, 그다음 목록 차례. 화로는 철괴를 여는 열쇠라 맨 앞
  const craftOrder = (s, ids) => {
    const weight = id => (id === 'furnace' ? 0 : RECIPES[id]?.tool?.[1] ?? 1);
    return [...ids].sort((a, b) => craftRank(s, a) - craftRank(s, b) || weight(a) - weight(b));
  };

  // 치트: 미리 해 보기. 주소에 ?cheat 를 붙인 화면만 부른다 (COMMANDS 에 없어 손님은 못 쓴다)
  function cheat(s, what) {
    if (what === 'stock') {
      s.tools.bag = CAPS.length - 1;
      for (const k in s.inv) s.inv[k] = cap(s);
      s.power = POWER_MAX;
    } else if (what === 'gear') {
      for (const k in TOOLS) s.tools[k] = TOOLS[k].length - 1;
      for (const k in s.used) s.used[k] = 0;
      for (const [id, r] of Object.entries({ ...RECIPES, ...BUILDS })) if (r.study) s.learned[id] = 1;
      s.learned.frog = 1;
    } else if (what === 'time') { // 낮이면 해 질 때로, 밤이면 아침으로. 바로 앞에 놓아 습격·아침 일이 그대로 일어난다
      const c = clock(s.t);
      s.t = (c.day - 1) * CYCLE + (c.night ? CYCLE : DAY) - 0.02;
    } else if (what === 'storm') s.t += Math.max(0, clock(s.t).toStorm - 35);
    else if (what === 'map') s.explored.fill(1);
    else if (what === 'heal') for (const q of bodies(s)) Object.assign(q, { hp: maxHp(s, q), food: 100, hydration: 100, temp: 100, bleed: 0, web: 0, down: 0 }); // 동료까지
  }

  function research(s, id) {
    if (s.over || !recipeState(s, id).learn) return false;
    const r = RECIPES[id] || BUILDS[id];
    pay(s, r.study);
    s.learned[id] = 1;
    earn(s, 15);
    emit(s, 'learn', { x: s.player.x, y: s.player.y });
    tell(s, `제작법 터득: ${r.name}`);
    return true;
  }

  function craft(s, id) {
    if (s.over || s.popups.length) return false;
    const state = recipeState(s, id);
    if (!state.ok) return deny(s, state.why || '아직 제작법을 모른다');
    const r = RECIPES[id];
    const cost = craftCost(s, id), back = rank(s, 'saver');
    pay(s, cost);
    for (const [k, n] of Object.entries(cost)) if (back && k !== 'berry') s.inv[k] += Math.floor(n * 0.1 * back);
    if (r.tool) {
      s.tools[r.tool[0]] = r.tool[1];
      if (LIFE[r.tool[0]]) s.used[r.tool[0]] = 0; // 새로 만든 것은 새것
    } else s.inv[r.give] = r.n ? Math.min(cap(s), s.inv[r.give] + r.n) : s.inv[r.give] + 1;
    if (r.tool && CLOTHES.includes(r.tool[0])) s.wear = r.tool[0]; // 만든 옷은 바로 입는다
    if (r.tool && RIDES[r.tool[0]]) mount(s, r.tool[0]); // 만든 탈것은 바로 탄다
    if (r.give === 'battery') s.power = Math.min(POWER_MAX, s.power + PACK); // 새 배터리는 조금 차 있다
    if (id === 'ingot') s.stats.ingots++;
    s.stats.crafted++;
    earn(s, r.tool ? 15 * r.tool[1] : 2);
    emit(s, 'craft', { x: s.player.x, y: s.player.y, ...(r.station === 'furnace' ? { sound: 'smelt' } : {}) });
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
    if (r.mend) return frugal(s, r.mend); // 전동 장비는 닳는 부품만 간다
    return frugal(s, Object.fromEntries(Object.entries(r.cost).map(([item, n]) => [item, Math.ceil(n / 3)])));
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
    if (s.dive) return { jobs: [], count: 0, cost: {} };
    const jobs = [];
    for (const k of ['hammer', ...Object.keys(LIFE).filter(k => k !== 'hammer')]) {
      if (lifeOf(s, k) && s.used[k]) jobs.push({ cost: mendCost(s, k), can: () => k === 'hammer' || station(s, 'bench'), run: () => { s.used[k] = 0; } });
    }
    for (const b of s.builds.filter(damaged)) {
      const max = BUILDS[b.type].hp;
      for (let hp = b.hp; hp < max; hp += max * 0.5) jobs.push({ what: b, cost: frugal(s, patchCost(b)), can: () => level(s, 'hammer'), run: () => { b.hp = Math.min(max, b.hp + max * 0.5); } });
    }
    const full = s.cabin.stage >= 2 ? HOUSE_HP[s.cabin.stage] : 0;
    for (let hp = s.cabin.hp; hp < full; hp += 80) jobs.push({ what: s.cabin, cost: frugal(s, HOUSE_MEND), can: () => true, run: () => { s.cabin.hp = Math.min(full, s.cabin.hp + 80); } });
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

  const eatWord = k => `${ITEMS[k]}${(ITEMS[k].charCodeAt(ITEMS[k].length - 1) - 0xac00) % 28 ? '을' : '를'} ${k === 'juice' ? '마셨다' : '먹었다'}`;
  const healing = s => (jobOf(s).heal || 1) * (knack(s, 'medic', 0) ? 1.25 : 1);
  function serve(s, k) { // 요리 하나를 먹는다
    const m = MEALS[k], heal = healing(s);
    s.inv[k]--;
    s.food = clamp(s.food + m.food * heal);
    s.hp = clamp(s.hp + m.hp * heal, 0, maxHp(s));
    s.temp = clamp(s.temp + m.temp);
    s.hydration = clamp(s.hydration + m.water);
    emit(s, 'eat');
    toast(s, eatWord(k));
  }
  function nibble(s, k) { // 날것 열매
    const b = BERRY_FOOD[k];
    s.inv[k]--;
    s.food = clamp(s.food + b.food);
    s.hydration = clamp(s.hydration + b.water);
    s.temp = clamp(s.temp + b.temp);
    emit(s, 'eat');
    toast(s, eatWord(k) + b.note);
  }
  function eat(s, pick = '') { // pick = 가방에서 고른 것. 없으면 지금 필요한 것부터
    if (s.over || s.popups.length) return;
    if (pick) {
      if (Object.hasOwn(MEALS, pick) && s.inv[pick] > 0) serve(s, pick);
      else if (Object.hasOwn(BERRY_FOOD, pick) && s.inv[pick] > 0) nibble(s, pick);
      return;
    }
    if (s.bleed > 0 && s.inv.bandage > 0) {
      s.inv.bandage--;
      s.bleed = 0;
      s.hp = clamp(s.hp + 6 * healing(s), 0, maxHp(s));
      emit(s, 'bandage', { x: s.player.x, y: s.player.y });
      return toast(s, '붕대를 감아 피를 멈췄다');
    }
    if (s.hydration < 70 && s.inv.juice > 0) return serve(s, 'juice');
    const hungry = s.food < 92 || s.hp < maxHp(s) - 12 || s.temp < 85 || (s.hydration < 85 && (s.inv.stew > 0 || s.inv.hotpot > 0 || s.inv.soup > 0));
    const meal = Object.keys(MEALS).find(k => k !== 'juice' && s.inv[k] > 0);
    // 추우면 불꽃열매, 목마르면 머루, 배고프면 있는 것부터
    const berry = s.temp < 70 && s.inv.ember ? 'ember' : s.hydration < 70 && s.inv.grape ? 'grape' : s.food < 95 ? BERRIES.find(k => s.inv[k]) : null;
    if (meal && hungry) serve(s, meal);
    else if (berry) nibble(s, berry);
    else toast(s, s.bleed > 0 ? '붕대가 없다. 제작(C)에서 풀 4개로 만든다' : meal || owns(s, 'berry') ? '아직 배부르다' : '먹을 것이 없다');
  }

  // 상자: 실내는 가구 목록, 바깥은 칸에서 찾는다. 가까이 있어야 쓴다
  const chestAt = (s, tx, ty) => {
    const b = s.inside ? s[s.inside].items.find(i => i.tx === tx && i.ty === ty && BUILDS[i.type].hold) : s.grid.get(key(tx, ty));
    return b && BUILDS[b.type].hold && dist(s.player, cell(b.tx, b.ty)) < 34 ? b : null;
  };
  // k 를 통째로 옮긴다. dir > 0 가방에서 상자로, 아니면 상자에서 가방으로
  function stash(s, tx, ty, k, dir) {
    const b = chestAt(s, tx, ty);
    if (!b || s.over || s.popups.length) return false;
    const store = b.store || (b.store = {}), room = BUILDS[b.type].hold;
    const kinds = k === 'all' ? Object.keys(ITEMS) : Object.hasOwn(ITEMS, k) ? [k] : [];
    let moved = 0;
    for (const item of kinds) {
      const have = store[item] || 0;
      const n = dir > 0 ? Math.min(s.inv[item], room - have) : Math.min(have, item === 'page' ? have : cap(s) - s.inv[item]);
      if (!(n > 0)) continue;
      store[item] = have + (dir > 0 ? n : -n);
      s.inv[item] += dir > 0 ? -n : n;
      if (!store[item]) delete store[item];
      moved += n;
    }
    if (!moved) return deny(s, dir > 0 ? '상자에 넣을 자리가 없다' : '가방에 담을 자리가 없다');
    emit(s, 'place', cell(b.tx, b.ty));
    return true;
  }

  // 간이 정수기: 필터가 막히면 갈고, 아니면 마신다
  function purify(s, b) {
    if (!(b.uses > 0)) {
      if (!has(s, REFILTER)) return deny(s, `필터를 갈 재료: ${costText(REFILTER)}`);
      pay(s, REFILTER);
      b.uses = FILTER;
      emit(s, 'craft', cell(b.tx, b.ty));
      return toast(s, '필터를 새로 갈았다');
    }
    if (s.hydration >= 95) return toast(s, '목이 마르지 않다');
    drink(s, true);
    if (!--b.uses) toast(s, `필터가 막혔다. ${costText(REFILTER)}로 갈아 끼우자`);
  }

  function drink(s, clean) {
    if (s.hydration >= 95) return toast(s, '목이 마르지 않다');
    s.hydration = clamp(s.hydration + (clean ? 60 : 40));
    emit(s, 'eat');
    if (!clean && rand(s) < 0.2) {
      s.hp = Math.max(1, s.hp - 8);
      emit(s, 'hurt');
      return toast(s, '강물을 마시고 배탈이 났다. 간이 정수기(건설 B)로 걸러 마시면 안전하다');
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
    earn(s, 4);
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

  // ── 거점 터 ───────────────────────────────────────────
  const HOUSE_NEWS = { art: 'house', title: '내 집이 생겼다', body: '문 앞에서 E를 누르면 들어간다.\n임시 지붕은 비와 폭풍이 샌다.\n3단계는 빗물통, 4단계는 벽난로와 텃밭이 생긴다.' };
  const BUNKER_NEWS = { art: 'hatch', title: '벙커를 팠다', body: '폭풍도 습격도 닿지 않고, 비도 새지 않는다.\n벽의 정수 펌프에서 깨끗한 물을 마신다.' };
  // (tx, ty) = 3칸 터의 가운데, 2칸 터의 왼쪽 위
  const footprint = (where, tx, ty) => {
    const n = LOT[where], off = (n - 1) >> 1;
    return { x: (tx - off) * TILE, y: (ty - off) * TILE, w: n * TILE, h: n * TILE };
  };
  function lotCheck(s, where, tx, ty) {
    const r = footprint(where, tx, ty), n = LOT[where], x0 = r.x / TILE, y0 = r.y / TILE;
    if (dist(center(r), s.player) > 96) return '너무 멀다';
    const other = s[where === 'cabin' ? 'bunker' : 'cabin'];
    if (r.x < other.x + other.w + TILE && r.x + r.w > other.x - TILE && r.y < other.y + other.h + TILE && r.y + r.h > other.y - TILE) return '다른 거점과 너무 가깝다';
    for (let y = y0; y <= y0 + n; y++) {
      for (let x = x0; x < x0 + n; x++) { // 터와 문 앞 한 줄
        const front = y === y0 + n, k = key(x, y);
        if (x < 1 || y < 1 || x > MAP - 2 || y > MAP - 2) return '지도 밖이다';
        if (caveTile(s, x, y, 2)) return '동굴에는 지을 수 없다';
        if (s.wall[k]) return '폐허 자리에는 지을 수 없다';
        if (!s.explored[k]) return '가 본 곳에만 짓는다';
        if (front ? s.water[k] === WATER : s.water[k]) return '물 위에는 지을 수 없다';
        const node = s.at.get(k), b = s.grid.get(k);
        if (node && !node.gone && (!front || NODES[node.type].solid)) return '터를 비워야 한다. 나무·돌·덤불을 치우자';
        if (b && (!front || BUILDS[b.type].solid)) return '지어 둔 것이 있다';
        if (!front && (bodies(s).some(q => !q.inside && tileKey(q.player) === k) || s.mobs.some(m => tileKey(m) === k))) return '누군가 서 있는 자리다';
      }
    }
    return null;
  }
  function settle(s, where, tx, ty) {
    const r = s[where], first = !s.known[where], to = footprint(where, tx, ty);
    Object.assign(r, { x: to.x, y: to.y });
    s.known[where] = true;
    for (let y = r.y / TILE; y < (r.y + r.h) / TILE; y++) { // 터 밑에서는 가지·조약돌이 다시 나지 않는다
      for (let x = r.x / TILE; x < (r.x + r.w) / TILE; x++) { const node = s.at.get(key(x, y)); if (node) node.gone = -1; }
    }
    emit(s, 'built', center(r));
    if (where === 'cabin' && r.stage < 2) { // 새 터: 다지기부터. 깔았던 바닥 재료는 돌려받는다
      const floor = FLOORS.find(f => f.base === r.base);
      if (floor) gain(s, floor.cost, s.player, true);
      Object.assign(r, { step: 0, base: '' });
      return tell(s, '터를 잡았다. 터 앞에서 E로 땅부터 다지자');
    }
    if (!first) return tell(s, where === 'cabin' ? '집을 옮겼다' : '벙커를 옮겼다');
    r.open = true;
    popup(s, BUNKER_NEWS);
  }

  // ── 건설 ──────────────────────────────────────────────
  function placeCheck(s, type, tx, ty) {
    const d = BUILDS[type];
    if (s.dive) return '던전에서는 지을 수 없다';
    if (!isKnown(s, type)) return '작업대에서 먼저 연구해야 한다';
    if (type !== 'campfire' && !d.home && d.pave !== PAVE.dirt && !level(s, 'hammer')) return broken(s, 'hammer') ? worn(s, 'hammer') : '망치가 필요하다 (제작 C)';
    if (d.dig && !level(s, 'shovel')) return broken(s, 'shovel') ? worn(s, 'shovel') : '땅을 팔 삽이 필요하다 (제작 C)';
    if (d.only && s.inside !== d.only) return '벙커 안에서만 버섯이 자란다';
    if (s.inside ? !d.in : !d.out) return s.inside ? '밖에 놓는 것이다' : '집 안에 놓는 것이다';
    if (s.inside) {
      const [w, h] = roomSize(s);
      if (tx < 0 || ty < 0 || tx >= w || ty >= h) return '방 밖이다';
      if (tx === w >> 1 && ty >= h - 2) return '문 앞은 비워 둬야 한다';
      if (s[s.inside].items.some(i => i.tx === tx && i.ty === ty && !!BUILDS[i.type].floor === !!d.floor)) return '이미 무언가 있다';
      if (d.solid && bodies(s).some(q => q.inside === s.inside && tileKey(q.player) === key(tx, ty))) return '내가 서 있는 자리다';
    } else {
      if (tx < 1 || ty < 1 || tx > MAP - 2 || ty > MAP - 2) return '지도 밖이다';
      if (caveTile(s, tx, ty, 1)) return '동굴에는 지을 수 없다';
      if (s.wall[key(tx, ty)]) return '폐허 자리에는 지을 수 없다';
      if (d.home) return lotCheck(s, d.home, tx, ty) || (has(s, buildCost(s, type)) ? null : `재료 부족: ${costText(d.cost)}`);
      const c = cell(tx, ty), k = key(tx, ty);
      if (dist(c, s.player) > 72) return '너무 멀다';
      if (d.water ? !s.water[k] : s.water[k] === WATER) return d.water ? '물 위에만 놓을 수 있다' : '물 위에는 놓을 수 없다';
      if (d.pave) return paveCheck(s, d, tx, ty);
      if ((type === 'farm' || type === 'sapling') && s.paving[k] > PAVE.dirt) return '바닥을 깐 곳에는 심을 수 없다';
      if (d.shore && !shore(s, tx, ty)) return '물가 옆(두 칸 안)에 놓아야 물을 끌어 온다';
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
  const paveBuild = n => Object.values(BUILDS).find(d => d.pave === n);
  // 그 칸에 바닥을 못 까는 까닭 (깔 수 있으면 null). 거리는 부르는 쪽에서 본다
  function paveCheck(s, d, tx, ty) {
    const k = key(tx, ty), now = s.paving[k], n = s.at.get(k), b = s.grid.get(k);
    if (s.water[k]) return '물 위에는 놓을 수 없다';
    if (d.pave !== PAVE.dirt && b && (b.type === 'farm' || b.type === 'sapling')) return '밭·묘목 자리에는 깔 수 없다';
    if (d.pave === PAVE.dirt) {
      if (now) return '이미 다진 땅이다';
      return n && !n.gone ? '자원이 가로막고 있다' : null;
    }
    if (!now) return '먼저 삽으로 땅을 다져야 한다';
    if (now === d.pave) return '이미 깔려 있다';
    return has(s, d.cost) ? null : `재료 부족: ${costText(d.cost)}`;
  }
  function pave(s, d, tx, ty) {
    const at = cell(tx, ty), wide = d.pave === PAVE.dirt && s.held === 'shovel' && digger(s) ? 1 : 0; // 굴착기는 둘레까지 3×3
    for (let y = ty - wide; y <= ty + wide; y++) {
      for (let x = tx - wide; x <= tx + wide; x++) {
        const k = key(x, y);
        if ((x !== tx || y !== ty) && (x < 1 || y < 1 || x > MAP - 2 || y > MAP - 2 || caveTile(s, x, y, 1) || s.wall[key(x, y)] || paveCheck(s, d, x, y))) continue;
        if (s.paving[k] > PAVE.dirt) gain(s, paveBuild(s.paving[k]).cost, at, true); // 갈아 깔면 앞의 재료를 돌려받는다
        s.paving[k] = d.pave;
        if (d.pave === PAVE.lawn) s.sod[k] = s.t;
      }
    }
    emit(s, 'place', at);
    return true;
  }
  function unpave(s, tx, ty) { // 깐 것을 먼저 걷고, 다진 흙은 그다음
    const k = key(tx, ty), now = s.paving[k];
    if (now > PAVE.dirt) gain(s, paveBuild(now).cost, s.player, true);
    s.paving[k] = now > PAVE.dirt ? PAVE.dirt : 0;
    s.hp = Math.min(s.hp, maxHp(s));
    emit(s, 'break', cell(tx, ty));
    return true;
  }
  const bloomed = (s, k) => s.t - (s.sod[k] === undefined ? -BLOOM : s.sod[k]) >= BLOOM;
  function shore(s, tx, ty) { // 두 칸 안에 물이 있는가
    for (let y = ty - 2; y <= ty + 2; y++) for (let x = tx - 2; x <= tx + 2; x++) if (x >= 0 && y >= 0 && x < MAP && y < MAP && s.water[key(x, y)]) return true;
    return false;
  }
  const buildCost = (s, type) => (BUILDS[type].home === 'cabin' && s.cabin.stage < 2 ? {} : BUILDS[type].cost);

  function place(s, type, tx, ty, rot = 0) { // rot 0~3 = 가구 방향
    if (s.over || s.popups.length) return false;
    const why = placeCheck(s, type, tx, ty);
    if (why) return deny(s, why);
    const d = BUILDS[type];
    pay(s, buildCost(s, type));
    if (type !== 'campfire' && !d.home && d.pave !== PAVE.dirt) wearDown(s, 'hammer');
    if (d.dig) wearDown(s, 'shovel');
    if (!s.seen['b' + type]) { s.seen['b' + type] = 1; earn(s, 10); } // 처음 짓는 것만: 놓았다 치우기를 되풀이해도 안 쌓인다
    if (d.home) { settle(s, d.home, tx, ty); return true; }
    if (d.pave) return pave(s, d, tx, ty);
    const turn = rot ? { rot } : {};
    if (s.inside) s[s.inside].items.push({ type, tx, ty, ...turn });
    else {
      const b = { type, tx, ty, hp: d.hp, cd: 0, ...turn };
      if (type === 'campfire') b.fuel = 240;
      if (type === 'generator') b.fuel = 0;
      if (type === 'purifier') b.uses = FILTER;
      if (d.every) Object.assign(b, { grow: 0, stock: 0, half: 0 });
      s.builds.push(b);
      s.grid.set(key(tx, ty), b);
      if (type === 'fence' || type === 'wall' || type === 'gate') s.stats.fences++;
      if (type === 'flag') pioneer(s, b);
    }
    emit(s, 'place', cell(tx, ty));
    return true;
  }

  const pour = (s, b, at) => { // 상자에 든 것을 꺼내 놓는다
    const items = Object.fromEntries(Object.entries(b.store || {}).filter(([, n]) => n > 0));
    if (Object.keys(items).length) spill(s, items, at);
    delete b.store;
  };
  function dropBuild(s, b) {
    if (b.store) pour(s, b, cell(b.tx, b.ty));
    s.builds.splice(s.builds.indexOf(b), 1);
    s.grid.delete(key(b.tx, b.ty));
  }

  // 건설 중에 다시 눌러 돌리는 것: 그 칸에서 맨 위의 물건 (바닥·포장·러그, 집·벙커, 스스로 이어지는 울타리·돌담은 아니다)
  function turnable(s, tx, ty) {
    const here = s.inside ? s[s.inside].items.filter(i => i.tx === tx && i.ty === ty) : [s.grid.get(key(tx, ty))].filter(Boolean);
    return here.find(i => { const d = BUILDS[i.type]; return !d.floor && !d.pave && !d.home && i.type !== 'fence' && i.type !== 'wall'; });
  }
  function turnAt(s, tx, ty) {
    const it = !s.over && !s.popups.length && turnable(s, tx, ty);
    if (!it) return false;
    if (!s.inside && dist(cell(tx, ty), s.player) > 72) return deny(s, '너무 멀다');
    const rot = ((it.rot | 0) + 1) & 3;
    if (rot) it.rot = rot; else delete it.rot;
    emit(s, 'place', cell(tx, ty));
    return true;
  }

  function removeAt(s, tx, ty) {
    if (s.over || s.popups.length) return false;
    if (s.inside) {
      const items = s[s.inside].items;
      const at = items.filter(i => i.tx === tx && i.ty === ty).sort((a, b) => !!BUILDS[a.type].floor - !!BUILDS[b.type].floor)[0];
      if (!at) return deny(s, '치울 가구가 없다');
      items.splice(items.indexOf(at), 1);
      if (at.store) pour(s, at, s.player);
      gain(s, BUILDS[at.type].cost, s.player, true); // 실내 가구는 전부 돌려받는다
      s.hp = Math.min(s.hp, maxHp(s));
    } else {
      const k = key(tx, ty), b = s.grid.get(k);
      if ((!b && !s.paving[k]) || dist(cell(tx, ty), s.player) > 72) return deny(s, '철거할 것이 없다');
      if (!b) return unpave(s, tx, ty);
      if (b.type === 'flag') return deny(s, '개척 깃발은 뽑지 않는다');
      if (b.type === 'bridge' && bodies(s).some(q => !q.inside && tileKey(q.player) === key(tx, ty))) return deny(s, '밟고 선 다리는 뺄 수 없다');
      dropBuild(s, b);
      const d = BUILDS[b.type]; // 꾸밈은 다 돌려받아 마음껏 옮긴다. 나머지는 절반
      const back = Object.fromEntries(Object.entries(d.cost).map(([k, n]) => [k, d.cozy ? n : n >> 1]).filter(([, n]) => n));
      if (Object.keys(back).length) gain(s, back, s.player, true);
      s.hp = Math.min(s.hp, maxHp(s));
    }
    emit(s, 'break', cell(tx, ty));
    return true;
  }

  const expandCost = s => (s.inside && s[s.inside].level < 3 ? EXPAND[s.inside][s[s.inside].level - 1] : null);

  function expand(s) {
    const cost = expandCost(s);
    if (!cost || s.dive) return false;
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

  function sleep(s, roof = false) { // roof = 스쿨버스처럼 지붕 있는 바깥
    const c = clock(s.t);
    if (!c.night) return toast(s, '아직 잘 시간이 아니다');
    if (c.storm) return toast(s, '폭풍 소리에 잠들 수 없다');
    if (s.mobs.some(hostile) || s.raid.length) return toast(s, '밖에 무언가 있다. 물리치기 전에는 잘 수 없다');
    if (s.crew.some(q => q.down || q.inside !== s.inside)) return toast(s, '동료도 모두 같은 곳 안에 있어야 잠들 수 있다');
    for (const q of s.crew) Object.assign(q, { hp: maxHp(s, q), temp: 100, food: clamp(q.food - 15), hydration: clamp(q.hydration - 15), bleed: 0, action: null });
    const rough = !roof && !s.inside && !litFire(s); // 불 없는 노숙은 덜 낫고 춥다
    s.t = c.day * CYCLE;
    s.hp = Math.round(maxHp(s) * (rough ? 0.7 : 1));
    s.temp = rough ? 70 : 100;
    s.food = clamp(s.food - 15);
    s.hydration = clamp(s.hydration - 15);
    s.bleed = 0;
    emit(s, 'sleep');
    cultivate(s, c.left); // 자는 동안에도 자란다
    charge(s, c.left, c);
    dawn(s, clock(s.t));
  }

  // ── 전투 ──────────────────────────────────────────────
  const meleeOf = s => weapon(usable(s), s.held);
  const reachOf = s => MELEE[meleeOf(s)]?.reach || 22;
  const might = s => 1 + 0.06 * rank(s, 'atk');
  const attackPower = s => Math.round(power(usable(s), meleeOf(s)) * (jobOf(s).melee || 1) * might(s) * (knack(s, 'guard', 1) ? 1.15 : 1));

  const hostile = m => !MOBS[m.type].wild || !!m.angry; // 사냥감은 먼저 덤비지 않는다
  const aimed = s => { // 손에 든 활·총과 지금 쏠 수 있는 탄. 탄이 없으면 ammo = ''
    const far = d => d.range * (knack(s, 'hunter', 1) ? 1.25 : 1);
    if (s.held === 'gun') return level(s, 'gun') ? { ...GUN, range: far(GUN), ammo: s.inv.bullet > 0 ? 'bullet' : '' } : null;
    const d = s.held === 'bow' && BOW[level(s, 'bow')];
    return d ? { ...d, range: far(d), ammo: [s.ammo, ...ARROWS].find(k => s.inv[k] > 0) || '' } : null;
  };

  function hurtMob(s, m, damage) {
    m.hp -= damage;
    if (m.hp > 0 || !s.mobs.includes(m)) return;
    s.mobs.splice(s.mobs.indexOf(m), 1);
    const d = MOBS[m.type];
    if (!d.wild) s.stats.kills++;
    for (const id of bodies(s).filter(q => !q.down && !q.inside && dist(q.player, m) < 240).map(q => q.id)) as(s, id, () => earn(s, Math.ceil(d.hp / 2) + 2)); // 곁에서 싸우면 모두 받는다
    const extra = d.wild && !s.world ? (jobOf(s).loot ? 1 : 0) + (s.relics.includes('charm') ? 1 : 0) : 0; // 사냥꾼·부적은 하나 더
    if (m.type !== 'ghoul' || rand(s) < 0.5) {
      const loot = Object.fromEntries(Object.entries(d.drop).map(([k, n]) => [k, n + extra]));
      const by = (m.burn || m.venom)?.by; // 불·독으로 죽으면 그걸 건 사람 몫
      if (!s.world) gain(s, loot, m);
      else if (bodies(s).some(q => q.id === by)) as(s, by, () => gain(s, loot, m));
      else haul(s, loot, m);
    }
    emit(s, 'die', { x: m.x, y: m.y, kind: m.type });
    if (m.type === 'boss') toast(s, `${d.name}를 쓰러뜨렸다!`);
    if (d.teaches && !s.learned[d.teaches]) { s.learned[d.teaches] = 1; toast(s, '독개구리를 잡았다. 이제 독화살을 만들 수 있다'); }
  }

  // 한 대. 협공·뒤치기·연계는 다른 사람이 있어야 터진다
  function smite(s, m, base, { used = '', ammo = '', crit = false } = {}) {
    const w = (!ammo && MELEE[used]) || {}, d = dist(m, s.player) || 1, heavy = m.type === 'golem' || m.type === 'boss';
    const team = !!s.crew.length && !!m.struck && m.struck.by !== s.id && s.t - m.struck.at < 1.5; // 동료와 번갈아 치면 협공
    const prey = s.crew.find(q => q.id === m.aim); // 적이 동료를 노리는 사이 그 반대쪽에서 치면 뒤치기
    const back = !!prey && (s.player.x - m.x) * (prey.player.x - m.x) + (s.player.y - m.y) * (prey.player.y - m.y) < 0;
    const theirs = f => !!m[f] && m[f].by !== s.id; // 동료가 걸어 둔 상태
    const combo = used === 'mace' && theirs('burn') ? 'blast' : !ammo && BLADES.includes(used) && theirs('daze') ? 'execute' : ammo === 'farrow' && theirs('venom') ? 'cloud' : '';
    const damage = Math.round(base * (crit ? 2 + 0.25 * rank(s, 'crit') : 1) * (team ? 1.5 : 1) * (back ? w.back || 1.5 : 1) * (combo === 'execute' ? 2 : 1));
    m.struck = { by: s.id, at: s.t };
    let push = (ammo ? (heavy ? 6 : 30) : heavy ? 20 : 80) * (crit ? 1.8 : 1);
    m.stun = (heavy ? 0.08 : 0.35) * (crit ? 1.6 : 1) * (ammo ? 0.5 : 1);
    if (w.stun) { // 철퇴: 오래 기절시키고 조금만 민다
      m.stun = heavy ? w.stun / 3 : w.stun;
      m.daze = { by: s.id, t: m.stun + 0.8 };
      push = heavy ? 6 : 24;
    }
    m.kx = ((m.x - s.player.x) / d) * push;
    m.ky = ((m.y - s.player.y) / d) * push;
    if (ammo === 'farrow') m.burn = { by: s.id, t: 3 };
    if (ammo === 'parrow') m.venom = { by: s.id, t: 8 };
    if (m.type === 'boar') m.angry = true;
    if (m.type === 'deer') m.scared = 4;
    emit(s, 'hit', { x: m.x, y: m.y, mat: 'mob', damage, crit, team, back, combo, id: m.id, blade: used === 'sword' ? s.tools.sword : 0,
      sound: used === 'spear' ? 'stab' : used === 'mace' ? 'smash' : BLADES.includes(used) ? 'slash' : 'mob', ...(POWERED[used] ? { with: used } : {}) });
    if (combo === 'blast') { // 불타는 적을 철퇴로: 둘레까지 터진다
      m.burn = null;
      emit(s, 'boom', { x: m.x, y: m.y });
      for (const o of s.mobs.filter(o => o !== m && hostile(o) && dist(o, m) < 40)) hurtMob(s, o, 14);
    } else if (combo === 'cloud') { // 독 든 적에게 불: 독이 둘레로 퍼진다
      emit(s, 'cloud', { x: m.x, y: m.y });
      for (const o of s.mobs.filter(o => hostile(o) && dist(o, m) < 48)) {
        o.venom = { by: s.id, t: 8 };
        if (o !== m) hurtMob(s, o, 6);
      }
    }
    hurtMob(s, m, damage + (combo === 'blast' ? 14 : 0));
  }

  // 칼끝 너머 함께 맞는가: 장검은 앞쪽 반원, 창은 겨눈 줄에 선 것
  const swept = (p, m, o, w) => {
    const ax = m.x - p.x, ay = m.y - p.y, bx = o.x - p.x, by = o.y - p.y, far = Math.hypot(bx, by);
    if (ax * bx + ay * by <= 0) return false;
    return w.sweep ? far < w.reach + 4 : far < w.pierce && Math.abs(ax * by - ay * bx) / (Math.hypot(ax, ay) || 1) < 9;
  };

  function attack(s, m) {
    if (s.atkCd > 0 || s.inside) return;
    const aim = aimed(s), shot = !!aim?.ammo;
    if (aim && !shot && dist(m, s.player) >= 27) { // 가까우면 다른 무기로 친다
      s.atkCd = 1; // 누르고 있어도 안내가 쏟아지지 않게
      return deny(s, `${s.held === 'gun' ? '총알이' : '화살이'} 없다. 제작(C)의 재료·음식에서 만든다`);
    }
    const used = shot ? s.held : meleeOf(s), w = (!shot && MELEE[used]) || {}, hits = w.hits || 1;
    s.atkCd = shot ? aim.every * (1 - 0.1 * rank(s, 'bow')) : w.every || 0.38;
    s.swing = 0.3;
    s.shooting = shot; // 화면이 겨누는 자세를 그릴지
    faceTo(s, m);
    const every = knack(s, 'hunter', 2) || aura(s, s, 'hunter') ? 2 : 3, before = s.comboT > 0 ? s.combo : 0;
    s.combo = before + hits;
    s.comboT = COMBO_WINDOW;
    const crit = Math.floor(s.combo / every) > Math.floor(before / every); // 이어 맞히면 치명타
    const base = shot ? aim.dmg * (jobOf(s).ranged || 1) * might(s) : attackPower(s);
    const also = w.sweep || w.pierce ? s.mobs.filter(o => o !== m && hostile(o) && swept(s.player, m, o, w)) : [];
    if (shot) {
      s.inv[aim.ammo]--;
      s.shots.push({ x: s.player.x, y: s.player.y, z: 30, tx: m.x, ty: m.y - 4, t: 0.15, arrow: aim.ammo === 'bullet' ? 0 : 1, kind: aim.ammo });
      emit(s, aim.ammo === 'bullet' ? 'gunshot' : 'arrow', { x: s.player.x, y: s.player.y });
    }
    for (let i = 0; i < hits && s.mobs.includes(m); i++) smite(s, m, base, { used, ammo: shot ? aim.ammo : '', crit: crit && i === hits - 1 });
    for (const o of also) if (s.mobs.includes(o)) smite(s, o, Math.ceil(base * 0.7), { used });
    if (WEARS_OUT.includes(used)) wearDown(s, used);
    if (POWERED[used]) spendPower(s, 1);
  }

  function damageBuild(s, b, amount) {
    b.hp -= amount * diffOf(s).harm * (s.paving[key(b.tx, b.ty)] === PAVE.concrete ? 0.6 : 1);
    emit(s, 'bash', cell(b.tx, b.ty));
    if (b.hp > 0) return;
    dropBuild(s, b);
    emit(s, 'break', cell(b.tx, b.ty));
  }

  function damageHouse(s, amount) {
    const r = s.cabin;
    r.hp -= amount * diffOf(s).harm * (r.base === 'concrete' ? 0.75 : 1);
    emit(s, 'bash', { x: r.x + r.w / 2, y: r.y + r.h - 6 });
    if (s.t - (s.alarmAt || -99) > 12) {
      s.alarmAt = s.t;
      toast(s, '집이 공격받고 있다!');
    }
    if (r.hp > 0) return;
    r.stage--;
    if (r.stage < 2) r.step = 2; // 바닥은 남는다
    r.hp = HOUSE_HP[r.stage] * 0.5;
    emit(s, 'break', center(r));
    toast(s, `집이 부서졌다. ${STAGE_NAME[r.stage]} 상태로 돌아갔다`);
    if (r.stage < 2) for (const who of bodies(s).map(q => q.id)) as(s, who, () => { if (s.inside === 'cabin') leave(s); });
  }

  function addMob(s, type, x, y, week = 0) {
    const hp = Math.round(MOBS[type].hp * (1 + week * 0.35) * (MOBS[type].wild ? 1 : diffOf(s).tough));
    const m = { id: ++s.mobId, type, x, y, hp, max: hp, cd: 1, stun: 0, kx: 0, ky: 0, walk: 0, flip: false, side: rand(s) < 0.5 ? 1 : -1 };
    s.mobs.push(m);
    return m;
  }

  function spawn(s, type) {
    const p = outside(s), base = s.cabin.stage >= 2 ? center(s.cabin) : p;
    const week = s.chapter - 1; // 장이 오를수록 단단하다
    for (let tries = 0; tries < 20; tries++) {
      const a = rand(s) * Math.PI * 2, d = 190 + rand(s) * 80;
      const x = base.x + Math.cos(a) * d, y = base.y + Math.sin(a) * d;
      if (blocked(s, x, y, 'mob') || caveAt(s, { x, y }, 1) || bodies(s).some(q => Math.hypot(x - spot(q).x, y - spot(q).y) < 120)) continue;
      addMob(s, type, x, y, week).raid = true;
      return true;
    }
    return false;
  }

  // 독개구리: 제조법을 모르는 동안 물가·늪에 한 마리
  function hatch(s, from) {
    const spots = [], cx = (from.x / TILE) | 0, cy = (from.y / TILE) | 0;
    for (let ty = Math.max(1, cy - 18); ty < Math.min(MAP - 1, cy + 19); ty++) {
      for (let tx = Math.max(1, cx - 18); tx < Math.min(MAP - 1, cx + 19); tx++) {
        const c = cell(tx, ty), d = dist(c, from);
        if (d < 130 || d > 290 || blocked(s, c.x, c.y, 'mob')) continue;
        if (BIOMES[s.biome[key(tx, ty)]].name === '늪' || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => s.water[key(tx + dx, ty + dy)] === WATER)) spots.push(c);
      }
    }
    if (!spots.length) return;
    const c = spots[(rand(s) * spots.length) | 0];
    addMob(s, 'frog', c.x, c.y);
  }

  // 낮에는 사람 둘레에 사슴·멧돼지가 조금씩 돌아다닌다 (가죽)
  function stock(s) {
    s.mobs = s.mobs.filter(m => !MOBS[m.type].wild || bodies(s).some(q => dist(spot(q), m) < 600));
    if (!s.learned.frog && !s.mobs.some(m => m.type === 'frog')) hatch(s, spot(bodies(s)[0]));
    if (s.mobs.filter(m => MOBS[m.type].wild && m.type !== 'frog').length >= WILD_MAX) return;
    const from = spot(bodies(s)[(rand(s) * bodies(s).length) | 0]);
    for (let tries = 0; tries < 20; tries++) {
      const a = rand(s) * Math.PI * 2, d = 150 + rand(s) * 130;
      const x = from.x + Math.cos(a) * d, y = from.y + Math.sin(a) * d;
      if (blocked(s, x, y, 'mob') || caveAt(s, { x, y }, 1) || bodies(s).some(q => Math.hypot(x - spot(q).x, y - spot(q).y) < 130)) continue;
      addMob(s, rand(s) < 0.65 ? 'deer' : 'boar', x, y);
      return;
    }
  }

  function strike(s, q, dmg, bleed = true) { // 적이나 화살이 사람을 맞힌다
    const who = q.id;
    if (q.safe > 0) { emit(s, 'miss', { who, x: q.player.x, y: q.player.y }); return false; }
    const armored = q.wear === 'armor' && !broken(s, 'armor');
    const harm = (jobOf(q).harm || 1) * (aura(s, q, 'guard') ? 0.8 : 1) * (1 - 0.06 * rank(q, 'guard'))
      * (knack(q, 'guard', 0) ? 0.9 : 1) * (knack(q, 'guard', 2) && q.hp < maxHp(s, q) * 0.3 ? 0.7 : 1);
    q.hp = clamp(q.hp - dmg * diffOf(s).harm * harm * (armored ? 0.65 : 1), 0, maxHp(s, q));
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
    if (s.wall[k]) return true;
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
        emit(s, 'toast', { text: '거미줄에 걸렸다! 잠시 느려진다', who: q.id });
      }
      if (q || a.t <= 0 || screens(s, a.x, a.y)) s.arrows.splice(s.arrows.indexOf(a), 1);
    }
  }

  // 목표 쪽으로 한 걸음. 막으면 옆으로 돈다. smash 면 건축물 앞에서 멈추고 무엇이 막았는지 돌려준다
  function advance(s, m, goal, dt, speed, smash) {
    const d = MOBS[m.type], dx = goal.x - m.x, dy = goal.y - m.y, len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len, step = speed * (m.venom ? 0.6 : 1) * dt, reach = d.r * 0.6;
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

  function guard(s, m, dt, q, near) { // 던전의 괴물: 가까이 온 사람을 쫓고, 없으면 제자리로
    const d = MOBS[m.type];
    if (q && d.shoot && near < d.shoot.range && clearShot(s, m, q.player)) {
      m.flip = q.player.x < m.x;
      if ((m.scd = (m.scd ?? 1) - dt) <= 0) { m.scd = d.shoot.every; loose(s, m, q, d.shoot); }
      if (near >= d.r + 9) return;
    }
    if (q && near < d.r + 9) {
      if (m.cd <= 0) { m.cd = 1.5; strike(s, q, d.dmg); }
      return;
    }
    const goal = q && near < 130 ? q.player : { x: m.hx, y: m.hy };
    m.flip = goal.x < m.x;
    if (dist(m, goal) > 3) advance(s, m, goal, dt, d.speed * (q ? 1 : 0.5), false);
  }

  function prowl(s, dt) {
    const house = s.cabin.stage >= 2;
    const open = bodies(s).filter(q => !q.inside && !q.down);
    for (const m of [...s.mobs]) {
      const d = MOBS[m.type];
      m.cd -= dt;
      m.walk += dt;
      for (const f of ['burn', 'venom', 'daze']) if (m[f] && (m[f].t -= dt) <= 0) m[f] = null; // null 은 손님에게도 전해진다
      if (m.burn || m.venom) {
        hurtMob(s, m, ((m.burn ? 4 : 0) + (m.venom ? 2 : 0)) * dt);
        if (!s.mobs.includes(m)) continue;
      }
      if (m.stun > 0) {
        m.stun -= dt;
        if (d.fly || !blocked(s, m.x + m.kx * dt, m.y + m.ky * dt, 'mob')) { m.x += m.kx * dt; m.y += m.ky * dt; }
        continue;
      }
      let q = null, near = Infinity;
      for (const o of open) { const gap = dist(m, o.player); if (gap < near) { near = gap; q = o; } }
      if (m.deep) {
        m.aim = q ? q.id : null;
        if (d.boom && q && near < 130) creep(s, m, dt, open, false);
        else guard(s, m, dt, q, near);
        continue;
      }
      if (d.wild) { roam(s, m, dt, q, near); continue; }
      m.aim = q ? q.id : null; // 누구를 노리는지: 뒤치기 판정에 쓴다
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
    const ox = p.x, oy = p.y;
    if (stuck || free(p.x + dx, p.y)) p.x += dx;
    if (stuck || free(p.x, p.y + dy)) p.y += dy;
    const len = Math.hypot(dx, dy);
    if (s.inside || Math.hypot(p.x - ox, p.y - oy) > len * 0.5) return;
    const n = blocked(s, ox + dx, oy + dy, 'player')?.node; // 둥근 자원에 정면으로 걸리면 옆으로 비켜 돌아간다
    if (!n) return;
    const ax = ox - n.x, ay = oy - n.y - 2, far = Math.hypot(ax, ay) || 1, side = ax * dy - ay * dx < 0 ? -1 : 1;
    const x = ox - (ay / far) * len * side, y = oy + (ax / far) * len * side;
    if (free(x, y)) { p.x = x; p.y = y; }
  }
  const footing = s => { // 발밑에 따른 빠르기: 길 > 다리·맨땅 > 늪·모래·여울
    if (s.inside) return 1;
    const k = tileKey(s.player), b = s.grid.get(k);
    if (b && b.type === 'bridge') return 1;
    const floor = s.paving[k];
    if (floor) return floor === PAVE.stone ? ROAD : floor === PAVE.concrete && boost(s) > 1 ? PAVED : 1;
    return s.water[k] === FORD && !b ? 0.625 : s.soil[k] ? 1 : BIOMES[s.biome[k]].pace;
  };
  const dashSpeed = s => DODGE.speed * (1 + 0.1 * rank(s, 'dash'));
  const pace = (s, speed) => (weak(s) ? 0.75 : 1) * (s.web > 0 ? 0.5 : 1) * (jobOf(s).speed || 1) * (knack(s, 'hunter', 0) ? 1.08 : 1) * speed * footing(s);
  const facing = (dx, dy) => (Math.abs(dx) >= Math.abs(dy) * 0.8 ? [Math.sign(dx), 0] : [0, Math.sign(dy)]);
  const boost = s => { // 탈것: 밖에서만, 기름으로 가는 것은 기름이 있을 때만
    const r = RIDES[s.ride];
    return !r || s.inside || (r.gas && !fueled(s)) ? 1 : r.speed;
  };
  function glide(s, dx, dy) { // 빨라도 벽을 건너뛰지 않게 잘게 나눠 옮긴다
    const n = Math.ceil(Math.hypot(dx, dy) / 5) || 1;
    for (let i = 0; i < n; i++) slide(s, dx / n, dy / n);
  }

  // 선분 a→b 가 네모 안을 지나는가
  function crosses(a, b, x0, y0, x1, y1) {
    let t0 = 0, t1 = 1;
    for (const [from, d, lo, hi] of [[a.x, b.x - a.x, x0, x1], [a.y, b.y - a.y, y0, y1]]) {
      if (!d) { if (from <= lo || from >= hi) return false; continue; }
      const [near, far] = [(lo - from) / d, (hi - from) / d].sort((i, j) => i - j);
      t0 = Math.max(t0, near);
      t1 = Math.min(t1, far);
    }
    return t0 < t1;
  }
  // 다음에 향할 곳: 곧장 갈 수 있으면 목적지, 거점이 막으면 돌아가는 길의 모서리
  function waypoint(s, p, g) {
    for (const r of [s.cabin, s.bunker]) {
      if (r === s.cabin && r.stage < 2) continue;
      const wall = [r.x - 5, r.y - 1, r.x + r.w + 5, r.y + r.h + 3];
      const hit = (a, b) => crosses(a, b, ...wall);
      if (!hit(p, g)) continue;
      const corners = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([i, j]) => ({ x: r.x - 7 + i * (r.w + 14), y: r.y - 3 + j * (r.h + 8) }));
      const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
      const onward = c => (!hit(c, g) ? gap(c, g) : Math.min(...corners.map(d => (d !== c && !hit(c, d) && !hit(d, g) ? gap(c, d) + gap(d, g) : 1e9))));
      const open = corners.filter(c => gap(p, c) > 3 && !hit(p, c));
      if (open.length) return open.reduce((best, c) => (gap(p, c) + onward(c) < gap(p, best) + onward(best) ? c : best));
    }
    return g;
  }

  function walk(s, dt, move) {
    const p = s.player;
    let { x: dx, y: dy } = move, speed = 64;
    if (s.dash) {
      ({ x: dx, y: dy } = s.dash);
      speed = dashSpeed(s);
      if ((s.dash.t -= dt) <= 0) s.dash = null;
    } else if (dx || dy) { s.goal = null; s.action = null; s.fishing = null; }
    else if (s.goal) {
      const g = s.goal, foe = g.target?.kind === 'mob' ? g.target.ref : null;
      if (foe && !s.mobs.includes(foe)) s.goal = null; // 그 사이 쓰러졌다
      else if (g.target ? inReach(s, g.target) : Math.hypot(g.x - p.x, g.y - p.y) < 3) {
        if (foe && s.atkCd > 0) return void (p.walk = 0); // 쉬는 동안 누른 것은 버리지 않고, 준비되면 바로 친다
        s.goal = null;
        if (g.target) interact(s, g.target);
      } else {
        const to = s.inside ? g : waypoint(s, p, g);
        dx = to.x - p.x; dy = to.y - p.y;
      }
    }
    const len = Math.hypot(dx, dy);
    if (!len) { p.walk = 0; return; }
    const ride = s.dash ? 1 : boost(s);
    let k = (pace(s, speed) * ride * dt) / Math.max(1, len);
    if (s.goal && !s.dash) k = Math.min(k, 1); // 빨리 달려도 누른 곳을 지나치지 않게
    const ox = p.x, oy = p.y;
    glide(s, dx * k, dy * k);
    if (ride > 1 && RIDES[s.ride].gas) burnFuel(s, RIDES[s.ride].gas * dt);
    if (s.held === 'shovel' && !s.inside && digger(s)) burnFuel(s, DIG_GAS * dt);
    s.face = facing(dx, dy);
    p.walk = Math.hypot(p.x - ox, p.y - oy) > 4 * dt ? p.walk + dt : 0; // 막혀서 못 가면 제자리걸음하지 않는다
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
    const under = !home && buildsNear(s, 'tarp', 30).length > 0, camp = under || (!home && buildsNear(s, 'tent', 26).length > 0);
    const open = s.inside === 'cabin' ? LEAK[s.cabin.stage] : home ? 0 : nearHouse ? Math.min(1, SHELTER[s.cabin.stage] + leaky) : 1;
    const shelter = camp ? Math.min(0.5, open) : open;
    const dressed = k => s.wear === k && !broken(s, k);
    let cold = c.storm ? 2.6 : c.night ? 0.7 : 0;
    if (c.rain && !dressed('raincoat') && !under) cold += 0.4;
    const zone = home ? -1 : zoneAt(s, s.player);
    if (zone === SNOW) cold += 1.5;
    if (dressed('coat')) cold *= 0.5;
    if (dressed('raincoat') && c.storm) cold *= 0.75;
    const tough = 1 - 0.2 * rank(s, 'hardy');
    cold *= tough;
    if (s.dive) cold = 0;
    let heat = 0;
    if (litFire(s)) heat = c.storm && shelter === 1 ? 1.6 : 5; // 폭풍 속 노천 불은 약해진다
    if (home) heat = station(s, 'fire') ? 6 : s.inside === 'bunker' ? 2 : [0, 0, 1.5, 3, 3][s.cabin.stage] + (s.cabin.base === 'wood' ? 0.5 : 0);
    if (nearHouse && s.cabin.stage === 4) heat = 5;
    if (!c.night && !c.rain) heat = Math.max(heat, 0.8);
    if (beside(s, HUDDLE, standing)) heat += 2.5; // 붙어 있으면 서로의 온기
    s.temp = clamp(s.temp + (heat - cold * shelter) * dt);
    const need = diffOf(s).need * (1 - 0.1 * rank(s, 'thrift'));
    s.food = clamp(s.food - 0.2 * need * dt);
    const dry = s.hydration;
    s.hydration = clamp(s.hydration - 0.25 * need * dt);
    if (dry >= 25 && s.hydration < 25) toast(s, '목이 마르다. 정수기·우물·빗물통에서 마시자');
    let hp = 0;
    if (s.hydration <= 0) hp -= 1.5;
    if (s.bleed > 0) { s.bleed = Math.max(0, s.bleed - dt); hp -= 0.6; }
    if (s.temp <= 0) hp -= 4; else if (s.temp < 25) hp -= 0.5;
    if (s.food <= 0) hp -= 1.2;
    if (c.storm) hp -= 1.7 * shelter * (dressed('raincoat') ? 0.6 : 1);
    if (zone === VOLCANO) {
      hp -= 0.7 * tough;
      if (Math.floor(s.t / 2) !== Math.floor((s.t - dt) / 2)) emit(s, 'sear', { x: s.player.x, y: s.player.y });
    }
    const soaked = c.storm && s.inside === 'cabin' && shelter > 0.3; // 폭풍이 새는 집에서는 낫지 않는다
    if (s.temp > 50 && s.food > 40 && s.hydration > 30 && !s.bleed && !soaked && zone !== VOLCANO) hp += home ? 1.2 : 0.4;
    if (aura(s, s, 'medic')) hp += 0.6;
    if (knack(s, 'medic', 2)) hp += 0.6;
    s.hp = clamp(s.hp + hp * dt, 0, max);
  }

  function crunch(s) { // 밤에 적이 자갈을 밟으면 알려 준다
    if (!clock(s.t).night || s.t < (s.crunchAt || 0)) return;
    const m = s.mobs.find(q => hostile(q) && s.paving[tileKey(q)] === PAVE.gravel);
    if (!m) return;
    s.crunchAt = s.t + 1.2;
    emit(s, 'crunch', { x: m.x, y: m.y, who: null });
    if (s.t - (s.warnAt || -99) > 12) {
      s.warnAt = s.t;
      tell(s, `자갈 밟는 소리 · ${compass(outside(s), m) || '가까이'}`);
    }
  }
  function regrow(s, dt) {
    for (const n of s.nodes) {
      if (n.gone > 0 && (n.gone -= dt) <= 0) n.gone = bodies(s).some(q => dist(n, spot(q)) < 26) || s.grid.has(tileKey(n)) || s.paving[tileKey(n)] ? 8 : 0; // 발밑·건축물 위에선 안 자란다
    }
    for (const b of s.builds) if (b.type === 'campfire') b.fuel = Math.max(0, b.fuel - dt);
  }

  const raidPlan = (s, day) => { // 오늘 밤에 올 적 { 종류: 수 }
    const k = (1 + (s.chapter - 1) * 0.5) * (1 + 0.5 * s.crew.length) * diffOf(s).raid; // 날짜가 아니라 장
    const plan = Object.fromEntries(Object.entries(RAIDS[(day - 1) % WIN_DAY]).map(([t, n]) => [t, Math.round(n * k)]));
    if (s.chapter === 1 && !sheltered(s)) delete plan.boss; // 군주는 1장 목표를 이룬 뒤에
    return plan;
  };
  const newFoes = day => (day > WIN_DAY ? [] : Object.keys(RAIDS[day - 1]).filter(t => MOBS[t].tip && !RAIDS.slice(0, day - 1).some(r => r[t])));

  const foesLeft = s => s.raid.length + s.mobs.filter(m => m.raid).length; // 오늘 밤 습격 중 남은 수

  // ── 이야기: 장 1·2. 진행과 일지는 모두 함께 ──
  const CHAPTERS = [
    { title: '1장 · 첫 폭풍', story: '이레마다 돌 폭풍이 온다. 오래 머문 땅은 돌이 된다. 거점을 만들고 폭풍의 밤을 넘기자.' },
    { title: '2장 · 땅 밑의 기록', story: '앞서 버티던 사람들이 동굴 깊은 곳에 기록과 물건을 남겼다. 던전 5층의 상자를 열어 모으자.' },
    { title: '다음 장은 준비 중', story: '세 물건이 모였다. 얼어붙은 역으로 가는 길은 다음 이야기에서 열린다. 그때까지 거점을 키우며 지내자.' },
  ];
  const NOTES = {
    start: ['누군가 남긴 쪽지', '돌 폭풍은 산에 잠든 바위 거인의 숨이다. 거인은 이레마다 한 번 숨을 내쉰다.'],
    ch1: ['첫 번째 일지', '폭풍을 넘긴 사람에게. 우리는 바위를 깨지 못했다. 남긴 것은 땅 밑에 두었다. 동굴의 가장 깊은 방을 찾아라.'],
    lamp: ['태엽등 곁의 일지', '거인의 숨은 어두운 곳부터 덮는다. 불을 꺼뜨리지 않은 집은 늦게 굳었다.'],
    charm: ['부적 곁의 일지', '혼자 버틴 사람부터 돌이 되었다. 함께 있던 사람들은 서로를 흔들어 깨웠다.'],
    glove: ['장갑 곁의 일지', '단단한 것은 단단한 것으로 깨지지 않았다. 오래 일한 손만 바위에 금을 냈다.'],
    ch2: ['마지막 장', '삶은 계란은 깨져도 흘러내리지 않는다. 추락한 헬기를 고치면 얼어붙은 역까지 갈 수 있다.'],
  };
  const sheltered = s => s.cabin.stage >= 2 || !!s.bunker.open;
  const relicNeed = s => new Set([...(s.surface?.caves || s.caves).map(c => c.relic), ...s.relics]).size;
  function chapterGoals(s) {
    if (s.chapter === 1) return [{ text: '거점을 만든다 (집 2단계 이상이나 벙커)', done: sheltered(s) }, { text: '폭풍의 밤에 폐허의 군주를 버텨 낸다', done: false }];
    if (s.chapter === 2) return [{ text: `던전 5층에서 유물을 모은다 (${s.relics.length}/${relicNeed(s)})`, done: false }];
    return [];
  }
  const journal = s => [NOTES.start, s.chapter > 1 && NOTES.ch1, ...s.relics.map(r => NOTES[r]), s.chapter > 2 && NOTES.ch2]
    .filter(Boolean).map(([title, text]) => ({ title, text }));
  function turnPage(s) { // 다음 장으로. 알림창은 저마다
    const { title, story } = CHAPTERS[s.chapter++];
    earnAll(s, 200);
    for (const id of bodies(s).map(q => q.id)) as(s, id, () => popup(s, { art: 'note', title, body: story }));
  }
  function plot(s) { // 장 목표를 살핀다
    if (s.chapter === 1 && !s.seen.g1 && sheltered(s)) {
      s.seen.g1 = 1;
      earnAll(s, 100);
      tell(s, '장 목표 달성: 거점. 다음 폭풍의 밤에 군주가 온다');
    }
    if (s.chapter === 2 && s.relics.length >= relicNeed(s)) turnPage(s);
  }
  function weathered(s) { // 폭풍의 밤을 넘겼다. 끝내지 않고 이어 간다
    const { boss } = s.trial;
    s.trial = null;
    s.won = true;
    emit(s, 'win');
    for (const id of bodies(s).map(q => q.id)) as(s, id, () => {
      const rating = s.inside === 'bunker' ? '폭풍 완벽 방어' : s.cabin.stage === 4 ? '강화 거점 생존' : '간신히 살아남다';
      popup(s, { art: 'house', title: `폭풍을 넘겼다 · ${rating}`, body: '이레 뒤에 또 온다. 그 사이에 거점을 키우자.' });
    });
    if (boss && s.chapter === 1) turnPage(s);
  }

  // 방어전: 다 물리치고 아침을 맞으면 저마다 보상, 연속으로 막을수록 좋은 상자
  function repelled(s) {
    if (!s.siege) return;
    const n = s.stats.streak = foesLeft(s) ? 0 : (s.stats.streak || 0) + 1;
    s.siege = 0;
    if (!n) return;
    const tier = n >= 4 ? 'gold' : n >= 2 ? 'iron' : 'wood';
    for (const id of bodies(s).map(q => q.id)) as(s, id, () => {
      const loot = chestLoot(s, tier);
      gain(s, loot, s.player, true);
      popup(s, { art: 'treasure', tier, loot, title: `방어 성공! 연속 ${n}밤`, body: `밤 습격을 모두 물리쳤다.\n획득: ${listText(loot)}` });
    });
  }

  function nightfall(s, c) {
    s.mobs = s.mobs.filter(m => !MOBS[m.type].wild); // 사냥감은 밤에 숨는다
    // 종류를 섞어 몰려오게 하되 군주는 맨 뒤에
    s.raid = Object.entries(raidPlan(s, c.day)).flatMap(([type, n]) => Array(n).fill(type))
      .map(t => [t === 'boss' ? 2 : rand(s), t]).sort((a, b) => a[0] - b[0]).map(e => e[1]);
    s.raidGap = (NIGHT * 0.55) / Math.max(1, s.raid.length);
    s.raidTimer = 5;
    s.siege = s.raid.length;
    if (c.storm) s.trial = { boss: s.raid.includes('boss') };
    emit(s, 'howl');
    toast(s, c.storm ? '한파 폭풍과 함께 대습격이 시작된다!' : c.rain ? '비 내리는 밤. 무언가 다가온다…' : '해가 졌다. 울타리를 점검하자');
  }

  function dawn(s, c) {
    repelled(s);
    s.mobs = s.mobs.filter(m => MOBS[m.type].wild);
    if (c.day === 2 && s.caves.length) { // 첫 아침에 동굴의 흔적을 알려 준다
      const home = outside(s), near = closest(s.caves.map(mouthAt), home, Infinity);
      toast(s, `${compass(home, near).replace(/쪽$/, '')}쪽 동굴에 던전 입구가 있다는 흔적을 발견했다`);
    }
    s.raid = [];
    s.arrows = [];
    for (const who of bodies(s).map(q => q.id)) as(s, who, () => { if (s.wear === 'coat' || s.wear === 'raincoat') wearDown(s, s.wear); });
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
      haul(s, { berry: 1, grape: 1, ember: 1, grass: 2 }, doorOut(s, 'cabin'));
      tell(s, '텃밭에서 열매와 풀을 거뒀다');
    }
    emit(s, 'dawn');
    if (s.trial) weathered(s);
  }

  function finish(s) { // 지고 끝나는 것만 남았다 (예전 저장의 승리 화면은 keepGoing 으로)
    if (s.over) return;
    s.over = { win: false, ending: '불씨가 꺼졌다', stage: s.known.cabin ? s.cabin.stage : 0, bunker: s.bunker.open, events: s.events, time: s.t, day: clock(s.t).day, kills: s.stats.kills, fish: s.stats.fish, comfort: comfort(s) };
    for (const q of bodies(s)) q.action = q.goal = q.fishing = null;
    for (const q of bodies(s)) q.popups = [];
    emit(s, 'lose');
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
    const spots = reachable(s, from).filter(k => !caveTile(s, k % MAP, (k / MAP) | 0, 1)).map(k => cell(k % MAP, (k / MAP) | 0))
      .filter(c => dist(c, from) > 130 && dist(c, from) < 300 && !s.water[tileKey(c)] && !s.grid.has(tileKey(c)));
    if (!spots.length) return;
    const c = spots[(rand(s) * spots.length) | 0];
    const late = clock(s.t).day >= 4, high = rand(s) < (late ? 0.45 : 0.6); // 넷째 날부터 황금 상자가 섞인다
    const tier = late ? (high ? 'gold' : 'iron') : (high ? 'iron' : 'wood');
    s.crate = { x: c.x, y: c.y, fall: DROP_FALL, tier };
    toast(s, tier === 'gold' ? '하늘에서 번쩍이는 상자가 떨어진다! 붉은 연기를 따라가자' : '하늘에서 보급이 떨어진다! 붉은 연기를 따라가자');
    emit(s, 'drop');
  }

  function openCrate(s) {
    const c = s.crate;
    if (!c || c.fall > 0) return;
    s.crate = null;
    const helpers = s.crew.filter(q => !q.down && !q.inside && dist(q.player, c) < 48).length, times = 1 + Math.min(2, helpers);
    const tier = CHESTS[c.tier] ? c.tier : 'iron', loot = chestLoot(s, tier); // 예전 저장에는 등급이 없다
    for (const k in loot) loot[k] *= times;
    s.stats.crates = (s.stats.crates || 0) + 1; // 이전 저장에는 없는 값
    emit(s, 'open', { x: c.x, y: c.y });
    gain(s, loot, s.player, true);
    const how = times > 1 ? `${helpers + 1}명이 함께 뚜껑을 열어 ${times}배를 건졌다.` : s.crew.length ? '낙하산에 실린 상자를 열었다.\n동료가 곁에 있었다면 두 배였다.' : '낙하산에 실린 상자를 열었다.';
    popup(s, { art: 'treasure', tier, loot, title: CHESTS[tier].name, body: `${how}\n획득: ${listText(loot)}` });
  }

  // ── 목표 안내 ─────────────────────────────────────────
  const GOALS = [
    ['나뭇가지와 조약돌을 주워 모으기', s => s.tools.axe || (s.inv.wood >= 3 && s.inv.stone >= 3)],
    ['제작(C)에서 돌도끼 만들기', s => s.tools.axe],
    ['돌곡괭이 만들기', s => s.tools.pick],
    ['모닥불 피우기 (건설 B)', s => s.builds.some(b => b.type === 'campfire')],
    ['물가에 간이 정수기 놓기 (건설 B)', s => s.won || s.builds.some(b => b.type === 'purifier' || b.type === 'well')],
    ['마음에 드는 터를 골라 집 짓기 (건설 B)', s => s.known.cabin],
    ['망치를 만들고 작업대 세우기 (건설 B)', s => s.tools.hammer && s.builds.some(b => b.type === 'bench')],
    ['가죽을 모아 작업대에서 천 가방 만들기', s => s.tools.bag],
    ['울타리를 6칸 둘러 밤 습격에 대비하기', s => s.stats.fences >= 6],
    ['다른 땅에 개척 깃발 꽂기 (건설 B)', s => s.builds.some(b => b.type === 'flag')],
    ['삽으로 땅을 다지고 판석 6칸 깔기 (건설 B)', s => s.paving.filter(v => v === PAVE.stone).length >= 6],
    ['작업대에서 낚싯대를 연구해 물고기 잡기', s => s.stats.fish > 0],
    ['화로를 짓고 철괴 만들기', s => s.stats.ingots > 0],
    ['철도끼를 만들어 고목 베기', s => s.stats.hardwood > 0],
    ['집 안과 마당을 꾸며 아늑함 8 이상 만들기', s => comfort(s) >= 8],
    ['삽을 만들고 벙커 파기 (건설 B)', s => s.bunker.open],
    ['7일째 밤의 폭풍과 대습격 버티기', s => s.won],
    ['던전 5층까지 내려가 보물 열기', s => s.relics.length > 0 || (!s.caves.length && !s.dive)],
    ['부품을 모아 전기톱 만들기', s => s.tools.saw],
    ['AI 채집 로봇을 놓아 자동으로 모으기', s => s.builds.some(b => b.type === 'robot')],
  ];
  const goalText = s => (GOALS[s.step] ? GOALS[s.step][0] : '자유롭게 짓고 살아남기');

  function burn(s, dt, c) {
    const before = clock(s.t - dt);
    if (!s.dive && c.night && !before.night && !lightOf(s)) toast(s, '어두워진다. 손 횃불을 만들어 T로 켜자');
    if (!s.light) return;
    if (!c.dark && before.dark > 0 && !s.inside && !s.dive) { s.light = 0; return toast(s, '날이 밝아 불을 껐다'); }
    if (s.tools.flash && s.power > 0) return spendPower(s, FLASH_DRAIN * dt);
    if (s.burn <= 0) {
      if (!(s.inv.htorch > 0)) { s.light = 0; return toast(s, '불이 꺼졌다. 손 횃불이 더 필요하다'); }
      s.inv.htorch--;
      s.burn = TORCH_TIME;
    }
    s.burn = Math.max(0, s.burn - dt * ((c.rain || c.storm) && !s.dive ? 1.6 : 1));
  }
  function toggleLight(s) {
    if (s.light) { s.light = 0; return; }
    if (!clock(s.t).dark && !s.inside && !s.dive) return deny(s, '아직 밝다. 해가 지면 켜자');
    if (!(s.tools.flash && s.power > 0) && !(s.burn > 0)) {
      if (!(s.inv.htorch > 0)) return deny(s, '손 횃불이 없다 (제작 C: 목재 1 · 풀 2)');
      s.inv.htorch--;
      s.burn = TORCH_TIME;
    }
    s.light = 1;
    emit(s, 'light', { x: s.player.x, y: s.player.y });
  }

  function tick(s, dt, move, c) { // 한 사람의 몫
    if (s.popups.length) { s.safe = Math.max(s.safe, 0.5); s.player.walk = 0; return; } // 함께할 때: 보상창을 보는 사람은 서 있고 맞지 않는다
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
    burn(s, dt, c);
    if (!s.inside) {
      reveal(s, s.player.x, s.player.y, vision(c, lightOf(s)));
    }
  }

  function rouse(s) { // 지금 사람이 거점에서 깨어난다. 든 재료의 절반은 쓰러진 자리에 남고 본인만 줍는다
    if (s.inside) leave(s);
    const lost = Object.fromEntries(Object.entries(s.inv).map(([k, n]) => [k, k === 'page' ? 0 : Math.floor(n / 2)]).filter(([, n]) => n > 0));
    if (Object.keys(lost).length) {
      for (const [k, n] of Object.entries(lost)) s.inv[k] -= n;
      s.drops.push({ x: Math.round(s.player.x), y: Math.round(s.player.y), items: lost, mine: s.tag || s.id });
    }
    mount(s, '');
    const fire = s.builds.find(b => b.type === 'campfire');
    const home = s.cabin.stage >= 2 ? doorOut(s, 'cabin') : s.bunker.open ? doorOut(s, 'bunker') : fire ? { x: itemPos(fire).x, y: itemPos(fire).y + 14 } : cell(MID, MID);
    Object.assign(s.player, home, { walk: 0 });
    Object.assign(s, { down: 0, hp: Math.round(maxHp(s) * 0.4), food: Math.max(s.food, 40), temp: Math.max(s.temp, 40), hydration: Math.max(s.hydration, 40),
      bleed: 0, web: 0, safe: 5, action: null, goal: null, fishing: null, dash: null });
    toast(s, '쓰러졌다가 거점에서 겨우 깨어났다. 떨어뜨린 재료는 그 자리에 있다');
  }
  function scatter(s) { // 모두 쓰러지면 습격은 흩어지고, 그 밤의 폭풍은 넘기지 못한 것
    s.raid = [];
    s.mobs = s.mobs.filter(m => !m.raid);
    s.arrows = [];
    s.siege = 0;
    s.stats.streak = 0;
    s.trial = null;
  }

  function collapse(s) { // 쓰러지면 거점에서 깬다. 어려움만 끝난다. 여럿이면 먼저 동료가 일으킬 수 있다
    const hard = s.diff === 2;
    if (!s.crew.length) {
      if (s.hp > 0) return;
      if (s.dive) return fainted(s);
      if (hard) return finish(s);
      scatter(s);
      return rouse(s);
    }
    for (const who of bodies(s).map(q => q.id)) as(s, who, () => {
      if (s.hp > 0 || s.down) return;
      Object.assign(s, { hp: 0, down: DOWN, action: null, goal: null, fishing: null, dash: null });
      s.player.walk = 0;
      emit(s, 'down', { x: s.player.x, y: s.player.y });
      emit(s, 'toast', { text: '쓰러졌다. 동료를 기다리자' });
      for (const q of s.crew) emit(s, 'toast', { text: `${nameOf(s)}${josa(nameOf(s))} 쓰러졌다! 곁에서 행동(E)으로 살리자`, who: q.id });
    });
    const all = bodies(s), gone = all.every(q => q.down); // 살릴 때를 놓친 사람, 또는 모두 쓰러짐
    if (!gone && !all.some(q => q.down < 0)) return;
    if (s.dive) return fainted(s);
    if (hard) return finish(s);
    const up = all.filter(q => gone || q.down < 0).map(q => q.id);
    if (gone) scatter(s);
    for (const who of up) as(s, who, () => rouse(s));
  }

  function update(s, dt, move = { x: 0, y: 0 }, more = []) { // more = 손님 걸음 (1명이면 하나, 여럿이면 번호순 목록)
    if (s.over || s.paused || (s.popups.length && !s.crew.length)) return; // 혼자일 때만 보상창이 게임을 멈춘다
    s.world = true;
    const deep = !!s.dive; // 던전 안에서는 바깥 시간이 멈춘다
    const was = clock(s.t);
    if (!deep) s.t += dt;
    const c = clock(s.t);
    if (c.night && !was.night) nightfall(s, c);
    if (!c.night && was.night) dawn(s, c);
    if (c.rain && !was.rain && !c.night) toast(s, '먹구름이 몰려온다. 곧 폭풍이다.');
    if (!c.night && !was.night && was.left > 30 && c.left <= 30) {
      toast(s, `곧 해가 진다. 오늘 밤: ${Object.entries(raidPlan(s, c.day)).map(([t, n]) => `${MOBS[t].name} ${n}`).join(' · ')}`);
    }
    if (!deep && !c.night && (s.wildT -= dt) <= 0) {
      s.wildT = WILD_EVERY;
      stock(s);
    }
    if (s.raid.length && (s.raidTimer -= dt) <= 0) {
      const type = s.raid.shift();
      if (!spawn(s, type)) s.raid.push(type);
      s.raidTimer = s.raidGap;
    }
    if (!deep && !c.night && !c.storm && c.day % 2 && c.day !== s.crateDay && s.t - (c.day - 1) * CYCLE >= DROP_AT) {
      s.crateDay = c.day;
      dropSupply(s);
    }
    if (s.crate && s.crate.fall > 0 && (s.crate.fall -= dt) <= 0) emit(s, 'thud', { x: s.crate.x, y: s.crate.y });
    const moves = [move, ...[].concat(more)];
    for (const who of bodies(s).map(q => q.id)) as(s, who, () => tick(s, dt, moves[who] || { x: 0, y: 0 }, c));
    if (!s.dive) for (const q of bodies(s)) { // 처음 밟는 땅
      const b = s.biome[tileKey(spot(q))];
      if (s.seen['l' + b]) continue;
      s.seen['l' + b] = 1;
      if (!BIOMES[b].warn) tell(s, `처음 밟는 땅: ${BIOMES[b].name}`); // 설원·화산은 제 알림이 있다
      earnAll(s, 20);
    }
    prowl(s, dt);
    volley(s, dt);
    deepCheck(s);
    if (!s.dive) { // 층을 막 내려갔거나 올라온 틱에도 지금 지도를 본다
      defenses(s, dt);
      regrow(s, dt);
      crunch(s);
      watchZones(s);
      visitors(s, dt);
      cultivate(s, dt);
      cure(s);
      charge(s, dt, c);
      robots(s, dt);
    }
    for (const b of s.builds) if (b.type === 'torch' || b.type === 'streetlamp' || BUILDS[b.type].gun) { const p = itemPos(b); if (!b.lit) { reveal(s, p.x, p.y, 56); b.lit = 1; } }
    if (s.ping && (s.ping.t -= dt) <= 0) s.ping = null;
    const met = done => done(s) || s.crew.some(q => done({ ...s, inv: q.inv, tools: q.tools }));
    while (GOALS[s.step] && met(GOALS[s.step][1])) {
      s.step++;
      emit(s, 'goal');
    }
    collapse(s);
    if (!s.over) plot(s);
    s.world = false;
  }

  // ── 조작 ──────────────────────────────────────────────
  // 두 사람의 조작은 모두 command() 로 들어온다. 친구가 보낸 값은 믿지 않는다.
  const at = (list, i) => (Number.isInteger(i) ? list[i] : null);
  const vec = m => ({ x: clamp(Number(m && m.x) || 0, -1, 1), y: clamp(Number(m && m.y) || 0, -1, 1) });
  const whole = v => (Number.isInteger(v) ? v : -1);

  // 누른 대상 앞에서 걸어갈 곳
  function walkTo(s, tg) {
    const cell = (tx, ty) => ({ x: tx * TILE + 8, y: ty * TILE + 8 });
    switch (tg.kind) {
      case 'enter': return doorOut(s, tg.where);
      case 'exit': return doorIn(s);
      case 'site': return { x: s[tg.where].x + s[tg.where].w / 2, y: s[tg.where].y + s[tg.where].h / 2 };
      case 'cast': case 'drink': case 'till': case 'dig': case 'fill': return cell(tg.tx, tg.ty);
      case 'tap': case 'hearth': return { x: fixtureX(s, tg.kind === 'hearth' ? 'hearth' : fixtures(s)[0]), y: 9 };
      case 'revive': return tg.at;
      case 'mouth': return mouthAt(s.caves.find(c => c.i === tg.i));
      case 'ruin': { const b = ruinRect(s.ruins[tg.i]); return { x: clamp(s.player.x, b.x, b.x + b.w), y: clamp(s.player.y, b.y, b.y + b.h) }; }
      case 'loot': return deepSpot(s, 'chest');
      case 'stair': return deepSpot(s, 'stair');
      case 'climb': return deepSpot(s, 'entry');
      default: return tg.ref.tx === undefined ? tg.ref : cell(tg.ref.tx, tg.ref.ty);
    }
  }

  // 누른 대상을 보낼 수 있는 값으로 바꾸고, 받은 쪽은 자기 세계에서 다시 찾는다
  function pack(s, tg) {
    if (!tg) return null;
    const { kind, where, ref, tx, ty } = tg;
    if (kind === 'node') return { kind, i: s.nodes.indexOf(ref) };
    if (kind === 'mob') return { kind, id: ref.id };
    if (kind === 'mouth' || kind === 'ruin') return { kind, i: tg.i };
    if (kind === 'bed' || kind === 'station' || kind === 'fuel' || kind === 'crop' || kind === 'well' || kind === 'purify' || kind === 'box' || kind === 'tent' || kind === 'sit' || kind === 'pick' || kind === 'water') return s.inside ? { kind, i: s[s.inside].items.indexOf(ref) } : { kind, tx: ref.tx, ty: ref.ty };
    return { kind, where, tx, ty };
  }
  function unpack(s, d) {
    if (!d || typeof d !== 'object') return null;
    const { kind, where, tx, ty } = d;
    if (kind === 'exit') return s.inside ? { kind } : null;
    if (kind === 'revive') return { kind };
    if (kind === 'tap' || kind === 'hearth') return s.inside ? { kind } : null;
    if (kind === 'bed' || kind === 'station' || kind === 'fuel' || kind === 'crop' || kind === 'well' || kind === 'purify' || kind === 'box' || kind === 'tent' || kind === 'sit' || kind === 'pick' || kind === 'water') {
      const ref = s.inside ? at(s[s.inside].items, d.i) : s.grid.get(key(whole(tx), whole(ty)));
      const fits = ref && (kind === 'bed' ? ref.type === 'bed' : kind === 'fuel' ? Object.hasOwn(FUEL, ref.type) : kind === 'crop' ? ref.stock > 0 : kind === 'well' ? ref.type === 'well' : kind === 'purify' ? ref.type === 'purifier' : kind === 'box' ? !!BUILDS[ref.type].hold : kind === 'tent' ? ref.type === 'tent' : kind === 'sit' ? ref.type === 'campchair' : kind === 'pick' ? ref.type === 'mushbed' : kind === 'water' ? ref.type === 'flowerbed' : true);
      return fits ? { kind, ref } : null;
    }
    if (s.inside) return null;
    if (kind === 'node' || kind === 'mob' || kind === 'crate') {
      const ref = kind === 'node' ? at(s.nodes, d.i) : kind === 'mob' ? s.mobs.find(m => m.id === d.id) : s.crate;
      return ref ? { kind, ref } : null;
    }
    if (kind === 'cat' || kind === 'trader') return s[kind] ? { kind, ref: s[kind] } : null;
    if (kind === 'enter' || kind === 'site') return where === 'cabin' || where === 'bunker' ? { kind, where } : null;
    if (kind === 'mouth') return { kind, i: d.i | 0 };
    if (kind === 'ruin') return Number.isInteger(d.i) && s.ruins[d.i] ? { kind, i: d.i } : null;
    if (kind === 'loot' || kind === 'stair' || kind === 'climb') return s.dive ? { kind } : null;
    return ['cast', 'drink', 'till', 'dig', 'fill'].includes(kind) && Number.isInteger(tx) && Number.isInteger(ty) && tx >= 0 && ty >= 0 && tx < MAP && ty < MAP ? { kind, tx, ty } : null;
  }

  const COMMANDS = {
    act: s => interact(s),
    raze: (s, i) => { const r = s.ruins[whole(i)]; return !!r && rectDist(s.player, ruinRect(r)) < 16 && interact(s, { kind: 'ruin', i: whole(i), raze: true }); },
    light: s => toggleLight(s),
    hold: s => { // 행동 버튼을 누르고 있을 때: 되풀이해도 되는 일만 (문을 들락거리지 않게)
      const tg = nearby(s);
      if (tg && ['node', 'mob', 'site', 'revive', 'crop', 'water', 'till', 'dig', 'fill'].includes(tg.kind)) interact(s, tg);
    },
    reel: s => interact(s, { kind: 'reel' }),
    goal: (s, x, y, desc) => {
      const target = unpack(s, desc);
      if ((desc && !target) || (target && target.ref && s.action && s.action.ref === target.ref)) return;
      s.action = null;
      s.goal = { x: clamp(Number(x) || 0, 0, SIZE), y: clamp(Number(y) || 0, 0, SIZE), target };
    },
    dodge: (s, move) => dodge(s, vec(move)),
    eat: (s, k) => eat(s, typeof k === 'string' ? k : ''),
    repair: (s, base) => repair(s, String(base)),
    craft: (s, id) => Object.hasOwn(RECIPES, id) && craft(s, id),
    research: (s, id) => (Object.hasOwn(RECIPES, id) || Object.hasOwn(BUILDS, id)) && research(s, id),
    place: (s, type, tx, ty, rot) => Object.hasOwn(BUILDS, type) && place(s, type, whole(tx), whole(ty), rot & 3),
    ammo: s => { // 다음 화살 종류 (가진 것 가운데)
      const i = ARROWS.indexOf(s.ammo), next = [1, 2, 3].map(n => ARROWS[(i + n) % 3]).find(k => s.inv[k] > 0);
      if (!next) return false;
      s.ammo = next;
      return true;
    },
    remove: (s, tx, ty) => removeAt(s, whole(tx), whole(ty)),
    turn: (s, tx, ty) => turnAt(s, whole(tx), whole(ty)),
    stash: (s, tx, ty, k, dir) => stash(s, whole(tx), whole(ty), String(k), dir > 0 ? 1 : -1),
    expand: s => expand(s),
    trade: (s, i) => trade(s, whole(i)),
    restyle: (s, what) => (what === 'floor' || what === 'wallc') && restyle(s, what),
    outfit: (s, i) => { if (outfitOk(i)) s.outfit = i; },
    equip: (s, kind) => { // '' = 자동. 든 것을 바꾸면 하던 일은 멈춘다
      if (kind !== '' && !(HAND.includes(kind) && s.tools[kind])) return false;
      s.held = kind;
      if (kind === 'shovel' && s.tools.shovel > 1) s.ride = ''; // 굴착기로 갈아탄다
      s.action = s.goal = s.fishing = null;
      return true;
    },
    deliver: s => deliver(s),
    respec: s => respec(s),
    perk: (s, id) => {
      if (!Object.hasOwn(TRAITS, id) || points(s) < 1 || rank(s, id) >= TRAITS[id].max) return false;
      s.grow.perk[id] = rank(s, id) + 1;
      emit(s, 'learn', { x: s.player.x, y: s.player.y });
      return true;
    },
    ride: (s, kind) => {
      if (kind !== '' && !(typeof kind === 'string' && Object.hasOwn(RIDES, kind) && s.tools[kind])) return false;
      if (kind && s.dive) { toast(s, '던전에서는 탈 수 없다'); return false; }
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
    emote: (s, k) => {
      if (!Object.hasOwn(EMOTES, k)) return false;
      emit(s, 'emote', { k, by: s.id, who: null, where: null });
      return true;
    },
    chat: (s, text) => { // 둘이 할 때의 한 줄 말. 보낸 글은 믿지 않고 다듬는다
      if (!s.crew.length || typeof text !== 'string') return false;
      const line = text.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, CHAT_MAX);
      if (line) emit(s, 'chat', { text: line, by: s.id, name: nameOf(s), who: null, where: null });
      return !!line;
    },
  };
  const WHILE_DOWN = ['ok', 'ping', 'outfit', 'wear', 'keep', 'chat', 'emote', 'pause', 'diff'], WHILE_PAUSED = ['pause', 'chat', 'emote', 'diff']; // diff: 설정 창은 멈춘 화면에 있다
  function command(s, who, name, ...args) {
    if (!Object.hasOwn(COMMANDS, name) || (s.paused && !WHILE_PAUSED.includes(name))) return false;
    return as(s, who, () => (s.down && !WHILE_DOWN.includes(name) ? false : COMMANDS[name](s, ...args)));
  }

  // ── 손님 화면 ─────────────────────────────────────────
  // 계산은 방장이 한다. 손님은 같은 seed 의 세계에 결과만 덮어쓰고, 제 걸음만 미리 그린다.
  // 가방(inv)은 본인에게만 따로 보낸다 (bag)
  const person = (s, q) => ({
    ...pick(q, OWN.filter(k => !PRIVATE.includes(k))), goal: null, // tools 는 동료를 그리는 데 쓴다
    // site: 손님의 그림 코드가 읽는다. 빠지면 그리다 멈춰 손님 화면이 빈다
    action: q.action && { kind: q.action.kind, tool: q.action.tool, left: q.action.left, total: q.action.total, tick: q.action.tick, tx: q.action.tx, ty: q.action.ty, node: q.action.ref ? s.nodes.indexOf(q.action.ref) : -1, site: q.action.site && { kind: q.action.site.kind, base: q.action.site.base } },
  });
  // MINE 은 본인에게만 따로 보낸다. 매번 바뀌는 me 에 넣으면 보상창이 계속 새로 뜬다
  const PRIVATE = ['inv', 'popups', 'used', 'tag'], // tag 는 그 사람의 가방 열쇠
     MINE = ['tools', 'used', 'popups', 'tank'];
  const SHARED = ['t', 'paused', 'learned', 'shots', 'crate', 'over', 'ping', 'step', 'stats', 'known', 'drops', 'arrows', 'power', 'sod', 'diff', 'delve', 'relics', 'cat', 'trader', 'looted', 'perks', 'razed', 'raid', 'chapter', 'errand'];
  // 캐다 만 자원 [번호, 캔 비율]
  const dugs = s => s.nodes.flatMap((n, i) => (n.dug && !n.gone ? [[i, Math.round(n.dug * 100) / 100]] : []));
  const snapshot = (s, id = 1) => ({ // id 번 손님에게 보낼 것
    ...pick(s, SHARED), ...pick(bodies(s).find(q => q.id === id) || s, MINE), dive: s.dive ? { i: s.dive.i, floor: s.dive.floor, open: s.dive.open, loot: s.dive.loot, comfort: s.dive.comfort } : null, me: person(s, bodies(s).find(q => q.id === id) || s), bag: (bodies(s).find(q => q.id === id) || s).inv, crew: bodies(s).filter(q => q.id !== id).map(q => person(s, q)),
    cabin: pick(s.cabin, HOME), bunker: pick(s.bunker, HOME),
    builds: s.builds.map(b => ({ type: b.type, tx: b.tx, ty: b.ty, hp: Math.ceil(b.hp), ...('fuel' in b ? { fuel: Math.ceil(b.fuel) } : {}), ...('stock' in b ? { stock: b.stock, half: b.half } : {}), ...(b.rot ? { rot: b.rot } : {}), ...('uses' in b ? { uses: b.uses } : {}), ...(b.wet ? { wet: Math.ceil(b.wet) } : {}), ...(b.store ? { store: b.store } : {}), ...(b.bot ? { bot: { x: Math.round(b.bot.x), y: Math.round(b.bot.y), state: b.bot.state } } : {}) })),
    mobs: s.mobs, extra: s.extra,
    gone: s.nodes.flatMap((n, i) => (n.gone ? [[i, Math.sign(n.gone)]] : [])),
    dug: dugs(s),
    explored: packBits(s.explored), soil: packBits(s.soil), filled: packBits(s.filled), paving: packPaving(s.paving),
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
    if (d.dive !== undefined) { // 층이 바뀌면 지도부터 바꿔 끼운다
      const tag = v => (v ? `${v.i}.${v.floor}` : ''), next = d.dive;
      if (tag(next) !== tag(s.dive)) {
        if (!next) climbOut(s);
        else if ((s.surface?.caves || s.caves).some(c => c.i === next.i)) loadFloor(s, next.i, clamp(next.floor | 0, 1, DEEPEST), false);
      }
      if (next && s.dive) Object.assign(s.dive, { open: !!next.open, loot: !!next.loot, comfort: Number(next.comfort) || 0 });
    }
    Object.assign(s, pick(d, SHARED), pick(d, MINE));
    for (const i of s.razed) flatten(s, i); // 방장이 해체한 건물
    if (d.bag) for (const k in s.inv) s.inv[k] = Number(d.bag[k]) || 0;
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
    if (d.paving) s.paving = unpackPaving(d.paving);
    if (d.mobs) {
      const old = new Map(s.mobs.map(m => [m.id, m]));
      s.mobs = d.mobs.filter(m => Object.hasOwn(MOBS, m.type)).map(m => {
        const o = old.get(m.id);
        return o ? Object.assign(o, m, { x: o.x, y: o.y, hx: m.x, hy: m.y }) : { ...m, hx: m.x, hy: m.y };
      });
    }
    if (d.me) overlay(s, s, d.me);
    if (d.crew) {
      const old = new Map(s.crew.map(q => [q.id, q]));
      s.crew = d.crew.map(p => { const q = old.get(p.id) || { player: {} }; overlay(s, q, p); return q; });
    }
    // 다음 소식이 올 때쯤(조금 넉넉히) 닿는 빠르기를 정한다
    s.gap = Math.min(0.25, Math.max(1 / 30, s.gap ? s.gap * 0.8 + (s.since || 1 / 15) * 0.2 : 1 / 15));
    s.since = 0;
    const aim = o => { o.vx = (o.hx - o.x) / (s.gap * 1.15); o.vy = (o.hy - o.y) / (s.gap * 1.15); };
    if (d.mobs) s.mobs.forEach(aim);
    if (d.crew) for (const q of s.crew) aim(q.player);
  }
  // 받은 자리까지 같은 빠르기로 간다. 다가갈수록 느려지면 받을 때마다 확 갔다 서서 끊겨 보인다
  const glideTo = (o, dt) => {
    const far = Math.hypot(o.hx - o.x, o.hy - o.y), step = Math.hypot(o.vx || 0, o.vy || 0) * dt;
    const k = step && step < far ? step / far : 1;
    o.x += (o.hx - o.x) * k;
    o.y += (o.hy - o.y) * k;
  };
  function follow(s, dt, move) { // 매 프레임: 받은 위치로 부드럽게, 내 걸음은 바로
    const k = Math.min(1, dt * 14), p = s.player;
    const ease = o => { o.x += (o.hx - o.x) * k; o.y += (o.hy - o.y) * k; };
    s.since = (s.since || 0) + dt;
    for (const m of s.mobs) glideTo(m, dt);
    for (const a of s.arrows) { a.x += a.vx * dt; a.y += a.vy * dt; } // 다음 소식이 올 때까지 날아간다
    if (!s.paused) for (const q of bodies(s)) if (q.action?.left > 0) q.action.left -= dt; // 일하는 동작도 끊기지 않게
    for (const q of s.crew) { glideTo(q.player, dt); q.player.walk = q.player.hw; q.face = q.player.hf; }
    if (p.hx === undefined) return;
    const moving = !s.down && !s.over && !s.paused && !s.popups.length && (move.x || move.y || s.dash);
    if (moving) {
      const { x, y } = s.dash || move;
      const step = (pace(s, s.dash ? dashSpeed(s) : 64) * (s.dash ? 1 : boost(s)) * dt) / Math.max(1, Math.hypot(x, y));
      const ox = p.x, oy = p.y;
      glide(s, x * step, y * step);
      s.face = facing(x, y);
      p.walk = Math.hypot(p.x - ox, p.y - oy) > 4 * dt ? p.walk + dt : 0;
      s.still = 0;
      if (Math.hypot(p.hx - p.x, p.hy - p.y) > 40 + (step / dt) * 0.5) ease(p); // 크게 어긋나면 당긴다 (빠를수록 늦게 온 소식과 더 벌어지는 게 정상)
    } else if ((s.still = (s.still || 0) + dt) > 0.25) { // 멈춘 직후엔 방장이 뒤따라올 시간을 준다
      ease(p);
      p.walk = p.hw;
      s.face = p.hf;
    } else p.walk = 0;
  }

  // ── 저장 ──────────────────────────────────────────────
  const SAVED = ['rs', 't', 'hp', 'food', 'temp', 'hydration', 'bleed', 'inv', 'tools', 'learned', 'player', 'face', 'inside', 'out', 'extra', 'builds', 'known',
    'mobs', 'raid', 'raidGap', 'raidTimer', 'siege', 'mobId', 'bag', 'events', 'stats', 'step', 'won', 'outfit', 'held', 'wear', 'crate', 'crateDay', 'web', 'used', 'drops', 'curing', 'power', 'tank', 'ride', 'sod', 'diff', 'delve', 'relics', 'light', 'burn', 'job', 'ammo', 'cat', 'trader', 'catDay', 'traderDay', 'looted', 'perks', 'razed', 'bags', 'kits', 'grow', 'seen', 'chapter', 'trial', 'errand', 'errandNo'];
  const HOME = ['x', 'y', 'stage', 'hp', 'level', 'items', 'floor', 'wallc', 'open', 'step', 'base'];
  const pick = (o, names) => Object.fromEntries(names.filter(k => k in o).map(k => [k, o[k]]));

  function save(s) {
    if (s.dive) { // 던전 안에서 저장하면 바깥 지도를 담고, 사람은 동굴 앞에 둔다
      const door = mouthAt(s.surface.caves.find(c => c.i === s.dive.i));
      const at = { x: door.x, y: door.y + 20 }, drops = [...s.surface.drops, ...s.drops.map(d => ({ ...d, ...at }))];
      return save({ ...s, ...s.surface, drops, dive: null, surface: null, player: { ...s.player, ...at } });
    }
    return JSON.stringify({
      v: 4, stocked: 1, seed: s.seed, map: s.map, ...pick(s, SAVED), ...(s.down ? { hp: 1 } : {}), cabin: pick(s.cabin, HOME), bunker: pick(s.bunker, HOME),
      gone: s.nodes.flatMap((n, i) => (n.gone ? [[i, Math.round(n.gone) || Math.sign(n.gone)]] : [])),
      dug: dugs(s),
      explored: packBits(s.explored), soil: packBits(s.soil), filled: packBits(s.filled), paving: packPaving(s.paving),
    });
  }

  function load(text) {
    let d;
    try { d = JSON.parse(text); } catch { return null; }
    if (!d || d.v !== 4) return null; // 3 이전은 작은 지도라 이어 갈 수 없다
    const s = create(d.seed, d.map === 2 ? 2 : 1, true);
    const blank = s.inv, none = s.tools, fresh = s.used;
    Object.assign(s, pick(d, SAVED));
    s.inv = { ...blank, ...s.inv }; // 예전 저장에 없는 물건·도구는 0
    s.tools = { ...none, ...s.tools };
    s.used = { ...fresh, ...s.used };
    if (!d.kits) for (const tag in s.bags) s.kits[tag] = { tools: { ...s.tools }, used: { ...s.used } }; // 도구를 함께 쓰던 때의 저장
    if (!Array.isArray(s.drops)) s.drops = [];
    // 성장이 없던 때의 저장: 그동안 만든 수와 처치 수만큼 경험치를 준다
    const past = d.grow ? null : ((s.stats.crafted || 0) + (s.stats.kills || 0)) * 5;
    s.grow = d.grow ? cleanGrow(d.grow) : { xp: past, perk: {} };
    for (const kit of Object.values(s.kits)) kit.grow = kit.grow ? cleanGrow(kit.grow) : { xp: past || 0, perk: {} };
    if (!s.seen || typeof s.seen !== 'object') s.seen = {};
    s.chapter = clamp(Math.floor(Number(d.chapter) || 1), 1, CHAPTERS.length);
    s.trial = d.trial ? { boss: !!d.trial.boss } : null;
    s.errand = Number.isInteger(d.errand) && ERRANDS[d.errand] ? d.errand : null;
    s.errandNo = Math.max(0, Math.floor(Number(d.errandNo) || 0));
    Object.assign(s.cabin, d.cabin);
    Object.assign(s.bunker, d.bunker);
    if (d.cabin && d.cabin.x === undefined) { // 터를 고를 수 없던 때의 저장: 지은 것은 원래 자리에, 안 지은 것은 내가 고른다
      for (const [where, built] of [['cabin', s.cabin.stage > 1], ['bunker', !!s.bunker.open]]) {
        if (built) Object.assign(s[where], s.lot[where]);
        s.known[where] = built;
      }
    }
    const first = s.nodes.length - s.sown; // 더 흩은 자원이 시작되는 번호
    if (!d.stocked) { // 늘리기 전의 저장: 그 뒤에 심거나 돋은 것의 번호는 늘린 수만큼 뒤로 간다
      const move = ([i, v]) => [i < first ? i : i + s.sown, v];
      d.gone = d.gone.map(move);
      d.dug = (d.dug || []).map(move);
    }
    for (const e of s.extra) addNode(s, e.type, e.tx, e.ty);
    for (const [i, gone] of d.gone) if (s.nodes[i]) s.nodes[i].gone = gone;
    // shortcut: 예전 저장에서 지어 둔 것과 겹치는 동굴은 그 판에서 뺀다. 손님 화면에는 벽이 남는다 (터 배치가 겹치는 드문 경우)
    const built = [...s.builds.map(b => [b.tx, b.ty]), ...[s.cabin, s.bunker].filter(h => h.x > 0).map(h => [(h.x / TILE) | 0, (h.y / TILE) | 0])];
    s.caves = s.caves.filter(c => !built.some(([tx, ty]) => caveTile({ caves: [c] }, tx, ty, 2)));
    carve(s);
    s.mobs = s.mobs.filter(m => m.lair === undefined); // 예전 저장의 굴 지킴이는 버린다 (이제 던전 안에 있다)
    const stuck = s.wall[key((s.player.x / TILE) | 0, (s.player.y / TILE) | 0)] && caveAt(s, s.player);
    if (stuck) Object.assign(s.player, mouthAt(stuck)); // 예전 모양의 굴에서 저장한 경우
    s.cat = spotted(s.cat) && spotted(s.cat.to) ? s.cat : null;
    s.trader = spotted(s.trader) && Array.isArray(s.trader.offers) && Array.isArray(s.trader.left) ? s.trader : null;
    s.catDay = Number(s.catDay) || 0;
    s.traderDay = Number(s.traderDay) || 0;
    if (!Array.isArray(s.relics)) s.relics = [];
    s.relics = s.relics.filter(r => Object.hasOwn(RELICS, r));
    if (!s.delve || typeof s.delve !== 'object') s.delve = {};
    for (const d of Object.values(s.delve)) d.floor |= 0; // 예전 저장의 동굴 기록
    for (const [i, v] of d.dug || []) if (s.nodes[i]) s.nodes[i].dug = v;
    s.explored = unpackBits(d.explored);
    if (d.soil) s.soil = unpackBits(d.soil);
    if (d.filled) { s.filled = unpackBits(d.filled); drain(s); }
    if (d.paving) s.paving = unpackPaving(d.paving);
    if (!d.curing) s.filled.forEach((v, k) => { if (v && !s.soil[k]) s.curing.push({ k, at: s.t + CURE }); }); // 예전에 메운 칸도 비옥해진다
    if (!d.sod) s.soil.forEach((v, k) => { if (v) s.sod[k] = s.t; }); // 예전에 간 땅도 이제부터 잔디가 자란다
    for (const b of s.builds.filter(b => BUILDS[b.type].pave)) { s.paving[key(b.tx, b.ty)] = BUILDS[b.type].pave; s.grid.delete(key(b.tx, b.ty)); } // 예전 '길'은 건축물이었다
    s.builds = s.builds.filter(b => !BUILDS[b.type].pave);
    s.grid = new Map(s.builds.map(b => [key(b.tx, b.ty), b]));
    if (!Array.isArray(s.looted)) s.looted = [];
    if (!Array.isArray(s.razed)) s.razed = [];
    if (!s.perks || typeof s.perks !== 'object') s.perks = {};
    // 예전 저장에서 짓거나 일군 자리에 걸치는 폐허는 빼고 해체한 곳으로 남긴다. 폐허가 있던 때의 저장(looted)은 바로 그 칸만 본다
    if (!Array.isArray(d.razed)) {
      const used = new Set(built.map(([tx, ty]) => key(tx, ty))), edge = Array.isArray(d.looted) ? 0 : 3;
      s.ruins.forEach((r, i) => {
        const n = RUINS[r.kind].size;
        for (let y = r.ty - edge; y < r.ty + n + Math.min(1, edge); y++) for (let x = r.tx - edge; x < r.tx + n + Math.min(1, edge); x++) {
          const k = key(x, y);
          if ((used.has(k) || s.soil[k] || s.paving[k] || s.filled[k]) && !s.razed.includes(i)) s.razed.push(i);
        }
      });
    }
    for (const i of s.razed) if (s.ruins[i]) s.ruins[i].off = true;
    if (!d.stocked) { // 새로 흩은 것이 지은 곳·일군 땅·서 있는 자리를 덮지 않게 치운다
      const near = new Set(), here = outside(s);
      const mine = [...built, [(here.x / TILE) | 0, (here.y / TILE) | 0]];
      for (let k = 0; k < MAP * MAP; k++) if (s.soil[k] || s.paving[k] || s.filled[k]) mine.push([k % MAP, (k / MAP) | 0]);
      for (const [x, y] of mine) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) near.add(key(x + dx, y + dy));
      for (const e of s.extra) near.add(key(e.tx, e.ty));
      for (const n of s.nodes.slice(first, first + s.sown)) if (near.has(tileKey(n))) n.gone = -1;
    }
    raze(s, s.nodes.length - s.extra.length);
    const inside = s.ruins.find(r => !r.off && rectDist(s.player, ruinRect(r)) === 0);
    if (inside) Object.assign(s.player, cell(inside.tx + 1, inside.ty + RUINS[inside.kind].size));
    return s;
  }

  return {
    CHESTS, RUINS, ruinJob, chestLoot, TILE, MAP, SIZE, DAY, CYCLE, STORM_AT, END, WATER, FORD, DODGE, DROP_FALL, CHAT_MAX,
    ITEMS, DESC, EMOTES, CAVE, CAVE_PLAN, RELICS, caveAt, inCave, mouthAt, turned, planFloor, deepSpot, DEEP, DEEPEST, DEEP_AT, MEALS, BERRIES, berryOf, owns, SALVAGE, POWERED, POWER_MAX, RIDES, CAN, fueled, digger, chestAt, powered, boost, TOOLS, RECIPES, BUILDS, NODES, MOBS, STAGE_NAME, HOUSE_HP, BIOMES, owned, land, HAND, arrange, swapTool, stepsTo, CLOTHES, cap, weapon, groundCheck, LIFE, broken, level, usable, condition, mendCost, mendState, mendPlan, SOD, sodStage, hostile,
    forecast: s => raidPlan(s, clock(s.t).day), foesLeft, LEVELS,
    clock, vision, lightOf, buildCost, cheat, create, update, interact, repair, repairSite, craft, research, recipeState, craftDone, craftOrder, isKnown, eat, nearby,
    place, placeCheck, removeAt, turnable, expand, expandCost, PAVE, bloomed, damageBuild, ZONES, zoneStatus, craftCost, OFFERS, TRADER_COZY, restyle, roomSize, doorIn, doorOut, canEnter, enter, leave, fixtures, fixtureX, walkTo,
    comfort, maxHp, LOT, attackPower, goalText, keepGoing, save, load, has, costText, rectDist, dodge,
    join, part, command, pack, snapshot, apply, follow, JOBS, MELEE, ARROWS, nameOf, aimed,
    levelOf, points, TRAITS, BRANCHES, JOB_TRAITS, CHAPTERS, chapterGoals, journal, ERRANDS, RESPEC, callTrader,
  };
})();
if (typeof module !== 'undefined') module.exports = RE;

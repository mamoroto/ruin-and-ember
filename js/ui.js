'use strict';
// DOM 화면: HUD, 제작창, 건설 막대, 가방, 알림 카드, 확인창, 끝 화면
const UI = (() => {
  const $ = id => document.getElementById(id);
  const mode = { build: false, type: 'campfire', remove: false, rot: 0 };
  const TABS = {
    tool: Object.keys(RE.RECIPES).filter(id => RE.RECIPES[id].cat === 'tool'),
    item: Object.keys(RE.RECIPES).filter(id => !['tool', 'wear', 'part', 'ride'].includes(RE.RECIPES[id].cat)),
    wear: Object.keys(RE.RECIPES).filter(id => RE.RECIPES[id].cat === 'wear'),
    part: Object.keys(RE.RECIPES).filter(id => RE.RECIPES[id].cat === 'part'),
    ride: Object.keys(RE.RECIPES).filter(id => RE.RECIPES[id].cat === 'ride'),
    build: Object.keys(RE.BUILDS).filter(id => RE.BUILDS[id].study),
  };
  const BASIC = ['wood', 'stone', 'grass', 'iron', 'berry', 'fish'];
  const EXTRA = ['grape', 'ember', 'hide', 'hardwood', 'rope', 'ingot', 'steel', 'gas', 'meat', 'mushroom', 'dirt', 'page', 'arrow', 'farrow', 'parrow', 'bullet'];
  // 가진 수/한도. 설계도 조각은 한도가 없다
  const amount = (s, k) => (k === 'page' ? `<b>${s.inv[k]}</b>` : `<b>${s.inv[k]}<i>/${RE.cap(s)}</i></b>`);
  const slot = (s, k) => `${s.inv[k] ? '' : ' none'}${k !== 'page' && s.inv[k] >= RE.cap(s) ? ' full' : ''}`;
  let state = () => null, actions = {}, panel = null, tab = 'tool', shownCard = null, onYes = null, lastRide = '', lastHeld = '';
  // V·탈것 버튼으로 탈 것: 마지막에 탔던 것, 없으면 가장 좋은 것
  const rideKind = s => { const mine = Object.keys(RE.RIDES).filter(k => s.tools[k]); return mine.includes(lastRide) ? lastRide : mine[mine.length - 1] || ''; };
  // 단축칸 순서: 끌어서 바꾼 차례를 이 기기에 기억한다 (저장 파일·협동과는 따로)
  const BELT_KEY = 'shell-of-a-life-belt';
  let beltKeys = null, dragKey = '';
  const beltOrder = () => {
    if (beltKeys) return beltKeys;
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(BELT_KEY)); } catch { /* 저장을 못 쓰거나 값이 깨졌으면 원래 차례 */ }
    return (beltKeys = RE.arrange(saved));
  };
  const reorder = (from, to) => {
    beltKeys = RE.swapTool(beltOrder(), from, to);
    try { localStorage.setItem(BELT_KEY, JSON.stringify(beltKeys)); } catch { /* 이번 판에서만 유지 */ }
  };
  // 배터리를 쓰거나 채우는 것이 하나라도 있으면 눈금을 보여 준다
  const electric = s => s.power > 0 || ['saw', 'drill'].some(k => s.tools[k]) || s.builds.some(b => ['solar', 'generator', 'robot'].includes(b.type));

  const urls = new Map();
  const url = img => urls.get(img) || urls.set(img, img.toDataURL()).get(img);
  const bg = img => `background-image:url(${url(img)})`;
  const icon = (img, cls = 'ico') => `<span class="${cls}" style="${bg(img)}" aria-hidden="true"></span>`;
  const put = (el, v) => { const text = I18n.tr(v); if (el.textContent !== text) el.textContent = text; }; // 옮긴 뒤에 견준다. 아니면 영문판에서 매번 다시 쓴다
  const drawn = new WeakMap(); // 같은 내용이면 다시 그리지 않는다 (버튼 클릭이 씹히지 않게)
  const html = (el, v) => { if (drawn.get(el) !== v) { drawn.set(el, v); el.innerHTML = v; } };
  const levelChips = s => RE.LEVELS.map((l, i) => `<button type="button" class="chip" data-level="${i}" aria-pressed="${s.diff === i}">${l.name}</button>`).join('');
  const BGM = ['배경음악 · 켜짐', '배경음악 · 꺼짐'], FX = ['효과음 · 켜짐', '효과음 · 꺼짐'];
  const soundChips = (id, label, on) => { put($(id), label[on ? 0 : 1]); $(id).setAttribute('aria-pressed', on); };
  const mmss = t => { const n = Math.max(0, Math.ceil(t)); return `${(n / 60) | 0}:${String(n % 60).padStart(2, '0')}`; };
  // 옆으로 넘치는 목록: 휠과 왼쪽 버튼 끌기로 넘긴다 (손가락은 브라우저가 알아서 넘긴다)
  function sideScroll(el) {
    let from = null, dragged = false;
    el.addEventListener('wheel', e => {
      if (e.ctrlKey) return; // 브라우저 확대는 그대로 둔다
      e.preventDefault();
      el.scrollLeft += (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode ? 30 : 1);
    }, { passive: false });
    el.addEventListener('pointerdown', e => {
      dragged = false;
      if (e.pointerType !== 'mouse' || e.button !== 0 || (e.target === el && e.offsetY >= el.clientHeight)) return; // 스크롤바는 원래대로
      if (e.target.closest('[draggable="true"]')) return; // 끌어 옮기는 칸은 넘기지 않는다
      from = { x: e.clientX, left: el.scrollLeft };
    });
    addEventListener('pointermove', e => {
      if (!from) return;
      const dx = e.clientX - from.x;
      if (Math.abs(dx) > 5) dragged = true; // 살짝 떨린 것은 누른 것으로 본다
      if (dragged) el.scrollLeft = from.left - dx;
    });
    for (const type of ['pointerup', 'pointercancel', 'blur']) addEventListener(type, () => { from = null; });
    // 끌고 놓은 것은 고른 것이 아니다 (단축키가 보내는 click 은 detail 이 0)
    el.addEventListener('click', e => { if (dragged && e.detail) { e.stopPropagation(); dragged = false; } }, true);
  }

  const costs = (s, cost) => Object.entries(cost)
    .map(([k, n]) => `<span class="cost${RE.owns(s, k) < n ? ' lack' : ''}">${icon(ART[k], 'mini')}${k === 'berry' ? '열매' : RE.ITEMS[k]} ${RE.owns(s, k)}/${n}</span>`).join('');
  const lack = (s, k, n) => (RE.owns(s, k) < n ? ' class="lack"' : ''); // 모자란 재료는 빨간 글씨
  const short = (s, cost) => Object.entries(cost).map(([k, n]) => `<span${lack(s, k, n)}>${icon(ART[k], 'mini')}${n}</span>`).join('');
  const needs = (s, cost) => Object.entries(cost).map(([k, n]) => `<span${lack(s, k, n)}>${k === 'berry' ? '열매' : RE.ITEMS[k]} ${n}</span>`).join(' · ');

  const percent = (s, k) => Math.ceil(RE.condition(s, k) * 100); // 0 = 다 닳음
  const state4 = (s, k) => (percent(s, k) === 100 ? '' : ` <i class="pct">${percent(s, k) ? `${percent(s, k)}%` : '다 닳음'}</i>`);

  // ── 설명 풍선 ──
  const tip = (k, name, sub = '') => `data-tip="${name}" data-desc="${RE.DESC[k] || RE.BUILDS[k]?.hint || ''}" data-sub="${sub}"`;
  let tipFrom = null, tipAt = [0, 0];
  function showTip(el) {
    tipFrom = el;
    const box = $('tip');
    box.hidden = !el;
    if (!el) return;
    const { tip: name, desc, sub } = el.dataset;
    html(box, `<b>${name}</b><p>${desc}</p>${sub ? `<small>${sub}</small>` : ''}`);
    const r = el.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight;
    box.style.left = `${Math.max(6, Math.min(innerWidth - w - 6, r.left + r.width / 2 - w / 2))}px`;
    box.style.top = `${r.top - h - 8 >= 6 ? r.top - h - 8 : Math.min(innerHeight - h - 6, r.bottom + 8)}px`;
  }
  // 목록이 다시 그려지거나 창이 닫히면 마우스 밑에 있는 것으로 다시 잡는다
  function keepTip() {
    if (!tipFrom || (tipFrom.isConnected && tipFrom.getClientRects().length)) return;
    showTip(document.elementFromPoint(...tipAt)?.closest('[data-tip]') || null);
  }
  function watchTips() {
    const at = e => {
      tipAt = [e.clientX, e.clientY];
      const el = e.target.closest?.('[data-tip]');
      // 손가락: 누르면 일하는 버튼과, 설명이 이미 적힌 제작 줄에는 띄우지 않는다
      showTip(el && !(e.pointerType === 'touch' && el.matches('button, li')) ? el : null);
    };
    addEventListener('pointerover', at);
    addEventListener('pointerdown', at);
    addEventListener('focusin', e => { if (e.target.matches?.('[data-tip]:focus-visible')) showTip(e.target); });
    addEventListener('scroll', () => showTip(null), true);
  }

  // ── 미니맵: 화면과 같은 마름모꼴, 가 본 곳만 ──
  const LAND = ['#5d8f3e', '#356b34', '#8b8b93', '#5e7046', '#c8b075', '#9c8a66', '#e6edf2', '#66788c', '#8a3b2e']; // RE 의 지형 순서
  const mapTiles = document.createElement('canvas');
  const MAP_R = 32; // 내 둘레 몇 칸까지 보이는지
  let mapAt = 0, mapShown = true;
  try { mapShown = localStorage.getItem('shell-of-a-life-minimap') !== '0'; } catch { /* 처음 값 */ }
  function toggleMap() {
    mapShown = !mapShown;
    mapAt = 0;
    $('mapBtn').setAttribute('aria-pressed', mapShown);
    try { localStorage.setItem('shell-of-a-life-minimap', mapShown ? '1' : '0'); } catch { /* 이번만 */ }
  }
  function minimap(s) {
    const box = $('minimap');
    box.hidden = !mapShown || !!s.dive || !!s.inside;
    if (box.hidden || performance.now() - mapAt < 250) return;
    mapAt = performance.now();
    const { MAP, TILE } = RE, g = mapTiles.getContext('2d'), tile = p => [(p.x / TILE) | 0, (p.y / TILE) | 0];
    const [px, py] = tile(s.player), ox = px - MAP_R, oy = py - MAP_R, n = MAP_R * 2; // 내 둘레만 크게
    if (mapTiles.width !== n) mapTiles.width = mapTiles.height = n;
    g.clearRect(0, 0, n, n); // 안 가 본 곳은 비워 둔다: 틀의 유리가 비친다
    for (let ty = Math.max(0, oy); ty < Math.min(MAP, oy + n); ty++) {
      for (let tx = Math.max(0, ox); tx < Math.min(MAP, ox + n); tx++) {
        const k = ty * MAP + tx;
        if (!s.explored[k]) continue;
        g.fillStyle = s.water[k] ? '#3b74b8' : LAND[s.biome[k]];
        g.fillRect(tx - ox, ty - oy, 1, 1);
      }
    }
    const dot = (tx, ty, color, r = 1) => { if (s.explored[ty * MAP + tx]) { g.fillStyle = color; g.fillRect(tx - ox - r, ty - oy - r, r * 2 + 1, r * 2 + 1); } };
    for (const r of s.ruins) if (!r.off) dot(r.tx + 1, r.ty + 1, '#d9d4c7');
    for (const b of s.builds) dot(b.tx, b.ty, '#e8a64c', 0);
    for (const m of s.mobs) if (!RE.MOBS[m.type].wild) dot(...tile(m), '#ff4d4d');
    if (s.crate) dot(...tile(s.crate), '#ff9a3c', 2);
    for (const k of ['cabin', 'bunker']) { // 집·벙커는 멀면 가장자리에 붙여 방향을 알려 준다
      if (!s.known[k]) continue;
      const near = (v, o) => Math.min(o + n - 3, Math.max(o + 2, v));
      g.fillStyle = '#ffd76a';
      g.fillRect(near(s[k].tx + 1, ox) - ox - 2, near(s[k].ty + 1, oy) - oy - 2, 4, 4);
    }
    for (const q of s.crew) dot(...tile(q.inside ? q.out : q.player), '#6fe0ff');
    dot(px, py, '#ffffff');
    const view = $('mapView'), c = view.getContext('2d'), z = view.width / (2 * n);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, view.width, view.height);
    c.imageSmoothingEnabled = false;
    c.setTransform(z, z / 2, -z, z / 2, view.width / 2, 0);
    c.drawImage(mapTiles, 0, 0);
  }

  // ── HUD ──
  function hud(s, c) {
    minimap(s);
    $('bar-power').hidden = !electric(s);
    if (s.ride) lastRide = s.ride;
    for (const [name, max] of [['hp', RE.maxHp(s)], ['food', 100], ['hydration', 100], ['temp', 100], ['power', RE.POWER_MAX]]) {
      const el = $(`bar-${name}`), v = Math.ceil(s[name]);
      el.style.setProperty('--v', `${(100 * s[name]) / max}%`);
      put(el.querySelector('b'), v);
      el.setAttribute('aria-valuenow', v);
      el.setAttribute('aria-valuemax', max);
      el.classList.toggle('low', v <= 25);
    }
    const v = s.dive; // 던전에서는 층과 남은 괴물을 보여 준다
    put($('dday'), v ? `던전 ${v.floor}층` : `${c.day}일째`);
    put($('phase'), v ? (!v.open ? `남은 괴물 ${s.mobs.length}` : v.floor < RE.DEEPEST ? '계단 열림' : '정복') : `${c.storm ? '폭풍' : c.night ? '밤' : '낮'} ${mmss(c.left)}`);
    put($('storm'), v ? '바깥 시간 멈춤' : c.storm ? '버텨라!' : c.toStorm > RE.CYCLE ? `폭풍까지 ${Math.floor(c.toStorm / RE.CYCLE)}일` : `폭풍까지 ${mmss(c.toStorm)}`);
    const sky = c.night ? 'moon' : 'sun';
    if ($('sky').dataset.now !== sky) {
      $('sky').dataset.now = sky;
      $('sky').style.backgroundImage = `url(${url(ART[sky])})`;
      $('sky').setAttribute('aria-label', c.night ? '밤' : '낮');
    }
    put($('goalText'), RE.goalText(s));
    const lv = RE.levelOf(s).level, pts = RE.points(s);
    put($('growBtn'), pts > 0 ? `Lv ${lv} +${pts}` : `Lv ${lv}`);
    $('growBtn').classList.toggle('has', pts > 0);
    const foes = c.night || s.over || v ? '' : Object.entries(RE.forecast(s)).map(([t, n]) => `${RE.MOBS[t].name} ${n}`).join(' · ');
    const left = c.night && !s.over && !v ? RE.foesLeft(s) : 0; // 밤에는 남은 습격 수
    $('raid').hidden = !foes && !left;
    put($('raid').querySelector('b'), left ? '남은 몬스터' : '오늘 밤');
    put($('raidText'), left ? `${left}마리` : foes);
    const here = RE.land(s);
    put($('land'), s.inside || v ? '' : `${here.name}${here.hazard ? ` · ${here.hazard}` : ''} · ${here.owned ? '개척함' : '미개척'}`);
    document.body.classList.toggle('paused', !!s.paused);
    if ($('pause').hidden === !!s.paused) { // 멈추거나 풀리는 순간
      $('pause').hidden = !s.paused;
      if (s.paused) { close(); $('resumeBtn').focus(); } else $('resumeBtn').blur();
    }
    if (s.paused) { // 멈춘 화면이 곧 설정 창이다
      put($('pauseText'), s.crew.length ? '모두 멈췄습니다.\n누구든 다시 시작할 수 있습니다.' : '시간이 멈췄습니다.');
      soundChips('pauseMusic', BGM, SFX.musicOn);
      soundChips('pauseSound', FX, SFX.soundOn);
      html($('pauseLevel'), levelChips(s));
      $('pauseSaves').hidden = !!s.me; // 저장은 방장·혼자만
    }
    $('pauseBtn').hidden = $('mendBtn').hidden = !!s.over;
    $('mendBtn').disabled = !RE.mendPlan(s).count;
    partner(s);
    keepTip();
    if (!s.crew.length && !$('chatForm').hidden) chatOpen(false);

    // 도구 칸: 누르면 손에 들고, 다시 누르면 자동. 번호는 단축칸 순서를 따르고, 끌어서 바꾼다
    const ride = rideKind(s), rideName = ride && RE.TOOLS[ride][1];
    html($('belt'), beltOrder().map((k, i) => {
      if (!s.tools[k]) return '';
      const name = RE.TOOLS[k][s.tools[k]], left = percent(s, k);
      return `<button type="button" draggable="true" class="tool${left ? '' : ' broken'}" data-equip="${k}" aria-pressed="${s.held === k}" ${tip(k, name, `${i < 9 ? `${i + 1}번 · ` : ''}내구도 ${left}%`)} aria-label="${name} 들기, 내구도 ${left}%" style="${bg(ART[k + s.tools[k]])}"><small>${i < 9 ? i + 1 : ''}</small>${left < 100 ? `<i class="wear${left <= 25 ? ' low' : ''}"><u style="width:${left}%"></u></i>` : ''}</button>${s.held === k ? ammoChip(s) : ''}`; // 든 활·총 바로 옆에 탄
    }).join('') + (ride ? `<button type="button" class="tool ride" data-ride="${s.ride ? '' : ride}" aria-pressed="${!!s.ride}" ${tip(ride, rideName, 'V로 타고 내린다')} aria-label="${rideName} ${s.ride ? '내리기' : '타기'}" style="${bg(ART[`${ride}1`])}"><small>V</small></button>` : '') + fuelChip(s));
    if (s.held !== lastHeld) { // 키로 바꿔 든 것(과 탄)이 칸 밖에 있으면 보이게 넘긴다
      lastHeld = s.held;
      ($('belt').querySelector('[data-ammo]') || $('belt').querySelector('[data-equip][aria-pressed="true"]'))?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    html($('inv'), [...BASIC, ...EXTRA.filter(k => s.inv[k])]
      .map(k => `<div class="slot${slot(s, k)}" ${tip(k, RE.ITEMS[k])}>${icon(ART[k])}<b>${s.inv[k]}</b></div>`).join('') + `<span class="limit">한도 ${RE.cap(s)}</span>`);
    const meals = Object.keys(RE.MEALS).reduce((n, k) => n + s.inv[k], 0);
    const wrap = s.bleed > 0 && s.inv.bandage > 0; // 피가 날 때는 같은 버튼이 붕대 감기
    const lamp = RE.lightOf(s);
    const lit = lamp === 'torch' || lamp === 'flash';
    put($('lightName'), lit ? '불 끄기' : '불 켜기');
    put($('lightInfo'), s.tools.flash && s.power > 0 ? '손전등' : lit ? `횃불 ${Math.ceil(s.burn)}초` : lamp ? '태엽등' : `횃불 ${s.inv.htorch}`);
    $('lightBtn').setAttribute('aria-pressed', lit);
    put($('eatName'), wrap ? '붕대' : '먹기');
    put($('eatInfo'), wrap ? `남은 ${s.inv.bandage}` : meals ? `요리 ${meals}` : `열매 ${RE.owns(s, 'berry')}`);

    const site = !mode.build && RE.repairSite(s), busy = s.action && s.action.kind === 'work';
    const rescue = s.over ? '' : s.down > 0 ? `쓰러졌다 · ${Math.ceil(s.down)}초 안에 동료가 살려야 한다` : s.crew.some(q => q.down > 0) ? '동료가 쓰러졌다 · 곁에 가서 살리기' : '';
    const hurt = rescue || s.over || !(s.bleed > 0) ? '' : s.inv.bandage ? '피가 난다 · 붕대 감기 (F)' : '피가 난다 · 붕대가 필요하다 (제작 C: 풀 4)';
    $('need').hidden = !site && !rescue && !hurt;
    if (rescue || hurt) html($('need'), rescue || hurt);
    const floors = site && site.options;
    $('repair').hidden = !(site && (floors || RE.has(s, site.cost)));
    $('repair2').hidden = !floors || busy;
    if (site) {
      const cost = c => Object.keys(c).length ? ` · ${needs(s, c)}` : '';
      if (!rescue && !hurt) html($('need'), floors ? `${site.name}${floors.map(f => `<br>${f.label}${cost(f.cost)}`).join('')}` : site.name + cost(site.cost));
      const b = $('repair');
      b.dataset.base = floors ? floors[0].base : '';
      b.disabled = !!floors && !busy && !RE.has(s, floors[0].cost);
      if (floors) { $('repair2').dataset.base = floors[1].base; $('repair2').disabled = !RE.has(s, floors[1].cost); put($('repair2'), floors[1].label); }
      put(b, busy ? '작업 중…' : floors ? floors[0].label : site.kind === 'raise' ? '땅 다지기 (R)' : site.kind === 'cabin' && s.cabin.stage < 2 ? '벽·지붕 올리기 (R)' : '수리하기 (R)');
    }

    if (mode.build) buildBar(s);
    if (panel === 'craft') craftList(s);
    if (panel === 'bag') bagBody(s);
    if (panel === 'box') boxBody(s);
    if (panel === 'trade') tradeBody(s);
    if (panel === 'journal') journalBody(s);
    if (panel === 'grow') growBody(s);
    cards(s);
  }

  // 기름을 먹는 것이 있으면 남은 양을 보여 준다: 통 수와 탱크에 남은 비율
  function fuelChip(s) {
    if (!(s.tools.moto || s.tools.truck || s.tools.shovel > 1)) return '';
    const left = Math.round((100 * s.tank) / RE.CAN);
    return `<span class="tool fuel${RE.fueled(s) ? '' : ' broken'}" ${tip('gas', '기름', `가방 ${s.inv.gas}통 · 탱크 ${left}%`)} style="${bg(ART.gas)}" role="img" aria-label="기름 ${s.inv.gas}통, 탱크 ${left}%"><small>${s.inv.gas}</small><i class="wear${left <= 25 ? ' low' : ''}"><u style="width:${left}%"></u></i></span>`;
  }

  // 활·총을 들면 지금 쏠 탄과 남은 수. 활은 눌러서(G) 화살을 바꾼다
  function ammoChip(s) {
    const aim = RE.aimed(s);
    if (!aim) return '';
    const gun = s.held === 'gun', k = aim.ammo || (gun ? 'bullet' : 'arrow');
    return `<button type="button" class="tool ammo" data-ammo="${gun ? '' : 'next'}" ${tip(k, RE.ITEMS[k], gun ? '' : 'G로 화살 바꾸기')} aria-label="${RE.ITEMS[k]} ${s.inv[k]}개" style="${bg(ART[k])}"><small>${gun ? '' : 'G'}</small><b>${s.inv[k]}</b></button>`;
  }

  function partner(s) {
    document.querySelectorAll('#stats .mate').forEach((el, i) => {
      const m = s.crew[i];
      el.hidden = !m;
      if (!m) return;
      const max = RE.maxHp(s, m), v = m.down ? `${Math.max(0, Math.ceil(m.down))}초` : Math.ceil(m.hp);
      el.style.setProperty('--v', `${100 * (m.down ? Math.max(0, m.down) / 45 : m.hp / max)}%`);
      put(el.querySelector('b'), v);
      el.setAttribute('aria-label', `${RE.nameOf(m)} 체력`);
      el.setAttribute('aria-valuenow', Math.ceil(m.hp));
      el.setAttribute('aria-valuemax', max);
      el.classList.toggle('low', m.down !== 0 || m.hp <= 25);
      const face = bg(ART.faces[m.outfit]), ico = el.querySelector('.ico');
      if (ico.getAttribute('style') !== face) ico.setAttribute('style', face);
    });
  }

  // ── 제작창 ──
  function row(s, id) {
    const build = tab === 'build';
    const r = build ? RE.BUILDS[id] : RE.RECIPES[id];
    const st = RE.recipeState(s, id);
    const img = build ? ART.build[id] : r.tool ? ART[r.tool[0] + r.tool[1]] : ART[r.give];
    let lines, button;
    if (r.tool && RE.LIFE[r.tool[0]] && r.tool[1] === s.tools[r.tool[0]] && s.used[r.tool[0]]) { // 연구 여부와 상관없이 가진 것은 고친다
      const k = r.tool[0], mend = RE.mendState(s, k), left = percent(s, k);
      lines = `<small class="why">${left ? `내구도 ${left}%` : '다 닳아 쓸 수 없다'}</small><div class="costs"><em>수리</em>${costs(s, mend.cost)}</div>${mend.why ? `<small class="why">${mend.why}</small>` : ''}`;
      button = `<button type="button" data-mend="${k}"${mend.ok ? '' : ' disabled'}>수리</button>`;
    } else if (!st.known) {
      lines = `<div class="costs"><em>연구</em>${costs(s, r.study)}</div>${st.why ? `<small class="why">${st.why}</small>` : ''}`;
      button = `<button type="button" class="learn" data-learn="${id}"${st.learn ? '' : ' disabled'}>연구</button>`;
    } else if (build) {
      lines = `<div class="costs"><em>건설</em>${costs(s, r.cost)}</div>`;
      button = '<button type="button" disabled>터득함</button>';
    } else if (st.owned) {
      lines = '<small class="done">이미 가지고 있다</small>';
      button = '<button type="button" disabled>보유</button>';
    } else {
      const have = r.give ? ` <i>보유 ${s.inv[r.give]}</i>` : '';
      const cost = RE.craftCost(s, id);
      lines = `<div class="costs">${cost !== r.cost ? '<em>작업장 절약</em>' : ''}${costs(s, cost)}${have}</div>${st.why ? `<small class="why${st.why.startsWith('재료 부족') ? ' lack' : ''}">${st.why}</small>` : ''}`;
      button = `<button type="button" data-make="${id}"${st.ok ? '' : ' disabled'}>제작</button>`;
    }
    const got = !button.includes('data-') && (st.owned || (build && st.known)); // 끝난 것은 꺼진 모양
    const kind = build ? id : r.tool ? r.tool[0] : r.give;
    return `<li class="${got ? 'got' : ''}" ${tip(kind, r.name)}>${icon(img, 'thumb')}<div class="what"><strong>${r.name}</strong><small class="desc">${RE.DESC[kind] || r.hint}</small>${lines}</div>${button}</li>`;
  }
  // 창을 연 동안은 차례를 붙잡아 둔다(만들 때마다 줄이 움직이면 잘못 누른다). 새로 끝났거나 급해진 것이 생기면 다시 세운다
  let ranked = null;
  function craftIds(s) {
    const urgent = id => { // 거의 닳은 것은 맨 위로
      const t = RE.RECIPES[id]?.tool;
      return !!t && !!RE.LIFE[t[0]] && t[1] === s.tools[t[0]] && percent(s, t[0]) <= 25;
    };
    const key = `${tab}:${TABS[tab].filter(id => RE.craftDone(s, id))}:${TABS[tab].filter(urgent)}`;
    if (ranked?.key !== key) ranked = { key, ids: RE.craftOrder(s, TABS[tab]).sort((a, b) => urgent(b) - urgent(a)) };
    return ranked.ids;
  }
  function craftList(s) {
    const all = RE.mendPlan(s);
    const top = all.count ? `<li>${icon(ART.hammer1, 'thumb')}<div class="what"><strong>전체 수리</strong><div class="costs">${costs(s, all.cost)}</div><small class="why">닳거나 부서진 것 ${all.count}개</small></div><button type="button" data-mendall${all.ok ? '' : ' disabled'}>수리</button></li>` : '';
    html($('craftList'), top + craftIds(s).map(id => row(s, id)).join(''));
    for (const b of document.querySelectorAll('[data-tab]')) b.setAttribute('aria-selected', b.dataset.tab === tab);
  }

  // ── 소지품 ──
  function bagBody(s) {
    $('newGame').hidden = $('saveBtn').hidden = $('slotBtn').hidden = !!s.me; // 손님은 방장의 세계를 지우거나 저장할 수 없다
    $('quit').hidden = !s.me;
    $('invite').hidden = !!s.me;
    html($('bagItems'), Object.entries(RE.ITEMS)
      .map(([k, name]) => `<div class="slot${slot(s, k)}" ${tip(k, name)}>${icon(ART[k])}${amount(s, k)}<small>${name}</small></div>`).join(''));
    put($('bagName'), `${s.tools.bag ? RE.TOOLS.bag[s.tools.bag] : '가방 없음'} · 재료마다 ${RE.cap(s)}개까지`);
    const owned = RE.HAND.filter(k => s.tools[k]);
    html($('bagTools'), owned.length
      ? owned.map(k => `<button type="button" class="chip" data-equip="${k}" aria-pressed="${s.held === k}" ${tip(k, RE.TOOLS[k][s.tools[k]])}>${icon(ART[k + s.tools[k]])}${RE.TOOLS[k][s.tools[k]]}${state4(s, k)}</button>`).join('')
      : '<span class="chip">아직 도구가 없다</span>');
    const food = [...Object.keys(RE.MEALS), ...RE.BERRIES].filter(k => s.inv[k] > 0);
    html($('bagFood'), food.length
      ? food.map(k => `<button type="button" class="chip" data-eat="${k}" ${tip(k, RE.ITEMS[k])}>${icon(ART[k])}${RE.ITEMS[k]} ${s.inv[k]}</button>`).join('')
      : '<span class="chip">먹을 것이 없다</span>');
    $('relicHead').hidden = !s.relics.length;
    soundChips('musicBtn', BGM, SFX.musicOn);
    html($('bagRelics'), s.relics.map(k => `<span class="chip">${RE.RELICS[k].name} · ${RE.RELICS[k].note}</span>`).join(''));
    const rides = Object.keys(RE.RIDES).filter(k => s.tools[k]);
    html($('bagRides'), rides.length
      ? rides.map(k => `<button type="button" class="chip" data-ride="${s.ride === k ? '' : k}" aria-pressed="${s.ride === k}" ${tip(k, RE.TOOLS[k][1])}>${icon(ART[`${k}1`])}${RE.TOOLS[k][1]}</button>`).join('')
      : '<span class="chip">제작(C)의 탈것에서 만든다</span>');
    const clothes = RE.CLOTHES.filter(k => s.tools[k]);
    html($('wears'), clothes.length
      ? [['', '기본 옷'], ...clothes.map(k => [k, RE.TOOLS[k][1]])]
        .map(([k, name]) => `<button type="button" class="chip" data-wear="${k}" aria-pressed="${s.wear === k}" ${k ? tip(k, name) : ''}>${k ? icon(ART[`${k}1`]) : ''}${name}${k ? state4(s, k) : ''}</button>`).join('')
      : '<span class="chip">제작(C)의 옷·가방에서 만든다</span>');
    html($('zones'), RE.zoneStatus(s).map(z => `<div class="zone${z.done ? ' done' : ''}"><b>${z.name}</b><span>${z.effect}</span><small>${z.need}<br>${z.done ? '완성' : `모자람: ${z.missing.join(', ')}`}</small></div>`).join(''));
    put($('comfort'), `${s.job ? `직업 ${RE.nameOf(s)} · ` : ''}아늑함 ${RE.comfort(s)} · 최대 체력 ${RE.maxHp(s)} · 공격력 ${RE.attackPower(s)}`);
    html($('bagLevel'), levelChips(s));
    html($('outfits'), ART.OUTFITS.map((o, i) => `<button type="button" data-outfit="${i}" aria-pressed="${s.outfit === i}">${icon(ART.player[i].front.idle[0], 'doll')}<span>${o.name}</span></button>`).join(''));
  }

  // ── 건설 막대 ──
  function buildBar(s) {
    const moved = t => !!(RE.BUILDS[t].home && s.known[RE.BUILDS[t].home]), label = t => RE.BUILDS[t].name + (moved(t) ? ' 옮기기' : '');
    const types = Object.keys(RE.BUILDS).filter(t => (s.inside ? RE.BUILDS[t].in : RE.BUILDS[t].out)).sort((a, b) => moved(a) - moved(b));
    if (!types.includes(mode.type)) mode.type = types[0];
    put($('bbTitle'), s.inside ? `${s.inside === 'cabin' ? '집' : '벙커'} 꾸미기 · 아늑함 ${RE.comfort(s)}` : '건설');
    html($('bbList'), types.map((t, i) => {
      const d = RE.BUILDS[t], known = RE.isKnown(s, t);
      const cls = [t === mode.type && !mode.remove ? 'sel' : '', known && RE.has(s, d.cost) ? '' : 'off'].join(' ');
      return `<button type="button" class="${cls}" data-build="${t}" aria-pressed="${t === mode.type && !mode.remove}" ${tip(t, label(t), [d.cozy ? `아늑함 +${d.cozy}` : '', i < 9 ? `${i + 1}번` : ''].filter(Boolean).join(' · '))}>`
        + `${icon(ART.build[t], 'thumb')}<span>${label(t)}</span><small>${!known ? '연구 필요' : short(s, RE.buildCost(s, t)) || (d.pave ? '재료 안 듦' : '터 잡기')}</small></button>`;
    }).join(''));
    const d = RE.BUILDS[mode.type];
    html($('bbHint'), mode.remove ? '치울 것을 누르세요 · E 앞 칸'
      : !s.tools.hammer && mode.type !== 'campfire' && !d.home && d.pave !== RE.PAVE.dirt ? '망치가 있어야 짓는다 · 제작(C)'
        : d.dig && !s.tools.shovel ? '삽이 있어야 판다 · 제작(C)'
        : !RE.isKnown(s, mode.type) ? '작업대 곁 제작(C) → 설비 연구'
          : `${d.name}: ${needs(s, d.cost) || '재료 안 듦'} · ${d.hint || RE.DESC[mode.type]}${d.in && !d.floor && !d.pave ? ' · 놓은 뒤 다시 누르면 돌아간다' : ''}`);
    $('bbRemove').setAttribute('aria-pressed', mode.remove);
    $('roomTools').hidden = !s.inside;
    if (!s.inside) return;
    const more = RE.expandCost(s), [w, h] = RE.roomSize(s);
    html($('expandBtn'), more ? `<b>방 넓히기</b><small>${short(s, more)}</small>` : `<b>최대 크기</b><small>${w}×${h}칸</small>`);
    $('expandBtn').disabled = !more;
    $('expandBtn').classList.toggle('off', !!more && !RE.has(s, more));
  }
  function setBuild(on) {
    mode.build = on;
    mode.remove = false;
    $('buildbar').hidden = !on;
    $('tray').hidden = on;
    $('hud').classList.toggle('building', on); // 놓을 자리를 가리지 않게 목표 창을 숨긴다
    View.point(null);
  }

  function rotate() { // 놓을 가구 방향 (90도씩)
    mode.rot = (mode.rot + 1) & 3;
    mode.remove = false;
    buildBar(state());
  }

  // ── 저장 칸 ── rows: [{ title, sub, used }]
  let slotPick = null;
  function slots(saving, rows, pick) {
    open('slots');
    slotPick = pick;
    $('slotTitle').textContent = saving ? '저장하기' : '저장 불러오기';
    $('slotList').innerHTML = rows.map((r, i) => `<li><div><strong>저장 ${i + 1} · ${r.title}</strong><small>${r.sub}</small></div>`
      + `<button type="button" class="secondary" data-slot="${i + 1}"${saving || r.used ? '' : ' disabled'}>${saving ? '저장' : '불러오기'}</button></li>`).join('');
    const first = $('slotList').querySelector('button:not(:disabled)');
    if (first) first.focus();
  }

  // ── 채팅 ──
  function chat(s, e) {
    const line = document.createElement('p'), who = document.createElement('b');
    who.textContent = I18n.tr(e.by === s.id ? '나' : e.name || '동료');
    line.append(who, ` ${e.text}`); // 글은 태그가 아닌 글자로만 넣는다
    if (e.by === s.id) line.className = 'me';
    const log = $('chatLog');
    log.append(line);
    while (log.children.length > 6) log.firstChild.remove();
    setTimeout(() => line.classList.add('old'), 12000);
  }
  function emotes(on = $('emotes').hidden) { // 감정 표현 고르기. 처음 열 때 그림 단추를 만든다
    const box = $('emotes');
    if (on && !box.childElementCount) box.innerHTML = Object.entries(RE.EMOTES).map(([k, name]) => `<button type="button" data-emote="${k}">${icon(ART['emote_' + k])}<span>${name}</span></button>`).join('');
    box.hidden = !on;
  }
  function chatOpen(on) {
    $('chat').classList.toggle('open', on);
    $('chatForm').hidden = !on;
    $('chatText').value = '';
    if (on) $('chatText').focus();
    else $('chatText').blur();
  }

  // ── 상자 ── 넣고 꺼내는 것은 한 가지씩 통째로
  let boxAt = null; // 연 상자의 칸
  function boxBody(s) {
    const b = RE.chestAt(s, boxAt.tx, boxAt.ty);
    if (!b) return close(); // 멀어졌거나 부서졌다
    const d = RE.BUILDS[b.type], store = b.store || {};
    put($('boxTitle'), `${d.name} · 가지마다 ${d.hold}개`);
    const rows = Object.entries(RE.ITEMS).filter(([k]) => s.inv[k] > 0 || store[k] > 0);
    html($('boxList'), rows.length ? rows.map(([k, name]) => `<li>${icon(ART[k], 'thumb')}<div class="what"><strong>${name}</strong><small>가방 ${s.inv[k]} · 상자 ${store[k] || 0}</small></div>`
      + `<button type="button" data-k="${k}" data-dir="1"${s.inv[k] > 0 && (store[k] || 0) < d.hold ? '' : ' disabled'}>넣기</button>`
      + `<button type="button" data-k="${k}" data-dir="-1"${store[k] > 0 ? '' : ' disabled'}>꺼내기</button></li>`).join('')
      : '<li class="none">넣을 재료가 없다</li>');
  }
  function tradeBody(s) { // 떠돌이 상인과 물건 바꾸기
    const t = s.trader;
    if (!t) return close(); // 떠났다
    const errand = RE.ERRANDS[s.errand], deals = t.offers.map((o, i) => {
      const [give, n, get, m] = RE.OFFERS[o] || [], left = t.left[i];
      if (!give) return '';
      return `<li>${icon(ART[get], 'thumb')}<div class="what"><strong>${RE.ITEMS[get]} ${m}</strong><div class="costs">${costs(s, { [give]: n })}<i>${left ? `${left}번 남음` : '다 바꿨다'}</i></div></div>`
        + `<button type="button" data-i="${i}"${left > 0 && RE.owns(s, give) >= n ? '' : ' disabled'}>교환</button></li>`;
    });
    if (errand) { // 상인의 의뢰 한 가지
      const [give, n, get, m, xp] = errand;
      deals.push(`<li>${icon(ART[get], 'thumb')}<div class="what"><strong>의뢰 · ${RE.ITEMS[get]} ${m} · 경험치 ${xp}</strong><div class="costs">${costs(s, { [give]: n })}</div></div>`
        + `<button type="button" data-do="deliver"${s.inv[give] >= n ? '' : ' disabled'}>전달</button></li>`);
    }
    if (Object.keys(s.grow.perk).length) deals.push(`<li>${icon(ART.page, 'thumb')}<div class="what"><strong>특성 다시 찍기</strong><div class="costs">${costs(s, RE.RESPEC)}</div></div>`
      + `<button type="button" data-do="respec"${RE.has(s, RE.RESPEC) ? '' : ' disabled'}>다시 찍기</button></li>`);
    html($('tradeList'), deals.join(''));
  }
  function journalBody(s) { // 지금 장, 할 일, 모은 기록
    const chapter = RE.CHAPTERS[s.chapter - 1], errand = RE.ERRANDS[s.errand];
    const todo = [
      ...RE.chapterGoals(s).map(g => `<li${g.done ? ' class="done"' : ''}><span>${g.text}</span>${g.done ? '<i>완료</i>' : ''}</li>`),
      `<li><span>${RE.goalText(s)}</span></li>`,
      errand ? `<li><span>상인의 의뢰 · ${RE.ITEMS[errand[0]]} ${errand[1]}</span><i>${Math.min(s.inv[errand[0]], errand[1])}/${errand[1]}</i></li>` : '',
    ].join('');
    html($('journalBody'), `<h3>${chapter.title}</h3><p>${chapter.story}</p><h3>할 일</h3><ul class="todo">${todo}</ul>`
      + `<h3>기록</h3>${RE.journal(s).reverse().map(e => `<article><strong>${e.title}</strong><p>${e.text}</p></article>`).join('')}`);
  }
  function growBody(s) { // 레벨, 특성 세 갈래, 직업 특성
    const { level, into, need } = RE.levelOf(s), pts = RE.points(s), job = RE.JOB_TRAITS[s.job];
    put($('growNote'), `레벨 ${level} · ${need ? `경험치 ${into}/${need}` : '최고 레벨'} · 남은 특성점 ${pts}. 다시 찍기는 떠돌이 상인에게`);
    const rows = Object.entries(RE.BRANCHES).map(([branch, name]) => `<h3>${name}</h3><ul class="rows">` + Object.entries(RE.TRAITS).filter(([, t]) => t.branch === branch).map(([id, t]) => {
      const have = s.grow.perk[id] || 0;
      return `<li><div class="what"><strong>${t.name} ${have}/${t.max}</strong><small>${t.desc}</small></div>`
        + `<button type="button" data-perk="${id}"${pts > 0 && have < t.max ? '' : ' disabled'}>찍기</button></li>`;
    }).join('') + '</ul>').join('');
    html($('growList'), rows + (job ? `<h3>직업 특성 · ${RE.JOBS[s.job].name}</h3><ul class="rows">` + job.map(([name, desc], i) =>
      `<li${level >= 10 * (i + 1) ? '' : ' class="locked"'}><div class="what"><strong>${name}</strong><small>${desc}</small></div><i>레벨 ${10 * (i + 1)}</i></li>`).join('') + '</ul>' : ''));
  }
  const move = (k, dir) => { actions.cmd('stash', boxAt.tx, boxAt.ty, k, dir); boxBody(state()); };

  // ── 창 열고 닫기 ──
  function open(name, at) {
    close();
    panel = name;
    if (name === 'box') boxAt = { tx: at.tx, ty: at.ty };
    $(name).hidden = false;
    const s = state();
    if (name === 'craft') { ranked = null; craftList(s); }
    else if (name === 'bag') { bagBody(s); $(name).querySelector('.scroller').scrollTop = 0; } // 저장 버튼이 맨 위에 있다
    else if (name === 'box') { boxBody(s); if (!panel) return; }
    else if (name === 'trade') { tradeBody(s); if (!panel) return; }
    else if (name === 'journal' || name === 'grow') { (name === 'journal' ? journalBody : growBody)(s); $(name).querySelector('.scroller').scrollTop = 0; }
    $(name).querySelector('.close').focus();
  }
  function close() {
    if (panel) $(panel).hidden = true;
    panel = null;
    onYes = null;
    $('ask').hidden = true;
  }
  function ask(text, yes, fn) {
    onYes = fn;
    $('askText').textContent = text;
    $('askYes').textContent = yes;
    $('ask').hidden = false;
    $('askNo').focus();
  }

  // ── 발견 카드와 끝 화면 ──
  const draw = (id, img) => {
    const c = $(id), g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
  };
  // 귀한 정도: 보상 칸의 테두리와 빛 색
  const RARE = ['page', 'motor', 'battery', 'circuit', 'board', 'steel', 'frame', 'chain', 'bar', 'cell'];
  const FINE = ['iron', 'ingot', 'wire', 'tire', 'bandage', 'hardwood', 'rope', 'htorch', 'bullet', 'farrow', 'parrow', 'ember', 'stew', 'hotpot', 'bbq', 'meat'];
  function burst(n) { // 보상이 터져 나오는 불티·색종이·반짝임
    const stage = $('popStage');
    for (const e of [...stage.querySelectorAll('i')]) e.remove();
    const add = (cls, css) => { const e = document.createElement('i'); e.className = cls; e.style.cssText = css; stage.append(e); };
    if (n) {
      for (let i = 0; i < 36; i++) add('flake', `--x:${((i * 67) % 380) - 190}px;--r:${((i * 137) % 720) - 360}deg;--c:${['#ffd25e', '#fff6c8', '#ef7d35', '#8fd8ff', '#ff7f9c', '#9be37a'][i % 6]};animation-delay:${0.3 + (i % 9) * 0.12}s;animation-duration:${2 + (i % 5) * 0.35}s`);
      for (const [x, y, d] of [[-92, -46, 0], [86, -58, 0.5], [-76, 30, 1], [98, 20, 1.5], [-132, -10, 0.8], [130, -22, 1.2]]) add('star', `margin:${y}px 0 0 ${x}px;animation-delay:${0.7 + d}s`);
    }
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, r = 74 + (i % 3) * 30, e = document.createElement('i');
      e.style.cssText = `--x:${Math.round(Math.cos(a) * r * 1.3)}px;--y:${Math.round(Math.sin(a) * r * 0.7)}px;--c:${['#ffd25e', '#fff6c8', '#ef7d35', '#8fd8ff'][i % 4]};animation-delay:${0.33 + (i % 5) * 0.05}s`;
      stage.append(e);
    }
  }
  function cards(s) {
    if (!s.over && !$('end').hidden) $('end').hidden = true;
    const card = s.popups[0] || null;
    if (card !== shownCard) {
      shownCard = card;
      $('popup').hidden = !card;
      if (card) {
        $('popTitle').textContent = card.title;
        const loot = Object.entries(card.loot || {});
        $('popBody').textContent = loot.length ? I18n.tr(card.body).split('\n').filter(l => !l.startsWith(I18n.tr('획득:'))).join('\n').trim() : card.body; // 얻은 것은 아래 칸으로
        const chest = card.tier && ART.coffers[card.tier], art = (chest && chest.big) || ART[card.art];
        // 상자: 일반·고급은 아래 서랍, 희귀·전설은 카드 뽑기. 상자가 아닌 보상은 금테 창(.reward)
        const look = !chest ? '' : card.tier === 'gold' || card.tier === 'relic' ? 'draw' : 'drawer';
        $('popup').dataset.look = look;
        $('popup').classList.toggle('reward', !!loot.length && !look);
        $('popup').classList.toggle('note', card.art === 'note');
        $('popup').classList.toggle('hurt', card.art === 'trap');
        if (card.art === 'trap') { // 덫: 잃은 것과 얻은 것을 알약으로
          const [said, cost = ''] = card.body.split('\n'), chips = document.createElement('span');
          chips.className = 'chips';
          for (const text of cost.split(' · ').filter(Boolean)) {
            const chip = chips.appendChild(document.createElement('i'));
            chip.textContent = text;
            chip.className = text.includes('획득') ? '' : 'bad';
          }
          $('popBody').replaceChildren(said, chips);
        }
        $('popLoot').hidden = !loot.length;
        $('popLoot').innerHTML = loot.map(([k, n], i) => `<li class="${RARE.includes(k) ? 'rare' : FINE.includes(k) ? 'fine' : ''}" style="--i:${i}">${icon(ART[k])}<b>+${n}</b><small>${RE.ITEMS[k]}</small></li>`).join('');
        burst(loot.length && !look ? 26 : 0);
        $('popOk').textContent = look === 'draw' ? '모두 받기' : look ? '받기' : '확인';
        $('popup').dataset.tier = card.tier || '';
        $('popGrade').hidden = !chest;
        if (chest) $('popGrade').textContent = RE.CHESTS[card.tier].grade;
        $('popArt').width = art.width; // 상자 그림은 크게 그려 둔 것을 그대로
        $('popArt').height = art.height;
        draw('popArt', art);
        const ok = $('popOk');
        ok.disabled = true; // 연타로 못 읽고 넘기는 것 방지
        setTimeout(() => { ok.disabled = false; ok.focus(); }, 450);
      }
    }
    if (s.over && $('end').hidden) {
      const o = s.over;
      close();
      $('endTitle').textContent = o.ending;
      $('endSub').textContent = o.win ? '일곱째 밤의 폭풍이 지나갔다. 거점은 당신의 것이다.' : o.day % 7 === 0 ? '눈보라 속에 불씨가 잠들었다.' : '불씨가 잠들었다. 다음에는 더 단단히 준비하자.';
      for (const [id, v] of [['endDay', `${o.day}일 · ${mmss(o.time)}`], ['endStage', `${o.stage}/4 · ${RE.STAGE_NAME[o.stage]}`],
        ['endBunker', o.bunker ? '있음' : '없음'], ['endEvents', `${o.events}건`], ['endKills', `${o.kills}마리`],
        ['endFish', `${o.fish}마리`], ['endComfort', o.comfort]]) $(id).textContent = v;
      draw('endArt', o.stage ? ART.cabin[o.stage] : ART.place.campfire.img);
      $('restart').textContent = s.me ? '방 나가기' : '처음부터 새로 시작';
      $('popup').hidden = true;
      $('keep').hidden = !o.win;
      $('end').hidden = false;
      setTimeout(() => $(o.win ? 'keep' : 'restart').focus(), 450);
    }
  }

  function init(getState, handlers) {
    state = getState;
    actions = handlers;
    for (const el of document.querySelectorAll('[data-icon]')) el.style.backgroundImage = `url(${url(ART[el.dataset.icon])})`;
    // 마우스로 누른 뒤에는 포커스를 풀어, 다음 스페이스 입력이 버튼에 먹히지 않게 한다
    const on = (id, fn) => $(id).addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      fn(b, state());
      if (e.detail) b.blur();
    });
    on('craftList', (b, s) => {
      if (b.dataset.make) actions.cmd('craft', b.dataset.make);
      else if (b.dataset.mend) actions.cmd('mend', b.dataset.mend);
      else if (b.dataset.mendall !== undefined) actions.cmd('mendAll');
      else actions.cmd('research', b.dataset.learn);
      craftList(s); // 다음 프레임을 기다리지 않는다
    });
    watchTips();
    on('boxList', b => move(b.dataset.k, Number(b.dataset.dir)));
    on('tradeList', b => { if (b.dataset.do) actions.cmd(b.dataset.do); else actions.cmd('trade', Number(b.dataset.i)); tradeBody(state()); });
    on('growList', b => { actions.cmd('perk', b.dataset.perk); growBody(state()); });
    on('boxPut', () => move('all', 1));
    on('boxTake', () => move('all', -1));
    on('craftTabs', b => { if (b.dataset.tab) { tab = b.dataset.tab; $('craftList').scrollTop = 0; craftList(state()); } });
    const equip = (b, s) => actions.cmd('equip', s.held === b.dataset.equip ? '' : b.dataset.equip);
    on('belt', (b, s) => {
      if (b.dataset.ammo !== undefined) { if (b.dataset.ammo) actions.cmd('ammo'); } else if (b.dataset.ride !== undefined) actions.cmd('ride', b.dataset.ride);
      else equip(b, s);
    });
    for (const id of ['musicBtn', 'pauseMusic']) $(id).addEventListener('click', () => { SFX.setMusic(!SFX.musicOn); soundChips(id, BGM, SFX.musicOn); });
    $('pauseSound').addEventListener('click', () => { SFX.setSound(!SFX.soundOn); soundChips('pauseSound', FX, SFX.soundOn); });
    on('pauseLevel', b => actions.level(Number(b.dataset.level)));
    on('bagFood', (b, s) => { actions.cmd('eat', b.dataset.eat); bagBody(s); });
    on('bagRides', (b, s) => { actions.cmd('ride', b.dataset.ride); bagBody(s); });
    on('bagTools', (b, s) => { equip(b, s); bagBody(s); });
    on('bagLevel', (b, s) => { actions.level(Number(b.dataset.level)); bagBody(s); });
    on('wears', (b, s) => { actions.cmd('wear', b.dataset.wear); bagBody(s); });
    on('bbList', (b, s) => { mode.type = b.dataset.build; mode.remove = false; buildBar(s); });
    on('bbRemove', (b, s) => { mode.remove = !mode.remove; buildBar(s); });
    on('bbClose', () => setBuild(false));
    sideScroll($('bbList'));
    sideScroll($('belt'));
    const toolOf = e => e.target.closest?.('[data-equip]')?.dataset.equip || '';
    $('belt').addEventListener('dragstart', e => {
      dragKey = toolOf(e);
      if (!dragKey) return;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', dragKey); // 파이어폭스는 담긴 것이 없으면 끌기가 시작되지 않는다
    });
    $('belt').addEventListener('dragover', e => { if (dragKey && toolOf(e)) e.preventDefault(); });
    $('belt').addEventListener('drop', e => {
      e.preventDefault();
      if (dragKey && toolOf(e)) reorder(dragKey, toolOf(e));
      dragKey = ''; // 다음 화면 갱신(view.js)에서 새 차례로 다시 그린다
    });
    $('belt').addEventListener('dragend', () => { dragKey = ''; });
    on('expandBtn', () => actions.cmd('expand'));
    on('floorBtn', () => actions.cmd('restyle', 'floor'));
    on('wallBtn', () => actions.cmd('restyle', 'wallc'));
    on('outfits', (b, s) => { actions.outfit(Number(b.dataset.outfit)); bagBody(s); });
    $('invite').addEventListener('click', () => { close(); actions.coop(); });
    $('quit').addEventListener('click', () => ask('방에서 나갑니다. 함께 쌓은 거점은 방장에게 남습니다.', '나가기', () => actions.quit()));
    on('newGame', () => ask('지금 거점과 이어하기 기록이 사라지고 처음부터 시작합니다. 칸에 저장한 기록은 남습니다.', '새로 시작', () => actions.fresh()));
    for (const b of document.querySelectorAll('.close')) b.addEventListener('click', close);
    on('slotList', b => { if (slotPick) slotPick(Number(b.dataset.slot)); });
    for (const id of ['craft', 'bag', 'slots', 'box']) $(id).addEventListener('pointerdown', e => { if (e.target.id === id) close(); }); // 바깥을 누르면 닫기
    on('askNo', () => { $('ask').hidden = true; onYes = null; });
    on('askYes', () => { const fn = onYes; close(); if (fn) fn(); });
  }

  return {
    init, hud, beltOrder, toggleMap, open, close, ask, setBuild, rotate, mode, slots, chat, chatOpen, emotes, rideKind,
    get panel() { return panel; },
    askRaze: e => ask(e.text, '해체', () => actions.cmd('raze', e.i)), // 보상받은 큰 시설을 헐기 전에 묻는다
    get asking() { return !$('ask').hidden; },
    reset() { shownCard = null; close(); setBuild(false); chatOpen(false); $('chatLog').textContent = ''; $('pause').hidden = true; document.body.classList.remove('paused'); },
  };
})();

'use strict';
// 입력, 게임 루프, 자동 저장, 함께하기
// save4 = 넓은 지도. 예전(작은 지도) 기록은 지우지 않고 그대로 둔다
const cheatKey = new URLSearchParams(location.search).get('cheat');
const CHEAT = cheatKey !== null; // ?cheat 화면은 저장 칸이 따로다. 치트 버튼은 열쇠가 맞을 때만 나온다
const CHEAT_PRINT = 'ea4e14ef11c956894fa2a1f8048b192e3a976e0f719fe0f3b4b8434f68a2eef0';
let cheating = false;
const SAVE_KEY = 'shell-of-a-life-save4' + (CHEAT ? '-cheat' : ''), LOOK_KEY = 'shell-of-a-life-look', LEVEL_KEY = 'shell-of-a-life-level';
// 이름을 바꾸기 전(ruin-ember-)에 저장한 기록은 새 열쇠로 한 번 옮겨 쓴다
for (const k of ['save4', 'save4-cheat', 'save4-1', 'save4-2', 'save4-3', 'save4-cheat-1', 'save4-cheat-2', 'save4-cheat-3', 'look', 'level', 'job'])
  try { if (localStorage.getItem('shell-of-a-life-' + k) === null) { const v = localStorage.getItem('ruin-ember-' + k); if (v !== null) localStorage.setItem('shell-of-a-life-' + k, v); } } catch { /* 저장 없이 진행 */ }
const store = { // 저장이 막힌 환경(시크릿 창 등)에서도 게임은 돌아간다
  get() { try { return localStorage.getItem(SAVE_KEY); } catch { return null; } },
  set(v) { try { localStorage.setItem(SAVE_KEY, v); } catch { /* 저장 없이 진행 */ } },
  drop() { try { localStorage.removeItem(SAVE_KEY); } catch { /* 저장 없이 진행 */ } },
};
const slot = { // 직접 저장하는 3칸: { at: 저장한 때, data: 게임 }
  get(i) { try { return JSON.parse(localStorage.getItem(`${SAVE_KEY}-${i}`)); } catch { return null; } },
  set(i, data) { try { localStorage.setItem(`${SAVE_KEY}-${i}`, JSON.stringify({ at: Date.now(), data })); return true; } catch { return false; } },
};
const SLOTS = [1, 2, 3];
let s = RE.create();
let playing = false;
let god = false; // 치트: 무적
let held = false; // 모바일 행동 버튼을 누르고 있는가
let ended = false, saveIn = 5;
const keys = new Set();
const stick = { x: 0, y: 0 };
const byId = id => document.getElementById(id);
const MOVE = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };

function release() {
  keys.clear();
  held = false;
  stick.x = stick.y = 0;
  byId('joy').firstElementChild.style.transform = '';
}

// s.me 가 있으면 남의 방에 놀러 간 화면이다. 그 화면은 저장하지도, 혼자 계산하지도 않는다
const guest = () => Net.role === 'guest';
const saveNow = () => { if (playing && !s.me && !(s.over && !s.over.win)) store.set(RE.save(s)); };
// 조작은 방장이면 바로, 손님이면 방장에게 보낸다
const cmd = (name, ...args) => {
  if (guest()) Net.command(name, args);
  else if (!s.me) RE.command(s, 0, name, ...args);
};
const note = text => s.fx.push({ type: 'toast', text });

// 고른 캐릭터 (0~2 남, 3~5 여)
let look = 0;
function setLook(i) {
  look = i;
  try { localStorage.setItem(LOOK_KEY, i); } catch { /* 저장 없이 진행 */ }
  for (const b of document.querySelectorAll('[data-sex]')) b.setAttribute('aria-pressed', Number(b.dataset.sex) === ((look / 3) | 0));
  picked();
}

// 고른 직업. 옷(모습)과 달리 시작할 때 정한다
const JOB_KEY = 'shell-of-a-life-job';
let job = 'guard';
function setJob(id) {
  job = Object.hasOwn(RE.JOBS, id) ? id : 'guard';
  try { localStorage.setItem(JOB_KEY, job); } catch { /* 저장 없이 진행 */ }
  for (const b of document.querySelectorAll('[data-job]')) b.setAttribute('aria-pressed', b.dataset.job === job);
  for (const p of document.querySelectorAll('.jobDesc')) p.textContent = `${RE.JOBS[job].desc} · ${RE.JOBS[job].aura}`;
  picked();
}
function picked() { // 대기실에서 캐릭터·직업을 바꾸면 명단에도 반영한다
  if (Net.role !== 'guest') drawLobby();
  else if (Net.lobby) Net.pick(look, job, nick());
}

// 함께할 때 대기실에 보이는 내 이름. 비우면 '방장'·'친구 1'
const NICK_KEY = 'shell-of-a-life-nick';
const nick = () => byId('nick').value.trim().slice(0, 8);
try { byId('nick').value = localStorage.getItem(NICK_KEY) || ''; } catch { /* 처음 값 */ }
byId('nick').addEventListener('input', () => {
  try { localStorage.setItem(NICK_KEY, nick()); } catch { /* 저장 없이 진행 */ }
  picked();
});

// 고른 난이도 (0 쉬움 · 1 보통 · 2 어려움). 새 게임과 이어하기에 적용한다
let level = 1;
function setLevel(i) {
  level = RE.LEVELS[i] ? i : 1;
  try { localStorage.setItem(LEVEL_KEY, level); } catch { /* 저장 없이 진행 */ }
  for (const b of document.querySelectorAll('#startLevel button')) b.setAttribute('aria-pressed', Number(b.dataset.level) === level);
}

function show(game) {
  s = game;
  playing = true;
  ended = false;
  release();
  View.reset();
  UI.reset();
  for (const id of ['start', 'end', 'popup', 'coop']) byId(id).hidden = true;
  byId('hud').hidden = false;
}
function begin(game, message) {
  SFX.unlock();
  game.outfit = look;
  game.job = job;
  game.hp = Math.min(game.hp, RE.maxHp(game));
  game.diff = level;
  show(game);
  note(message);
}
function slotRow(i) {
  const kept = slot.get(i);
  let d = null;
  try { d = JSON.parse(kept.data); } catch { /* 빈 칸이거나 깨진 기록 */ }
  if (!d || d.v !== 4) return { title: '비어 있음', sub: '아직 저장한 것이 없다', used: false };
  const when = new Date(kept.at).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  return { title: `${RE.clock(d.t).day}일째`, sub: `집 ${RE.STAGE_NAME[d.cabin.stage > 1 || d.known.cabin ? d.cabin.stage : 0]} · ${when} 저장`, used: true };
}
function saveSlots() {
  if (!playing || s.me || s.over) return;
  UI.slots(true, SLOTS.map(slotRow), i => {
    const write = () => {
      UI.close();
      note(slot.set(i, RE.save(s)) ? `${i}번 칸에 저장했다` : '저장하지 못했다. 브라우저의 저장 공간을 확인해 주세요');
    };
    if (slotRow(i).used) UI.ask(`저장 ${i}번을 지금 상태로 덮어씁니다.`, '덮어쓰기', write);
    else write();
  });
}
function loadSlots() {
  if (s.me) return;
  UI.slots(false, SLOTS.map(slotRow), i => {
    const read = () => {
      const kept = slot.get(i), game = kept && RE.load(kept.data);
      UI.close();
      if (!game) return note('이 기록은 불러올 수 없다');
      setLevel(game.diff); // 칸에 저장한 난이도를 따른다
      begin(game, `저장 ${i}번을 불러왔다`);
      saveNow();
    };
    if (playing || !byId('continueBtn').hidden) UI.ask(`저장 ${i}번을 불러옵니다. 칸에 저장하지 않은 지금 진행은 사라집니다.`, '불러오기', read);
    else read();
  });
}
function openChat() {
  if (!playing || !s.crew.length || s.popups.length || UI.panel || UI.asking) return;
  release();
  UI.chatOpen(true);
}
function setPause(on) { // 함께할 때는 모두 멈춘다
  if (!playing || s.over || (on && s.popups.length)) return;
  release();
  cmd('pause', on);
}
function fresh() {
  store.drop();
  const game = RE.create();
  game.job = job;
  game.hp = RE.maxHp(game);
  begin(game, '물과 나무를 보고 터를 골라 집을 짓자 · 건설(B)');
  View.banner('1일째', '일곱째 밤까지 살아남아라');
  saveNow();
}
function resume() {
  const game = RE.load(store.get());
  if (game) begin(game, '이어서 시작한다');
  else fresh();
}

// 화면에서 누른 방향을 땅 위 방향으로 바꾼다 (시점이 비스듬하다)
function input() {
  let x = stick.x, y = stick.y;
  for (const code of keys) { x += MOVE[code][0]; y += MOVE[code][1]; }
  const wx = (y + x / 2) / 2, wy = (y - x / 2) / 2, k = Math.hypot(x, y) / (Math.hypot(wx, wy) || 1);
  return { x: wx * k, y: wy * k };
}

function buildAt({ tx, ty }) {
  if (UI.mode.remove) return cmd('remove', tx, ty);
  const d = RE.BUILDS[UI.mode.type]; // 놓인 가구를 다시 누르면 돌린다. 바닥을 까는 중에는 밑에 깐다
  if (!d.floor && !d.pave && RE.turnable(s, tx, ty)) return cmd('turn', tx, ty);
  const lot = RE.BUILDS[UI.mode.type].home && !RE.placeCheck(s, UI.mode.type, tx, ty);
  cmd('place', UI.mode.type, tx, ty, UI.mode.rot);
  if (lot) { UI.mode.type = 'campfire'; UI.setBuild(false); } // 다시 열었을 때 잘못 눌러 거점을 또 옮기지 않게
}
function turnHere() { // R·우클릭: 가리킨 가구를 돌리고, 없으면 놓을 방향을 돌린다
  const { tx, ty } = View.aim(s);
  if (!UI.mode.remove && RE.turnable(s, tx, ty)) cmd('turn', tx, ty);
  else UI.rotate();
}
const FIGHTERS = [...Object.keys(RE.MELEE), 'bow', 'gun'];
function nextWeapon() { // Z: 가진 무기를 차례로 (맨 처음은 자동)
  const own = ['', ...UI.beltOrder().filter(k => FIGHTERS.includes(k) && s.tools[k])];
  const next = own[(own.indexOf(s.held) + 1) % own.length];
  if (next !== s.held) cmd('equip', next);
}
const doIt = () => { if (UI.mode.build) buildAt(View.aim(s)); else cmd('act'); };
const roll = () => cmd('dodge', input());

// ── 함께하기 ──
const coopStatus = text => { byId('coopStatus').textContent = text; };
const NO_LIB = '접속 도구를 받지 못했습니다. 인터넷 연결을 확인해 주세요';
function openCoop() {
  const hosting = Net.role === 'host', waiting = !!Net.lobby, inRoom = hosting || !!s.me || waiting; // 손님은 코드만 보고, 방을 닫지는 못한다
  for (const id of ['hostBtn', 'joinRow']) byId(id).hidden = inRoom;
  for (const id of ['nick', 'coopWho', 'coopJob']) byId(id).hidden = inRoom && !waiting; // 대기실에서는 아직 고를 수 있다
  byId('coopIntro').hidden = waiting; // 대기실은 카드가 자리를 쓴다
  for (const id of ['coopCode', 'copyBtn']) byId(id).hidden = !inRoom;
  for (const id of ['lobbyList', 'lobbyBtn']) byId(id).hidden = !waiting;
  byId('copyBtn').className = waiting ? 'secondary' : 'primary';
  byId('stopBtn').hidden = !hosting;
  byId('coopClose').hidden = hosting && waiting; // 대기실의 방장은 '방 닫기'로 나간다
  byId('coopCode').textContent = Net.code;
  coopStatus(inRoom ? (s.crew.length ? `${s.crew.length + 1}명이 함께 하는 중입니다 (최대 4명)` : '친구를 기다리는 중입니다') : '');
  release();
  byId('coop').hidden = false;
  drawn = '';
  drawLobby();
}
// 대기실 명단과 단추. 내용이 같으면 다시 쓰지 않는다 (복사 안내가 지워지지 않게)
let drawn = '';
// 네 자리 카드: 고른 캐릭터·이름·직업. 빈 자리는 흐리게
function mates(room) {
  return Array.from({ length: 4 }, (_, i) => {
    const p = room.players[i], card = document.createElement('div');
    card.className = 'mate';
    const add = (tag, text) => card.appendChild(Object.assign(document.createElement(tag), { textContent: text }));
    if (!p) {
      card.classList.add('empty');
      add('b', '빈 자리');
      return card;
    }
    if (i === room.you) card.classList.add('me');
    if (i && p.ready) card.classList.add('ready');
    add('span', '').className = 'doll';
    card.firstChild.style.backgroundImage = `url(${ART.player[p.outfit]?.front.idle[0].toDataURL()})`;
    const name = add('b', p.name || (i ? `친구 ${i}` : '방장'));
    if (p.name) name.dataset.raw = ''; // 사람이 적은 이름은 번역하지 않는다
    add('small', RE.JOBS[p.job]?.name || '');
    add('em', [i ? (p.ready ? '준비 완료' : '고르는 중') : '방장', i === room.you ? '나' : ''].filter(Boolean).join(' · '));
    return card;
  });
}
function drawLobby() {
  const room = Net.lobby;
  if (!room) return;
  const hosting = Net.role === 'host', mine = room.players[room.you] || {};
  const pending = room.players.filter(p => !p.ready).length;
  const status = !hosting ? (mine.ready ? '방장이 시작하기를 기다리는 중입니다' : '캐릭터와 직업을 고르고 준비를 눌러 주세요')
    : room.players.length < 2 ? '친구를 기다리는 중입니다. 먼저 시작해도 됩니다' : pending ? '친구가 준비하면 시작할 수 있습니다' : '모두 준비됐습니다';
  const key = JSON.stringify([room.players, room.you, status]);
  if (key === drawn) return;
  drawn = key;
  byId('lobbyList').replaceChildren(...mates(room));
  byId('lobbyBtn').textContent = hosting ? '시작' : mine.ready ? '준비 취소' : '준비';
  byId('lobbyBtn').disabled = hosting && pending > 0;
  coopStatus(status);
}
function startRoom() { // 대기실의 '시작'
  if (!Net.start()) return;
  if (!playing) resume();
  Object.assign(s, { job, outfit: look }); // 저장을 이어 해도 대기실에서 고른 대로
  s.hp = Math.min(s.hp, RE.maxHp(s));
  byId('coop').hidden = true;
}
function readyOrStart() {
  if (Net.role !== 'guest') return startRoom();
  const room = Net.lobby;
  if (room) Net.ready(!room.players[room.you]?.ready);
}
async function hostRoom() {
  SFX.unlock();
  coopStatus('방을 만드는 중…');
  try {
    await Net.host({
      me: () => ({ outfit: look, job, name: nick() }),
      room: () => { if (playing && !s.me) s.job = job; openCoop(); },
      lobby: drawLobby,
      joined: () => {
        SFX.play('ping');
        if (Net.lobby) return drawLobby();
        byId('coop').hidden = true;
        note('친구가 들어왔다');
      },
      left: id => {
        const gone = s.crew.find(q => q.id === id);
        RE.part(s, id);
        note(`${gone ? RE.nameOf(gone) : ''} 동료의 연결이 끊겼습니다. 같은 코드로 다시 들어올 수 있어요`.trim());
      },
      command: (id, name, args) => RE.command(s, id, name, ...args),
      lost: why => { RE.part(s); note(why); if (!byId('coop').hidden) openCoop(); coopStatus(why); },
      trouble: text => note(`친구 화면에서 오류가 났습니다: ${text}`),
    });
  } catch { coopStatus(NO_LIB); }
}
// 이 기기의 이름표: 끊겼다 다시 들어와도 방장이 같은 가방을 돌려준다
function guestKey() {
  try {
    let key = localStorage.getItem('shell-of-a-life-id');
    if (!key) localStorage.setItem('shell-of-a-life-id', key = Array.from(crypto.getRandomValues(new Uint8Array(12)), n => (n % 36).toString(36)).join(''));
    return key;
  } catch { return ''; } // 저장이 막힌 곳에서는 가방이 이번 접속에만 남는다
}
async function joinRoom() {
  const room = byId('code').value.trim().toUpperCase();
  if (!/^[A-Z2-9]{5}$/.test(room)) return coopStatus('방 코드 5글자를 넣어 주세요');
  SFX.unlock();
  saveNow(); // 내 거점은 그대로 남겨 둔다
  coopStatus('접속 중…');
  try {
    await Net.join(room, look, job, {
      key: guestKey(),
      name: nick(),
      again: () => {
        note('연결이 끊겨 다시 잇는 중…');
        if (Net.lobby) { coopStatus('연결이 끊겨 다시 잇는 중…'); drawn = ''; } // 다시 붙으면 명단과 함께 고쳐 쓴다
      },
      waiting: () => coopStatus('방장을 기다리는 중입니다. 방장이 게임에서 방을 열면 바로 들어갑니다'),
      lobby: () => { if (byId('coop').hidden || byId('lobbyList').hidden) openCoop(); else drawLobby(); },
      world: state => { show(state); note('함께하는 방에 들어왔다'); },
      lost: (why, wasPlaying) => {
        if (!wasPlaying) { openCoop(); return coopStatus(why); }
        playing = false;
        release();
        byId('lostText').textContent = why;
        byId('lost').hidden = false;
      },
    });
  } catch { coopStatus(NO_LIB); }
}
const toTitle = () => location.replace(location.href.split(/[?#]/)[0]);
// 설정 창의 '나가기': 혼자·방장은 저장하고, 방장은 방도 닫는다
function quit() {
  const out = () => {
    if (s.me) { cmd('pause', false); setTimeout(leaveRoom, 150); return; } // 남은 사람이 멈춘 채로 남지 않게
    saveNow();
    leaveRoom();
  };
  const text = s.me ? '방에서 나갈까요? 같은 코드로 다시 들어올 수 있습니다.' : Net.code ? '저장하고 처음 화면으로 나갈까요? 열어 둔 방은 닫힙니다.' : '저장하고 처음 화면으로 나갈까요?';
  UI.ask(text, '나가기', out);
}
function leaveRoom() {
  playing = false;
  Net.stop();
  toTitle();
}
function copyInvite() {
  const web = location.protocol.startsWith('http') && !/^(localhost|127\.|\[::1\])/.test(location.hostname);
  const text = web ? `${location.href.split(/[?#]/)[0]}?room=${Net.code}` : Net.code;
  const done = () => coopStatus(web ? '초대 링크를 복사했습니다' : '방 코드를 복사했습니다');
  Promise.resolve(navigator.clipboard && navigator.clipboard.writeText(text)).then(done, () => coopStatus(text));
}

// ── 키보드 (e.code 를 써서 한글 입력 상태에서도 동작) ──
addEventListener('keydown', e => {
  if (e.target === byId('chatText')) { if (e.code === 'Escape') UI.chatOpen(false); return; } // 글자를 치는 중
  if (!playing && UI.panel && e.code === 'Escape') { if (UI.asking) byId('askNo').click(); else UI.close(); return; }
  if (!byId('coop').hidden) { if (e.code === 'Escape' && !Net.lobby) byId('coop').hidden = true; return; }
  const zoomKey = { Equal: 1, NumpadAdd: 1, Minus: -1, NumpadSubtract: -1, Digit0: 0, Numpad0: 0 }[e.code];
  if (zoomKey !== undefined && playing && !e.ctrlKey && !e.metaKey && !e.altKey) { View.zoom(zoomKey); e.preventDefault(); return; }
  if (!playing || s.over || e.ctrlKey || e.metaKey || e.altKey) return;
  const tab = e.code === 'Tab' && !e.shiftKey; // Shift+Tab 은 버튼 사이 이동으로 남긴다
  if (s.popups.length) {
    if (!e.repeat && (e.code === 'KeyE' || e.code === 'Escape')) byId('popOk').click();
    return;
  }
  if (UI.asking || UI.panel) {
    const same = (UI.panel === 'journal' && e.code === 'KeyJ') || (UI.panel === 'grow' && e.code === 'KeyL') || (UI.panel === 'craft' && e.code === 'KeyC') || (UI.panel === 'bag' && (e.code === 'KeyI' || tab)) || ((UI.panel === 'box' || UI.panel === 'trade') && e.code === 'KeyE');
    if (e.code === 'Escape' || same) { if (!e.repeat) { if (UI.asking) byId('askNo').click(); else UI.close(); } e.preventDefault(); }
    return;
  }
  if (s.paused) { // 멈춘 동안에는 다시 시작과 채팅만
    if (!e.repeat && (e.code === 'KeyP' || e.code === 'Escape')) setPause(false);
    else if ((e.code === 'Enter' || e.code === 'NumpadEnter') && s.crew.length && e.target.tagName !== 'BUTTON') openChat();
    else return;
    e.preventDefault();
    return;
  }
  if (e.target.tagName === 'BUTTON' && (e.code === 'Space' || e.code === 'Enter')) return; // 키보드로 버튼 누르기는 그대로
  if (MOVE[e.code]) keys.add(e.code);
  else if (e.code === 'KeyE' || e.code === 'Space') doIt();
  else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') roll();
  else if (e.code === 'KeyC') UI.open('craft');
  else if (e.code === 'KeyI' || tab) { if (!e.repeat) UI.open('bag'); }
  else if (e.code === 'KeyB') UI.setBuild(!UI.mode.build);
  else if (e.code === 'KeyJ') UI.open('journal');
  else if (e.code === 'KeyL') UI.open('grow');
  else if (e.code === 'KeyV') { // 탈것 타기·내리기
    const k = s.ride ? '' : UI.rideKind(s);
    if (!e.repeat && (s.ride || k)) cmd('ride', k);
  }
  else if (!UI.mode.build && /^Digit[1-9]$/.test(e.code)) { // 도구 들기, 다시 누르면 자동
    const k = UI.beltOrder()[Number(e.code.slice(5)) - 1];
    if (!e.repeat && s.tools[k]) cmd('equip', s.held === k ? '' : k);
  }
  else if (e.code === 'KeyF') cmd('eat');
  else if (e.code === 'KeyT') { if (!e.repeat) cmd('light'); }
  else if (e.code === 'KeyR') { if (UI.mode.build) turnHere(); else if (s.action?.kind === 'sit') cmd('turn', (s.player.x / 16) | 0, (s.player.y / 16) | 0); else cmd('repair'); }
  else if (e.code === 'KeyZ') { if (!e.repeat) nextWeapon(); }
  else if (e.code === 'KeyG') { if (!e.repeat) cmd('ammo'); }
  else if (e.code === 'KeyM') { if (!e.repeat) UI.emotes(); }
  else if (e.code === 'KeyQ') cmd('ping');
  else if (e.code === 'KeyN') { if (!e.repeat) UI.toggleMap(); }
  else if ((e.code === 'Enter' || e.code === 'NumpadEnter') && s.crew.length) openChat();
  else if (UI.mode.build && e.code === 'KeyX') UI.mode.remove = !UI.mode.remove;
  else if (UI.mode.build && e.code === 'Escape') UI.setBuild(false);
  else if (!e.repeat && (e.code === 'KeyP' || e.code === 'Escape')) setPause(true);
  else if (UI.mode.build && /^Digit[1-9]$/.test(e.code)) {
    const b = byId('bbList').children[Number(e.code.slice(5)) - 1];
    if (b) b.click();
  } else return;
  e.preventDefault();
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', release);

// ── 클릭·탭: 대상까지 걸어가서 행동 ──
const T = RE.TILE;
// 눌린 곳과 화면에서 겹치는 것을 고른다. 그림이 위로 솟아 있어 위쪽을 넉넉히 본다
function pick(x, y) {
  const sx = (x - y) * 2, sy = x + y;
  const hit = (wx, wy, half, up, down = 14) => Math.abs(sx - (wx - wy) * 2) < half && sy > wx + wy - up && sy < wx + wy + down;
  const onTile = (i, half, up) => hit(i.tx * T + 8, i.ty * T + 8, half, up, 16);
  const m = s.crew.find(q => q.down && q.inside === s.inside && hit(q.player.x, q.player.y, 36, 36));
  if (m) return { kind: 'revive', at: m.player };
  if (s.inside) {
    const item = s[s.inside].items.find(i => ['bed', 'bench', 'furnace', 'stove', 'mushbed'].includes(i.type) && onTile(i, 32, 48));
    if (item) return { kind: item.type === 'mushbed' ? 'pick' : item.type === 'bed' ? 'bed' : RE.BUILDS[item.type].hold ? 'box' : 'station', ref: item };
    // 벽에 붙은 설비 (빗물통·벽난로·정수 펌프)
    const fixed = RE.fixtures(s).find(f => hit(RE.fixtureX(s, f), 6, 30, 90));
    if (fixed) return { kind: fixed === 'hearth' ? 'hearth' : 'tap' };
    const door = RE.doorIn(s);
    return hit(door.x, door.y, 32, 36, 24) ? { kind: 'exit' } : null;
  }
  const drop = s.crate;
  if (drop && drop.fall <= 0 && hit(drop.x, drop.y, 32, 46)) return { kind: 'crate', ref: drop };
  if (s.dive) {
    for (const [kind, what, w, h] of [['loot', 'chest', 40, 44], ['stair', 'stair', 48, 34], ['climb', 'entry', 52, 100]]) {
      const at = RE.deepSpot(s, what);
      if ((kind !== 'loot' || (s.dive.open && !s.dive.loot)) && hit(at.x, at.y, w, h)) return { kind };
    }
  }
  for (const c of s.caves) {
    const h = RE.mouthAt(c);
    if (hit(h.x, h.y, 40, 32)) return { kind: 'mouth', i: c.i };
  }
  if (s.cat && hit(s.cat.x, s.cat.y, 18, 34)) return { kind: 'cat', ref: s.cat };
  if (s.trader && hit(s.trader.x, s.trader.y, 24, 84)) return { kind: 'trader', ref: s.trader };
  const mob = s.mobs.find(q => hit(q.x, q.y, ART.mobs[q.type].shadow + 6, ART.mobs[q.type].top));
  if (mob) return { kind: 'mob', ref: mob };
  const post = s.builds.find(b => (['bench', 'furnace', 'campfire', 'well', 'purifier', 'cookpot', 'tent', 'campchair'].includes(b.type) || RE.BUILDS[b.type].hold) && onTile(b, 28, 44));
  if (post) return { kind: post.type === 'well' ? 'well' : post.type === 'tent' ? 'tent' : post.type === 'campchair' ? 'sit' : post.type === 'purifier' ? 'purify' : RE.BUILDS[post.type].hold ? 'box' : post.type === 'campfire' && post.fuel < 60 && s.inv.wood >= 2 ? 'fuel' : 'station', ref: post };
  const bed = s.builds.find(b => b.type === 'flowerbed' && !(b.wet > s.t + RE.CYCLE / 2) && onTile(b, 20, 16));
  if (bed) return { kind: 'water', ref: bed };
  const explored = (px, py) => s.explored[((py / T) | 0) * RE.MAP + ((px / T) | 0)];
  // 키 큰 나무는 잎까지 눌린다. 겹치면 앞(아래)쪽 물체를 고른다.
  const size = { oldtree: [44, 134], tree: [32, 112], rock: [26, 40], ore: [26, 40], bush: [24, 34], debris: [30, 34], reed: [18, 52] };
  const node = s.nodes
    .filter(n => !n.gone && hit(n.x, n.y, ...(size[n.type] || [20, 22]), 12) && explored(n.x, n.y))
    .sort((a, b) => b.x + b.y - a.x - a.y)[0];
  if (node) return { kind: 'node', ref: node };
  const wreck = s.ruins.findIndex((r, i) => { // 할 일이 있는 건물(뒤지기·혜택·해체)은 그림 어디를 눌러도 된다
    const o = RE.ruinJob(s, i) && ART.ruins?.[r.kind]?.[0];
    if (!o) return false;
    const half = (RE.RUINS[r.kind].size * T) / 2, cx = r.tx * T + half, cy = r.ty * T + half, top = cx + cy - o.ay;
    return explored(cx, cy) && Math.abs(sx - (cx - cy) * 2) < o.img.width * 0.4 && sy > top && sy < top + o.img.height;
  });
  if (wreck >= 0) return { kind: 'ruin', i: wreck };
  for (const where of ['cabin', 'bunker']) {
    if (!s.known[where]) continue;
    const r = s[where], cx = (r.x + r.w / 2 - r.y - r.h / 2) * 2, cy = r.x + r.w / 2 + r.y + r.h / 2, dx = Math.abs(sx - cx);
    const on = where === 'cabin' && s.cabin.stage >= 2 ? dx < 96 && sy < cy + 48 - dx / 2 && sy > cy - 130 + dx / 2 : dx / 76 + Math.abs(sy - cy) / 40 < 1;
    if (on) return { kind: RE.canEnter(s, where) ? 'enter' : 'site', where };
  }
  const tx = Math.floor(x / T), ty = Math.floor(y / T);
  if (s.water[ty * RE.MAP + tx] && s.held === 'shovel' && s.hydration >= 35 && !RE.groundCheck(s, 'fill', tx, ty) && explored(x, y)) return { kind: 'fill', tx, ty };
  const close = Math.hypot(tx * T + 8 - s.player.x, ty * T + 8 - s.player.y) < 28;
  if (close && explored(x, y)) { // 괭이·삽을 든 채 발치의 땅을 누르면 판다. 먼 곳을 누르면 걸어간다
    const kind = ['till', 'dig'].find(k => !RE.groundCheck(s, k, tx, ty));
    if (kind) return { kind, tx, ty };
  }
  if (s.water[ty * RE.MAP + tx] === RE.WATER && !s.grid.has(ty * RE.MAP + tx) && explored(x, y)) {
    const rod = RE.level(s, 'rod');
    if (s.hydration < (rod ? 60 : 95)) return { kind: 'drink', tx, ty };
    if (rod) return { kind: 'cast', tx, ty };
  }
  return null;
}

const canvas = byId('game');
// ── 확대·축소: 휠, 두 손가락 벌리기, 화면 버튼, + - 0 키 ──
const fingers = new Map();
let spread = 0, wheeled = 0;
const gap = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  if (!e.deltaY || performance.now() - wheeled < 120) return; // 터치패드가 한 번에 여러 단계를 넘기지 않게
  wheeled = performance.now();
  View.zoom(e.deltaY < 0 ? 1 : -1);
}, { passive: false });
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => fingers.delete(e.pointerId));
canvas.addEventListener('pointerdown', e => {
  if (!playing || s.over || s.popups.length || UI.panel || UI.asking) return;
  const mouse = e.pointerType === 'mouse';
  if (e.pointerType === 'touch' && !UI.mode.build) {
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size > 1) { // 벌리기를 시작하면 첫 손가락이 시킨 걸음은 멈춘다
      spread = gap();
      cmd('goal', s.player.x, s.player.y, null);
      return;
    }
  }
  if (UI.mode.build) {
    View.point(e.clientX, e.clientY);
    if (mouse && e.button === 2) return turnHere();
    const tile = View.aim(s);
    buildAt(tile);
    painted = tile;
    trail = { x: e.clientX, y: e.clientY };
    if (!mouse) View.point(null);
    return;
  }
  const at = View.toWorld(e.clientX, e.clientY);
  if (s.fishing) { // 낚시 중에는 어디를 눌러도 당긴다
    cmd('reel');
    return;
  }
  const target = pick(at.x, at.y);
  const to = target ? RE.walkTo(s, target) : at;
  cmd('goal', to.x, to.y, RE.pack(s, target));
});
let painted = null, trail = null; // 끌어서 이어 놓을 때 마지막 칸과 마지막 위치
canvas.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') View.point(e.clientX, e.clientY);
  if (fingers.has(e.pointerId)) {
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2) {
      const d = gap();
      if (d > spread * 1.3 || d < spread / 1.3) { View.zoom(d > spread ? 1 : -1); spread = d; }
      return;
    }
  }
  if (!playing || !(e.buttons & 1) || !UI.mode.build || UI.mode.remove || !RE.BUILDS[UI.mode.type].drag) return;
  const to = { x: e.clientX, y: e.clientY }, from = trail || to;
  trail = to;
  // 빨리 끌면 칸을 건너뛰므로 지나간 선을 잘게 나눠 훑는다
  const n = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 8));
  for (let i = 1; i <= n; i++) {
    View.point(from.x + (to.x - from.x) * i / n, from.y + (to.y - from.y) * i / n);
    const tile = View.aim(s), last = painted || tile;
    painted = tile;
    for (const [tx, ty] of RE.stepsTo(last.tx, last.ty, tile.tx, tile.ty)) { // 대각선으로 끌어도 끊기지 않게 잇는다
      if (!RE.placeCheck(s, UI.mode.type, tx, ty)) cmd('place', UI.mode.type, tx, ty, UI.mode.rot); // 놓을 수 없는 칸은 조용히 지나간다
    }
  }
  if (e.pointerType !== 'mouse') View.point(null);
});
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => { trail = painted = null; });
canvas.addEventListener('pointerleave', () => View.point(null));
canvas.addEventListener('contextmenu', e => e.preventDefault()); // 우클릭은 돌리기에 쓴다

// ── 터치 조이스틱 ──
const joy = byId('joy');
function steer(e) {
  const box = joy.getBoundingClientRect();
  let x = (e.clientX - box.left) / (box.width / 2) - 1;
  let y = (e.clientY - box.top) / (box.height / 2) - 1;
  const len = Math.hypot(x, y);
  if (len > 1) { x /= len; y /= len; }
  joy.firstElementChild.style.transform = `translate(${x * box.width * 0.28}px, ${y * box.height * 0.28}px)`;
  stick.x = len < 0.2 ? 0 : x;
  stick.y = len < 0.2 ? 0 : y;
}
joy.addEventListener('pointerdown', e => { joy.setPointerCapture(e.pointerId); steer(e); });
joy.addEventListener('pointermove', e => { if (joy.hasPointerCapture(e.pointerId)) steer(e); });
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  joy.addEventListener(type, () => { stick.x = stick.y = 0; joy.firstElementChild.style.transform = ''; });
}

const act = byId('act');
act.addEventListener('pointerdown', e => {
  e.preventDefault();
  act.setPointerCapture(e.pointerId);
  held = !UI.mode.build && !s.fishing;
  doIt();
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) act.addEventListener(type, () => { held = false; });
act.addEventListener('click', e => { if (e.detail === 0) doIt(); }); // 키보드 활성화
act.addEventListener('contextmenu', e => e.preventDefault()); // 길게 누르기 메뉴 방지

const dodgeBtn = byId('dodge');
dodgeBtn.addEventListener('pointerdown', e => { e.preventDefault(); roll(); });
dodgeBtn.addEventListener('click', e => { if (e.detail === 0) roll(); }); // 키보드 활성화
dodgeBtn.addEventListener('contextmenu', e => e.preventDefault());

// ── 버튼 ──
const onTap = (id, fn) => byId(id).addEventListener('click', e => { fn(); if (e.detail) byId(id).blur(); });
onTap('zoomIn', () => View.zoom(1));
onTap('zoomOut', () => View.zoom(-1));
onTap('craftBtn', () => UI.open('craft'));
onTap('buildBtn', () => UI.setBuild(true));
onTap('bagBtn', () => UI.open('bag'));
onTap('goal', () => UI.open('journal'));
onTap('growBtn', () => UI.open('grow'));
onTap('eat', () => cmd('eat'));
onTap('lightBtn', () => cmd('light'));
document.addEventListener('click', e => { if (e.target.closest?.('button')) SFX.play('click'); });
// 초대 링크로 바로 들어오면 버튼을 누른 적이 없다: 첫 손길에 소리를 켠다
for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => SFX.unlock(), { once: true });
// 휴대폰에서 다른 앱에 다녀오면 접속 서버에 바로 다시 붙는다
document.addEventListener('visibilitychange', () => { if (!document.hidden) Net.wake(); });
byId('cheat').hidden = true;
if (cheatKey) crypto.subtle?.digest('SHA-256', new TextEncoder().encode(cheatKey)).then(h => {
  cheating = [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('') === CHEAT_PRINT;
  byId('cheat').hidden = !cheating;
});
onTap('cheatBtn', () => { byId('cheatList').hidden = !byId('cheatList').hidden; });
for (const b of byId('cheatList').children) {
  b.addEventListener('click', () => {
    if (!cheating) return;
    if (s.me || guest()) return note('남의 방에서는 치트를 쓸 수 없다');
    if (b.dataset.cheat === 'god') { god = !god; b.setAttribute('aria-pressed', god); }
    else RE.cheat(s, b.dataset.cheat);
    b.blur();
  });
}
onTap('repair', () => cmd('repair', byId('repair').dataset.base));
onTap('repair2', () => cmd('repair', byId('repair2').dataset.base));
onTap('ping', () => cmd('ping'));
onTap('restart', () => (s.me ? leaveRoom() : fresh()));
onTap('keep', () => { cmd('keep'); release(); saveNow(); }); // 끝 화면은 s.over 가 풀리면 닫힌다
onTap('popOk', () => { byId('popOk').disabled = true; cmd('ok'); release(); saveNow(); });
onTap('coopBtn', openCoop);
onTap('room', openCoop);
onTap('hostBtn', hostRoom);
onTap('lobbyBtn', readyOrStart);
onTap('joinBtn', joinRoom);
onTap('copyBtn', copyInvite);
onTap('stopBtn', () => { Net.stop(); RE.part(s); byId('coop').hidden = true; note('방을 닫았다'); });
onTap('coopClose', () => { if (Net.role === 'guest' && !s.me) Net.stop(); byId('coop').hidden = true; });
onTap('lostOk', toTitle);
byId('code').addEventListener('keydown', e => { if (e.key === 'Enter') joinRoom(); });
onTap('continueBtn', resume);
onTap('startBtn', () => {
  if (byId('continueBtn').hidden) fresh();
  else UI.ask('이어하기 기록이 사라지고 처음부터 시작합니다. 칸에 저장한 기록은 남습니다.', '새로 시작', fresh);
});
onTap('loadBtn', loadSlots);
onTap('saveBtn', saveSlots);
onTap('slotBtn', loadSlots);
onTap('chatBtn', () => (byId('chatForm').hidden ? openChat() : UI.chatOpen(false)));
onTap('chatClose', () => UI.chatOpen(false));
onTap('emoteBtn', () => UI.emotes());
byId('emotes').addEventListener('click', e => {
  const b = e.target.closest('[data-emote]');
  if (!b) return;
  cmd('emote', b.dataset.emote);
  UI.emotes(false);
});
onTap('pauseBtn', () => setPause(true));
onTap('pauseInvite', openCoop);
onTap('mapBtn', UI.toggleMap);
onTap('mendBtn', () => cmd('mendAll'));
onTap('resumeBtn', () => setPause(false));
onTap('pauseSave', saveSlots);
onTap('pauseLoad', loadSlots);
onTap('quitBtn', quit);
byId('chatForm').addEventListener('submit', e => {
  e.preventDefault();
  const text = byId('chatText').value;
  if (text.trim()) cmd('chat', text);
  UI.chatOpen(false);
});

UI.init(() => s, { fresh, cmd, coop: openCoop, quit: leaveRoom, outfit: i => { setLook(i); cmd('outfit', i); }, level: i => { setLevel(i); cmd('diff', i); } });
const saved = RE.load(store.get());
{ // 저장된 거점의 옷 > 지난번에 고른 캐릭터
  let kept = 0;
  try { kept = Number(localStorage.getItem(LOOK_KEY)) || 0; } catch { /* 처음 값 */ }
  setLook(saved ? saved.outfit : kept);
}
{ // 저장된 직업 > 지난번에 고른 직업
  const marks = { guard: 'long1', hunter: 'bow1', medic: 'bandage', maker: 'hammer1' };
  for (const box of document.querySelectorAll('.jobs')) {
    box.innerHTML = Object.entries(RE.JOBS).map(([id, j]) => `<button type="button" class="secondary" data-job="${id}" aria-pressed="false"><span class="ico" aria-hidden="true" style="background-image:url(${ART[marks[id]].toDataURL()})"></span>${j.name}</button>`).join('');
  }
  for (const b of document.querySelectorAll('[data-job]')) b.addEventListener('click', () => setJob(b.dataset.job));
  let kept = '';
  try { kept = localStorage.getItem(JOB_KEY); } catch { /* 처음 값 */ }
  setJob(saved?.job || kept);
}
{ // 저장된 거점의 난이도 > 지난번에 고른 난이도
  let kept = null;
  try { kept = localStorage.getItem(LEVEL_KEY); } catch { /* 처음 값 */ }
  setLevel(saved ? saved.diff : kept === null ? 1 : Number(kept));
}
for (const b of document.querySelectorAll('#startLevel button')) b.addEventListener('click', () => setLevel(Number(b.dataset.level)));

for (const b of document.querySelectorAll('[data-sex]')) {
  const sex = Number(b.dataset.sex);
  b.firstElementChild.style.backgroundImage = `url(${ART.player[sex * 3].front.idle[0].toDataURL()})`;
  b.addEventListener('click', () => setLook(sex * 3 + (look % 3)));
}
const invited = new URLSearchParams(location.search).get('room');
if (invited) {
  byId('code').value = invited.toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 5);
  openCoop();
  joinRoom(); // 초대 링크는 누를 것 없이 들어간다. 캐릭터·직업은 대기실에서 고른다
}
byId('loadBtn').hidden = !SLOTS.some(i => slotRow(i).used);
byId('langBtn').textContent = I18n.lang === 'en' ? '한국어' : 'English';
byId('langBtn').onclick = () => { const u = new URL(location.href); u.searchParams.set('lang', I18n.lang === 'en' ? 'ko' : 'en'); location.replace(u); };
if (saved) {
  byId('continueBtn').hidden = false;
  byId('startBtn').textContent = '새로 시작';
  byId('startBtn').classList.replace('primary', 'secondary');
}

if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
addEventListener('touchstart', () => document.body.classList.add('touch'), { once: true, passive: true });
// 조이스틱·행동 버튼은 하단 HUD 바로 위에 둔다
new ResizeObserver(() => {
  document.documentElement.style.setProperty('--bottom', `${byId('bottom').offsetHeight}px`);
}).observe(byId('bottom'));
addEventListener('pagehide', saveNow);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });

const ACT_LABEL = { pick: '따기', mouth: '들어가기', loot: '열기', stair: '내려가기', climb: '올라가기', enter: '들어가기', exit: '나가기', fuel: '장작', station: '제작', box: '상자', tent: '잠자기', sit: '쉬기', purify: '정수', crate: '열기', drink: '마시기', tap: '마시기', hearth: '요리' };
function actLabel() {
  if (UI.mode.build) return UI.mode.remove ? '치우기' : '놓기';
  const tg = RE.nearby(s);
  return !tg ? '행동' : ACT_LABEL[tg.kind] || (tg.label.length <= 5 ? tg.label : '행동');
}

let last = performance.now();
function step(now) {
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); // 시간이 거꾸로 가지 않게
  last = now;
  if (playing && s.me) { // 손님: 조작을 보내고, 받은 모습을 따라간다
    const move = input();
    Net.steer(move, held && !UI.panel, dt);
    RE.follow(s, dt, move);
  } else if (playing && !guest() && !Net.lobby && (Net.linked || (!UI.panel && !UI.asking && byId('coop').hidden))) { // 함께할 때는 창을 열어도 시간은 간다 (대기실은 멈춤)
    if (held && !UI.panel) cmd('hold');
    const others = Net.inputs;
    others.forEach((m, i) => { if (m.held) RE.command(s, i + 1, 'hold'); });
    if (!View.frozen()) RE.update(s, dt, input(), others); // 치명타 순간 멈칫
    if (god && !s.over) RE.cheat(s, 'heal');
    if ((saveIn -= dt) <= 0) { saveIn = 5; saveNow(); }
  }
  if (playing) {
    if (!s.over) ended = false;
    else if (!ended) { // 이기면 이어 할 수 있게 저장, 지면 기록을 지운다
      ended = true;
      release();
      UI.setBuild(false);
      if (!s.me) { if (s.over.win) saveNow(); else store.drop(); }
    }
  }
  Net.share(s, dt);
  return dt;
}
let framed = 0; // 마지막으로 화면을 그린 때
let offline = false; // 방장이 접속 서버와 끊겼나
function frame(now) {
  requestAnimationFrame(frame); // 먼저 예약한다: 오류 한 번으로 화면이 영영 멈추지 않게
  framed = performance.now();
  const dt = step(now);
  document.body.classList.toggle('coop', playing && !!s.crew.length);
  byId('room').hidden = !Net.code && !(playing && !s.me); // 방이 없으면 여기서 친구를 부른다
  const cut = Net.role === 'host' && !!Net.code && !Net.online; // 접속 서버와 끊긴 동안에는 화면의 코드로 못 들어온다
  if (cut !== offline) {
    offline = cut;
    drawn = '';
    coopStatus(cut ? '접속 서버와 끊겼습니다. 다시 잇는 중이라 지금은 이 코드로 들어올 수 없습니다' : '다시 연결됐습니다');
    if (!cut) drawLobby();
  }
  const room = I18n.tr(cut ? '방 다시 잇는 중…' : Net.code ? `방 ${Net.code}` : '친구 초대');
  if (byId('room').textContent !== room) byId('room').textContent = room;
  if (playing && document.body.classList.contains('touch')) {
    const text = I18n.tr(actLabel());
    if (act.textContent !== text) act.textContent = text;
  }
  View.render(s, dt, playing, look >= 3);
}
requestAnimationFrame(frame);
// 오류는 화면에 알리고 마지막 것을 남겨 둔다 (원인을 찾을 수 있게)
let reported = '';
addEventListener('error', e => {
  const text = `${e.message} (${String(e.filename).split('/').pop()}:${e.lineno})`;
  if (text === reported) return;
  reported = text;
  try { localStorage.setItem('shell-of-a-life-error', `${new Date().toISOString()} ${text}`); } catch { /* 저장 없이 진행 */ }
  note(`오류가 났습니다: ${text}`);
  Net.report(text); // 친구 화면에서 난 것은 방장도 봐야 원인을 찾는다
});
// 창이 가려지면 화면 갱신이 멈춘다. 둘이 할 때는 워커 타이머가 이어받아 상대가 멈추지 않게 한다
try {
  const ticker = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 50)'], { type: 'text/javascript' })));
  ticker.onmessage = () => {
    if (!Net.linked || performance.now() - framed <= 200) return;
    step(performance.now());
    for (const e of s.fx) if (e.type === 'chat') UI.chat(s, e); // 창을 가린 동안 온 말은 남긴다
    s.fx.length = 0;
  };
} catch { /* 워커가 막힌 환경에서는 창을 띄워 둔 동안만 */ }
document.body.classList.remove('loading');

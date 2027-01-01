'use strict';
// 함께하기(최대 4명). 방장 컴퓨터가 게임을 돌리고, 손님은 조작을 보내고 결과를 받는다.
// PeerJS 무료 중계 서버로 서로를 찾은 뒤 직접 연결한다. 라이브러리는 함께하기를 누를 때만 받는다.
const Net = (() => {
  const LIB = 'https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js';
  const HASH = 'sha384-x0YgkOr/3UOZP2CRDxGW9e0Q+2Qjyr3uJrm4xU32Y7ZCNAo7Cc7bjhrZMi/dwczu';
  const PREFIX = 'shell-of-a-life-', LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // 헷갈리는 글자는 뺐다
  const PROTO = 15, SILENT = 12000, GUESTS = 3, TRIES = 24; // 이만큼 소식이 없으면 끊긴 것으로 본다. 다시 잇기는 2분쯤 (방장이 다른 앱에 다녀오는 동안)
  const WAITS = 40; // 초대받은 친구가 방장이 방을 열기를 기다리는 횟수 (3초씩, 2분)
  // 방 코드는 이 기기에 기억한다: 새로고침해도 이미 보낸 초대 링크가 통한다
  const CODE_KEY = 'shell-of-a-life-room';
  const fresh = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), n => LETTERS[n % LETTERS.length]).join('');
  const kept = () => { try { const c = localStorage.getItem(CODE_KEY); return /^[A-Z2-9]{5}$/.test(c) ? c : ''; } catch { return ''; } };
  const keep = c => { try { if (!kept()) localStorage.setItem(CODE_KEY, c); } catch { /* 저장이 막힌 곳에서는 매번 새 코드 */ } };
  // 직접 연결이 막힌 망(휴대폰 데이터, 회사 와이파이)은 중계(TURN)가 있어야 붙는다. PeerJS 기본 TURN 은 없어진 주소라 쓰지 않는다
  const TURN = [
    { urls: 'stun:stun.relay.metered.ca:80' },
    { urls: 'turn:global.relay.metered.ca:80', username: 'aba7072f70bd70d301dc6256', credential: 'THAa/7wzzZb8HgwH' },
    { urls: 'turn:global.relay.metered.ca:80?transport=tcp', username: 'aba7072f70bd70d301dc6256', credential: 'THAa/7wzzZb8HgwH' },
    { urls: 'turn:global.relay.metered.ca:443', username: 'aba7072f70bd70d301dc6256', credential: 'THAa/7wzzZb8HgwH' },
    { urls: 'turns:global.relay.metered.ca:443?transport=tcp', username: 'aba7072f70bd70d301dc6256', credential: 'THAa/7wzzZb8HgwH' },
  ];
  const OPTIONS = { config: { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }, ...TURN] } };
  // 올릴 때마다 바뀌는 ?v= 값. 새로고침 안 한 옛 화면이 붙으면 새 물건을 못 그린다
  const BUILD = typeof document === 'undefined' ? '' : document.currentScript?.src.split('?')[1] || '';
  let peer = null, conn = null, role = null, code = '', on = {}, drop = () => {};
  const links = new Map(); // 방장: 연결 → { c, id, input, outfit, job, sent, queue, heard }. conn 은 손님이 방장에게 건 것
  let world = null, wait = 0, heard = 0, state = null, last = '', again = 0, ticked = 0;
  const still = () => ({ x: 0, y: 0, held: false });
  let lobby = null; // 시작 전 대기실. 방장: true, 손님: 받은 { players, you }
  const called = v => String(v || '').trim().slice(0, 8); // 상대가 보낸 이름은 짧게 자른다
  const roster = () => [{ ...on.me(), ready: true }, ...[...links.values()].map(l => ({ outfit: l.outfit, job: l.job, name: l.name, ready: l.ready }))];

  const load = () => (window.Peer ? Promise.resolve() : new Promise((ok, no) => {
    const el = document.createElement('script');
    Object.assign(el, { src: LIB, integrity: HASH, crossOrigin: 'anonymous', onload: ok, onerror: () => { el.remove(); no(new Error('lib')); } });
    document.head.append(el);
  }));
  const send = (msg, c = conn) => { if (c && c.open) c.send(JSON.stringify(msg)); };
  // 상대가 보낸 글자는 태그가 되지 못하게 바꾼다
  const read = text => { try { return JSON.parse(text, (k, v) => (typeof v === 'string' ? v.replace(/</g, '‹') : v)); } catch { return null; } };
  const axis = v => Math.max(-1, Math.min(1, Number(v) || 0));
  const revive = me => me.on('disconnected', () => setTimeout(() => { if (peer === me && !me.destroyed && me.disconnected) me.reconnect(); }, 2000));

  // 알리고 끊는다: 받은 쪽은 다시 붙지 않는다
  const bye = (c, why) => { send({ t: 'bye', why }, c); c.close({ flush: true }); };
  // 화면이 통째로 멈췄다 깨면(휴대폰에서 다른 앱) 그동안 온 소식을 아직 못 읽은 것이라, 침묵 시간을 새로 센다
  function woke() {
    const now = performance.now(), slept = now - ticked > 3000;
    ticked = now;
    if (!slept) return;
    heard = now;
    for (const l of links.values()) l.heard = now;
  }
  function stop() {
    const p = peer, friends = role === 'host' ? [...links.keys()] : [];
    peer = conn = role = world = state = lobby = null;
    code = last = '';
    links.clear();
    for (const c of friends) bye(c, '방장이 방을 닫았습니다');
    if (p) p.destroy();
  }

  // ── 방장 ──
  function lose(c) {
    const l = links.get(c);
    if (!l) return;
    links.delete(c);
    if (l.id) on.left(l.id); // 아직 번호를 못 받은 손님은 게임에 없다
    else if (lobby) on.lobby();
  }
  function hear(c, m, me) {
    if (peer !== me || !m) return;
    let l = links.get(c);
    if (m.t === 'hello') {
      if (l) return;
      const key = String(m.key || '');
      for (const o of [...links.values()]) if (key && o.key === key) { bye(o.c, '다른 곳에서 다시 들어왔습니다'); lose(o.c); } // 다시 들어옴: 옛 자리를 비운다
      if (links.size >= GUESTS) { // 새로고침하고 바로 다시 온 손님 자리를 비운다
        const gone = [...links.values()].find(o => performance.now() - o.heard > 3000);
        if (gone) { gone.c.close(); lose(gone.c); }
      }
      const no = links.size >= GUESTS ? '방이 가득 찼습니다 (최대 4명)' : m.v !== PROTO || (m.build || '') !== BUILD ? '게임 버전이 다릅니다. 모두 새로고침해 주세요' : null;
      if (no) return send({ t: 'no', why: no }, c);
      links.set(c, { c, key, id: 0, input: still(), outfit: m.outfit, job: String(m.job || ''), name: called(m.name), ready: false, sent: {}, queue: [], heard: performance.now() });
      return on.joined();
    }
    if (!l) return;
    l.heard = performance.now();
    if (lobby && m.t === 'ready') { l.ready = !!m.ready; on.lobby(); }
    else if (lobby && m.t === 'pick') { Object.assign(l, { outfit: m.outfit, job: String(m.job || ''), name: called(m.name) }); on.lobby(); }
    else if (m.t === 'in') l.input = { x: axis(m.x), y: axis(m.y), held: !!m.held };
    else if (m.t === 'err') on.trouble?.(String(m.text).slice(0, 200));
    else if (m.t === 'cmd' && l.id && Array.isArray(m.args) && m.args.length < 6) { on.command(l.id, m.name, m.args); wait = 0; } // 누른 결과는 다음 차례를 기다리지 않고 보낸다
  }
  async function host(handlers) {
    await load();
    stop();
    on = handlers;
    role = 'host';
    lobby = true; // 게임 중에 불러도 대기실부터. 시작한 뒤에 온 친구는 바로 들어온다
    open(kept() || fresh(), 0);
  }
  function open(room, tries) {
    const me = peer = new Peer(PREFIX + room, OPTIONS);
    me.on('open', () => { if (peer === me && !code) { code = room; keep(room); on.room(room); } }); // 다시 이어질 때도 open 이 온다
    me.on('connection', c => {
      c.on('data', text => hear(c, read(text), me));
      c.on('close', () => lose(c));
    });
    me.on('error', e => {
      // 열린 방은 오류 하나로 없애지 않는다: 친구 한 명의 접속 실패(webrtc), 휴대폰에서 앱을 넘길 때의 잠깐 끊김. 접속 도구가 아예 닫혔을 때만
      if (peer !== me || e.type === 'peer-unavailable' || (code && !me.destroyed)) return;
      if (e.type === 'unavailable-id' && tries < 6) { // 방금 새로고침해 서버가 옛 방을 아직 붙잡고 있거나, 다른 탭이 그 코드를 쓴다
        me.destroy();
        setTimeout(() => { if (peer === me) open(tries < 2 ? room : fresh(), tries + 1); }, 2000);
        return;
      }
      stop();
      on.lost(`방을 열지 못했습니다 (${e.type})`);
    });
    revive(me);
  }
  function start() { // 모두 준비했을 때만
    if (role !== 'host' || !lobby || [...links.values()].some(l => !l.ready)) return false;
    lobby = null;
    return true;
  }
  // 매 프레임: 바뀐 것만 1초에 15번
  function share(s, dt) {
    woke();
    if (role === 'guest') return beat(dt);
    if (role !== 'host' || !links.size) return;
    for (const l of [...links.values()]) if (performance.now() - l.heard > SILENT) { l.c.close(); lose(l.c); }
    if (lobby) { // 대기실: 명단만 돌린다
      if ((wait -= dt) > 0) return;
      wait = 0.3;
      const players = roster();
      let you = 0;
      for (const l of links.values()) send({ t: 'lobby', players, you: ++you }, l.c);
      return;
    }
    if (world !== s) { // 새 게임: 모두 다시 앉힌다
      for (const l of links.values()) {
        const old = world && world.crew.find(q => q.id === l.id);
        if (old) l.outfit = old.outfit; // 갈아입은 옷은 유지
        l.id = 0;
      }
      world = s;
      wait = 0;
    }
    for (const l of links.values()) {
      if (l.id || !(l.id = RE.join(s, l.outfit, l.job, l.key))) continue;
      l.sent = {};
      l.queue = [];
      send({ t: 'world', seed: s.seed, map: s.map, id: l.id }, l.c);
    }
    for (const l of links.values()) l.queue.push(...s.fx);
    if ((wait -= dt) > 0) return;
    wait = 1 / 15;
    for (const l of links.values()) {
      if (!l.id || (l.c.dataChannel && l.c.dataChannel.bufferedAmount > 256000)) continue; // 밀리면 건너뛴다
      const now = RE.snapshot(s, l.id), d = {};
      for (const k in now) {
        const text = JSON.stringify(now[k]);
        if (l.sent[k] !== text) { l.sent[k] = text; d[k] = now[k]; }
      }
      send({ t: 'snap', d, fx: l.queue.splice(0) }, l.c);
    }
  }

  // ── 손님 ──
  async function join(room, look, job, handlers) {
    await load();
    stop();
    on = handlers;
    role = 'guest';
    const me = peer = new Peer(undefined, OPTIONS);
    let tries = 0, retry = 0, waits = 0, timer = 0;
    const fail = why => {
      if (peer !== me) return;
      const playing = !!state;
      stop();
      on.lost(why, playing);
    };
    drop = () => redial();
    const arm = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (state || lobby) return;
        fail(me.open ? '방에 연결하지 못했습니다. 방장이 게임 화면을 켜 두었는지 확인하고, 안 되면 같은 와이파이에서 다시 시도해 주세요' : '접속 서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요');
      }, 20000);
    };
    arm();
    const dial = () => {
      const c = me.connect(PREFIX + room, { reliable: true });
      if (!c) return; // 중계 서버에 아직 못 붙었다
      conn = c;
      c.on('open', () => { if (conn !== c) return; heard = performance.now(); send({ t: 'hello', v: PROTO, build: BUILD, outfit: look, job, name: handlers.name, key: handlers.key }); });
      c.on('data', text => {
        const m = read(text);
        if (peer !== me || conn !== c || !m) return;
        heard = performance.now();
        if (m.t === 'no' || m.t === 'bye') fail(m.why);
        else if (m.t === 'lobby' && !state && Array.isArray(m.players)) {
          clearTimeout(timer);
          clearTimeout(retry);
          tries = 0;
          code = room;
          lobby = { players: m.players, you: m.you };
          on.lobby(lobby);
        } else if (m.t === 'world') {
          clearTimeout(timer);
          clearTimeout(retry);
          tries = 0;
          lobby = null;
          code = room;
          state = RE.create(Number(m.seed) >>> 0, m.map === 1 ? 1 : 2);
          state.me = state.id = [1, 2, 3].includes(m.id) ? m.id : 1; // 내 번호
          on.world(state);
        } else if (m.t === 'snap' && state) {
          RE.apply(state, m.d);
          state.fx.push(...m.fx);
          if (state.fx.length > 60) state.fx.splice(0, state.fx.length - 60);
        }
      });
      c.on('close', () => { if (conn === c) redial(); });
    };
    // 게임 중이나 대기실에서 끊기면 같은 방에 다시 붙는다. 몇 번 해도 안 되면 알려 준다
    function redial() {
      if (peer !== me) return;
      if ((!state && !lobby) || tries >= TRIES || me.destroyed) return fail('방장과 연결이 끊겼습니다');
      tries++;
      const old = conn;
      conn = null;
      old?.close();
      clearTimeout(retry);
      on.again?.();
      retry = setTimeout(() => {
        if (peer !== me) return;
        if (me.disconnected) me.reconnect();
        dial();
        retry = setTimeout(redial, 4000);
      }, 1000);
    }
    me.on('open', () => { if (peer === me && !conn && !tries) dial(); });
    me.on('error', e => {
      if (peer !== me || tries || conn?.open) return;
      if (e.type !== 'peer-unavailable') return fail(`연결에 문제가 생겼습니다 (${e.type})`);
      // 방장이 아직 방을 안 열었거나 휴대폰에서 다른 앱에 가 있다: 2분쯤 다시 걸며 기다린다
      if (state || lobby || waits >= WAITS) return fail('그 코드의 방이 없습니다. 방장이 게임 화면을 켜 두었는지 확인해 주세요');
      waits++;
      on.waiting?.();
      conn = null;
      arm();
      clearTimeout(retry);
      retry = setTimeout(() => { if (peer === me) dial(); }, 3000);
    });
    revive(me);
  }
  function beat(dt) { // 손님: 대기실에서는 조작이 없으니 살아 있다고 알린다
    if (!lobby || state || !conn?.open) return; // 다시 잇는 동안은 기다린다
    if (performance.now() - heard > SILENT) return drop();
    if ((wait -= dt) > 0) return;
    wait = 1;
    send({ t: 'hi' });
  }
  function steer(move, held, dt) { // 바뀌면 바로, 아니면 1초에 10번
    woke();
    if (role !== 'guest' || !state || !conn?.open) return;
    if (performance.now() - heard > SILENT) return drop();
    const text = `${move.x.toFixed(2)},${move.y.toFixed(2)},${held}`;
    again -= dt;
    if (text === last && again > 0) return;
    last = text;
    again = 0.1;
    send({ t: 'in', x: move.x, y: move.y, held });
  }

  return {
    host, join, stop, share, steer, start,
    ready: v => send({ t: 'ready', ready: !!v }),
    pick: (outfit, job, name) => send({ t: 'pick', outfit, job, name }),
    get lobby() { return !lobby || !peer ? null : role === 'host' ? { players: roster(), you: 0 } : lobby; },
    command: (name, args) => send({ t: 'cmd', name, args }),
    report: text => { if (role === 'guest') send({ t: 'err', text }); },
    // 방장: 1~3번 손님의 걸음과 누름
    get inputs() { return [1, 2, 3].map(id => [...links.values()].find(l => l.id === id)?.input || still()); },
    get role() { return role; },
    get code() { return code; },
    get online() { return !!peer && !peer.disconnected; }, // 중계 서버에 붙어 있나. 아니면 새 친구가 코드로 못 찾는다
    wake: () => { if (peer && !peer.destroyed && peer.disconnected) peer.reconnect(); },
    get linked() { return !!conn || links.size > 0; },
  };
})();

'use strict';
// 둘이 하기. 방장 컴퓨터가 게임을 돌리고, 손님은 조작을 보내고 결과를 받는다.
// PeerJS 무료 중계 서버로 서로를 찾은 뒤 직접 연결한다. 라이브러리는 함께하기를 누를 때만 받는다.
const Net = (() => {
  const LIB = 'https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js';
  const HASH = 'sha384-x0YgkOr/3UOZP2CRDxGW9e0Q+2Qjyr3uJrm4xU32Y7ZCNAo7Cc7bjhrZMi/dwczu';
  const PREFIX = 'ruin-ember-', LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // 헷갈리는 글자는 뺐다
  const PROTO = 3, SILENT = 12000; // 이만큼 소식이 없으면 끊긴 것으로 본다
  let peer = null, conn = null, role = null, code = '', on = {}, drop = () => {};
  let mate = { x: 0, y: 0, held: false }, outfit = 3, world = null, sent = {}, queue = [], wait = 0, heard = 0, state = null, last = '', again = 0;

  const load = () => (window.Peer ? Promise.resolve() : new Promise((ok, no) => {
    const el = document.createElement('script');
    Object.assign(el, { src: LIB, integrity: HASH, crossOrigin: 'anonymous', onload: ok, onerror: () => { el.remove(); no(new Error('lib')); } });
    document.head.append(el);
  }));
  const send = msg => { if (conn && conn.open) conn.send(JSON.stringify(msg)); };
  // 상대가 보낸 글자는 태그가 되지 못하게 바꾼다
  const read = text => { try { return JSON.parse(text, (k, v) => (typeof v === 'string' ? v.replace(/</g, '‹') : v)); } catch { return null; } };
  const axis = v => Math.max(-1, Math.min(1, Number(v) || 0));
  // 연결이 살아 있으면 중계 서버 쪽 문제는 넘긴다
  const harmless = e => conn && conn.open && ['network', 'server-error', 'socket-error', 'socket-closed', 'disconnected'].includes(e.type);
  const revive = me => me.on('disconnected', () => setTimeout(() => { if (peer === me && !me.destroyed && me.disconnected) me.reconnect(); }, 2000));

  function stop() {
    const p = peer;
    peer = conn = role = world = state = null;
    code = last = '';
    mate = { x: 0, y: 0, held: false };
    sent = {};
    queue = [];
    if (p) p.destroy();
  }

  // ── 방장 ──
  function lose() {
    if (!conn) return;
    conn = world = null;
    mate = { x: 0, y: 0, held: false };
    on.left();
  }
  function hear(c, m, me) {
    if (peer !== me || !m) return;
    if (m.t === 'hello') {
      if (conn && conn !== c && performance.now() - heard > 3000) lose(); // 새로고침하고 바로 다시 온 손님
      const no = conn && conn !== c ? '이미 둘이 하고 있는 방입니다' : m.v !== PROTO ? '게임 버전이 다릅니다. 둘 다 새로고침해 주세요' : null;
      if (no) return c.send(JSON.stringify({ t: 'no', why: no }));
      conn = c;
      outfit = m.outfit;
      world = null;
      heard = performance.now();
      return on.joined();
    }
    if (c !== conn) return;
    heard = performance.now();
    if (m.t === 'in') mate = { x: axis(m.x), y: axis(m.y), held: !!m.held };
    else if (m.t === 'cmd' && Array.isArray(m.args) && m.args.length < 6) on.command(m.name, m.args);
  }
  async function host(handlers) {
    await load();
    stop();
    on = handlers;
    role = 'host';
    const room = Array.from(crypto.getRandomValues(new Uint8Array(5)), n => LETTERS[n % LETTERS.length]).join('');
    const me = peer = new Peer(PREFIX + room);
    me.on('open', () => { if (peer === me) { code = room; on.room(room); } });
    me.on('connection', c => {
      c.on('data', text => hear(c, read(text), me));
      c.on('close', () => { if (c === conn) lose(); });
    });
    me.on('error', e => {
      if (peer !== me || harmless(e) || e.type === 'peer-unavailable') return;
      stop();
      on.lost(`방을 열지 못했습니다 (${e.type})`);
    });
    revive(me);
  }
  // 매 프레임: 바뀐 것만 1초에 15번
  function share(s, dt) {
    if (role !== 'host' || !conn) return;
    if (performance.now() - heard > SILENT) { conn.close(); return lose(); }
    if (world !== s) { // 새 손님이거나 새 게임
      if (world && world.mate) outfit = world.mate.outfit; // 갈아입은 옷은 유지
      world = s;
      if (!s.mate) RE.join(s, outfit);
      sent = {};
      queue = [];
      wait = 0;
      send({ t: 'world', seed: s.seed, map: s.map });
    }
    queue.push(...s.fx);
    if ((wait -= dt) > 0) return;
    wait = 1 / 15;
    if (conn.dataChannel && conn.dataChannel.bufferedAmount > 256000) return; // 밀리면 건너뛴다
    const now = RE.snapshot(s), d = {};
    for (const k in now) {
      const text = JSON.stringify(now[k]);
      if (sent[k] !== text) { sent[k] = text; d[k] = now[k]; }
    }
    send({ t: 'snap', d, fx: queue.splice(0) });
  }

  // ── 손님 ──
  async function join(room, look, handlers) {
    await load();
    stop();
    on = handlers;
    role = 'guest';
    const me = peer = new Peer();
    const fail = why => {
      if (peer !== me) return;
      const playing = !!state;
      stop();
      on.lost(why, playing);
    };
    drop = fail;
    const timer = setTimeout(() => { if (!state) fail('연결하지 못했습니다. 코드를 확인하고 다시 시도해 주세요'); }, 20000);
    me.on('open', () => {
      if (peer !== me || conn) return;
      conn = me.connect(PREFIX + room, { reliable: true });
      conn.on('open', () => { heard = performance.now(); send({ t: 'hello', v: PROTO, outfit: look }); });
      conn.on('data', text => {
        const m = read(text);
        if (peer !== me || !m) return;
        heard = performance.now();
        if (m.t === 'no') fail(m.why);
        else if (m.t === 'world') {
          clearTimeout(timer);
          code = room;
          state = RE.create(Number(m.seed) >>> 0, m.map === 1 ? 1 : 2);
          state.me = 1;
          on.world(state);
        } else if (m.t === 'snap' && state) {
          RE.apply(state, m.d);
          state.fx.push(...m.fx);
          if (state.fx.length > 60) state.fx.splice(0, state.fx.length - 60);
        }
      });
      conn.on('close', () => fail('방장과 연결이 끊겼습니다'));
    });
    me.on('error', e => { if (!harmless(e)) fail(e.type === 'peer-unavailable' ? '그 코드의 방이 없습니다' : `연결에 문제가 생겼습니다 (${e.type})`); });
    revive(me);
  }
  function steer(move, held, dt) { // 바뀌면 바로, 아니면 1초에 10번
    if (role !== 'guest' || !state) return;
    if (performance.now() - heard > SILENT) return drop('방장과 연결이 끊겼습니다');
    const text = `${move.x.toFixed(2)},${move.y.toFixed(2)},${held}`;
    again -= dt;
    if (text === last && again > 0) return;
    last = text;
    again = 0.1;
    send({ t: 'in', x: move.x, y: move.y, held });
  }

  return {
    host, join, stop, share, steer,
    command: (name, args) => send({ t: 'cmd', name, args }),
    get role() { return role; },
    get code() { return code; },
    get linked() { return !!conn; },
    get input() { return mate; },
  };
})();

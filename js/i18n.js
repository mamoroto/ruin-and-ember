// 영문판: 게임·저장·협동의 글은 한글 그대로 두고 화면에 나갈 때만 바꾼다. 그래서 말이 다른 사람끼리도 함께한다
const I18n = (() => {
  const dict = typeof module !== 'undefined' ? require('./en.js') : EN;
  const web = typeof document !== 'undefined';
  const pick = () => {
    const asked = new URLSearchParams(location.search).get('lang');
    try {
      if (asked === 'en' || asked === 'ko') localStorage.setItem('lang', asked);
      return localStorage.getItem('lang') || (navigator.language.startsWith('ko') ? 'ko' : 'en');
    } catch { return asked || 'en'; } // 저장이 막힌 브라우저
  };
  const lang = web ? pick() : 'en';
  const HANGUL = /[가-힣]/, EDGE = /^[\s·]+|[\s·:]+$/g, escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // {0} 이 든 열쇠는 틀로 만든다. 고정된 글자가 긴 것부터 맞춰 본다
  const exact = new Map(), patterns = [];
  for (const [from, to] of Object.entries(dict)) {
    const key = from.replace(EDGE, ''), out = to.replace(EDGE, ''); // 앞뒤의 가운뎃점은 find 가 그대로 둔다
    if (!/\{\d\}|⟨/.test(key)) { exact.set(key, out); continue; }
    const slots = [];
    const source = key.split(/(\{\d\}|⟨[^⟩]*⟩)/).map(part => {
      if (/^\{\d\}$/.test(part)) { slots.push(part); return '([\\s\\S]*?)'; }
      return part.startsWith('⟨') ? `(?:${part.slice(1, -1)})` : escape(part);
    }).join('');
    patterns.push({ re: new RegExp(`^${source}$`), slots, out, weight: key.replace(/\{\d\}|⟨[^⟩]*⟩/g, '').length });
  }
  patterns.sort((a, b) => b.weight - a.weight);

  // 앞뒤의 빈칸·가운뎃점·뒤의 쌍점은 두고 가운데만 바꾼다. 다 바꾸지 못하면 null
  function find(s) {
    if (!HANGUL.test(s)) return s;
    const [, lead, body, tail] = /^([\s·]*)([\s\S]*?)([\s·:]*)$/.exec(s);
    const out = one(body);
    return out === null ? null : lead + out + tail;
  }
  function one(s) {
    if (exact.has(s)) return exact.get(s);
    for (const p of patterns) {
      const hit = p.re.exec(s);
      if (!hit) continue;
      const got = hit.slice(1).map(find);
      if (got.every(v => v !== null)) return p.out.replace(/\{\d\}/g, slot => got[p.slots.indexOf(slot)] ?? '');
    }
    for (const sep of ['\n', ' · ', ': ', '  ', ', ']) { // 이어 붙인 말
      for (let i = s.lastIndexOf(sep); i > 0; i = s.lastIndexOf(sep, i - 1)) { // 앞 덩어리가 통째로 사전에 있을 수 있다
        const head = find(s.slice(0, i)), tail = head === null ? null : find(s.slice(i + sep.length));
        if (tail !== null) return head + sep + tail;
      }
    }
    const count = /^(.+?) ([×+-]?\d[\d./:]*%?)$/.exec(s); // 목재 2 · 협공 12 · 목재 3/5
    const name = count && find(count[1]);
    if (name) return `${name} ${count[2]}`;
    const gain = /^(\+\d+) (.+)$/.exec(s), item = gain && find(gain[2]); // +2 목재
    return item ? `${gain[1]} ${item}` : null;
  }
  const seen = new Map();
  function tr(text) {
    const s = String(text);
    if (lang !== 'en' || !HANGUL.test(s)) return s;
    let out = seen.get(s);
    if (out === undefined) {
      if (seen.size > 2000) seen.clear(); // 시간·개수가 든 글이 끝없이 쌓이지 않게
      seen.set(s, out = find(s) ?? s);
    }
    return out;
  }

  // 화면의 글과 설명 속성을 바뀔 때마다 옮긴다. data-raw 안(사람이 쓴 채팅 등)은 손대지 않는다
  if (web && lang === 'en') {
    const ATTRS = ['title', 'aria-label', 'placeholder'];
    const raw = node => node.parentElement?.closest('[data-raw]'); // data-raw 안쪽만. 그 자신의 설명은 옮긴다
    const attr = (el, name) => {
      const v = el.getAttribute(name), out = v && tr(v);
      if (out !== v) el.setAttribute(name, out);
    };
    const walk = node => {
      if (raw(node)) return;
      if (node.nodeType === 3) { const out = tr(node.nodeValue); if (out !== node.nodeValue) node.nodeValue = out; }
      if (node.nodeType !== 1) return;
      for (const name of ATTRS) attr(node, name);
      if (node.hasAttribute('data-raw')) return;
      for (const child of node.childNodes) walk(child);
    };
    document.documentElement.lang = 'en';
    walk(document.documentElement);
    new MutationObserver(list => {
      for (const m of list) {
        if (m.type === 'childList') m.addedNodes.forEach(walk);
        else if (raw(m.target)) continue;
        else if (m.type === 'attributes') attr(m.target, m.attributeName);
        else walk(m.target);
      }
    }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  return { lang, tr };
})();
if (typeof module !== 'undefined') module.exports = I18n;

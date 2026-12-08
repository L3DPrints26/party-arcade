/* Party Arcade: comments and reactions inside a party. party.js decides who receives what. */
(function(){
  'use strict';
  const A = window.Arcade;
  const REACTIONS = ['👍', '😂', '😮', '😭', '🔥', '🎉'];
  const QUICK = ['Nice one', 'No way', 'Rematch?', 'Your turn', 'GG'];
  let btn = null, panel = null, feed = null, send = null, last = 0;

  const css = `
.chat-btn{position:fixed;z-index:60;top:calc(var(--top,0px) + 8px);right:56px;height:40px;padding:0 12px;border-radius:10px;border:1px solid #3a3d46;background:#23262e;color:#fff;font:600 14px system-ui;cursor:pointer}
.chat-panel{position:fixed;z-index:60;top:calc(var(--top,0px) + 54px);right:8px;width:min(300px,calc(100vw - 16px));padding:10px;display:grid;gap:8px;border-radius:14px;border:1px solid #3a3d46;background:#1b1e25;box-shadow:0 12px 32px rgba(0,0,0,.5)}
.chat-row{display:flex;flex-wrap:wrap;gap:6px}
.chat-panel button{min-height:38px;padding:0 10px;border-radius:9px;border:0;background:#2b2f39;color:#fff;font:600 13px system-ui;cursor:pointer}
.chat-react button{flex:1;font-size:20px;padding:0}
.chat-form{display:flex;gap:6px}.chat-form input{flex:1;min-width:0;height:38px;padding:0 10px;border-radius:9px;border:1px solid #3a3d46;background:#111318;color:#fff;font:15px system-ui}
.chat-note{font:12px system-ui;color:#9aa0ad}
.chat-feed{position:fixed;z-index:61;left:8px;right:8px;top:calc(var(--top,0px) + 56px);display:flex;flex-direction:column;align-items:flex-start;gap:6px;pointer-events:none}
.chat-msg{max-width:min(320px,90vw);padding:7px 12px;border-radius:12px;background:rgba(20,22,28,.94);color:#fff;font:15px system-ui;overflow-wrap:anywhere;box-shadow:0 4px 14px rgba(0,0,0,.35);animation:chatin .2s ease-out;transition:opacity .4s}
.chat-msg b{margin-right:7px}.chat-msg.big span{font-size:30px;vertical-align:middle}
@keyframes chatin{from{transform:translateY(-8px);opacity:0}}
body:has(.chat-btn) .lat{margin-right:76px}`;

  function say(text){
    text = String(text || '').trim().slice(0, 80);
    const now = Date.now();
    if (!text || !send || now - last < 600) return false;
    last = now; send(text); return true;
  }
  function toggle(open){
    if (!open) { if (panel) panel.remove(); panel = null; return; }
    const h = A.h, input = h('input', { maxlength: '80', placeholder: 'Say something', 'aria-label': 'Message' });
    // typing must not steer the game
    ['keydown', 'keyup', 'keypress'].forEach(t => input.addEventListener(t, e => e.stopPropagation()));
    const pick = t => { if (say(t)) toggle(false); };
    panel = h('div', { class: 'chat-panel' },
      h('div', { class: 'chat-row chat-react' }, REACTIONS.map(r => h('button', { 'aria-label': 'React ' + r, onclick: () => pick(r) }, r))),
      h('div', { class: 'chat-row' }, QUICK.map(q => h('button', { onclick: () => pick(q) }, q))),
      h('form', { class: 'chat-form', onsubmit: e => { e.preventDefault(); if (say(input.value)) toggle(false); } }, input, h('button', { type: 'submit' }, 'Send')),
      h('div', { class: 'chat-note' }, 'Keep personal info out of messages.'));
    document.body.append(panel);
  }
  A.chat = {
    show(fn){
      send = fn;
      if (btn) return;
      if (!document.getElementById('chat-css')) document.head.append(A.h('style', { id: 'chat-css' }, css));
      btn = A.h('button', { class: 'chat-btn', onclick: () => toggle(!panel) }, 'Chat');
      feed = A.h('div', { class: 'chat-feed', 'aria-live': 'polite' });
      document.body.append(btn, feed);
    },
    hide(){ toggle(false); if (btn) btn.remove(); if (feed) feed.remove(); btn = feed = send = null; },
    receive(m){
      if (!feed || !m) return;
      const text = String(m.text || '').slice(0, 80);
      const el = A.h('div', { class: 'chat-msg' + (REACTIONS.includes(text) ? ' big' : '') },
        A.h('b', { style: 'color:' + (/^#[0-9a-f]{3,8}$/i.test(m.color) ? m.color : '#fff') }, String(m.name || '').slice(0, 16)), A.h('span', {}, text));
      feed.append(el);
      while (feed.children.length > 4) feed.firstChild.remove();
      A.sfx('tap');
      setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 450); }, 4000);
    }
  };
})();

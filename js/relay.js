/* Party Arcade: party connections. Everyone meets on a public message relay (MQTT over WebSocket), which works on
   nearly any network but is slow, then tries a direct link (WebRTC) and uses that whenever it is up.
   The direct-link details hold network addresses, so they are encrypted (ECDH) before crossing the public relay.
   Arcade.Relay behaves like the small part of PeerJS that party.js uses. */
(function(){
  'use strict';
  const A = window.Arcade;
  const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
  const ROOT = 'partyarcade26/v1/';
  const enc = new TextEncoder(), dec = new TextDecoder();
  const rid = () => Math.random().toString(36).slice(2, 10);
  const ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }];
  const CURVE = { name: 'ECDH', namedCurve: 'P-256' };
  const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u)));
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const canDirect = () => !!(window.RTCPeerConnection && window.crypto && crypto.subtle) && !A.noDirect;

  // upgrades one link to a direct data channel; the relay stays as the backup
  function Direct(c, reliable, signal){
    let pc = null, dc = null, keys = null, aes = null, queue = Promise.resolve();
    const d = { close(){ try { if (pc) pc.close(); } catch (e) {} pc = dc = null; } };
    d.usable = () => !!(dc && dc.readyState === 'open' && pc && !/disconnected|failed|closed/.test(pc.connectionState));
    d.send = text => { if (reliable || dc.bufferedAmount < 60000) dc.send(text); };
    const seal = async o => { const iv = crypto.getRandomValues(new Uint8Array(12)); signal({ iv: b64(iv), x: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aes, enc.encode(JSON.stringify(o)))) }); };
    const unseal = async m => JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(m.iv) }, aes, unb64(m.x))));
    const hello = async () => { keys = await crypto.subtle.generateKey(CURVE, false, ['deriveKey']); return b64(await crypto.subtle.exportKey('raw', keys.publicKey)); };
    const agree = async pub => { aes = await crypto.subtle.deriveKey({ name: 'ECDH', public: await crypto.subtle.importKey('raw', unb64(pub), CURVE, false, []) }, keys.privateKey, { name: 'AES-GCM', length: 128 }, false, ['encrypt', 'decrypt']); };
    function wire(ch){
      dc = ch;
      ch.onopen = () => { if (A.stats) A.stats.direct = (A.stats.direct || 0) + 1; };
      ch.onmessage = e => { if (c.done) return; let m = null; try { m = JSON.parse(e.data); } catch (x) {} if (m) c.emit('data', m); };
    }
    function make(){
      pc = new RTCPeerConnection({ iceServers: ICE });
      pc.onicecandidate = e => { if (e.candidate) seal({ ice: e.candidate }); };
      pc.ondatachannel = e => wire(e.channel);
    }
    d.start = () => { queue = queue.then(async () => signal({ pub: await hello() })).catch(e => console.warn(e)); };   // guest
    d.signal = m => {
      queue = queue.then(async () => {
        if (m.pub && !m.reply) { const mine = await hello(); await agree(m.pub); make(); signal({ pub: mine, reply: 1 }); return; }   // host
        if (m.pub) {                                                                                                                // guest
          await agree(m.pub); make();
          wire(pc.createDataChannel('g', reliable ? {} : { ordered: false, maxRetransmits: 0 }));
          await pc.setLocalDescription(await pc.createOffer()); await seal({ sdp: pc.localDescription });
          return;
        }
        if (!pc || !aes) return;
        const o = await unseal(m);
        if (o.ice) await pc.addIceCandidate(o.ice);
        else if (o.sdp) {
          await pc.setRemoteDescription(o.sdp);
          if (o.sdp.type === 'offer') { await pc.setLocalDescription(await pc.createAnswer()); await seal({ sdp: pc.localDescription }); }
        }
      }).catch(e => console.warn('direct link', e));
    };
    return d;
  }

  /* ---- just enough MQTT 3.1.1: connect, subscribe, publish, ping ---- */
  const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
  function packet(type, body, tail){
    const len = body.length + (tail ? tail.length : 0), head = [type];
    let n = len;
    do { let d = n % 128; n = Math.floor(n / 128); if (n) d |= 128; head.push(d); } while (n);
    const out = new Uint8Array(head.length + len);
    out.set(head); out.set(body, head.length); if (tail) out.set(tail, head.length + body.length);
    return out;
  }
  function Broker(url, topic, hooks){
    const self = { url, ready: false, closed: false, ws: null };
    let buf = new Uint8Array(0), ping = 0, retry = 0;
    function open(){
      let ws;
      try { ws = new WebSocket(url, 'mqtt'); } catch (e) { return; }
      self.ws = ws; ws.binaryType = 'arraybuffer'; buf = new Uint8Array(0);
      ws.onopen = () => ws.send(packet(0x10, [...str('MQTT'), 4, 2, 0, 40, ...str('pa' + rid() + rid())]));
      ws.onmessage = e => read(new Uint8Array(e.data));
      ws.onerror = () => {};
      ws.onclose = () => {
        clearInterval(ping);
        const was = self.ready; self.ready = false;
        if (self.closed) return;
        if (was && hooks.down) hooks.down(self);
        retry = setTimeout(open, 2500);
      };
    }
    function read(chunk){
      const all = new Uint8Array(buf.length + chunk.length); all.set(buf); all.set(chunk, buf.length); buf = all;
      for (;;) {
        let len = 0, mul = 1, i = 1, d;
        do { if (i >= buf.length) return; d = buf[i++]; len += (d & 127) * mul; mul *= 128; } while (d & 128);
        if (buf.length < i + len) return;
        const type = buf[0] >> 4, body = buf.subarray(i, i + len);
        buf = buf.slice(i + len);
        if (type === 2) { self.ws.send(packet(0x82, [0, 1, ...str(topic), 0])); ping = setInterval(() => raw(packet(0xc0, [])), 20000); }
        else if (type === 9) { self.ready = true; hooks.up(self); }
        else if (type === 3) {
          const tl = body[0] * 256 + body[1];
          let m = null;
          try { m = JSON.parse(dec.decode(body.subarray(2 + tl))); } catch (e) {}
          if (m) hooks.msg(self, m);
        }
      }
    }
    const raw = p => { if (self.ws && self.ws.readyState === 1) self.ws.send(p); };
    self.publish = (to, msg) => raw(packet(0x30, str(to), enc.encode(JSON.stringify(msg))));
    self.backlog = () => self.ws ? self.ws.bufferedAmount : 0;
    self.close = () => { self.closed = true; clearInterval(ping); clearTimeout(retry); const ws = self.ws; if (ws) setTimeout(() => ws.close(), 150); };
    open();
    return self;
  }

  const emitter = o => {
    const h = {};
    o.on = (n, f) => { (h[n] = h[n] || []).push(f); return o; };
    o.emit = (n, a) => (h[n] || []).slice().forEach(f => f(a));
    return o;
  };
  // one side of a link between a guest and the host
  function Conn(peer, key, to, metadata, reliable){
    const c = emitter({ open: false, metadata, key, broker: null });
    let last = 0, gap = 0;
    const direct = canDirect() ? Direct(c, reliable, s => { if (c.broker && !c.done) c.broker.publish(to, { k: 'rtc', from: peer.rid, c: key, s }); }) : null;
    c.upgrade = () => direct && direct.start();
    c.signal = s => direct && s && direct.signal(s);
    c.isDirect = () => !!(direct && direct.usable());
    c.send = d => {
      if (!c.open) return;
      if (c.isDirect()) {
        const text = JSON.stringify(d);
        if (text.length < 60000) { direct.send(text); return; }
      }
      if (!c.broker) return;
      if (!reliable) {
        // fast game state: about 15 a second, slower when it is large or the line is backed up
        const now = performance.now();
        if (now - last < gap || c.broker.backlog() > 60000) return;
        last = now;
        gap = Math.max(60, JSON.stringify(d).length / 300);
      }
      c.broker.publish(to, { k: 'd', from: peer.rid, c: key, d });
    };
    c.close = () => {
      if (c.done) return;
      c.done = true;
      if (c.broker) c.broker.publish(to, { k: 'x', from: peer.rid, c: key });
      c.open = false; delete peer.conns[key];
      if (direct) setTimeout(direct.close, 200);
      setTimeout(() => c.emit('close'), 0);
    };
    c.drop = () => { if (c.done) return; c.done = true; c.open = false; delete peer.conns[key]; if (direct) direct.close(); c.emit('close'); };
    return c;
  }

  // id given: the host, listening for guests. No id: a guest.
  A.Relay = function(id){
    const peer = emitter({ rid: rid(), conns: {}, destroyed: false, disconnected: false });
    const brokers = [], timers = [];
    const later = (f, ms) => timers.push(setTimeout(() => { if (!peer.destroyed) f(); }, ms));
    peer.reconnect = () => {};
    peer.destroy = () => {
      if (peer.destroyed) return;
      Object.values(peer.conns).forEach(c => c.close());
      peer.destroyed = true; timers.forEach(clearTimeout); brokers.forEach(b => b.close());
    };

    if (id) {
      const topic = ROOT + id + '/host', nonce = peer.rid;
      let opened = false, taken = false;
      const hooks = {
        up(b){
          b.publish(topic, { k: 'probe', from: nonce });
          // give another host with the same code a moment to speak up
          if (!opened) later(() => { if (!opened && !taken) { opened = true; peer.emit('open', id); } }, 1300);
        },
        msg(b, m){
          if (m.k === 'probe') { if (m.from !== nonce && opened) b.publish(topic, { k: 'taken', to: m.from }); return; }
          if (m.k === 'taken') { if (m.to === nonce && !opened && !taken) { taken = true; peer.emit('error', { type: 'unavailable-id' }); } return; }
          if (!m.from || !m.c) return;
          const guest = ROOT + id + '/g/' + m.from;
          let c = peer.conns[m.c];
          if (m.k === 'open') {
            if (!c) {
              c = peer.conns[m.c] = Conn(peer, m.c, guest, m.meta || {}, m.rel !== false);
              c.broker = b;
              peer.emit('connection', c);
              c.open = true; c.emit('open');
            }
            b.publish(guest, { k: 'ack', c: m.c });
          } else if (c && m.k === 'pick') c.broker = b;
          else if (c && m.k === 'd') { c.broker = b; c.emit('data', m.d); }
          else if (c && m.k === 'rtc') c.signal(m.s);
          else if (c && m.k === 'x') c.drop();
        }
      };
      BROKERS.forEach(u => brokers.push(Broker(u, topic, hooks)));
      later(() => { if (!opened && !taken) peer.emit('error', { type: 'network' }); }, 10000);
    } else {
      peer.connect = (hostId, opts) => {
        const key = peer.rid + '-' + rid(), host = ROOT + hostId + '/host', mine = ROOT + hostId + '/g/' + peer.rid;
        const c = peer.conns[key] = Conn(peer, key, host, opts.metadata || {}, opts.reliable !== false);
        const hello = b => b.publish(host, { k: 'open', from: peer.rid, c: key, meta: opts.metadata, rel: opts.reliable !== false });
        if (!brokers.length) {
          let reached = false;
          const hooks = {
            up(b){ reached = true; Object.values(peer.conns).forEach(x => { if (!x.open) x.hello(b); }); },
            msg(b, m){
              const x = peer.conns[m.c];
              if (!x) return;
              if (m.k === 'ack') { if (!x.open) { x.broker = b; x.open = true; b.publish(x.host, { k: 'pick', from: peer.rid, c: m.c }); x.emit('open'); x.upgrade(); } }
              else if (b === x.broker) { if (m.k === 'd') x.emit('data', m.d); else if (m.k === 'rtc') x.signal(m.s); else if (m.k === 'x') x.drop(); }
            },
            down(b){ Object.values(peer.conns).forEach(x => { if (x.broker === b && !x.isDirect()) x.drop(); }); }
          };
          BROKERS.forEach(u => brokers.push(Broker(u, mine, hooks)));
          later(() => { if (!Object.values(peer.conns).some(x => x.open)) peer.emit('error', { type: reached ? 'peer-unavailable' : 'network' }); }, 8000);
        }
        c.host = host; c.hello = hello;
        brokers.forEach(b => { if (b.ready) hello(b); });
        return c;
      };
      later(() => peer.emit('open'), 0);
    }
    return peer;
  };
})();

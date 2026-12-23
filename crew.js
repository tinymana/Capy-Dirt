/* Crew play for the public site. Gives the game the same small "room" object it
   gets inside Claude, carried by Supabase Realtime broadcast. No tables, no
   accounts, nothing stored. The key below is the publishable one, made for browsers. */
window.DIRT_WEB = 1;
(() => {
  const URL = 'https://epvpekylasvxoipxyvku.supabase.co', KEY = 'sb_publishable_TLoH_YF1GCoDR4ts-hPLnQ_N12xZ-YT';
  const SEND = 160, BEAT = 1500, GONE = 6000; // ms: position updates, idle heartbeat, dropped player
  let client;
  function join(name) {
    client ??= supabase.createClient(URL, KEY, { auth: { persistSession: false }, realtime: { params: { eventsPerSecond: 30 } } });
    const id = 'p' + Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');
    const ch = client.channel(name, { config: { broadcast: { self: false } } }), others = new Map(), on = {}, watch = [];
    let mine = {}, sent = '', at = 0, open = true;
    const send = (event, payload) => ch.send({ type: 'broadcast', event, payload }), tell = () => watch.forEach(f => f());
    const state = () => { sent = JSON.stringify(mine); at = Date.now(); send('state', { id, s: mine }); };
    ch.on('broadcast', { event: 'state' }, ({ payload: p }) => {
      if (typeof p?.id !== 'string' || typeof p.s !== 'object' || !p.s || p.id === id || (others.size > 7 && !others.has(p.id))) return;
      others.set(p.id, { s: p.s, t: Date.now() }); tell();
    });
    ch.on('broadcast', { event: 'msg' }, ({ payload: p }) => {
      if (p && others.has(p.id)) (on[p.t] || []).forEach(f => f({ peer: p.id, sameTab: false, data: p.d }));
    });
    ch.on('broadcast', { event: 'hi' }, () => { at = 0; });
    ch.on('broadcast', { event: 'bye' }, ({ payload: p }) => { if (others.delete(p?.id)) tell(); });
    const timer = setInterval(() => {
      const n = Date.now();
      if (n - at > BEAT || JSON.stringify(mine) !== sent) state();
      let lost = false; for (const [k, o] of others) if (n - o.t > GONE) { others.delete(k); lost = true; }
      if (lost) tell();
    }, SEND);
    const bye = () => { if (open) send('bye', { id }); };
    addEventListener('pagehide', bye);
    const peer = (p, me, s) => ({ peer: p, sameTab: me, isMe: me, kind: 'viewer', guest: false, presence: s });
    const room = {
      peers: () => [peer(id, true, mine), ...[...others].map(([k, o]) => peer(k, false, o.s))],
      presence: async x => { mine = { ...mine, ...x }; for (const k in mine) if (mine[k] === null) delete mine[k]; },
      emit: async (t, d) => { send('msg', { id, t, d }); },
      on: (t, f) => { (on[t] ??= []).push(f); }, onPeers: f => { watch.push(f); },
      leave: async () => { bye(); open = false; clearInterval(timer); removeEventListener('pagehide', bye); watch.length = 0; setTimeout(() => client.removeChannel(ch), 200); },
    };
    return new Promise((ok, no) => {
      const t = setTimeout(() => { clearInterval(timer); client.removeChannel(ch); no(new Error('timeout')); }, 10000);
      ch.subscribe(s => { if (s === 'SUBSCRIBED') { clearTimeout(t); send('hi', { id }); ok(room); } });
    });
  }
  window.claude ??= { use: async n => (n === 'room' && window.supabase ? { join } : null) };
})();

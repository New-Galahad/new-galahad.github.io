// The rules. No drawing and no words in here, so any platform or test can run it.
// A night is eight hours, played as turns: every ghost gets one drift and one act, then the visitors do what they planned.
// The whole state is plain data, so it can be saved at any moment.
(function (root) {
  'use strict';
  // The house is a set of rooms joined by doors, stairs and passages, not a grid. The numbers are the order in ROOMS.
  const ROOMS = ['kitchen', 'hall', 'parlour', 'landing', 'bedroom', 'bathroom', 'library', 'nursery', 'study', 'cellar', 'attic', 'tower', 'well', 'red'];
  const OBJECTS = ['stove', 'portrait', 'piano', null, 'bed', 'mirror', 'bookcase', 'dollhouse', 'clock', 'boiler', 'trunk', 'bell', null, null];
  const DOORS = [[0, 1], [1, 2], [0, 9], [1, 3], [3, 4], [3, 6], [4, 5], [5, 7], [7, 8], [7, 10], [6, 11]]; // anybody can use these
  const STAIR = 3, ENDS = [7, 8]; // the turning stair goes up from the landing to one of these two
  const SECRET = { 12: 9, 13: 8 }; // a hidden room, and the room it hides behind
  const CRACKS = [[2, 6], [12, 1], [13, 11], [10, 11]]; // only ghosts fit: a chimney, a drain, a wall, and over the roof
  const DOOR = 1, HOURS = 8, MIDNIGHT = 2, ROOM_MAX = 2, START = [0, 1, 2, 3, 4, 5], FRONT = [0, 1, 2], OPEN_COST = { 6: 30, 7: 40, 8: 50, 9: 60, 10: 80, 11: 120 }, BACK_COST = 12, RESCUE = 3;
  const pairs = (list, r) => list.filter(l => l.includes(r)).map(l => l[0] === r ? l[1] : l[0]);
  // Where a visitor can walk to from here, and where a ghost can drift to.
  const stairs = (g, r) => r === STAIR ? [ENDS[g.stair]] : r === ENDS[g.stair] ? [STAIR] : [];
  const behind = (g, r) => Object.keys(SECRET).map(Number).filter(k => g.open[k]).flatMap(k => k === r ? [SECRET[k]] : SECRET[k] === r ? [k] : []);
  const walks = (g, r) => pairs(DOORS, r).concat(stairs(g, r), behind(g, r).filter(k => !hidden(g, k) && !hidden(g, r))).filter(k => g.open[k]);
  const ways = (g, r) => pairs(DOORS, r).concat(stairs(g, r), behind(g, r), pairs(CRACKS, r)).filter(k => g.open[k]);
  const hidden = (g, r) => !!SECRET[r] && !(g.shown || {})[r];
  const AIRS = ['dark', 'cold', 'damp', 'quiet', 'dusty'];
  const NATURE = [['damp'], ['cold'], ['dusty'], [], ['quiet', 'cold'], ['damp', 'cold'], ['dark', 'dusty'], ['quiet', 'dusty'], ['quiet'], ['dark', 'damp'], ['dark', 'dusty'], ['cold', 'quiet'], ['dark', 'damp', 'quiet'], ['dark', 'quiet']];
  const STATS = ['fright', 'grip', 'whisper', 'veil', 'will'];

  // Powers each kind can learn. Passive ones need no act.
  const POWERS = {
    call: { kind: 'murmur', cost: 1, aim: 'any' }, lullaby: { kind: 'murmur', cost: 2, aim: 'room' }, rumour: { kind: 'murmur', cost: 1, aim: 'room' },
    slam: { kind: 'knocker', cost: 1, aim: 'self' }, hurl: { kind: 'knocker', cost: 1, aim: 'one' }, pipes: { kind: 'knocker', cost: 2, aim: 'near' },
    frost: { kind: 'chill', cost: 1, aim: 'self' }, fog: { kind: 'chill', cost: 1, aim: 'self' }, linger: { kind: 'chill', cost: 1, aim: 'room' },
    loom: { kind: 'shade', cost: 1, aim: 'one' }, dusk: { kind: 'shade', cost: 1, aim: 'self' }, nightmare: { kind: 'shade', cost: 3, aim: 'one' },
    patience: { passive: true }, anchor: { passive: true }, slip: { passive: true }, hush: { passive: true }
  };
  // The cast. Each has a past, unfinished business (goal), and after the first two, a rite that brings them in.
  const CAST = {
    ash:     { type: 'murmur',  stats: [3, 2, 4, 3, 3], likes: ['dark', 'quiet'],  hates: 'damp',  start: 'call',  goal: 6, gives: 'veil' },
    thimble: { type: 'knocker', stats: [4, 4, 2, 2, 3], likes: ['dusty', 'cold'],  hates: 'quiet', start: 'hurl',  goal: 3, gives: 'grip' },
    moth:    { type: 'chill',   stats: [2, 3, 3, 4, 3], likes: ['cold', 'quiet'],  hates: 'dusty', start: 'fog',   goal: 3, gives: 'whisper' },
    juniper: { type: 'knocker', stats: [3, 5, 2, 2, 4], likes: ['dusty', 'quiet'], hates: 'dark',  start: 'slam',  goal: 4, gives: 'grip' },
    wick:    { type: 'shade',   stats: [6, 2, 1, 3, 3], likes: ['dark', 'dusty'],  hates: 'cold',  start: 'loom',  goal: 3, gives: 'fright' },
    fern:    { type: 'chill',   stats: [3, 3, 3, 3, 5], likes: ['damp', 'dark'],   hates: 'quiet', start: 'linger', goal: 8, gives: 'will' },
    velvet:  { type: 'murmur',  stats: [3, 3, 6, 3, 3], likes: ['quiet', 'damp'],  hates: 'cold',  start: 'rumour', goal: 5, gives: 'whisper' },
    gloam:   { type: 'shade',   stats: [6, 3, 2, 5, 4], likes: ['dark', 'cold'],   hates: 'dusty', start: 'dusk',  goal: 2, gives: 'will' },
    // These were never people. Each breaks one rule of its own (see `odd`).
    glim:    { type: 'murmur',  stats: [2, 2, 5, 4, 2], likes: ['dark', 'damp'],   hates: 'dusty', start: 'lullaby', goal: 14, gives: 'veil', odd: true },
    cinder:  { type: 'knocker', stats: [4, 5, 1, 2, 4], likes: ['dark', 'dusty'],  hates: 'cold',  start: 'pipes', goal: 6, gives: 'grip', odd: true },
    biscuit: { type: 'shade',   stats: [5, 2, 1, 3, 5], likes: ['damp', 'quiet'],  hates: 'dusty', start: 'loom',  goal: 8, gives: 'will', odd: true },
    tatter:  { type: 'chill',   stats: [4, 2, 3, 5, 3], likes: ['cold', 'dark'],   hates: 'damp',  start: 'frost', goal: 5, gives: 'fright', odd: true },
    tiny:    { type: 'knocker', stats: [6, 5, 1, 1, 5], likes: ['dusty', 'cold'],  hates: 'damp',  start: 'slam',  goal: 6, gives: 'will', odd: true }
  };
  const BEAST = ['biscuit', 'tiny']; // too big to hide or to possess anything
  const FIRST = ['ash', 'thimble'], RITES = ['moth', 'glim', 'juniper', 'cinder', 'wick', 'tiny', 'fern', 'biscuit', 'velvet', 'tatter', 'gloam'], GRUDGES = ['ash:wick', 'juniper:thimble', 'fern:velvet', 'cinder:fern'];
  const TUNE = { line: .11, curve: .006, crowd: 2.5, base: 1.3, hurt: 7, harder: 2 };
  const FRIEND = 4, KINDRED = 10;
  const KINDS = { mover: { nerve: 13, from: 1 }, sceptic: { nerve: 15, from: 1 }, flipper: { nerve: 15, from: 2 }, hunter: { nerve: 16, from: 3 }, psychic: { nerve: 15, from: 4 } };
  const FOLK = { mover: ['Dev', 'Billie', 'Sol', 'Ozzy'], sceptic: ['Robin', 'Ines', 'Kit'], flipper: ['Brook', 'Dale', 'Tatum'], hunter: ['Rook', 'Vesper', 'Max'], psychic: ['Marta', 'Odile', 'Juno'] };
  const ITEMS = { gloves: { from: 'mover', stat: 'grip' }, spectacles: { from: 'sceptic', stat: 'fright' }, flask: { from: 'flipper', stat: 'will' }, lamp: { from: 'hunter', stat: 'veil' }, crystal: { from: 'psychic', stat: 'whisper' } };

  function rand(g) { g.seed = (g.seed + 0x6D2B79F5) | 0; const a = g.seed; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const pick = (g, list) => list[Math.floor(rand(g) * list.length)];
  const emit = (g, name, data) => { g.events.push(Object.assign({ name }, data)); };
  const ghost = (g, id) => g.ghosts.find(x => x.id === id), person = (g, id) => g.people.find(p => p.id === id), folk = (g, id) => g.folk.find(f => f.id === id);
  const inHouse = (g, room) => g.ghosts.filter(x => x.room === room && !x.caught);
  // Tiny fills a room alone. Everybody else shares.
  const size = x => x.id === 'tiny' ? ROOM_MAX : 1, fits = (g, room, x) => inHouse(g, room).filter(y => y !== x).reduce((n, y) => n + size(y), 0) + size(x) <= ROOM_MAX;
  const guests = (g, room) => g.people.filter(p => p.room === room);

  function create(seed, saved) {
    if (saved && saved.v === 4) return moveHouse(JSON.parse(JSON.stringify(saved))); if (saved && saved.v === 5) return Object.assign(JSON.parse(JSON.stringify(saved)), { events: [] });
    const g = { v: 5, stair: 0, shown: {}, seed: seed || 1, night: 1, fame: 1, best: 1, dread: 15, phase: 'evening', open: ROOMS.map((_, i) => START.includes(i)), objects: ROOMS.map((_, i) => START.includes(i) && !!OBJECTS[i]), back: {}, stripped: {}, ghosts: [], taken: [], lostSouls: [], rites: {}, bag: {}, bonds: {}, folk: [],
      offers: [], chosen: -1, prep: {}, prepLeft: 2, hour: 0, people: [], due: [], noise: [], shut: {}, doorShut: false, line: [], tally: {}, report: null, grow: [], events: [] };
    for (const kind in FOLK) for (const name of FOLK[kind]) g.folk.push({ id: name.toLowerCase(), name, kind, fear: pick(g, AIRS), known: false, met: 0, fled: 0 });
    GRUDGES.forEach(k => { g.bonds[k] = -4; });
    join(g, 'ash', 1); join(g, 'thimble', 2); evening(g); return g;
  }
  // A house saved in the fourth version was nine squares. Everybody moves in here and keeps what they earned.
  function moveHouse(g) {
    const was = ['nursery', 'library', 'attic', 'bedroom', 'bathroom', 'study', 'kitchen', 'hall', 'parlour'], to = i => ROOMS.indexOf(was[i]), open = g.open, fresh = create(g.seed); g.v = 5; g.stair = 0; g.shown = {}; g.events = [];
    g.open = fresh.open.map((o, i) => o || was.some((n, k) => open[k] && to(k) === i && n !== 'attic') || (i === 10 && open[2] && open[0])); g.objects = g.open.map((o, i) => o && !!OBJECTS[i]); g.back = {}; g.stripped = {};
    for (const x of g.ghosts) { x.room = x.room >= 0 ? to(x.room) : -1; if (!g.open[x.room] || !fits(g, x.room, x)) x.room = -1; } if (g.phase !== 'dawn' || !g.grow.length) evening(g); else g.phase = 'dawn'; return g;
  }
  const save = g => { const s = JSON.parse(JSON.stringify(Object.assign({}, g, { events: [] }))); return s; };
  function join(g, id, room) {
    const c = CAST[id], stats = {}; STATS.forEach((k, i) => { stats[k] = c.stats[i]; });
    const x = { id, type: c.type, lv: 1, xp: 0, stats, likes: c.likes, hates: c.hates, powers: [c.start], item: null, room, spirit: 0, act: true, drift: true, into: null, hidden: false, bound: false, caught: null, slipped: false, charge: 0, story: 0, told: false };
    x.spirit = most(x); g.ghosts.push(x); return x;
  }
  const most = x => 3 + x.stats.will + (x.item === 'flask' ? 2 : 0);
  const airs = (g, room) => AIRS.filter(a => (g.stripped[room] ? false : NATURE[room].includes(a)) || (g.prep[room] || []).includes(a));
  const bondKey = (a, b) => a < b ? a + ':' + b : b + ':' + a, bond = (g, a, b) => g.bonds[bondKey(a, b)] || 0;
  const close = (g, a, b) => a.room >= 0 && b.room >= 0 && (a.room === b.room || ways(g, a.room).includes(b.room));
  // What a stat is worth where the ghost stands: tastes, keepsake, friends and grudges nearby. With why, for the sheet.
  function because(g, x, stat, room) {
    const r = room === undefined ? x.room : room, list = [], here = r >= 0 ? airs(g, r) : [], at = Object.assign({}, x, { room: r });
    if (x.item && ITEMS[x.item].stat === stat && stat !== 'will') list.push([x.item, 2]);
    for (const a of x.likes) if (here.includes(a)) list.push([a, 1]);
    if (here.includes(x.hates)) list.push([x.hates, -1]);
    for (const y of g.ghosts) if (y !== x && !y.caught && close(g, at, y)) { const b = bond(g, x.id, y.id); if (b >= FRIEND) list.push([y.id, 1]); else if (b < 0) list.push([y.id, -1]); }
    return list;
  }
  const eff = (g, x, stat, room) => Math.max(1, x.stats[stat] + because(g, x, stat, room).reduce((n, q) => n + q[1], 0));

  // ---- Evening: choose the night, then set the house up for it
  function evening(g) {
    g.phase = 'evening'; g.chosen = -1; g.prep = {}; g.prepLeft = 2 + Math.floor(g.fame / 4); g.people = []; g.due = []; g.hour = 0; g.tally = {}; g.report = null; g.noise = ROOMS.map(() => 0); g.shut = {}; g.doorShut = false; g.line = []; g.shown = {};
    for (const x of g.ghosts) Object.assign(x, { spirit: most(x), act: true, drift: true, into: null, hidden: false, bound: false, caught: null, slipped: false, tired: false, charge: 0 });
    const kinds = Object.keys(KINDS).filter(k => KINDS[k].from <= g.fame), captors = g.taken.map(t => t.by);
    g.offers = []; [0, 1].forEach(bold => {
      const n = Math.min(8, 2 + Math.floor(g.fame / TUNE.crowd) + bold), cast = captors.slice(0, 3); let guard = 0;
      while (cast.length < n && guard++ < 200) { const k = cast.length === captors.length ? 'mover' : g.fame === 1 ? pick(g, ['mover', 'sceptic']) : pick(g, bold ? kinds.concat(kinds.slice(-2)) : kinds), free = g.folk.filter(f => f.kind === k && !cast.includes(f.id)); if (free.length) cast.push(pick(g, free).id); }
      // Where and when each one starts is known beforehand, so the evening is a puzzle. The first are already inside at ten.
      const all = known(g), list = cast.map((id, i) => { const hour = Math.floor(i * .6); return { id, hour, room: pick(g, hour ? FRONT : all) }; }), o = { cast: list, bold: !!bold }; o.wish = dream(g, o); g.offers.push(o);
    });
  }
  const known = g => ROOMS.map((_, i) => i).filter(i => g.open[i] && !hidden(g, i)); // the rooms a visitor could think of
  // ---- One wish a night: a single clear thing the house wants. Doing it is how the house grows famous.
  const WISH = {
    first:   { from: 1, make: (g, o) => { const c = o.cast.filter(q => !q.hour); return c.length && { who: pick(g, c).id, until: MIDNIGHT }; } },
    keepOut: { from: 1, make: (g, o) => { const l = known(g).filter(r => !FRONT.includes(r) && r !== STAIR); if (!l.length) return null; const room = pick(g, l); o.cast.forEach(c => { if (c.room === room) c.room = pick(g, FRONT); }); return { room, until: 4 }; } },
    play:    { from: 1, make: g => { const l = known(g).filter(r => g.objects[r]); return l.length && { room: pick(g, l), of: 3 }; } },
    empty:   { from: 2, make: (g, o) => ({ until: Math.min(6, Math.max(4, o.cast[o.cast.length - 1].hour + 3)) }) },
    last:    { from: 2, make: (g, o) => o.cast.length > 1 && { who: pick(g, o.cast).id } },
    gather:  { from: 2, make: (g, o) => o.cast.length > 2 && { room: pick(g, known(g)), of: o.cast.length > 4 ? 3 : 2 } },
    ride:    { from: 3, make: (g, o) => ({ who: pick(g, o.cast).id }) },
    from:    { from: 3, make: (g, o) => o.cast.length > 2 && { room: pick(g, known(g).filter(r => r !== DOOR)), of: 2 } },
    stay:    { from: 3, make: (g, o) => { const c = o.cast.filter(q => !['mover', 'flipper'].includes(folk(g, q.id).kind)); return c.length && { who: pick(g, c).id }; } }
  };
  function dream(g, o) {
    let w = null, id, guard = 0; const list = Object.keys(WISH).filter(k => WISH[k].from <= g.fame && k !== g.lastWish && !(g.offers[0] && g.offers[0].wish.id === k));
    while (!w && guard++ < 40) { id = pick(g, list); w = WISH[id].make(g, o); } if (!w) { id = 'empty'; w = { until: 4 }; }
    return Object.assign({ id, state: 'open', now: 0, pays: 8 + 3 * g.fame + (o.bold ? 6 : 0) }, w);
  }
  const wish = g => g.chosen >= 0 && g.offers[g.chosen] ? g.offers[g.chosen].wish : null;
  function settle(g, state) { const w = wish(g); if (!w || w.state !== 'open') return; w.state = state; if (state === 'done') g.dread += w.pays; emit(g, state === 'done' ? 'wishDone' : 'wishLost', { wish: w.id }); }
  // Looked at after every single thing that happens in a night. gone says who just left, and how: fled, led, or out with something.
  function watch(g, gone, how) {
    const w = wish(g); if (!w || w.state !== 'open' || g.phase !== 'night') return; const here = g.people.length + g.due.length, mine = gone && gone.id === w.who, fled = how === 'fled' || how === 'led';
    if (w.id === 'first' && mine) settle(g, fled ? 'done' : 'lost'); if (w.id === 'keepOut' && g.people.some(p => p.room === w.room)) settle(g, 'lost'); if (w.id === 'empty' && !here) settle(g, 'done');
    if (w.id === 'last' && gone) { if (mine) settle(g, fled && !here ? 'done' : 'lost'); } if (w.id === 'gather') { w.now = guests(g, w.room).length; if (w.now >= w.of) settle(g, 'done'); }
    if (w.id === 'ride' && mine) settle(g, how === 'led' ? 'done' : 'lost'); if (w.id === 'from' && gone && fled && gone.room === w.room && ++w.now >= w.of) settle(g, 'done'); if (w.id === 'stay' && mine) settle(g, 'lost'); if (w.id === 'play' && w.now >= w.of) settle(g, 'done');
  }
  // When an hour ends: the wishes with a time on them.
  function bell(g, dawnNow) {
    const w = wish(g); if (!w || w.state !== 'open') return; if (w.id === 'first' && (g.hour >= w.until || dawnNow)) settle(g, 'lost'); if (w.id === 'keepOut' && (g.hour >= w.until || dawnNow)) settle(g, 'done'); if (w.id === 'empty' && (g.hour >= w.until || dawnNow)) settle(g, 'lost');
    if (dawnNow) settle(g, w.id === 'stay' && person(g, w.who) ? 'done' : 'lost');
  }
  const turnStair = g => { if (g.phase !== 'evening') return false; g.stair = 1 - g.stair; return true; };
  function chooseNight(g, i) { if (g.phase !== 'evening' || !g.offers[i]) return false; g.chosen = i; return true; }
  function prepare(g, room, air) {
    if (g.phase !== 'evening' || !g.open[room]) return false; const list = g.prep[room] || [];
    if (list.includes(air)) { g.prep[room] = list.filter(a => a !== air); g.prepLeft++; return true; }
    if (g.prepLeft < 1 || airs(g, room).includes(air)) return false; g.prep[room] = list.concat(air); g.prepLeft--; return true;
  }
  function pay(g, n) { if (g.phase !== 'evening' || g.dread < n) return false; g.dread -= n; return true; }
  function openRoom(g, room) { if (!canOpen(g, room) || !pay(g, OPEN_COST[room])) return false; g.open[room] = g.objects[room] = true; return true; }
  // A boarded room can be opened from the room beside it. Either end of the turning stair will do.
  const canOpen = (g, room) => !g.open[room] && !!OPEN_COST[room] && (pairs(DOORS, room).some(r => g.open[r]) || ENDS.includes(room));
  function buyBack(g, room) { if (!g.open[room] || g.objects[room] || !OBJECTS[room] || !pay(g, BACK_COST)) return false; g.objects[room] = true; delete g.back[room]; return true; }
  const teachCost = x => 6 + 4 * x.lv;
  function teach(g, id) { const x = ghost(g, id); if (!x || !pay(g, teachCost(x))) return false; x.xp += 6; growing(g); return true; }
  function wear(g, id, item) {
    const x = ghost(g, id); if (g.phase !== 'evening' || !x || (item && !g.bag[item])) return false;
    if (x.item) g.bag[x.item] = (g.bag[x.item] || 0) + 1; x.item = item || null; if (item) g.bag[item]--; x.spirit = most(x); return true;
  }
  function place(g, id, room) {
    const x = ghost(g, id); if (g.phase !== 'evening' || !x || (room >= 0 && !g.open[room])) return false;
    const from = x.room; x.room = -1; while (room >= 0 && !fits(g, room, x)) { const y = inHouse(g, room)[0]; y.room = -1; if (from >= 0 && from !== room && fits(g, from, y)) y.room = from; }
    x.room = room; return true;
  }
  function begin(g) {
    if (g.phase !== 'evening' || g.chosen < 0 || !g.ghosts.some(x => x.room >= 0)) return false;
    g.phase = 'night'; g.hour = -1; g.tally = { fled: [], lost: [], taken: [], scares: 0, led: 0, best: 0, now: 0, tricks: 0, hall: g.ghosts.some(x => x.room === DOOR), freed: [], items: [], met: g.offers[g.chosen].cast.map(c => c.id) };
    g.due = g.offers[g.chosen].cast.map(c => Object.assign({}, c)); newHour(g); watch(g); return true;
  }

  // ---- Night
  function newHour(g) {
    g.hour++; g.tally.now = 0;
    for (const x of g.ghosts) { x.act = !x.bound; x.drift = !x.tired; x.bound = x.tired = false; }
    for (const p of g.people) p.hits = [];
    if (!g.doorShut) for (const d of g.due.filter(q => q.hour <= g.hour)) arrive(g, d.id, d.room);
    g.doorShut = false; g.shut = {}; g.fogged = {};
    for (const p of g.people) think(g, p); emit(g, 'hour', { hour: g.hour });
  }
  function arrive(g, id, room) {
    const f = folk(g, id), held = g.taken.find(t => t.by === id); g.due = g.due.filter(d => d.id !== id); f.met++;
    const nerve = Math.round(TUNE.base * KINDS[f.kind].nerve * (1 + TUNE.line * (g.fame - 1) + TUNE.curve * Math.pow(g.fame - 1, 2)) * (held ? 1.3 : 1));
    g.people.push({ id, kind: f.kind, room, fear: 0, nerve, plan: { do: 'look' }, goal: -1, carry: -1, holds: null, vessel: held ? held.ghost.id : null, host: null, held: 0, lure: -1, hits: [], hurt: [], linger: 0, shakes: 0, work: 0 });
    emit(g, 'arrived', { id, kind: f.kind, room });
  }
  function route(g, from, to) {
    if (from === to) return -1; const seen = { [to]: -1 }, q = [to];
    while (q.length) { const r = q.shift(); if (r === from) return seen[r]; for (const n of walks(g, r)) if (!(n in seen)) { seen[n] = r; q.push(n); } }
    return -1;
  }
  const seenBy = (g, x, kind) => x.room >= 0 && !hidden(g, x.room) && !x.caught && !(g.fogged || {})[x.room] && !g.people.some(p => p.carry >= 0 && x.into === 'thing' && x.room === p.room && x.aboard === p.id) && (kind === 'psychic' || (!x.hidden && (!x.into || x.loud === g.hour)));
  // Decide what a visitor will do this hour. It is shown to the player before the player acts.
  function think(g, p) {
    const go = (room, why) => { const n = route(g, p.room, room); return n < 0 ? { do: 'look' } : { do: 'go', room: n, end: room, why }; };
    if (p.host) { p.plan = { do: 'yours' }; return; }
    if (p.held > 0) { p.plan = { do: 'held' }; return; }
    if (p.carry >= 0 || p.holds) { p.plan = p.room === DOOR ? { do: 'out' } : go(DOOR, 'out'); return; }
    if (p.lure >= 0) { if (p.lure === p.room) p.lure = -1; else { p.plan = go(p.lure, 'lured'); return; } }
    const rooms = known(g), things = rooms.filter(i => g.objects[i]), others = g.people.filter(o => o !== p);
    if (p.kind === 'mover' || p.kind === 'flipper') {
      if (p.goal < 0 || !g.objects[p.goal]) { const free = things.filter(i => !others.some(o => o.goal === i)); p.goal = pick(g, free.length ? free : things.length ? things : [DOOR]); }
      if (!g.objects[p.goal]) p.plan = { do: 'look' };
      else if (p.room !== p.goal) p.plan = go(p.goal, p.kind === 'mover' ? 'lift' : 'strip');
      else p.plan = p.kind === 'flipper' && !g.stripped[p.room] ? { do: 'strip', room: p.room } : { do: 'lift', room: p.room };
      return;
    }
    if (p.kind === 'sceptic') {
      const worst = others.filter(o => o.fear > 0 && !o.host).sort((a, b) => b.fear / b.nerve - a.fear / a.nerve)[0];
      p.plan = worst ? (worst.room === p.room ? { do: 'calm', room: p.room } : go(worst.room, 'calm')) : go(pick(g, walks(g, p.room)), 'look'); return;
    }
    const seen = g.ghosts.filter(x => seenBy(g, x, p.kind)), here = seen.filter(x => x.room === p.room).sort((a, b) => a.spirit - b.spirit)[0];
    if (here) { p.plan = { do: p.kind === 'hunter' ? 'trap' : 'drive', ghost: here.id, room: p.room }; return; }
    if (p.kind === 'psychic') { const x = seen.sort((a, b) => b.lv * 10 + b.stats.fright - a.lv * 10 - a.stats.fright)[0]; p.plan = x ? go(x.room, 'drive') : { do: 'look' }; return; }
    const loud = rooms.filter(i => g.noise[i] > 0 && i !== p.room).sort((a, b) => g.noise[b] - g.noise[a])[0];
    if (loud === undefined && (p.goal < 0 || p.goal === p.room)) p.goal = pick(g, rooms.filter(i => i !== p.room));
    p.plan = go(loud === undefined ? p.goal : loud, 'trap');
  }

  function gain(g, x, n) { x.xp += n; }
  function deed(g, x, id, n) { if (x.id !== id || x.told || x.caught) return; x.story += n === undefined ? 1 : n; if (x.story >= CAST[id].goal) { x.told = true; x.stats[CAST[id].gives] += 2; emit(g, 'told', { ghost: id }); } }
  function warm(g, a, b, n) { const k = bondKey(a.id, b.id), was = g.bonds[k] || 0; g.bonds[k] = was + n; if (was < 0 && g.bonds[k] >= 0) emit(g, 'peace', { ghost: a.id, other: b.id }); if (was < FRIEND && g.bonds[k] >= FRIEND) emit(g, 'friends', { ghost: a.id, other: b.id }); if (was < KINDRED && g.bonds[k] >= KINDRED) emit(g, 'kindred', { ghost: a.id, other: b.id }); }
  // How much fright a blow does to somebody, before it lands. The screen shows this number.
  function blow(g, x, p, amount, solid) {
    let n = amount; if (p.kind === 'sceptic' && !solid) n = Math.ceil(n / 2);
    if (airs(g, p.room).includes(folk(g, p.id).fear)) n *= 2;
    const others = p.hits.filter(id => id !== x.id); if (others.length) n += others.some(id => bond(g, id, x.id) >= FRIEND) ? 4 : 2;
    return n;
  }
  function frighten(g, x, p, amount, solid) {
    const f = folk(g, p.id), n = blow(g, x, p, amount, solid), scared = airs(g, p.room).includes(f.fear), partner = p.hits.filter(id => id !== x.id).map(id => ghost(g, id)).filter(Boolean)[0];
    if (scared && !f.known) { f.known = true; emit(g, 'learned', { id: p.id, air: f.fear, room: p.room }); }
    if (partner) warm(g, x, partner, 1); if (!p.hits.includes(x.id)) p.hits.push(x.id); if (!p.hurt.includes(x.id)) p.hurt.push(x.id);
    p.fear += n; gain(g, x, 1); if (x.id === 'tatter' && !x.caught) { x.spirit = Math.min(most(x), x.spirit + 1); if (guests(g, p.room).length === 1) deed(g, x, 'tatter'); } emit(g, 'fright', { id: p.id, room: p.room, amount: n, double: scared, chain: !!partner });
    if (p.fear >= p.nerve) flee(g, p, x);
  }
  function release(g, p) {
    if (p.carry >= 0) { g.objects[p.carry] = true; for (const x of g.ghosts) if (x.aboard === p.id) { x.aboard = null; x.room = p.carry; } emit(g, 'dropped', { room: p.carry }); p.carry = -1; p.goal = -1; p.shakes = 0; }
    if (p.holds) { const x = ghost(g, p.holds); if (x) { x.caught = null; x.spirit = Math.max(1, x.spirit); x.room = p.room; emit(g, 'freed', { ghost: x.id, room: p.room }); } p.holds = null; }
    if (p.vessel) { const t = g.taken.find(q => q.ghost.id === p.vessel); if (t) { g.taken = g.taken.filter(q => q !== t); const x = Object.assign(t.ghost, { caught: null, into: null, aboard: null, room: p.room, act: false, drift: false, spirit: most(t.ghost) }); g.ghosts.push(x); g.tally.freed.push(x.id); emit(g, 'rescued', { ghost: x.id, room: p.room }); } p.vessel = null; }
  }
  function flee(g, p, x, led) {
    release(g, p); const f = folk(g, p.id), pays = 3 + Math.floor(p.nerve / 5) + (g.offers[g.chosen].bold ? 2 : 0); f.fled++; g.dread += pays; g.tally.fled.push(p.id); g.tally.now++; g.tally.best = Math.max(g.tally.best, g.tally.now); if (led) g.tally.led++;
    for (const id of p.hurt) { const y = ghost(g, id); if (y) gain(g, y, 3); }
    if (x) { if (p.kind === 'mover') deed(g, x, 'thimble'); if (airs(g, p.room).includes('dark')) deed(g, x, 'wick'); if (p.kind === 'hunter' || p.kind === 'psychic') deed(g, x, 'gloam'); }
    for (const y of g.ghosts) if (y.into === p.id) { y.into = null; y.room = p.room; }
    g.people = g.people.filter(q => q !== p); emit(g, 'fled', { id: p.id, kind: p.kind, room: p.room, gain: pays, led: !!led }); watch(g, p, led ? 'led' : 'fled');
    const item = Object.keys(ITEMS).find(k => ITEMS[k].from === p.kind); if (rand(g) < .3) { g.bag[item] = (g.bag[item] || 0) + 1; g.tally.items.push(item); emit(g, 'keepsake', { item, room: p.room }); }
    if (p.kind === 'sceptic') { emit(g, 'panic', { room: p.room }); for (const q of g.people.slice()) if (q.room === p.room || walks(g, p.room).includes(q.room)) { q.fear += 4; if (q.fear >= q.nerve && person(g, q.id)) flee(g, q, x); } }
  }

  // Everything a ghost could do right now, with who it could be done to and what it would do. The screen and the bots both read this.
  function moves(g, x) {
    if (g.phase !== 'night' || g.line.length || x.room < 0) return []; const out = [], host = x.into && x.into !== 'thing' ? person(g, x.into) : null, R = x.room;
    const here = guests(g, R).filter(p => p !== host), near = g.people.filter(p => p !== host && (p.room === R || ways(g, R).includes(p.room)));
    const add = (id, o) => { const m = Object.assign({ id, cost: 0, targets: null, ok: true, why: '' }, o); if (!x.act && !m.free) { m.ok = false; m.why = 'whyDone'; } else if (x.spirit <= m.cost && m.cost) { m.ok = false; m.why = 'whySpirit'; } else if (m.targets && !m.targets.length) { m.ok = false; m.why = m.none || 'whyNobody'; } out.push(m); };
    const hit = (list, n, solid) => { const each = {}; list.forEach(p => { each[p.id] = blow(g, x, p, n, solid); }); return each; }, F = eff(g, x, 'fright') + x.charge, G = eff(g, x, 'grip'), W = eff(g, x, 'whisper');
    if (x.caught) { const c = person(g, x.caught); add('struggle', { does: hit([c], eff(g, x, 'will')) }); return out; }
    if (x.aboard) { const c = person(g, x.aboard); add('shake', { does: hit([c], G, true) }); return out; }
    const strong = x.into ? Math.ceil(F * 1.5) : F; add('scare', { does: hit(here, strong, !!x.into), ok: true, targets: here.map(p => p.id), all: true });
    if (host) { if (R === DOOR) add('leadOut', {}); }
    else add('whisper', { targets: near.filter(p => p.kind !== 'sceptic' && !p.host).map(p => p.id), does: hit(near, Math.ceil(W / 2)) });
    if (!x.into && !BEAST.includes(x.id)) {
      if (g.objects[R] && !inHouse(g, R).some(y => y.into === 'thing')) add('enter', {});
      const weak = here.filter(p => !p.host && p.fear + G >= p.nerve * .75 && !p.holds); if (here.length) add('ride', { targets: weak.map(p => p.id), none: 'whyStrong', cost: 1 });
    }
    if (x.into === 'thing') {
      const o = OBJECTS[R], trick = q => { const m = Object.assign({ cost: 1, object: o }, q); if (x.id === 'cinder') m.cost--; add('trick', m); };
      if (o === 'dollhouse') trick({}); if (o === 'boiler') trick({ cost: 2 }); if (o === 'bell') trick({ cost: 3, targets: g.people.filter(p => p.carry < 0 && !p.holds && !p.host).map(p => p.id), all: true }); if (o === 'clock') trick({ does: hit(g.people, 2 + Math.floor(G / 3), true) }); if (o === 'portrait') trick({}); if (o === 'stove') trick({ targets: here.map(p => p.id), all: true, does: hit(here, G, true) });
      if (o === 'bookcase') trick({ targets: here.map(p => p.id), does: hit(here, G + 3, true) }); if (o === 'mirror') trick({ targets: here.map(p => p.id), does: hit(here, F + (here.length === 1 ? 4 : 0), true) });
      if (o === 'bed') trick({ targets: here.map(p => p.id), all: true, does: hit(here, 1, true) }); if (o === 'trunk') trick({ targets: here.filter(p => p.fear * 2 >= p.nerve).map(p => p.id), none: 'whyCalm' }); if (o === 'piano') trick({ targets: near.filter(p => p.room !== R).map(p => p.id), all: true });
    }
    for (const k of x.powers) { const w = POWERS[k]; if (w.passive) continue; const ids = l => l.map(p => p.id), free = l => l.filter(p => !p.host);
      if (k === 'call') add(k, { cost: w.cost, targets: ids(free(g.people).filter(p => p.room !== R && p.kind !== 'sceptic')) }); if (k === 'lullaby') add(k, { cost: w.cost, targets: ids(here), all: true }); if (k === 'rumour') add(k, { cost: w.cost, targets: here.length > 1 ? ids(here) : [], none: 'whyTwo', all: true, does: hit(here, here.length * 2 + Math.floor(W / 3)) });
      if (k === 'slam' || k === 'fog') add(k, { cost: w.cost }); if (k === 'hurl') add(k, { cost: w.cost, targets: ids(here), does: hit(here, F + 2, true) }); if (k === 'pipes') add(k, { cost: w.cost, targets: ids(near), all: true, does: hit(near, Math.ceil(F * .7)) });
      if (k === 'frost') add(k, { cost: w.cost, does: hit(here, Math.ceil(F / 2)) }); if (k === 'linger') add(k, { cost: w.cost, targets: ids(here), all: true, does: hit(here, Math.ceil(W * .7)) }); if (k === 'loom') add(k, { cost: w.cost, targets: here.length === 1 ? ids(here) : [], none: 'whyAlone', does: hit(here, F * 2) });
      if (k === 'dusk') add(k, { cost: w.cost }); if (k === 'nightmare') add(k, { cost: w.cost, targets: ids(here.filter(p => p.fear * 2 >= p.nerve)), none: 'whyCalm' }); }
    const pal = g.ghosts.find(y => y !== x && !y.caught && !y.aboard && y.act && close(g, x, y) && bond(g, x.id, y.id) >= KINDRED); if (pal) add('duet', { cost: 2, with: pal.id, targets: here.map(p => p.id), all: true, does: hit(here, eff(g, x, 'fright') + eff(g, pal, 'fright') + 2) });
    if (x.into) add('leave', { free: true }); if ((R === STAIR || ENDS.includes(R)) && !x.into && ENDS.some(e => g.open[e])) add('turn', {}); add('rest', {}); return out;
  }
  function act(g, id, name, target) {
    const x = ghost(g, id), m = x && moves(g, x).find(q => q.id === name); if (!m || !m.ok || (m.targets && !m.all && !m.targets.includes(target))) return false;
    const R = x.room, here = guests(g, R).filter(p => p.id !== x.into), one = target ? person(g, target) : null, F = eff(g, x, 'fright') + x.charge, G = eff(g, x, 'grip'), W = eff(g, x, 'whisper'), noise = n => { if (!x.powers.includes('hush')) g.noise[R] += n; x.loud = g.hour; x.hidden = false; };
    if (hidden(g, R) && !['rest', 'leave'].includes(name)) { g.shown[R] = true; emit(g, 'exposed', { room: R }); } if (!m.free) x.act = false; x.spirit -= m.cost; emit(g, 'act', { move: name, ghost: id, type: x.type, room: R, object: m.object, id: target }); const all = (list, n, solid) => list.slice().forEach(p => { if (person(g, p.id)) frighten(g, x, p, n, solid); });
    if (name === 'scare') { noise(2); g.tally.scares++; all(here, x.into ? Math.ceil(F * 1.5) : F, !!x.into); x.charge = 0; if (id === 'biscuit') herd(g, R); }
    if (name === 'struggle') frighten(g, x, person(g, x.caught), eff(g, x, 'will'));
    if (name === 'shake') { const p = person(g, x.aboard); p.shakes++; frighten(g, x, p, G, true); if (person(g, p.id) && p.shakes > 1) { release(g, p); think(g, p); } }
    if (name === 'whisper') { const f = folk(g, target); if (!f.known) { f.known = true; emit(g, 'learned', { id: target, air: f.fear, room: one.room }); } frighten(g, x, one, Math.ceil(W / 2)); if (person(g, target) && one.room !== R && one.carry < 0 && !one.holds) { one.lure = R; think(g, one); } deed(g, x, 'velvet'); }
    if (name === 'enter') { x.into = 'thing'; x.hidden = false; }
    if (name === 'leave') x.into = null;
    if (name === 'ride') { if (one.carry >= 0) release(g, one); x.into = target; one.host = id; think(g, one); emit(g, 'ridden', { ghost: id, id: target, room: R }); }
    if (name === 'leadOut') { const p = person(g, x.into); x.into = null; if (!p.hurt.includes(id)) p.hurt.push(id); gain(g, x, 3); flee(g, p, x, true); }
    if (name === 'rest') { x.spirit = Math.min(most(x), x.spirit + (SECRET[R] ? 4 : 2)); if (!x.into && !BEAST.includes(id)) x.hidden = true; if (x.powers.includes('patience')) x.charge = 3; }
    if (name === 'turn') { g.stair = 1 - g.stair; noise(1); g.people.forEach(p => { if (p.plan.do === 'go') think(g, p); }); }
    if (name === 'duet') { const y = ghost(g, m.with); y.act = false; y.spirit = Math.max(1, y.spirit - 2); noise(3); g.tally.scares++; all(here, eff(g, x, 'fright') + eff(g, y, 'fright') + 2); warm(g, x, y, 1); gain(g, y, 1); }
    if (name === 'trick') {
      g.tally.tricks++; noise(1); gain(g, x, 1); const o = m.object, w = wish(g); if (w && w.id === 'play' && w.room === R) w.now++; deed(g, x, 'cinder');
      if (o === 'boiler') ROOMS.forEach((_, r) => { if (g.open[r]) g.prep[r] = [...new Set((g.prep[r] || []).concat('cold'))]; }); if (o === 'bell') { noise(2); g.people.forEach(p => { if (m.targets.includes(p.id)) { p.held = Math.max(1, p.held); think(g, p); } }); }
      if (o === 'dollhouse') g.people.forEach(p => { folk(g, p.id).known = true; }); if (o === 'clock') all(g.people, 2 + Math.floor(G / 3), true); if (o === 'portrait') g.doorShut = true; if (o === 'stove') all(here, G, true); if (o === 'bookcase') frighten(g, x, one, G + 3, true);
      if (o === 'mirror') frighten(g, x, one, F + (here.length === 1 ? 4 : 0), true); if (o === 'bed') { here.forEach(p => { p.held = 1; think(g, p); }); all(here, 1, true); } if (o === 'trunk') { one.held = 2; think(g, one); }
      if (o === 'piano') { g.people.filter(p => m.targets.includes(p.id) && p.carry < 0 && !p.holds && !p.host).forEach(p => { p.lure = R; think(g, p); }); deed(g, x, 'juniper'); }
    }
    if (name === 'call') { one.lure = R; if (one.carry < 0 && !one.holds) think(g, one); gain(g, x, 1); }
    if (name === 'lullaby') { here.forEach(p => { p.held = 1; think(g, p); }); gain(g, x, 1); }
    if (name === 'rumour') all(here, here.length * 2 + Math.floor(W / 3));
    if (name === 'slam') { g.shut[R] = true; noise(1); gain(g, x, 1); }
    if (name === 'hurl') { noise(2); if (one.carry >= 0 || one.holds) { release(g, one); think(g, one); } frighten(g, x, one, F + 2, true); x.charge = 0; }
    if (name === 'pipes') { noise(2); all(g.people.filter(p => m.targets.includes(p.id)), Math.ceil(F * .7)); x.charge = 0; }
    if (name === 'frost') { g.prep[R] = [...new Set((g.prep[R] || []).concat('cold', 'damp'))]; all(here, Math.ceil(F / 2)); }
    if (name === 'fog') { g.fogged = Object.assign({}, g.fogged, { [R]: true }); gain(g, x, 1); g.people.forEach(p => { if (p.plan.do === 'trap' || p.plan.do === 'drive') think(g, p); }); }
    if (name === 'linger') { here.forEach(p => { p.linger = Math.ceil(W * .7); p.lingerBy = id; }); all(here, Math.ceil(W * .7)); }
    if (name === 'loom') { noise(1); frighten(g, x, one, F * 2); x.charge = 0; }
    if (name === 'dusk') { [R].concat(ways(g, R)).forEach(r => { g.prep[r] = [...new Set((g.prep[r] || []).concat('dark'))]; }); gain(g, x, 1); }
    if (name === 'nightmare') flee(g, one, x);
    watch(g); if (!g.people.length && !g.due.length) dawn(g); return true;
  }
  function herd(g, room) { // the hound's scare: everyone with empty hands runs one room nearer the front door
    const to = route(g, room, DOOR); if (to < 0 || g.shut[room] || g.shut[to]) return; for (const p of guests(g, room)) if (p.carry < 0 && !p.holds && !p.host && !p.held) { p.room = to; p.lure = -1; think(g, p); emit(g, 'herded', { id: p.id, room: to }); }
  }
  function thud(g, x) { // the juggernaut arrives: everyone there is shaken, and drops what they hold. Then it stands still for an hour.
    const R = x.room, here = guests(g, R), n = Math.ceil(eff(g, x, 'fright') / 2); x.tired = true; g.noise[R] += 2; x.loud = g.hour; emit(g, 'thud', { ghost: x.id, room: R }); if (here.length) deed(g, x, 'tiny');
    for (const p of here) { if (p.carry >= 0 || p.holds) { release(g, p); think(g, p); } frighten(g, x, p, n, true); } watch(g); if (!g.people.length && !g.due.length) dawn(g);
  }
  // Drifting: one room an hour. A ghost riding a person walks them instead. Leaving an object is free.
  const reach = (g, x) => g.phase !== 'night' || !x.drift || x.caught || x.aboard || x.room < 0 || g.line.length ? [] : (x.into && x.into !== 'thing' ? walks(g, x.room) : (x.id === 'glim' ? [...new Set(ways(g, x.room).flatMap(r => [r].concat(ways(g, r))))].filter(r => r !== x.room) : x.id === 'tiny' ? walks(g, x.room) : ways(g, x.room)).filter(r => fits(g, r, x)));
  function drift(g, id, room) {
    const x = ghost(g, id); if (!x || !reach(g, x).includes(room)) return false; const host = x.into && x.into !== 'thing' ? person(g, x.into) : null;
    if (host) host.room = room; else x.into = null; x.drift = false; x.room = room; x.hidden = false; emit(g, 'drift', { ghost: id, room }); deed(g, x, 'glim'); if (id === 'tiny') thud(g, x); if (host) watch(g); return true;
  }

  // ---- The visitors' turn. pass() ends the player's hour, then step() plays one visitor at a time until it returns false.
  function pass(g) {
    if (g.phase !== 'night' || g.line.length) return false;
    if (g.hour === MIDNIGHT) for (const id of openRites(g)) if (RITE[id].midnight && RITE[id].test(g).every(q => q.ok)) { g.rites[id] = true; emit(g, 'rite', { ghost: id }); }
    if (g.hour === MIDNIGHT) for (const r of openSecrets(g)) if (HINT[r](g).every(q => q.ok)) { g.open[r] = true; emit(g, 'found', { room: r }); }
    g.line = g.people.map(p => p.id).concat('end'); return true;
  }
  // What the coming hour will do to the ghosts if nothing changes. It plays the hour on a copy, so it is always exactly right.
  // Losing a ghost must never come from luck: anything on this list can still be answered.
  function omens(g) {
    if (g.phase !== 'night' || g.line.length) return []; const h = create(1, save(g)), out = []; pass(h); while (step(h));
    for (const e of h.events) if (['hurt', 'caught', 'driven', 'taken', 'slipped'].includes(e.name) || (e.name === 'lifted' && e.ghost)) out.push({ kind: e.name, ghost: e.ghost, by: e.id, amount: e.amount || 0, room: e.room });
    if (h.events.some(e => e.name === 'wishLost')) out.push({ kind: 'wish' });
    return out;
  }
  function capture(g, p, x, how) {
    if (x.powers.includes('slip') && !x.slipped) { x.slipped = true; x.spirit = 1; x.into = null; const to = ways(g, x.room).filter(r => fits(g, r, x)); if (to.length) x.room = pick(g, to); emit(g, 'slipped', { ghost: x.id, room: x.room }); return; }
    if (x.into && x.into !== 'thing') { const h = person(g, x.into); if (h) h.host = null; } x.into = null; x.spirit = 0; x.bound = false; x.caught = p.id; x.room = p.room; p.holds = x.id; emit(g, 'caught', { ghost: x.id, id: p.id, room: p.room, how });
  }
  function step(g) {
    if (!g.line.length) return false; const id = g.line.shift(); if (id === 'end') { endHour(g); return false; }
    const p = person(g, id); if (!p) return g.line.length > 0; const d = p.plan, blocked = r => g.shut[r] || g.shut[p.room]; let did = d.do;
    if (d.do === 'held') { p.held--; } else if (d.do === 'go') {
      if (blocked(d.room) || !walks(g, p.room).includes(d.room)) did = 'stuck'; else { p.room = d.room; for (const x of g.ghosts) if (x.aboard === p.id || x.caught === p.id) x.room = p.room; }
    } else if (d.do === 'lift' && g.objects[p.room] && !g.shut[p.room]) {
      const x = inHouse(g, p.room).find(y => y.into === 'thing'); p.work++;
      if (x && x.powers.includes('anchor') && p.work < 2) did = 'heavy'; else { p.work = 0; g.objects[p.room] = false; p.carry = p.room; p.shakes = 0; if (x) x.aboard = p.id; emit(g, 'lifted', { id, room: p.room, ghost: x ? x.id : null }); }
    } else if (d.do === 'strip') { g.stripped[p.room] = 3; delete g.prep[p.room]; emit(g, 'stripped', { id, room: p.room }); }
    else if (d.do === 'calm') guests(g, p.room).forEach(o => { if (o !== p) o.fear = Math.max(0, o.fear - 4); });
    else if (d.do === 'out') {
      if (g.doorShut || g.shut[DOOR]) did = 'stuck'; else {
        const aboard = g.ghosts.filter(x => x.aboard === id || x.caught === id);
        for (const x of aboard) { g.ghosts = g.ghosts.filter(y => y !== x); Object.assign(x, { into: null, aboard: null, caught: null, room: -1 }); g.taken.push({ ghost: x, by: id, left: RESCUE }); g.tally.taken.push(x.id); emit(g, 'taken', { ghost: x.id, id, room: DOOR }); }
        if (p.carry >= 0) { g.back[p.carry] = 3; g.tally.lost.push(p.carry); emit(g, 'lost', { room: p.carry, id }); }
        g.people = g.people.filter(q => q !== p); watch(g, p, 'out');
      }
    } else if (d.do === 'trap' || d.do === 'drive') {
      const x = ghost(g, d.ghost); if (!x || x.room !== p.room || !seenBy(g, x, p.kind)) did = 'missed'; else {
        const might = TUNE.hurt + Math.floor(g.fame / TUNE.harder); let n = p.kind === 'hunter' ? Math.max(2, might - Math.floor(eff(g, x, 'veil') / 2)) : Math.max(2, might - Math.floor(eff(g, x, 'will') / 2)); if (x.id === 'tiny') n = Math.ceil(n / 2);
        if (p.kind === 'psychic') { if (x.into) { n++; const h = x.into !== 'thing' && person(g, x.into); if (h) { h.host = null; h.fear = Math.floor(h.fear / 2); } x.into = null; emit(g, 'driven', { ghost: x.id, id, room: p.room }); } x.bound = true; }
        x.spirit -= n; emit(g, 'hurt', { ghost: x.id, id, room: p.room, amount: n }); if (x.spirit <= 0) capture(g, p, x, d.do);
      }
    }
    emit(g, 'did', { id, did, room: p.room, end: d.end, ghost: d.ghost }); watch(g); return true;
  }
  function endHour(g) {
    for (const p of g.people.slice()) { const by = p.lingerBy && ghost(g, p.lingerBy); if (p.linger && by) { const n = p.linger; p.linger = 0; if (p.hits.length) { p.hits = []; frighten(g, by, p, n); continue; } } if (!p.hits.length) p.fear = Math.max(0, p.fear - 1); }
    for (const x of g.ghosts) {
      if (x.into && x.into !== 'thing') { x.spirit--; if (x.spirit <= 0) { const h = person(g, x.into); if (h) h.host = null; x.into = null; x.spirit = 1; emit(g, 'tired', { ghost: x.id, room: x.room }); } }
      if (x.room >= 0 && !x.caught) { const a = airs(g, x.room); if (a.includes('dark')) deed(g, x, 'ash'); if (a.includes('damp')) deed(g, x, 'fern'); }
      if (x.room >= 0 && !x.caught && inHouse(g, x.room).length > 1) deed(g, x, 'biscuit');
      if (x.room === DOOR) g.tally.hall = true;
    }
    g.noise = g.noise.map(n => Math.max(0, n - 2)); bell(g); if (g.hour + 1 >= HOURS || (!g.people.length && !g.due.length)) dawn(g); else newHour(g);
  }

  // ---- Rites. test() lists each part and whether it is true now, so the player can watch it while setting up.
  const linked = (g, rooms) => { if (!rooms.length) return 0; let best = 0; const left = new Set(rooms); while (left.size) { const q = [[...left][0]]; left.delete(q[0]); let n = 0; while (q.length) { const r = q.pop(); n++; for (const k of ways(g, r)) if (left.has(k)) { left.delete(k); q.push(k); } } best = Math.max(best, n); } return best; };
  const haunted = (g, air) => [...new Set(g.ghosts.filter(x => x.room >= 0 && !x.caught).map(x => x.room))].filter(r => !air || airs(g, r).includes(air));
  const RING = [3, 4, 5, 7]; // landing, bedroom, bathroom, nursery: a ring, once the stair is turned to close it
  const unlit = g => ROOMS.some((_, r) => g.open[r] && airs(g, r).includes('dark') && !haunted(g).includes(r) && ways(g, r).some(k => airs(g, k).includes('dark') && !haunted(g).includes(k)));
  const RITE = {
    glim:    { midnight: true, test: g => [{ key: 'riteGlim1', ok: unlit(g) }] },
    cinder:  { test: g => [{ key: 'riteCinder1', ok: !!g.open[9] }, { key: 'riteCinder2', ok: (g.tally.tricks || 0) >= 4 }] },
    biscuit: { test: g => { const l = g.ghosts.filter(x => x.room >= 0 && !x.caught); return [{ key: 'riteBiscuit1', ok: l.length >= 3 && l.every(x => FRONT.includes(x.room)) }, { key: 'riteBiscuit2', ok: g.phase === 'night' && (g.tally.left === undefined ? !g.people.length && !g.due.length : g.tally.left === 0) }]; } },
    tatter:  { midnight: true, test: g => { const h = haunted(g); return [{ key: 'riteTatter1', ok: h.includes(10) && inHouse(g, 10).length === 1 && !ways(g, 10).some(r => h.includes(r)) }, { key: 'riteTatter2', ok: !!g.open[10] && airs(g, 10).includes('cold') }]; } },
    tiny:    { midnight: true, test: g => [{ key: 'riteTiny1', ok: g.ghosts.filter(x => x.into === 'thing' && !x.aboard && !x.caught).length >= 3 }, { key: 'riteTiny2', ok: g.phase === 'evening' ? g.chosen > -1 && g.offers[g.chosen].cast.filter(c => c.hour <= MIDNIGHT).length >= 3 : g.people.length >= 3 }] },
    moth:    { midnight: true, test: g => [{ key: 'riteMoth1', ok: linked(g, haunted(g, 'cold')) >= 2 }] },
    juniper: { test: g => [{ key: 'riteJuniper1', ok: (g.tally.led || 0) > 0 }] },
    wick:    { test: g => [{ key: 'riteWick1', ok: g.phase !== 'evening' && g.tally.scares === 0 }, { key: 'riteWick2', ok: (g.tally.fled || []).length >= 2 }] },
    fern:    { midnight: true, test: g => [{ key: 'riteFern1', ok: linked(g, haunted(g)) >= 4 }, { key: 'riteFern2', ok: haunted(g, 'damp').length >= 3 }] },
    velvet:  { test: g => [{ key: 'riteVelvet1', ok: !!(g.tally.lost && !g.tally.lost.length && !g.tally.taken.length) }, { key: 'riteVelvet2', ok: (g.tally.met || []).some(id => folk(g, id).kind === 'psychic') }] },
    gloam:   { midnight: true, test: g => [{ key: 'riteGloam1', ok: RING.every(r => haunted(g, 'dark').includes(r)) }, { key: 'riteGloam3', ok: g.stair === 0 && !!g.open[7] }, { key: 'riteGloam2', ok: g.phase === 'evening' ? g.chosen > -1 && g.offers[g.chosen].bold : g.offers[g.chosen].bold }] }
  };
  // What gives a hidden room away. Shown as soon as the room in front of it is open.
  const HINT = { 12: g => [{ key: 'secWell1', ok: haunted(g).includes(9) && haunted(g).includes(1) }, { key: 'secWell2', ok: airs(g, 9).includes('quiet') }], 13: g => [{ key: 'secRed1', ok: haunted(g).includes(8) && haunted(g).includes(11) }, { key: 'secRed2', ok: ['dark'].every(a => airs(g, 8).includes(a)) }] };
  const openSecrets = g => Object.keys(SECRET).map(Number).filter(r => !g.open[r] && g.open[SECRET[r]]);
  const has = (g, id) => g.ghosts.some(x => x.id === id) || g.taken.some(t => t.ghost.id === id);
  // The next three to come. Someone lost for good can be called again by their rite.
  const openRites = g => RITES.filter(id => !has(g, id) && !g.rites[id]).slice(0, 3);

  function dawn(g) {
    if (g.phase !== 'night') return; bell(g, true); g.line = []; const T = g.tally, W = wish(g), done = !!W && W.state === 'done', clean = !T.lost.length && !T.taken.length;
    T.left = g.people.length + g.due.length; for (const p of g.people.slice()) { p.vessel = null; release(g, p); } g.people = []; g.due = [];
    for (const id of openRites(g)) if (!RITE[id].midnight && RITE[id].test(g).every(q => q.ok)) g.rites[id] = true;
    const alive = g.ghosts.filter(x => x.room >= 0); alive.forEach((x, i) => { gain(g, x, clean ? 3 : 1); if (x.room === DOOR) deed(g, x, 'moth'); alive.slice(i + 1).forEach(y => { if (close(g, x, y) && bond(g, x.id, y.id) >= 0) warm(g, x, y, .5); }); });
    g.kept = T.taken.length ? 0 : (g.kept || 0) + 1; const was = g.fame, good = done && !T.taken.length, bad = T.lost.length + T.taken.length > 1; if (clean) g.dread += 5 + g.fame; g.lastWish = W ? W.id : ''; if (done) g.wishes = (g.wishes || 0) + 1; g.fame = Math.max(1, g.fame + (good ? 1 : bad ? -1 : 0)); g.best = Math.max(g.best, g.fame);
    const joined = []; for (const id of RITES) if (g.rites[id] && !has(g, id)) { delete g.rites[id]; join(g, id, -1); joined.push(id); }
    const gone = []; for (const t of g.taken.slice()) if (!T.taken.includes(t.ghost.id) && --t.left <= 0) { g.taken = g.taken.filter(q => q !== t); if (g.ghosts.length < 2 || FIRST.includes(t.ghost.id)) { t.ghost.room = -1; t.ghost.spirit = 1; g.ghosts.push(t.ghost); joined.push(t.ghost.id); } else gone.push(t.ghost.id); }
    // A house is never left empty: if everyone was taken, one finds the way home alone.
    if (!g.ghosts.length && g.taken.length) { const t = g.taken.find(q => FIRST.includes(q.ghost.id)) || g.taken[0]; g.taken = g.taken.filter(q => q !== t); g.ghosts.push(t.ghost); joined.push(t.ghost.id); }
    for (const r in g.back) if (!T.lost.includes(Number(r)) && --g.back[r] <= 0) { g.objects[r] = true; delete g.back[r]; } for (const r in g.stripped) if (--g.stripped[r] <= 0) delete g.stripped[r];
    g.phase = 'dawn'; g.report = { night: g.night, kept: g.kept, clean, good, wish: W ? Object.assign({}, W) : null, fame: [was, g.fame], fled: T.fled, lost: T.lost, taken: T.taken, freed: T.freed, items: T.items, joined, gone }; g.night++; growing(g); emit(g, 'dawn', {});
  }
  // Levels. Every level adds a point the player places. Every second level also offers one of two powers.
  const need = x => 6 + 6 * x.lv;
  function growing(g) {
    for (const x of g.ghosts) while (x.xp >= need(x)) { x.xp -= need(x); x.lv++; let two = null;
      if (x.lv % 2 === 0) { const pool = Object.keys(POWERS).filter(k => !x.powers.includes(k) && !g.grow.some(q => q.id === x.id && q.powers && q.powers.includes(k)) && (POWERS[k].passive || POWERS[k].kind === x.type)); if (pool.length) { two = []; while (two.length < 2 && pool.length) two.push(pool.splice(Math.floor(rand(g) * pool.length), 1)[0]); } }
      g.grow.push({ id: x.id, lv: x.lv, stat: true, powers: two }); }
  }
  function grow(g, choice) {
    const q = g.grow[0], x = q && ghost(g, q.id); if (!q) return false; if (!x) { g.grow.shift(); return true; }
    if (q.stat && STATS.includes(choice)) { x.stats[choice]++; q.stat = false; } else if (!q.stat && q.powers && q.powers.includes(choice)) { x.powers.push(choice); q.powers = null; } else return false;
    if (!q.stat && !q.powers) g.grow.shift(); return true;
  }
  function nextEvening(g) { if (g.phase !== 'dawn' || g.grow.length) return false; const free = [1, 2, 0, 3, 4, 5, 6, 7, 8, 9, 10, 11]; evening(g); for (const x of g.ghosts) if (x.room < 0) { const r = free.find(i => g.open[i] && !inHouse(g, i).length); if (r !== undefined) x.room = r; } return true; }

  const api = { TUNE, ROOMS, OBJECTS, SECRET, STAIR, ENDS, ways, walks, hidden, wish, WISH, HINT, openSecrets, canOpen, turnStair, DOOR, HOURS, MIDNIGHT, ROOM_MAX, OPEN_COST, BACK_COST, AIRS, STATS, POWERS, CAST, RITES, RITE, KINDS, FOLK, ITEMS, FRIEND, KINDRED, create, save, airs, eff, because, bond, most, need, moves, act, reach, drift, pass, step, omens, chooseNight, prepare, openRoom, buyBack, teach, teachCost, wear, place, begin, openRites, grow, nextEvening, ghost, person, folk, guests, inHouse, blow };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Sim = api;
})(typeof window !== 'undefined' ? window : globalThis);

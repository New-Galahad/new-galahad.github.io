// The rules. No drawing and no words in here, so any platform or test can run it.
// The house, its ghosts and its dread are kept for good. A run is five nights, and there can be hundreds.
(function (root) {
  'use strict';

  // Plan, seen from above. People come in through the hall, room 7.
  const ROOMS = ['nursery', 'library', 'storeroom', 'bedroom', 'bathroom', 'study', 'kitchen', 'hall', 'parlour'];
  const OBJECTS = ['dollhouse', 'bookcase', 'trunk', 'bed', 'mirror', 'clock', 'stove', 'portrait', 'piano'];
  const NEXT = ROOMS.map((_, i) => [i - 3, i + 3, i % 3 ? i - 1 : -1, i % 3 < 2 ? i + 1 : -1].filter(j => j >= 0 && j < 9));
  const DOOR = 7, NIGHTS = 5, OPEN_COST = { 1: 160, 0: 420, 2: 950 };

  // base is where a kind starts out: fright, speed, grip. Every ghost is rolled from it, so no two are quite alike.
  const GHOSTS = {
    murmur:  { cost: 25, scare: 16, wait: 5,  hum: 4, base: [2, 3, 1] },
    knocker: { cost: 30, scare: 13, wait: 6,  hum: 2, base: [2, 1, 3] },
    chill:   { cost: 32, scare: 11, wait: 7,  hum: 3, base: [1, 2, 3] },
    shade:   { cost: 40, scare: 34, wait: 11, hum: 0, base: [4, 1, 1] }
  };
  const STATS = ['fright', 'speed', 'grip'], KNACKS = ['loner', 'friendly', 'nightowl', 'showoff', 'patient', 'restless'], NAMES = 24, ROSTER = 12, CALLERS = 3;
  const TYPES = Object.keys(GHOSTS);
  // What a ghost can make each object do. scare 0 means the trick helps in another way.
  const TRICKS = {
    piano: { wait: 13, scare: 0 }, stove: { wait: 12, scare: 14 }, mirror: { wait: 11, scare: 14 }, bed: { wait: 13, scare: 6 }, clock: { wait: 16, scare: 8 },
    portrait: { wait: 16, scare: 0 }, dollhouse: { wait: 16, scare: 0 }, bookcase: { wait: 15, scare: 28 }, trunk: { wait: 18, scare: 0 }
  };
  const SETS = ['stove', 'mirror', 'bed', 'bookcase', 'trunk']; // these need someone in the room, so an empty one sets a surprise
  const BOONS = ['echo', 'frost', 'quick', 'loud', 'heavy', 'greedy', 'wisps', 'dark', 'grip', 'keen'];
  const TWISTS = ['plain', 'crowd', 'brave', 'blackout', 'bells'];
  const NERVE = { mover: 35, sceptic: 55, cleanser: 43 };
  const GROW = { nerve: 1.24, pay: 1.12, invest: 1.16, house: 1.6 }, DAWN = 60, LIVES = 3, STEP = 2.2, HUM_EVERY = 3, CHAIN_TIME = 6;

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function create(seed, saved) {
    const g = { rand: rng(seed || 1), phase: 'home', run: 0, rank: 1, wins: 0, dread: 45, presence: 1, open: ROOMS.map((_, i) => i > 2), book: {}, ghosts: [], callers: [], nextId: 1, events: [] };
    const old = saved && saved.v === 2 ? older(g, saved) : saved && saved.v === 3 ? saved : null;
    if (old) { for (const k of ['run', 'rank', 'wins', 'dread', 'presence', 'open', 'nextId', 'book', 'callers']) if (old[k] !== undefined) g[k] = old[k]; g.ghosts = old.ghosts.map(fresh); }
    else g.ghosts.push(fresh({ id: g.nextId++, type: 'murmur', name: 0, stats: { fright: 2, speed: 3, grip: 2 }, spent: 0, paid: 0, loves: [7, 4], hates: 6, knack: 'restless', room: DOOR }));
    clearRun(g);
    g.twist = pick(g, TWISTS.slice(0, g.rank < 2 ? 1 : TWISTS.length));
    if (!g.callers.length) newCallers(g);
    if (old && old.mid) resume(g, old);
    return g;
  }
  const fresh = x => ({ id: x.id, type: x.type, name: x.name, stats: Object.assign({}, x.stats), spent: x.spent, paid: x.paid, loves: x.loves, hates: x.hates, knack: x.knack, room: x.room, home: x.room, post: x.room, wait: 0, trick: 0, hum: 0, quiet: false, travel: 0, busy: 0, todo: false });
  // Houses from the version before this one had levels in place of stats.
  function older(g, saved) {
    return Object.assign({}, saved, { ghosts: saved.ghosts.map(x => {
      const y = roll(g, x.type, 0, saved.ghosts.map(o => o.name)), n = x.level - 1; y.id = x.id; y.room = x.room;
      STATS.forEach((k, i) => { y.stats[k] += Math.floor((n + 2 - i) / 3) + (i ? 0 : Math.floor(n / 3)); }); y.spent = n; y.paid = GHOSTS[x.type].cost; x.name = y.name; return y;
    }) });
  }
  function roll(g, type, extra, used) {
    const stats = {}; STATS.forEach((k, i) => { stats[k] = GHOSTS[type].base[i]; });
    for (let i = 0; i < 1 + extra; i++) stats[pick(g, STATS)]++;
    const free = [...Array(NAMES).keys()].filter(n => !used.includes(n)), rooms = ROOMS.map((_, i) => i), loves = [];
    while (loves.length < 2) loves.push(rooms.splice(Math.floor(g.rand() * rooms.length), 1)[0]);
    return { id: 0, type, name: pick(g, free), stats, spent: 0, paid: 0, loves, hates: pick(g, rooms), knack: pick(g, KNACKS), room: -1 };
  }
  // Three ghosts wait in the garden. New ones come after every run, and later ones arrive stronger.
  function newCallers(g) {
    g.callers = []; const used = g.ghosts.map(x => x.name);
    for (let i = 0; i < CALLERS; i++) { const c = roll(g, pick(g, TYPES), Math.floor(g.rand() * 3) + Math.floor(g.rank / 3), used); used.push(c.name); g.callers.push(c); }
  }
  const points = x => STATS.reduce((n, k) => n + x.stats[k], 0);
  function clearRun(g) {
    Object.assign(g, { night: 1, objects: ROOMS.map((_, i) => g.open[i]), boons: {}, offer: [], people: [], queue: [], wisps: [], moved: {}, argue: null, calm: false, time: 0, dark: 0, darkLeft: 0, shut: 0, uneasy: 0, earned: 0, runEarned: 0, lostTonight: 0, last: null });
    for (const x of g.ghosts) { x.room = x.post = x.home; x.quiet = false; x.travel = 0; }
  }
  function save(g) {
    const keep = { v: 3, ghosts: g.ghosts.map(x => ({ id: x.id, type: x.type, name: x.name, stats: x.stats, spent: x.spent, paid: x.paid, loves: x.loves, hates: x.hates, knack: x.knack, room: x.home, post: x.post })) };
    for (const k of ['run', 'rank', 'wins', 'dread', 'presence', 'open', 'nextId', 'book', 'callers', 'twist']) keep[k] = g[k];
    if (g.phase === 'day' || g.phase === 'boon') keep.mid = { phase: g.phase, night: g.night, objects: g.objects, boons: g.boons, offer: g.offer, runEarned: g.runEarned };
    return JSON.parse(JSON.stringify(keep));
  }
  function resume(g, old) { Object.assign(g, old.mid); g.twist = old.twist; old.ghosts.forEach((x, i) => { g.ghosts[i].room = g.ghosts[i].post = x.post; }); }

  const pick = (g, list) => list[Math.floor(g.rand() * list.length)];
  const emit = (g, name, data) => g.events.push(Object.assign({ name }, data));
  const has = (g, boon) => g.boons[boon] || 0;
  const ghostIn = (g, room) => g.ghosts.find(x => x.room === room) || null;
  const calmTime = g => g.phase === 'home' || g.phase === 'day';
  const likes = (x, room) => x.loves.includes(room);

  const recruitCost = (g, c) => Math.round(GHOSTS[c.type].cost * points(c) / 7 * Math.pow(1.4, g.ghosts.length - 1) * Math.pow(1.06, g.rank - 1));
  const investCost = x => Math.round(14 * Math.pow(GROW.invest, x.spent));
  const presenceCost = g => Math.round(60 * Math.pow(GROW.house, g.presence - 1));
  const reclaimCost = g => Math.round(22 * Math.pow(GROW.pay, g.rank - 1));
  const refund = x => Math.round(x.paid * 0.5);
  // How a ghost feels about where it is and who is about.
  function mood(g, x, crowd) {
    const near = NEXT[x.room < 0 ? DOOR : x.room].filter(r => ghostIn(g, r)).length;
    const knack = x.knack === 'loner' ? (near ? 1 : 1.3) : x.knack === 'friendly' ? 1 + 0.1 * near : x.knack === 'nightowl' ? (g.dark > 0 ? 1.6 : 1) : x.knack === 'showoff' ? 1 + 0.2 * Math.max(0, (crowd || 1) - 1) : 1;
    return knack * (likes(x, x.room) ? 1.3 : x.hates === x.room ? 0.75 : 1);
  }
  const strength = (g, x, stat, crowd) => Math.pow(1.12, x.stats[stat] - 2) * Math.pow(1.09, g.presence - 1) * mood(g, x, crowd) * (1 + 0.25 * has(g, 'loud'));
  const power = (g, x, crowd) => strength(g, x, 'fright', crowd), hold = (g, x, crowd) => strength(g, x, 'grip', crowd);
  const scareWait = (g, x) => GHOSTS[x.type].wait * Math.max(0.4, Math.pow(0.95, x.stats.speed - 2)) * Math.pow(0.8, has(g, 'quick'));
  const trickWait = (g, x, room) => TRICKS[OBJECTS[room]].wait * Math.max(0.5, Math.pow(0.97, x.stats.grip - 2)) * Math.pow(0.75, has(g, 'grip'));

  function pay(g, cost) { if (!calmTime(g) || g.dread < cost) return false; g.dread -= cost; return true; }
  function recruit(g, k) {
    const c = g.callers[k]; if (!c || g.ghosts.length >= ROSTER) return null;
    const cost = recruitCost(g, c); if (!pay(g, cost)) return null;
    g.callers[k] = null; const x = fresh(c); x.id = g.nextId++; x.paid = cost; g.ghosts.push(x); return x;
  }
  function invest(g, id, stat) { const x = g.ghosts.find(y => y.id === id), cost = x && investCost(x); if (!x || !STATS.includes(stat) || !pay(g, cost)) return false; x.stats[stat]++; x.spent++; x.paid += cost; return true; }
  function letGo(g, id) { const x = g.ghosts.find(y => y.id === id); if (!calmTime(g) || !x || g.ghosts.length < 2) return false; g.dread += refund(x); g.ghosts = g.ghosts.filter(y => y !== x); return true; }
  function deepen(g) { if (!pay(g, presenceCost(g))) return false; g.presence++; return true; }
  function openRoom(g, room) { if (g.open[room] || !pay(g, OPEN_COST[room])) return false; g.open[room] = true; g.objects[room] = true; return true; }
  function reclaim(g, room) { if (!g.open[room] || g.objects[room] || !pay(g, reclaimCost(g))) return false; g.objects[room] = true; return true; }
  // Between runs a move is for good. Between nights it lasts for this run, so a lost object never loses you the ghost.
  function settle(g, x, room) { x.room = x.post = room; if (g.phase === 'home' || x.home < 0) x.home = room; }
  // Placing onto a taken room swaps the two ghosts.
  function place(g, id, room) {
    const x = g.ghosts.find(y => y.id === id);
    if (!calmTime(g) || !x || (room >= 0 && !g.objects[room])) return false;
    const other = room >= 0 ? ghostIn(g, room) : null;
    if (other && other !== x) settle(g, other, x.room);
    settle(g, x, room);
    return true;
  }

  function crew(g) {
    const n = g.night, list = [], add = (k, c) => { for (let i = 0; i < c; i++) list.push(k); };
    add('mover', 1 + Math.ceil(n * 0.8) + (g.twist === 'crowd' ? 2 : 0));
    add('sceptic', Math.floor((n + 1) / 3) + (g.rank > 6 ? 1 : 0));
    add('cleanser', (g.rank > 2 && n > 2 ? 1 : 0) + (g.twist === 'bells' ? 1 : 0) + (g.rank > 9 && n > 3 ? 1 : 0));
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(g.rand() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    return list;
  }
  const nerve = (g, kind) => NERVE[kind] * (g.rank < 2 ? 0.8 : 1) * Math.pow(GROW.nerve, g.rank - 1) * (1 + 0.12 * (g.night - 1)) * (g.twist === 'crowd' ? 0.8 : g.twist === 'brave' ? 1.25 : 1);

  function startNight(g) {
    if (!calmTime(g) || !g.ghosts.some(x => x.room >= 0 && g.objects[x.room])) return false;
    if (g.phase === 'home') { g.run++; g.runEarned = 0; }
    g.phase = 'night';
    Object.assign(g, { time: 0, sunrise: false, people: [], wisps: [], moved: {}, argue: null, nextArgue: 8 + 8 * g.rand(), calm: false, nextWisp: 4, lostTonight: 0, earned: 0, shut: 0, uneasy: 0, dark: g.twist === 'blackout' ? 10 : 0, darkLeft: 1 + has(g, 'dark') });
    g.queue = crew(g).map((kind, i) => ({ kind, at: 1 + i * 3.6 })); g.arrivals = g.queue.length;
    for (const x of g.ghosts) Object.assign(x, { wait: 0, trick: 0, hum: 0, quiet: false, travel: 0, busy: 0, todo: false, ride: false, rode: false });
    return true;
  }

  function route(g, from, to) {
    if (from === to) return [];
    const seen = { [from]: -1 }, q = [from];
    while (q.length) {
      const r = q.shift();
      for (const n of NEXT[r]) if (g.open[n] && !(n in seen)) {
        seen[n] = r;
        if (n === to) { const path = [n]; let p = r; while (p !== from) { path.unshift(p); p = seen[p]; } return path; }
        q.push(n);
      }
    }
    return [];
  }

  function aim(g, p) {
    let choice = [];
    const others = g.people.filter(o => o !== p).map(o => o.target);
    if (p.kind === 'mover') {
      choice = g.objects.map((there, i) => there ? i : -1).filter(i => i >= 0);
      const free = choice.filter(i => !others.includes(i));
      if (free.length) choice = free;
    } else if (p.kind === 'cleanser') choice = g.ghosts.filter(x => x.room >= 0 && !x.quiet).map(x => x.room);
    else if (p.visits < 4) choice = ROOMS.map((_, i) => i).filter(i => g.open[i] && i !== p.room);
    p.job = 0; p.lured = false;
    if (!choice.length) { p.state = 'leave'; p.target = DOOR; return; }
    p.target = pick(g, choice); p.state = 'walk';
  }

  // type is what the chain counts (a ghost, or 'thing' for any object). way is what the fright book remembers.
  function frighten(g, p, amount, type, way) {
    if (p.state === 'flee') return;
    p.by = way || type;
    if (type && g.argue && g.argue.ids.includes(p.id)) endArgue(g);
    let unaware = false;
    if (type) {
      const longer = has(g, 'echo');
      p.chain = (p.lastType && p.lastType !== type && g.time - p.lastAt < CHAIN_TIME + 2 * longer) ? Math.min(3 + longer, p.chain + 1) : 1;
      p.lastType = type; p.lastAt = g.time;
      unaware = p.moment > 0;
      amount *= p.chain * (unaware ? 2 : 1) * (g.dark > 0 ? 1.5 : 1) * (g.uneasy > 0 ? 1.4 : 1);
      if (unaware) p.moment = 0;
    }
    p.fear += amount; p.calmAt = g.time + 3;
    if (type) emit(g, 'scare', { id: p.id, room: p.room, amount: Math.round(amount), chain: p.chain, unaware });
    if (p.fear < p.nerve) return;
    p.fear = p.nerve;
    if (p.carry >= 0) {
      putBack(g, p);
    }
    Object.assign(p, { state: 'flee', target: DOOR, stun: 0, move: 0, moment: 0 });
    const page = p.kind + ':' + p.by; g.book[page] = (g.book[page] || 0) + 1;
    if (g.book[page] === 1) earn(g, 6 * Math.pow(GROW.pay, g.rank - 1), 'page', { id: p.id, kind: p.kind, way: p.by, room: p.room });
    earn(g, p.nerve / 4 * Math.pow(GROW.pay / GROW.nerve, g.rank - 1) * (g.twist === 'brave' ? 1.4 : 1), 'fled', { id: p.id, kind: p.kind, room: p.room });
  }
  function putBack(g, p) {
    g.objects[p.carry] = true;
    const back = ghostIn(g, p.carry); if (back) { back.quiet = false; back.ride = false; }
    emit(g, 'dropped', { room: p.carry }); p.carry = -1;
  }
  function endArgue(g) { for (const p of g.people) if (g.argue.ids.includes(p.id)) p.stun = Math.min(p.stun, .3); g.argue = null; }
  function earn(g, amount, name, data) {
    const gain = Math.max(1, Math.round(amount * (1 + 0.3 * has(g, 'greedy'))));
    g.dread += gain; g.earned += gain; g.runEarned += gain;
    emit(g, name, Object.assign({ gain }, data));
  }
  // Objects carried right out of the house. Three missing ends the run.
  const missing = g => ROOMS.filter((_, i) => g.open[i] && !g.objects[i] && !g.people.some(p => p.carry === i && !p.gone)).length;
  const awake = (g, room) => { const x = ghostIn(g, room); return g.phase === 'night' && !g.sunrise && x && !x.quiet && x.travel <= 0 ? x : null; };
  const inRoom = (g, room) => g.people.filter(p => p.room === room && p.state !== 'flee');

  // Things a player does at night. All of them are "choose a room".
  function haunt(g, room) {
    const x = awake(g, room); if (!x || x.wait > 0) return false;
    x.wait = scareWait(g, x);
    emit(g, 'haunt', { room, type: x.type });
    const crowd = inRoom(g, room);
    for (const p of crowd) {
      frighten(g, p, GHOSTS[x.type].scare * power(g, x, crowd.length) * (x.knack === 'patient' && p.moment > 0 ? 1.4 : 1), x.type);
      if (p.state === 'flee') continue;
      if (x.type === 'chill') p.stun = 3.5 + 2 * has(g, 'frost');
      if (x.type === 'knocker') {
        const near = NEXT[room].filter(r => g.open[r]), best = near.find(r => awake(g, r));
        p.room = best === undefined ? near[0] : best; p.job = 0; p.move = 0;
      }
    }
    return true;
  }
  // A ghost whose object is carried off rides along inside it. Two shakes and the mover lets go. Each ghost can do it once a night.
  const carrier = (g, room) => g.people.find(p => p.room === room && p.carry >= 0 && p.state !== 'flee' && g.ghosts.some(x => x.room === p.carry && x.ride)) || null;
  function shake(g, room) {
    const p = g.phase === 'night' && !g.sunrise ? carrier(g, room) : null; if (!p || p.shaken > 0) return false;
    const x = ghostIn(g, p.carry), thing = p.carry; p.shakes++; p.shaken = 1.4; p.stun = 1.1;
    emit(g, 'shaken', { room, object: thing, id: p.id });
    frighten(g, p, 8 * hold(g, x), 'thing', OBJECTS[thing]);
    x.rode = true;
    if (p.state !== 'flee' && p.shakes > 1) { putBack(g, p); aim(g, p); }
    return true;
  }
  function possess(g, room) {
    const x = awake(g, room), thing = OBJECTS[room]; if (!x || x.trick > 0 || !g.objects[room]) return false;
    const spec = TRICKS[thing], here = inRoom(g, room), hit = p => frighten(g, p, spec.scare * hold(g, x, here.length), 'thing', thing);
    // With nobody watching, the furniture moves. The next person in finds it.
    if (!here.length && SETS.includes(thing)) { if (g.moved[room]) return false; g.moved[room] = 20 * hold(g, x); x.trick = trickWait(g, x, room); x.busy = 1.6; emit(g, 'moved', { room, type: x.type }); return true; }
    if (thing === 'trunk') {
      const p = here.filter(o => o.fear >= o.nerve * 0.5).sort((a, b) => b.nerve - a.nerve)[0];
      if (!p) return false;
      frighten(g, p, p.nerve, 'thing', thing);
    }
    x.trick = trickWait(g, x, room); x.busy = 1.6;
    emit(g, 'possess', { room, type: x.type, thing });
    if (thing === 'piano') for (const p of g.people) if (p.state !== 'flee' && p.state !== 'leave' && p.carry < 0 && NEXT[room].includes(p.room)) Object.assign(p, { target: room, state: 'walk', lured: true, job: 0, move: STEP * 0.6 });
    if (thing === 'stove') here.forEach(p => { p.job = 0; hit(p); });
    if (thing === 'mirror') here.forEach(p => frighten(g, p, spec.scare * hold(g, x, here.length) * (here.length === 1 ? 2 : 1), 'thing', thing));
    if (thing === 'bed') here.forEach(p => { hit(p); if (p.state !== 'flee') p.stun = 5 + 2 * has(g, 'frost'); });
    if (thing === 'clock') g.people.forEach(hit);
    if (thing === 'portrait') g.shut = 7;
    if (thing === 'dollhouse') g.uneasy = 7;
    if (thing === 'bookcase') here.forEach(hit);
    return true;
  }
  // then: possess the object there on arrival
  function send(g, from, to, then) {
    const x = awake(g, from); if (!x || from === to || !g.objects[to]) return false;
    const other = ghostIn(g, to); if (other && (other.quiet || other.travel > 0)) return false;
    const far = Math.max(1, route(g, from, to).length);
    const quick = x.knack === 'restless' ? 0.5 : 1; x.room = to; x.travel = 0.7 * far * quick; x.todo = !!then; if (x.knack === 'restless') x.wait = 0;
    if (other) { other.room = from; other.travel = 0.7 * far; other.todo = false; }
    emit(g, 'sent', { from, room: to, type: x.type });
    return true;
  }
  function gather(g, room) {
    const w = g.wisps.find(o => o.room === room); if (g.phase !== 'night' || !w) return false;
    g.wisps = g.wisps.filter(o => o !== w);
    earn(g, 2 * Math.pow(GROW.pay, g.rank - 1), 'gathered', { room });
    return true;
  }
  function lightsOut(g) { if (g.phase !== 'night' || g.darkLeft < 1 || g.dark > 0) return false; g.darkLeft--; g.dark = 8; emit(g, 'dark'); return true; }

  function tickPerson(g, p, dt) {
    if (p.moment > 0) p.moment -= dt;
    if (p.shaken > 0) p.shaken -= dt;
    if (g.moved[p.room] && p.state !== 'flee') { const much = g.moved[p.room]; delete g.moved[p.room]; emit(g, 'found', { room: p.room, id: p.id }); frighten(g, p, much, 'thing', OBJECTS[p.room]); if (p.state !== 'flee') p.stun = 1; }
    if (p.stun > 0) { p.stun -= dt; return; }
    if (p.state !== 'flee' && g.time > p.calmAt) p.fear = Math.max(0, p.fear - p.nerve * 0.03 * dt);
    const pace = p.state === 'flee' ? 2.2 : p.carry >= 0 ? Math.pow(0.75, has(g, 'heavy')) : 1;
    if (p.room !== p.target) {
      p.move += dt * pace;
      if (p.move >= STEP) { p.move = 0; p.room = route(g, p.room, p.target)[0]; }
      return;
    }
    if (p.state === 'leave' || p.state === 'flee') {
      if (p.state === 'leave' && g.shut > 0 && !g.sunrise) return;
      p.move += dt * pace;
      if (p.move < STEP) return;
      p.gone = true;
      if (p.carry >= 0) { g.lostTonight++; emit(g, 'lost', { room: p.carry, left: LIVES - missing(g) }); }
      return;
    }
    p.job += dt; p.nextMoment -= dt;
    if (p.nextMoment <= 0) { p.moment = 3.5 + 1.5 * has(g, 'keen'); p.nextMoment = 7 + 5 * g.rand(); emit(g, 'moment', { id: p.id, room: p.room }); }
    if (p.lured) { if (p.job >= 4) aim(g, p); return; }
    if (p.kind === 'mover') {
      if (!g.objects[p.target]) return aim(g, p);
      if (p.job < 8 * (1 + 0.25 * has(g, 'heavy'))) return;
      g.objects[p.target] = false;
      const x = ghostIn(g, p.target); if (x) { x.ride = !x.quiet && x.travel <= 0 && !x.rode; x.quiet = true; }
      delete g.moved[p.target];
      Object.assign(p, { carry: p.target, state: 'leave', target: DOOR, move: 0, shakes: 0, shaken: 0 });
      emit(g, 'taken', { room: p.carry, ride: !!x && x.ride });
    } else if (p.kind === 'cleanser') {
      const x = ghostIn(g, p.target); if (!x || x.quiet) return aim(g, p);
      if (p.job >= 7) { x.quiet = true; emit(g, 'quieted', { room: p.target, type: x.type }); aim(g, p); }
    } else if (p.job >= 4) { p.visits++; aim(g, p); }
  }

  function tick(g, dt) {
    if (g.phase !== 'night') return;
    g.time += dt;
    if (g.time >= DAWN + 4 * g.night && !g.sunrise) {
      g.sunrise = true; g.shut = 0; emit(g, 'sunrise');
      for (const p of g.people) if (p.state !== 'flee' && p.state !== 'leave') Object.assign(p, { state: 'leave', target: DOOR, move: 0, stun: 0 });
    }
    for (const k of ['dark', 'shut', 'uneasy']) g[k] = Math.max(0, g[k] - dt);
    while (g.queue.length && g.queue[0].at <= g.time) {
      const kind = g.queue.shift().kind;
      const p = { id: g.nextId++, kind, room: DOOR, target: DOOR, state: 'walk', fear: 0, nerve: nerve(g, kind), job: 0, move: 0, stun: 0, carry: -1, visits: 0, chain: 1, shakes: 0, shaken: 0, by: null,
        lastType: null, lastAt: -99, calmAt: 0, gone: false, moment: 0, nextMoment: 2 + 3 * g.rand(), lured: false };
      g.people.push(p); aim(g, p); emit(g, 'arrived', { id: p.id, kind });
    }
    // Two people together may start to blame each other. Leave them to it and both lose their nerve.
    if (g.argue) { g.argue.left -= dt; if (g.argue.left <= 0) { const two = g.people.filter(p => g.argue.ids.includes(p.id)), room = g.argue.room; g.argue = null; emit(g, 'argued', { room }); for (const p of two) frighten(g, p, p.nerve * .3, null, p.by || 'murmur'); } }
    else if (g.time > g.nextArgue && !g.sunrise) for (let i = 0; i < 9; i++) {
      const two = inRoom(g, i).filter(p => p.carry < 0 && p.state === 'walk' && p.stun <= 0); if (two.length < 2) continue;
      g.argue = { room: i, left: 5, ids: two.slice(0, 2).map(p => p.id) }; g.nextArgue = g.time + 18 + 8 * g.rand(); two.slice(0, 2).forEach(p => { p.stun = 5; p.moment = 0; }); emit(g, 'argue', { room: i }); break;
    }
    // Last night: they decide it is over, everybody relaxes at once, and every ghost is ready.
    if (g.night === NIGHTS && !g.calm && !g.queue.length && g.time > 1 + g.arrivals * 3.6 + 2 && !g.sunrise) {
      const all = g.people.filter(p => p.state !== 'flee'); g.calm = true;
      if (all.length) { if (g.argue) g.argue = null; for (const p of all) { p.moment = 6; p.stun = Math.max(p.stun, 4); } for (const x of g.ghosts) x.wait = x.trick = 0; emit(g, 'allClear', { n: all.length }); }
    }
    if (g.time >= g.nextWisp) {
      const free = ROOMS.map((_, i) => i).filter(i => g.open[i] && !g.wisps.some(w => w.room === i));
      if (free.length) { const room = pick(g, free); g.wisps.push({ room, left: 7 }); emit(g, 'wisp', { room }); }
      g.nextWisp = g.time + (7 + 3 * g.rand()) / (1 + has(g, 'wisps'));
    }
    g.wisps.forEach(w => { w.left -= dt; }); g.wisps = g.wisps.filter(w => w.left > 0);
    for (const x of g.ghosts) {
      if (x.room < 0) continue;
      for (const k of ['wait', 'trick', 'travel', 'busy']) x[k] = Math.max(0, x[k] - dt);
      if (x.todo && x.travel <= 0) { x.todo = false; possess(g, x.room); }
      const hum = GHOSTS[x.type].hum;
      if (x.quiet || !hum || x.travel > 0) continue;
      x.hum += dt;
      if (x.hum >= HUM_EVERY) { x.hum = 0; for (const p of inRoom(g, x.room)) frighten(g, p, hum * power(g, x), null, x.type); }
    }
    for (const p of g.people.slice()) tickPerson(g, p, dt);
    g.people = g.people.filter(p => !p.gone);
    if (missing(g) >= LIVES || (!g.queue.length && !g.people.length)) endNight(g);
  }

  function endNight(g) {
    if (!g.lostTonight) earn(g, (5 + 2 * g.night) * Math.pow(GROW.pay, g.rank - 1), 'untouched', {});
    for (const x of g.ghosts) { x.quiet = x.ride = false; x.travel = 0; x.room = x.post = x.post >= 0 && g.objects[x.post] ? x.post : -1; }
    const held = missing(g) < LIVES;
    g.people = []; g.wisps = [];
    emit(g, 'dawn', { night: g.night, earned: g.earned, lost: g.lostTonight });
    if (!held || g.night >= NIGHTS) {
      const won = held, before = g.rank;
      if (won) { g.rank++; g.wins++; }
      const last = { won, earned: g.runEarned, rank: before, run: g.run };
      clearRun(g); g.phase = 'home'; g.last = last; newCallers(g);
      g.twist = pick(g, TWISTS.slice(0, g.rank < 2 ? 1 : TWISTS.length));
      emit(g, 'runOver', last);
    } else {
      g.night++; g.phase = 'boon'; g.offer = [];
      while (g.offer.length < 3) { const b = pick(g, BOONS); if (!g.offer.includes(b)) g.offer.push(b); }
    }
  }
  function takeBoon(g, name) {
    if (g.phase !== 'boon' || !g.offer.includes(name)) return false;
    g.boons[name] = has(g, name) + 1; g.offer = []; g.phase = 'day';
    return true;
  }

  const api = { GROW, KINDS: Object.keys(NERVE), PAGES: Object.keys(NERVE).flatMap(k => [...TYPES, ...OBJECTS].map(w => k + ':' + w)), LIVES, missing, ROOMS, OBJECTS, NEXT, DOOR, NIGHTS, OPEN_COST, GHOSTS, TYPES, STATS, KNACKS, NAMES, ROSTER, TRICKS, BOONS, TWISTS,
    create, save, recruit, invest, letGo, deepen, openRoom, reclaim, place, startNight, haunt, possess, shake, carrier, send, gather, lightsOut, tick, takeBoon, ghostIn, awake,
    recruitCost, investCost, presenceCost, reclaimCost, refund, points, mood, scareWait, trickWait, likes, route };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Sim = api;
})(typeof window !== 'undefined' ? window : globalThis);

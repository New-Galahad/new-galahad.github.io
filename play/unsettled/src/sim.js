// The rules. No drawing and no words in here, so any platform or test can run it.
(function (root) {
  'use strict';

  // Plan of the house. 0 1 2 upstairs, 3 4 5 downstairs. People come in through room 4.
  const ROOMS = ['bedroom', 'bathroom', 'study', 'kitchen', 'hall', 'parlour'];
  const OBJECTS = ['bed', 'mirror', 'clock', 'stove', 'portrait', 'piano'];
  const NEXT = [[1, 3], [0, 2, 4], [1, 5], [0, 4], [3, 5, 1], [4, 2]];
  const DOOR = 4;
  const LAST_NIGHT = 10;

  const GHOSTS = {
    murmur:  { cost: 25, scare: 16, wait: 7,  hum: 4, likes: ['mirror', 'portrait'] },
    knocker: { cost: 35, scare: 12, wait: 8,  hum: 2, likes: ['piano', 'stove'] },
    chill:   { cost: 45, scare: 10, wait: 10, hum: 3, likes: ['bed', 'mirror'] },
    shade:   { cost: 70, scare: 36, wait: 15, hum: 0, likes: ['clock', 'portrait'] }
  };
  const TYPES = Object.keys(GHOSTS);
  const STEP = 2.2, HUM_EVERY = 3, CHAIN_TIME = 6, CHAIN_MAX = 3;

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function create(seed) {
    const g = {
      seed: seed || 1, rand: rng(seed || 1), phase: 'day', night: 1, dread: 40, presence: 1,
      objects: OBJECTS.map(() => true), ghosts: [], people: [], queue: [], time: 0,
      nextId: 1, events: [], lostTonight: 0, fledTonight: 0, earned: 0
    };
    addGhost(g, 'murmur');
    return g;
  }

  function addGhost(g, type) {
    const x = { id: g.nextId++, type, room: -1, level: 1, wait: 0, hum: 0, quiet: false };
    g.ghosts.push(x);
    return x;
  }

  const emit = (g, name, data) => g.events.push(Object.assign({ name }, data));
  const ghostIn = (g, room) => g.ghosts.find(x => x.room === room) || null;
  const recruitCost = (g, type) => Math.round(GHOSTS[type].cost * Math.pow(1.45, g.ghosts.filter(x => x.type === type).length));
  const levelCost = x => Math.round(GHOSTS[x.type].cost * 0.8 * x.level);
  const presenceCost = g => Math.round(35 * Math.pow(g.presence, 1.5));
  const reclaimCost = g => 30 + 5 * g.night;
  const likes = (x, room) => room >= 0 && GHOSTS[x.type].likes.includes(OBJECTS[room]);
  const power = (g, x) => (1 + 0.35 * (x.level - 1)) * (1 + 0.2 * (g.presence - 1)) * (likes(x, x.room) ? 1.5 : 1);

  function pay(g, cost) {
    if (g.phase !== 'day' || g.dread < cost) return false;
    g.dread -= cost;
    return true;
  }
  const recruit = (g, type) => pay(g, recruitCost(g, type)) ? addGhost(g, type) : null;
  function strengthen(g, id) {
    const x = g.ghosts.find(y => y.id === id);
    if (!x || !pay(g, levelCost(x))) return false;
    x.level++;
    return true;
  }
  function deepen(g) { if (!pay(g, presenceCost(g))) return false; g.presence++; return true; }
  function reclaim(g, room) {
    if (g.objects[room] || !pay(g, reclaimCost(g))) return false;
    g.objects[room] = true;
    return true;
  }
  // Placing onto a taken room swaps the two ghosts.
  function place(g, id, room) {
    const x = g.ghosts.find(y => y.id === id);
    if (g.phase !== 'day' || !x || (room >= 0 && !g.objects[room])) return false;
    const other = room >= 0 ? ghostIn(g, room) : null;
    if (other && other !== x) other.room = x.room;
    x.room = room;
    return true;
  }

  function crew(n) {
    const list = [];
    const movers = Math.min(6, 1 + Math.floor(n * 0.6));
    for (let i = 0; i < movers; i++) list.push('mover');
    if (n >= 3) for (let i = 0; i < Math.floor(n / 3); i++) list.push('sceptic');
    if (n >= 5) for (let i = 0; i < Math.floor((n - 2) / 3); i++) list.push('cleanser');
    return list;
  }
  const NERVE = { mover: n => 34 + 7 * n, sceptic: n => 52 + 9 * n, cleanser: n => 40 + 7 * n };

  function startNight(g) {
    if (g.phase !== 'day' || !g.ghosts.some(x => x.room >= 0)) return false;
    g.phase = 'night'; g.time = 0; g.people = []; g.lostTonight = 0; g.fledTonight = 0; g.earned = 0;
    const list = crew(g.night);
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(g.rand() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    g.queue = list.map((kind, i) => ({ kind, at: 1 + i * 4 }));
    for (const x of g.ghosts) { x.wait = 0; x.hum = 0; x.quiet = false; }
    return true;
  }

  function route(from, to) {
    if (from === to) return [];
    const seen = { [from]: -1 }, q = [from];
    while (q.length) {
      const r = q.shift();
      for (const n of NEXT[r]) if (!(n in seen)) {
        seen[n] = r;
        if (n === to) { const path = [n]; let p = r; while (p !== from) { path.unshift(p); p = seen[p]; } return path; }
        q.push(n);
      }
    }
    return [];
  }
  const pick = (g, list) => list[Math.floor(g.rand() * list.length)];

  function aim(g, p) {
    let choice = [];
    const others = g.people.filter(o => o !== p).map(o => o.target);
    if (p.kind === 'mover') {
      choice = g.objects.map((has, i) => has ? i : -1).filter(i => i >= 0);
      const free = choice.filter(i => !others.includes(i));
      if (free.length) choice = free;
    } else if (p.kind === 'cleanser') {
      choice = g.ghosts.filter(x => x.room >= 0 && !x.quiet).map(x => x.room);
    } else if (p.visits < 4) {
      choice = [0, 1, 2, 3, 4, 5].filter(i => i !== p.room);
    }
    p.job = 0;
    if (!choice.length) { p.state = 'leave'; p.target = DOOR; return; }
    p.target = pick(g, choice);
    p.state = 'walk';
  }

  function frighten(g, p, amount, type) {
    if (p.state === 'flee') return;
    if (type) {
      p.chain = (p.lastType && p.lastType !== type && g.time - p.lastAt < CHAIN_TIME) ? Math.min(CHAIN_MAX, p.chain + 1) : 1;
      p.lastType = type;
      p.lastAt = g.time;
      amount *= p.chain;
    }
    p.fear += amount;
    p.calmAt = g.time + 3;
    if (type) emit(g, 'scare', { id: p.id, room: p.room, amount: Math.round(amount), chain: p.chain });
    if (p.fear < p.nerve) return;
    p.fear = p.nerve;
    if (p.carry >= 0) {
      g.objects[p.carry] = true;
      const back = ghostIn(g, p.carry);
      if (back) back.quiet = false;
      emit(g, 'dropped', { room: p.carry });
      p.carry = -1;
    }
    p.state = 'flee'; p.target = DOOR; p.stun = 0; p.move = 0;
    const gain = Math.round(p.nerve / 4.2);
    g.dread += gain; g.earned += gain; g.fledTonight++;
    emit(g, 'fled', { id: p.id, kind: p.kind, gain });
  }

  // The one thing a player does at night: call on the ghost in a room.
  function haunt(g, room) {
    const x = ghostIn(g, room);
    if (g.phase !== 'night' || !x || x.quiet || x.wait > 0) return false;
    const spec = GHOSTS[x.type];
    x.wait = spec.wait;
    emit(g, 'haunt', { room, type: x.type });
    for (const p of g.people.filter(o => o.room === room && o.state !== 'flee')) {
      frighten(g, p, spec.scare * power(g, x), x.type);
      if (p.state === 'flee') continue;
      if (x.type === 'chill') p.stun = 4;
      if (x.type === 'knocker') {
        const near = NEXT[room].filter(r => ghostIn(g, r) && !ghostIn(g, r).quiet);
        p.room = near.length ? near[0] : NEXT[room][0];
        p.job = 0; p.move = 0;
      }
    }
    return true;
  }

  function tickPerson(g, p, dt) {
    if (p.stun > 0) { p.stun -= dt; return; }
    if (p.state !== 'flee' && g.time > p.calmAt) p.fear = Math.max(0, p.fear - 1.5 * dt);
    if (p.room !== p.target) {
      p.move += dt * (p.state === 'flee' ? 2.2 : 1);
      if (p.move >= STEP) { p.move = 0; p.room = route(p.room, p.target)[0]; }
      return;
    }
    if (p.state === 'leave' || p.state === 'flee') {
      p.move += dt * (p.state === 'flee' ? 2.2 : 1);
      if (p.move < STEP) return;
      p.gone = true;
      if (p.carry >= 0) { g.lostTonight++; emit(g, 'lost', { room: p.carry }); }
      return;
    }
    p.job += dt;
    if (p.kind === 'mover') {
      if (!g.objects[p.target]) return aim(g, p);
      if (p.job >= 8) {
        g.objects[p.target] = false;
        const x = ghostIn(g, p.target);
        if (x) x.quiet = true;
        p.carry = p.target; p.state = 'leave'; p.target = DOOR; p.move = 0;
        emit(g, 'taken', { room: p.carry });
      }
    } else if (p.kind === 'cleanser') {
      const x = ghostIn(g, p.target);
      if (!x || x.quiet) return aim(g, p);
      if (p.job >= 7) { x.quiet = true; emit(g, 'quieted', { room: p.target, type: x.type }); aim(g, p); }
    } else if (p.job >= 4) { p.visits++; aim(g, p); }
  }

  function tick(g, dt) {
    if (g.phase !== 'night') return;
    g.time += dt;
    while (g.queue.length && g.queue[0].at <= g.time) {
      const kind = g.queue.shift().kind;
      const p = { id: g.nextId++, kind, room: DOOR, target: DOOR, state: 'walk', fear: 0, nerve: NERVE[kind](g.night),
        job: 0, move: 0, stun: 0, carry: -1, visits: 0, chain: 1, lastType: null, lastAt: -99, calmAt: 0, gone: false };
      g.people.push(p); aim(g, p);
      emit(g, 'arrived', { id: p.id, kind });
    }
    for (const x of g.ghosts) {
      if (x.room < 0) continue;
      x.wait = Math.max(0, x.wait - dt);
      const hum = GHOSTS[x.type].hum;
      if (x.quiet || !hum) continue;
      x.hum += dt;
      if (x.hum >= HUM_EVERY) {
        x.hum = 0;
        for (const p of g.people) if (p.room === x.room) frighten(g, p, hum * power(g, x), null);
      }
    }
    for (const p of g.people) tickPerson(g, p, dt);
    g.people = g.people.filter(p => !p.gone);
    if (!g.queue.length && !g.people.length) endNight(g);
  }

  function endNight(g) {
    if (!g.lostTonight) { const bonus = 8 + 2 * g.night; g.dread += bonus; g.earned += bonus; }
    for (const x of g.ghosts) { x.quiet = false; if (x.room >= 0 && !g.objects[x.room]) x.room = -1; }
    const standing = g.objects.filter(Boolean).length;
    g.phase = !standing ? 'lost' : g.night >= LAST_NIGHT ? 'won' : 'day';
    emit(g, 'dawn', { night: g.night, earned: g.earned, lost: g.lostTonight, fled: g.fledTonight });
    if (g.phase === 'day') g.night++;
  }

  const api = { ROOMS, OBJECTS, NEXT, DOOR, LAST_NIGHT, GHOSTS, TYPES, NERVE, STEP, create, recruit, strengthen, deepen, reclaim,
    place, startNight, haunt, tick, ghostIn, recruitCost, levelCost, presenceCost, reclaimCost, likes, crew, route };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Sim = api;
})(typeof window !== 'undefined' ? window : globalThis);

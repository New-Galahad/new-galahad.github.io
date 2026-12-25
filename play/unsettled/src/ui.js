// Everything the player reads and touches. The house fills the screen. Drag a ghost, or choose it and then choose where:
// both do the same thing, so touch, mouse, keyboard, controller and screen readers can all play.
(function () {
  'use strict';
  const S = window.Sim, A = window.Art, LANG = window.LANG, $ = id => document.getElementById(id), root = document.documentElement;
  const disk = { get(k) { try { return JSON.parse(localStorage.getItem('unsettled.' + k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem('unsettled.' + k, JSON.stringify(v)); } catch (e) {} } };
  const q = new URLSearchParams(location.search), test = q.has('test'), ask = m => matchMedia(m).matches;
  // Made up languages for tests: every phrase longer, and the second one right to left. They find layouts that only fit English.
  if (test) for (const [code, dir, extra] of [['xl', 'ltr', 'lorem ipsum dolor'], ['xr', 'rtl', 'نص تجريبي طويل']]) LANG[code] = Object.fromEntries(Object.entries(LANG.en).map(([k, v]) => [k, k === '_dir' ? dir : k === '_name' ? code : v + ' ' + extra.slice(0, Math.max(2, Math.ceil(v.replace(/\{\w+\}/g, '').length * .4)))]));
  const guess = () => { for (const l of navigator.languages || []) { const c = l.toLowerCase().split('-')[0]; if (LANG[c]) return c; } return 'en'; };
  const PACE = { slow: 1500, normal: 850, fast: 350 };
  const set = Object.assign({ lang: guess(), size: 1, contrast: ask('(prefers-contrast: more)'), still: ask('(prefers-reduced-motion: reduce)'), sound: true, pace: 'normal', simple: false }, test ? null : disk.get('settings'));
  if (!PACE[set.pace]) set.pace = 'normal'; if (!LANG[set.lang]) set.lang = 'en';
  if (LANG[q.get('lang')]) set.lang = q.get('lang');
  if (q.get('size')) set.size = Number(q.get('size')) || 1;
  if (q.has('simple')) set.simple = true;
  const hurry = test && Number(q.get('speed')) || 1;

  let g = S.create(Number(q.get('seed')) || (Date.now() % 1e9), test ? null : disk.get('house'));
  // chosen is a ghost id. open is what the card shows: 'room:3', 'who:dev', 'rite:moth', 'ghost'. ready is a move waiting for a target.
  let chosen = null, open = null, ready = null, last = 0, sure = false, view = null, viewTried = false, drag = null, dragged = false, hush = 0, nextStep = 0, danger = [];
  const keep = () => { if (!test) disk.set('house', S.save(g)); };
  const num = n => new Intl.NumberFormat(set.lang.startsWith('x') ? 'en' : set.lang).format(n), clockAt = h => new Intl.DateTimeFormat(set.lang.startsWith('x') ? 'en' : set.lang, { hour: 'numeric' }).format(new Date(2020, 0, 1, 22 + h));
  function t(key, vars) {
    const s = LANG[set.lang][key] || LANG.en[key] || key;
    return s.replace(/\{(\w+)\}/g, (m, k) => vars && k in vars ? (typeof vars[k] === 'number' ? num(vars[k]) : vars[k]) : m);
  }
  const secret = i => !!S.SECRET[i] && !g.open[i], room = i => t(secret(i) ? 'secret' : S.ROOMS[i]), object = i => S.OBJECTS[i] ? t(S.OBJECTS[i]) : '', who = id => S.folk(g, id).name, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const T = (key, vars) => esc(t(key, vars)), list = l => new Intl.ListFormat(set.lang.startsWith('x') ? 'en' : set.lang, { type: 'unit' }).format(l);
  const say = s => { hush = performance.now() + 7000; if ($('status').textContent !== s) $('status').textContent = s; };
  const night = () => g.phase === 'night', evening = () => g.phase === 'evening', acting = () => night() && !g.line.length, picked = () => S.ghost(g, chosen), offer = () => g.offers[g.chosen];

  let ac;
  function beep(f, to, len, kind, wait) {
    if (!set.sound) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const o = ac.createOscillator(), v = ac.createGain(), n = ac.currentTime + (wait || 0);
      o.type = kind || 'sine'; o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(to, n + len);
      v.gain.setValueAtTime(.08, n); v.gain.exponentialRampToValueAtTime(.001, n + len); o.connect(v).connect(ac.destination); o.start(n); o.stop(n + len);
    } catch (e) {}
  }
  const tune = (notes, kind) => notes.forEach((f, i) => beep(f, f * .98, .28, kind || 'triangle', i * .14));
  const RATTLE = () => [0, .07, .15, .24].forEach(w => beep(170, 90, .09, 'square', w));
  const VOICE = { murmur: [330, 180, .5], knocker: [120, 50, .25, 'square'], chill: [900, 300, .7], shade: [70, 420, .8, 'sawtooth'], biscuit: [150, 48, .5, 'sawtooth'], glim: [1100, 1500, .5], cinder: [62, 130, .6, 'square'], tatter: [420, 90, 1.1, 'triangle'], tiny: [58, 26, 1, 'square'] };
  const THING = { piano: () => tune([262, 311, 370, 311, 262]), clock: () => tune([196, 196, 196], 'sine'), portrait: () => beep(90, 40, .4, 'square'), stove: () => beep(60, 160, .6, 'sawtooth'), mirror: () => beep(1200, 700, .6),
    bed: () => beep(140, 70, .4, 'triangle'), dollhouse: () => tune([740, 880, 740, 988], 'sine'), bookcase: () => [0, .08, .17, .25].forEach(w => beep(110, 50, .15, 'square', w)), trunk: () => beep(400, 50, .7, 'triangle'), boiler: () => { beep(50, 34, 1.3, 'sawtooth'); beep(1700, 500, .9, 'sine', .3); }, bell: () => [0, .9].forEach(w => { beep(208, 204, 1.6, 'sine', w); beep(523, 519, .9, 'triangle', w); }) };

  // Every picture in the menus is a portrait of the 3D model when there is one, and a flat drawing when there is not.
  let pics = null; const art = (kind, id) => pics && !set.simple && pics[kind][id] ? `<img src="${pics[kind][id]}" alt="" draggable="false">` : kind === 'ghost' ? A.ghost[id] || A.ghost[S.CAST[id].type] : kind === 'person' && S.folk(g, id) ? A.person[S.folk(g, id).kind] : A[kind][id] || A.house;
  const face = id => `<i class="ic pic">${art('person', id)}</i>`, roomPic = i => art('object', S.OBJECTS[i]);
  function takePortraits() { try { pics = view.portraits(); } catch (e) { pics = null; } }
  const flat = () => set.simple || !view;
  function look() {
    root.lang = set.lang.startsWith('x') ? 'en' : set.lang; root.dir = LANG[set.lang]._dir; root.style.setProperty('--scale', set.size); document.title = t('title');
    for (const k of ['contrast', 'still']) root.classList.toggle(k, set[k]); root.classList.toggle('big', set.size >= 1.5); root.classList.toggle('wide', innerWidth > innerHeight); root.dataset.phase = g.phase;
    if (!set.simple && !viewTried) { viewTried = true; view = window.View3D ? window.View3D($('view'), S, q.has('quality') ? Number(q.get('quality')) : undefined) : null; if (view) { say(t('loading')); view.ready.then(() => { takePortraits(); $('status').textContent = ''; shape = ''; drawAll(); }, () => { view = null; shape = ''; drawAll(); }); } }
    root.classList.toggle('flat', flat());
  }
  // Work out what the controls cover, and fit the house into the rest. The card has its own space, so the house never jumps.
  let shape = '', flatBox = null;
  function layout() {
    const w = innerWidth, h = innerHeight, wide = w > h, top = $('bar').offsetHeight, r = $('roster'), m = $('main').offsetHeight || 50, pad = { t: top + 6, l: 6, r: 6, b: 8 }, near = root.dir === 'rtl' ? 'r' : 'l', far = near === 'l' ? 'r' : 'l';
    root.style.setProperty('--top', top + 'px'); root.style.setProperty('--foot', (wide ? 0 : r.offsetHeight) + 'px'); root.style.setProperty('--act', m + 'px');
    if (wide) { root.style.setProperty('--mid', '0px'); pad[near] = Math.min(r.offsetWidth, w * .25) + 4; pad[far] = Math.min(21 * 16 * set.size, w * .36) + 12; root.style.setProperty('--mid', (pad.l - pad.r) / 2 + 'px'); root.style.setProperty('--free', (w - pad.l - pad.r - 8) + 'px'); } else pad.b = Math.min(Math.max(r.offsetHeight + m + Math.max(h * .21, 164), h - top - w * 1.22), h * .54);
    root.style.setProperty('--card', (wide ? pad[far] - 16 : Math.max(150, pad.b - r.offsetHeight - m - 14)) + 'px');
    const now = [w, h, pad.t, pad.l, pad.r, pad.b, flat(), devicePixelRatio].join(); if (now === shape) return; shape = now;
    if (!flat()) view.resize(w, h, pad); flatPad = pad; settleBoxes();
  }
  // Put every room, thing and caller where the picture shows it. Runs again whenever the camera moves.
  const FLOORS = [[10, 11], [5, 7, 8, 13], [4, 3, 6], [0, 1, 2], [9, 12]], span = i => { const r = window.HOUSE && HOUSE.rooms[S.ROOMS[i]]; return r ? r.x[1] - r.x[0] + 1.2 : 4; };
  let flatPad = null, boxes = [], marked = -1;
  function settleBoxes() {
    const w = innerWidth, h = innerHeight, pad = flatPad, W = w - pad.l - pad.r, H = h - pad.t - pad.b, least = b => { b = Object.assign({}, b); for (const [a, k] of [['x', 'w'], ['y', 'h']]) { const full = a === 'x' ? w : h, px = b[k] / 100 * full; if (px < 44) { b[a] -= (44 - px) / 2 / full * 100; b[k] = 4400 / full; } } return b; };
    const put = (el, b) => { el.style.cssText = `left:${b.x}%;top:${b.y}%;width:${b.w}%;height:${b.h}%`; }, pc = (X, Y, a, b) => ({ x: X / w * 100, y: Y / h * 100, w: a / w * 100, h: b / h * 100 });
    if (flat()) FLOORS.forEach((l, n) => { let x = pad.l; const all = l.reduce((k, i) => k + span(i), 0); l.forEach(i => { const q = W * span(i) / all; boxes[i] = pc(x + 2, pad.t + n * H * .172 + 2, q - 4, H * .172 - 4); x += q; }); }); else { marked = view.mark; S.ROOMS.forEach((_, i) => { boxes[i] = view.rect(i); }); }
    flatBox = i => boxes[i];
    // In a tiny room the thing keeps its small size, or it would cover the floor.
    S.ROOMS.forEach((_, i) => { const b = boxes[i]; put($('room' + i), flat() ? b : least(b)); const o = flat() ? { x: b.x + b.w * .03, y: b.y + b.h * .3, w: b.w * .4, h: b.h * .5 } : view.thing(i); put($('thing' + i), b.w / 100 * w > 110 ? least(o) : o); });
    for (let k = 0; k < 3; k++) put($('caller' + k), least(flat() ? pc(pad.l + k * W / 3 + 6, pad.t + H * .87, W / 3 - 12, H * .13) : view.caller(k)));
  }
  // Put new html in a box without losing the keyboard's place.
  function fill(box, html) {
    if (box.dataset.h === html) return; const f = box.contains(document.activeElement) ? document.activeElement : null, sel = f && ['do', 'ghost', 'who', 'set'].filter(k => f.dataset[k] !== undefined).map(k => `[data-${k}="${f.dataset[k]}"]`)[0], at = [box.scrollLeft, box.scrollTop];
    box.dataset.h = html; box.innerHTML = html; box.scrollLeft = at[0]; box.scrollTop = at[1]; if (f) { const el = (sel && box.querySelector(sel)) || box.querySelector('button:not([aria-disabled=true])'); if (el) el.focus(); }
  }
  const icon = (name, label) => `<i class="ic ${S.OBJECTS.includes(name) || S.KINDS[name] || S.CAST[name] ? 'pic' : ''}" ${label ? `role="img" aria-label="${esc(label)}" title="${esc(label)}"` : ''}>${A.icon[name] || (S.CAST[name] ? art('ghost', name) : S.OBJECTS.includes(name) ? art('object', name) : S.KINDS[name] ? art('person', name) : A.item[name] || '')}</i>`;
  const meter = (n, m, cls) => `<span class="meter ${cls || ''}"><i style="width:${Math.max(0, Math.min(100, 100 * n / m)).toFixed(0)}%"></i></span>`;

  function drawBar() {
    const btn = (cmd, ic, label) => `<button data-do="${cmd}" aria-label="${esc(label)}" title="${esc(label)}">${A.icon[ic]}</button>`;
    fill($('bar'), `<span class="stat" role="img" aria-label="${T('dread')}: ${num(g.dread)}">${A.icon.dread}<span>${num(g.dread)}</span></span><span class="stat fame">${T('fame', { n: g.fame })}</span>` +
      (night() ? `<span class="stat hours" role="img" aria-label="${T('hourN', { time: clockAt(g.hour), n: g.hour + 1, m: S.HOURS })}"><b>${esc(clockAt(g.hour))}</b>${Array.from({ length: S.HOURS }, (_, h) => `<i class="pip ${h < g.hour ? 'on' : h === g.hour ? 'now' : ''} ${h === S.MIDNIGHT ? 'mid' : ''}"></i>`).join('')}</span>` : `<span class="stat">${T('nightN', { n: g.night })}</span>`) + `<span class="end">${flat() ? '' : btn('zoom', view.zoomed ? 'zoomOut' : 'zoomIn', t(view.zoomed ? 'zoomOut' : 'zoomIn')) }${btn('menu', 'menu', t('menu'))}</span>` + wishLine());
  }

  // The wish: the one thing the house wants tonight. Whole phrases, with every name after a colon.
  const wishText = w => t('wish_' + w.id, { who: w.who ? who(w.who) : '', room: w.room >= 0 ? room(w.room) : '', object: w.room >= 0 ? object(w.room) : '', n: w.of || 0, time: clockAt((w.until || 0) + 1) });
  function wishLine() {
    const w = S.wish(g); if (!w || g.phase === 'dawn') return ''; const risk = danger.some(o => o.kind === 'wish');
    return `<p class="wish ${w.state} ${risk ? 'risk' : ''}">${A.icon.wish}<span>${w.state === 'done' ? '✓ ' : ''}${esc(wishText(w))}${w.of && w.state === 'open' && night() ? ` (${T('count', { n: w.now, m: w.of })})` : ''}</span></p>`;
  }

  function makeRooms() {
    $('rooms').innerHTML = S.ROOMS.map((_, i) => `<button class="room" id="room${i}" data-room="${i}"><span class="airs"></span><span class="fit"></span><span class="note"></span><span class="cast"></span><svg class="edge" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon vector-effect="non-scaling-stroke"/></svg></button><div class="thing" id="thing${i}" data-room="${i}" data-thing="1" aria-hidden="true">${A.object[S.OBJECTS[i]] || ''}</div>`).join('') +
      [0, 1, 2].map(k => `<button class="caller" id="caller${k}" data-caller="${k}"><span class="face"></span><span class="note"></span></button>`).join('');
  }
  // The outline of each room follows its real walls, sloping roof and all.
  const drawEdges = () => { if (!flat()) S.ROOMS.forEach((_, i) => $('room' + i).querySelector('polygon').setAttribute('points', view.shape(i).map(p => p.map(v => v.toFixed(1)).join()).join(' '))); };
  // How well a ghost suits a room: tastes, friends next door and grudges, as one number.
  const fits = (x, i) => S.because(g, x, 'none', i).reduce((n, b) => n + b[1], 0);
  function drawRooms() {
    const x = picked() || (drag && drag.on ? drag.x : null), can = x && acting() ? S.reach(g, x) : [], cast = evening() && g.chosen >= 0 ? offer().cast : [];
    const odd = S.openSecrets(g); for (let i = 0; i < S.ROOMS.length; i++) {
      const el = $('room' + i), a = g.open[i] ? S.airs(g, i) : [], here = g.ghosts.filter(y => y.room === i && !y.caught), in3 = S.guests(g, i), coming = cast.filter(c => c.room === i), fit = x && g.open[i] && (evening() || can.includes(i)) ? fits(x, i) : 0;
      const note = !g.open[i] ? (evening() && odd.includes(i) ? '?' : evening() && S.canOpen(g, i) ? num(S.OPEN_COST[i]) : '') : S.OBJECTS[i] && !g.objects[i] && evening() ? num(g.back[i] || 1) : ''; el.hidden = secret(i) && !odd.includes(i);
      el.setAttribute('aria-label', [room(i), g.open[i] ? t('feels', { list: a.length ? list(a.map(k => t(k))) : t('plain') }) : t(secret(i) ? 'secretHere' : 'closedRoom'), here.length + in3.length ? t('inside', { list: list(here.map(y => t(y.id)).concat(in3.map(p => p.id).map(who))) }) : '', coming.length ? list(coming.map(c => who(c.id) + ', ' + t('arrives', { time: clockAt(c.hour) }))) : ''].filter(Boolean).join('. '));
      fill(el.children[0], night() && !can.includes(i) && !(x && x.room === i) ? '' : a.map(k => icon(k)).join('')); fill(el.children[1], fit ? `<b class="${fit > 0 ? 'good' : 'bad'}">${fit > 0 ? '+' : '−'}${num(Math.abs(fit))}</b>` : ''); fill(el.children[2], note ? (g.open[i] ? icon(S.OBJECTS[i]) : note === '?' ? '' : icon('dread')) + `<span>${note}</span>${g.open[i] ? icon('speed') : ''}` : '');
      fill(el.children[3], coming.map(c => `<span class="guest">${face(c.id)}${c.hour ? `<small>${esc(clockAt(c.hour))}</small>` : ''}</span>`).join(''));
      const c = el.classList; c.toggle('shut', !g.open[i]); c.toggle('reach', can.includes(i) || !!(x && evening() && g.open[i])); c.toggle('origin', !!x && x.room === i); $('thing' + i).hidden = !g.objects[i] || !g.open[i];
    }
    const next = evening() ? S.openRites(g) : [];
    for (let k = 0; k < 3; k++) { const el = $('caller' + k), id = next[k]; el.hidden = !id; if (!id) continue; const q = riteParts(id), done = q.filter(p => p.ok).length; el.setAttribute('aria-label', [t(id), t('riteOf'), ...q.map(p => t(p.key))].join('. ')); el.dataset.caller = id; fill(el.children[0], art('ghost', id)); fill(el.children[1], esc(t(id)) + ' ' + '●'.repeat(done) + '○'.repeat(q.length - done)); el.classList.toggle('done', done === q.length); }
  }
  const riteParts = id => S.RITE[id].test(g);

  // ---- Visitors: a sign over each head shows what they will do next, and an arrow shows which way.
  const PLAN = { look: 'eye', go: 'go', lift: 'crate', strip: 'paint', calm: 'love', out: 'leadOut', trap: 'net', drive: 'psychic', held: 'lock', yours: 'ride', lured: 'whisper' }, bearing = (a, b) => { const c = i => [(boxes[i].x + boxes[i].w / 2) * innerWidth, (boxes[i].y + boxes[i].h / 2) * innerHeight], [x, y] = c(a), [u, v] = c(b); return Math.round(Math.atan2(v - y, u - x) * 180 / Math.PI); };
  const planText = p => { const d = p.plan; if (d.do === 'go') return t(d.why && d.why !== 'look' ? 'plan_go_' + d.why : 'plan_go', { room: room(d.room), object: d.end >= 0 ? object(d.end) : '', end: d.end >= 0 ? room(d.end) : '' }); return t('plan_' + d.do, { object: d.room >= 0 ? object(d.room) : '', room: d.room >= 0 ? room(d.room) : room(p.room), ghost: d.ghost ? t(d.ghost) : '' }); };
  const planIcon = p => p.plan.do === 'go' ? PLAN[p.plan.why] || 'eye' : PLAN[p.plan.do], arrow = p => p.plan.do === 'go' ? `<span class="way" style="transform:rotate(${bearing(p.room, p.plan.room)}deg) translateX(var(--out))">➤</span>` : '';
  const grim = p => ['lift', 'trap', 'drive', 'out'].includes(p.plan.do);
  function drawPeople() {
    const box = $('people'), live = new Set(['aim', ...g.people.map(p => 'who_' + p.id), ...danger.filter(o => o.ghost).map(o => 'omen_' + o.ghost)]); if (!night()) { box.querySelectorAll("[id]:not(#aim)").forEach(e => e.remove()); return; }
    const m = ready && picked() ? S.moves(g, picked()).find(q => q.id === ready) : null;
    for (const p of g.people) {
      let el = $('who_' + p.id); if (!el) { el = document.createElement('button'); el.id = 'who_' + p.id; el.className = 'who'; el.dataset.who = p.id; box.append(el); }
      fill(el, `<span class="sign ${grim(p) ? 'grim' : ''} ${p.plan.do === 'yours' ? 'yours' : ''}">${icon(planIcon(p))}${arrow(p)}</span><span class="body">${art('person', p.id)}${p.carry >= 0 ? `<span class="carry">${A.object[S.OBJECTS[p.carry]]}</span>` : ''}${p.fear ? meter(p.fear, p.nerve, 'fear') : ''}</span>`);
      el.setAttribute('aria-label', [who(p.id), t(p.kind), room(p.room), planText(p), t('nerve', { n: p.fear, m: p.nerve })].join('. ')); el.classList.toggle('target', !!m && m.targets.includes(p.id));
    }
    for (const o of danger) if (o.ghost) { let el = $('omen_' + o.ghost); if (!el) { el = document.createElement('span'); el.id = 'omen_' + o.ghost; el.className = 'omen'; el.textContent = '!'; el.setAttribute('aria-hidden', 'true'); box.append(el); } }
    box.querySelectorAll('[id]').forEach(e => { if (!live.has(e.id)) e.remove(); }); locate();
  }
  // Keep signs over the heads that move.
  const slotIn = p => g.people.filter(o => o.room === p.room).indexOf(p);
  function locate() {
    const at = (el, xy) => { if (el && xy) { el.style.left = xy[0].toFixed(2) + '%'; el.style.top = xy[1].toFixed(2) + '%'; } };
    if (night()) {
      const W = $('rooms').clientWidth || 1, H = $('rooms').clientHeight || 1, gap = 34, put = g.people.map(p => { const b = flat() && flatBox(p.room), n = slotIn(p), xy = b ? [b.x + b.w * [.55, .82, .3, .68][n % 4], b.y + b.h * (n > 3 ? .5 : .66)] : view.point(p.id, p.room); return xy && { id: p.id, x: xy[0] * W / 100, y: xy[1] * H / 100 }; }).filter(Boolean).sort((a, b) => a.x - b.x);
      // Signs in a crowded room move apart until each can be read and touched.
      if (!flat()) for (let k = 0; k < 6; k++) for (let i = 0; i < put.length; i++) for (let j = i + 1; j < put.length; j++) { const a = put[i], b = put[j], d = gap - (b.x - a.x); if (d > 0 && Math.abs(a.y - b.y) < gap * .8) { a.x -= d / 2; b.x += d / 2; } }
      put.forEach(o => at($('who_' + o.id), [o.x * 100 / W, o.y * 100 / H]));
    }
    const ghostSpot = x => { if (!x || x.room < 0) return null; if (!flat()) return view.ghostAt(x.id); const b = flatBox(x.room), n = g.ghosts.filter(y => y.room === x.room).indexOf(x); return [b.x + b.w * (n ? .56 : .84), b.y + b.h * .28]; };
    for (const o of danger) if (o.ghost) at($('omen_' + o.ghost), ghostSpot(S.ghost(g, o.ghost)));
    if (flat()) for (const x of g.ghosts) { let el = $('spook_' + x.id); if (!el) { el = document.createElement('span'); el.id = 'spook_' + x.id; el.className = 'spook'; el.innerHTML = art('ghost', x.id); el.setAttribute('aria-hidden', 'true'); $('rooms').append(el); } el.hidden = x.room < 0; el.classList.toggle('inside', !!x.into); at(el, ghostSpot(x)); }
    document.querySelectorAll('.spook').forEach(el => { if (!flat() || !S.ghost(g, el.id.slice(6))) el.remove(); });
    const c = picked(), xy = ghostSpot(c), el = $('aim'); el.hidden = !xy; at(el, xy);
  }

  function drawRoster() {
    const box = $('roster'); box.setAttribute('aria-label', t('inside', { list: '' }).replace(/[:\s]+$/, ''));
    fill(box, g.ghosts.map(x => {
      const bad = danger.filter(o => o.ghost === x.id), sad = bad.some(o => o.kind !== 'hurt'), m = S.most(x), label = [t(x.id), t(x.type), t('level', { n: x.lv }), x.room >= 0 ? room(x.room) : t('garden'), t('spirit', { n: x.spirit, m }), acting() && x.room >= 0 ? t(x.act ? 'moves' : 'moved') : '', ...bad.map(omenText)].filter(Boolean).join('. ');
      return `<button class="token ${x.room < 0 ? 'idle' : ''} ${night() && !x.act ? 'spent' : ''} ${bad.length ? 'risk' : ''} ${sad ? 'grave' : ''}" data-ghost="${x.id}" aria-pressed="${chosen === x.id}" aria-label="${esc(label)}"><span class="face">${art('ghost', x.id)}</span><b>${T(x.id)}</b>${meter(x.spirit, m)}${night() ? `<small class="pips">${icon('scare')}<i class="${x.act ? '' : 'off'}">●</i>${icon('go')}<i class="${x.drift ? '' : 'off'}">●</i></small>` : `<small>${T('level', { n: x.lv })}</small>`}${bad.length ? '<span class="alarm">!</span>' : ''}</button>`;
    }).join('') + g.taken.map(k => `<button class="token caged" data-do="open:caged:${k.ghost.id}" aria-label="${T(k.ghost.id)}. ${T('caged', { who: who(k.by), n: k.left })}"><span class="face">${art('ghost', k.ghost.id)}</span><b>${T(k.ghost.id)}</b><small>${icon('lock')}${num(k.left)}</small></button>`).join(''));
  }

  function drawMain() {
    const grave = danger.filter(o => o.kind === 'caught' || o.kind === 'taken' || o.kind === 'lifted')[0];
    fill($('main'), evening() ? (g.chosen < 0 ? `<button class="go" data-do="tonight">${T('chooseTonight')}</button>` : `<button data-do="tonight">${T('change')}</button><button class="go" data-do="begin">${T('begin')}</button>`)
      : night() ? (g.line.length ? `<button class="go" data-do="skip">${T('skip')}</button>` : `<button class="go ${grave ? 'harm' : ''}" data-do="pass">${grave ? T('passHarm', { ghost: t(grave.ghost) }) : T('passHour')}</button>`) : '');
  }
  const omenText = o => { if (o.kind === 'wish') return t('omen_wish'); const x = S.ghost(g, o.ghost); return t('omen_' + o.kind, { who: who(o.by), ghost: t(o.ghost), n: o.amount, m: x ? x.spirit : 0, object: o.room >= 0 ? object(o.room) : '' }); };

  // ---- The card: one thing at a time. A ghost's moves by night, its character sheet by evening, a room, a visitor, or the hour's plans.
  const head = (art, name, sub) => `<h2>${art}<span>${esc(name)}<small>${sub}</small></span><button class="x" data-do="shut" aria-label="${T('close')}">✕</button></h2>`;
  function drawCard() {
    const box = $('card'), x = picked(); let h = ''; const [kind, arg] = String(open || '').split(':');
    if (g.phase === 'dawn') h = ''; else if (kind === 'who') h = S.person(g, arg) ? whoCard(S.person(g, arg)) : ''; else if (kind === 'room') h = roomCard(Number(arg)); else if (kind === 'rite') h = riteCard(arg); else if (kind === 'caged') h = cagedCard(arg); else if (x) h = night() ? movesCard(x) : sheetCard(x);
    if (!h && night()) h = plansCard(); const key = kind + arg + chosen + ready; if (box.dataset.key !== key) { box.dataset.key = key; box.scrollTop = 0; } box.hidden = !h; fill(box, h);
  }
  function plansCard() {
    return (danger.length ? `<div class="danger"><b>${T('omens')}</b>${danger.map(o => `<p>${esc(omenText(o))}</p>`).join('')}</div>` : '') + g.people.map(p => `<button class="line ${grim(p) ? 'grim' : ''}" data-who="${p.id}">${face(p.id)}<span><b>${esc(who(p.id))}</b><small>${esc(planText(p))}</small></span>${meter(p.fear, p.nerve, 'fear')}</button>`).join('') +
      g.due.map(d => `<p class="soft line">${face(d.id)}<span>${esc(who(d.id))}<small>${T('arrives', { time: clockAt(d.hour) })}. ${esc(room(d.room))}</small></span></p>`).join('');
  }
  const fearOf = f => f.known ? `${icon(f.fear)}${T('fears', { air: t(f.fear) })}` : `${T('fearsNot')}`;
  function whoCard(p) {
    const f = S.folk(g, p.id); return head(art('person', p.id), f.name, T(p.kind)) + `<p class="plan ${grim(p) ? 'grim' : ''}">${icon(planIcon(p))}${esc(planText(p))}</p><p>${T('nerve', { n: p.fear, m: p.nerve })} ${meter(p.fear, p.nerve, 'fear')}</p><p class="taste">${fearOf(f)}</p>${p.vessel ? `<p class="gold">${T('hasGhost', { ghost: t(p.vessel) })}</p>` : ''}<p class="soft">${T(p.kind + 'About')}</p>`;
  }
  const moveName = m => m.id === 'trick' ? t('trick_' + m.object) : t('do_' + m.id, { object: picked() ? object(picked().room) : '', ghost: m.with ? t(m.with) : '' }), moveTell = m => t(m.id === 'trick' ? 'tell_' + m.object : 'about_' + m.id);
  const ART = { call: 'whisper', lullaby: 'rest', rumour: 'whisperStat', slam: 'leadOut', hurl: 'grip', pipes: 'shake', frost: 'cold', fog: 'veil', linger: 'speed', loom: 'fright', dusk: 'dark', nightmare: 'eye', struggle: 'shake', turn: 'stair' };
  function hits(m) { // who this would touch, and how hard. A star means they would run.
    if (!m.does) return ''; const ids = (m.targets || Object.keys(m.does)).filter(id => m.does[id] !== undefined); if (!ids.length) return '';
    return `<span class="hits">${ids.slice(0, 4).map(id => { const p = S.person(g, id), n = m.does[id], runs = p.fear + n >= p.nerve; return `<span class="${runs ? 'runs' : ''}" ${runs ? `title="${T('runs')}"` : ''}>${art('person', id)}${num(n)}${runs ? '★' : ''}</span>`; }).join('')}</span>`;
  }
  function moveButton(m, x) {
    const names = m.does ? (m.targets || Object.keys(m.does)).map(id => { const p = S.person(g, id); return p && m.does[id] !== undefined ? `${who(id)} ${num(m.does[id])}${p.fear + m.does[id] >= p.nerve ? ', ' + t('runs') : ''}` : ''; }).filter(Boolean).join('. ') : '';
    return `<button class="move" data-do="use:${m.id}" aria-disabled="${!m.ok}" aria-label="${esc([moveName(m), m.ok ? moveTell(m) : t(m.why), names, m.cost ? t('spirit', { n: -m.cost, m: x.spirit }) : ''].filter(Boolean).join('. '))}">${icon(m.id === 'trick' ? m.object : ART[m.id] || m.id)}<span><b>${esc(moveName(m))}</b><small>${esc(m.ok ? moveTell(m) : t(m.why))}</small>${m.ok ? hits(m) : ''}</span>${m.cost ? `<span class="cost">${icon('will')}${num(m.cost)}</span>` : ''}</button>`;
  }
  function movesCard(x) {
    const all = S.moves(g, x), m = ready && all.find(q => q.id === ready), bad = danger.filter(o => o.ghost === x.id), top = head(art('ghost', x.id), t(x.id), `${T('spirit', { n: x.spirit, m: S.most(x) })} · ${S.reach(g, x).length ? T('canDrift') : T('cannotDrift')}`) + bad.map(o => `<p class="danger">${esc(omenText(o))}</p>`).join('');
    if (m) return top + `<p><b>${esc(moveName(m))}</b> · ${T('whoTo')}</p><div class="moves">` + m.targets.map(id => { const p = S.person(g, id), n = m.does && m.does[id]; return `<button class="move" data-do="on:${id}">${face(id)}<span><b>${esc(who(id))}</b><small>${esc(room(p.room))}</small>${n !== undefined ? `<span class="hits"><span class="${p.fear + n >= p.nerve ? 'runs' : ''}">${num(n)}${p.fear + n >= p.nerve ? '★ ' + T('runs') : ''}</span></span>` : meter(p.fear, p.nerve, 'fear')}</span></button>`; }).join('') + `<button class="move" data-do="use:">${icon('leave')}<span><b>${T('back')}</b></span></button></div>`;
    const best = q => (q.ok ? 100 : 0) + (q.does ? Math.min(40, Math.max(0, ...Object.values(q.does))) : 0) - (q.id === 'rest' ? 5 : 0); const can = all.filter(q => q.ok || x.act); if (!x.act) return top + `<p class="soft"><b>${T('moved')}</b></p>` + (can.length ? `<div class="moves">${can.map(q => moveButton(q, x)).join('')}</div>` : ''); return top + (all.length ? `<div class="moves">${all.sort((a, b) => best(b) - best(a)).map(q => moveButton(q, x)).join('')}</div>` : '');
  }
  const taste = x => `<p class="taste"><b>${T('likes')}</b> ${x.likes.map(a => icon(a) + T(a)).join(' ')} <b>${T('dislikes')}</b> ${icon(x.hates)}${T(x.hates)}</p>`, STAT = { whisper: 'whisperStat' };
  function sheetCard(x) {
    const c = S.CAST[x.id], cost = S.teachCost(x), pals = g.ghosts.filter(y => y !== x).map(y => [y, S.bond(g, x.id, y.id)]).filter(b => b[1]), src = k => t(k), whyHere = S.because(g, x, 'none');
    return head(art('ghost', x.id), t(x.id), `${T(x.type)} · ${T('level', { n: x.lv })} · ${x.room >= 0 ? esc(room(x.room)) : T('garden')}`) + `<p class="soft">${T(x.id + 'Past')}</p>${c.odd ? `<p class="gold">${T(x.id + 'Odd')}</p>` : ''}<div class="stats">${S.STATS.map(k => { const now = x.room >= 0 && k !== 'will' ? S.eff(g, x, k) : x.stats[k], d = now - x.stats[k]; return `<div title="${T(k + 'About')}">${icon(STAT[k] || k)}<b class="${d > 0 ? 'good' : d < 0 ? 'bad' : ''}">${num(now)}</b><small>${T(k)}</small></div>`; }).join('')}</div>` +
      (whyHere.length ? `<p class="soft">${T('because', { list: list(whyHere.map(b => `${src(b[0])} ${b[1] > 0 ? '+' : '−'}${num(Math.abs(b[1]))}`)) })}</p>` : '') + taste(x) +
      `<p class="task"><b>${T('past')}</b> ${x.told ? '✓ ' + T(x.id + 'End') : T(x.id + 'Task', { n: Math.floor(x.story), m: c.goal }) + meter(x.story, c.goal, 'gold')}</p>` +
      `<h3>${T('powers')}</h3><ul class="powers">${x.powers.map(k => `<li>${icon(ART[k] || k)}<span><b>${T('do_' + k)}</b> ${T('about_' + k)}</span></li>`).join('')}</ul>` +
      `<h3>${T('keepsake')}</h3><div class="row">${[null].concat(Object.keys(S.ITEMS)).filter(k => !k || x.item === k || g.bag[k]).map(k => `<button data-do="wear:${k || ''}" aria-pressed="${(x.item || null) === k}">${k ? icon(k) + T(k) + ' <small>' + T('itemGives', { stat: t(S.ITEMS[k].stat) }) + '</small>' : T('nothing')}</button>`).join('')}</div>` +
      `<h3>${T('bonds')}</h3><p class="soft">${pals.length ? esc(list(pals.map(([y, b]) => t(b < 0 ? 'grudgeOf' : b >= S.KINDRED ? 'kindredOf' : b >= S.FRIEND ? 'friendOf' : 'warmTo', { ghost: t(y.id) })))) : T('bondHelp')}</p>` +
      `<p>${T('xp', { n: Math.floor(x.xp), m: S.need(x) })} ${meter(x.xp, S.need(x), 'gold')}</p><div class="row"><button data-do="teach" aria-disabled="${g.dread < cost}">${T('teach', { n: cost })}</button>${x.room >= 0 ? `<button data-do="out">${T('takeOut')}</button>` : ''}</div>`;
  }
  function roomCard(i) {
    const a = g.open[i] ? S.airs(g, i) : [], cost = S.OPEN_COST[i], people = evening() && g.chosen >= 0 ? offer().cast.filter(c => c.room === i) : [];
    const clues = k => `<p><b>${T('secretHere')}</b></p><ul class="rite">${S.HINT[k](g).map(p => `<li class="${p.ok ? 'ok' : ''}"><i>${p.ok ? '✓' : '○'}</i>${T(p.key)}</li>`).join('')}</ul><p class="soft">${T('riteMidnight')}</p>`, odd = S.openSecrets(g);
    if (secret(i)) return odd.includes(i) ? head(A.house, room(i), esc(room(S.SECRET[i]))) + clues(i) : '';
    if (!g.open[i]) return head(roomPic(i), room(i), T('closedRoom')) + (evening() && cost ? (S.OBJECTS[i] ? `<p>${T('objectHere', { object: object(i) })}. ${T('tell_' + S.OBJECTS[i])}</p>` : '') + (S.canOpen(g, i) ? `<div class="row"><button class="${g.dread >= cost ? 'go' : ''}" data-do="unlock:${i}" aria-disabled="${g.dread < cost}">${T('openFor', { n: cost })}</button></div>` : `<p class="soft">${T('openBeside')}</p>`) : '');
    return head(roomPic(i), room(i), T('feels', { list: a.length ? list(a.map(k => t(k))) : t('plain') })) + (g.stripped[i] ? `<p class="bad">${T('stripped')}</p>` : '') + (i === S.DOOR ? `<p class="soft">${T('frontDoor')}</p>` : '') + (i === S.STAIR ? `<p>${T('stairTo', { room: room(S.ENDS[g.stair]) })}. ${evening() ? '' : `<span class="soft">${T('about_turn')}</span>`}</p>${evening() ? `<div class="row"><button data-do="stair">${icon('stair')}${T('do_turn')}</button></div>` : ''}` : '') + (S.SECRET[i] ? `<p class="soft">${T('secretRest')}</p>` : '') + (evening() ? odd.filter(k => S.SECRET[k] === i).map(clues).join('') : '') +
      (!S.OBJECTS[i] ? '' : g.objects[i] ? `<p>${T('objectHere', { object: object(i) })}. <span class="soft">${T('tell_' + S.OBJECTS[i])}</span></p>` : `<p class="bad">${T('objectGone', { object: object(i), n: g.back[i] || 0 })}</p>${evening() ? `<div class="row"><button data-do="buy:${i}" aria-disabled="${g.dread < S.BACK_COST}">${T('buyBack', { n: S.BACK_COST })}</button></div>` : ''}`) +
      (evening() ? `<p><b>${T('prepare')}</b> · ${T('prepLeft', { n: g.prepLeft })}</p><div class="row airsRow">${S.AIRS.map(k => { const on = a.includes(k), mine = (g.prep[i] || []).includes(k); return `<button data-do="air:${i}:${k}" aria-pressed="${on}" ${on && !mine ? 'class="own"' : ''} aria-disabled="${on ? !mine : g.prepLeft < 1}">${icon(k)}${T(k)}</button>`; }).join('')}</div>` : '') +
      people.map(c => { const f = S.folk(g, c.id); return `<p class="line">${face(c.id)}<span><b>${esc(f.name)}</b> ${T(f.kind)}<small>${T('arrives', { time: clockAt(c.hour) })}. ${fearOf(f)}</small></span></p>`; }).join('');
  }
  function riteCard(id) {
    const c = S.CAST[id]; return head(art('ghost', id), t(id), `${T(c.type)} · ${T('riteOf')}`) + `<p class="soft">${T(id + 'Past')}</p>${c.odd ? `<p class="gold">${T(id + 'Odd')}</p>` : ''}<ul class="rite">${riteParts(id).map(p => `<li class="${p.ok ? 'ok' : ''}"><i>${p.ok ? '✓' : '○'}</i>${T(p.key)}</li>`).join('')}</ul><p>${T(S.RITE[id].midnight ? 'riteMidnight' : 'riteDawn')}</p>` + taste(c) + `<ul class="powers"><li>${icon(ART[c.start] || c.start)}<span><b>${T('do_' + c.start)}</b> ${T('about_' + c.start)}</span></li></ul>`;
  }
  function cagedCard(id) { const k = g.taken.find(q => q.ghost.id === id); return k ? head(art('ghost', k.ghost.id), t(id), T('caged', { who: who(k.by), n: k.left })) + `<p>${T('cagedAbout', { who: who(k.by) })}</p>` : ''; }

  function drawAll() { if (chosen && !picked()) chosen = null; if (!acting()) ready = null; danger = acting() ? S.omens(g).filter((o, i, all) => o.kind !== 'hurt' || !all.some(p => p.kind === 'caught' && p.ghost === o.ghost)) : []; look(); drawBar(); drawRooms(); drawRoster(); drawMain(); layout(); drawPeople(); drawCard(); locate(); }

  // ---- Sheets: the title, tonight's choice, the dawn, growing, the menu
  function castLines(o) { return o.cast.map(c => { const f = S.folk(g, c.id), held = g.taken.find(k => k.by === c.id); return `<li>${face(c.id)}<span><b>${esc(f.name)}</b> · ${T(f.kind)}<small>${T('arrives', { time: clockAt(c.hour) })}. ${T('startsIn', { room: room(c.room) })}. ${fearOf(f)}</small>${held ? `<small class="gold">${T('hasGhost', { ghost: t(held.ghost.id) })}</small>` : ''}</span></li>`; }).join(''); }
  function sheet(kind) {
    const s = $('sheet'), row = b => `<div class="row">${b}</div>`, btn = (cmd, label, cls) => `<button data-do="${cmd}" class="${cls || ''}">${esc(label)}</button>`; let h = '';
    if (kind === 'title') h = `<h1>${T('title')}</h1><p>${T('tagline')}</p>${row(btn('close', t('start'), 'go') + btn('help', t('help')))}`;
    if (kind === 'help') h = `<h1>${T('help')}</h1>${[1, 8, 2, 3, 4, 5, 7, 9, 6].map(n => `<p>${T('help' + n)}</p>`).join('')}${row(btn('close', t('close'), 'go'))}`;
    if (kind === 'menu') h = `<h1>${T('menu')}</h1><div class="cards">${btn('close', t('close'), 'go') + btn('help', t('help')) + btn('settings', t('settings')) + (root.requestFullscreen ? btn('fullscreen', t('fullscreen')) : '')}</div>`;
    if (kind === 'tonight') h = `<h1>${T('nightN', { n: g.night })}</h1><div class="nights">${g.offers.map((o, i) => `<section class="${g.chosen === i ? 'on' : ''}"><h2>${T(o.bold ? 'boldNight' : 'quietNight')}</h2>${o.bold ? `<p class="soft">${T('boldAbout')}</p>` : ''}<p class="wish">${A.icon.wish}<span><b>${esc(wishText(o.wish))}</b><small>${T('wishPays', { n: o.wish.pays })}</small></span></p><ul>${castLines(o)}</ul>${btn('pick:' + i, t(o.bold ? 'boldNight' : 'quietNight'), 'go')}</section>`).join('')}</div>${row(btn('close', t('close')))}`;
    if (kind === 'dawn') { const r = g.report, li = (cls, ic, text) => `<li class="${cls}">${icon(ic)}<span>${esc(text)}</span></li>`; h = `<h1>${T(r.clean ? 'dawnClean' : r.taken.length + r.lost.length > 1 ? 'dawnBad' : 'nightN', { n: r.night })}</h1><ul class="report">` + (r.wish ? li(r.wish.state === 'done' ? 'gold' : 'bad', 'wish', t(r.wish.state === 'done' ? 'dawnWish' : 'dawnWishLost', { wish: wishText(r.wish), n: r.wish.pays })) : '') + li('', 'scare', t('dawnFled', { n: r.fled.length, m: g.tally.met.length })) + li('', 'dread', t('dawnFame', { a: r.fame[0], b: r.fame[1] })) + r.taken.map(id => { const k = g.taken.find(q => q.ghost.id === id); return k ? li('bad', 'lock', t('dawnTaken', { who: who(k.by), ghost: t(id) })) : ''; }).join('') + r.lost.map(i => li('bad', S.OBJECTS[i], t('dawnLost', { object: object(i) }))).join('') + r.freed.map(id => li('gold', id, t('dawnFreed', { ghost: t(id) }))).join('') +
        r.joined.map(id => li('gold', id, t(id === 'ash' || id === 'thimble' ? 'dawnBack' : 'dawnJoined', { ghost: t(id) }) + ' ' + (S.CAST[id] ? t(id + 'Past') : ''))).join('') + r.gone.map(id => li('bad', id, t('dawnGone', { ghost: t(id) }))).join('') + r.items.map(k => li('gold', k, t('dawnItem', { item: t(k) }))).join('') + (r.taken.length ? '' : li('', 'veil', t('dawnNobody', { n: r.kept || 1 }))) + `</ul>${row(btn('grow', t('next'), 'go'))}`; }
    if (kind === 'grow') { const w = g.grow[0], x = S.ghost(g, w.id); h = `<h1>${T('growTitle', { ghost: t(w.id), n: w.lv })}</h1><p class="face">${art('ghost', x.id)}</p><h2>${T(w.stat ? 'growStat' : 'growPower')}</h2><div class="cards">` + (w.stat ? S.STATS.map(k => `<button class="pick" data-do="grow:${k}">${icon(STAT[k] || k)}<span><b>${T(k)} ${num(x.stats[k])} → ${num(x.stats[k] + 1)}</b><small>${T(k + 'About')}</small></span></button>`) : w.powers.map(k => `<button class="pick" data-do="grow:${k}">${icon(ART[k] || (k === 'patience' ? 'speed' : k === 'anchor' ? 'crate' : k === 'hush' ? 'quiet' : 'veil'))}<span><b>${T('do_' + k)}</b><small>${T('about_' + k)}</small></span></button>`)).join('') + '</div>'; }
    if (kind === 'settings') {
      const pick = (k, o) => `<label><span>${T(k === 'size' ? 'textSize' : k === 'lang' ? 'language' : k)}</span><select data-set="${k}">${o.map(([v, l]) => `<option value="${v}" ${set[k] == v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`, tick = k => `<label><span>${T(k)}</span><input type="checkbox" data-set="${k}" ${set[k] ? 'checked' : ''}></label>`;
      h = `<h1>${T('settings')}</h1>${Object.keys(LANG).length > 1 ? pick('lang', Object.keys(LANG).map(l => [l, LANG[l]._name])) : ''}${pick('size', [[1, t('sizeNormal')], [1.4, t('sizeLarge')], [2, t('sizeHuge')]])}${pick('pace', [['slow', t('paceSlow')], ['normal', t('paceNormal')], ['fast', t('paceFast')]])}${['contrast', 'still', 'sound', 'simple'].map(tick).join('')}${row(btn('close', t('close'), 'go') + btn('reset', t(sure ? 'resetSure' : 'reset')))}`;
    }
    s.dataset.kind = kind; s.innerHTML = h; if (!s.open) s.showModal(); s.scrollTop = 0; const f = s.querySelector('.go,.pick,button'); if (f && kind !== 'settings') f.focus({ preventScroll: true });
  }
  const forced = () => g.phase === 'dawn' || g.grow.length > 0;
  // After the dawn report: any growing, one choice at a time, then the next evening.
  function onward() { if (g.grow.length) return sheet('grow'); if (g.phase === 'dawn') { S.nextEvening(g); chosen = open = null; } keep(); $('sheet').close(); drawAll(); hint(); }
  const hint = () => { if (evening() && g.night < 4) say(t(g.chosen < 0 ? 'hintFirst' : 'hintPlace')); };

  // ---- What the player does
  function use(name, target) {
    const x = picked(), m = x && S.moves(g, x).find(q => q.id === name); if (!m) { ready = null; return drawAll(); } if (!m.ok) { say(t(m.why)); return; }
    if (m.targets && !m.all && !target) { if (m.targets.length > 1) { ready = name; return drawAll(); } target = m.targets[0]; }
    ready = null; if (S.act(g, x.id, name, target)) after(); else drawAll();
  }
  function driftTo(id, i) { if (S.drift(g, id, i)) { beep(500, 700, .12); after(); return true; } return false; }
  function after() { flush(); keep(); if (chosen && picked() && !picked().act && !S.reach(g, picked()).length) { const n = g.ghosts.find(y => y.act && y.room >= 0 && !y.caught); chosen = null; if (!n) open = null; } drawAll(); }
  function onRoom(i, thing) {
    if (secret(i) && !S.openSecrets(g).includes(i)) return;
    const x = picked(); sure = false;
    if (night()) {
      if (!acting()) return; if (x && x.room === i && thing) return use(x.into ? 'trick' : 'enter'); if (x && x.room !== i && driftTo(x.id, i)) return;
      const here = g.ghosts.filter(y => y.room === i); if (here.length) { const n = here[(here.indexOf(x) + 1) % here.length]; chosen = n === x ? null : n.id; open = ready = null; return drawAll(); }
      open = open === 'room:' + i ? null : 'room:' + i; chosen = ready = null; return drawAll();
    }
    if (!evening()) return; if (x && g.open[i]) { S.place(g, x.id, i); chosen = open = null; beep(300, 420, .12); keep(); return drawAll(); }
    open = open === 'room:' + i ? null : 'room:' + i; chosen = null; drawAll();
  }
  function onGhost(id) { open = ready = null; chosen = chosen === id ? null : id; drawAll(); if (chosen && evening() && g.night < 3) say(t('place')); }
  function onWho(id) { const x = picked(), m = ready && x ? S.moves(g, x).find(q => q.id === ready) : null; if (m && m.targets.includes(id)) return use(ready, id); if (!acting()) return; open = open === 'who:' + id ? null : 'who:' + id; ready = null; drawAll(); }
  function act(cmd) {
    const [name, arg, more] = cmd.split(':');
    if (['menu', 'settings', 'help'].includes(name)) { sure = false; return sheet(name); }
    if (name === 'tonight') return sheet(name);
    if (name === 'zoom') return zoomTo();
    if (name === 'close') return $('sheet').close();
    if (name === 'fullscreen') { const p = document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen(); if (p && p.catch) p.catch(() => {}); return $('sheet').close(); }
    if (name === 'shut') { chosen = open = ready = null; return drawAll(); }
    if (name === 'open') { open = `${arg}:${more}`; chosen = null; return drawAll(); }
    if (name === 'reset') { if (!sure) { sure = true; return sheet('settings'); } sure = false; g = S.create(Date.now() % 1e9); chosen = open = null; keep(); $('sheet').close(); drawAll(); return hint(); }
    if (name === 'pick') { S.chooseNight(g, Number(arg)); keep(); $('sheet').close(); drawAll(); return hint(); }
    if (name === 'begin') { if (g.chosen < 0) return say(t('needNight')); if (!S.begin(g)) return say(t('needGhost')); chosen = open = null; flush(); say(g.night < 3 ? t('hintNight') : ''); keep(); return drawAll(); }
    if (name === 'pass') { if (S.pass(g)) { chosen = open = ready = null; nextStep = 0; flush(); drawAll(); } return; }
    if (name === 'skip') { while (S.step(g)); settle(); return; }
    if (name === 'use') { if (!arg) { ready = null; return drawAll(); } return use(arg); }
    if (name === 'on') return use(ready, arg);
    if (name === 'grow') { if (arg) { S.grow(g, arg); beep(400, 800, .3); keep(); } return onward(); }
    let ok = false, no = 'needDread'; const x = picked();
    if (name === 'stair') { ok = S.turnStair(g); no = ''; }
    if (name === 'air') { ok = S.prepare(g, Number(arg), more); no = 'needPrep'; if (!ok && S.airs(g, Number(arg)).includes(more)) no = ''; }
    if (name === 'unlock') ok = S.openRoom(g, Number(arg)); if (name === 'buy') ok = S.buyBack(g, Number(arg)); if (name === 'teach' && x) ok = S.teach(g, x.id); if (name === 'wear' && x) ok = S.wear(g, x.id, arg || null); if (name === 'out' && x) ok = S.place(g, x.id, -1);
    if (ok) { beep(260, 520, .2); keep(); } else if (no) say(t(no)); drawAll(); if (g.grow.length) sheet('grow');
  }
  // Zoom in on the chosen ghost, or the middle, and back out again.
  function zoomTo() { if (flat()) return; if (view.zoomed) view.reset(); else { const x = picked(), b = x && x.room >= 0 ? boxes[x.room] : null; view.zoom(2.2, ...(b ? [(b.x + b.w / 2) / 100 * innerWidth, (b.y + b.h / 2) / 100 * innerHeight] : [])); } drawBar(); }
  function settle() { flush(); keep(); drawAll(); if (g.phase === 'dawn') { chosen = open = null; tune(g.report.clean ? [392, 494, 587, 784] : [392, 370, 330], 'sine'); sheet('dawn'); } }

  function pop(id, text, big) {
    const el = $('who_' + id); if (!el) return; const p = document.createElement('span'); p.className = 'pop' + (big ? ' big' : ''); p.textContent = text; p.style.left = el.style.left; p.style.top = el.style.top; p.setAttribute('aria-hidden', 'true'); $('people').append(p); setTimeout(() => p.remove(), 1200);
  }
  function flush() {
    const out = [], first = []; // the big news is always read out, however much else happened
    for (const e of g.events) {
      if (!flat()) view.event(e); const W = e.id && S.folk(g, e.id) ? who(e.id) : '', G = e.ghost && S.CAST[e.ghost] ? t(e.ghost) : '', O = e.room >= 0 ? object(e.room) : '', tell = (k, v) => (/^ev(Found|Rite|Wish|Rescued|Taken|Told)/.test(k) ? first : out).push(t(k, Object.assign({ who: W, ghost: G, object: O }, v)));
      if (e.name === 'act') { if (e.move === 'trick') THING[e.object](); else if (e.move === 'shake' || e.move === 'struggle') RATTLE(); else beep(...(e.move === 'turn' ? [74, 58, 1.1, 'sawtooth'] : VOICE[e.ghost] || VOICE[e.type])); }
      if (e.name === 'fright') pop(e.id, num(e.amount) + (e.double ? ' ×' + num(2) : '') + (e.chain ? ' +' : ''), e.double || e.chain);
      if (e.name === 'arrived') tell('evArrived'); if (e.name === 'learned') tell('evLearned', { air: t(e.air) }); if (e.name === 'fled') { tell('evFled', { n: e.gain }); beep(500, 1100, .25); } if (e.name === 'keepsake') tell('evKeepsake', { item: t(e.item) }); if (e.name === 'panic') tell('evPanic');
      if (e.name === 'dropped') tell('evDropped'); if (e.name === 'freed') tell('evFreed'); if (e.name === 'rescued') { tell('evRescued'); tune([523, 659, 784, 1047], 'sine'); } if (e.name === 'ridden') tell('evRidden');
      if (e.name === 'lifted') { tell(e.ghost ? 'evLiftedGhost' : 'evLifted'); beep(200, 120, .3, 'triangle'); } if (e.name === 'stripped') tell('evStripped', { room: room(e.room) }); if (e.name === 'taken') { tell('evTaken'); beep(160, 50, 1, 'triangle'); } if (e.name === 'lost') { tell('evLost'); beep(160, 60, .6, 'triangle'); }
      if (e.name === 'driven') tell('evDriven'); if (e.name === 'hurt') { tell('evHurt', { n: e.amount }); beep(260, 90, .35, 'square'); } if (e.name === 'caught') { tell('evCaught'); beep(700, 70, .7, 'square'); } if (e.name === 'slipped') tell('evSlipped'); if (e.name === 'tired') tell('evTired');
      if (e.name === 'did') { if (e.did === 'stuck') tell('evStuck'); if (e.did === 'heavy') tell('evHeavy'); if (e.did === 'missed') tell('evMissed'); if (e.did === 'calm') tell('evCalm'); }
      if (e.name === 'wishDone') { tell('evWishDone'); tune([523, 659, 784, 988], 'triangle'); } if (e.name === 'wishLost') { tell('evWishLost'); beep(330, 160, .7, 'triangle'); } if (e.name === 'found') { tell('evFound', { room: room(e.room) }); tune([196, 247, 294, 370, 494], 'sine'); } if (e.name === 'thud') { tell('evThud', { room: room(e.room) }); beep(62, 24, .9, 'square'); beep(140, 30, .3, 'sawtooth'); } if (e.name === 'herded') tell('evHerded', { room: room(e.room) }); if (e.name === 'exposed') tell('evExposed', { room: room(e.room) });
      if (['peace', 'friends', 'kindred'].includes(e.name)) { tell({ peace: 'evPeace', friends: 'evFriends', kindred: 'evKindred' }[e.name], { other: t(e.other) }); tune([660, 880], 'sine'); } if (e.name === 'rite') { tell('evRite'); tune([392, 523, 622, 784], 'sine'); } if (e.name === 'told') { tell('evTold'); tune([523, 587, 784], 'triangle'); }
    }
    g.events.length = 0; if (first.length + out.length) say(first.slice(0, 3).concat(first.length < 3 ? out.slice(first.length - 3) : []).join(' '));
  }

  function frame(now) {
    const dt = Math.min(.1, (now - last) / 1000 || 0); last = now;
    if (night() && g.line.length && !$('sheet').open && now > nextStep) { nextStep = now + PACE[set.pace] / hurry; const more = S.step(g); if (more) { flush(); drawPeople(); drawRooms(); drawRoster(); drawBar(); drawCard(); } else settle(); }
    if ($('status').textContent && now > hush && !(evening() && g.night === 1)) $('status').textContent = '';
    if (!flat() && !document.hidden) { view.update(g, dt, set.still); if (view.mark !== marked) settleBoxes(); }
    locate(); pads(); requestAnimationFrame(frame);
  }

  // Dragging. Pressing without moving is an ordinary click, handled below.
  function place(x, y) {
    for (const el of document.elementsFromPoint(x, y)) {
      if (el.closest('#roster')) return { bench: true };
      if (el.closest('#bar,#card,#main')) return null;
      const w = el.closest('.who'); if (w) return { who: w.dataset.who, room: (S.person(g, w.dataset.who) || {}).room, el: w };
      const b = el.closest('.room,.thing'); if (b) return { room: Number(b.dataset.room), thing: b.dataset.thing === '1', el: b };
    }
    return null;
  }
  function stopDrag() {
    if (!drag) return; const was = drag; drag = null; if (was.on) { root.classList.remove('dragging'); $('held').hidden = true; document.querySelectorAll('.drop').forEach(e => e.classList.remove('drop')); if (view) view.hover(-1, false); }
  }
  // What letting go here would do, in words, or nothing if it would do nothing.
  function would(x, to) {
    if (!to || to.bench || !(to.room >= 0) || !g.open[to.room]) return null;
    if (evening()) { const n = fits(x, to.room); return { say: room(to.room) + (n ? ` ${n > 0 ? '+' : '−'}${num(Math.abs(n))}` : ''), go: () => { S.place(g, x.id, to.room); beep(300, 420, .12); keep(); } }; }
    const near = to.room === x.room, can = near || S.reach(g, x).includes(to.room), copy = to.who || to.thing ? S.create(1, S.save(g)) : null; if (!can) return null; if (copy && !near) S.drift(copy, x.id, to.room);
    const name = to.who ? 'ride' : to.thing ? 'enter' : null, m = copy && S.moves(copy, S.ghost(copy, x.id)).find(q => q.id === name && q.ok && (name !== 'ride' || q.targets.includes(to.who)));
    if (m) return { say: name === 'ride' ? `${t('do_ride')}: ${who(to.who)}` : t('do_enter', { object: object(to.room) }), thing: name === 'enter', go: () => { chosen = x.id; if (!near) S.drift(g, x.id, to.room); S.act(g, x.id, name, to.who); after(); } };
    return near ? null : { say: room(to.room), go: () => { chosen = x.id; driftTo(x.id, to.room); } };
  }
  document.addEventListener('pointerdown', e => {
    dragged = false; if (e.button || !e.isPrimary || $('sheet').open || (night() && !acting())) return; const b = e.target.closest('.token[data-ghost],.room,.thing'); if (!b) return;
    const x = b.dataset.ghost ? S.ghost(g, b.dataset.ghost) : (here => here.find(y => y.id === chosen) || here[0])(g.ghosts.filter(y => y.room === Number(b.dataset.room))); if (!x || x.caught || x.aboard || (night() && x.room < 0)) return;
    drag = { x, id: e.pointerId, sx: e.clientX, sy: e.clientY, on: false, will: null, bench: false };
  });
  document.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.on) { if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 9) return; drag.on = true; chosen = null; open = ready = null; root.classList.add('dragging'); $('held').innerHTML = art('ghost', drag.x.id) + '<span></span>'; $('held').hidden = false; drawRooms(); }
    $('held').style.transform = `translate(${e.clientX}px,${e.clientY}px)`; const to = place(e.clientX, e.clientY); if (!drag.to || !to || drag.to.el !== to.el) { drag.to = to; drag.will = would(drag.x, to); } drag.bench = !!(to && to.bench);
    document.querySelectorAll('.drop').forEach(el => el.classList.remove('drop')); const w = drag.will; if (w && to.el) (w.thing || to.who ? to.el : $('room' + to.room)).classList.add('drop'); if (view) view.hover(w ? to.room : -1, !!(w && w.thing));
    const tag = $('held').lastChild; tag.textContent = w ? w.say : ''; const half = tag.offsetWidth / 2 + 6; tag.style.left = Math.max(half, Math.min(innerWidth - half, e.clientX)) - e.clientX + 'px'; // keep the words on the screen
  });
  document.addEventListener('pointerup', e => {
    if (!drag || e.pointerId !== drag.id) return; const d = drag; stopDrag(); if (!d.on) return; dragged = true; setTimeout(() => { dragged = false; }, 60);
    if (d.will) d.will.go(); else if (d.bench && evening()) { S.place(g, d.x.id, -1); keep(); } drawAll();
  });
  document.addEventListener('pointercancel', () => { stopDrag(); drawAll(); });
  // Without this a phone reads a quick drag as a scroll, and ignores the next tap.
  document.addEventListener('touchmove', e => { if (drag && drag.on && e.cancelable) e.preventDefault(); }, { passive: false });
  document.addEventListener('contextmenu', e => { if (e.target.closest('#stage,#roster')) e.preventDefault(); });

  // Looking closer: wheel or pinch to zoom, then drag any empty part to move around.
  const fingers = new Map(), stretch = () => { const [a, b] = [...fingers.values()]; return { n: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }; let pinch = null, roam = false;
  document.addEventListener('pointerdown', e => { if (flat() || e.button || $('sheet').open || !e.target.closest('#stage')) return; if (e.isPrimary) { fingers.clear(); roam = false; } fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY }); if (fingers.size === 2) { stopDrag(); roam = true; pinch = stretch(); } });
  document.addEventListener('pointermove', e => {
    const f = fingers.get(e.pointerId); if (!f || flat()) return; const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY;
    if (fingers.size === 2) { const n = stretch(); view.pan(n.x - pinch.x, n.y - pinch.y); view.zoom(n.n / pinch.n, n.x, n.y); pinch = n; } else if (!drag && view.zoomed && (roam || Math.hypot(f.x - f.sx, f.y - f.sy) > 9)) { roam = true; view.pan(dx, dy); }
  });
  for (const k of ['pointerup', 'pointercancel']) document.addEventListener(k, e => { if (!fingers.delete(e.pointerId)) return; if (roam) { dragged = true; setTimeout(() => { dragged = false; }, 60); drawBar(); } });
  $('stage').addEventListener('wheel', e => { if (flat()) return; e.preventDefault(); view.zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016)), e.clientX, e.clientY); drawBar(); }, { passive: false });
  // The room under the mouse or the keyboard lights up a little.
  const lightUp = e => { if (flat() || drag) return; const b = e.target.closest('.room,.thing'); view.hover(b ? Number(b.dataset.room) : -1, !!(b && b.dataset.thing)); };
  document.addEventListener('mouseover', lightUp); document.addEventListener('focusin', e => { lightUp(e); const b = e.target.closest('.room'); if (!b || flat() || !view.zoomed) return; const q = b.getBoundingClientRect(), x = q.left + q.width / 2, y = q.top + q.height / 2; if (x < flatPad.l || x > innerWidth - flatPad.r || y < flatPad.t || y > innerHeight - flatPad.b) view.pan(innerWidth / 2 - x, innerHeight / 2 - y); });

  // Arrow keys and a controller both move focus to the nearest control in that direction.
  function move(dx, dy) {
    const scope = $('sheet').open ? $('sheet') : document.body, all = [...scope.querySelectorAll('button,select,input')].filter(e => e.offsetParent !== null || getComputedStyle(e).position === 'fixed'), cur = document.activeElement;
    if (!all.includes(cur)) return (scope.querySelector('#main button,.go,.token') || all[0]).focus();
    const mid = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [cx, cy] = mid(cur); let best = null, score = 1e9;
    for (const e of all) if (e !== cur) { const [x, y] = mid(e), along = (x - cx) * dx + (y - cy) * dy, off = Math.abs((x - cx) * dy) + Math.abs((y - cy) * dx); if (along > 4 && along + off * 2.2 < score) { score = along + off * 2.2; best = e; } }
    if (best) { best.focus({ focusVisible: true, preventScroll: true }); if (!best.closest('#stage')) best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  }
  let held = {};
  function pads() {
    const pad = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean); if (!pad) return;
    const down = i => pad.buttons[i] && pad.buttons[i].pressed, ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
    const now = { u: down(12) || ay < -.6, d: down(13) || ay > .6, l: down(14) || ax < -.6, r: down(15) || ax > .6, a: down(0), b: down(1), y: down(3), s: down(9), n: down(5), z: down(11) || down(7) }, hit = k => now[k] && !held[k], el = document.activeElement;
    if (hit('u')) move(0, -1); if (hit('d')) move(0, 1); if (hit('l')) move(-1, 0); if (hit('r')) move(1, 0);
    if (hit('a') && el) el.click(); if (hit('b')) back(); if (!$('sheet').open) { if (hit('y')) primary(); if (hit('s')) act('menu'); if (hit('n')) cycle(); if (hit('z')) zoomTo(); } held = now;
  }
  const primary = () => { const b = $('main').querySelector('.go'); if (b) b.click(); };
  function cycle() { const ids = g.ghosts.filter(x => !night() || (x.room >= 0 && (x.act || S.reach(g, x).length))).map(x => x.id); if (ids.length) { chosen = ids[(ids.indexOf(chosen) + 1) % ids.length]; open = ready = null; drawAll(); const b = $('roster').querySelector(`[data-ghost="${chosen}"]`); if (b) b.focus(); } }
  function back() { if ($('sheet').open) { if (!forced()) $('sheet').close(); } else if (ready) { ready = null; drawAll(); } else if (chosen || open) act('shut'); else act('menu'); }
  document.addEventListener('keydown', e => {
    const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key], el = document.activeElement;
    if (dir && !/SELECT|INPUT/.test(el.tagName)) { e.preventDefault(); return move(...dir); }
    if ($('sheet').open || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^Digit\d$/.test(e.code)) { e.preventDefault(); return onRoom((Number(e.code[5]) + 9) % 10); }
    if (!flat() && (e.key === '+' || e.key === '=' || e.key === '-')) { view.zoom(e.key === '-' ? 1 / 1.4 : 1.4); return drawBar(); }
    if (e.key === 'Escape') { e.preventDefault(); stopDrag(); return back(); }
    if (e.code === 'Space' && !(el && el.matches('button:focus-visible'))) { e.preventDefault(); return primary(); }
    if (e.code === 'KeyG') cycle();
  });
  document.addEventListener('click', e => {
    if (dragged) { dragged = false; return; } const b = e.target.closest('button,.thing');
    if (!b) { if ((open !== null || chosen !== null) && !e.target.closest('#card,#sheet,#roster')) act('shut'); return; }
    if (b.dataset.room !== undefined) onRoom(Number(b.dataset.room), b.dataset.thing === '1'); else if (b.dataset.ghost) onGhost(b.dataset.ghost); else if (b.dataset.who) onWho(b.dataset.who);
    else if (b.dataset.caller) act('open:rite:' + b.dataset.caller); else if (b.dataset.do) act(b.dataset.do);
  });
  $('sheet').addEventListener('cancel', e => { if (forced()) e.preventDefault(); });
  // Some browsers let a second Escape through, so the dawn can always be reached again.
  $('sheet').addEventListener('close', () => { sure = false; if (g.phase === 'dawn') sheet(g.grow.length && $('sheet').dataset.kind === 'grow' ? 'grow' : 'dawn'); else if (g.grow.length) sheet('grow'); else if (!$('status').textContent) hint(); });
  $('sheet').addEventListener('change', e => {
    const k = e.target.dataset.set; if (!k) return; set[k] = e.target.type === 'checkbox' ? e.target.checked : k === 'size' ? Number(e.target.value) : e.target.value;
    if (!test) disk.set('settings', set); shape = ''; drawAll(); sheet($('sheet').dataset.kind); const el = $('sheet').querySelector(`[data-set="${k}"]`); if (el) el.focus();
  });
  addEventListener('resize', () => { look(); layout(); locate(); });

  $('people').innerHTML = '<span id="aim" aria-hidden="true" hidden></span>'; makeRooms(); if (window.HOUSE) look(); if (!flat()) drawEdges(); while (g.line.length) S.step(g); g.events.length = 0; drawAll(); sheet('title'); requestAnimationFrame(frame);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
  if (test) window.GAME = { get g() { return g; }, set g(v) { g = v; }, S, get flat() { return flat(); }, ready: () => flat() || view.ok, redraw: drawAll, omens: () => danger };
})();

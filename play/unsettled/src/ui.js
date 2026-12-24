// Everything the player reads and touches. Real buttons sit over the 3D picture,
// so touch, mouse, keyboard, controller and screen readers all share one path.
(function () {
  'use strict';
  const S = window.Sim, A = window.Art, LANG = window.LANG, $ = id => document.getElementById(id), root = document.documentElement;
  const disk = { get(k) { try { return JSON.parse(localStorage.getItem('unsettled.' + k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem('unsettled.' + k, JSON.stringify(v)); } catch (e) {} } };
  const q = new URLSearchParams(location.search), test = q.has('test'), ask = m => matchMedia(m).matches;
  const guess = () => { for (const l of navigator.languages || []) { const c = l.toLowerCase().split('-')[0]; if (LANG[c]) return c; } return 'en'; };
  const set = Object.assign({ lang: guess(), size: 1, contrast: ask('(prefers-contrast: more)'), still: ask('(prefers-reduced-motion: reduce)'), sound: true, speed: 1, simple: false }, test ? null : disk.get('settings'));
  if (LANG[q.get('lang')]) set.lang = q.get('lang');
  if (q.get('size')) set.size = Number(q.get('size')) || 1;
  if (q.has('simple')) set.simple = true;
  if (test && q.get('speed')) set.speed = Number(q.get('speed'));

  let g = S.create(Number(q.get('seed')) || (Date.now() % 1e9), test ? null : disk.get('house'));
  let chosen = null, verb = 'scare', from = null, paused = false, last = 0, sure = false, view = null, viewTried = false;
  const keep = () => { if (!test) disk.set('house', S.save(g)); };
  const num = n => new Intl.NumberFormat(set.lang).format(n);
  function t(key, vars) {
    const s = LANG[set.lang][key] || LANG.en[key] || key;
    return s.replace(/\{(\w+)\}/g, (m, k) => vars && k in vars ? (typeof vars[k] === 'number' ? num(vars[k]) : vars[k]) : m);
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const say = s => { if ($('status').textContent !== s) $('status').textContent = s; };
  const night = () => g.phase === 'night', shop = () => g.phase === 'home' || g.phase === 'day';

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
  const VOICE = { murmur: [330, 180, .5], knocker: [120, 50, .25, 'square'], chill: [900, 300, .7], shade: [70, 420, .8, 'sawtooth'] };
  const THING = { piano: () => tune([262, 311, 370, 311, 262]), clock: () => tune([196, 196, 196], 'sine'), portrait: () => beep(90, 40, .4, 'square'), stove: () => beep(60, 160, .6, 'sawtooth'), mirror: () => beep(1200, 700, .6),
    bed: () => beep(140, 70, .4, 'triangle'), dollhouse: () => tune([740, 880, 740, 988], 'sine'), bookcase: () => [0, .08, .17, .25].forEach(w => beep(110, 50, .15, 'square', w)), trunk: () => beep(400, 50, .7, 'triangle') };

  function look() {
    root.lang = set.lang; root.dir = LANG[set.lang]._dir; root.style.setProperty('--scale', set.size); document.title = t('title');
    for (const k of ['contrast', 'still', 'simple']) root.classList.toggle(k, set[k]); root.classList.toggle('big', set.size >= 1.5);
    if (!set.simple && !viewTried) { viewTried = true; view = window.View3D ? window.View3D($('view'), S) : null; }
    root.classList.toggle('flat', set.simple || !view); layout();
  }
  const flat = () => set.simple || !view;
  function layout() {
    const st = $('stage'), w = st.clientWidth, h = st.clientHeight; if (!w || !h) return;
    if (!flat()) view.resize(w, h);
    document.querySelectorAll('#rooms .room').forEach((el, i) => {
      const r = flat() ? { x: (i % 3) * 33.33 + .5, y: Math.floor(i / 3) * 33.33 + .5, w: 32.3, h: 32.3 } : view.rect(i);
      el.style.cssText = `left:${r.x}%;top:${r.y}%;width:${r.w}%;height:${r.h}%`;
    });
  }

  function drawBar() {
    const missing = S.missing(g);
    $('bar').innerHTML = `<span><b>${esc(t('rank', { n: g.rank }))}</b></span>` + (g.phase === 'home' ? '' : `<span>${esc(t('night', { n: g.night, m: S.NIGHTS }))}</span><span id="gone">${esc(t('gone3', { n: missing, m: S.LIVES }))}</span>`) +
      `<span>${esc(t('dread'))}: <b id="dread">${num(g.dread)}</b></span><button class="end" data-do="settings" aria-label="${esc(t('settings'))}"><span aria-hidden="true">⚙</span> <span class="word">${esc(t('settings'))}</span></button>`;
  }

  function makeRooms() {
    $('rooms').innerHTML = S.ROOMS.map((r, i) => `<button class="room" data-room="${i}"><span class="name"></span><span class="scene"><span class="thing">${A.object[S.OBJECTS[i]]}</span><span class="spook"></span></span><span class="note"></span></button>`).join('');
  }
  const wait = x => verb === 'possess' ? x.trick : x.wait;
  const special = i => !night() ? '' : S.carrier(g, i) ? 'rideHere' : g.argue && g.argue.room === i ? 'argueHere' : g.moved[i] ? 'movedHere' : '';
  function roomState(i) {
    const x = S.ghostIn(g, i), there = g.objects[i];
    if (special(i)) return t(special(i));
    if (!g.open[i]) return S.OPEN_COST[i] && shop() ? t('cost', { n: S.OPEN_COST[i] }) : t('closed');
    if (!there) return g.phase === 'day' ? `${t('reclaim')}. ${t('cost', { n: S.reclaimCost(g) })}` : t('gone');
    if (!x) return t('empty');
    if (x.quiet) return t('quiet');
    if (!night()) return S.likes(x, i) ? t('home') : t('level', { n: x.level });
    return wait(x) > 0 ? t('resting', { n: Math.ceil(wait(x)) }) : t('ready');
  }
  function drawRooms() {
    document.querySelectorAll('#rooms .room').forEach((el, i) => {
      const x = S.ghostIn(g, i), here = g.people.filter(p => p.room === i && p.state !== 'flee'), wisp = g.wisps.some(w => w.room === i), guard = here.some(p => p.moment > 0);
      const note = roomState(i), label = [t(S.ROOMS[i]), t(S.OBJECTS[i]), x ? t(x.type) : '', note, night() ? t('people', { n: here.length }) : '', guard ? t('guardHere') : '', wisp ? t('wispHere') : ''].filter(Boolean).join('. ');
      const ride = night() && !!S.carrier(g, i) && !g.sunrise, ready = ride || night() && ((x && !x.quiet && !g.sunrise && wait(x) <= 0) || wisp), pickable = (shop() && chosen !== null && g.objects[i]) || (night() && verb === 'send' && (from === null ? !!x : from !== i && g.objects[i]));
      const key = [label, ready, pickable, special(i), from === i, set.lang].join('|'); if (el.dataset.key === key) return; el.dataset.key = key;
      el.setAttribute('aria-label', label);
      const n = el.querySelector('.name'), o = el.querySelector('.note'); n.textContent = t(S.ROOMS[i]); o.textContent = note; o.hidden = !flat() && (night() ? !x && !special(i) : g.open[i] ? !!g.objects[i] : !S.OPEN_COST[i]); n.dir = o.dir = root.dir;
      const sp = el.querySelector('.spook'), want = x ? x.type : ''; if (sp.dataset.type !== want) { sp.dataset.type = want; sp.innerHTML = x ? A.ghost[x.type] : ''; }
      const c = el.classList; c.toggle('shut', !g.open[i]); c.toggle('urgent', ride); c.toggle('hush', special(i) === 'argueHere'); c.toggle('absent', !g.objects[i]); c.toggle('ready', ready); c.toggle('pickable', pickable); c.toggle('origin', from === i); c.toggle('hasWisp', wisp); c.toggle('faint', !!x && (x.quiet || (night() && wait(x) > 0)));
    });
  }

  const flatSpot = (room, id) => ({ x: (room % 3) * 33.33 + 7 + ((id * 7) % 4) * 6.4, y: Math.floor(room / 3) * 33.33 + 23 + ((id * 5) % 3) * 2 });
  function drawPeople() {
    const box = $('people'), live = new Set();
    if (flat()) for (const p of g.people) {
      live.add('p' + p.id); let el = $('p' + p.id);
      if (!el) { el = document.createElement('div'); el.id = 'p' + p.id; el.className = 'who'; el.innerHTML = `<b class="spark">◆</b><div class="fear"><i></i></div>${A.person[p.kind]}<div class="carry"></div>`; box.append(el); }
      const s = flatSpot(p.room, p.id); el.style.left = s.x + '%'; el.style.top = s.y + '%'; el.querySelector('i').style.width = Math.round(100 * p.fear / p.nerve) + '%';
      el.classList.toggle('flee', p.state === 'flee'); el.classList.toggle('stun', p.stun > 0); el.classList.toggle('cross', !!g.argue && g.argue.ids.includes(p.id)); el.classList.toggle('moment', p.moment > 0 && p.state !== 'flee');
      const c = el.querySelector('.carry'), w = p.carry >= 0 ? S.OBJECTS[p.carry] : ''; if (c.dataset.w !== w) { c.dataset.w = w; c.innerHTML = w ? A.object[w] : ''; }
    }
    box.querySelectorAll('.who').forEach(el => { if (!live.has(el.id)) el.remove(); });
  }
  function pop(room, id, text, big) {
    let s; if (flat()) s = flatSpot(room, id || 0); else { const p = view.point(room, id); s = { x: p[0], y: p[1] }; }
    const el = document.createElement('div'); el.className = 'pop' + (big ? ' big' : ''); el.textContent = text; el.style.left = s.x + '%'; el.style.top = s.y + '%'; $('people').append(el); setTimeout(() => el.remove(), 1000);
  }

  function drawActions() {
    const has = document.activeElement && $('actions').contains(document.activeElement) ? document.activeElement.dataset.do : null; let h = '';
    if (night()) {
      h = ['scare', 'possess', 'send'].map(v => `<button class="verb" data-do="verb:${v}" aria-pressed="${verb === v}">${esc(t(v))}</button>`).join('') +
        `<button class="verb" data-do="lights" aria-disabled="${g.darkLeft < 1 || g.dark > 0}">${esc(t('lights'))}<small>${esc(t('left', { n: g.darkLeft }))}</small></button><button class="wide" data-do="pause">${esc(t(paused ? 'resume' : 'pause'))}</button>`;
    } else if (shop()) h = `<button class="go wide" data-do="begin">${esc(g.phase === 'home' ? t('beginRun', { n: g.run + 1 }) : t('begin', { n: g.night }))}</button>` + (g.phase === 'home' ? `<p class="wide">${esc(t('tonight', { twist: t(g.twist) }))}</p>` : '') + `<button class="half" data-do="help">${esc(t('help'))}</button><button class="half" data-do="book">${esc(t('book'))}</button>`;
    $('actions').innerHTML = h; if (has) { const el = $('actions').querySelector(`[data-do="${has}"]`); if (el) el.focus(); }
  }
  // At night this repeats the rooms as large, plain buttons and says what each object does.
  function drawList() {
    const show = night() ? S.ROOMS.map((_, i) => i).filter(i => g.open[i] && (S.ghostIn(g, i) || g.wisps.some(w => w.room === i) || special(i) === 'rideHere' || special(i) === 'argueHere' || set.size >= 1.5)) : [];
    const box = $('list'), key = show.join() + set.lang + verb;
    if (box.dataset.key !== key) { const f = document.activeElement && box.contains(document.activeElement) ? document.activeElement.dataset.room : null; box.dataset.key = key;
      box.innerHTML = '<div class="cards">' + show.map(i => `<button class="card" data-room="${i}"><span class="pic"></span><span><b>${esc(t(S.ROOMS[i]))}</b><small class="what"></small><small class="st"></small></span></button>`).join('') + '</div>';
      if (f) { const el = box.querySelector(`[data-room="${f}"]`); if (el) el.focus(); } }
    box.querySelectorAll('.card').forEach(el => {
      const i = Number(el.dataset.room), x = S.ghostIn(g, i), n = g.people.filter(p => p.room === i && p.state !== 'flee').length, wisp = g.wisps.some(w => w.room === i), type = x ? x.type : wisp ? 'wisp' : '';
      const pic = el.querySelector('.pic'); if (pic.dataset.t !== type) { pic.dataset.t = type; pic.innerHTML = x ? A.ghost[x.type] : wisp ? A.wisp : A.object[S.OBJECTS[i]]; }
      const what = !x ? '' : verb === 'possess' ? t(S.OBJECTS[i]) + ': ' + t(S.OBJECTS[i] + 'Trick') : t(x.type), st = [roomState(i), t('people', { n }), wisp ? t('wispHere') : ''].filter(Boolean).join(' · ');
      const a = el.querySelector('.what'), b = el.querySelector('.st'); if (a.textContent !== what) a.textContent = what; if (b.textContent !== st) b.textContent = st;
      el.classList.toggle('ready', !!x && !x.quiet && wait(x) <= 0 && n > 0 || wisp || special(i) === 'rideHere');
    });
  }
  const buy = (act, art, name, about, cost) => `<button class="card" data-do="${act}" aria-disabled="${g.dread < cost}">${art}<span><b>${esc(name)}</b><small>${esc(about)}</small><small>${esc(t('cost', { n: cost }))}</small></span></button>`;
  function drawPanel() {
    if (!shop()) { $('panel').innerHTML = ''; return; }
    const a = document.activeElement, was = a && a.dataset && $('panel').contains(a) ? a.dataset.do : null, sec = (title, html) => html ? `<h2>${esc(title)}</h2><div class="cards">${html}</div>` : '';
    const mine = g.ghosts.map(x => `<button class="card" data-do="choose:${x.id}" aria-pressed="${chosen === x.id}">${A.ghost[x.type]}<span><b>${esc(t(x.type))}</b><small>${esc(t('level', { n: x.level }))} · ${esc(x.room >= 0 ? t(S.ROOMS[x.room]) : t('waiting'))}</small></span></button>`).join('');
    const p = g.ghosts.find(x => x.id === chosen), up = (p ? buy('strengthen:' + p.id, A.ghost[p.type], t(p.type), t('level', { n: p.level + 1 }), S.levelCost(p)) : '') + buy('deepen', A.house, t('deepen'), t('level', { n: g.presence + 1 }), S.presenceCost(g));
    const rooms = Object.keys(S.OPEN_COST).map(Number).filter(i => !g.open[i]).sort((x, y) => S.OPEN_COST[x] - S.OPEN_COST[y]).map(i => buy('open:' + i, A.object[S.OBJECTS[i]], t(S.ROOMS[i]), t(S.OBJECTS[i]) + ': ' + t(S.OBJECTS[i] + 'Trick'), S.OPEN_COST[i])).join('');
    $('panel').innerHTML = sec(t('ghosts'), mine) + sec(t('strengthen'), up) + (g.ghosts.length < 9 ? sec(t('recruit'), S.TYPES.map(k => buy('recruit:' + k, A.ghost[k], t(k), t(k + 'About'), S.recruitCost(g, k))).join('')) : '') + sec(t('openRoom'), rooms);
    if (was) { const el = $('panel').querySelector(`[data-do="${was}"]`); if (el) el.focus(); }
  }
  function drawAll() { look(); drawBar(); drawRooms(); drawPeople(); drawActions(); drawList(); drawPanel(); }

  function sheet(kind) {
    const d = $('sheet'), help = (kind === 'title' ? [1, 2, 6] : [1, 2, 3, 4, 5, 8, 9, 10, 6, 7]).map(i => `<li>${esc(t('help' + i))}</li>`).join(''), go = (act, key, v) => `<div class="row"><button class="go" data-do="${act}" autofocus>${esc(t(key, v))}</button>`; let h;
    const pickLang = `<label>${esc(t('language'))}<select data-set="lang">${Object.keys(LANG).map(c => `<option value="${c}" lang="${c}" ${c === set.lang ? 'selected' : ''}>${esc(LANG[c]._name)}</option>`).join('')}</select></label>`;
    if (kind === 'title') h = `<h1>${esc(t('title'))}</h1><p>${esc(t('tagline'))}</p>${pickLang}${go('close', 'start')}<button data-do="settings">${esc(t('settings'))}</button></div><ul>${help}</ul>`;
    else if (kind === 'help') h = `<h1>${esc(t('help'))}</h1><ul>${help}</ul>${go('close', 'close')}</div>`;
    else if (kind === 'book') {
      const way = w => S.GHOSTS[w] ? A.ghost[w] : A.object[w], n = Object.keys(g.book).length;
      h = `<h1>${esc(t('book'))}</h1><p>${esc(t('pages', { n, m: S.PAGES.length }))}</p>${go('close', 'close')}</div>` + S.KINDS.map(k => `<h2>${esc(t(k))}</h2><ul class="pages">` + [...S.TYPES, ...S.OBJECTS].map(w => { const c = g.book[k + ':' + w]; return `<li class="${c ? 'got' : ''}" aria-label="${esc(t(w) + '. ' + (c ? num(c) : t('notYet')))}"><span aria-hidden="true">${A.person[k]}${way(w)}</span><small aria-hidden="true">${c ? '×' + num(c) : '?'}</small></li>`; }).join('') + '</ul>').join('');
    }
    else if (kind === 'over') h = `<h1>${esc(t(g.last.won ? 'won' : 'lost'))}</h1><p>${esc(g.last.won ? t('wonText', { n: g.rank }) : t('lostText'))}</p><p><b>${esc(t('earned', { n: g.last.earned }))}</b></p>${go('close', 'close')}</div>`;
    else if (kind === 'boon') h = `<h1>${esc(t('offer'))}</h1><p>${esc($('status').textContent)}</p><div class="cards one">${g.offer.map((b, i) => `<button class="card" data-do="boon:${b}" ${i ? '' : 'autofocus'}><span><b>${esc(t(b))}</b><small>${esc(t(b + 'About'))}</small></span></button>`).join('')}</div>`;
    else {
      const opt = (v, cur, name) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${esc(name)}</option>`, pct = n => new Intl.NumberFormat(set.lang, { style: 'percent' }).format(n), tick = k => `<label>${esc(t(k))}<input type="checkbox" data-set="${k}" ${set[k] ? 'checked' : ''}></label>`;
      h = `<h1>${esc(t('settings'))}</h1>${pickLang}<label>${esc(t('textSize'))}<select data-set="size">${[1, 1.25, 1.5, 2].map(v => opt(v, set.size, pct(v))).join('')}</select></label><label>${esc(t('speed'))}<select data-set="speed">${opt(.6, set.speed, t('slow'))}${opt(1, set.speed, t('normal'))}${opt(1.6, set.speed, t('fast'))}</select></label>` +
        ['contrast', 'still', 'simple', 'sound'].map(tick).join('') + go('close', 'close') + `<button data-do="reset">${esc(t(sure ? 'resetSure' : 'reset'))}</button></div>`;
    }
    d.dataset.kind = kind; d.innerHTML = h; if (!d.open) d.showModal(); const f = d.querySelector('[autofocus]'); if (f) f.focus(); d.scrollTop = 0;
  }

  function choose(id) { chosen = chosen === id ? null : id; const x = g.ghosts.find(y => y.id === chosen); say(x ? t('choose', { ghost: t(x.type) }) : ''); drawAll(); }
  function onRoom(i) {
    if (night()) {
      if (S.shake(g, i) || S.gather(g, i)) return flush(); if (S.carrier(g, i) && !S.awake(g, i)) return;
      let ok;
      if (verb === 'send') {
        if (from === null) { const x = S.awake(g, i); if (x) { from = i; say(t('sendWhere', { ghost: t(x.type) })); } else say(t('sendWho')); return drawRooms(); }
        ok = S.send(g, from, i); from = null; if (ok) { verb = 'scare'; say(''); drawActions(); drawList(); } else say(t('sendWho'));
      } else ok = verb === 'possess' ? S.possess(g, i) : S.haunt(g, i);
      if (!ok) say(t('cannot')); return flush();
    }
    if (!shop()) return;
    if (!g.open[i]) return act('open:' + i);
    if (!g.objects[i]) { if (S.reclaim(g, i)) beep(300, 500, .2); else say(t('needDread')); keep(); return drawAll(); }
    if (chosen !== null) { S.place(g, chosen, i); beep(260, 390, .15); chosen = null; say(''); keep(); return drawAll(); }
    const x = S.ghostIn(g, i); if (x) choose(x.id);
  }
  function act(cmd) {
    const [name, arg] = cmd.split(':');
    if (name === 'settings' || name === 'help' || name === 'book') { sure = false; if (night()) { paused = true; drawActions(); } return sheet(name); }
    if (name === 'close') return $('sheet').close();
    if (name === 'reset') { if (!sure) { sure = true; return sheet('settings'); } sure = false; g = S.create(Date.now() % 1e9); chosen = null; keep(); $('sheet').close(); say(''); return drawAll(); }
    if (name === 'pause') { paused = !paused; return drawActions(); }
    if (name === 'verb') { if (arg === 'send') say(t('sendWho')); else if (verb === 'send') say(''); verb = arg; from = null; drawActions(); drawRooms(); return drawList(); }
    if (name === 'lights') { if (S.lightsOut(g)) { drawActions(); flush(); } return; }
    if (name === 'boon') { if (S.takeBoon(g, arg)) { $('sheet').close(); say(''); drawAll(); } return; }
    if (name === 'choose') return choose(Number(arg));
    if (name === 'begin') { chosen = null; if (!S.startNight(g)) return say(t('needGhost')); paused = false; verb = 'scare'; from = null; say(''); drawAll(); return $('stage').scrollIntoView({ block: 'nearest' }); }
    let ok;
    if (name === 'recruit') { const x = S.recruit(g, arg); ok = !!x; if (x) { chosen = x.id; say(t('choose', { ghost: t(x.type) })); $('stage').scrollIntoView({ block: 'nearest', behavior: set.still ? 'auto' : 'smooth' }); } }
    if (name === 'strengthen') ok = S.strengthen(g, Number(arg));
    if (name === 'deepen') ok = S.deepen(g);
    if (name === 'open') ok = S.openRoom(g, Number(arg));
    if (ok) { beep(260, 520, .2); keep(); } else say(t('needDread'));
    drawAll();
  }

  function flush() {
    for (const e of g.events) {
      if (!flat()) view.event(e); const thing = e.object >= 0 ? t(S.OBJECTS[e.object]) : e.room >= 0 ? t(S.OBJECTS[e.room]) : '';
      if (e.name === 'haunt' || e.name === 'possess') { if (e.name === 'haunt') beep(...VOICE[e.type]); else { THING[e.thing](); say(t('evPossess', { object: thing })); } const el = document.querySelector(`#rooms [data-room="${e.room}"]`); el.classList.remove('boo'); void el.offsetWidth; el.classList.add('boo'); }
      if (e.name === 'scare') pop(e.room, e.id, num(e.amount) + (e.unaware ? ' ◆' : '') + (e.chain > 1 ? ' ×' + num(e.chain) : ''), e.unaware || e.chain > 2);
      if (e.name === 'arrived') say(t('evArrived', { who: t(e.kind) }));
      if (e.name === 'moment') beep(1500, 1700, .06);
      if (e.name === 'taken') { say(t(e.ride ? 'evRide' : 'evTaken', { object: thing })); beep(200, 120, .3, 'triangle'); }
      if (e.name === 'lost') { say(t('evLost', { object: thing })); beep(160, 60, .6, 'triangle'); drawBar(); }
      if (e.name === 'dropped') say(t('evDropped', { object: thing }));
      if (e.name === 'fled') { say(t('evFled', { who: t(e.kind), n: e.gain })); beep(500, 1100, .25); }
      if (e.name === 'shaken') { say(t('evShaken', { object: thing })); RATTLE(); }
      if (e.name === 'moved') { say(t('evMoved', { object: thing })); beep(90, 130, .5, 'triangle'); }
      if (e.name === 'found') { say(t('evFound', { object: thing })); beep(700, 1400, .15); }
      if (e.name === 'argue') { say(t('evArgue')); [0, .16, .3, .5].forEach((w, k) => beep(k % 2 ? 210 : 290, k % 2 ? 180 : 330, .12, 'square', w)); }
      if (e.name === 'argued') { say(t('evArgued')); beep(500, 900, .3); }
      if (e.name === 'allClear') { say(t('evAllClear')); tune([523, 659, 784, 1047], 'sine'); }
      if (e.name === 'page') { say(t('evPage', { n: e.gain })); tune([784, 988, 1175], 'triangle'); }
      if (e.name === 'gathered') { say(t('evGathered', { n: e.gain })); tune([660, 990], 'sine'); }
      if (e.name === 'quieted') say(t('evQuieted', { ghost: t(e.type) }));
      if (e.name === 'sunrise') { say(t('evSunrise')); tune([392, 494, 587], 'sine'); }
      if (e.name === 'dark') { say(t('evDark')); beep(300, 40, .8, 'sawtooth'); }
      if (e.name === 'dawn') { say(t('dawn', { earned: e.earned, lost: e.lost })); keep(); drawAll(); if (g.phase === 'boon') sheet('boon'); }
      if (e.name === 'runOver') { keep(); drawAll(); sheet('over'); }
    }
    g.events.length = 0; if ($('dread')) $('dread').textContent = num(g.dread);
    drawRooms(); drawPeople(); if (night()) drawList();
  }

  function frame(now) {
    const dt = Math.min(.1, (now - last) / 1000 || 0); last = now;
    if (night() && !paused && !$('sheet').open) { S.tick(g, dt * set.speed); flush(); }
    if (!flat() && !document.hidden) view.update(g, night() && (paused || $('sheet').open) ? 0 : dt * (night() ? set.speed : 1), set.still);
    pads(); requestAnimationFrame(frame);
  }

  // Arrow keys and a controller both move focus to the nearest control in that direction.
  function move(dx, dy) {
    const scope = $('sheet').open ? $('sheet') : document.body, all = [...scope.querySelectorAll('button,select,input')].filter(e => e.offsetParent !== null), cur = document.activeElement;
    if (!all.includes(cur)) return all[0] && all[0].focus();
    const mid = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [cx, cy] = mid(cur); let best = null, score = 1e9;
    for (const e of all) if (e !== cur) { const [x, y] = mid(e), along = (x - cx) * dx + (y - cy) * dy, off = Math.abs((x - cx) * dy) + Math.abs((y - cy) * dx); if (along > 4 && along + off * 2.2 < score) { score = along + off * 2.2; best = e; } }
    if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); }
  }
  let held = {};
  function pads() {
    const pad = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean); if (!pad) return;
    const down = i => pad.buttons[i] && pad.buttons[i].pressed, ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
    const now = { u: down(12) || ay < -.6, d: down(13) || ay > .6, l: down(14) || ax < -.6, r: down(15) || ax > .6, a: down(0), b: down(1), x: down(2), y: down(3), lb: down(4), s: down(9) }, hit = k => now[k] && !held[k];
    if (hit('u')) move(0, -1); if (hit('d')) move(0, 1); if (hit('l')) move(-1, 0); if (hit('r')) move(1, 0);
    if (hit('a') && document.activeElement) document.activeElement.click();
    if (hit('b')) { if ($('sheet').open && $('sheet').dataset.kind !== 'boon') $('sheet').close(); else if (night()) act('verb:scare'); }
    if (night() && !$('sheet').open) { if (hit('x')) act('verb:possess'); if (hit('y')) act('verb:send'); if (hit('lb')) act('lights'); if (hit('s')) act('pause'); }
    held = now;
  }
  document.addEventListener('keydown', e => {
    const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (dir && !/SELECT|INPUT/.test(document.activeElement.tagName)) { e.preventDefault(); return move(...dir); }
    if ($('sheet').open || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^[1-9]$/.test(e.key)) return onRoom(Number(e.key) - 1);
    const cmd = { KeyQ: 'verb:scare', KeyW: 'verb:possess', KeyE: 'verb:send', KeyR: 'lights', KeyP: 'pause' }[e.code]; if (cmd && night()) act(cmd);
  });
  document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.room !== undefined) onRoom(Number(b.dataset.room)); else if (b.dataset.do) act(b.dataset.do); });
  $('sheet').addEventListener('cancel', e => { if ($('sheet').dataset.kind === 'boon') e.preventDefault(); });
  // Some browsers let a second Escape through, so a gift can always be reached again.
  $('sheet').addEventListener('close', () => { sure = false; if (g.phase === 'boon') sheet('boon'); });
  $('sheet').addEventListener('change', e => {
    const k = e.target.dataset.set; if (!k) return; set[k] = e.target.type === 'checkbox' ? e.target.checked : k === 'lang' ? e.target.value : Number(e.target.value);
    if (!test) disk.set('settings', set); $('people').innerHTML = ''; say(''); drawAll(); sheet($('sheet').dataset.kind); const el = $('sheet').querySelector(`[data-set="${k}"]`); if (el) el.focus();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && night()) { paused = true; drawActions(); } });
  new ResizeObserver(layout).observe($('stage'));

  makeRooms(); drawAll(); sheet('title'); requestAnimationFrame(frame);
  if (test) window.GAME = { get g() { return g; }, S, get flat() { return flat(); }, redraw: drawAll };
})();
